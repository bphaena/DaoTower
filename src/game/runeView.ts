// THE RUNE WORLD ON THE SCREEN (Shot 1 of the `rune-tower` branch; the owner, archive N156).
//
// Everything the Rune Dojo adds to what the scene draws and hears, kept out of GameScene.ts: its keys, the hands that
// strike, the Qi Shield's aura and its gold flash, the rune sigils over a caster's head, every technique loose in the
// world, the callouts of a clash, the dummy's board. No rule of the game is here (src/sim/runes.ts and its neighbours).

import type Phaser from 'phaser';
import { playSound } from '../assets/loader';
import { STRAIN } from '../data/skilltable';
import { DOJO, FIGHTERS, RUNES, RUNE_FEEL, SPAR_MODES } from '../data/runes';
import { heroLook } from '../assets/hero';
import { answersTo, dummyOf, inDojo, matchesNow, runeBody, runesToBeat, techLabel, weaponDef, type RuneAct } from '../sim/sim';
import type { Enemy, InputCmd, Player, SimEvent } from '../sim/types';
import { TEST_HOOKS } from './env';
import { drawDojoBar, drawRack } from './menus/dojoBar';
import { drawTuner } from './menus/tunerBox';
import { drawWorkbench } from './menus/workbenchBox';
import { type Call, RV, resetRuneView, type RuneHost } from './runeState';
import { css, type Ui } from './ui';

type RuneEvent = Extract<SimEvent, { type: 'rune' }>;
const HAND_FORMS = ['slash', 'thrust', 'palm'], CAST_FORMS = ['beam', 'wave', 'nova', 'bolt', 'slam'];
const STATION_WORDS: Record<string, string> = { dojoBench: 'TECHNIQUE WORKBENCH', dojoRack: 'WEAPON RACK', dojoGong: 'SPARRING GONG', dojoDoor: 'TOWER PORTAL' };
const STATION_HINT: Record<string, string> = { dojoBench: '[E] or [B]  make your techniques', dojoRack: '[E]  weapons, and the rune roller', dojoGong: '[E]  the next sparring partner', dojoDoor: 'walk in: Tower Floor 1' };

// ------------------------------------------------------------------ keys

/** The scene has made its world: the rune world's own keys, and what the browser check reads. */
export function runeStart(m: RuneHost): void {
  resetRuneView();
  if (!m.world.rune) return;
  const kb = m.input.keyboard!;
  RV.space = kb.addKey('SPACE');
  const free = (): boolean => !m.paused && !m.me.menu && m.world.status === 'playing';
  kb.on('keydown-B', (ev: KeyboardEvent) => { if (!ev.repeat && free()) RV.bench = !RV.bench; });
  kb.on('keydown-T', (ev: KeyboardEvent) => { if (!ev.repeat && free()) { RV.tuner = !RV.tuner; playSound(m, 'switch'); } });
  kb.on('keydown-G', (ev: KeyboardEvent) => { if (!ev.repeat && free()) m.actions.push({ type: 'rune', op: 'home' }); });
  if (TEST_HOOKS) {
    const hook = (window as unknown as { __dst: Record<string, unknown> }).__dst;
    hook.rune = () => ({ bench: RV.bench, rack: RV.rack, tuner: RV.tuner, slot: RV.slot, tab: RV.tab, copied: RV.copied, calls: [...RV.calls.map((c) => c.text), ...(RV.big ? [RV.big.text] : [])], said: RV.said?.text ?? '', punchAge: (RV.now - (RV.punch[m.me.id]?.at ?? -1e9)) / 1000, punchHand: RV.punch[m.me.id]?.hand ?? -1 });
    hook.runeOpen = (what: 'bench' | 'rack' | 'tuner', on: boolean) => { RV[what] = !!on; };
    hook.runeMatch = () => matchesNow(m.world, m.me); // which of the keys 1 to 4 (and R) would counter what is shown now
    // (the check gives itself a technique that answers what is shown, as a player would have made one at the workbench)
    hook.runeAnswer = (slot: number) => { const theirs = runesToBeat(m.world, m.me), a = theirs ? answersTo(theirs)[0] : undefined; if (!a) return null; const runes = RUNES[a].tab === 'form' ? [a] : ['palm', a]; m.actions.push({ type: 'rune', op: 'set', n: slot, runes }); return runes; };
  }
}

/** The keys of a rune world: RMB or Space holds the Qi Shield, F kicks, 1 to 4 are the techniques, R is the weapon's own. */
export function runeCmd(m: RuneHost, cmd: InputCmd): InputCmd {
  if (!m.world.rune) return cmd;
  const menu = !!m.me.menu || RV.bench || RV.rack, ptr = m.input.activePointer;
  return { ...cmd, rune: cmd.belt, belt: 0, wskill: cmd.reload, reload: false, guard: !menu && (ptr.rightButtonDown() || !!RV.space?.isDown), kick: !menu && m.keys.F.isDown, fire: cmd.fire && !menu };
}

// ------------------------------------------------------------------ what is heard

