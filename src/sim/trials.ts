// PUZZLE ROOMS (owner, 2026-12-19): about one tower floor in three hides a puzzle room with a very strong
// warden and a better chest inside, and a puzzle opens it. The rooms and every number are data in
// src/data/trials.ts; layout.ts tucks the room away like the hidden market. This file decides which floors
// have one and which puzzle, sets the puzzle up, and runs it. Once it is solved, areas.ts opens the door,
// wakes the warden, and clears the room when the warden falls.
//
// Like the hidden market, everything comes from the world's seed: the same floor of the same world always
// has the same puzzle. Nothing here is saved: a floor is built again when you come back to it. On a floor
// you walk back down to, the room stands open and empty.

import { TILE } from '../data/balance';
import type { FloorDef } from '../data/floors';
import { TRIAL, TRIAL_HINT, type TrialKind } from '../data/trials';
import { angleDiff } from './combat';
import { dist, newId } from './core';
import { inArea } from './layout';
import { center, tileAt, tileHeight } from './map';
import { Rng } from './rng';
import { wikiPlace, wikiPuzzle } from './wiki';
import { T_FLOOR, T_PATH, T_SOLID, type AreaState, type Floor, type Location, type Player, type Prop, type PropKind, type TrialState, type World } from './types';

/** Does this floor of this world hide a puzzle room? 0 = no. Otherwise a number that decides where it is and which puzzle. */
export function trialSeed(seed: number, loc: Location, def: FloorDef): number {
  if (loc.kind !== 'tower' || def.final || !def.areas?.length) return 0;
  const rng = new Rng((((seed ^ 0x7a1e5ea1) + (loc.segment + 1) * 0x2545f491 + (loc.floor + 1) * 0x9e3779b1) >>> 0) || 1);
  rng.next();
  return rng.chance(TRIAL.chance) ? rng.int(1, 0x7ffffffe) : 0;
}

/** Which puzzle a puzzle room with this number has. */
export function trialKind(seed: number): TrialKind {
  const rng = new Rng(((seed ^ 0x51ed270b) >>> 0) || 1);
  rng.next();
  return TRIAL.kinds[rng.int(0, TRIAL.kinds.length - 1)];
}

/** The floor's puzzle room, if it has one. */
export function trialOf(f: Floor): AreaState | undefined {
  return f.areas.find((a) => a.activity === 'trial');
}

const tileOf = (f: Floor, q: { x: number; y: number }) => Math.floor(q.y / TILE) * f.w + Math.floor(q.x / TILE);
const propOf = (f: Floor, id: number) => f.props.find((q) => q.id === id);

