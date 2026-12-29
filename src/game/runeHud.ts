// THE RUNE WORLD'S HUD (Shot 1 of the `rune-tower` branch; the owner, archive N156). In a rune world the game's own
// HUD is not drawn (no belt, no binds, no weapon cards): this is all of it. Health and strain at the top left; along
// the bottom the weapon in the hand, the four techniques on keys 1 to 4 (each with its runes, its strain, its rest, and
// a bright edge the moment it would COUNTER what an enemy is showing), then the kick, the shield and the dash.

import { STRAIN } from '../data/skilltable';
import { ENEMIES } from '../data/enemies';
import { FIGHTERS, M1, PATTERNS, RUNES, SKILL_SLOTS } from '../data/runes';
import { compileM1, inDojo, matchesNow, partnersOf, restOf, runeBody, runesToBeat, skillTech, techLabel, tolerance, weaponDef, weaponName, weaponSkill } from '../sim/sim';
import type { HudHost } from './hud';
import { H, W } from './menus/host';
import { RV, skillName } from './runeState';
import { css, type Ui } from './ui';

/** A row of small rune marks. */
function marks(u: Ui, x: number, y: number, runes: readonly string[], size = 18): void {
  runes.forEach((id, i) => { const d = RUNES[id]; if (!d) return; u.rect(x + i * (size + 3), y, size, size, 0x0b0710, 1); u.frame(x + i * (size + 3), y, size, size, d.color, 1, 0.9); u.text(x + i * (size + 3) + size / 2, y + size / 2 + 1, d.glyph, Math.round(size * 0.66), css(d.color), 0.5, 0.5); });
}