const RISE = 26; // a callout rises this many pixels a second (all of them alike, so they keep their distance)
const callTop = (c: Call): number => c.y - ((RV.now - c.at) / 1000) * RISE - c.size - 2, callFoot = (c: Call): number => c.y - ((RV.now - c.at) / 1000) * RISE + (c.sub ? 17 : 0) + 2;
/** Words over the fight. The great ones (COUNTER!) go one at a time to the HUD's own place for them; the small ones rise where it happened, and a new one starts above any still there: none lies on another. */
const call = (text: string, x: number, y: number, color: string, size = 18, dur = 0.9, sub?: string): void => {
  if (!text) return;
  const mine: Call = { text, sub, x, y, at: RV.now, dur, size, color };
  if (size >= 28) { RV.big = mine; return; }
  for (let i = 0; i < 8; i++) { const hit = RV.calls.find((c) => Math.abs(c.x - x) < 190 && callTop(c) < callFoot(mine) && callFoot(c) > callTop(mine)); if (!hit) break; mine.y = callTop(hit) - (mine.sub ? 17 : 0) - 3; }
  RV.calls.push(mine); if (RV.calls.length > 24) RV.calls.shift();
};
const flash = (color: number, a: number, dur: number): void => { RV.flash = { color, a, dur, at: RV.now }; };
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const fx = (kind: (typeof RV.fx)[number]['kind'], x: number, y: number, a: number, b: number, c: number, color: number, dur: number): void => { RV.fx.push({ kind, x, y, a, b, c, color, at: RV.now, dur }); if (RV.fx.length > 80) RV.fx.shift(); };

