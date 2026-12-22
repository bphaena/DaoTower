// THE FURNACE OF NINE FORTUNES: the refining furnace, for weapons, as a slot machine (owner, 2026-12-19: "take up
// the whole screen", "obvious that the parts are reels", "cultivation themed"). Each part of the weapon is a reel,
// and beside it stand its traits, each a small reel of its own (owner, 2026-12-20: "sub options to spin traits ...
// so that there are more reels on screen"). Lock what you want to keep, then pull the parts (new numbers) or pull
// the traits (new traits, never of a higher tier than their part). Above each part's traits stands its SKILL reel,
// turned by the same pull: a piece of a skill, a whole skill, or nothing (the owner's brief of 2026-12-22; the rules
// are src/sim/partskills.ts). A skill reel that is part of a skill the weapon has starts locked, so a pull of the
// traits does not take a skill away by accident. A pull costs gems and durability; a weapon's
// first pull is free. Pulls and fed spare weapons heat the furnace (the bar on the left), and a hot furnace wakes
// the True Fire on a pull of the parts, in which parts rise. The rules are src/sim/machine.ts; this only draws, and
// asks for a spin or a feeding.
// It is this game's own machine: every picture here is drawn from the game's own shapes and colours.

import { playSound } from '../../assets/loader';
import { MACHINE } from '../../data/machine';
import { RARITIES } from '../../data/rarities';
import { PART_SLOTS, TRAITS, WEAPON_BASES, type StatLine } from '../../data/weapons';
import { effectiveStats, gearName, partsOf, traitLabel, traitName, traitPool, traitText, traitsOf } from '../../sim/gear';
import { canSpin, dropChance, featureChance, feedHeat, freeSpin, heatAfterPull, heatOf, heatShare, leanOf, riseChance, spinBreaks, spinCost, spinWear, traitBreaks, traitCost, traitReels, traitWear, type Landing } from '../../sim/machine';
import { SKILLS } from '../../data/mastery';
import { skillPool, skillsHeld, weaponSkills } from '../../sim/partskills';
import type { Action, Gear, PartSkill, SimEvent, Trait } from '../../sim/types';
import { css, wrapText } from '../ui';
import { partPips } from './itemCard';
import { H, W, rarCol, type MenuHost } from './host';

// what the screen remembers between frames (the rules know nothing of it). It outlives a journey, so a new one empties it: resetMachine
const locks: Record<number, boolean[]> = {}; // which part reels are locked, for each weapon
const tlocks: Record<number, Record<string, boolean>> = {}; // which small reels are locked, for each weapon: a trait reel by "part:slot", a part's skill reel by "part:k" (one never clicked is not in here: see slocksOf)
let pending: { gearId: number; t: number; keys: string[] } | null = null; // a spin was asked for: no second pull until the rules answer (or 0.6 s pass). keys: the trait reels as they stood
// the reels are turning. kind: which pull it was. keys: the trait reels that turn, in the order they stop
let fx: { gearId: number; t: number; kind: 'parts' | 'traits'; keys: string[]; landings: Landing[]; jackpot: boolean; free: boolean; broke: boolean; feature: boolean; all: boolean; landed: (number | null)[]; from: number[]; told: number; over: boolean } | null = null;
let after: { gearId: number; rose: number; t: number } | null = null; // the True Fire has just been: the furnace says what it did
let feeding = false; // the list of spare weapons to feed is open
let sure = -1; // the spare clicked once: a second click feeds it (a fed weapon is gone for good)
let shown = 0; // how full the heat bar is drawn (it glides to where the heat really is)

const FIRE = [0xff7a2e, 0xffd23e, 0xff3b3b];
const mix = (a: number, b: number, k: number) => { const ch = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k); return (ch(16) << 16) | (ch(8) << 8) | ch(0); };
/** cold blue at the bottom of the bar, through orange, to white-hot at the top */
const heatColor = (k: number) => (k < 0.5 ? mix(0x3a7cff, 0xff8a2e, k * 2) : mix(0xff8a2e, 0xfff2c0, (k - 0.5) * 2));

const FIRST_STOP = 1.3, STOP_GAP = 0.7, LINGER = 1.6;
const TRAIT_FIRST = 1.0, TRAIT_GAP = 0.45; // a pull of the traits: when the first trait reel stops, then each after it
const WAKE = 1.0; // a pull that wakes the feature: the reels turn this long, then its own screen takes over
const FATE_STOP = 1.9, TIER_FIRST = FATE_STOP + 1.3, TIER_GAP = 0.9; // on that screen: when the fate reel stops, then each tier reel
const ROLL_SPEED = 16, SLOW = 0.6, SLOW_TILES = 3; // tiles a second at full roll; the last seconds, and the tiles rolled in them, slowing
const locksOf = (g: Gear): boolean[] => { const n = partsOf(g).length; const l = (locks[g.id] ??= []); while (l.length < n) l.push(false); l.length = n; return l; };
const reelKey = (r: { part: number; slot: number }) => `${r.part}:${r.slot}`;
/** Which of the weapon's trait reels are locked, in the rules' order. */
const tlocksOf = (g: Gear): boolean[] => { const l = (tlocks[g.id] ??= {}); return traitReels(g).map((r) => !!l[reelKey(r)]); };
const skillKey = (part: number) => `${part}:k`;
/** Is this part's skill place a piece of a skill the weapon has (or a whole one)? Such a reel starts locked. */
const working = (g: Gear, part: number): boolean => { const s = partsOf(g)[part]?.skill; return !!s && weaponSkills(g).some((o) => o.id === s.id); };
/** Which of the weapon's skill reels are locked, part by part: as you set them, else locked if they are part of a skill it has. */
const slocksOf = (g: Gear): boolean[] => { const l = (tlocks[g.id] ??= {}); return partsOf(g).map((_, i) => l[skillKey(i)] ?? working(g, i)); };
const busy = () => !!pending || !!fx;
/** Forget everything: no reel locked, nothing turning (a new journey, or one continued). */
export function resetMachine() { for (const id of Object.keys(locks)) delete locks[Number(id)]; for (const id of Object.keys(tlocks)) delete tlocks[Number(id)]; pending = null; fx = null; after = null; feeding = false; sure = -1; shown = 0; }
/** The rules say a spin of the local player's happened (settled at once): start the reels turning. */
export function machineSpun(ev: Extract<SimEvent, { type: 'spin' }>) {
  fx = { gearId: ev.gearId, t: 0, kind: 'parts', keys: [], landings: [...ev.landings], jackpot: ev.jackpot, free: ev.free, broke: ev.broke, feature: ev.feature, all: ev.all, landed: [...ev.landed], from: [...ev.from], told: 0, over: false };
  after = null;
  pending = null;
}
/** ...or a pull of the traits: the trait reels that turned, and any part the break dropped. */
export function machineTraitsSpun(ev: Extract<SimEvent, { type: 'spinTraits' }>, g: Gear | null) {
  // (the reels as they stood when the pull was asked for; without that, as they stand now)
  const keys = pending && pending.gearId === ev.gearId && pending.keys.length === ev.spun.length ? pending.keys : g ? traitReels(g).map(reelKey) : [];
  // (the trait reels stop first, in order; then the skill reels, part by part)
  fx = { gearId: ev.gearId, t: 0, kind: 'traits', keys: [...keys.filter((_, k) => ev.spun[k]), ...ev.skillSpun.map((on, i) => (on ? skillKey(i) : '')).filter(Boolean)], landings: ev.dropped.map((d) => (d ? 'down' : 'locked')), jackpot: false, free: ev.free, broke: ev.broke, feature: false, all: false, landed: [], from: [], told: 0, over: false };
  after = null;
  pending = null;
}
/** What the screen remembers now, for the automated browser check (a copy: nothing can be changed through it). */
export const machineState = () => ({ locks: JSON.parse(JSON.stringify(locks)) as Record<number, boolean[]>, tlocks: JSON.parse(JSON.stringify(tlocks)) as Record<number, Record<string, boolean>>, busy: busy(), traits: !!fx && fx.kind === 'traits', feeding, sure, fire: !!fx && fx.feature, fireOver: !!fx && fx.over });

