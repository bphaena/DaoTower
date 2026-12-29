// WHO STANDS ACROSS THE MATS: the mind of a sparring partner (Shot 1 of the `rune-tower` branch; archive N156).
//
// One who is on even footing with you: he closes the gap with a lunge, strings two or three fast blows together,
// stands open for a moment after, raises his guard (and answers a blow on it), and shows the runes of a technique
// before he looses it. Three guards do it together, each walking to his own side of you. The numbers are rows of
// FIGHTERS (src/data/runes.ts); the tuner's sliders reach them through `tuned`.

import { FIGHTERS, MIXUP, RUNE_FEEL, type FighterDef } from '../data/runes';
import { angleDiff } from './combat';
import { RUNE, dist, enemyRadius, moveBody, nearestPlayer, rngOf } from './core';
import { elementSpeed } from './elements';
import { openTele, readPatterns, unmask, type Memory, type Tele, freshMemory } from './clash';
import { spawnEnemy } from './enemies';
import { clearLine, dirToPlayer, dirToSpot } from './path';
import { breakPoise, givePoise } from './poise';
import { cancelBy, castTech, techSpan } from './runeExec';
import { compile, tuned, turnTo } from './runes';
import { foeBlow, turnedStun } from './shield';
import type { Enemy, Player, World } from './types';

export interface Mind {
  kind: string; // a row of FIGHTERS
  aim: number;
  i: number; // which blow of his string comes next
  lungeCd: number; castCd: number; ripCd: number;
  guarding: boolean; riposte: boolean;
  press: number; // blows taken in a row (it fades): enough of them while he is not striking, and his guard goes up
  ward: number; struckT: number; lastKnock: number; throughT: number; busy: number;
  tele: Tele | null; last: string;
  memory?: Memory;
  slot?: number; // one of a squad: his side of you
  homeX: number; homeY: number;
}

/** Set a sparring partner down. The body is a plain swordsman's; everything he does is here. */
export function spawnFighter(w: World, kind: string, x: number, y: number, slot?: number): Enemy {
  const def = FIGHTERS[kind];
  const e = spawnEnemy(w, 'swordsman', x, y, 1);
  e.look = def.look; e.hp = e.maxHp = def.hp; e.angry = true; e.homeX = x; e.homeY = y;
  e.fighter = {
    kind, aim: Math.PI / 2, i: 0, lungeCd: 1.2, castCd: def.castEvery * 0.45, ripCd: 0, guarding: false, riposte: false,
    press: 0, ward: 0, struckT: 99, lastKnock: 0, throughT: 0, busy: 0, tele: null, last: '', homeX: x, homeY: y,
    ...(def.counters > 0 ? { memory: freshMemory() } : {}), ...(slot !== undefined ? { slot } : {}),
  };
  if (def.poise > 0) givePoise(w, e, def.poise);
  return e;
}

const set = (e: Enemy, state: string): void => { e.state = state; e.stateT = 0; };
function walk(w: World, e: Enemy, v: { x: number; y: number }, speed: number, dt: number): void {
  moveBody(w.floor, e, v.x * speed * dt, v.y * speed * dt, enemyRadius(e));
  if (Math.abs(v.x) > 0.2) e.facing = v.x > 0 ? 1 : -1;
  e.moving = true;
}

/** One blow of his hands. */
function blow(w: World, e: Enemy, p: Player, def: FighterDef, damage: number, knock: number): void {
  const m = e.fighter!, d = dist(e.x, e.y, p.x, p.y);
  w.events.push({ type: 'rune', what: 'foeSwing', x: e.x, y: e.y, a: m.aim, b: def.reach, c: def.arc, id: e.id });
  if (d > def.reach + 13 || Math.abs(angleDiff(m.aim, Math.atan2(p.y - e.y, p.x - e.x))) > def.arc / 2 + 0.2) return;
  const res = foeBlow(w, p, e, damage, { melee: true, x: e.x, y: e.y, knock });
  if (res === 'perfect') { cancelBy(w, 'foe', e.id); set(e, 'reel'); breakPoise(w, e, turnedStun()); }
}

/** He begins to show a technique. */
function startCast(w: World, e: Enemy, def: FighterDef): void {
  const m = e.fighter!, next = readPatterns(w, e);
  const dur = def.castWind * tuned(w, 'teleWind');
  openTele(w, e, next.real, dur, next.fake);
  m.last = next.real.pattern;
  set(e, 'castWind');
}