/** Set the puzzle up. Called once, when the floor is filled. */
export function placeTrial(w: World): void {
  const f = w.floor, a = trialOf(f);
  if (!a || !f.def.trial) return;
  const rng = new Rng(((f.def.trial ^ 0x7f4a7c15) >>> 0) || 1);
  const kind = trialKind(f.def.trial);
  const t: TrialState = { kind, solved: false, pieces: [], seq: [], at: 0, showI: -1, showT: 0, heard: false, stood: [], stone: -1, plate: -1, stoneAt: -1, ice: [] };
  a.trial = t;
  const add = (what: PropKind, tx: number, ty: number, solid: boolean): Prop => {
    const q: Prop = { id: newId(w), kind: what, x: center(tx), y: center(ty), area: a.id, open: false };
    if (solid) f.tiles[ty * f.w + tx] = T_SOLID;
    f.props.push(q);
    return q;
  };
  const marks = (c: string) => a.marks.filter((m) => m.c === c);

  if (kind === 'braziers') {
    // scattered over open ground, off the roads, well apart, and never where one could block the way
    const open = (tx: number, ty: number) => tileHeight(tileAt(f, tx, ty)) === 0;
    const spots: { tx: number; ty: number }[] = [];
    const stx = Math.floor(f.spawn.x / TILE), sty = Math.floor(f.spawn.y / TILE);
    // (a floor of rooms has little open ground off its corridors: if the first pass cannot place them all, a second lets them stand in a corridor)
    for (let pass = 0; pass < 2; pass++) for (let apart = TRIAL.brazierApart; apart >= 4 && spots.length < TRIAL.braziers; apart -= 2) {
      for (let tries = 0; tries < 900 && spots.length < TRIAL.braziers; tries++) {
        const tx = rng.int(3, f.w - 4), ty = rng.int(3, f.h - 4);
        if ((tileAt(f, tx, ty) !== T_FLOOR && !(pass && tileAt(f, tx, ty) === T_PATH)) || inArea(f, tx, ty, 2)) continue;
        let ok = true;
        for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1; dx++) if (!open(tx + dx, ty + dy)) { ok = false; break; }
        if (!ok || Math.hypot(tx - stx, ty - sty) < 7) continue;
        if (!pass && Math.hypot(tx - (a.tx + a.w / 2), ty - (a.ty + a.h / 2)) < TRIAL.brazierFromRoom + a.w / 2) continue;
        if (spots.some((s) => Math.hypot(s.tx - tx, s.ty - ty) < apart)) continue;
        const x = center(tx), y = center(ty);
        if (f.bossRoom && dist(x, y, f.bossRoom.doorX, f.bossRoom.doorY) < 6 * TILE) continue;
        if (w.enemies.some((e) => dist(e.x, e.y, x, y) < 70) || f.props.some((q) => dist(q.x, q.y, x, y) < 2.5 * TILE)) continue;
        spots.push({ tx, ty });
      }
    }
    for (const s of spots) t.pieces.push(add('brazier', s.tx, s.ty, true).id);
  } else if (kind === 'chimes') {
    marks('P').forEach((m, i) => { const q = add('chime', m.tx, m.ty, true); q.look = String(i); t.pieces.push(q.id); });
    // the tune: never the same chime twice running
    for (let i = 0; i < TRIAL.chimeNotes; i++) {
      let n = rng.int(0, t.pieces.length - 1);
      if (n === t.seq[i - 1]) n = (n + 1 + rng.int(0, t.pieces.length - 2)) % t.pieces.length;
      t.seq.push(n);
    }
  } else if (kind === 'runes') {
    for (const m of marks('P')) { const q = add('rune', m.tx, m.ty, false); q.open = true; t.pieces.push(q.id); t.stood.push(false); }
    // start from all lit and flip a few different tiles, so there is always a way back
    const all = t.pieces.map((_, i) => i);
    for (let k = 0; k < TRIAL.runeFlips && all.length; k++) flipRune(f, t, all.splice(rng.int(0, all.length - 1), 1)[0]);
    if (runesLit(f, t)) flipRune(f, t, 4);
  } else {
    t.ice = [...marks('i'), ...marks('K'), ...marks('G')].map((m) => m.ty * f.w + m.tx);
    const k = marks('K')[0], g = marks('G')[0];
    if (k && g) {
      t.plate = add('plate', g.tx, g.ty, false).id;
      t.stone = add('stone', k.tx, k.ty, true).id;
      t.stoneAt = k.ty * f.w + k.tx;
    }
  }
  // a puzzle with no pieces could never be solved: the room simply stands open (the tests check this never happens)
  if ((kind === 'stone' ? t.stone < 0 : !t.pieces.length) || f.again || f.dealt?.includes(a.id)) {
    // (and on a floor you have walked back down to, or left and come back to after solving it, it was dealt with the first time)
    t.solved = true; a.wave = 1; a.state = 'cleared'; a.doorOpen = true;
    for (const i of a.door) f.tiles[i] = T_FLOOR;
    for (const id of t.pieces) { const q = propOf(f, id); if (q) q.open = true; }
  }
}

function flipRune(f: Floor, t: TrialState, i: number): void {
  const n = Math.round(Math.sqrt(t.pieces.length)), r = Math.floor(i / n), c = i % n;
  for (const [dr, dc] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const rr = r + dr, cc = c + dc;
    if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
    const q = propOf(f, t.pieces[rr * n + cc]);
    if (q) q.open = !q.open;
  }
}
const runesLit = (f: Floor, t: TrialState) => t.pieces.every((id) => propOf(f, id)?.open);

function solve(w: World, a: AreaState): void {
  const t = a.trial!;
  if (t.solved) return;
  t.solved = true; t.showI = -1;
  if (a.state === 'untouched') { a.state = 'entered'; wikiPlace(w, a); } // it goes on the map, wherever you were when the seal broke
  wikiPuzzle(w, t.kind);
  w.events.push({ type: 'puzzle', what: 'solved', x: a.x, y: a.y, n: a.id });
}

/** How many of a brazier puzzle's braziers are lit, and how many there are. */
export function braziersLit(f: Floor): { lit: number; of: number } | null {
  const t = trialOf(f)?.trial;
  if (!t || t.kind !== 'braziers') return null;
  return { lit: t.pieces.filter((id) => propOf(f, id)?.open).length, of: t.pieces.length };
}

/** What E would do at a puzzle piece, if anything (for the prompt). */
export function trialLabel(w: World, q: Prop): string | undefined {
  const t = w.floor.areas[q.area ?? -1]?.trial;
  if (!t || t.solved) return undefined;
  if (q.kind === 'brazier') return q.open ? undefined : 'light the BRAZIER';
  if (q.kind === 'chime') return 'strike the CHIME';
  if (q.kind === 'stone') return 'push the STONE away from you (a kick does the same)';
  return undefined;
}

/** E at a puzzle piece. */
export function useTrialProp(w: World, p: Player, q: Prop): void {
  const f = w.floor, a = f.areas[q.area ?? -1], t = a?.trial;
  if (!a || !t || t.solved) return;
  if (q.kind === 'brazier' && !q.open) {
    q.open = true;
    const n = braziersLit(f)!;
    w.events.push({ type: 'puzzle', what: 'brazier', x: q.x, y: q.y, n: n.lit, of: n.of });
    if (n.lit >= n.of) solve(w, a);
  } else if (q.kind === 'chime') {
    const i = t.pieces.indexOf(q.id);
    t.showI = -1; // striking one stops the tune
    if (i === t.seq[t.at]) {
      t.at++;
      w.events.push({ type: 'puzzle', what: 'chime', x: q.x, y: q.y, n: i });
      if (t.at >= t.seq.length) solve(w, a);
    } else {
      // wrong: start again, and the tune plays once more
      t.at = 0; t.showI = 0; t.showT = TRIAL.chimeBeat * 2;
      w.events.push({ type: 'puzzle', what: 'wrong', x: q.x, y: q.y, n: i });
    }
  } else if (q.kind === 'stone') pushStone(w, p, a, q);
}

