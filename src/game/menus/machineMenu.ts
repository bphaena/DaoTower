// THE FURNACE OF NINE FORTUNES: the refining furnace, for weapons, as a slot machine (owner, 2026-12-19: "take up
// the whole screen", "obvious that the parts are reels", "cultivation themed"). Each part of the weapon is a reel.
// Lock the ones to keep, spin the rest. A pull re-rolls the numbers of the spinning parts and costs gems and
// durability; a weapon's first pull is free. The rules are src/sim/machine.ts; this only draws, and asks for a spin.
// It is this game's own machine: every picture here is drawn from the game's own shapes and colours.

import { playSound } from '../../assets/loader';
import { MACHINE } from '../../data/machine';
import { RARITIES } from '../../data/rarities';
import { PART_SLOTS, TRAITS, WEAPON_BASES, type StatLine } from '../../data/weapons';
import { effectiveStats, gearName, partsOf } from '../../sim/gear';
import { canSpin, dropChance, freeSpin, spinBreaks, spinCost, spinWear, upChance, type Landing } from '../../sim/machine';
import type { Action, Gear, SimEvent } from '../../sim/types';
import { css } from '../ui';
import { partPips } from './itemCard';
import { H, W, rarCol, type MenuHost } from './host';

// what the screen remembers between frames (the rules know nothing of it). It outlives a journey, so a new one empties it: resetMachine
const locks: Record<number, boolean[]> = {}; // which reels are locked, for each weapon
let pending: { gearId: number; t: number } | null = null; // a spin was asked for: no second pull until the rules answer (or 0.6 s pass)
let fx: { gearId: number; t: number; landings: Landing[]; jackpot: boolean; free: boolean; broke: boolean; told: number } | null = null; // the reels are turning

const FIRST_STOP = 1.3, STOP_GAP = 0.7, LINGER = 1.6;
const ROLL_SPEED = 16, SLOW = 0.6, SLOW_TILES = 3; // tiles a second at full roll; the last seconds, and the tiles rolled in them, slowing
const locksOf = (g: Gear): boolean[] => { const n = partsOf(g).length; const l = (locks[g.id] ??= []); while (l.length < n) l.push(false); l.length = n; return l; };
const busy = () => !!pending || !!fx;
/** Forget everything: no reel locked, nothing turning (a new journey, or one continued). */
export function resetMachine() { for (const id of Object.keys(locks)) delete locks[Number(id)]; pending = null; fx = null; }
/** The rules say a spin of the local player's happened (settled at once): start the reels turning. */
export function machineSpun(ev: Extract<SimEvent, { type: 'spin' }>) {
  fx = { gearId: ev.gearId, t: 0, landings: [...ev.landings], jackpot: ev.jackpot, free: ev.free, broke: ev.broke, told: 0 };
  pending = null;
}
/** What the screen remembers now, for the automated browser check (a copy: nothing can be changed through it). */
export const machineState = () => ({ locks: JSON.parse(JSON.stringify(locks)) as Record<number, boolean[]>, busy: busy() });

/** The number keys lock and free the reels; F pulls. (Returns what the rules must do, if anything.) */
export function machineKey(m: MenuHost, n: number): Action | null {
  const g = m.me.weapon;
  if (!g || busy()) return null;
  const l = locksOf(g);
  if (n >= 1 && n <= l.length) { l[n - 1] = !l[n - 1]; playSound(m, 'menu'); return null; }
  return n === 0 ? pull(m, g) : null;
}

function pull(m: MenuHost, g: Gear): Action | null {
  const l = locksOf(g);
  if (l.every(Boolean) || !canSpin(g, m.me) || m.me.gems < spinCost(g, l, m.me)) { playSound(m, 'deny'); return null; }
  pending = { gearId: g.id, t: 0 };
  return { type: 'spin', locked: [...l] };
}

