// A PLACE YOU STAND IN (Phase 1 of the overworld, piece 4). The one file that turns a place of the world's graph,
// and the settlement on it, into a map to walk on.
//
// THE OWNER'S RULE A2: nothing lasting is kept on a `Floor`. A place is built afresh each time you arrive, from the
// world's lasting state (`Overworld`: its ground, its settlement, the Town Hall, the buildings in their slots) and the
// world's seed. So a place you come back to is as you left it, unless the world has changed it since: and then the
// new building stands where its slot is, and a fallen Town Hall lies where it stood.
//
// How a settlement is laid out: two roads cross at a square in the middle. Round them the ground is cut into building
// lots, counted outward from the square (`lotsOf`); what stands in each lot is `placePlan`: the services round the
// square, the Town Hall, your own house (in your home), one lot for each building slot, then houses for the people.
// Every number is PLACES in src/data/overworld.ts.

import { TILE } from '../data/balance';
import type { FloorDef } from '../data/floors';
import { BUILDINGS, PLACES, TIERS } from '../data/overworld';
import { center, floorKit } from './map';
import { settlementAt, towerOf, type Overworld, type Settlement } from './overworld';
import type { Rng } from './rng';
import { T_FLOOR, T_LOW, T_PATH, T_SOLID, type Floor, type PropKind } from './types';

/** A building lot: its top left tile, and where it lies (quadrant, column and row counted outward from the square). */
export interface Lot { x: number; y: number; q: number; c: number; r: number }

/** What stands in a lot. `look`: which building ('hall', 'hallRuin', or a building of BUILDINGS); for a stall, which service. */
export interface LotUse { lot: number; kind: 'stall' | 'building' | 'home' | 'house'; look?: string }

/** How big the map of a place of this tier is (0 = a wild place). */
export const placeSize = (tier: number): { w: number; h: number } => {
  const [w, h] = PLACES.size[Math.max(0, Math.min(PLACES.size.length - 1, tier))];
  return { w, h };
};

/**
 * The building lots of a map this big, the nearest to the square first. A lot's place depends on the map's size
 * alone, so the same lot is at the same spot every time the place is built.
 */
export function lotsOf(w: number, h: number): Lot[] {
  const cx = Math.floor(w / 2), cy = Math.floor(h / 2), L = PLACES.lot;
  const out: Lot[] = [];
  // west and east columns of lots, leaving the north-south road and a walk beside it; north and south rows, leaving the east-west road
  const cols = (q: number, c: number) => (q % 2 === 0 ? cx - 2 - L.w * (c + 1) : cx + 2 + L.w * c);
  const rows = (q: number, r: number) => (q < 2 ? cy - 5 - L.h * r : cy + 1 + L.h * r);
  for (let q = 0; q < 4; q++) for (let c = 0; c < 12; c++) for (let r = 0; r < 12; r++) {
    const x = cols(q, c), y = rows(q, r);
    if (x < 2 || x + L.w > w - 2 || y < 1 || y + L.h > h - 1) continue;
    out.push({ x, y, q, c, r });
  }
  return out.sort((a, b) => (a.c + a.r) - (b.c + b.r) || a.r - b.r || a.q - b.q);
}

/** What stands in each lot of a settlement's place, by the world's state (and nothing else). */
export function placePlan(s: Settlement, lots: number): LotUse[] {
  const uses: LotUse[] = [];
  const put = (lot: number, kind: LotUse['kind'], look?: string) => { if (lot < lots) uses.push({ lot, kind, look }); };
  const services: readonly string[] = s.home ? PLACES.homeServices : [];
  services.slice(0, PLACES.serviceLots).forEach((id, i) => put(i, 'stall', id));
  put(PLACES.hallLot, 'building', s.hall ? 'hall' : 'hallRuin');
  if (s.home) put(PLACES.ownLot, 'home'); else put(PLACES.ownLot, 'house');
  // a building's spot comes from its slot: slot 0 is always the first lot after these, whatever else stands
  s.buildings.forEach((b, i) => put(PLACES.firstSlot + i, 'building', b));
  const first = PLACES.firstSlot + TIERS[s.tier].slots;
  const houses = Math.max(PLACES.housesMin, Math.round(s.people / PLACES.peoplePerHouse));
  for (let i = 0; i < houses; i++) put(first + i, 'house');
  return uses;
}

/** The words over a place as you arrive: what it is, and whose. */
export function placeWords(o: Overworld, nodeId: number): string {
  const n = o.nodes[nodeId], s = settlementAt(o, nodeId);
  if (!n) return '';
  if (nodeId === towerOf(o)) return `in the ${n.name}, in the middle of the world`;
  if (!s) return n.mark ? `${n.mark.name}, in the ${n.name}` : `wild ${n.ground === 'crossing' ? 'river crossing' : n.ground}`;
  const whose = o.factions[s.faction];
  return `${s.home ? 'your home, ' : ''}a ${TIERS[s.tier].name}${whose && whose.kind === 'kingdom' ? ` of ${whose.name}` : ' that answers to nobody'}`;
}

