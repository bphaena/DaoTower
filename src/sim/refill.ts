// FLOORS THAT REFILL (Phase 1 of the overworld, piece 4, step 6; the owner, archive N124: the Tower's enemies come
// back over "months"; N126: full again after 30 days). A floor of the tower is built again every time you arrive on
// it, from its seed, so it always starts full. What the climb remembers of it (`Run.reach.floors`, by floor: plain
// JSON with the life, never on a `Floor`) is taken away again on arrival:
//
// - WHO WAS BEATEN. Each enemy of a floor's first filling has a number (`Enemy.slot`: its place in that filling, the
//   same every time, because the filling is the seed's). Leaving a floor writes down the ones beaten on this visit
//   and the day each is back: spread evenly over REFILL.days from the day you left, the first one soonest. Everything
//   of a guardian's room comes back together when that time is up ("a guardian that fell stays fallen for the same
//   time").
// - WHO WAS WOUNDED. An enemy left alive and hurt keeps its wounds, and mends evenly over the same time.
// - WHICH KEY AREAS WERE CLEARED. They stand cleared for the same time: nothing is paid twice for walking out and in.
//
// A guardian's room with nobody left in it stands open: the way up is there. The chests, the vault and the puzzle
// rooms are remembered as before (`Run.reach.taken`, `Floor.again`).

import { REFILL } from '../data/balance';
import { completeObjective } from './core';
import type { AreaState, FloorMemo, World } from './types';

/** Key areas whose clearing is remembered: the ones won by beating what is in them. (A vault and a puzzle room: Run.reach.taken.) */
const KEPT: readonly AreaState['activity'][] = ['clear', 'seal', 'elite', 'grove', 'ambush'];

/** The climb's memory of the floor the party stands on, if it has one. */
function memoHere(w: World): FloorMemo | undefined {
  const r = w.run.reach;
  return w.loc.kind === 'tower' && r && r.segment === w.loc.segment ? r.floors?.[w.loc.floor] : undefined;
}

/** Right after a tower floor has been filled: its enemies are numbered, and what the climb remembers is taken away again. */
export function recallFloor(w: World): void {
  if (w.loc.kind !== 'tower' || w.test) return;
  const f = w.floor, now = w.overworld.day;
  w.enemies.forEach((e, i) => { e.slot = i; });
  f.roomSlots = w.enemies.filter((e) => e.bossRoom).map((e) => e.slot!);
  const memo = memoHere(w);
  if (memo) {
    const room = w.enemies.some((e) => e.bossRoom);
    w.enemies = w.enemies.filter((e) => !((memo.away[e.slot!] ?? -Infinity) > now));
    // the wounded mend as the floor fills
    const mended = Math.min(1, Math.max(0, (now - memo.day) / REFILL.days));
    for (const e of w.enemies) {
      const h = memo.hurt?.[e.slot!];
      if (h !== undefined) e.hp = Math.max(1, Math.round(e.maxHp * Math.min(1, h + (1 - h) * mended)));
    }
    // key areas cleared not long ago stand cleared (as clearArea leaves them, with nothing paid)
    for (const a of f.areas) {
      if (a.state === 'cleared' || !KEPT.includes(a.activity) || !((memo.cleared?.[a.id] ?? -Infinity) > now)) continue;
      a.state = 'cleared';
      for (const q of f.props) if (q.area === a.id && q.kind === 'chest') q.locked = false;
      const shrine = f.props.find((q) => q.id === a.shrine);
      if (shrine) shrine.open = true;
      if (a.activity === 'elite' && f.areas.some((v) => v.activity === 'vault' && !v.doorOpen)) f.keys++; // (the champion's key is still yours)
    }
    // a guardian's room with nobody left in it: the way up stands open
    if (room && !w.enemies.some((e) => e.bossRoom)) completeObjective(w);
  }
  f.slots = w.enemies.map((e) => e.slot!);
}

/** On leaving a tower floor: who was beaten, who is wounded and which key areas are cleared, written down with the climb. */
export function noteFloor(w: World): void {
  const r = w.run.reach, f = w.floor;
  if (w.loc.kind !== 'tower' || w.test || !f || f.def.kind !== 'fight' || !f.slots || !r || r.segment !== w.loc.segment) return;
  const now = w.overworld.day, old = r.floors?.[w.loc.floor];
  const away: Record<number, number> = {};
  for (const [slot, day] of Object.entries(old?.away ?? {})) if (day > now) away[+slot] = day;
  // beaten on this visit: there when you arrived, not there now. (The beaten are swept off the floor each step.)
  const alive = new Map(w.enemies.filter((e) => !e.dead && e.slot !== undefined).map((e) => [e.slot!, e]));
  const beaten = f.slots.filter((s) => !alive.has(s)).sort((a, b) => a - b);
  const inRoom = new Set(f.roomSlots ?? []);
  const rest = beaten.filter((s) => !inRoom.has(s));
  for (const s of beaten) if (inRoom.has(s)) away[s] = now + REFILL.days;
  rest.forEach((s, i) => { away[s] = now + (REFILL.days * (i + 1)) / rest.length; });
  const hurt: Record<number, number> = {};
  for (const [s, e] of alive) if (e.hp < e.maxHp) hurt[s] = Math.round((e.hp / e.maxHp) * 1000) / 1000;
  const cleared: Record<number, number> = {};
  for (const [id, day] of Object.entries(old?.cleared ?? {})) if (day > now) cleared[+id] = day;
  for (const a of f.areas) if (a.state === 'cleared' && KEPT.includes(a.activity) && !(a.id in cleared)) cleared[a.id] = now + REFILL.days;
  const some = (o: object) => Object.keys(o).length > 0;
  if (!some(away) && !some(hurt) && !some(cleared)) {
    // nothing to remember: the floor is as the seed makes it
    if (r.floors) { delete r.floors[w.loc.floor]; if (!some(r.floors)) delete r.floors; }
    return;
  }
  (r.floors ??= {})[w.loc.floor] = { day: now, away, ...(some(hurt) ? { hurt } : {}), ...(some(cleared) ? { cleared } : {}) };
}

/** How much of a floor's first filling the climb remembers as beaten and not yet back, today (0 to 1). For a screen or a test. */
export function emptied(w: World, floor: number, of: number): number {
  const memo = w.run.reach?.floors?.[floor], now = w.overworld.day;
  return memo && of > 0 ? Object.values(memo.away).filter((d) => d > now).length / of : 0;
}
