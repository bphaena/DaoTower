// THE PLACE THE PARTY STANDS IN, AS ITS OWN MAP (the continuous world, archive N145).
//
// Before the land was one, the map under the party's feet WAS the place it stood in, and a rule could ask "is there
// an inn on this map?". On the land the map under its feet is a window (src/sim/window.ts) that may hold two places
// and the country between them. A rule about ONE place asks here for that place's own map: the one src/sim/nodes.ts
// built, with the things that stand in it and nothing else. Its tiles are read by `tileAt` like any map's (its
// corner lies where the place lies on the land).
//
// Off the land (a place built by itself, a floor of the tower, the test room) the map under the party's feet is
// already that, and is what these give back.

import type { Floor, World } from './types';

/** The own map of the place `node`, if it is on the map under the party's feet. */
export function placeFloor(w: World, node: number): Floor | null {
  const l = w.floor.land;
  if (l) return l.stands.find((s) => s.node === node)?.floor ?? null;
  return w.loc.kind === 'overworld' && w.loc.nodeId === node ? w.floor : null;
}

/** The own map of the place the party stands in. Between the places, and anywhere off the land: the map under its feet. */
export function hereFloor(w: World): Floor {
  return (w.loc.kind === 'overworld' ? placeFloor(w, w.loc.nodeId) : null) ?? w.floor;
}