/** One thing the rules told of the rune world: its sound, its flash, its words. */
export function runeEvent(m: RuneHost, ev: RuneEvent): void {
  const cam = m.cameras.main, w = m.world, mine = ev.id === undefined || ev.id === m.me.id;
  switch (ev.what) {
    case 'cast': {
      const form = ev.runes?.find((r) => RUNES[r]?.tab === 'form') ?? '';
      if (ev.a === 1 && ev.id !== undefined) {
        const p = w.players.find((q) => q.id === ev.id), b = p ? runeBody(w, p.id) : null;
        const hasForm = !!form, f = hasForm ? form : b ? weaponDef(b.weapon).form : 'palm';
        if (p && b) RV.punch[p.id] = { at: RV.now, aim: p.aim, hand: b.hand, form: f, pose: HAND_FORMS.includes(f) ? 'strike' : CAST_FORMS.includes(f) ? 'cast' : 'none' };
      }
      playSound(m, form === 'palm' || form === '' ? 'punch' : HAND_FORMS.includes(form) ? 'swing' : form === 'kick' ? 'kick' : 'runeCast');
      break;
    }
    case 'arc':
      // (a fist is its own picture: where it lands there is only a small spark, never a white sweep over the one struck)
      if (ev.text === 'palm') fx('spark', ev.x + Math.cos(ev.a ?? 0) * (ev.b ?? 40) * 0.8, ev.y - 14 + Math.sin(ev.a ?? 0) * (ev.b ?? 40) * 0.58, 0, 9, 0, ev.color ?? 0xffffff, 0.14);
      else fx('arc', ev.x, ev.y, ev.a ?? 0, ev.b ?? 60, ev.c ?? 1, ev.color ?? 0xffffff, 0.2);
      break;
    case 'foeSwing': fx('arc', ev.x, ev.y, ev.a ?? 0, ev.b ?? 60, ev.c ?? 1.6, 0xff5a4a, 0.2); playSound(m, 'swing'); break;
    case 'burst': fx('burst', ev.x, ev.y, ev.a ?? 80, 0, 0, ev.color ?? 0xffffff, 0.34); playSound(m, 'runeBurst'); cam.shake(110, 0.004); break;
    case 'beam': fx('beam', ev.x, ev.y, ev.a ?? 0, ev.b ?? 200, ev.c ?? 10, ev.color ?? 0xffffff, 0.16); playSound(m, 'runeBeam'); break;
    case 'loose': playSound(m, ev.text === 'dash' ? 'dash' : 'shot'); break;
    case 'fizz': fx('spark', ev.x, ev.y, 0, 14, 0, ev.color ?? 0xffffff, 0.2); break;
    case 'hit': fx('spark', ev.x, ev.y - 14, 0, (ev.a ?? 0) >= 25 ? 20 : 11, 0, ev.color ?? 0xffffff, 0.18); playSound(m, 'hit'); if ((ev.a ?? 0) >= 45) m.hitstop = Math.max(m.hitstop, 0.045); break;
    case 'guarded': call('GUARD', ev.x + 54, ev.y - 46, '#b8c8e0', 14, 0.5); playSound(m, 'runeBlock'); break;
    case 'struck': cam.shake(120, 0.005); break;
    case 'tele': playSound(m, 'runeTele'); break;
    case 'feint': call('IT WAS A FEINT', ev.x, ev.y - 150, '#d0a0ff', 16, 1.1); playSound(m, 'runeClash'); break;
    case 'feinted': call(ev.text ?? 'FEINT!', ev.x, ev.y - 120, '#d0a0ff', 30, 1.1, 'he showed you one thing and meant another'); playSound(m, 'deny'); break;
    case 'counter': {
      m.hitstop = Math.max(m.hitstop, RUNE_FEEL.clashHitstop);
      flash(0xfff0be, 0.4, 170); cam.shake(180, 0.007);
      const [a, b] = ev.runes ?? [];
      call(ev.text ?? 'COUNTER!', ev.x, ev.y - 120, '#ffd23e', 46, 1.3, a && b ? `${RUNES[a].short} beats ${RUNES[b].short}  ·  +${Math.round(ev.a ?? 0)} of his own power` : undefined);
      fx('ring', ev.x, ev.y - 20, 30, 170, 0, 0xffd23e, 0.4);
      playSound(m, 'runeCounter');
      break;
    }
    case 'clashOpen': playSound(m, 'runeClash'); break; // (his answer stands over him, with the time left: drawFighter)
    case 'stack3': {
      m.hitstop = Math.max(m.hitstop, 0.36);
      flash(0xffffff, 0.45, 320); cam.shake(380, 0.006);
      call(ev.text ?? 'COUNTER-COUNTER-COUNTER!', ev.x, ev.y - 130, '#ffffff', 40, 2, `THREE STACKED  ·  -${Math.round(ev.a ?? 0)}`);
      fx('ring', ev.x, ev.y - 20, 30, 320, 0, 0xffffff, 0.6); fx('ring', ev.x, ev.y - 20, 10, 220, 0, 0xffd23e, 0.5); fx('burst', ev.x, ev.y, 150, 0, 0, 0xffd23e, 0.5);
      playSound(m, 'runeStack');
      break;
    }
    case 'clashLost': call(ev.text ?? '', ev.x, ev.y - 120, '#ff5a4a', 30, 1.1, 'his answer lands'); playSound(m, 'curse'); break;
    case 'noMatch': call(ev.text ?? '', ev.x, ev.y, '#c8b8e0', 14, 0.7); break;
    case 'adapted': RV.said = { text: ev.text ?? '', id: ev.id ?? -1, at: RV.now }; playSound(m, 'counterStance'); break;
    case 'perfect': m.hitstop = Math.max(m.hitstop, 0.07); flash(0xffd75a, 0.3, 150); call('PERFECT!', ev.x, ev.y - 92, '#ffd23e', 26, 0.8); fx('ring', ev.x, ev.y - 12, RUNE_FEEL.shieldRadius, 130, 0, 0xffd23e, 0.35); playSound(m, 'runePerfect'); break;
    case 'block': call(`+${Math.round(ev.a ?? 0)} STRAIN`, ev.x + 58, ev.y - 34, '#c0a8ff', 14, 0.6); playSound(m, 'runeBlock'); break;
    case 'ward': call(`WARD -${Math.round(ev.a ?? 0)}`, ev.x + 58, ev.y - 34, '#8ad8ff', 13, 0.6); playSound(m, 'runeBlock'); break;
    case 'shieldUp': playSound(m, 'parrySwing'); break;
    case 'guardBreak': cam.shake(240, 0.009); flash(0xff503c, 0.32, 170); playSound(m, 'runeBreak'); break; // (the HUD says it: GUARD BROKEN · PUSH THROUGH)
    case 'ring': playSound(m, 'pushRing'); break;
    case 'ringPass': if (mine) playSound(m, 'pushPass'); break;
    case 'ringMiss': if (mine) playSound(m, 'pushMiss'); call('MISSED', ev.x + 70, ev.y - 40, '#ff5a4a', 18, 0.8); break;
    case 'broken': call((ev.b ?? 0) > 0 ? `BROKEN THROUGH  -${ev.b}` : 'HELD!', ev.x, ev.y - 96, (ev.b ?? 0) > 0 ? '#ff5a4a' : '#ffd23e', 30, 1.3, `${ev.a ?? 0} of ${STRAIN.pushes} rings met`); break;
    case 'break': call('STAGGERED!', ev.x, ev.y - 142, '#8ad8ff', 22, 0.9); fx('ring', ev.x, ev.y - 24, 20, 80, 0, 0x8ad8ff, 0.3); playSound(m, 'seal'); m.hitstop = Math.max(m.hitstop, 0.05); break;
    case 'launch': call('LAUNCHED', ev.x, ev.y - 142, '#ffe89a', 16, 0.7); break;
    case 'blink': fx('line', ev.x, ev.y - 14, ev.a ?? ev.x, (ev.b ?? ev.y) - 14, 0, 0xc8c0ff, 0.25); playSound(m, 'dash'); break;
    case 'step': playSound(m, 'dash'); break;
    case 'wardUp': fx('ring', ev.x, ev.y - 12, 20, 60, 0, 0x8ad8ff, 0.3); playSound(m, 'frost'); break;
    case 'deflect': fx('ring', ev.x, ev.y - 12, 20, ev.a ?? 90, 0, 0xffffff, 0.3); playSound(m, 'parrySwing'); break;
    case 'turned': call('TURNED BACK!', ev.x, ev.y - 70, '#ffffff', 20, 0.8); playSound(m, 'parry'); break;
    case 'chain': fx('line', ev.x, ev.y - 14, ev.a ?? ev.x, (ev.b ?? ev.y) - 14, 1, 0xfff07a, 0.2); break;
    case 'refund': call(`-${Math.round(ev.a ?? 0)} strain`, ev.x - 62, ev.y - 34, '#9fe08a', 12, 0.6); break;
    case 'notReady': playSound(m, 'deny'); break;
    case 'spent': playSound(m, 'deny'); call('SPENT', ev.x, ev.y - 70, '#ff5a4a', 18, 0.7); break;
    case 'kick': break;
    case 'swap': playSound(m, 'switch'); break;
    case 'armed': playSound(m, 'switch'); call(ev.text ?? '', ev.x, ev.y - 84, '#ffd23e', 28, 1.3); break; // (a weapon's name, and a partner's below: said in the HUD's own place for great words)
    case 'mode': playSound(m, 'menu'); call(ev.text ?? '', ev.x, ev.y - 130, '#ffe89a', 28, 1.2); break;
    case 'away': m.say(`THE TOWER  ·  FLOOR ${ev.a ?? 1}`, 'G: back to the Rune Dojo', '#c8c0ff', 2.6); break;
    case 'home': m.say('THE RUNE DOJO', '', '#ffd23e', 1.6); break;
    case 'station':
      if (ev.text === 'dojoBench') RV.bench = true;
      else if (ev.text === 'dojoRack') RV.rack = true;
      else if (ev.text === 'dojoGong') { const d = w.rune?.dojo, i = SPAR_MODES.findIndex((x) => x.id === d?.mode); m.actions.push({ type: 'rune', op: 'spar', id: SPAR_MODES[(i + 1) % SPAR_MODES.length].id }); playSound(m, 'bossRoom'); }
      break;
    default: break;
  }
}

// ------------------------------------------------------------------ the hands