/** The floor definition of a place: its size by its tier, its name. Written from the world's state each time. */
export function placeDef(o: Overworld, nodeId: number): FloorDef {
  const n = o.nodes[nodeId], s = settlementAt(o, nodeId), tower = nodeId === towerOf(o);
  const { w, h } = tower ? { w: PLACES.towerSize[0], h: PLACES.towerSize[1] } : placeSize(s ? s.tier : 0);
  return {
    kind: 'place', theme: 'overworld', tileset: 'town', title: tower ? 'The Tower' : s ? s.name : n?.mark ? n.mark.name : n ? `The ${n.name}` : 'The wilds',
    objective: tower ? 'The TOWER. Its gate is at the north end; the WAYSTONE leads home' : s?.home ? 'Safe. Heal, shop, repair and store here; the WAYSTONE leads to the TOWER' : s ? 'Safe. A settlement of this world' : 'The wilds between settlements',
    width: w, height: h,
  };
}

/** Build the map of the place `nodeId` of the world `o`. `rng` is the place's own dice (from the world's seed), for its trees. */
export function buildPlace(o: Overworld, nodeId: number, rng: Rng, ids: { next: () => number }): Floor {
  const def = placeDef(o, nodeId), s = settlementAt(o, nodeId);
  const { w, h, set, get, addProp, addStall, floor } = floorKit(def, ids);
  const cx = Math.floor(w / 2), cy = Math.floor(h / 2), L = PLACES.lot;
  const path = (x: number, y: number) => { if (get(x, y) === T_FLOOR) set(x, y, T_PATH); };
  // the two roads, and the square where they cross: you arrive on it
  for (let y = 1; y < h - 1; y++) { path(cx - 1, y); path(cx, y); }
  for (let x = 1; x < w - 1; x++) { path(x, cy - 1); path(x, cy); }
  floor.spawn = { x: center(cx), y: center(cy) };

  if (s) {
    for (let y = cy - 3; y <= cy + 2; y++) for (let x = cx - 3; x <= cx + 2; x++) path(x, y);
    const lots = lotsOf(w, h);
    for (const u of placePlan(s, lots.length)) {
      const lot = lots[u.lot];
      if (u.kind === 'stall') addStall(u.look as PropKind, lot.x + 2, lot.y + 3);
      else {
        // a building: six tiles by three, its picture standing on the middle of its front
        for (let y = lot.y + 1; y <= lot.y + 3; y++) for (let x = lot.x + 1; x <= lot.x + 6; x++) set(x, y, T_SOLID);
        const p = addProp(u.kind === 'building' ? 'building' : u.kind === 'home' ? 'home' : 'house', lot.x + 3, lot.y + 3, false);
        p.x += TILE / 2;
        if (u.kind === 'building') p.look = u.look;
      }
      // the lane in front of it, as far as the north-south road
      const lane = lot.y + 4;
      for (let x = Math.min(lot.x + 1, cx - 1); x <= Math.max(lot.x + L.w - 2, cx); x++) path(x, lane);
    }
    if (s.home) {
      // what your home has beside its services (owner, archive N114: everything the old town held)
      addProp('workbench', cx - 3, cy - 2);
      addProp('furnace', cx - 3, cy + 4);
      addProp('waystone', cx + 2, cy - 3); // (a temporary stone to the Tower: src/sim/travel.ts)
      const npc = (look: string, tx: number, ty: number) => { addProp('npc', tx, ty).look = look; };
      npc('elder', cx + 2, cy + 2);
      npc('villager', cx - 3, cy + 1);
      npc('child', cx + 1, cy + 8);
    }
  } else if (nodeId === towerOf(o)) {
    // THE TOWER'S OWN PLACE (owner, archive N120): its gate in the north wall, a paved court before it, the waystone home
    for (let y = 1; y <= 7; y++) for (let x = cx - 5; x <= cx + 4; x++) path(x, y);
    addProp('towerGate', cx, 0, false);
    addProp('waystone', cx + 3, 4);
    floor.spawn = { x: center(cx), y: center(3) };
  }

  // scenery: trees and crates, each only where there is open grass all round, so that they never close a way
  const open = (tx: number, ty: number) => {
    for (let y = ty - 1; y <= ty + 1; y++) for (let x = tx - 1; x <= tx + 1; x++) if (get(x, y) !== T_FLOOR) return false;
    return true;
  };
  const scatter = (share: number, place: (tx: number, ty: number) => void) => {
    const want = Math.round(w * h * share);
    for (let n = 0, tries = 0; n < want && tries < want * 30; tries++) {
      const tx = rng.int(2, w - 3), ty = rng.int(2, h - 3);
      if (!open(tx, ty)) continue;
      place(tx, ty); n++;
    }
  };
  scatter(PLACES.trees * (s ? 1 : 3), (tx, ty) => { addProp('decor', tx, ty); });
  scatter(s ? PLACES.crates : 0, (tx, ty) => set(tx, ty, T_LOW));
  return floor;
}

/** The name of what stands in a building's lot, for the words over it. */
export const buildingName = (look: string | undefined): string => (look === 'hall' ? 'Town Hall' : look === 'hallRuin' ? 'Town Hall, in ruins' : look && look in BUILDINGS ? BUILDINGS[look as keyof typeof BUILDINGS].name : '');