export function drawMachine(m: MenuHost, g: Gear, time: number, dt: number) {
  const u = m.hud, p = m.me, parts = partsOf(g), l = locksOf(g);
  const kinds = PART_SLOTS[WEAPON_BASES[g.baseId].melee ? 'melee' : 'ranged'];
  const st = effectiveStats(g);
  const labels: Record<StatLine, string> = st.melee ? { damage: 'DAMAGE', fireRate: 'SPEED', magSize: 'REACH', reloadTime: 'FORCE' } : { damage: 'DAMAGE', fireRate: 'SPEED', magSize: 'QI CHARGE', reloadTime: 'RECHARGE' };
  const values: Record<StatLine, string> = { damage: st.damage.toFixed(1), fireRate: `${st.fireRate.toFixed(1)} / s`, magSize: st.melee ? `${Math.round(st.reach)}` : `${st.magSize}`, reloadTime: st.melee ? `${Math.round(st.knockback)}` : `${st.reloadTime.toFixed(2)} s` };

  // a spin that was asked for and has not happened (machineSpun ends the wait when it does): after a moment, it was refused
  if (pending) { pending.t += dt; if (pending.gearId !== g.id || pending.t > 0.6) pending = null; }
  if (fx && fx.gearId !== g.id) fx = null;
  const spun = fx ? fx.landings.map((x, i) => (x === 'locked' ? -1 : fx!.landings.slice(0, i).filter((y) => y !== 'locked').length)) : [];
  const stopAt = (i: number) => FIRST_STOP + STOP_GAP * spun[i];
  const lastStop = fx ? FIRST_STOP + STOP_GAP * (fx.landings.filter((x) => x !== 'locked').length - 1) : 0;
  if (fx) {
    if (fx.t === 0) playSound(m, 'portal'); // the reels start to turn
    fx.t += dt;
    // a sound as each reel stops
    const stopped = fx.landings.filter((x, i) => x !== 'locked' && fx!.t >= stopAt(i)).length;
    if (stopped > fx.told) {
      const i = fx.landings.findIndex((x, k) => x !== 'locked' && spun[k] === stopped - 1);
      playSound(m, fx.landings[i] === 'up' ? 'levelUp' : fx.landings[i] === 'down' ? 'deny' : 'menu');
      fx.told = stopped;
      if (fx.jackpot && stopped === fx.landings.length) { playSound(m, 'ascend'); m.cameras.main.flash(500, 255, 210, 62); }
      else if (fx.broke && stopped === fx.landings.filter((x) => x !== 'locked').length) { playSound(m, 'deny'); m.cameras.main.flash(300, 255, 60, 60); }
    }
    if (fx.t > lastStop + LINGER) fx = null;
  }
  const allDone = !fx || fx.t >= lastStop;
  const turning = (i: number) => !!fx && fx.landings[i] !== 'locked' && fx.t < stopAt(i);

  // ---- the hall and the cabinet
  u.rect(0, 0, W, H, 0x06030a, 0.96);
  u.text(640, 24, 'FURNACE OF NINE FORTUNES', 30, '#ffd23e', 0.5, 0.5);
  const CX = 150, CY = 92, CW = 980, CH = 470;
  const jack = !!fx && fx.jackpot && fx.t >= lastStop;
  u.rect(CX, CY, CW, CH, 0x1a0d08);
  u.frame(CX, CY, CW, CH, jack ? [0xffd23e, 0xffffff, 0xff7a2e][Math.floor(time / 80) % 3] : 0xc8922e, 4);
  u.frame(CX + 8, CY + 8, CW - 16, CH - 16, 0x5a3410, 2);
  // lanterns along the top and bottom: they chase each other, faster while the reels turn
  const beat = Math.floor(time / (fx && !allDone ? 70 : jack ? 50 : 260));
  for (let i = 0; i < 24; i++) for (const y of [CY + 22, CY + CH - 22]) {
    const on = (i + beat) % 3 === 0;
    u.rect(CX + 30 + i * 40 - 5, y - 5, 10, 10, on ? 0xffd23e : 0x4a2f10);
    if (on) u.rect(CX + 30 + i * 40 - 8, y - 8, 16, 16, 0xffd23e, 0.18);
  }

  // ---- the reels: one for each part
  const n = parts.length, RW = Math.min(250, Math.floor((CW - 80 - (n - 1) * 30) / n)), GAP = 30, x0 = 640 - (n * RW + (n - 1) * GAP) / 2;
  const RY = CY + 92, TH = 72; // three tiles show in each window: one tier better above, what it is in the middle, one tier worse below
  parts.forEach((q, i) => {
    const x = x0 + i * (RW + GAP), kind = kinds.find((k) => k.slot === q.slot), name = (kind?.name ?? q.slot).toUpperCase();
    const col = rarCol(q.rarity), spin = turning(i), hot = u.mx >= x && u.mx <= x + RW && u.my >= RY - 34 && u.my <= RY + TH * 3 + 108;
    u.text(x + RW / 2, RY - 20, `${i + 1}   ${name}`, 18, spin ? '#ffffff' : css(col), 0.5, 0.5);
    u.rect(x, RY, RW, TH * 3, 0x05030a);
    // The reel is a strip of tiles rolling downward. Tile 0 is what the part IS and comes to rest in the middle;
    // the tile above it is one tier better, the one below one tier worse. Farther tiles are only there to roll past.
    // It rolls fast, then slows over the last moment and settles with a small bounce.
    let left = 0, fast = false; // how many tiles are still to roll by
    if (spin) {
      const until = stopAt(i) - fx!.t;
      if (until > SLOW) { left = SLOW_TILES + (until - SLOW) * ROLL_SPEED; fast = true; }
      else { const k = 1 - until / SLOW, back = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2); left = SLOW_TILES * (1 - back); }
    }
    const top = RY, bottom = RY + TH * 3;
    for (let k = Math.ceil(left - 2); k <= Math.floor(left + 2); k++) {
      const ty = RY + TH + (k - left) * TH;
      const tier = k >= -1 && k <= 1 ? q.rarity - k : (((k * 7 + i * 3) % RARITIES.length) + RARITIES.length) % RARITIES.length;
      const y1 = Math.max(top, ty + 6), y2 = Math.min(bottom, ty + TH - 6), whole = ty + 6 >= top && ty + TH - 6 <= bottom;
      if (y2 <= y1) continue;
      if (tier < 0 || tier >= RARITIES.length) { if (whole && !fast) u.text(x + RW / 2, ty + TH / 2, k < 0 ? 'the highest there is' : 'the lowest there is', 11, '#5a4a6a', 0.5, 0.5); continue; }
      const mid = k === 0 && !spin, c = rarCol(tier);
      u.rect(x + 8, y1, RW - 16, y2 - y1, c, mid ? 0.9 : spin ? 0.6 : 0.16);
      if (whole) u.frame(x + 8, ty + 6, RW - 16, TH - 12, c, 2, mid ? 1 : 0.5);
      // (rolling fast the names are a blur: only the colours show)
      if (whole && !fast) u.text(x + RW / 2, ty + TH / 2, RARITIES[tier].name.toUpperCase(), mid ? 24 : 16, mid || spin ? '#ffffff' : css(c), 0.5, 0.5, mid || spin ? 1 : 0.6);
    }
    if (fast) for (let b = 0; b < 4; b++) u.rect(x + 8, RY + ((time / 3 + b * 54 + i * 17) % (TH * 3 - 6)), RW - 16, 3, 0xffffff, 0.12); // streaks
    // the win line across the middle
    u.rect(x - 6, RY + TH - 1, RW + 12, 3, 0xffd23e, 0.8); u.rect(x - 6, RY + TH * 2 - 2, RW + 12, 3, 0xffd23e, 0.8);
    u.frame(x, RY, RW, TH * 3, l[i] ? 0x8a8a9a : col, 3);
    // what this part gives the weapon
    const done = !fx || fx.landings[i] === 'locked' || fx.t >= stopAt(i);
    const by = RY + TH * 3 + 10;
    (kind?.lines ?? []).forEach((line, k) => u.text(x + RW / 2, by + 8 + k * 17, done ? `${labels[line]}  ${values[line]}` : `${labels[line]}  ...`, 13, '#ffffff', 0.5, 0.5));
    const mine = g.slots.filter((_, s) => s % n === i);
    u.text(x + RW / 2, by + 46, !done ? '...' : mine.length ? mine.map((t) => (t ? TRAITS[t].name : 'empty slot')).join('  ·  ') : 'no inscription slot', 11, done && mine.some(Boolean) ? '#ffd23e' : '#8a7aa0', 0.5, 0.5);
    const risk = !l[i] && canSpin(g, p) && spinBreaks(g, l, p) && dropChance(q) > 0;
    u.text(x + RW / 2, by + 63, `good fortune ${Math.round(upChance(q) * 100)}%${risk ? `   ·   may drop a tier ${Math.round(dropChance(q) * 100)}%` : ''}`, 11, risk ? '#ff8a8a' : '#c8b8e0', 0.5, 0.5);
    // locked: chained shut
    if (l[i]) {
      u.rect(x, RY, RW, TH * 3, 0x05030a, 0.55);
      u.rect(x, RY + TH * 1.5 - 16, RW, 32, 0x2a2a34, 0.95); u.frame(x, RY + TH * 1.5 - 16, RW, 32, 0xc8c8d0, 2);
      u.text(x + RW / 2, RY + TH * 1.5, 'LOCKED', 20, '#ffffff', 0.5, 0.5);
    }
    // how it landed
    if (fx && fx.landings[i] !== 'locked' && fx.t >= stopAt(i)) {
      const how = fx.landings[i], since = fx.t - stopAt(i), pop = Math.max(0, 1 - since * 2);
      const text = how === 'up' ? '▲  BETTER!' : how === 'down' ? '▼  DROPPED' : 'new numbers';
      if (how !== 'same') u.rect(x, RY, RW, TH * 3, how === 'up' ? 0xffd23e : 0xff3b3b, 0.35 * pop);
      // (over the top tile, on a dark plate so it reads whatever lies behind)
      u.rect(x + 3, RY + 3, RW - 6, TH - 6, 0x05030a, 0.9);
      u.text(x + RW / 2, RY + TH / 2, text, how === 'same' ? 16 : 22 + pop * 8, how === 'up' ? '#ffd23e' : how === 'down' ? '#ff5a5a' : '#c8b8e0', 0.5, 0.5);
    }
    const lb = u.button(x, by + 78, RW, 30, l[i] ? `[${i + 1}]  FREE THIS REEL` : `[${i + 1}]  LOCK THIS REEL`, !busy(), l[i] ? 0xc8c8d0 : col);
    if (lb || (hot && u.click && !busy() && u.my < RY + TH * 3)) { l[i] = !l[i]; playSound(m, 'menu'); }
  });
  if (jack) u.text(640, CY + 44, 'BREAKTHROUGH!   EVERY PART ROSE AT ONCE', 26, ['#ffd23e', '#ffffff', '#ff7a2e'][Math.floor(time / 80) % 3], 0.5, 0.5);
  else if (fx && allDone && fx.broke) u.text(640, CY + 44, 'IT BROKE!   The blacksmith must mend it before it is pulled again.', 20, '#ff5a5a', 0.5, 0.5);
  else if (fx && allDone && fx.free) u.text(640, CY + 44, 'That pull was free. From here a pull costs gems and durability.', 16, '#9af0a0', 0.5, 0.5);
  else u.text(640, CY + 44, fx && !allDone ? 'the reels turn...' : 'Each part of your weapon is a reel. Lock the ones you want to keep, then spin the rest for new numbers.', fx && !allDone ? 18 : 14, '#f0d8a0', 0.5, 0.5);

  // ---- below the cabinet: the weapon, the pull, your gems
  const by = CY + CH + 14, cost = spinCost(g, l, p), none = l.every(Boolean), poor = p.gems < cost;
  const free = freeSpin(g, p), broken = !canSpin(g, p), wear = spinWear(g, l, p), breaks = spinBreaks(g, l, p);
  const newHere = !p.machines.includes(MACHINE.id);
  const look = m.gearLook(g);
  u.image(190, by + 40, look.key, 5, look.tint);
  u.text(240, by + 12, allDone ? gearName(g) : '...', 20, allDone ? css(rarCol(g.rarity)) : '#c8b8e0');
  if (allDone) partPips(m, 242, by + 40, g, 22, 8);
  u.text(240, by + 56, `Breakthroughs ${g.breakthroughs} · Durability ${Math.round(g.durability)}%`, 12, g.durability < 25 ? '#ff5a5a' : '#c8b8e0');
  const can = !busy() && !none && !poor && !broken;
  const label = none ? 'EVERY REEL IS LOCKED' : broken ? 'BROKEN' : free ? '[F]  SPIN   ·   FREE' : `[F]  SPIN   ·   ${cost} gems`;
  if (u.button(500, by + 8, 280, 58, label, can, free && !none ? 0x9af0a0 : 0xffd23e)) { const a = pull(m, g); if (a) m.actions.push(a); }
  const bad = !none && (broken || poor || breaks);
  const hint = none ? 'free a reel to spin it'
    : broken ? 'the blacksmith must mend it before another pull'
    : free ? (newHere ? 'first pull at this machine: free, no risk' : "this weapon's first pull: free, no risk")
    : poor ? 'not enough gems'
    : breaks ? 'this pull BREAKS it: parts may drop a tier'
    : `this pull wears it by ${wear} durability`;
  u.text(640, by + 80, hint, 12, bad ? '#ff5a5a' : free && !none ? '#9af0a0' : '#c8b8e0', 0.5, 0.5);
  u.text(1090, by + 14, `${p.gems} gems`, 20, '#ffd23e', 1, 0);
  u.text(1090, by + 44, 'all reels better at once: BREAKTHROUGH', 11, '#c8b8e0', 1, 0);
  u.text(1090, by + 60, 'a pull wears the weapon; at 0 it breaks', 11, '#c8b8e0', 1, 0);
  u.text(1090, by + 74, 'and its spinning parts may drop a tier', 11, '#c8b8e0', 1, 0);
  u.text(640, H - 12, '[T] robe or boots     [Q] switch weapon     [E] close', 12, '#8a7aa0', 0.5, 0.5);
}