/**
 * WHAT IS IN A CULTIVATOR'S HANDS (the owner, N156: "fix the downward fist-punch animation"). Bare hands are two
 * fists held at the chest; a strike sends one of them straight out along the aim and brings it back, the other
 * staying home, and they take turns. Thrown away from the eye they pass behind the body, toward it in front of it:
 * a punch thrown down the screen is a fist coming at you, never a weapon picture stood on its end.
 */
export function runeHands(m: RuneHost, p: Player, gun: Phaser.GameObjects.Image, time: number): void {
  const w = m.world;
  if (!w.rune) return;
  const b = runeBody(w, p.id), def = weaponDef(b.weapon), pn = RV.punch[p.id];
  const age = pn ? (time - pn.at) / 1000 : 9, live = age >= 0 && age < 0.3 && !!pn;
  const out = !live ? 0 : age < 0.07 ? age / 0.07 : 1 - (age - 0.07) / 0.23, ease = out * (2 - out);
  const aim = live ? pn.aim : p.aim, left = Math.cos(aim) < 0;
  const ux = Math.cos(aim), uy = Math.sin(aim), cx = p.x, cy = p.y - 22;
  // (two fists, then the two arms that carry them: each arm is stretched from its shoulder to its fist)
  const hands = (RV.hands[p.id] ??= [0, 1, 2, 3].map((i) => (i < 2 ? m.add.image(0, 0, 'fx_fist') : m.add.image(0, 0, 'fx_arm').setOrigin(0, 0.5))));
  const fists = def.id === 'fists', lk = heroLook(p);
  // (a bare forearm, a shade under the fist's colour: a sleeve of the robe's colour is lost against the robe, and a grey one reads as a blade)
  const forearm = (Math.round(((lk.skin >> 16) & 255) * 0.93) << 16) | (Math.round(((lk.skin >> 8) & 255) * 0.93) << 8) | Math.round((lk.skin & 255) * 0.93);
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1, h = hands[i], arm = hands[i + 2];
    const striking = live && (pn.pose === 'cast' || (pn.pose === 'strike' && fists && pn.hand === i));
    const reach = striking ? 14 + (pn.pose === 'cast' ? 14 : 46) * ease : b.guard ? 15 : 9, spread = striking ? (pn.pose === 'cast' ? 6 : 5) : 8;
    // (the hands are held at the chest, 44 above the feet of a picture 90 tall; a fist thrown down the screen goes past the feet, so it is seen on the floor and not on the robe)
    const fy = p.y - 44, hx = cx + ux * reach - uy * side * spread, hy = fy + uy * reach * (uy > 0 ? 0.82 : 0.72) + ux * side * spread * 0.72 + (b.guard ? -5 : 0);
    const sx = cx - uy * side * 10, sy = fy - 3 + ux * side * 10 * 0.72, near = striking ? Math.max(0, uy) * ease : 0;
    // (a fist being thrown is always seen, whichever way it goes; fists at rest are behind the body when he faces away)
    const show = !p.dead && (fists || (live && pn.pose === 'cast')), front = striking || uy >= -0.15;
    h.setPosition(hx, hy).setScale(striking ? 2.5 + near * 0.3 : 1.7).setTint(lk.skin).setDepth(p.y + (front ? 1.6 : -1.6)).setVisible(show);
    arm.setPosition(sx, sy).setRotation(Math.atan2(hy - sy, hx - sx)).setDisplaySize(Math.max(4, Math.hypot(hx - sx, hy - sy)), striking ? 14 : 10).setTint(forearm).setDepth(p.y + (front ? 1.5 : -1.5)).setVisible(show);
  }
  if (fists) { gun.setVisible(false); return; }
  // a weapon in the hand: a blade sweeps across its cut, a spear goes straight out, a staff turns all the way round
  const mine = live && pn.pose !== 'cast' && pn.form === def.form;
  const sweep = !mine ? 0 : def.form === 'slash' ? (0.5 - Math.min(1, age / 0.14)) * 2.2 * (left ? -1 : 1) : def.form === 'kick' ? (age / 0.3) * Math.PI * 2 : 0;
  const reach = 18 + (mine && def.form === 'thrust' ? 16 * ease : 0);
  gun.setTexture(`wpn_${def.look}`).setTint(0xf0f0ff).setScale(3).setRotation(aim + sweep).setFlipY(left)
    .setPosition(cx + Math.cos(aim + sweep) * reach, cy + 6 + Math.sin(aim + sweep) * reach * 0.72).setDepth(p.y + (Math.sin(aim + sweep) > -0.15 ? 1 : -1)).setVisible(!p.dead);
}

// ------------------------------------------------------------------ what is seen

const actColor = (a: RuneAct): number => { for (const id of Object.keys(a.s.n)) if (RUNES[id]?.tab === 'element') return RUNES[id].color; return RUNES[a.s.form]?.color ?? 0xffffff; };
function wedge(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, aim: number, width: number, color: number, alpha: number): void {
  g.fillStyle(color, alpha);
  if (width >= 6) { g.fillCircle(x, y, r); return; }
  g.slice(x, y, r, aim - width / 2, aim + width / 2, false).fillPath();
}
/** A row of rune sigils: dark plates with a bright edge, each rune's own mark in its own colour. Answers the row's width. */
function sigils(u: Ui, x: number, y: number, runes: readonly string[], size: number, edge: number, alpha = 1): number {
  const gap = 6, width = runes.length * size + (runes.length - 1) * gap;
  let x0 = x - width / 2;
  for (const id of runes) {
    const d = RUNES[id];
    if (!d) continue;
    u.rect(x0 - 2, y - 2, size + 4, size + 4, edge, alpha); u.rect(x0, y, size, size, 0x0b0710, 1); u.rect(x0 + 2, y + 2, size - 4, 3, d.color, 0.9);
    u.text(x0 + size / 2, y + size / 2 + 2, d.glyph, Math.round(size * 0.62), css(d.color), 0.5, 0.5);
    x0 += size + gap;
  }
  return width;
}
/** Which of your keys answers these runes ("[2]"), or what would ("WATER or DEFLECT"). */
function answerWords(m: RuneHost, theirs: readonly string[]): { text: string; have: boolean } {
  const hit = matchesNow(m.world, m.me), keys = hit.map((on, i) => (on ? (i < 4 ? `[${i + 1}]` : '[R]') : '')).filter(Boolean);
  if (keys.length) return { text: `ANSWER: ${keys.join(' ')}`, have: true };
  const need = answersTo(theirs).map((r) => RUNES[r].short);
  return { text: need.length ? `beaten by ${need.slice(0, 4).join(' / ')}` : 'nothing beats it: block or move', have: false };
}