/** The number keys lock and free the reels (the parts first, then the trait reels, then the skill reels); F pulls the parts, G (n = -1) the traits and skills. (Returns what the rules must do, if anything.) */
export function machineKey(m: MenuHost, n: number): Action | null {
  const g = m.me.weapon;
  if (fx && fx.feature && fx.over) { if (n === 0) endFire(m); return null; } // F leaves the True Fire's screen
  if (!g || busy() || feeding) return null;
  const l = locksOf(g), reels = traitReels(g);
  if (n >= 1 && n <= l.length) { l[n - 1] = !l[n - 1]; playSound(m, 'menu'); return null; }
  if (n > l.length && n - l.length <= reels.length) { const tl = (tlocks[g.id] ??= {}), k = reelKey(reels[n - l.length - 1]); tl[k] = !tl[k]; playSound(m, 'menu'); return null; }
  if (n > l.length + reels.length && n - l.length - reels.length <= l.length) { const i = n - l.length - reels.length - 1, sl = slocksOf(g); tlocks[g.id][skillKey(i)] = !sl[i]; playSound(m, 'menu'); return null; }
  return n === 0 ? pull(m, g) : n === -1 ? pullTraits(m, g) : null;
}

function pull(m: MenuHost, g: Gear): Action | null {
  const l = locksOf(g);
  if (l.every(Boolean) || !canSpin(g, m.me) || m.me.gems < spinCost(g, l, m.me)) { playSound(m, 'deny'); return null; }
  pending = { gearId: g.id, t: 0, keys: [] };
  return { type: 'spin', locked: [...l] };
}
function pullTraits(m: MenuHost, g: Gear): Action | null {
  const l = tlocksOf(g), sl = slocksOf(g);
  if ((l.every(Boolean) && sl.every(Boolean)) || !canSpin(g, m.me) || m.me.gems < traitCost(g, l, m.me, sl)) { playSound(m, 'deny'); return null; }
  pending = { gearId: g.id, t: 0, keys: traitReels(g).map(reelKey) };
  return { type: 'spinTraits', locked: l, skills: sl };
}

