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
import { roadsOf, settlementAt, towerOf, type Overworld, type Settlement } from './overworld';
import type { Rng } from './rng';
import { T_FLOOR, T_LOW, T_PATH, T_SOLID, type Floor, type PropKind } from './types';

/** A building lot: its top left tile, and where it lies (quadrant, column and row counted outward from the square). */
export interface Lot { x: number; y: number; q: number; c: number; r: number }

/** What stands in a lot. `look`: which building ('hall', 'hallRuin', or a building of BUILDINGS); for a stall, which service. */
export interface LotUse { lot: number; kind: 'stall' | 'building' | 'home' | 'house' | 'inn'; look?: string; name?: string }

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

/** A road's gate in a place's edge: where it stands (a tile of the wall), which side that is, where the road leads and how long it is. */
export interface RoadGate { to: number; days: number; side: 'n' | 'e' | 's' | 'w'; tx: number; ty: number }

/**
 * The gates of a place: one for each road, on the side that faces where it leads (by where the two places lie on the
 * world's map). A side with one gate has it in the middle, at the end of the place's own road; with more, they are
 * spread along it in the order the places lie.
 */
export function gatesOf(o: Overworld, nodeId: number, w: number, h: number): RoadGate[] {
  const n = o.nodes[nodeId];
  if (!n) return [];
  const cx = Math.floor(w / 2), cy = Math.floor(h / 2), tower = nodeId === towerOf(o);
  const sides: Record<RoadGate['side'], { to: number; days: number; along: number }[]> = { n: [], e: [], s: [], w: [] };
  for (const r of roadsOf(o, nodeId)) {
    const m = o.nodes[r.to], dx = m.x - n.x, dy = m.y - n.y;
    const side: RoadGate['side'] = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n';
    sides[side].push({ to: r.to, days: r.days, along: side === 'n' || side === 's' ? m.x : m.y });
  }
  const out: RoadGate[] = [];
  for (const side of ['n', 'e', 's', 'w'] as const) {
    const list = sides[side].sort((a, b) => a.along - b.along || a.to - b.to), flat = side === 'n' || side === 's', len = flat ? w : h;
    list.forEach((g, i) => {
      let at = list.length === 1 ? (flat ? cx : cy) : Math.max(4, Math.min(len - 5, Math.round((len * (i + 1)) / (list.length + 1))));
      if (tower && side === 'n' && Math.abs(at - cx) < 8) at = cx + (i % 2 ? -10 : 10); // (the Tower's own gate has the middle of its north wall)
      out.push({ to: g.to, days: g.days, side, tx: side === 'w' ? 0 : side === 'e' ? w - 1 : at, ty: side === 'n' ? 0 : side === 's' ? h - 1 : at });
    });
  }
  return out;
}

/** Does a carriage post stand in this settlement? Every town and city has one (src/sim/travel.ts). */
export const postIn = (s: Settlement | undefined | null): boolean => !!s && s.tier >= PLACES.townTier;

/** What stands in each lot of a settlement's place, by the world's state (and nothing else). */
export function placePlan(s: Settlement, lots: number): LotUse[] {
  const uses: LotUse[] = [];
  const put = (lot: number, kind: LotUse['kind'], look?: string) => { if (lot < lots) uses.push({ lot, kind, look }); };
  const services: readonly string[] = s.home ? PLACES.homeServices : s.tier >= PLACES.townTier ? PLACES.townServices : [];
  services.slice(0, PLACES.serviceLots).forEach((id, i) => put(i, id === 'inn' ? 'inn' : 'stall', id));
  // the carriage post: the fourth lot by the square; in a home that has grown into a town (its four are taken) the first lot after its buildings
  const post = postIn(s), far = post && services.length >= PLACES.serviceLots;
  if (post && !far) put(services.length, 'stall', 'carriage');
  put(PLACES.hallLot, 'building', s.hall ? 'hall' : 'hallRuin');
  if (s.home) put(PLACES.ownLot, 'home'); else put(PLACES.ownLot, 'house');
  // a building's spot comes from its slot: slot 0 is always the first lot after these, whatever else stands
  s.buildings.forEach((b, i) => put(PLACES.firstSlot + i, 'building', b));
  const first = PLACES.firstSlot + TIERS[s.tier].slots + (far ? 1 : 0);
  if (far) put(first - 1, 'stall', 'carriage');
  const houses = Math.max(PLACES.housesMin, Math.round(s.people / PLACES.peoplePerHouse));
  for (let i = 0; i < houses; i++) put(first + i, 'house');
  return uses;
}