function drawActs(m: RuneHost, time: number): void {
  const w = m.world, g = m.wui.g, u = m.wui;
  for (const a of w.rune!.acts) {
    if (a.dead) continue;
    const col = actColor(a), foe = a.side === 'foe', warn = foe ? 0xff4a3a : col;
    if (a.kind === 'zone') {
      const k = 0.5 + 0.5 * Math.sin(time / 130 + a.id);
      g.fillStyle(col, 0.14 + k * 0.08).fillCircle(a.x, a.y, a.r); g.lineStyle(3, col, 0.5 + k * 0.3).strokeCircle(a.x, a.y, a.r);
    } else if (!a.flying && a.t > 0 && a.n === 0) {
      // not landed yet: where it will land (an enemy's is a red warning that fills as it comes)
      const full = Math.max(0.05, a.s.wind + a.s.delay), k = Math.max(0, Math.min(1, 1 - a.t / full));
      if (a.kind === 'arc' && (foe || full > 0.3)) { wedge(g, a.x, a.y - 8, a.r, a.aim, a.s.width, warn, 0.1 + k * 0.22); wedge(g, a.x, a.y - 8, a.r * k, a.aim, a.s.width, warn, 0.22); }
      else if (a.kind === 'burst') { g.fillStyle(warn, 0.1 + k * 0.2).fillCircle(a.x, a.y, a.r); g.fillStyle(warn, 0.22).fillCircle(a.x, a.y, a.r * k); g.lineStyle(3, warn, 0.85).strokeCircle(a.x, a.y, a.r); }
      else if (a.kind === 'beam' && foe) g.lineStyle(3 + k * a.r * 1.4, warn, 0.2 + k * 0.3).lineBetween(a.x, a.y - 10, a.x + Math.cos(a.aim) * a.s.reach, a.y - 10 + Math.sin(a.aim) * a.s.reach);
      else if ((a.kind === 'shot' || a.kind === 'wave' || a.kind === 'dash') && foe) g.lineStyle(2, warn, 0.25 + k * 0.4).lineBetween(a.x, a.y - 10, a.x + Math.cos(a.aim) * Math.min(a.s.reach, 300), a.y - 10 + Math.sin(a.aim) * Math.min(a.s.reach, 300));
    } else if (a.kind === 'shot') {
      u.image(a.x, a.y - 12, 'fx_glow', 0.4 + a.r / 26, col).setAlpha(0.95);
      g.fillStyle(0xffffff, 0.95).fillCircle(a.x, a.y - 12, Math.max(3, a.r * 0.45));
      g.lineStyle(Math.max(3, a.r * 0.6), col, 0.5).lineBetween(a.x, a.y - 12, a.x - Math.cos(a.aim) * 30, a.y - 12 - Math.sin(a.aim) * 30);
      if (foe) g.lineStyle(2, 0xff4a3a, 0.9).strokeCircle(a.x, a.y - 12, a.r + 3);
    } else if (a.kind === 'wave') {
      for (let k = 0; k < 3; k++) { g.lineStyle(9 - k * 3, k === 0 ? col : 0xffffff, 0.75 - k * 0.2); g.beginPath(); g.arc(a.x - Math.cos(a.aim) * (a.r * 0.8 + k * 9), a.y - 10 - Math.sin(a.aim) * (a.r * 0.8 + k * 9), a.r * 1.25, a.aim - 0.85, a.aim + 0.85); g.strokePath(); }
      if (foe) { g.lineStyle(2, 0xff4a3a, 0.8); g.beginPath(); g.arc(a.x - Math.cos(a.aim) * a.r * 0.8, a.y - 10 - Math.sin(a.aim) * a.r * 0.8, a.r * 1.25 + 6, a.aim - 0.85, a.aim + 0.85); g.strokePath(); }
    } else if (a.kind === 'dash') {
      g.lineStyle(a.r * 1.2, col, 0.35).lineBetween(a.x, a.y - 12, a.x - Math.cos(a.aim) * 70, a.y - 12 - Math.sin(a.aim) * 70);
      g.lineStyle(4, 0xffffff, 0.8).lineBetween(a.x, a.y - 12, a.x - Math.cos(a.aim) * 46, a.y - 12 - Math.sin(a.aim) * 46);
    }
  }
}

