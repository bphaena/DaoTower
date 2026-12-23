// THE FURNACE OF NINE FORTUNES: the refining furnace, for weapons, as a slot machine (owner, 2026-12-19: "take up
// the whole screen", "obvious that the parts are reels", "cultivation themed"). Each part of the weapon is a reel,
// and each reel lands on a WHOLE NAMED PART (owner, 2026-12-22, archive N84, "I agree with A": "Three reels. Each
// lands on a whole part, for example "Gold Demon Core · Split Shot · Fireball piece". You lock the parts you like and
// spin the rest."): what it is made of, its passives, its ability if it has one (a whole ability or nothing: archive N92), its numbers. The small trait and
// skill reels that stood beside each part are gone. A pull costs gems and durability; a weapon's
// first pull is free. Pulls and fed spare weapons heat the furnace (the bar on the left), and a hot furnace wakes
// the True Fire, in which parts rise. What a new part is made of follows the land the furnace stands in, and what
// you fed it (owner, archive N88). The rules are src/sim/machine.ts; this only draws, and asks for a spin or a feeding.
// It is this game's own machine: every picture here is drawn from the game's own shapes and colours.

import { playSound } from '../../assets/loader';
import { MACHINE } from '../../data/machine';
import { RARITIES } from '../../data/rarities';
import { PART_SLOTS, WEAPON_BASES, type StatLine } from '../../data/weapons';
import { ELEMENTS, LAND_ELEMENTS } from '../../data/elements';
import { RARITY_MAX } from '../../data/rarities';
import { effectiveStats, gearName, partsOf, traitLabel, traitText, traitsOf } from '../../sim/gear';
import { madeOf, materialName, materialOf, partAbility, partName, partTitle, slotName } from '../../sim/partnames';
import { canSpin, dropChance, featureChance, feedHeat, freeSpin, heatAfterPull, heatOf, heatShare, leanOf, riseChance, spinBreaks, spinCost, spinWear, fedChance, fedOf, materialOdds, heatPriceMult, offerFor, previewTake, reelPart, type Landing } from '../../sim/machine';
import { SKILLS } from '../../data/mastery';
import { weaponSkills } from '../../sim/partskills';
import type { Action, Gear, Part, SimEvent, SpinOffer, Trait } from '../../sim/types';
import { Rng } from '../../sim/rng';
import { css, type ListState } from '../ui';
import { RESOURCES } from '../../data/resources';
import { materialLand, materialWords, packMaterials } from '../../sim/materials';
import { partPips } from './itemCard';
import { H, W, rarCol, type MenuHost } from './host';

// what the screen remembers between frames (the rules know nothing of it). It outlives a journey, so a new one empties it: resetMachine
const locks: Record<number, boolean[]> = {}; // which part reels are locked, for each weapon
let pending: { gearId: number; t: number } | null = null; // a spin was asked for: no second pull until the rules answer (or 0.6 s pass)
// the reels are turning
let fx: { gearId: number; t: number; landings: Landing[]; jackpot: boolean; free: boolean; broke: boolean; feature: boolean; all: boolean; landed: (number | null)[]; from: number[]; told: number; over: boolean; strips?: Part[][] } | null = null;
let after: { gearId: number; rose: number; t: number } | null = null; // the True Fire has just been: the furnace says what it did
let feeding = false; // the list of things to feed is open: spare weapons, then the materials in your pack
const feedRows: ListState = { scroll: 0 };
// keep old or take new (the owner's brief, archive N92; reel by reel: N93, N94): which of the offered new parts are marked to be taken
let picks: boolean[] = [];
let picksOf: SpinOffer | null = null; // the offer those marks are for (a new pull brings a new one: nothing marked, so nothing is taken by accident)
let choosingNow = false; // for the automated check
const picksFor = (o: SpinOffer): boolean[] => { if (picksOf !== o) { picksOf = o; picks = o.parts.map(() => false); } return picks; };
let sure = -1; // the spare clicked once: a second click feeds it (a fed weapon is gone for good)
let shown = 0; // how full the heat bar is drawn (it glides to where the heat really is)

const FIRE = [0xff7a2e, 0xffd23e, 0xff3b3b];
const mix = (a: number, b: number, k: number) => { const ch = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k); return (ch(16) << 16) | (ch(8) << 8) | ch(0); };
/** cold blue at the bottom of the bar, through orange, to white-hot at the top */
const heatColor = (k: number) => (k < 0.5 ? mix(0x3a7cff, 0xff8a2e, k * 2) : mix(0xff8a2e, 0xfff2c0, (k - 0.5) * 2));