export function drawRuneHud(m: HudHost, time: number, dt: number): void {
  const u = m.hud, w = m.world, p = m.me, b = runeBody(w, p.id), tol = tolerance(p);

  // ---- the screen's colour for a moment (under everything else of the HUD)
  const fl = RV.flash;
  if (fl) { const k = (time - fl.at) / fl.dur; if (k < 0 || k >= 1) RV.flash = null; else u.rect(0, 0, W, H, fl.color, fl.a * (1 - k)); }

  // ---- health and strain
  u.bar(24, 24, 280, 22, p.hp / p.maxHp, p.hp < 30 ? 0xff3b3b : 0x35d455);
  u.text(164, 35, `HP ${Math.ceil(p.hp)} / ${p.maxHp}`, 16, '#ffffff', 0.5, 0.5);
  const over = p.strain >= tol - 1e-6, near = p.strain > tol * 0.75;
  u.bar(24, 54, 280, 14, Math.min(1, p.strain / tol), over ? 0xff3b3b : near ? 0xffa23e : 0x9a7aff);
  u.text(164, 61, `STRAIN ${Math.round(p.strain)} / ${tol}`, 11, '#ffffff', 0.5, 0.5);
  for (let i = 0; i < STRAIN.pushes; i++) u.rect(312 + i * 14, 54, 10, 14, i < p.pushes ? 0xffd23e : 0x3a2a4a);
  u.text(312, 26, 'PUSH-THROUGHS', 10, '#b3a188');
  u.text(312, 38, b.guard ? 'QI SHIELD UP: blows go into STRAIN' : over ? 'AT YOUR LIMIT' : '', 11, b.guard ? '#7ad8ff' : '#ff5a5a');

  // ---- a guardian of the Tower
  const boss = w.floor.bossAwake ? w.enemies.find((e) => e.bossRoom && ENEMIES[e.type].boss) : undefined;
  if (boss) { u.bar(340, 96, 600, 14, boss.hp / boss.maxHp, ENEMIES[boss.type].color); u.text(640, 114, ENEMIES[boss.type].name + (boss.stunT > 0 ? '  — STUNNED' : ''), 16, '#ffffff', 0.5, 0); }

  // ---- what a master has read of you
  const master = partnersOf(w).find((e) => e.fighter?.memory);
  if (master && inDojo(w)) {
    const mem = master.fighter!.memory!, known = FIGHTERS.master.patterns;
    u.text(24, 92, 'THE MASTER\'S TECHNIQUES', 11, '#b3a188');
    known.forEach((id, i) => { const read = mem.adapted.includes(id); u.text(24, 108 + i * 15, `${read ? '✗' : '·'} ${PATTERNS[id].name}${read ? '  ADAPTED' : ''}`, 11, read ? '#ff8a7a' : '#e8dcc0'); });
    if (mem.adapted.length >= known.length) u.text(24, 108 + known.length * 15, `mixing new forms  (${mem.mixups})`, 11, '#d0a0ff');
  }

  // ---- the one great callout (COUNTER!), in a place nothing else is written: under your feet, over the techniques
  const big = RV.big;
  if (big) {
    const k = (time - big.at) / (big.dur * 1000);
    if (k < 0 || k >= 1) RV.big = null;
    else { const pop = 1 + Math.max(0, 1 - k * 8) * 0.35, a = Math.min(1, (1 - k) * 3.3); u.text(640, 470, big.text, Math.round(big.size * pop), big.color, 0.5, 0.5, a); if (big.sub) u.text(640, 506, big.sub, 15, '#ffffff', 0.5, 0.5, a); }
  }

  // ---- the banner
  if (m.banner.t > 0) {
    m.banner.t -= dt;
    const a = Math.min(1, m.banner.t * 2);
    u.text(640, 170, m.banner.text, 40, m.banner.color, 0.5, 0.5, a);
    if (m.banner.sub) u.text(640, 206, m.banner.sub, 16, '#ffffff', 0.5, 0.5, a);
  }

  // ---- the bottom row
  const y = H - 92, hit = matchesNow(w, p), theirs = runesToBeat(w, p);
  const box = (x: number, wd: number, edge: number, glow: boolean): void => {
    u.rect(x, y, wd, 64, 0x120a1c, 0.92);
    if (glow) { const k = 0.5 + 0.5 * Math.sin(time / 60); u.frame(x - 3, y - 3, wd + 6, 70, 0x9fe08a, 4, 0.6 + k * 0.4); }
    u.frame(x, y, wd, 64, edge, 2, 0.95);
  };
  const rest = (x: number, wd: number, cd: number, max: number): void => { if (cd > 0) { u.rect(x + 2, y + 2, (wd - 4) * Math.min(1, cd / Math.max(0.01, max)), 60, 0x000000, 0.62); u.text(x + wd - 8, y + 27, `${cd.toFixed(1)}s`, 13, '#ffffff', 1, 0); } }; // (beside the rune marks: never over the name)
  // the weapon in the hand
  const wd = weaponDef(b.weapon), wsk = weaponSkill(b.weapon);
  box(24, 250, 0xc9a23a, !!wsk && hit[4]);
  u.fit(34, y + 6, weaponName(b.weapon), 14, '#ffd23e', 232);
  marks(u, 34, y + 26, b.weapon.runes);
  u.text(34 + b.weapon.runes.length * 21 + (b.weapon.runes.length ? 4 : 0), y + 28, b.weapon.runes.length === 1 ? 'on every strike' : wsk ? '[R] weapon skill' : 'no runes', 11, wsk ? '#ffffff' : '#b3a188');
  u.text(34, y + 48, `[LMB] ${Math.round(compileM1(b.weapon).damage)} · ${RUNES[wd.form].short}   [Q] ${weaponName(b.alt)}`.slice(0, 38), 10, '#b3a188');
  if (wsk) rest(24, 250, b.cd[4], b.cdMax[4]);
  // the four techniques
  for (let i = 0; i < SKILL_SLOTS; i++) {
    const x = 286 + i * 166, runes = b.skills[i] ?? [], t = skillTech(b, i), glow = hit[i], pushed = p.strain + t.strain > tol + 1e-6;
    box(x, 158, glow ? 0x9fe08a : runes.length ? 0x7d6c58 : 0x3a2a3a, glow);
    u.text(x + 8, y + 6, `[${i + 1}]`, 14, glow ? '#9fe08a' : '#ffd23e');
    u.fit(x + 40, y + 7, runes.length ? skillName(runes) : 'empty', 13, '#ffffff', 112);
    marks(u, x + 8, y + 26, runes);
    if (runes.length) u.text(x + 8, y + 48, glow ? 'COUNTER!  press it now' : `strain ${t.strain}${pushed ? '  PAST LIMIT' : ''}`, 10, glow ? '#9fe08a' : pushed ? '#ff8a7a' : '#b3a188');
    rest(x, 158, b.cd[i], b.cdMax[i]);
  }
  // kick, shield, dash
  const small = (x: number, key: string, name: string, cd: number, max: number, color: number, on = false): void => {
    u.rect(x, y, 96, 64, 0x120a1c, 0.92); u.frame(x, y, 96, 64, on ? 0xffffff : color, on ? 3 : 2, 0.95);
    u.text(x + 48, y + 16, key, 13, css(color), 0.5, 0.5); u.text(x + 48, y + 38, name, 12, '#ffffff', 0.5, 0.5);
    if (cd > 0) { u.rect(x + 2, y + 2, 92 * Math.min(1, cd / Math.max(0.01, max)), 60, 0x000000, 0.62); u.text(x + 48, y + 54, `${cd.toFixed(1)}s`, 11, '#ffffff', 0.5, 0.5); }
  };
  small(954, '[F]', 'KICK', b.cd[5], Math.max(b.cdMax[5], M1.kick.cooldown), 0xffb42e);
  small(1056, '[RMB]', b.goldT > 0 ? 'PERFECT' : 'QI SHIELD', b.regripT, 0.5, b.goldT > 0 ? 0xffd23e : 0x7ad8ff, b.guard);
  small(1158, '[SHIFT]', 'DASH', p.dashN > 0 ? 0 : p.dashCd, restOf(p, 'dash'), 0x5af0ff);
  u.text(640, H - 14, 'LMB strike · RMB or Space: Qi Shield (tap as the blow lands: PERFECT) · 1 2 3 4 techniques · R weapon skill · F kick · Shift dash · Q swap · B workbench · T tuner', 10, '#8a7a90', 0.5, 0.5);

  // ---- what E would use (the Tower's own things: a portal, a chest)
  const target = m.hands.e;
  if (target && !p.dead) u.fit(640, H - 150, `[E] ${target.label}`, 20, '#ffffff', 700, 0.5, 0.5, 12);

  // ---- the moment's words
  const clash = w.rune?.clash;
  if (p.dead) u.text(640, 300, inDojo(w) ? 'DOWN  ·  on your feet again in a moment' : 'YOU FELL  ·  back to the dojo', 30, '#ff5a4a', 0.5, 0.5);
  else if (b.brk) {
    u.rect(340, 232, 600, 62, 0x1a0a10, 0.82); u.frame(340, 232, 600, 62, 0xff3b3b, 2, 0.6 + Math.sin(time / 90) * 0.3);
    u.text(640, 250, 'GUARD BROKEN  ·  PUSH THROUGH', 24, '#ff5a5a', 0.5, 0.5);
    u.text(640, 277, `press RMB (or a technique key) as the ring closes  ·  ring ${Math.min(b.brk.rings, b.brk.ring + 1)} of ${b.brk.rings}`, 16, '#ffffff', 0.5, 0.5);
  } else if (b.ring) { u.text(640, 250, 'PUSH BEYOND', 28, '#ffd23e', 0.5, 0.5); u.text(640, 278, `press [${b.ring.slot < 4 ? b.ring.slot + 1 : 'R'}] again as the ring closes`, 14, '#ffffff', 0.5, 0.5); }
  else if (p.stunT > 0) u.text(640, 262, p.stunKind === 'miss' ? 'STAGGERED' : 'GUARD BROKEN', 22, '#ff5a5a', 0.5, 0.5);
  else if (clash && clash.by === p.id) {
    // (his answer stands over him, with the time left: the screen's edge burns while the window is open)
    u.frame(4, 4, W - 8, H - 8, 0xff5a4a, 8, 0.45 + Math.sin(time / 50) * 0.3);
  } else if (theirs && hit.some(Boolean)) u.text(640, y - 22, 'YOU HAVE THE ANSWER: the lit technique is a COUNTER', 14, '#9fe08a', 0.5, 0.5);
}