function drawFx(m: RuneHost): void {
  const g = m.wui.g;
  RV.fx = RV.fx.filter((f) => RV.now - f.at < f.dur * 1000);
  for (const f of RV.fx) {
    const k = (RV.now - f.at) / (f.dur * 1000), o = 1 - k;
    if (f.kind === 'arc') {
      const full = f.c >= 6, a0 = full ? 0 : f.a - f.c / 2, a1 = full ? Math.PI * 2 : f.a + f.c / 2, lead = full ? a1 : a0 + (a1 - a0) * Math.min(1, k * 2.4 + 0.25);
      if (f.c < 0.7) { // a thrust: a straight line of it
        g.lineStyle(10 * o + 2, f.color, 0.85 * o).lineBetween(f.x + Math.cos(f.a) * 14, f.y - 10 + Math.sin(f.a) * 14, f.x + Math.cos(f.a) * f.b, f.y - 10 + Math.sin(f.a) * f.b);
        g.lineStyle(3, 0xffffff, o).lineBetween(f.x + Math.cos(f.a) * 14, f.y - 10 + Math.sin(f.a) * 14, f.x + Math.cos(f.a) * f.b, f.y - 10 + Math.sin(f.a) * f.b);
      } else {
        g.lineStyle(14 * o + 2, f.color, 0.75 * o); g.beginPath(); g.arc(f.x, f.y - 10, f.b * 0.82, a0, lead); g.strokePath();
        g.lineStyle(4 * o + 1, 0xffffff, 0.95 * o); g.beginPath(); g.arc(f.x, f.y - 10, f.b * 0.94, a0, lead); g.strokePath();
      }
    } else if (f.kind === 'burst') {
      g.fillStyle(f.color, 0.3 * o).fillCircle(f.x, f.y, f.a * (0.5 + k * 0.5));
      g.lineStyle(10 * o + 2, f.color, 0.9 * o).strokeCircle(f.x, f.y, f.a * (0.4 + k * 0.6)); g.lineStyle(3, 0xffffff, o).strokeCircle(f.x, f.y, f.a * (0.4 + k * 0.6));
    } else if (f.kind === 'beam') {
      const ex = f.x + Math.cos(f.a) * f.b, ey = f.y - 10 + Math.sin(f.a) * f.b;
      g.lineStyle(f.c * 2.6 * (0.6 + o * 0.6), f.color, 0.55 * o + 0.2).lineBetween(f.x, f.y - 10, ex, ey);
      g.lineStyle(f.c * 0.9, 0xffffff, 0.9 * o + 0.1).lineBetween(f.x, f.y - 10, ex, ey);
      g.fillStyle(0xffffff, 0.8 * o).fillCircle(ex, ey, f.c * 1.6);
    } else if (f.kind === 'line') {
      if (f.c) { // lightning: a broken line
        const mx = (f.x + f.a) / 2 + Math.sin(f.at) * 14, my = (f.y + f.b) / 2 + Math.cos(f.at) * 14;
        g.lineStyle(4, f.color, o).lineBetween(f.x, f.y, mx, my).lineBetween(mx, my, f.a, f.b);
      } else g.lineStyle(6 * o + 1, f.color, 0.8 * o).lineBetween(f.x, f.y, f.a, f.b);
    } else if (f.kind === 'spark') {
      for (let i = 0; i < 6; i++) { const a = i * 1.047 + f.at * 0.01, r0 = f.b * 0.3 + f.b * k, r1 = r0 + f.b * 0.6 * o; g.lineStyle(3, i % 2 ? 0xffffff : f.color, o).lineBetween(f.x + Math.cos(a) * r0, f.y + Math.sin(a) * r0, f.x + Math.cos(a) * r1, f.y + Math.sin(a) * r1); }
    } else g.lineStyle(8 * o + 1, f.color, o).strokeCircle(f.x, f.y, f.a + (f.b - f.a) * k);
  }
}

function drawShield(m: RuneHost, p: Player, time: number): void {
  const w = m.world, g = m.wui.g, u = m.wui, b = runeBody(w, p.id), R = RUNE_FEEL.shieldRadius, y = p.y - 12;
  if (p.dead) return;
  // (bodies close round you: a pale ring on the mats says which of them is you)
  if (w.enemies.some((e) => !e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 96)) { g.fillStyle(0xffffff, 0.22).fillEllipse(p.x, p.y - 2, 66, 27); g.lineStyle(6, 0x140c1c, 0.55).strokeEllipse(p.x, p.y - 2, 66, 27); g.lineStyle(3, 0xffffff, 0.95).strokeEllipse(p.x, p.y - 2, 66, 27); }
  if (b.goldT > 0) {
    // PERFECT: gold, all of it
    const k = Math.min(1, b.goldT / 0.3);
    u.image(p.x, y, 'fx_glow', 2.6 + (1 - k) * 1.2, 0xffd23e).setAlpha(0.9 * k);
    g.fillStyle(0xffe89a, 0.35 * k).fillCircle(p.x, y, R + 6); g.lineStyle(7, 0xffd23e, k).strokeCircle(p.x, y, R + 6); g.lineStyle(3, 0xffffff, k).strokeCircle(p.x, y, R + 1);
  } else if (b.guard) {
    const pulse = 0.5 + 0.5 * Math.sin(time / 90), perfect = b.perfectT > 0;
    u.image(p.x, y, 'fx_glow', 1.7, perfect ? 0xffffff : 0x7ad8ff).setAlpha(perfect ? 0.75 : 0.4);
    g.fillStyle(perfect ? 0xffffff : 0x7ad8ff, perfect ? 0.3 : 0.2).fillCircle(p.x, y, R);
    g.lineStyle(perfect ? 8 : 6, perfect ? 0xffffff : 0x7ad8ff, 0.85 + pulse * 0.15).strokeCircle(p.x, y, R); g.lineStyle(3, 0xffffff, 0.5 + pulse * 0.3).strokeCircle(p.x, y, R - 6);
    // (the arc of it that faces the aim is thicker: the shield has a front)
    g.lineStyle(9, 0xffffff, 0.9); g.beginPath(); g.arc(p.x, y, R + 4, p.aim - 0.7, p.aim + 0.7); g.strokePath();
  }
  if (b.ward > 0) { g.lineStyle(4, 0x8ad8ff, 0.9).strokeCircle(p.x, y, R + 12); g.lineStyle(1, 0xffffff, 0.8).strokeCircle(p.x, y, R + 16); u.text(p.x, p.y - 74, `WARD ${Math.ceil(b.ward)}`, 12, '#8ad8ff', 0.5, 1); }
  if (b.deflectT > 0) for (let i = 0; i < 3; i++) { const a = time / 70 + i * 2.094; g.lineStyle(5, 0xffffff, 0.8); g.beginPath(); g.arc(p.x, y, Math.min(70, b.deflectR * 0.6), a, a + 1.2); g.strokePath(); }
  // a ring to meet: a broken guard's, or a technique's past the limit
  const ring = b.brk ?? b.ring;
  if (ring) {
    const left = Math.max(0, STRAIN.pushTime - ring.t), hot = Math.abs(ring.t - STRAIN.pushTime) <= STRAIN.pushWindow, col = b.brk ? 0xff5a4a : 0xffd23e;
    g.lineStyle(hot ? 8 : 4, hot ? 0xffffff : col, 0.95).strokeCircle(p.x, y, 44);
    if (left > 0) g.lineStyle(5, col, 0.5 + 0.5 * (1 - left / STRAIN.pushTime)).strokeCircle(p.x, y, 44 + left * 330);
  }
  if (b.burnT > 0) u.image(p.x, p.y - 14, 'fx_glow', 1.5 + Math.sin(time / 60) * 0.3, 0xff7a2e).setAlpha(0.7);
}