const FIRST_STOP = 1.6, STOP_GAP = 0.7, LINGER = 1.2;
// A turning reel rolls whole part cards down through its window: REEL_SPEED cards a second, then over its last
// REEL_SLOW seconds it eases to rest, a hair past and back (REEL_BACK), with no jump where the two meet.
const REEL_SPEED = 5.5, REEL_SLOW = 0.8, REEL_BACK = 1.2, REEL_EASED = (REEL_SPEED * REEL_SLOW) / (REEL_BACK + 3);
const TEASE = 0.06; // of the cards that roll by, about this share are a tier better (a real pull: 1 reel in 100)
// what the reels held before the pull that is turning them, and what each could have come up as
let rest: { gearId: number; sig: string; parts: Part[]; odds: { mat: string | null; chance: number }[][] } | null = null;
const WAKE = 1.0; // a pull that wakes the feature: the reels turn this long, then its own screen takes over
const FATE_STOP = 1.9, TIER_FIRST = FATE_STOP + 1.3, TIER_GAP = 0.9; // on that screen: when the fate reel stops, then each tier reel
const ROLL_SPEED = 16, SLOW = 0.6, SLOW_TILES = 3; // tiles a second at full roll; the last seconds, and the tiles rolled in them, slowing
const locksOf = (g: Gear): boolean[] => { const n = partsOf(g).length; const l = (locks[g.id] ??= []); while (l.length < n) l.push(false); l.length = n; return l; };
const busy = () => !!pending || !!fx;
/** Forget everything: no reel locked, nothing turning (a new journey, or one continued). */
export function resetMachine() { for (const id of Object.keys(locks)) delete locks[Number(id)]; pending = null; fx = null; after = null; rest = null; feeding = false; sure = -1; shown = 0; picks = []; picksOf = null; choosingNow = false; }
/** The rules say a spin of the local player's happened (settled at once): start the reels turning. */
export function machineSpun(ev: Extract<SimEvent, { type: 'spin' }>) {
  fx = { gearId: ev.gearId, t: 0, landings: [...ev.landings], jackpot: ev.jackpot, free: ev.free, broke: ev.broke, feature: ev.feature, all: ev.all, landed: [...ev.landed], from: [...ev.from], told: 0, over: false };
  after = null;
  pending = null;
}
/** What the screen remembers now, for the automated browser check (a copy: nothing can be changed through it). */
export const machineState = () => ({ locks: JSON.parse(JSON.stringify(locks)) as Record<number, boolean[]>, busy: busy(), feeding, sure, fire: !!fx && fx.feature, fireOver: !!fx && fx.over, choosing: choosingNow, picks: [...picks] });

