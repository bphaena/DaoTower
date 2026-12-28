// WALKING INTO A BUILDING, AND OUT AGAIN (Phase 4 of the overworld, piece 2: docs/OVERWORLD_PHASE4.md).
//
// A room is a small map of its own (a row of ROOMS, built by src/sim/nodes.ts), like the inside of your house. The
// party is in the place still: its clock, its law, its inn and its Hall are the place's (`standing`, `hallAt`,
// `innHere` all answer for a room). Nothing is kept on a room, and a room is never saved: a save made indoors wakes
// in the place the building stands in.

import { TILE } from '../data/balance';
import { ROOMS } from '../data/rooms';
import { hereFloor } from './here';
import { roomOfLot, lotsOf, placePlan, placeSize, schoolAt } from './nodes';
import { settlementAt, towerOf, type Overworld } from './overworld';
import type { Prop, World } from './types';
import { enterPlace, loadFloor } from './world';

/** The room the party stands in, or null. */
export const roomOf = (w: World): { node: number; room: string } | null => (w.loc.kind === 'room' ? { node: w.loc.node, room: w.loc.room } : null);

/** The rooms a party can walk into in this place, from the world's state alone. */
export function roomsAt(o: Overworld, node: number): string[] {
  const s = settlementAt(o, node), out: string[] = [];
  if (s) {
    const { w, h } = placeSize(s.tier);
    for (const u of placePlan(s, lotsOf(w, h).length)) { const r = roomOfLot(u); if (r && (r !== 'hall' || s.hall) && !out.includes(r)) out.push(r); }
  }
  if (schoolAt(o, node) && node !== towerOf(o)) out.push('school');
  return out.filter((r) => ROOMS[r]?.placed);
}

/** What E says at a building's door. */
export function entryLabel(q: Prop): string {
  const r = ROOMS[q.look ?? ''];
  return r ? `go into ${q.name ? q.name.toUpperCase() : r.name.replace(/^(the|a) (.*)$/, (_m, a: string, b: string) => `${a} ${b.toUpperCase()}`)}` : '';
}

/** Step through a building's door (the party stands in the place the building is in). */
export function enterRoom(w: World, room: string): boolean {
  if (w.loc.kind !== 'overworld' || !ROOMS[room]?.placed || !roomsAt(w.overworld, w.loc.nodeId).includes(room)) return false;
  loadFloor(w, { kind: 'room', node: w.loc.nodeId, room });
  w.events.push({ type: 'sound', name: 'menu' });
  return true;
}

/** Back out to the street, before the door you went in by. */
export function leaveRoom(w: World): void {
  if (w.loc.kind !== 'room') return;
  const { node, room } = w.loc;
  enterPlace(w, node);
  const q = hereFloor(w).props.find((x) => x.kind === 'entry' && x.look === room);
  if (q) w.players.forEach((p, i) => { p.x = q.x + (i - (w.players.length - 1) / 2) * 40; p.y = q.y + TILE; });
}