function drawFighter(m: RuneHost, e: Enemy, time: number): void {
  const w = m.world, u = m.wui, g = u.g, mind = e.fighter!, def = FIGHTERS[mind.kind], v = m.cameras.main.worldView, head = e.y - 88;
  if (mind.kind !== 'dummy') {
    // who he is, his health, his footing (under his feet: over his head is for his runes)
    // (one of a squad is unnamed, and his bars are on the side away from you: over his head when he stands behind you, under his feet when in front)
    const you = w.players.reduce<Player | null>((a, q) => (!a || Math.hypot(q.x - e.x, q.y - e.y) < Math.hypot(a.x - e.x, a.y - e.y) ? q : a), null);
    const by = mind.slot !== undefined && you && e.y <= you.y ? head - 14 : e.y + 14;
    u.bar(e.x - 34, by, 68, 6, e.hp / e.maxHp, 0xff5a4a);
    if ((e.poiseMax ?? 0) > 0) u.bar(e.x - 34, by + 10, 68, 3, (e.poise ?? 0) / e.poiseMax!, e.stunT > 0 ? 0x8ad8ff : 0xffd23e);
    if (mind.slot === undefined) u.text(e.x, e.y + 30, def.name.toUpperCase(), 10, '#e8dcc0', 0.5, 0);
  }
  if ((e.airT ?? 0) > 0) u.text(e.x, e.y + 44, 'IN THE AIR', 12, '#ffe89a', 0.5, 0);
  if (mind.ward > 0) g.lineStyle(4, 0x8ad8ff, 0.9).strokeCircle(e.x, e.y - 14, 34);
  const clash = w.rune!.clash?.foe === e.id ? w.rune!.clash : null, t = mind.tele && e.stunT <= 0 ? mind.tele : null;
  const runes = clash ? clash.runes : t ? t.runes : null;
  if (mind.guarding && e.stunT <= 0) { g.lineStyle(6, 0xb8c8e0, 0.9); g.beginPath(); g.arc(e.x, e.y - 14, 30, mind.aim - 0.9, mind.aim + 0.9); g.strokePath(); if (!runes) u.text(e.x, head, 'GUARD', 13, '#b8c8e0', 0.5, 1); }
  let high = head; // the top of what stands over him
  if (runes) {
    // THE RUNES HE IS ABOUT TO LOOSE (or, in a clash, HIS ANSWER and the moment to answer it in). From his head up: which
    // of your keys answers it, the time left, the technique's name, its runes, large. Kept whole on the screen, under the
    // dojo's bar, wherever he stands.
    const blink = Math.floor(time / 70) % 2 === 0, size = clash ? 68 : Math.round(60 * (1 + Math.max(0, 0.25 - t!.t) * 0.9));
    const tall = 86 + size + (clash ? 28 : 0);
    const x = clamp(e.x, v.x + 160, v.right - 160), foot = Math.max(head - 4, v.y + 86 + tall);
    const left = clash ? Math.max(0, 1 - clash.t / clash.dur) : Math.max(0, 1 - t!.t / t!.dur), ans = answerWords(m, runes);
    const at = u.text(x, foot, ans.text, 17, ans.have ? '#9fe08a' : '#e8dcc0', 0.5, 1);
    u.rect(x - at.width / 2 - 8, foot - 23, at.width + 16, 24, 0x0b0710, 0.8);
    u.bar(x - 80, foot - 35, 160, 6, left, clash ? 0xff5a4a : 0xffd23e);
    const lab = u.text(x, foot - 45, techLabel(runes), 22, '#ffffff', 0.5, 1);
    u.rect(x - lab.width / 2 - 10, foot - 74, lab.width + 20, 31, 0x0b0710, 0.9); u.frame(x - lab.width / 2 - 10, foot - 74, lab.width + 20, 31, clash && blink ? 0xffffff : 0xff4a3a, 2, 0.95);
    sigils(u, x, foot - 82 - size, runes, size, clash && blink ? 0xffffff : 0xff4a3a);
    if (clash) u.text(x, foot - 88 - size, 'COUNTER-COUNTER!', 22, blink ? '#ffffff' : '#ff5a4a', 0.5, 1);
    high = foot - 84 - size - (clash ? 28 : 0);
    // (when it had to be moved to stay on the screen, a line says whose it is)
    if (Math.abs(x - e.x) > 4 || foot > head) g.lineStyle(2, 0xff4a3a, 0.7).lineBetween(x, foot + 2, e.x, e.y - 60);
  }
  // what a master says when he has been read
  if (RV.said && RV.said.id === e.id && RV.now - RV.said.at < 3400 && !clash) {
    const x = clamp(e.x, v.x + 290, v.right - 290), y = high - (runes ? 8 : 24) >= v.y + 114 ? high - (runes ? 8 : 24) : e.y + 84, s = u.text(x, y, `"${RV.said.text}"`, 15, '#ffe89a', 0.5, 1);
    u.rect(x - s.width / 2 - 8, y - 23, s.width + 16, 27, 0x0b0710, 0.88); u.frame(x - s.width / 2 - 8, y - 23, s.width + 16, 27, 0xc9a23a, 1, 0.9);
  }
}