/** The number keys lock and free the reels; F (n = 0) pulls. (Returns what the rules must do, if anything.) */
export function machineKey(m: MenuHost, n: number): Action | null {
  const g = m.me.weapon;
  if (fx && fx.feature && fx.over) { if (n === 0) endFire(m); return null; } // F leaves the True Fire's screen
  if (!g || busy() || feeding) return null;
  // a pull's new parts are waiting: the number keys mark a reel's new part to be taken (or not), and F answers
  const o = m.me.offer;
  if (offerFor(g, o)) {
    const marks = picksFor(o);
    if (n >= 1 && n <= marks.length) { if (o.parts[n - 1]) { marks[n - 1] = !marks[n - 1]; playSound(m, 'menu'); } return null; }
    return n === 0 ? { type: 'takeParts', reels: [...marks] } : null;
  }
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

/** The colour of a material: its land's first element, or grey for a plain part. */
const matColor = (land: string | null): number => { const els = land ? LAND_ELEMENTS[land] : undefined; return els?.length ? ELEMENTS[els[0]].color : 0x9a9aa8; };
/** What a part is made of, as its elements: "FIRE", "EARTH · METAL", or nothing for a plain one. */
const matElements = (land: string | null): string => (land ? (LAND_ELEMENTS[land] ?? []).map((el) => ELEMENTS[el].name).join(' · ') : '');

/** How many whole cards a reel rolls through when it turns for `total` seconds. */
const cardsRolled = (total: number) => Math.max(1, Math.round(REEL_EASED + (total - REEL_SLOW) * REEL_SPEED));
/** A reel coming to rest: how many cards are still to roll by, `until` seconds before it stops (it started `total` before). */
function cardsLeft(until: number, total: number): number {
  if (until <= 0) return 0;
  if (until > REEL_SLOW) return REEL_EASED + ((until - REEL_SLOW) * (cardsRolled(total) - REEL_EASED)) / Math.max(0.01, total - REEL_SLOW);
  const k = until / REEL_SLOW; // 1 where the easing starts, 0 at rest
  return REEL_EASED * ((REEL_BACK + 1) * k * k * k - REEL_BACK * k * k);
}
/** The cards on a turning reel, from the top: [0] is one past the part it lands on, [1] stands for that part, and the
 *  last is the part it held. Between them: parts it could have come up as, made as the rules make one. */
function stripOf(g: Gear, q: Part, i: number, total: number): Part[] {
  const old = rest && rest.gearId === g.id && rest.parts[i] ? rest.parts[i] : q;
  const odds = rest && rest.gearId === g.id && rest.odds[i]?.length ? rest.odds[i] : [{ mat: materialOf(q), chance: 1 }];
  const rng = new Rng(g.id * 7919 + (g.spun ?? 0) * 104729 + i * 31 + 1), count = cardsRolled(total);
  return Array.from({ length: count + 2 }, (_, k) => (k === count + 1 ? old : reelPart(rng, g, old, Math.min(RARITY_MAX, old.rarity + (rng.chance(TEASE) ? 1 : 0)), odds)));
}

/** While you choose: one part in half a reel's window, the old one above and the new one below. Its tier and name,
 *  what it is made of, its passives, its ability, and the numbers it gives the weapon. The one marked is bright. */
function drawHalf(m: MenuHost, g: Gear, q: Part, x: number, y: number, w: number, h: number, isNew: boolean, chosen: boolean, numbers: string) {
  const u = m.hud, mat = materialOf(q), mc = matColor(mat), c = (s: string) => (chosen ? s : '#a59cba'), cx = x + w / 2 + 3; // (the one not marked is plainer, but must still be read: you are comparing the two)
  u.rect(x, y, w, h, chosen ? 0x1a1024 : 0x0a0610);
  u.rect(x, y, 6, h, mc, chosen ? 1 : 0.35);
  u.frame(x, y, w, h, chosen ? (isNew ? 0x9af0a0 : 0xffd23e) : 0x3a3048, chosen ? 3 : 1);
  u.text(x + 12, y + 10, isNew ? 'NEW' : 'OLD', 9, c('#f0d8a0'), 0, 0.5);
  if (chosen) u.text(x + w - 8, y + 10, isNew ? 'TAKING' : 'KEEPING', 9, isNew ? '#9af0a0' : '#ffd23e', 1, 0.5);
  u.fit(cx, y + 25, partTitle(q, g.baseId).toUpperCase(), 12, c(css(rarCol(q.rarity))), w - 22, 0.5, 0.5, 9);
  u.text(cx, y + 39, matElements(mat) || 'no element', 9, c(css(mc)), 0.5, 0.5);
  const ps = traitsOf(q).filter((t): t is Trait => t !== null).map(traitLabel), ab = partAbility(q);
  u.fit(cx, y + 53, ps[0] ?? '· no passive ·', 10, c(ps[0] ? '#ffffff' : '#8a7aa0'), w - 22, 0.5, 0.5, 8);
  if (ps.length > 1) u.fit(cx, y + 66, ps.slice(1).join(' · '), 10, c('#ffffff'), w - 22, 0.5, 0.5, 8);
  u.fit(cx, y + 80, ab ? ab.toUpperCase() : '· no ability ·', 10, c(ab ? '#ffd23e' : '#8a7aa0'), w - 22, 0.5, 0.5, 8);
  u.fit(cx, y + 95, numbers, 10, c('#c8e8d0'), w - 22, 0.5, 0.5, 8);
}

/** One part as a card, its top at `y`, seen through a window from `top` down `h`: its frame by what it is made of,
 *  its tier, its name, its passives, its ability. The same picture turning and at rest, so nothing jumps when a reel
 *  stops. (Shapes and the frame are cut at the window's edge; a line of words fades out as it nears one.) */
function drawCard(m: MenuHost, g: Gear, q: Part, x: number, y: number, w: number, h: number, top: number, locked = false) {
  const u = m.hud, bottom = top + h, mat = materialOf(q), mc = matColor(mat), col = rarCol(q.rarity);
  const box = (bx: number, by: number, bw: number, bh: number, color: number, alpha = 1) => { const y1 = Math.max(top, by), y2 = Math.min(bottom, by + bh); if (y2 > y1) u.rect(bx, y1, bw, y2 - y1, color, alpha); };
  // (a line is always asked for, seen or not: the words keep their places in the pool, and are not written afresh every frame)
  const word = (wy: number, s: string, size: number, color: string) => u.text(x + w / 2, wy, s, size, color, 0.5, 0.5, Math.max(0, Math.min(1, (Math.min(wy - top, bottom - wy) - size * 0.7) / 12)));
  box(x, y, w, h, 0x05030a); box(x + 6, y + 6, w - 12, h - 12, mc, 0.07);
  const y1 = Math.max(top, y), y2 = Math.min(bottom, y + h);
  if (y2 > y1) u.under(x, y, `card_${mat ?? 'plain'}`, 2, locked ? 0x8a8a9a : 0xffffff, 1, (y1 - y) / 2, (y2 - y1) / 2);
  box(x + 20, y + 18, w - 40, 28, col, 0.92);
  word(y + 32, (RARITIES[q.rarity]?.name ?? '').toUpperCase(), 16, '#ffffff');
  word(y + 62, `${materialName(mat).toUpperCase()} ${slotName(q, g.baseId).toUpperCase()}`, 16, css(mc));
  word(y + 80, mat ? matElements(mat) : 'no element', 10, mat ? css(mc) : '#6a6078');
  box(x + 26, y + 92, w - 52, 1, 0x5a3410);
  const ts = traitsOf(q), th = ts.length > 2 ? 17 : 22;
  for (let s2 = 0; s2 < 3; s2++) { const t = ts[s2]; word(y + 106 + s2 * th, s2 >= ts.length ? '' : t ? traitLabel(t) : '· no passive ·', t ? 13 : 11, t ? css(rarCol(t.tier)) : '#6a6078'); }
  box(x + 26, y + h - 60, w - 52, 1, 0x5a3410);
  const ab = partAbility(q);
  word(y + h - 46, ab ? ab.toUpperCase() : '· no ability ·', ab ? (ab.length > 22 ? 11 : 13) : 11, ab ? '#ffd23e' : '#6a6078');
  word(y + h - 29, ab ? 'an ability' : '', 9, '#8a7aa0');
}

/** Draws the machine. True when the True Fire's own screen is up in its place. */
export function drawMachine(m: MenuHost, g: Gear, time: number, dt: number): boolean {
  const u = m.hud, p = m.me, parts = partsOf(g), l = locksOf(g);
  const kinds = PART_SLOTS[WEAPON_BASES[g.baseId].melee ? 'melee' : 'ranged'];
  const st = effectiveStats(g);
  const labels: Record<StatLine, string> = st.melee ? { damage: 'DAMAGE', fireRate: 'SPEED', magSize: 'REACH', reloadTime: 'FORCE' } : { damage: 'DAMAGE', fireRate: 'SPEED', magSize: 'QI CHARGE', reloadTime: 'RECHARGE' };
  type Stats = typeof st;
  const valuesOf = (s: Stats): Record<StatLine, string> => ({ damage: s.damage.toFixed(1), fireRate: `${s.fireRate.toFixed(1)} / s`, magSize: s.melee ? `${Math.round(s.reach)}` : `${s.magSize}`, reloadTime: s.melee ? `${Math.round(s.knockback)}` : `${s.reloadTime.toFixed(2)} s` });
  /** each line as a number where more is better (a ranged weapon's recharge: less is better) */
  const worthOf = (s: Stats): Record<StatLine, number> => ({ damage: s.damage, fireRate: s.fireRate, magSize: s.melee ? s.reach : s.magSize, reloadTime: s.melee ? s.knockback : -s.reloadTime });
  const values = valuesOf(st);
  // a pull's new parts, waiting to be taken or left: once the reels have stopped, you choose reel by reel
  const offer = offerFor(g, p.offer) ? p.offer : null;
  const marks = offer ? picksFor(offer) : [];
  const place = m.world.floor.def.theme; // the land the furnace stands in: it decides what a new part is made of

  // a spin that was asked for and has not happened (machineSpun ends the wait when it does): after a moment, it was refused
  if (pending) { pending.t += dt; if (pending.gearId !== g.id || pending.t > 0.6) pending = null; }
  if (fx && fx.gearId !== g.id) fx = null;
  if (after) { after.t += dt; if (after.gearId !== g.id || after.t > 6) after = null; }
  // the feature: the reels turn for a moment, then the True Fire's own screen takes over until it is done
  if (fx && fx.feature && fx.t >= WAKE) { fx.t += dt; drawFire(m, g, time); return true; }
  const spun = fx ? fx.landings.map((x, i) => (x === 'locked' ? -1 : fx!.landings.slice(0, i).filter((y) => y !== 'locked').length)) : [];
  const stopAt = (i: number) => FIRST_STOP + STOP_GAP * spun[i];
  const partsSpun = fx ? fx.landings.filter((x) => x !== 'locked').length : 0;
  const lastStop = !fx ? 0 : FIRST_STOP + STOP_GAP * (partsSpun - 1);
  if (fx) {
    if (fx.t === 0) { playSound(m, 'portal'); if (fx.feature) { playSound(m, 'shockwave'); m.cameras.main.flash(400, 255, 140, 40); } } // the reels start to turn (and the fire wakes)
    fx.t += dt;
    // a sound as each reel stops: a part with a whole ability, or with a passive as good as its tier allows, rings out
    const pStopped = fx.landings.filter((x, i) => x !== 'locked' && fx!.t >= stopAt(i)).length;
    if (pStopped > fx.told) {
      const i = fx.landings.findIndex((x, k) => x !== 'locked' && spun[k] === pStopped - 1), q = offer?.parts[i] ?? parts[i];
      const fine = !!q && (!!q.skill || traitsOf(q).some((t) => t && t.tier >= q.rarity && t.tier >= 2));
      playSound(m, fx.landings[i] === 'up' || (fx.landings[i] === 'same' && fine) ? 'levelUp' : fx.landings[i] === 'down' ? 'deny' : 'menu');
      fx.told = pStopped;
      if (fx.jackpot && pStopped === fx.landings.length) { playSound(m, 'ascend'); m.cameras.main.flash(500, 255, 210, 62); }
      else if (fx.broke && fx.told === partsSpun) { playSound(m, 'deny'); m.cameras.main.flash(300, 255, 60, 60); }
    }
    if (fx.t > lastStop + LINGER) fx = null;
  }
  const allDone = !fx || fx.t >= lastStop;
  const choosing = !!offer && !fx && !pending && !feeding;
  choosingNow = choosing;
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

  // ---- the reels: one for each part, and each shows the whole part it holds
  const n = parts.length, RW = Math.min(250, Math.floor((CW - 80 - (n - 1) * 30) / n)), GAP = 30, x0 = 640 - (n * RW + (n - 1) * GAP) / 2;
  const RY = CY + 92, HH = 216;
  // remember what the reels hold while they stand still: a pull rolls from that
  if (!fx && !pending) {
    const sig = JSON.stringify(parts);
    if (!rest || rest.gearId !== g.id || rest.sig !== sig) rest = { gearId: g.id, sig, parts: JSON.parse(sig) as Part[], odds: [] };
    rest.odds = parts.map((q) => materialOdds(q, place, p));
  }
  if (fx && !fx.strips) fx.strips = parts.map((q, i) => (fx!.landings[i] === 'locked' ? [] : stripOf(g, q, i, stopAt(i))));
  let tip = ''; // what the mouse is on
  parts.forEach((q, i) => {
    if (feeding) return; // (the list of spare weapons stands here: words would show through it)
    const x = x0 + i * (RW + GAP), kind = kinds.find((k) => k.slot === q.slot), place2 = slotName(q, g.baseId).toUpperCase();
    const col = rarCol(q.rarity), spin = turning(i), hot = u.mx >= x && u.mx <= x + RW && u.my >= RY && u.my <= RY + HH;
    const np = offer?.parts[i] ?? null; // the new part this reel's pull offers, if it spun
    const nq = fx && np ? np : q; // while the reels turn, and for the moment after: the part this reel lands on
    const pick = choosing && !!np;
    const mat = materialOf(nq);
    u.text(x + RW / 2, RY - 20, l[i] ? `${i + 1}   ${place2}  ·  LOCKED` : `${i + 1}   ${place2}`, 18, l[i] ? '#c8c8d0' : spin ? '#ffffff' : css(col), 0.5, 0.5);
    if (spin) {
      // turning: whole parts roll down through the window, from the part it held to the part it lands on
      const cards = fx!.strips![i], count = cards.length - 2, left = cardsLeft(stopAt(i) - fx!.t, stopAt(i)), k = Math.floor(left);
      const card = (c: number) => (c === 0 ? nq : cards[Math.max(0, Math.min(cards.length - 1, c + 1))]);
      // (two cards are in the window at once; the even one is always drawn first, so each keeps its words from frame to frame)
      for (const c of k % 2 === 0 ? [k, k + 1] : [k + 1, k]) if (c <= count) drawCard(m, g, card(c), x, RY + (c - left) * HH, RW, HH, RY);
    } else if (pick && np) {
      // the choice: the part it holds above, the new one below, each with the numbers it gives; a click marks one
      const only = parts.map((_, k) => k === i), was = worthOf(st), stNew = effectiveStats(previewTake(g, offer!, only)), now = worthOf(stNew), newValues = valuesOf(stNew);
      const lines = kind?.lines ?? [];
      const numsOld = lines.map((line) => `${labels[line]} ${values[line]}`).join('   ');
      const numsNew = lines.map((line) => `${labels[line]} ${newValues[line]}${now[line] > was[line] + 1e-9 ? ' ▲' : now[line] < was[line] - 1e-9 ? ' ▼' : ''}`).join('   ');
      drawHalf(m, g, q, x, RY, RW, HH / 2, false, !marks[i], numsOld);
      drawHalf(m, g, np, x, RY + HH / 2, RW, HH / 2, true, marks[i], numsNew);
      if (hot && u.click) { marks[i] = u.my >= RY + HH / 2; playSound(m, 'menu'); }
    } else drawCard(m, g, nq, x, RY, RW, HH, RY, l[i]);
    if (!pick) u.frame(x, RY, RW, HH, l[i] ? 0x8a8a9a : spin ? flick : col, 3);
    if (hot && !busy()) {
      const seen = pick && np && u.my >= RY + HH / 2 ? np : q; // (while you choose: the half the mouse is on)
      const held = traitsOf(seen).filter((t): t is Trait => t !== null), sk = seen.skill ? SKILLS[seen.skill.id] : null;
      tip = [partName(seen, g.baseId), ...held.map((t) => `${traitLabel(t)}: ${traitText(t, g.baseId)}`), sk ? `${sk.name}: ${sk.desc}` : ''].filter(Boolean).join('.   ');
    }

    // what this part gives the weapon, and what the next pull would make it of
    const done = !fx || fx.landings[i] === 'locked' || fx.t >= stopAt(i);
    const by = RY + HH + 10;
    if (choosing) {
      // under a reel while you choose: how the new part compares in tier, and the key that marks it
      if (np) {
        u.text(x + RW / 2, by + 8, np.rarity > q.rarity ? `▲ the new one is ${RARITIES[np.rarity].name.toUpperCase()}` : marks[i] ? 'the new part will be taken' : 'the old part stays', 11, np.rarity > q.rarity ? '#ffd23e' : marks[i] ? '#9af0a0' : '#c8b8e0', 0.5, 0.5);
        u.text(x + RW / 2, by + 30, 'click the one you want', 10, '#8a7aa0', 0.5, 0.5);
        if (u.button(x, by + 78, RW, 30, marks[i] ? `[${i + 1}]  KEEP THE OLD ONE` : `[${i + 1}]  TAKE THE NEW ONE`, true, marks[i] ? 0xffd23e : 0x9af0a0)) { marks[i] = !marks[i]; playSound(m, 'menu'); }
      } else {
        u.text(x + RW / 2, by + 8, 'locked: it did not spin', 10, '#8a7aa0', 0.5, 0.5);
        u.rect(x, RY, RW, HH, 0x05030a, 0.3);
      }
      return;
    }
    (kind?.lines ?? []).forEach((line, k) => u.text(x + RW / 2, by + 6 + k * 15, done ? `${labels[line]}  ${values[line]}` : `${labels[line]}  ...`, 12, '#ffffff', 0.5, 0.5));
    const odds = materialOdds(q, place, p).map((o) => `${materialName(o.mat)} ${Math.round(o.chance * 100)}%`).join('  ·  ');
    u.text(x + RW / 2, by + 38, l[i] ? 'locked: it stays as it is' : `a pull makes it of:  ${odds}`, 10, l[i] ? '#8a7aa0' : '#c8b8e0', 0.5, 0.5);
    const risk = !l[i] && canSpin(g, p) && spinBreaks(g, l, p) && dropChance(q) > 0;
    u.text(x + RW / 2, by + 54, !done ? '...' : risk ? `may drop a tier ${Math.round(dropChance(q) * 100)}%` : l[i] ? 'the fire leaves it be' : `if the fire takes it: ${Math.round(riseChance(q, leanOf(p)) * 100)}% to rise`, 10, risk ? '#ff5a5a' : '#8a7aa0', 0.5, 0.5);
    // locked: dimmed, with a grey frame, and the word beside its name above (a plate over the part would hide what you chose to keep)
    if (l[i]) u.rect(x, RY, RW, HH, 0x05030a, 0.3);
    // how it landed
    if (fx && fx.landings[i] !== 'locked' && fx.t >= stopAt(i)) {
      const how = fx.landings[i], since = fx.t - stopAt(i), pop = Math.max(0, 1 - since * 2);
      u.rect(x, RY, RW, HH, how === 'up' ? 0xffd23e : how === 'down' ? 0xff3b3b : matColor(mat), (how === 'same' ? 0.25 : 0.35) * pop);
      const text = how === 'up' ? `▲ ${RARITIES[nq.rarity].name.toUpperCase()}!` : how === 'down' ? '▼ DROPPED A TIER' : 'A NEW PART';
      u.text(x + RW / 2, RY + HH + 2, text, 11, how === 'up' ? '#ffd23e' : how === 'down' ? '#ff5a5a' : '#c8b8e0', 0.5, 0.5);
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
  u.text(HC, RY + HH + 84, `${Math.round(next * 100)}%`, 16, next >= MACHINE.featureFull ? '#ffd23e' : '#ffb060', 0.5, 0.5);

  // ---- right of the reels: what the furnace leans toward, and feeding it
  const RX = x0 + n * RW + (n - 1) * GAP + (CX + CW - (x0 + n * RW + (n - 1) * GAP)) / 2;
  u.text(RX, RY - 20, 'LEANS', 14, '#f0d8a0', 0.5, 0.5);
  u.rect(RX - 36, RY, 72, 46, 0x05030a);
  u.frame(RX - 36, RY, 72, 46, lean === null ? 0x5a3410 : rarCol(lean), lean === null ? 2 : 3);
  u.text(RX, RY + 23, lean === null ? 'nothing' : RARITIES[lean].name.toUpperCase().replace(' ', '\n'), 11, lean === null ? '#8a7aa0' : '#ffffff', 0.5, 0.5);
  u.text(RX, RY + 60, lean === null ? 'feed it a' : 'until the', 10, '#c8b8e0', 0.5, 0.5);
  u.text(RX, RY + 73, lean === null ? 'spare weapon' : 'fire wakes', 10, '#c8b8e0', 0.5, 0.5);
  const mats = packMaterials(p), toFeed = p.spares.length + mats.length;
  if (u.button(RX - 36, RY + 96, 72, 34, 'FEED', !busy() && !feeding && !choosing && toFeed > 0, 0xff8a2e)) { feeding = true; sure = -1; feedRows.scroll = 0; playSound(m, 'menu'); }
  u.fit(RX, RY + 144, toFeed ? `${toFeed} to feed` : 'none to feed', 10, toFeed ? '#ffffff' : '#8a7aa0', 80, 0.5, 0.5, 8);
  // what was fed since the last pull: it skews what the next pull's parts are made of, then is used up
  const fedNow = fedOf(p);
  if (fedNow.length) {
    u.text(RX, RY + 166, 'FED', 11, '#f0d8a0', 0.5, 0.5);
    [...new Set(fedNow)].slice(0, 3).forEach((mk, k) => u.text(RX, RY + 181 + k * 13, `${materialName(mk)} x${fedNow.filter((f) => f === mk).length}`, 10, css(matColor(mk)), 0.5, 0.5));
    u.text(RX, RY + 224, `${Math.round(fedChance(p) * 100)}% next pull`, 9, '#c8b8e0', 0.5, 0.5);
  }
  if (jack) u.text(640, CY + 44, 'BREAKTHROUGH!   EVERY PART ROSE AT ONCE', 26, ['#ffd23e', '#ffffff', '#ff7a2e'][Math.floor(time / 80) % 3], 0.5, 0.5);
  else if (fire && !allDone) u.text(640, CY + 44, `THE ${MACHINE.feature.toUpperCase()} WAKES!`, 26, css(flick), 0.5, 0.5);
  else if (fx && allDone && fx.broke) u.text(640, CY + 44, 'IT BROKE!   The blacksmith must mend it before it is pulled again.', 20, '#ff5a5a', 0.5, 0.5);
  else if (tip && !feeding) u.text(640, CY + 44, tip.length > 136 ? tip.slice(0, 135) + '…' : tip, tip.length > 100 ? 11 : tip.length > 70 ? 13 : 16, '#ffffff', 0.5, 0.5);
  else if (after) u.text(640, CY + 44, after.rose ? `The ${MACHINE.feature} woke:   ${after.rose} new part${after.rose > 1 ? 's' : ''} a tier higher, yours to take.   The furnace is cold again.` : `The ${MACHINE.feature} woke, and nothing rose.   The furnace is cold again.`, 17, '#ffb060', 0.5, 0.5);
  else if (fx && allDone && fx.free) u.text(640, CY + 44, 'That pull was free. From here a pull costs gems and durability.', 16, '#9af0a0', 0.5, 0.5);
  else if (fx && !allDone) u.text(640, CY + 44, 'the reels turn...', 18, '#f0d8a0', 0.5, 0.5);
  else if (choosing) u.text(640, CY + 44, 'For each reel: keep the old part (above) or take the new one (below). The pull is paid for either way.', 14, '#9af0a0', 0.5, 0.5);
  else if (!feeding) u.text(640, CY + 44, 'Each reel lands on a whole new part. Lock the parts you like, then spin the rest.', 14, '#f0d8a0', 0.5, 0.5); // (the feed list stands over this line)

  // ---- below the cabinet: the weapon, the pull, your gems
  const by = CY + CH + 14, cost = spinCost(g, l, p), none = l.every(Boolean), poor = p.gems < cost;
  const free = freeSpin(g, p), broken = !canSpin(g, p), wear = spinWear(g, l, p), breaks = spinBreaks(g, l, p);
  const newHere = !p.machines.includes(MACHINE.id);
  const hotter = Math.round((heatPriceMult(g, p) - 1) * 100); // how much dearer the heat makes this pull
  const look = m.gearLook(g), gname = gearName(g);
  u.image(190, by + 40, look.key, 5, look.tint);
  u.text(240, by + 12, allDone ? gname : '...', Math.max(11, Math.min(20, Math.floor(370 / gname.length))), allDone ? css(rarCol(g.rarity)) : '#c8b8e0');
  if (allDone) partPips(m, 242, by + 40, g, 22, 8);
  u.text(240, by + 54, `Durability ${Math.round(g.durability)}%`, 11, g.durability < 25 ? '#ff5a5a' : '#c8b8e0');
  // the abilities its parts give it now
  if (allDone) {
    const has = weaponSkills(g), nm = (id: string) => SKILLS[id].short ?? SKILLS[id].name;
    const line = has.length ? `Abilit${has.length > 1 ? 'ies' : 'y'}: ${has.map((o) => nm(o.id)).join(', ')}` : 'No ability on its parts';
    u.text(240, by + 67, line.length > 36 ? line.slice(0, 35) + '…' : line, 11, has.length ? '#ffd23e' : '#8a7aa0');
  }
  const can = !busy() && !none && !poor && !broken && !feeding;
  const label = none ? 'ALL LOCKED' : broken ? 'BROKEN' : free ? '[F] SPIN · FREE' : `[F] SPIN · ${cost} gems`;
  const takes = marks.filter(Boolean).length;
  if (choosing) {
    // the answer to a pull's offer stands where the pull was: nothing new is taken unless it is marked
    if (u.button(560, by + 4, 330, 46, takes ? `[F] TAKE ${takes} NEW PART${takes > 1 ? 'S' : ''}` : '[F] KEEP IT AS IT WAS', true, takes ? 0x9af0a0 : 0xffd23e)) m.actions.push({ type: 'takeParts', reels: [...marks] });
  } else if (u.button(560, by + 4, 330, 46, label, can, free && !none ? 0x9af0a0 : 0xffd23e)) { const a = pull(m, g); if (a) m.actions.push(a); }
  const why = (none2: boolean, poor2: boolean, breaks2: boolean, wear2: number, what: string, gives: string) => none2 ? `free a ${what} to spin it`
    : broken ? 'the blacksmith must mend it before another pull'
    : free ? (newHere ? 'first pull at this machine: free, no risk' : "this weapon's first pull: free, no risk")
    : poor2 ? 'not enough gems'
    : breaks2 ? 'this pull BREAKS it: parts may drop a tier'
    : `${gives} · wears it by ${wear2}${hotter > 0 ? ` · the heat adds ${hotter}% to the price` : ''}`;
  const bad = (none2: boolean, poor2: boolean, breaks2: boolean) => !none2 && (broken || poor2 || breaks2);
  if (choosing) u.text(725, by + 60, 'mark the new parts you want with a click or 1 2 3, then answer  ·  the rest stay as they were', 10, '#c8b8e0', 0.5, 0.5);
  else u.text(725, by + 60, why(none, poor, breaks, wear, 'part', 'a new part on every reel that is not locked'), 10, bad(none, poor, breaks) ? '#ff5a5a' : free && !none ? '#9af0a0' : '#c8b8e0', 0.5, 0.5);
  u.text(1100, by + 10, `${p.gems} gems`, 18, '#ffd23e', 1, 0);
  u.text(735, by + 92, `After a pull you keep or take each new part. It keeps its tier (1 in ${Math.round(1 / MACHINE.riseOnPull)}: a tier better). A hot furnace costs more. At 0 durability it breaks, and parts may drop a tier.`, 10, '#8a7aa0', 0.5, 0.5);
  u.text(640, H - 12, '[T] robe or boots     [Q] switch weapon     [E] close', 12, '#8a7aa0', 0.5, 0.5);

  // ---- feeding, over the cabinet: the spare weapons in your pack (one click chooses, a second click feeds), then
  // the materials you gathered (a click feeds one). The owner, archive N88: "allow you to feed anything".
  if (feeding && (busy() || !toFeed)) { feeding = false; sure = -1; }
  if (feeding) {
    const PX = 290, PY = 112, PW = 700, PH = 440, ns = p.spares.length;
    u.rect(CX, CY, CW, CH, 0x05030a, 0.72);
    u.panel(PX, PY, PW, PH, 0xff8a2e);
    u.text(640, PY + 24, 'FEED THE FURNACE', 20, '#ffd23e', 0.5, 0.5);
    u.wrapped(PX + 24, PY + 44, PW - 48, `A fed weapon is gone for good: it heats the furnace, more for a rarer one, and the next ${MACHINE.feature} leans toward its tier. A fed material adds a little heat. Both skew what the next pull's new parts are made of.`, 12, '#c8b8e0');
    let fed = -1, fedMat = '';
    u.list(PX + 16, PY + 112, PW - 32, 276, 42, ns + mats.length, feedRows, (i, x, y, w2) => {
      const room = w2 - 60 - 142;
      if (i < ns) {
        const s = p.spares[i], look = m.gearLook(s), gain = Math.round((heatShare(g, heat + feedHeat(s)) - share) * 100);
        u.rect(x, y, w2, 38, i === sure ? 0x4a1a1a : 0x1c1420);
        u.image(x + 28, y + 19, look.key, 2, look.tint);
        u.fit(x + 60, y + 4, gearName(s), 13, css(rarCol(s.rarity)), room);
        u.fit(x + 60, y + 21, `${gain > 0 ? `+${gain}% heat` : 'no heat (the bar is full)'}  ·  leans ${RARITIES[s.rarity].name}  ·  ${madeOf(s)}`, 10, '#c8b8e0', room, 0, 0, 9);
        if (u.button(x + w2 - 134, y + 4, 126, 30, i === sure ? 'SURE?  FEED' : 'FEED', true, i === sure ? 0xff5a5a : 0xff8a2e)) fed = i;
      } else {
        const { id, n } = mats[i - ns], def = RESOURCES[id], land = materialLand(id) ?? '', gain = Math.round((heatShare(g, heat + MACHINE.feedHeatMaterial) - share) * 100);
        u.rect(x, y, w2, 38, 0x1c1420);
        u.image(x + 28, y + 19, `res_${id}`, 2);
        u.fit(x + 60, y + 4, `${def.name}   x ${n}`, 13, css(def.color), room);
        u.fit(x + 60, y + 21, `${materialWords(id)}  ·  next pull leans to ${materialName(land)}  ·  ${gain > 0 ? `+${gain}% heat` : 'no heat (the bar is full)'}`, 10, '#c8b8e0', room, 0, 0, 9);
        if (u.button(x + w2 - 134, y + 4, 126, 30, 'FEED 1', true, 0xff8a2e)) fedMat = id;
      }
    });
    if (fed >= 0) { if (sure === fed) { m.actions.push({ type: 'feed', spare: fed }); sure = -1; } else { sure = fed; playSound(m, 'menu'); } }
    if (fedMat) { m.actions.push({ type: 'feedMaterial', id: fedMat }); sure = -1; }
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