/** Draws the machine. True when the True Fire's own screen is up in its place. */
export function drawMachine(m: MenuHost, g: Gear, time: number, dt: number): boolean {
  const u = m.hud, p = m.me, parts = partsOf(g), l = locksOf(g);
  const kinds = PART_SLOTS[WEAPON_BASES[g.baseId].melee ? 'melee' : 'ranged'];
  const st = effectiveStats(g);
  const labels: Record<StatLine, string> = st.melee ? { damage: 'DAMAGE', fireRate: 'SPEED', magSize: 'REACH', reloadTime: 'FORCE' } : { damage: 'DAMAGE', fireRate: 'SPEED', magSize: 'QI CHARGE', reloadTime: 'RECHARGE' };
  const values: Record<StatLine, string> = { damage: st.damage.toFixed(1), fireRate: `${st.fireRate.toFixed(1)} / s`, magSize: st.melee ? `${Math.round(st.reach)}` : `${st.magSize}`, reloadTime: st.melee ? `${Math.round(st.knockback)}` : `${st.reloadTime.toFixed(2)} s` };
  const tl = (tlocks[g.id] ??= {}), tlist = tlocksOf(g), reels = traitReels(g), slist = slocksOf(g), spool = skillPool(g.baseId);

  // a spin that was asked for and has not happened (machineSpun ends the wait when it does): after a moment, it was refused
  if (pending) { pending.t += dt; if (pending.gearId !== g.id || pending.t > 0.6) pending = null; }
  if (fx && fx.gearId !== g.id) fx = null;
  if (after) { after.t += dt; if (after.gearId !== g.id || after.t > 6) after = null; }
  // the feature: the reels turn for a moment, then the True Fire's own screen takes over until it is done
  if (fx && fx.feature && fx.t >= WAKE) { fx.t += dt; drawFire(m, g, time); return true; }
  const traitsFx = !!fx && fx.kind === 'traits';
  const traitStop = (order: number) => TRAIT_FIRST + TRAIT_GAP * order;
  const traitsEnd = traitsFx ? traitStop(Math.max(0, fx!.keys.length - 1)) : 0;
  const spun = fx ? fx.landings.map((x, i) => (x === 'locked' ? -1 : fx!.landings.slice(0, i).filter((y) => y !== 'locked').length)) : [];
  // (on a pull of the traits a part only turns if the break dropped it: all of those stop together, after the traits)
  const stopAt = (i: number) => (traitsFx ? traitsEnd + 0.6 : FIRST_STOP + STOP_GAP * spun[i]);
  const partsSpun = fx ? fx.landings.filter((x) => x !== 'locked').length : 0;
  const lastStop = !fx ? 0 : traitsFx ? (partsSpun ? traitsEnd + 0.6 : traitsEnd) : FIRST_STOP + STOP_GAP * (partsSpun - 1);
  if (fx) {
    if (fx.t === 0) { playSound(m, 'portal'); if (fx.feature) { playSound(m, 'shockwave'); m.cameras.main.flash(400, 255, 140, 40); } } // the reels start to turn (and the fire wakes)
    fx.t += dt;
    // a sound as each reel stops: the trait reels first (on a pull of the traits), then the parts
    const tStopped = traitsFx ? fx.keys.filter((_, o) => fx!.t >= traitStop(o)).length : 0;
    const pStopped = fx.landings.filter((x, i) => x !== 'locked' && fx!.t >= stopAt(i)).length;
    if (tStopped + pStopped > fx.told) {
      if (pStopped > 0 && fx.told >= tStopped) {
        const i = fx.landings.findIndex((x, k) => x !== 'locked' && (traitsFx || spun[k] === pStopped - 1));
        playSound(m, fx.landings[i] === 'up' ? 'levelUp' : fx.landings[i] === 'down' ? 'deny' : 'menu');
      } else {
        // a trait as good as its part allows rings out
        const key = fx.keys[tStopped - 1], r = reels.find((x) => reelKey(x) === key), t = r ? traitsOf(parts[r.part])[r.slot] : null;
        // (...and so does a skill reel that lands on a whole skill, or on a piece of a skill the weapon now has)
        const sp = key.endsWith(':k') ? Number(key.split(':')[0]) : -1;
        playSound(m, (sp >= 0 && working(g, sp)) || (t && r && t.tier >= parts[r.part].rarity && t.tier >= 2) ? 'levelUp' : 'menu');
      }
      fx.told = tStopped + pStopped;
      if (fx.jackpot && pStopped === fx.landings.length) { playSound(m, 'ascend'); m.cameras.main.flash(500, 255, 210, 62); }
      else if (fx.broke && fx.told === fx.keys.length + partsSpun) { playSound(m, 'deny'); m.cameras.main.flash(300, 255, 60, 60); }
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
  const fire = !!fx && fx.feature; // this pull woke the feature
  const flick = FIRE[Math.floor(time / 90) % 3];
  u.frame(CX, CY, CW, CH, jack ? [0xffd23e, 0xffffff, 0xff7a2e][Math.floor(time / 80) % 3] : fire ? flick : 0xc8922e, 4);
  u.frame(CX + 8, CY + 8, CW - 16, CH - 16, 0x5a3410, 2);
  // lanterns along the top and bottom: they chase each other, faster while the reels turn
  const beat = Math.floor(time / (fx && !allDone ? 70 : jack ? 50 : 260));
  for (let i = 0; i < 24; i++) for (const y of [CY + 22, CY + CH - 22]) {
    const on = (i + beat) % 3 === 0;
    u.rect(CX + 30 + i * 40 - 5, y - 5, 10, 10, on ? 0xffd23e : 0x4a2f10);
    if (on) u.rect(CX + 30 + i * 40 - 8, y - 8, 16, 16, 0xffd23e, 0.18);
  }

  // ---- the reels: one for each part, and beside it one for each of its trait slots
  const n = parts.length, RW = Math.min(250, Math.floor((CW - 80 - (n - 1) * 30) / n)), GAP = 30, x0 = 640 - (n * RW + (n - 1) * GAP) / 2;
  const RY = CY + 92, TH = 72, HH = TH * 3; // three tiles show in each part's window: one tier better above, what it is in the middle, one tier worse below
  const PW2 = Math.round(RW * 0.57), TX = PW2 + 6, TW = RW - TX; // the part's reel, and where its trait reels stand
  const pool = traitPool(g.baseId);
  let tip = ''; // what the mouse is on
  parts.forEach((q, i) => {
    if (feeding) return; // (the list of spare weapons stands here: words would show through it)
    const x = x0 + i * (RW + GAP), kind = kinds.find((k) => k.slot === q.slot), name = (kind?.name ?? q.slot).toUpperCase();
    const col = rarCol(q.rarity), spin = turning(i), hot = u.mx >= x && u.mx <= x + PW2 && u.my >= RY && u.my <= RY + HH;
    u.text(x + PW2 / 2, RY - 20, `${i + 1}   ${name}`, 18, spin ? '#ffffff' : css(col), 0.5, 0.5);
    u.rect(x, RY, PW2, HH, 0x05030a);
    // The reel is a strip of tiles rolling downward. Tile 0 is what the part IS and comes to rest in the middle;
    // the tile above it is one tier better, the one below one tier worse. Farther tiles are only there to roll past.
    // It rolls fast, then slows over the last moment and settles with a small bounce.
    let left = 0, fast = false; // how many tiles are still to roll by
    if (spin) {
      const until = stopAt(i) - fx!.t;
      if (until > SLOW) { left = SLOW_TILES + (until - SLOW) * ROLL_SPEED; fast = true; }
      else { const k = 1 - until / SLOW, back = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2); left = SLOW_TILES * (1 - back); }
    }
    const top = RY, bottom = RY + HH;
    const landed = !!fx && fx.landings[i] !== 'locked' && fx.t >= stopAt(i); // (the plate that says how it landed stands on the top tile)
    for (let k = Math.ceil(left - 2); k <= Math.floor(left + 2); k++) {
      const ty = RY + TH + (k - left) * TH;
      const tier = k >= -1 && k <= 1 ? q.rarity - k : (((k * 7 + i * 3) % RARITIES.length) + RARITIES.length) % RARITIES.length;
      const y1 = Math.max(top, ty + 6), y2 = Math.min(bottom, ty + TH - 6), whole = ty + 6 >= top && ty + TH - 6 <= bottom;
      if (y2 <= y1) continue;
      if (tier < 0 || tier >= RARITIES.length) { if (whole && !fast) u.text(x + PW2 / 2, ty + TH / 2, k < 0 ? 'the highest' : 'the lowest', 11, '#5a4a6a', 0.5, 0.5); continue; }
      const mid = k === 0 && !spin, c = rarCol(tier);
      u.rect(x + 8, y1, PW2 - 16, y2 - y1, c, mid ? 0.9 : spin ? 0.6 : 0.16);
      if (whole) u.frame(x + 8, ty + 6, PW2 - 16, TH - 12, c, 2, mid ? 1 : 0.5);
      // (rolling fast the names are a blur: only the colours show)
      if (whole && !fast && !(k === -1 && landed)) u.text(x + PW2 / 2, ty + TH / 2, RARITIES[tier].name.toUpperCase(), mid ? 18 : 13, mid || spin ? '#ffffff' : css(c), 0.5, 0.5, mid || spin ? 1 : 0.6);
    }
    if (fast) for (let b = 0; b < 4; b++) u.rect(x + 8, RY + ((time / 3 + b * 54 + i * 17) % (HH - 6)), PW2 - 16, 3, 0xffffff, 0.12); // streaks
    // the win line across the middle
    u.rect(x - 6, RY + TH - 1, PW2 + 10, 3, 0xffd23e, 0.8); u.rect(x - 6, RY + TH * 2 - 2, PW2 + 10, 3, 0xffd23e, 0.8);
    u.frame(x, RY, PW2, HH, l[i] ? 0x8a8a9a : col, 3);

    // ---- this part's trait reels, stacked beside it: each lands on a trait (its tile is the colour of the trait's tier) or comes up empty
    // (on top of them stands the part's skill reel: a piece of a skill in jade, a whole skill in gold and capitals)
    const SH = traitsOf(q).length >= 3 ? 54 : 72, sth = SH / 3;
    {
      const key = skillKey(i), wx = x + TX, wy = RY, order = traitsFx && fx ? fx.keys.indexOf(key) : -1, sk = q.skill ?? null;
      const roll = order >= 0 ? rolling(traitStop(order) - fx!.t) : rolling(0), lockedS = slist[i];
      const sface = (s: PartSkill | null) => { const d = s ? SKILLS[s.id] : null, nm = d ? d.short ?? d.name : ''; return !s || !d ? { text: 'no skill', color: 0x4a4458 } : s.whole ? { text: nm.toUpperCase(), color: 0xd8a020 } : { text: nm, color: 0x2f9a78 }; };
      const sdecoy = (k: number) => { const h = Math.abs(k * 5 + i * 3 + 1); return sface(h % 7 === 0 ? null : { id: spool[h % spool.length], whole: h % 11 === 0 }); };
      strip(m, wx, wy, TW, sth, roll, time, (k) => (k === 0 ? sface(sk) : lockedS ? { text: '', color: 0x14121c } : sdecoy(k)), 10, 4, 3);
      u.frame(wx, wy, TW, SH, lockedS ? 0x8a8a9a : roll.on ? flick : sk ? (sk.whole ? 0xffd23e : 0x7fe0a0) : 0x5a3410, 2);
      if (order >= 0 && !roll.on) { const pop = Math.max(0, 1 - (fx!.t - traitStop(order)) * 2); if (pop > 0) u.rect(wx, wy, TW, SH, sk ? 0xffd23e : 0x8a8a9a, 0.4 * pop); }
      if (lockedS) { u.rect(wx + 4, wy + 2, TW - 8, sth - 4, 0x2a2a34, 0.95); u.frame(wx + 4, wy + 2, TW - 8, sth - 4, 0xc8c8d0, 1); u.text(wx + TW / 2, wy + sth / 2, 'LOCKED', 10, '#ffffff', 0.5, 0.5); }
      if (u.mx >= wx && u.mx <= wx + TW && u.my >= wy && u.my < wy + SH && !busy()) {
        const d = sk ? SKILLS[sk.id] : null, got = sk ? skillsHeld(g).find((o) => o.id === sk.id) : null;
        tip = !sk || !d ? 'An empty skill place. A pull of the traits may fill it with a piece of a skill, or a whole one.'
          : sk.whole ? `The whole of ${d.name}: ${d.desc}. This part alone gives the weapon that skill.`
          : `A piece of ${d.name}: ${d.desc}. Three matching pieces make the skill${got ? ` (this weapon has ${got.have})` : ''}${d.weak ? '; two make a weaker one.' : '.'}`;
        if (u.click) { tl[key] = !lockedS; playSound(m, 'menu'); }
      }
    }
    const ts = traitsOf(q), TY = RY + SH, wh = (HH - SH) / ts.length, th = wh / 3, big = th >= 48;
    const face = (t: Trait | null) => (t ? { text: big ? TRAITS[t.id].symbol : traitName(t), sub: big ? traitName(t) : undefined, color: rarCol(t.tier) } : { text: big ? '—' : 'empty', sub: big ? 'empty' : undefined, color: 0x4a4458 });
    const first = reels.findIndex((r) => r.part === i), can = pool.filter((id) => (TRAITS[id].min ?? 0) <= q.rarity);
    u.text(x + TX + TW / 2, RY - 20, ts.length > 1 ? 'SKILL · TRAITS' : 'SKILL · TRAIT', 11, '#f0d8a0', 0.5, 0.5);
    ts.forEach((t, s) => {
      const key = `${i}:${s}`, wx = x + TX, wy = TY + s * wh, order = traitsFx && fx ? fx.keys.indexOf(key) : -1;
      const roll = order >= 0 ? rolling(traitStop(order) - fx!.t) : rolling(0), lockedT = !!tl[key];
      // (the tiles that roll past, and the dim ones above and below at rest: other traits this reel could land on)
      const decoy = (k: number) => { const h = Math.abs(k * 7 + (first + s) * 5 + 3), id = can[h % can.length], lo = TRAITS[id].min ?? 0; return face({ id, tier: lo + (h % (q.rarity - lo + 1)) }); };
      // (a locked reel shows only what it holds: the word LOCKED stands on the tile above, and words always draw over shapes)
      strip(m, wx, wy, TW, th, roll, time, (k) => (k === 0 ? face(t) : lockedT ? { text: '', color: 0x14121c } : decoy(k)), big ? 20 : 10, 4, big ? 6 : 3);
      u.frame(wx, wy, TW, wh, lockedT ? 0x8a8a9a : roll.on ? flick : t ? rarCol(t.tier) : 0x5a3410, 2);
      if (order >= 0 && !roll.on) { const pop = Math.max(0, 1 - (fx!.t - traitStop(order)) * 2); if (pop > 0) u.rect(wx, wy, TW, wh, t ? rarCol(t.tier) : 0x8a8a9a, 0.4 * pop); }
      if (lockedT) {
        const bh = Math.min(18, th - 6), by2 = wy + th / 2 - bh / 2;
        u.rect(wx + 4, by2, TW - 8, bh, 0x2a2a34, 0.95); u.frame(wx + 4, by2, TW - 8, bh, 0xc8c8d0, 1);
        u.text(wx + TW / 2, wy + th / 2, 'LOCKED', 11, '#ffffff', 0.5, 0.5);
      }
      if (u.mx >= wx && u.mx <= wx + TW && u.my >= wy && u.my <= wy + wh && !busy()) {
        tip = t ? `${traitLabel(t)}: ${traitText(t, g.baseId)}.` : `An empty trait slot. A pull of the traits may fill it, up to ${RARITIES[q.rarity].name}: a trait is never a higher tier than its part.`;
        if (u.click) { tl[key] = !tl[key]; playSound(m, 'menu'); }
      }
    });

    // what this part gives the weapon
    const done = !fx || fx.landings[i] === 'locked' || fx.t >= stopAt(i);
    const tdone = !traitsFx || !fx || fx.t >= traitsEnd;
    const by = RY + HH + 10;
    (kind?.lines ?? []).forEach((line, k) => u.text(x + PW2 / 2, by + 6 + k * 15, done ? `${labels[line]}  ${values[line]}` : `${labels[line]}  ...`, 12, '#ffffff', 0.5, 0.5));
    u.text(x + TX + TW / 2, by + 6, slist[i] && ts.every((_, s) => tl[`${i}:${s}`]) ? 'locked' : 'click to lock', 10, '#8a7aa0', 0.5, 0.5);
    u.text(x + TX + TW / 2, by + 20, [n + reels.length + 1 + i, ...ts.map((_, s) => n + 1 + first + s)].filter((k) => k <= 9).map((k) => `[${k}]`).join(' '), 10, '#8a7aa0', 0.5, 0.5);
    const risk = !l[i] && canSpin(g, p) && spinBreaks(g, l, p) && dropChance(q) > 0;
    u.text(x + RW / 2, by + 38, !done ? '...' : risk ? `may drop a tier ${Math.round(dropChance(q) * 100)}%` : l[i] ? 'locked: the fire leaves it be' : `if the fire takes it: ${Math.round(riseChance(q, leanOf(p)) * 100)}% to rise`, 11, risk ? '#ff8a8a' : '#c8b8e0', 0.5, 0.5);
    // its traits, in words (one: what it does; more: their names, and the mouse says the rest)
    const held = ts.filter((t): t is Trait => t !== null);
    const whole = held.length ? `${traitLabel(held[0])}: ${traitText(held[0], g.baseId)}` : '';
    // (two lines fit above the lock: a longer one is named here, and said in full when the mouse is on its reel)
    const words = !tdone ? '...' : !held.length ? 'no trait yet' : ts.length === 1 ? (wrapText(whole, RW / 6).length <= 2 ? whole : `${traitLabel(held[0])}  (point at it)`) : held.map(traitLabel).join('  ·  ');
    u.wrapped(x, by + 48, RW, words, 10, tdone && held.length ? css(rarCol(held[0].tier)) : '#8a7aa0');
    // locked: chained shut
    if (l[i]) {
      u.rect(x, RY, PW2, HH, 0x05030a, 0.55);
      u.rect(x, RY + TH * 1.5 - 16, PW2, 32, 0x2a2a34, 0.95); u.frame(x, RY + TH * 1.5 - 16, PW2, 32, 0xc8c8d0, 2);
      u.text(x + PW2 / 2, RY + TH * 1.5, 'LOCKED', 20, '#ffffff', 0.5, 0.5);
    }
    // how it landed
    if (fx && fx.landings[i] !== 'locked' && fx.t >= stopAt(i)) {
      const how = fx.landings[i], since = fx.t - stopAt(i), pop = Math.max(0, 1 - since * 2);
      const text = how === 'up' ? `▲ ${RARITIES[q.rarity].name.toUpperCase()}!` : how === 'down' ? '▼ DROPPED' : fx.feature ? 'passed by' : 'new numbers';
      if (how !== 'same') u.rect(x, RY, PW2, HH, how === 'up' ? 0xffd23e : 0xff3b3b, 0.35 * pop);
      // (over the top tile, on a dark plate so it reads whatever lies behind)
      u.rect(x + 3, RY + 3, PW2 - 6, TH - 6, 0x05030a, 0.9);
      u.text(x + PW2 / 2, RY + TH / 2, text, how === 'same' ? 14 : 14 + pop * 4, how === 'up' ? '#ffd23e' : how === 'down' ? '#ff5a5a' : '#c8b8e0', 0.5, 0.5);
    }
    const lb = u.button(x, by + 78, RW, 30, l[i] ? `[${i + 1}]  FREE THIS PART` : `[${i + 1}]  LOCK THIS PART`, !busy() && !feeding, l[i] ? 0xc8c8d0 : col);
    if (lb || (hot && u.click && !busy() && !feeding)) { l[i] = !l[i]; playSound(m, 'menu'); }
  });

  // ---- the heat, left of the reels: cold at the bottom, hot at the top. Pulls and fed weapons fill it
  const heat = heatOf(p), share = heatShare(g, heat), lean = leanOf(p);
  const awake = fire && !allDone; // the fire is awake: the bar blazes until the reels stop, then it is cold
  const target = awake ? 1 : share;
  shown += (target - shown) * Math.min(1, dt * 6); if (Math.abs(target - shown) < 0.004) shown = target;
  const HX = CX + 26, HW = 34, SEG = 18, HC = HX + HW / 2, full = shown >= 0.999;
  u.text(HC, RY - 20, 'HEAT', 14, '#f0d8a0', 0.5, 0.5);
  u.rect(HX, RY, HW, HH, 0x05030a);
  for (let s = 0; s < SEG; s++) {
    const on = shown >= (s + 0.5) / SEG, y = RY + HH - (s + 1) * (HH / SEG);
    u.rect(HX + 4, y + 2, HW - 8, HH / SEG - 3, heatColor(s / (SEG - 1)), on ? (full && Math.floor(time / 120) % 2 ? 0.7 : 1) : 0.12);
  }
  u.frame(HX, RY, HW, HH, full ? flick : 0xc8922e, 3);
  u.text(HC, RY + HH + 16, `${Math.round(shown * 100)}%`, 16, full ? '#ffd23e' : '#ffffff', 0.5, 0.5);
  const next = l.every(Boolean) || !canSpin(g, p) || spinBreaks(g, l, p) ? 0 : featureChance(heatShare(g, heatAfterPull(g, l, p)));
  u.text(HC, RY + HH + 40, MACHINE.feature.toUpperCase(), 10, '#f0d8a0', 0.5, 0.5);
  u.text(HC, RY + HH + 54, 'next pull', 10, '#c8b8e0', 0.5, 0.5);
  u.text(HC, RY + HH + 66, 'of the parts', 9, '#c8b8e0', 0.5, 0.5);
  u.text(HC, RY + HH + 84, `${Math.round(next * 100)}%`, 16, next >= MACHINE.featureFull ? '#ffd23e' : '#ffb060', 0.5, 0.5);

  // ---- right of the reels: what the furnace leans toward, and feeding it
  const RX = x0 + n * RW + (n - 1) * GAP + (CX + CW - (x0 + n * RW + (n - 1) * GAP)) / 2;
  u.text(RX, RY - 20, 'LEANS', 14, '#f0d8a0', 0.5, 0.5);
  u.rect(RX - 36, RY, 72, 46, 0x05030a);
  u.frame(RX - 36, RY, 72, 46, lean === null ? 0x5a3410 : rarCol(lean), lean === null ? 2 : 3);
  u.text(RX, RY + 23, lean === null ? 'nothing' : RARITIES[lean].name.toUpperCase().replace(' ', '\n'), 11, lean === null ? '#8a7aa0' : '#ffffff', 0.5, 0.5);
  u.text(RX, RY + 60, lean === null ? 'feed it a' : 'until the', 10, '#c8b8e0', 0.5, 0.5);
  u.text(RX, RY + 73, lean === null ? 'spare weapon' : 'fire wakes', 10, '#c8b8e0', 0.5, 0.5);
  if (u.button(RX - 36, RY + 96, 72, 34, 'FEED', !busy() && !feeding && p.spares.length > 0, 0xff8a2e)) { feeding = true; sure = -1; playSound(m, 'menu'); }
  u.text(RX, RY + 144, `${p.spares.length} spare${p.spares.length === 1 ? '' : 's'}`, 10, p.spares.length ? '#ffffff' : '#8a7aa0', 0.5, 0.5);
  if (jack) u.text(640, CY + 44, 'BREAKTHROUGH!   EVERY PART ROSE AT ONCE', 26, ['#ffd23e', '#ffffff', '#ff7a2e'][Math.floor(time / 80) % 3], 0.5, 0.5);
  else if (fire && !allDone) u.text(640, CY + 44, `THE ${MACHINE.feature.toUpperCase()} WAKES!`, 26, css(flick), 0.5, 0.5);
  else if (fx && allDone && fx.broke) u.text(640, CY + 44, 'IT BROKE!   The blacksmith must mend it before it is pulled again.', 20, '#ff5a5a', 0.5, 0.5);
  else if (tip && !feeding) u.text(640, CY + 44, tip, tip.length > 100 ? 11 : tip.length > 70 ? 13 : 16, '#ffffff', 0.5, 0.5);
  else if (after) u.text(640, CY + 44, after.rose ? `The ${MACHINE.feature} woke:   ${after.rose} part${after.rose > 1 ? 's' : ''} rose.   The furnace is cold again.` : `The ${MACHINE.feature} woke, and nothing rose.   The furnace is cold again.`, 17, '#ffb060', 0.5, 0.5);
  else if (fx && allDone && fx.free) u.text(640, CY + 44, 'That pull was free. From here a pull costs gems and durability.', 16, '#9af0a0', 0.5, 0.5);
  else if (fx && !allDone) u.text(640, CY + 44, traitsFx ? 'the traits turn...' : 'the reels turn...', 18, '#f0d8a0', 0.5, 0.5);
  else u.text(640, CY + 44, 'Parts are reels, and so are their traits and their skill. Lock what you want to keep, then spin the rest.', 14, '#f0d8a0', 0.5, 0.5);

  // ---- below the cabinet: the weapon, the two pulls, your gems
  const by = CY + CH + 14, cost = spinCost(g, l, p), none = l.every(Boolean), poor = p.gems < cost;
  const free = freeSpin(g, p), broken = !canSpin(g, p), wear = spinWear(g, l, p), breaks = spinBreaks(g, l, p);
  const tcost = traitCost(g, tlist, p, slist), tnone = tlist.every(Boolean) && slist.every(Boolean), tpoor = p.gems < tcost, twear = traitWear(g, tlist, p, slist), tbreaks = traitBreaks(g, tlist, p, slist);
  const newHere = !p.machines.includes(MACHINE.id);
  const look = m.gearLook(g), gname = gearName(g);
  u.image(190, by + 40, look.key, 5, look.tint);
  u.text(240, by + 12, allDone ? gname : '...', Math.max(11, Math.min(20, Math.floor(370 / gname.length))), allDone ? css(rarCol(g.rarity)) : '#c8b8e0');
  if (allDone) partPips(m, 242, by + 40, g, 22, 8);
  u.text(240, by + 54, `Durability ${Math.round(g.durability)}%`, 11, g.durability < 25 ? '#ff5a5a' : '#c8b8e0');
  // the skills its parts give it now (or how far along it is)
  if (allDone) {
    const held = skillsHeld(g), nm = (id: string) => SKILLS[id].short ?? SKILLS[id].name, has = held.filter((o) => o.state !== 'pieces');
    const line = has.length ? `Skill${has.length > 1 ? 's' : ''}: ${has.map((o) => nm(o.id) + (o.state === 'weak' ? ' (weaker)' : '')).join(', ')}` : held.length ? `No skill yet: ${held.map((o) => `${nm(o.id)} ${o.have}/${o.need}`).join(', ')}` : 'No skill yet';
    u.text(240, by + 67, line.length > 36 ? line.slice(0, 35) + '…' : line, 11, has.length ? '#ffd23e' : '#8a7aa0');
  }
  const can = !busy() && !none && !poor && !broken && !feeding;
  const label = none ? 'PARTS: ALL LOCKED' : broken ? 'BROKEN' : free ? '[F] PARTS · FREE' : `[F] PARTS · ${cost} gems`;
  if (u.button(480, by + 4, 250, 46, label, can, free && !none ? 0x9af0a0 : 0xffd23e)) { const a = pull(m, g); if (a) m.actions.push(a); }
  const tcan = !busy() && !tnone && !tpoor && !broken && !feeding;
  const tlabel = tnone ? 'TRAITS: ALL LOCKED' : broken ? 'BROKEN' : free ? '[G] TRAITS · FREE' : `[G] TRAITS · ${tcost} gems`;
  if (u.button(740, by + 4, 250, 46, tlabel, tcan, free && !tnone ? 0x9af0a0 : 0x5ad4ff)) { const a = pullTraits(m, g); if (a) m.actions.push(a); }
  const why = (none2: boolean, poor2: boolean, breaks2: boolean, wear2: number, what: string, gives: string) => none2 ? `free a ${what} to spin it`
    : broken ? 'the blacksmith must mend it before another pull'
    : free ? (newHere ? 'first pull at this machine: free, no risk' : "this weapon's first pull: free, no risk")
    : poor2 ? 'not enough gems'
    : breaks2 ? 'this pull BREAKS it: parts may drop a tier'
    : `${gives} · wears it by ${wear2}`;
  const bad = (none2: boolean, poor2: boolean, breaks2: boolean) => !none2 && (broken || poor2 || breaks2);
  u.text(605, by + 60, why(none, poor, breaks, wear, 'part', 'new numbers'), 10, bad(none, poor, breaks) ? '#ff5a5a' : free && !none ? '#9af0a0' : '#c8b8e0', 0.5, 0.5);
  u.text(865, by + 60, why(tnone, tpoor, tbreaks, twear, 'trait or a skill', 'new traits and skill pieces'), 10, bad(tnone, tpoor, tbreaks) ? '#ff5a5a' : free && !tnone ? '#9af0a0' : '#c8b8e0', 0.5, 0.5);
  u.text(1100, by + 10, `${p.gems} gems`, 18, '#ffd23e', 1, 0);
  u.text(735, by + 92, `Heat wakes the ${MACHINE.feature}, on a pull of the parts: there parts may rise.   A pull wears the weapon; at 0 it breaks, and what was spinning may drop a tier.`, 10, '#8a7aa0', 0.5, 0.5);
  u.text(640, H - 12, '[T] robe or boots     [Q] switch weapon     [E] close', 12, '#8a7aa0', 0.5, 0.5);

  // ---- feeding: the spare weapons in your pack, over the cabinet. One click chooses, a second click feeds
  if (feeding && (busy() || !p.spares.length)) { feeding = false; sure = -1; }
  if (feeding) {
    const PX = 350, PY = 152, PW = 580, PH = 390;
    u.rect(CX, CY, CW, CH, 0x05030a, 0.72);
    u.panel(PX, PY, PW, PH, 0xff8a2e);
    u.text(640, PY + 24, 'FEED THE FURNACE', 20, '#ffd23e', 0.5, 0.5);
    u.wrapped(PX + 24, PY + 44, PW - 48, `A fed weapon is gone for good. It heats the furnace, more for a rarer one, and the next ${MACHINE.feature} leans toward its tier: that tier comes up more often, and better ones less.`, 12, '#c8b8e0');
    let fed = -1;
    p.spares.forEach((s, i) => {
      const y = PY + 96 + i * 42, look = m.gearLook(s), gain = Math.round((heatShare(g, heat + feedHeat(s)) - share) * 100);
      u.rect(PX + 16, y, PW - 32, 38, i === sure ? 0x4a1a1a : 0x1c1420);
      u.image(PX + 44, y + 19, look.key, 2, look.tint);
      u.text(PX + 76, y + 4, gearName(s), 13, css(rarCol(s.rarity)));
      u.text(PX + 76, y + 21, `${gain > 0 ? `+${gain}% heat` : 'no heat: the bar is full'}   ·   leans ${RARITIES[s.rarity].name}`, 10, '#c8b8e0');
      if (u.button(PX + PW - 150, y + 4, 126, 30, i === sure ? 'SURE?  FEED' : 'FEED', true, i === sure ? 0xff5a5a : 0xff8a2e)) fed = i;
    });
    if (fed >= 0) { if (sure === fed) { m.actions.push({ type: 'feed', spare: fed }); sure = -1; } else { sure = fed; playSound(m, 'menu'); } }
    if (u.button(570, PY + PH - 44, 140, 32, 'BACK', true, 0xc8c8d0)) { feeding = false; sure = -1; playSound(m, 'menu'); }
  }
  return false;
}

/** Leave the True Fire's screen: back to the furnace, which says what the fire did. */
function endFire(m: MenuHost) {
  if (!fx) return;
  after = { gearId: fx.gearId, rose: fx.landings.filter((x) => x === 'up').length, t: 0 };
  fx = null; shown = 0;
  playSound(m, 'menu');
}

type Roll = { left: number; fast: boolean; on: boolean };
/** A reel coming to rest: how many tiles are still to roll by, `until` seconds before it stops. */
function rolling(until: number): Roll {
  if (until <= 0) return { left: 0, fast: false, on: false };
  if (until > SLOW) return { left: SLOW_TILES + (until - SLOW) * ROLL_SPEED, fast: true, on: true };
  const k = 1 - until / SLOW, back = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
  return { left: SLOW_TILES * (1 - back), fast: false, on: true };
}

/** One reel window, three tiles high: a strip rolling downward. Tile 0 comes to rest in the middle. */
function strip(m: MenuHost, x: number, y: number, w: number, th: number, roll: Roll, time: number, tile: (k: number) => { text: string; color: number; sub?: string }, size = 20, pad = 8, line = 6) {
  const u = m.hud, top = y, bottom = y + th * 3;
  u.rect(x, y, w, th * 3, 0x05030a);
  for (let k = Math.ceil(roll.left - 2); k <= Math.floor(roll.left + 2); k++) {
    const ty = y + th + (k - roll.left) * th, y1 = Math.max(top, ty + 5), y2 = Math.min(bottom, ty + th - 5), whole = ty + 5 >= top && ty + th - 5 <= bottom;
    if (y2 <= y1) continue;
    const s = tile(k), mid = k === 0 && !roll.on;
    u.rect(x + pad, y1, w - pad * 2, y2 - y1, s.color, mid ? 0.9 : roll.on ? 0.6 : 0.16);
    if (whole) u.frame(x + pad, ty + 5, w - pad * 2, th - 10, s.color, 2, mid ? 1 : 0.5);
    // (words are always drawn over shapes, so a tile half out of the window has none; rolling fast they are a blur)
    const a = mid || roll.on ? 1 : 0.5;
    if (whole && !roll.fast && s.sub) { u.text(x + w / 2, ty + th / 2 - 9, s.text, mid ? size : size - 6, '#ffffff', 0.5, 0.5, a); u.text(x + w / 2, ty + th / 2 + 14, s.sub, 10, '#ffffff', 0.5, 0.5, a); }
    else if (whole && !roll.fast) u.text(x + w / 2, ty + th / 2, s.text, mid || size <= 12 ? size : size - 6, '#ffffff', 0.5, 0.5, a);
  }
  if (roll.fast) for (let b = 0; b < 3; b++) u.rect(x + pad, y + ((time / 3 + b * 47) % (th * 3 - 6)), w - pad * 2, 3, 0xffffff, 0.12);
  u.rect(x - line, y + th - 1, w + line * 2, line >= 6 ? 3 : 2, 0xffd23e, 0.8); u.rect(x - line, y + th * 2 - 2, w + line * 2, line >= 6 ? 3 : 2, 0xffd23e, 0.8);
}

/** THE TRUE FIRE, the furnace's feature, on a screen of its own (owner, 2026-12-20: "a more traditional slot machine
 *  screen where a certain reel causes one or all of the parts to upgrade"; how one or all is decided, 2026-12-21:
 *  "A is good for now"). The rules settled it at the pull (src/sim/machine.ts): this shows it. First the fate reel:
 *  which part the fire takes, or all of them. Then a tier reel for each part taken: the part has the tier it lands
 *  on if that is better than its own. It stays until you go back to the furnace. */
function drawFire(m: MenuHost, g: Gear, time: number) {
  const u = m.hud, f = fx!, t = f.t - WAKE, parts = partsOf(g), n = parts.length;
  const kinds = PART_SLOTS[WEAPON_BASES[g.baseId].melee ? 'melee' : 'ranged'];
  const names = parts.map((q) => (kinds.find((k) => k.slot === q.slot)?.name ?? q.slot).toUpperCase());
  const taken = parts.map((_, i) => f.landed[i] !== null && f.landed[i] !== undefined);
  const order = taken.map((x, i) => (x ? i : -1)).filter((i) => i >= 0);
  const tierStop = (i: number) => TIER_FIRST + TIER_GAP * order.indexOf(i);
  const end = TIER_FIRST + TIER_GAP * Math.max(0, order.length - 1);
  const fated = t >= FATE_STOP, rose = f.landings.filter((x) => x === 'up').length;
  const flick = FIRE[Math.floor(time / 90) % 3];

  // a sound as each reel stops: the fate reel, then each tier reel
  const stops = (fated ? 1 : 0) + order.filter((i) => t >= tierStop(i)).length;
  if (stops > f.told) {
    if (f.told === 0) { playSound(m, f.all ? 'levelUp' : 'menu'); if (f.all) m.cameras.main.flash(300, 255, 210, 62); }
    if (stops >= 2) playSound(m, f.landings[order[stops - 2]] === 'up' ? 'levelUp' : 'menu');
    f.told = stops;
    if (stops === order.length + 1 && f.jackpot) { playSound(m, 'ascend'); m.cameras.main.flash(500, 255, 210, 62); }
  }

  // ---- the hall of fire
  u.rect(0, 0, W, H, 0x0c0204, 0.98);
  for (let c = 0; c < W / 20; c++) {
    const h = 46 + 26 * Math.sin(time / 170 + c * 1.7) + 16 * Math.sin(time / 90 + c * 0.63);
    u.rect(c * 20, H - h, 20, h, 0xc8281a, 0.55); u.rect(c * 20 + 3, H - h * 0.66, 14, h * 0.66, 0xff8a2e, 0.6); u.rect(c * 20 + 6, H - h * 0.34, 8, h * 0.34, 0xffd23e, 0.7);
  }
  u.text(640, 40, `THE ${MACHINE.feature.toUpperCase()}`, 40, css(flick), 0.5, 0.5);
  u.text(640, 82, !fated ? 'Which part does the fire take?' : f.all ? 'THE FIRE TAKES THEM ALL!' : `The fire takes the ${names[order[0]] ?? 'part'}.`, fated && f.all ? 22 : 16, fated ? '#ffd23e' : '#f0d8a0', 0.5, 0.5);

  // ---- the fate reel: each part's name, and ALL
  const ALL = { text: n === 3 ? 'ALL THREE' : 'ALL', color: 0xffd23e };
  const symbols = [...names.map((text) => ({ text, color: 0xb0561e })), ALL];
  const at = f.all || order[0] === undefined ? symbols.length - 1 : order[0]; // where on the strip it lands
  const FW = 340, FTH = 46, FX = 640 - FW / 2, FY = 104;
  strip(m, FX, FY, FW, FTH, rolling(FATE_STOP - t), time, (k) => symbols[(((at + k) % symbols.length) + symbols.length) % symbols.length]);
  u.frame(FX, FY, FW, FTH * 3, fated ? (f.all ? 0xffd23e : 0xff8a2e) : flick, 3);

  // ---- a tier reel for each part
  const RW = Math.min(250, Math.floor((900 - (n - 1) * 30) / n)), GAP = 30, x0 = 640 - (n * RW + (n - 1) * GAP) / 2, RY = 300, TH = 58;
  const start = FATE_STOP + 0.5; // the tier reels begin to turn a moment after the fate reel stops
  parts.forEach((q, i) => {
    const x = x0 + i * (RW + GAP), was = f.from[i] ?? q.rarity, got = f.landed[i] ?? was, mine = fated && taken[i];
    u.text(x + RW / 2, RY - 22, names[i], 18, mine ? '#ffffff' : '#8a7aa0', 0.5, 0.5);
    if (!mine) {
      // not taken (or not known yet): what it is, waiting
      u.rect(x, RY, RW, TH * 3, 0x05030a);
      u.rect(x + 8, RY + TH + 5, RW - 16, TH - 10, rarCol(was), fated ? 0.2 : 0.6);
      u.frame(x + 8, RY + TH + 5, RW - 16, TH - 10, rarCol(was), 2, fated ? 0.4 : 0.9);
      u.text(x + RW / 2, RY + TH * 1.5, RARITIES[was].name.toUpperCase(), 18, '#ffffff', 0.5, 0.5, fated ? 0.45 : 1);
      u.frame(x, RY, RW, TH * 3, fated ? 0x3a3a44 : rarCol(was), 3);
      u.text(x + RW / 2, RY + TH * 3 + 22, !fated ? 'waiting for the fire' : f.landings[i] === 'locked' ? 'locked: the fire leaves it be' : 'the fire passes it by', 13, '#8a7aa0', 0.5, 0.5);
      return;
    }
    const stopped = t >= tierStop(i), up = f.landings[i] === 'up';
    const roll: Roll = t < start ? { left: 0, fast: false, on: false } : rolling(tierStop(i) - t);
    // before it turns it shows what the part is; turning and stopped, tile 0 is what it lands on
    const land = t < start ? was : got;
    strip(m, x, RY, RW, TH, roll, time, (k) => { const any = (((k * 7 + i * 3) % RARITIES.length) + RARITIES.length) % RARITIES.length; const tier = k === 0 ? land : any === land ? (any + 3) % RARITIES.length : any; return { text: RARITIES[tier].name.toUpperCase(), color: rarCol(tier) }; });
    u.frame(x, RY, RW, TH * 3, stopped ? (up ? 0xffd23e : 0x8a8a9a) : flick, 3);
    const line = !stopped ? `it is ${RARITIES[was].name}`
      : up ? `▲  ${RARITIES[was].name}  to  ${RARITIES[got].name}!`
      : got === was ? `${RARITIES[got].name}: what it already is`
      : `${RARITIES[got].name}: no better than its ${RARITIES[was].name}`;
    u.text(x + RW / 2, RY + TH * 3 + 22, line, stopped && up ? 18 : 13, stopped && up ? '#ffd23e' : '#c8b8e0', 0.5, 0.5);
    if (stopped && up) { const pop = Math.max(0, 1 - (t - tierStop(i)) * 2); if (pop > 0) u.rect(x, RY, RW, TH * 3, 0xffd23e, 0.35 * pop); }
  });

  // ---- what the fire did, and the way back
  if (t >= end + 0.6) {
    f.over = true;
    const said = f.jackpot ? 'BREAKTHROUGH!   EVERY PART ROSE AT ONCE' : rose ? `${rose} part${rose > 1 ? 's' : ''} rose.` : 'Nothing rose this time.';
    u.text(640, 538, said, f.jackpot ? 26 : 20, f.jackpot ? css(flick) : rose ? '#ffd23e' : '#c8b8e0', 0.5, 0.5);
    u.text(640, 564, 'The furnace is cold again.', 12, '#c8b8e0', 0.5, 0.5);
    if (u.button(520, 582, 240, 40, '[F]  BACK TO THE FURNACE', true, 0xffd23e)) endFire(m);
  }
}