function drawDummyBoard(m: RuneHost): void {
  const w = m.world, d = w.rune!.dojo, e = dummyOf(w), u = m.wui, v = m.cameras.main.worldView;
  if (!d || !e || !inDojo(w)) return;
  const st = d.dummy, live = w.time - st.lastT < DOJO.dummyWindow;
  // (it is read by the one at the dummy: from across the hall it is put away, so it never lies over anything else)
  if (!live && Math.hypot(m.me.x - e.x, m.me.y - e.y) > 330) return;
  // (over the dummy; when that would leave the screen, beside it)
  const over = e.y - 240 >= v.y + 84, x = clamp(over ? e.x - 118 : e.x + 54, v.x + 8, v.right - 244), y = over ? e.y - 240 : clamp(e.y - 150, v.y + 84, v.bottom - 262);
  u.rect(x, y, 236, 132, 0x0b0710, 0.86); u.frame(x, y, 236, 132, live ? 0xffd23e : 0x7d6c58, 2);
  u.text(x + 118, y + 6, 'TRAINING DUMMY', 12, '#ffd23e', 0.5, 0);
  const rows: [string, string][] = [['LAST HIT', String(st.last)], ['COMBO TOTAL', `${st.combo}  (${st.hits} hit${st.hits === 1 ? '' : 's'})`], ['DPS', String(st.dps)], ['STRAIN COST', String(Math.round(st.strain * 10) / 10)], ['KNOCKBACK', String(Math.round(st.knock))]];
  rows.forEach(([k, val], i) => { u.text(x + 10, y + 26 + i * 16, k, 12, '#b3a188'); u.text(x + 226, y + 26 + i * 16, val, 12, '#ffffff', 1, 0); });
  u.fit(x + 118, y + 110, st.runes.length ? st.runes.map((r) => RUNES[r]?.short ?? r).join(' + ') : 'strike it: it tells you what landed', 11, st.runes.length ? '#9fe08a' : '#b3a188', 220, 0.5, 0);
}

function drawStations(m: RuneHost, time: number): void {
  const w = m.world, u = m.wui, p = m.me, v = m.cameras.main.worldView;
  if (!inDojo(w)) return;
  for (const q of w.floor.props) {
    const name = STATION_WORDS[q.kind];
    if (!name) continue;
    const d = Math.hypot(p.x - q.x, p.y - q.y), near = d < 82, door = q.kind === 'dojoDoor';
    // (a name is kept on the screen, clear of the bar above and the techniques below: off the screen's edge it points the way)
    const x = clamp(q.x, v.x + 92, v.right - 92), y = clamp(door ? q.y + 44 : q.y - 96, v.y + 104, v.bottom - 122);
    u.text(x, y, name, near ? 15 : 13, near ? '#ffffff' : '#ffd23e', 0.5, 1);
    if (d < 190) u.text(x, y + 2, STATION_HINT[q.kind], 11, near ? '#ffe89a' : '#b3a188', 0.5, 0);
    if (door) u.image(q.x, q.y - 30, 'fx_glow', 2.6 + Math.sin(time / 300) * 0.3, 0x7d6cff).setAlpha(0.55);
  }
}

function drawCalls(m: RuneHost): void {
  const u = m.wui;
  RV.calls = RV.calls.filter((c) => RV.now - c.at < c.dur * 1000);
  for (const c of RV.calls) {
    const k = (RV.now - c.at) / (c.dur * 1000), a = Math.min(1, (1 - k) * 3.3), y = c.y - ((RV.now - c.at) / 1000) * RISE;
    u.text(c.x, y, c.text, c.size, c.color, 0.5, 1, a);
    if (c.sub) u.text(c.x, y + 2, c.sub, 13, '#ffffff', 0.5, 0, a);
  }
}

/** Once a frame, with the scene's world-space pen open: everything of the rune world. */
export function drawRunes(m: RuneHost, time: number): void {
  const w = m.world;
  if (!w.rune) return;
  RV.now = time;
  // (a screen that stills the world is open, or has closed: the rules are told)
  const still = RV.bench || RV.rack;
  if (!!w.rune.still !== still) m.actions.push({ type: 'rune', op: 'still', n: still ? 1 : 0 });
  drawActs(m, time);
  drawFx(m);
  for (const p of w.players) drawShield(m, p, time);
  for (const e of w.enemies) if (!e.dead && e.fighter) drawFighter(m, e, time);
  drawDummyBoard(m);
  drawStations(m, time);
  drawCalls(m);
  if (m.paused || m.me.menu || w.status !== 'playing') return;
  if (!RV.bench && !RV.rack) drawDojoBar(m); // (the workbench and the rack have the screen to themselves)
  if (RV.bench) drawWorkbench(m);
  if (RV.rack) drawRack(m);
  if (RV.tuner && !RV.bench && !RV.rack) drawTuner(m);
}