/** Send the stone sliding away from whoever pushed it, until the polished floor ends or something stands in its way. */
function pushStone(w: World, p: Player, a: AreaState, q: Prop): void {
  const f = w.floor, t = a.trial!;
  if (t.solved || tileOf(f, q) !== t.stoneAt) return; // (still sliding)
  const dx = q.x - p.x, dy = q.y - p.y;
  const step = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) || 1 : (Math.sign(dy) || 1) * f.w;
  let at = t.stoneAt;
  for (;;) {
    const next = at + step;
    if (!t.ice.includes(next) || f.tiles[next] !== T_FLOOR) break;
    at = next;
  }
  if (at === t.stoneAt) { w.events.push({ type: 'puzzle', what: 'thud', x: q.x, y: q.y }); return; }
  f.tiles[t.stoneAt] = T_FLOOR; f.tiles[at] = T_SOLID;
  t.stoneAt = at;
  w.events.push({ type: 'puzzle', what: 'stone', x: q.x, y: q.y });
}

/** A kick lands on the stone of a sliding puzzle. */
export function kickStone(w: World, p: Player, range: number, arc: number): void {
  const f = w.floor, a = trialOf(f), t = a?.trial;
  if (!a || !t || t.kind !== 'stone' || t.solved) return;
  const q = propOf(f, t.stone);
  if (!q) return;
  const d = dist(p.x, p.y, q.x, q.y);
  if (d > range + 30 || angleDiff(Math.atan2(q.y - p.y, q.x - p.x), p.aim) > arc / 2 + 0.35) return;
  pushStone(w, p, a, q);
}

/** One step of the floor's puzzle. */
export function stepTrials(w: World, dt: number): void {
  const f = w.floor, a = trialOf(f), t = a?.trial;
  if (!a || !t || t.solved) return;
  const alive = w.players.filter((p) => !p.dead);
  if (t.kind === 'chimes') {
    // the tune plays when someone comes near, and again each time they come back
    const first = propOf(f, t.pieces[0]), last = propOf(f, t.pieces[t.pieces.length - 1]);
    if (!first || !last) return;
    const mx = (first.x + last.x) / 2, my = (first.y + last.y) / 2;
    const near = alive.some((p) => dist(p.x, p.y, mx, my) < TRIAL.chimeNear);
    if (!near) { if (t.at === 0 && t.showI < 0) t.heard = false; }
    else if (!t.heard) { t.heard = true; t.showI = 0; t.showT = TRIAL.chimeBeat; }
    if (t.showI >= 0) {
      t.showT -= dt;
      if (t.showT <= 0) {
        if (t.showI >= t.seq.length) t.showI = -1;
        else {
          const q = propOf(f, t.pieces[t.seq[t.showI]]);
          if (q) w.events.push({ type: 'puzzle', what: 'chime', x: q.x, y: q.y, n: t.seq[t.showI] });
          t.showI++; t.showT = TRIAL.chimeBeat;
        }
      }
    }
  } else if (t.kind === 'runes') {
    for (let i = 0; i < t.pieces.length; i++) {
      const q = propOf(f, t.pieces[i]);
      if (!q) continue;
      const on = alive.some((p) => tileOf(f, p) === tileOf(f, q));
      if (on && !t.stood[i]) {
        flipRune(f, t, i);
        w.events.push({ type: 'puzzle', what: 'rune', x: q.x, y: q.y });
      }
      t.stood[i] = on;
    }
    if (runesLit(f, t)) solve(w, a);
  } else if (t.kind === 'stone') {
    const q = propOf(f, t.stone);
    if (!q) return;
    const gx = center(t.stoneAt % f.w), gy = center(Math.floor(t.stoneAt / f.w));
    const d = dist(q.x, q.y, gx, gy);
    if (d > 0) {
      const go = TRIAL.stoneSpeed * dt;
      if (go >= d) {
        q.x = gx; q.y = gy;
        w.events.push({ type: 'puzzle', what: 'thud', x: q.x, y: q.y });
        const plate = propOf(f, t.plate);
        if (plate && tileOf(f, plate) === t.stoneAt) { plate.open = true; solve(w, a); }
      } else { q.x += ((gx - q.x) / d) * go; q.y += ((gy - q.y) / d) * go; }
    }
  }
}

/** What a player is told about the puzzle room. */
export function trialHint(w: World, a: AreaState): string {
  const t = a.trial;
  if (!t) return 'Sealed';
  if (t.solved) return 'The seal is broken. Its warden is awake';
  const n = t.kind === 'braziers' ? braziersLit(w.floor) : null;
  return TRIAL_HINT[t.kind] + (n ? ` (${n.lit} of ${n.of} lit)` : '');
}