/** One step of a sparring partner (every body with a `fighter`: src/sim/enemies.ts hands him here instead of his row's own ways). */
export function stepFighter(w: World, e: Enemy, dt: number): void {
  const m = e.fighter!, def = FIGHTERS[m.kind];
  m.lungeCd -= dt; m.castCd -= dt; m.ripCd -= dt; m.struckT += dt;
  m.press = Math.max(0, m.press - RUNE_FEEL.pressFade * dt);
  if (m.throughT > 0) m.throughT = Math.max(0, m.throughT - dt);
  const p = nearestPlayer(w, e.x, e.y);
  if (p) { e.dirX = Math.cos(m.aim); e.dirY = Math.sin(m.aim); }
  // --- one who only stands there (the dummy, a passive partner): he goes back to his mark
  if (!def.combo.length) {
    m.guarding = false; m.tele = null;
    const d = dist(e.x, e.y, m.homeX, m.homeY);
    const crowded = !!p && dist(e.x, e.y, p.x, p.y) < enemyRadius(e) + 13 + 3; // (you stand against him: he does not shove his way home through you)
    if (d > 3 && !crowded && Math.abs(e.kx) + Math.abs(e.ky) < 40) { const s = Math.min(d, 240 * dt); moveBody(w.floor, e, ((m.homeX - e.x) / d) * s, ((m.homeY - e.y) / d) * s, enemyRadius(e)); }
    if (p) m.aim = Math.atan2(p.y - e.y, p.x - e.x);
    return;
  }
  if (!p) { set(e, 'idle'); m.guarding = false; m.tele = null; return; }
  const face = (): void => { m.aim = Math.atan2(p.y - e.y, p.x - e.x); e.facing = p.x >= e.x ? 1 : -1; };
  if (w.rune?.clash?.foe === e.id) { e.state = 'clash'; m.guarding = false; face(); return; }
  const d = dist(e.x, e.y, p.x, p.y), tempo = tuned(w, 'comboTempo'), speed = def.speed * tuned(w, 'enemySpeed') * elementSpeed(e);
  const rng = rngOf(w), reach = def.reach + 8;
  switch (e.state) {
    case 'lungeWind':
      if (e.stateT < (def.lungeWind / tempo) * 0.7) face();
      if (e.stateT >= def.lungeWind / tempo) { set(e, 'lunge'); m.throughT = 0; }
      return;
    case 'lunge': {
      const before = { x: e.x, y: e.y };
      walk(w, e, { x: Math.cos(m.aim), y: Math.sin(m.aim) }, def.lungeSpeed * tuned(w, 'enemySpeed') * elementSpeed(e), dt);
      const stuck = dist(before.x, before.y, e.x, e.y) < 1;
      if (d <= def.reach * 0.85 || e.stateT >= def.lungeTime || stuck) {
        face(); blow(w, e, p, def, def.lungeDamage, 150);
        m.lungeCd = def.lungeEvery * rng.range(0.85, 1.2);
        if (e.state === 'lunge') { m.i = 1; set(e, 'gap'); }
      }
      return;
    }
    case 'blowWind': {
      const wind = (def.comboWind * (m.i === 0 ? 1.15 : 0.8)) / tempo;
      if (e.stateT < wind * 0.6) { face(); if (d > def.reach * 0.7) walk(w, e, { x: Math.cos(m.aim), y: Math.sin(m.aim) }, speed * 0.7, dt); }
      if (e.stateT >= wind) {
        blow(w, e, p, def, def.combo[m.i] ?? def.combo[0], m.i === def.combo.length - 1 ? 190 : 60);
        if (e.state !== 'blowWind') return; // (it was turned: he reels)
        m.i++;
        set(e, m.i < def.combo.length ? 'gap' : 'rest');
      }
      return;
    }
    case 'gap':
      face();
      if (d > def.reach * 2.2) { set(e, 'idle'); return; } // (you are gone: the string is over)
      if (e.stateT >= def.comboGap / tempo) set(e, 'blowWind');
      return;
    case 'rest':
      if (m.press >= RUNE_FEEL.pressGuard) { m.press = 0; set(e, 'guard'); m.guarding = true; m.riposte = false; return; } // (struck and struck again while he stands open: up goes his guard)
      if (e.stateT >= def.rest / tempo) {
        if (rng.chance(def.guardChance)) { set(e, 'guard'); m.guarding = true; m.riposte = false; } else set(e, 'idle');
      }
      return;
    case 'guard':
      m.guarding = true; face();
      if (m.riposte) {
        m.riposte = false;
        if (m.ripCd <= 0 && d <= reach + 20) { m.ripCd = 1.3; m.guarding = false; set(e, 'ripWind'); return; }
      }
      if (e.stateT >= def.guardTime) { m.guarding = false; set(e, 'idle'); }
      return;
    case 'ripWind':
      if (e.stateT >= 0.17 / tempo) { blow(w, e, p, def, def.combo[0] * 1.3, 120); if (e.state === 'ripWind') { m.i = 1; set(e, def.combo.length > 1 ? 'gap' : 'rest'); } }
      return;
    case 'castWind': {
      const t = m.tele;
      if (!t) { set(e, 'idle'); return; }
      t.t += dt;
      if (t.t < t.dur * 0.75) face();
      if (t.fake && t.t >= t.dur * MIXUP.feintAt) { unmask(w, e); return; }
      if (t.t >= t.dur) {
        const tech = compile(t.runes);
        m.tele = null;
        castTech(w, 'foe', e.id, tech, { aim: m.aim });
        m.busy = techSpan(tech) + 0.35; m.castCd = def.castEvery * rng.range(0.85, 1.15);
        set(e, 'cast');
      }
      return;
    }
    case 'cast':
      if (e.stateT >= m.busy) set(e, 'idle');
      return;
    case 'reel': // (he was staggered, or a clash went against him: he gathers himself)
      m.guarding = false; m.tele = null; m.i = 0; m.lungeCd = Math.max(m.lungeCd, 0.5);
      set(e, 'idle');
      return;
    case 'clash':
      set(e, 'idle');
      return;
    default: {
      m.guarding = false; face();
      if (m.press >= RUNE_FEEL.pressGuard && d <= reach + 30) { m.press = 0; set(e, 'guard'); m.guarding = true; m.riposte = false; return; }
      const clear = clearLine(w.floor, e.x, e.y, p.x, p.y);
      if (def.patterns.length && m.castCd <= 0 && d > 70 && d < 470 && clear) { startCast(w, e, def); return; }
      if (def.lungeRange > 0 && m.lungeCd <= 0 && d > def.reach + 40 && d < def.lungeRange && clear) { set(e, 'lungeWind'); return; }
      if (m.slot !== undefined) {
        // (one of a squad: he walks to his own side of you, and only two of them strike at once)
        const others = w.enemies.filter((o) => !o.dead && o.fighter?.slot !== undefined).sort((x, y) => x.fighter!.slot! - y.fighter!.slot!);
        const lead = others[0] ?? e;
        const a0 = Math.atan2(lead.y - p.y, lead.x - p.x) + others.indexOf(e) * ((Math.PI * 2) / Math.max(1, others.length));
        // (he goes ROUND you to it, never through you: a step of the way round at a time)
        const cur = Math.atan2(e.y - p.y, e.x - p.x), turn = Math.max(-0.7, Math.min(0.7, turnTo(a0, cur))), ring = def.reach * RUNE_FEEL.squadRing;
        const sx = p.x + Math.cos(cur + turn) * ring, sy = p.y + Math.sin(cur + turn) * ring;
        const busy = others.filter((o) => o !== e && (o.state === 'blowWind' || o.state === 'gap')).length;
        if (d <= reach && busy < 2 && e.cd <= 0 && Math.abs(turnTo(a0, cur)) < 0.5) { m.i = 0; e.cd = rng.range(0.5, 1.1); set(e, 'blowWind'); return; }
        if (dist(e.x, e.y, sx, sy) > 14) walk(w, e, dirToSpot(w, e, sx, sy, enemyRadius(e)), speed, dt);
        return;
      }
      if (d <= reach) { m.i = 0; set(e, 'blowWind'); return; }
      walk(w, e, dirToPlayer(w, e, p, enemyRadius(e)), speed, dt);
    }
  }
}
RUNE.fight = stepFighter;

/** A fighter whose footing broke, or who was stunned, loses what he was doing (asked every step: a stunned body's own step never runs). */
export function tendFighters(w: World): void {
  for (const e of w.enemies) {
    const m = e.fighter;
    if (!m || e.dead || e.stunT <= 0 || e.state === 'reel') continue;
    if (w.rune?.clash?.foe === e.id) w.rune.clash = null;
    cancelBy(w, 'foe', e.id);
    m.tele = null; m.guarding = false;
    set(e, 'reel');
  }
}
