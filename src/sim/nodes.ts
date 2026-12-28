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
import { FARM } from '../data/farming';
import { BUILDINGS, PLACES, TIERS } from '../data/overworld';
import { FIT_SOLID, ROOMS } from '../data/rooms';
import { fieldPlots, ownedSlot } from './buildings';
import { siteBlock } from './founding';
import { plotLook } from './farming';
import { center, floorKit } from './map';
import { hasCounter, hasMarket } from './market';
import { gateTile, planOf } from './continent';
import { roadsOf, settlementAt, towerOf, type Overworld, type Settlement } from './overworld';
import type { Rng } from './rng';
import { T_ALT, T_FLOOR, T_LOW, T_PATH, T_POOL, T_SOLID, T_WALL, type Floor, type PropKind } from './types';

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
 * The gates of a place: one for each road, on the side that faces where it leads. A side with one gate has it in the
 * middle, at the end of the place's own road; with more, they are spread about the middle in the order the places
 * lie. WHERE A GATE STANDS IS THE LAND'S TO SAY (src/sim/continent.ts: the continuous world, archive N145): it is the
 * same number of tiles from the middle of its side whatever the place's size, so that a road outside never has to
 * move when a place grows.
 */
export function gatesOf(o: Overworld, nodeId: number, w: number, h: number): RoadGate[] {
  if (!o.nodes[nodeId]) return [];
  const days = new Map(roadsOf(o, nodeId).map((r) => [r.to, r.days]));
  return planOf(o).sites[nodeId].gates.filter((g) => days.has(g.to)).map((g) => ({ to: g.to, days: days.get(g.to)!, side: g.side, ...gateTile(g, w, h) }));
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
  // a building's spot comes from its slot: slot 0 is always the first lot after these, whatever else stands. A wall is
  // no building in a lot (owner, archive N128): it is built round the whole place (`wallsOf`), and a house stands in its lot
  s.buildings.forEach((b, i) => (b === 'wall' ? put(PLACES.firstSlot + i, 'house') : put(PLACES.firstSlot + i, 'building', b)));
  const first = PLACES.firstSlot + TIERS[s.tier].slots + (far ? 1 : 0);
  if (far) put(first - 1, 'stall', 'carriage');
  const houses = Math.max(PLACES.housesMin, Math.round(s.people / PLACES.peoplePerHouse));
  for (let i = 0; i < houses; i++) put(first + i, 'house');
  // what fell with a tier it lost: ruins past its houses, where there is room (they can be raised again: src/sim/buildings.ts)
  (s.ruined ?? []).forEach((b, i) => { if (first + houses + i < lots) uses.push({ lot: first + houses + i, kind: 'building', look: 'ruin', name: `The ruin of a ${BUILDINGS[b].name}` }); });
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
  if (n.camp) put('camp', n.camp.own ? (n.camp.name ? `${n.camp.name}, yours` : 'Your camp') : n.camp.name ?? 'A bandit camp');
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

/**
 * A SCHOOL SEATED HERE (Phase 4, piece 2; the schools are the cast's: src/sim/cast.ts): its court stands in the first
 * lot past everything else, with its own name over it. One school is shown in a place (the oldest).
 */
export function schoolPlan(o: Overworld, nodeId: number, used: readonly LotUse[], lots: number): LotUse[] {
  const sc = schoolAt(o, nodeId);
  if (!sc || nodeId === towerOf(o)) return [];
  // (a place built full gives it the lot of its last house)
  const free = Math.max(-1, ...used.map((u) => u.lot)) + 1, lot = free < lots ? free : Math.max(-1, ...used.filter((u) => u.kind === 'house').map((u) => u.lot));
  return lot >= 0 ? [{ lot, kind: 'building', look: 'school', name: sc.name }] : [];
}
/** The school whose court stands in this place: the oldest seated here. */
export const schoolAt = (o: Overworld, nodeId: number) => (o.cast?.schools ?? []).filter((x) => x.node === nodeId).sort((a, b) => a.since - b.since || a.id - b.id)[0];

/** The room behind a lot's door, if it has one a party can walk into (a row of ROOMS). */
export const roomOfLot = (u: LotUse): string | null => (u.kind === 'inn' ? 'inn' : u.kind === 'building' && (u.look === 'hall' || u.look === 'school') ? u.look : null);

/** The floor's own words for a room of this place. */
export function roomDef(o: Overworld, nodeId: number, room: string): FloorDef {
  const r = ROOMS[room] ?? ROOMS.inn, s = settlementAt(o, nodeId), sc = room === 'school' ? schoolAt(o, nodeId) : undefined;
  const name = sc ? sc.name : r.name.replace(/^(the|a) /, '');
  return { kind: 'house', theme: 'overworld', tileset: 'house', title: s && !sc ? `${name} of ${s.name}` : name, objective: 'Indoors. E beside someone: speak. The south door leads out', width: r.w, height: r.h };
}
/**
 * BUILD THE INSIDE OF A BUILDING (Phase 4, piece 2): one room of ROOMS, its door in the south wall, its fittings where
 * the table says. Nothing of the world is kept on it: who stands in it today is src/sim/presence.ts's to say.
 */
export function buildRoom(o: Overworld, nodeId: number, room: string, ids: { next: () => number }): Floor {
  const r = ROOMS[room] ?? ROOMS.inn;
  const { w, h, get, addProp, midX, floor } = floorKit(roomDef(o, nodeId, room), ids);
  floor.spawn = { x: center(midX), y: center(h - 3) };
  addProp('door', midX, h - 1, false);
  r.fit.forEach(([look, tx, ty], i) => {
    if (tx < 1 || ty < 1 || tx >= w - 1 || ty >= h - 1 || get(tx, ty) !== T_FLOOR) return;
    const p = addProp('fitting', tx, ty, FIT_SOLID[look]);
    p.look = look;
    if (r.use && r.use.fit === i) p.use = r.use.menu;
  });
  return floor;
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

/** How strong a wall stands round a settlement: none, a stone wall with gatehouses (one wall built), a heavy one with corner towers (two). */
export const wallsOf = (s: Settlement | undefined): number => Math.min(2, s ? s.buildings.filter((b) => b === 'wall').length : 0);

/** The tileset of a place: its ground's own (src/data/floors.ts, `ground_<id>`). */
export const groundSet = (o: Overworld, nodeId: number): string => {
  const g = o.nodes[nodeId]?.ground;
  return g && g in PLACES.grounds ? `ground_${g}` : 'ground_plain';
};

/** The floor definition of a place: its size by its tier, its name. Written from the world's state each time. */
export function placeDef(o: Overworld, nodeId: number): FloorDef {
  const s = settlementAt(o, nodeId), tower = nodeId === towerOf(o);
  const { w, h } = tower ? { w: PLACES.towerSize[0], h: PLACES.towerSize[1] } : placeSize(s ? s.tier : 0);
  return {
    kind: 'place', theme: 'overworld', tileset: groundSet(o, nodeId), walls: wallsOf(s), title: placeTitle(o, nodeId),
    objective: tower ? 'The TOWER. Its gate is at the north end; the WAYSTONE leads home' : s?.home ? 'Safe. Heal, shop, repair and store here; the WAYSTONE leads to the TOWER' : s && s.tier >= PLACES.townTier ? 'Safe. A shop, a blacksmith, an inn with a bed, and CARRIAGES for hire' : s ? (hasMarket(s) ? 'Safe. A quiet place with a MARKET: no shop and no inn' : 'Safe. A quiet place: a TRADE BOARD, no shop and no inn') : o.nodes[nodeId]?.camp ? 'The wilds. BANDITS hold a camp here: beat every one of them and it is broken' : 'The wilds. Beasts roam here; roads lead on from the gates in the edge',
    width: w, height: h,
  };
}

/** The dice of a place's own map: from the seed of the life, and which place it is. */
export const placeSeed = (seed: number, nodeId: number): number => ((seed ^ (0x51ed270b + nodeId * 0x27d4eb2f)) >>> 0) || 1;

/**
 * Build the map of the place `nodeId` of the world `o`. `rng` is the place's own dice (from the world's seed), for its trees.
 *
 * The place is built to be SET INTO THE LAND where it stands (the continuous world, archive N145; src/sim/land.ts):
 * its edge is real. A wall where the settlement has built one (and the Tower's own north side), open ground where it
 * has not; a way two tiles wide through it at each road, as wide as the road outside; and a river runs out through
 * it on both sides. (Until the continuous world's piece 4 it could also be built as a map of its own, walled all
 * round: deleted with the old maps.)
 */
export function buildPlace(o: Overworld, nodeId: number, rng: Rng, ids: { next: () => number }): Floor {
  const def = placeDef(o, nodeId), s = settlementAt(o, nodeId);
  const { w, h, set, get, addProp, addStall, floor } = floorKit(def, ids);
  const cx = Math.floor(w / 2), cy = Math.floor(h / 2), L = PLACES.lot;
  if (!(def.walls ?? 0)) {
    const court = nodeId === towerOf(o);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((x === 0 || y === 0 || x === w - 1 || y === h - 1) && !(court && y === 0)) set(x, y, T_FLOOR);
  }
  const path = (x: number, y: number) => { if (get(x, y) === T_FLOOR) set(x, y, T_PATH); };
  // the two roads, and the square where they cross: you arrive on it
  for (let y = 1; y < h - 1; y++) { path(cx - 1, y); path(cx, y); }
  for (let x = 1; x < w - 1; x++) { path(x, cy - 1); path(x, cy); }
  floor.spawn = { x: center(cx), y: center(cy) };

  const tower = nodeId === towerOf(o);
  if (s || !tower) {
    if (s) for (let y = cy - 3; y <= cy + 2; y++) for (let x = cx - 3; x <= cx + 2; x++) path(x, y);
    const lots = lotsOf(w, h);
    const plan = s ? [...placePlan(s, lots.length), ...markPlan(o, nodeId, s, lots.length)] : wildPlan(o, nodeId, lots.length);
    const court = schoolPlan(o, nodeId, plan, lots.length);
    for (const u of [...plan.filter((x) => !court.some((y) => y.lot === x.lot)), ...court]) {
      const lot = lots[u.lot];
      if (u.kind === 'stall') addStall(u.look as PropKind, lot.x + 2, lot.y + 3);
      else {
        // a building: six tiles by three, its picture standing on the middle of its front
        for (let y = lot.y + 1; y <= lot.y + 3; y++) for (let x = lot.x + 1; x <= lot.x + 6; x++) set(x, y, T_SOLID);
        const p = addProp(u.kind === 'building' ? 'building' : u.kind === 'home' ? 'home' : u.kind === 'inn' ? 'inn' : 'house', lot.x + 3, lot.y + 3, false);
        p.x += TILE / 2;
        if (u.kind === 'building') { p.look = u.look; if (u.name) p.name = u.name; }
        // ITS DOOR (Phase 4, piece 2): at the east end of its front, for a building the party can walk into. (E before
        // the middle of the front is still today's screen: the inn's bed, the Hall's ledger.)
        const room = roomOfLot(u);
        if (room && (room !== 'hall' || s?.hall)) { const d = addProp('entry', lot.x + 6, lot.y + 3, false); d.look = room; if (u.name) d.name = u.name; }
      }
      // the lane in front of it, as far as the north-south road
      const lane = lot.y + 4;
      for (let x = Math.min(lot.x + 1, cx - 1); x <= Math.max(lot.x + L.w - 2, cx); x++) path(x, lane);
    }
    // a board on the square, where the place trades: every settlement has one (the owner, archive N138; src/sim/market.ts)
    if (hasCounter(s)) addProp('board', cx + 1, cy + 1); // (the corner of the crossroads, off both roads)
    // WILD GROUND THAT CAN BE SETTLED (Phase 2, piece 6; src/sim/founding.ts): a surveyor's stake at the crossroads, where
    // the party can found a settlement of its own. None where the world's rule forbids it, or once the party has one
    if (!s && !siteBlock(o, nodeId)) addProp('stake', cx + 1, cy + 1);
    if (s?.home && PLACES.ownLot < lots.length) {
      // THE YARD OF YOUR HOUSE (Phase 2, piece 4): two beds of three plots behind it, a row clear of its roof and
      // either side of where its name is written. Each is a picture of what the world holds planted there
      // (Overworld.fields; src/sim/farming.ts): nothing of a crop is kept on this map. The earth is laid as a path,
      // so that no tree, pool or stone is ever set on it or against it.
      const lot = lots[PLACES.ownLot], beds = [0, 1, 2, 5, 6, 7];
      for (let i = 0; i < FARM.yard && i < beds.length; i++) {
        const tx = lot.x + beds[i], ty = lot.y - 1;
        if (get(tx, ty) !== T_FLOOR) continue;
        set(tx, ty, T_PATH);
        const plot = addProp('plot', tx, ty, false);
        plot.plot = i; plot.look = plotLook(o, nodeId, i);
      }
    }
    // WHAT THE PARTY OWNS HERE (Phase 2, piece 5; src/sim/buildings.ts), drawn from the deeds each time: behind and
    // before a farm of its own a field to plant, on the first open ground there (its plots are numbered after a
    // yard's); beside a workshop of its own a workbench.
    if (s) {
      const farm = ownedSlot(s, 'farm'), shop = ownedSlot(s, 'workshop');
      if (farm >= 0 && PLACES.firstSlot + farm < lots.length) {
        const lot = lots[PLACES.firstSlot + farm], at = fieldPlots();
        let k = 0;
        for (const ty of [lot.y - 1, lot.y + 5]) for (let tx = lot.x; tx < lot.x + L.w && k < at.length; tx++) {
          if (tx < 2 || ty < 2 || tx > w - 3 || ty > h - 3 || get(tx, ty) !== T_FLOOR) continue;
          set(tx, ty, T_PATH);
          const plot = addProp('plot', tx, ty, false);
          plot.plot = at[k++]; plot.look = plotLook(o, nodeId, plot.plot);
        }
      }
      if (shop >= 0 && PLACES.firstSlot + shop < lots.length) {
        const lot = lots[PLACES.firstSlot + shop];
        if (get(lot.x + 7, lot.y + 3) === T_FLOOR) addProp('workbench', lot.x + 7, lot.y + 3);
      }
    }
    if (s?.home) {
      // what your home has beside its services (owner, archive N114: everything the old town held)
      addProp('workbench', cx - 3, cy - 2);
      addProp('furnace', cx - 3, cy + 4);
      addProp('waystone', cx + 2, cy - 3); // (a temporary stone to the Tower: src/sim/travel.ts)
      const npc = (look: string, tx: number, ty: number) => { addProp('npc', tx, ty).look = look; };
      npc('elder', cx + 3, cy + 2); // (two tiles from where you stand to read the board: E there is never the elder's)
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

  // the roads out: a gate in the edge for each, and a way to it along the inside of the edge from the place's own road
  // (its signpost is set further down, once everything else stands)
  const gates = gatesOf(o, nodeId, w, h), walls = def.walls ?? 0;
  /** The tile just inside a gate; whether its side runs east to west; and which way along the edge leads away from the place's middle. */
  const inside = (g: RoadGate) => {
    const flat = g.side === 'n' || g.side === 's';
    const ix = g.side === 'w' ? 1 : g.side === 'e' ? w - 2 : g.tx, iy = g.side === 'n' ? 1 : g.side === 's' ? h - 2 : g.ty;
    return { flat, ix, iy, away: (flat ? ix >= cx : iy >= cy) ? 1 : -1 };
  };
  /** Open ground to stand a picture on (never a road, unless `road`). */
  const ground = (x: number, y: number, road = false) => {
    if (x < 1 || y < 1 || x > w - 2 || y > h - 2) return false;
    const t = get(x, y);
    return t === T_FLOOR || t === T_ALT || (road && t === T_PATH);
  };
  for (const g of gates) {
    const gate = addProp('roadGate', g.tx, g.ty, false);
    gate.to = g.to; gate.days = g.days;
    const { flat, ix, iy } = inside(g);
    if (flat) for (let x = Math.min(ix, cx - 1); x <= Math.max(ix, cx); x++) path(x, iy);
    else for (let y = Math.min(iy, cy - 1); y <= Math.max(iy, cy); y++) path(ix, y);
    // the way in: through the edge (a wall's too), two tiles wide, and as wide for the first tile inside it
    if (flat) { set(g.tx, g.ty, T_PATH); set(g.tx - 1, g.ty, T_PATH); path(ix - 1, iy); }
    else { set(g.tx, g.ty, T_PATH); set(g.tx, g.ty - 1, T_PATH); path(ix, iy - 1); }
  }
  // a wild place is walked into by a road: where you stand when nothing says otherwise is inside its first gate, never
  // in the middle, where a bandit camp may be (src/sim/wild.ts)
  if (!s && !tower && gates.length) {
    const { ix, iy } = inside(gates[0]);
    floor.spawn = { x: center(ix), y: center(iy) };
  }
  // a heavy wall has a tower at each corner (on the edge itself: to look at)
  if (walls > 1) for (const [tx, ty] of [[0, 2], [w - 1, 2], [0, h - 1], [w - 1, h - 1]]) addProp('rampart', tx, ty, false);

  // THE GROUND'S OWN FEATURES (owner, archive N128). Laid after everything built, and only on open ground, so that no
  // building, road or gate is ever touched. Two rules keep every way open: anything that stops a walker goes only where
  // the ground all round it is open (so no two such things ever touch, and nothing can be walled in); and a river is
  // laid on open ground alone, so that every road it meets stays a road: the screen draws a bridge there.
  const G = PLACES.grounds[o.nodes[nodeId]?.ground ?? ''] ?? PLACES.grounds.plain, thin = s ? PLACES.settledClutter : 1;
  const free = (x0: number, y0: number, x1: number, y1: number) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (get(x, y) !== T_FLOOR) return false;
    return true;
  };
  if (G.river) {
    const R = PLACES.river, town = !!s;
    // (set into the land, it runs out through the edge on both sides, a wall's too: the land carries it on)
    for (let x = 0; x < w; x++) {
      const mid = town ? cy + R.town : cy + R.wild + Math.round(Math.sin(x / 5 + nodeId) * R.sway);
      const from = town ? mid : mid - R.half, to = town ? mid + 1 : mid + R.half, rim = x === 0 || x === w - 1;
      for (let y = from; y <= to; y++) if (y > 1 && y < h - 2 && (get(x, y) === T_FLOOR || (rim && get(x, y) === T_WALL))) set(x, y, T_POOL);
      // its banks: pebbles (never in a street)
      for (const y of [from - 1, to + 1]) if (!town && y > 1 && y < h - 2 && get(x, y) === T_FLOOR) set(x, y, T_ALT);
    }
  }
  /** Lay `share` of the map's tiles in patches: `place` is given a patch's corner and size once the ground it needs is open. */
  const patches = (share: number, size: readonly [number, number], ring: number, place: (x: number, y: number, pw: number, ph: number) => void) => {
    const want = Math.round(w * h * share);
    for (let n = 0, tries = 0; n < want && tries < 60 + want * 4; tries++) {
      const pw = rng.int(size[0], size[1]), ph = rng.int(size[0], size[1]);
      const x = rng.int(2, w - 2 - pw), y = rng.int(2, h - 2 - ph);
      if (x < 2 || y < 2 || !free(x - ring, y - ring, x + pw - 1 + ring, y + ph - 1 + ring)) continue;
      place(x, y, pw, ph); n += pw * ph;
    }
  };
  const fill = (tile: number) => (x: number, y: number, pw: number, ph: number) => { for (let ty = y; ty < y + ph; ty++) for (let tx = x; tx < x + pw; tx++) set(tx, ty, tile); };
  patches(G.pools * thin * 6, [2, 3], 1, fill(T_POOL)); // (a pool is about six tiles)
  patches(G.spires * thin * 4, [2, 2], 1, fill(T_WALL));
  patches(G.alt, G.size, 0, fill(T_ALT));

  // scenery: tall things and low things, each only where there is open ground all round, so that they never close a way
  const open = (tx: number, ty: number) => free(tx - 1, ty - 1, tx + 1, ty + 1);
  const scatter = (share: number, place: (tx: number, ty: number) => void) => {
    const want = Math.round(w * h * share);
    for (let n = 0, tries = 0; n < want && tries < want * 30; tries++) {
      const tx = rng.int(2, w - 3), ty = rng.int(2, h - 3);
      if (!open(tx, ty)) continue;
      place(tx, ty); n++;
    }
  };
  scatter(PLACES.trees * (s ? 1 : tower ? 3 : (PLACES.wildTrees[o.nodes[nodeId]?.ground ?? ''] ?? 2)), (tx, ty) => { addProp('decor', tx, ty); });
  scatter(G.low * thin, (tx, ty) => set(tx, ty, T_LOW));

  // THE SIGNPOSTS: one for each road, a tile inside the edge and two along it from the gate, on the side away from the
  // place's middle: beside the way in, never in it, and never in the stone of a wall (the review of piece 5: it stood
  // in the edge itself, and a rampart swallowed it). Before a heavy wall it stands a tile further along, clear of the
  // second guard. Set after everything else, on open ground nothing took; it stops nobody. (Were there no such ground,
  // it would stand in the edge, as it did.)
  for (const g of gates) {
    const { flat, ix, iy, away } = inside(g), first = walls > 1 ? 3 : 2;
    const tries = [first, -first, first + 1, -first - 1].map((k): [number, number] => (flat ? [ix + k * away, iy] : [ix, iy + k * away]));
    const [px, py] = tries.find(([x, y]) => ground(x, y)) ?? tries.find(([x, y]) => ground(x, y, true))
      ?? (flat ? [Math.max(0, Math.min(w - 1, g.tx + 2 * away)), g.ty] : [g.tx, Math.max(0, Math.min(h - 1, g.ty + 2 * away))]);
    const post = addProp('signpost', px, py, false);
    post.to = g.to; post.days = g.days;
  }

  // THE PEOPLE IN THE STREETS (owner, archive N128): pictures that stroll along the roads, and guards. Nothing stops at
  // them and nothing is said: a settlement's own people come with Phase 4.
  if (s) {
    const roads: [number, number][] = [];
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) if (get(x, y) === T_PATH) roads.push([x, y]);
    const folk = (look: string, tx: number, ty: number, ox = 0, oy = 0) => { const p = addProp('folk', tx, ty, false); p.look = look; p.x += ox; p.y += oy; return p; };
    const market = s.tier >= PLACES.townTier || s.buildings.includes('market');
    for (let i = 0; i < (PLACES.folk[s.tier] ?? 0) && roads.length; i++) {
      const [tx, ty] = rng.pick(roads), along = rng.chance(0.5), dir = rng.chance(0.5) ? 1 : -1;
      let far = 0;
      const want = rng.int(PLACES.stroll[0], PLACES.stroll[1]);
      while (far < want && get(along ? tx + (far + 1) * dir : tx, along ? ty : ty + (far + 1) * dir) === T_PATH) far++;
      const p = folk(market && i % 5 === 4 ? PLACES.merchantLook : rng.pick(PLACES.folkLooks), tx, ty);
      if (far > 0) p.walk = { x: p.x + (along ? far * dir * TILE : 0), y: p.y + (along ? 0 : far * dir * TILE) };
    }
    // guards: one at each gate of a walled place, two at a heavy wall's; and on the square of a place with a barracks.
    // A gate's guards stand a step further in than the gatehouse, one to each side of the way in, on the first open
    // ground beside it (the first on the side the signpost is not): so they never stand in the gatehouse's picture or
    // on each other (the review of piece 5: both stood on the gate's own tile, 0.7 of a tile apart)
    if (walls > 0) for (const g of gates) {
      const { flat, ix, iy, away } = inside(g), inX = g.side === 'w' ? 1 : g.side === 'e' ? -1 : 0, inY = g.side === 'n' ? 1 : g.side === 's' ? -1 : 0;
      for (let k = 0; k < walls; k++) {
        const dir = k ? away : -away;
        let at: [number, number] | null = null;
        for (const deep of [1, 0]) for (let j = 1; j <= 3 && !at; j++) {
          const x = flat ? ix + dir * j : ix + inX * deep, y = flat ? iy + inY * deep : iy + dir * j;
          if (ground(x, y)) at = [x, y];
        }
        if (at) folk('guard', at[0], at[1]);
        else folk('guard', ix, iy, flat ? dir * TILE : 0, flat ? 0 : dir * TILE); // (no open ground beside the gate: a full tile to its side, on the way itself)
      }
    }
    if (s.buildings.includes('barracks')) for (let k = 0; k < PLACES.squareGuards; k++) {
      // (they pace the east-west road, one to each side of the square)
      const p = folk('guard', k ? cx + 8 : cx - 9, k ? cy : cy - 1);
      p.walk = { x: p.x + (k ? -1 : 1) * 5 * TILE, y: p.y };
    }
  }
  // (a tree says which ground's tree it is: the map it stands on is of many grounds)
  for (const p of floor.props) if (p.kind === 'decor' && !p.look) p.look = def.tileset;
  return floor;
}

/** The name of what stands in a building's lot, for the words over it. */
export const buildingName = (look: string | undefined): string => (look === 'hall' ? 'Town Hall' : look === 'hallRuin' ? 'Town Hall, in ruins' : look === 'ruin' ? 'Ruins' : look === 'school' ? 'School' : look === 'camp' ? 'A bandit camp' : look && look in BUILDINGS ? BUILDINGS[look as keyof typeof BUILDINGS].name : '');