/**
 * What a wild place shows, lot by lot, from the world's state: its landmark, its bandit camp, the ruins of what once
 * stood there. To look at: nothing fights here yet (piece 5).
 */
export function wildPlan(o: Overworld, nodeId: number, lots: number): LotUse[] {
  const n = o.nodes[nodeId], uses: LotUse[] = [];
  if (!n || nodeId === towerOf(o)) return uses;
  const put = (kind: string, name: string) => { if (uses.length < lots) uses.push({ lot: uses.length, kind: 'building', look: kind, name }); };
  if (n.mark) put(`mark_${n.mark.kind}`, n.mark.name);
  if (n.camp) put('camp', n.camp.name ?? 'A bandit camp');
  n.ruins.filter((r) => r.why === 'abandoned').slice(-PLACES.ruinsShown).forEach((r) => put('ruin', `The ruins of ${r.name}`));
  return uses;
}
/** A settled place's landmark (a spirit vein, a peak): it stands in the first lot past the settlement's houses, if there is one. */
export function markPlan(o: Overworld, nodeId: number, s: Settlement, lots: number): LotUse[] {
  const n = o.nodes[nodeId];
  if (!n?.mark || n.mark.kind === 'tower') return [];
  const lot = Math.max(-1, ...placePlan(s, lots).map((u) => u.lot)) + 1;
  return lot < lots ? [{ lot, kind: 'building', look: `mark_${n.mark.kind}`, name: n.mark.name }] : [];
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

/** The name of a place: its settlement's, the Tower's, a landmark's, or the ground's own. */
export function placeTitle(o: Overworld, nodeId: number): string {
  const n = o.nodes[nodeId], s = settlementAt(o, nodeId);
  return nodeId === towerOf(o) ? 'The Tower' : s ? s.name : n?.mark ? n.mark.name : n ? `The ${n.name}` : 'The wilds';
}

/** The floor definition of a place: its size by its tier, its name. Written from the world's state each time. */
export function placeDef(o: Overworld, nodeId: number): FloorDef {
  const s = settlementAt(o, nodeId), tower = nodeId === towerOf(o);
  const { w, h } = tower ? { w: PLACES.towerSize[0], h: PLACES.towerSize[1] } : placeSize(s ? s.tier : 0);
  return {
    kind: 'place', theme: 'overworld', tileset: 'town', title: placeTitle(o, nodeId),
    objective: tower ? 'The TOWER. Its gate is at the north end; the WAYSTONE leads home' : s?.home ? 'Safe. Heal, shop, repair and store here; the WAYSTONE leads to the TOWER' : s && s.tier >= PLACES.townTier ? 'Safe. A shop, a blacksmith, an inn with a bed, and CARRIAGES for hire' : s ? 'Safe. A quiet place: no shop and no inn' : 'The wilds. Roads lead on from the gates in the edge',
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

  const tower = nodeId === towerOf(o);
  if (s || !tower) {
    if (s) for (let y = cy - 3; y <= cy + 2; y++) for (let x = cx - 3; x <= cx + 2; x++) path(x, y);
    const lots = lotsOf(w, h);
    for (const u of s ? [...placePlan(s, lots.length), ...markPlan(o, nodeId, s, lots.length)] : wildPlan(o, nodeId, lots.length)) {
      const lot = lots[u.lot];
      if (u.kind === 'stall') addStall(u.look as PropKind, lot.x + 2, lot.y + 3);
      else {
        // a building: six tiles by three, its picture standing on the middle of its front
        for (let y = lot.y + 1; y <= lot.y + 3; y++) for (let x = lot.x + 1; x <= lot.x + 6; x++) set(x, y, T_SOLID);
        const p = addProp(u.kind === 'building' ? 'building' : u.kind === 'home' ? 'home' : u.kind === 'inn' ? 'inn' : 'house', lot.x + 3, lot.y + 3, false);
        p.x += TILE / 2;
        if (u.kind === 'building') { p.look = u.look; if (u.name) p.name = u.name; }
      }
      // the lane in front of it, as far as the north-south road
      const lane = lot.y + 4;
      for (let x = Math.min(lot.x + 1, cx - 1); x <= Math.max(lot.x + L.w - 2, cx); x++) path(x, lane);
    }
    if (s?.home) {
      // what your home has beside its services (owner, archive N114: everything the old town held)
      addProp('workbench', cx - 3, cy - 2);
      addProp('furnace', cx - 3, cy + 4);
      addProp('waystone', cx + 2, cy - 3); // (a temporary stone to the Tower: src/sim/travel.ts)
      const npc = (look: string, tx: number, ty: number) => { addProp('npc', tx, ty).look = look; };
      npc('elder', cx + 2, cy + 2);
      npc('villager', cx - 3, cy + 1);
      npc('child', cx + 1, cy + 8);
    }
  } else {
    // THE TOWER'S OWN PLACE (owner, archive N120): its gate in the north wall, a paved court before it, the waystone home
    for (let y = 1; y <= 7; y++) for (let x = cx - 5; x <= cx + 4; x++) path(x, y);
    addProp('towerGate', cx, 0, false);
    addProp('waystone', cx + 3, 4);
    floor.spawn = { x: center(cx), y: center(3) };
  }

  // the roads out: a gate in the edge for each, a way to it along the inside of the edge from the place's own road, and
  // a signpost that names where it leads, in the edge beside the gate (so it never stands in anybody's way)
  for (const g of gatesOf(o, nodeId, w, h)) {
    const gate = addProp('roadGate', g.tx, g.ty, false);
    gate.to = g.to; gate.days = g.days;
    const flat = g.side === 'n' || g.side === 's';
    const ix = g.side === 'w' ? 1 : g.side === 'e' ? w - 2 : g.tx, iy = g.side === 'n' ? 1 : g.side === 's' ? h - 2 : g.ty;
    if (flat) for (let x = Math.min(ix, cx - 1); x <= Math.max(ix, cx); x++) path(x, iy);
    else for (let y = Math.min(iy, cy - 1); y <= Math.max(iy, cy); y++) path(ix, y);
    const away = flat ? (ix >= cx ? 1 : -1) : (iy >= cy ? 1 : -1);
    const post = addProp('signpost', flat ? g.tx + away : g.tx, flat ? g.ty : g.ty + away, false);
    post.to = g.to; post.days = g.days;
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
  scatter(PLACES.trees * (s ? 1 : tower ? 3 : (PLACES.wildTrees[o.nodes[nodeId]?.ground ?? ''] ?? 2)), (tx, ty) => { addProp('decor', tx, ty); });
  scatter(s ? PLACES.crates : 0, (tx, ty) => set(tx, ty, T_LOW));
  return floor;
}

/** The name of what stands in a building's lot, for the words over it. */
export const buildingName = (look: string | undefined): string => (look === 'hall' ? 'Town Hall' : look === 'hallRuin' ? 'Town Hall, in ruins' : look === 'ruin' ? 'Ruins' : look === 'camp' ? 'A bandit camp' : look && look in BUILDINGS ? BUILDINGS[look as keyof typeof BUILDINGS].name : '');
