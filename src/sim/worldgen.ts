// HOW A WORLD COMES TO BE (Phase 1 of the overworld, piece 2). From a seed: a map of 48 places and the roads
// between them, two seed cities on opposite sides of a rich belt, and then the world's own rules
// (src/sim/settlements.ts) run forward season by season until two kingdoms are at war. What is handed over is a
// world with a past: kingdoms, vassals, borders, ruins, bandit camps, and a chronicle of how it came to be so.
//
// THE OWNER'S RULE B4 (archive N111), kept here: two cities across a contested resource belt; a pre-run of 150 to
// 250 years at most; capitals cannot die in the pre-run; a war sparked by about year 180 if peace holds. The numbers
// are WORLDGEN in src/data/overworld.ts. The work is counted (`pastOf`) and a test holds it to a hard cap.
//
// A WORLD IS ITS SEED AND ITS DATE, for as long as nobody has done anything in it (and in Phase 1 nobody can): every
// die is thrown from the seed and the number of the season. So `worldAt(seed, day)` makes any world again exactly,
// which is how an old world that a save remembers only by its seed and date comes back (src/sim/worlds.ts).

import { CLOCK, GRAPH, GROUNDS, LANDMARKS, NAMES, WORLDGEN, WORLDS, YEAR_DAYS, type GroundId, type MarkKind } from '../data/overworld';
import { dateOf, nextSeason, seasonCount } from './clock';
import { BANDITS, FREE, KINGDOM_A, KINGDOM_B, atWar, daysFrom, isKingdom, roadsFrom, roadsOf, settlementAt, towerOf, warsOn, type Edge, type MapNode, type Overworld, type Settlement } from './overworld';
import { Rng } from './rng';
import { addSettlement, freshName, isCapital, landWorth, note } from './settlements';
import { makeCast } from './people';
import { tickSeason } from './seasons';
import { stepRoads } from './parties';

const GROUND_IDS = Object.keys(GROUNDS) as GroundId[];

// ------------------------------------------------------------------ the map
/** The places and the roads of a world, from its seed. The first capital's place is `a`, the second's `b`. */
export function makeGraph(seed: number): { nodes: MapNode[]; edges: Edge[]; a: number; b: number } {
  const rng = new Rng(((seed ^ 0x0a57c0de) >>> 0) || 1), G = GRAPH;
  const at = (col: number, row: number): number => row * G.cols + col;
  // where the two seed cities stand: a column in from the west edge and from the east (GRAPH.capitalInset), in one of the middle rows
  const a = at(G.capitalInset, rng.int(1, G.rows - 2)), b = at(G.cols - 1 - G.capitalInset, rng.int(1, G.rows - 2));
  // the belt: one place in every row, in one of the two middle columns
  const belt = new Set<number>();
  for (let row = 0; row < G.rows; row++) belt.add(at(Math.floor(G.cols / 2) - 1 + rng.int(0, 1), row));
  const nodes: MapNode[] = [], usedNames = new Set<string>();
  for (let row = 0; row < G.rows; row++) for (let col = 0; col < G.cols; col++) {
    const id = at(col, row), capital = id === a || id === b;
    const ground = capital ? rng.pick(G.capitalGround) : rng.weighted(GROUND_IDS, (g) => GROUNDS[g].weight);
    const def = GROUNDS[ground], times = belt.has(id) ? G.beltRich : 1;
    const rich = { food: 0, ore: 0, wood: 0, lux: 0 };
    for (const g of Object.keys(rich) as (keyof typeof rich)[]) rich[g] = Math.round(def.rich[g] * rng.range(G.richSpread[0], G.richSpread[1]) * times * 100) / 100;
    let name = '';
    for (let i = 0; i < 50 && (!name || usedNames.has(name)); i++) name = `${rng.pick(NAMES.wild)} ${rng.pick(def.nouns)}`;
    usedNames.add(name);
    nodes.push({
      id, name, ground, rich, belt: belt.has(id), camp: null, ruins: [],
      x: Math.round((col + 0.5) * G.cell + rng.range(-G.jitter, G.jitter)), y: Math.round((row + 0.5) * G.cell + rng.range(-G.jitter, G.jitter)),
    });
  }
  // the roads: first enough of them, chosen at random, to join every place to every other; then some of the rest
  const straight: [number, number][] = [], across: [number, number][] = [];
  for (let row = 0; row < G.rows; row++) for (let col = 0; col < G.cols; col++) {
    if (col + 1 < G.cols) straight.push([at(col, row), at(col + 1, row)]);
    if (row + 1 < G.rows) straight.push([at(col, row), at(col, row + 1)]);
    if (col + 1 < G.cols && row + 1 < G.rows) across.push(rng.chance(0.5) ? [at(col, row), at(col + 1, row + 1)] : [at(col + 1, row), at(col, row + 1)]);
  }
  for (let i = straight.length - 1; i > 0; i--) { const k = rng.int(0, i); [straight[i], straight[k]] = [straight[k], straight[i]]; }
  const group = nodes.map((n) => n.id);
  const find = (i: number): number => { while (group[i] !== i) i = group[i] = group[group[i]]; return i; };
  const edges: Edge[] = [];
  const road = (p: number, q: number): void => {
    const dist = Math.hypot(nodes[p].x - nodes[q].x, nodes[p].y - nodes[q].y), slow = (GROUNDS[nodes[p].ground].slow + GROUNDS[nodes[q].ground].slow) / 2;
    edges.push({ a: Math.min(p, q), b: Math.max(p, q), days: Math.max(1, Math.round((dist / G.dayUnits) * slow * 2) / 2) });
  };
  for (const [p, q] of straight) {
    if (find(p) !== find(q)) { group[find(p)] = find(q); road(p, q); }
    else if (rng.chance(G.extraRoad)) road(p, q);
  }
  for (const [p, q] of across) if (rng.chance(G.diagonalRoad)) road(p, q);
  // the bridges (owner, archive N119): every belt place has a road toward each kingdom, so both always have a way into the belt
  const joined = (p: number, q: number): boolean => edges.some((e) => e.a === Math.min(p, q) && e.b === Math.max(p, q));
  for (const id of belt) { const col = id % G.cols; for (const to of [id - 1, id + 1]) if (to >= 0 && Math.floor(to / G.cols) === Math.floor(id / G.cols) && col + (to - id) >= 0 && col + (to - id) < G.cols && !joined(id, to)) road(id, to); }
  // NO CHOKEPOINTS (owner, archive N124: a whole quarter of the map with "zero roads connecting it to the western
  // kingdom, leaving a single chokepoint"). A random tree of roads joins every place to every other, but by one way
  // only. So: while one road, or one place, is all that holds a group of places to the rest of the map, another road
  // is laid between the group and the rest. What is left hanging by a single road is a lone dead end, never a
  // capital, a belt place or the Tower's own ground.
  const mid = Math.floor(G.rows / 2), left = Math.floor(G.cols / 2) - 1, tower = belt.has(at(left, mid)) ? at(left + 1, mid) : at(left, mid);
  const key = new Set<number>([a, b, tower, ...belt]);
  const lay = (cut: Set<number>): boolean => {
    // (a road between a place of the cut-off group and a place of the rest that lie beside each other on the grid: the shortest there is)
    const open: [number, number, number][] = [];
    for (const [p, q] of [...straight, ...across]) if (cut.has(p) !== cut.has(q) && !joined(p, q)) open.push([p, q, Math.hypot(nodes[p].x - nodes[q].x, nodes[p].y - nodes[q].y)]);
    if (!open.length) return false;
    open.sort((x, y) => x[2] - y[2] || x[0] - y[0] || x[1] - y[1]);
    road(open[0][0], open[0][1]);
    return true;
  };
  for (let pass = 0; pass < 200; pass++) {
    const cut = weakCut(nodes.length, edges, G.bridgeSide, key);
    if (!cut || !lay(cut)) break;
  }
  edges.sort((x, y) => x.a - y.a || x.b - y.b);
  // THE TOWER (owner, archive N120: "its own landmark node in the MIDDLE of the map (the contested heart between the
  // two kingdoms) from Year 1 of worldgen"): in the middle row, in the middle column the belt did not take, so the
  // heart of the belt lies one road from it (the bridges above made that road)
  nodes[tower].mark = { kind: 'tower', name: LANDMARKS.tower.names[0] };
  // THE LANDMARKS (owner, archive N119): tags on places as they are, three to five and a sect or two
  const taken = new Set<number>([a, b, tower]);
  const mark = (kind: MarkKind, pool: MapNode[], name?: string): MapNode | null => {
    const free = pool.filter((n) => !taken.has(n.id) && !n.mark);
    if (!free.length) return null;
    const liked = free.filter((n) => LANDMARKS[kind].grounds.includes(n.ground));
    const n = rng.pick(liked.length ? liked : free);
    n.mark = { kind, name: name ?? rng.pick(LANDMARKS[kind].names) };
    taken.add(n.id);
    return n;
  };
  const inBelt = nodes.filter((n) => n.belt), outside = nodes.filter((n) => !n.belt);
  // (a place where nobody may settle is never one a capital's only roads lead through... it is only never beside a capital)
  const beside = new Set<number>(edges.flatMap((e) => (e.a === a || e.a === b ? [e.b] : e.b === a || e.b === b ? [e.a] : [])));
  const away = outside.filter((n) => !beside.has(n.id));
  const vein = mark('vein', inBelt);
  if (vein) vein.rich.ore = Math.round(Math.max(vein.rich.ore, 0.6) * G.marks.veinOre * 100) / 100;
  mark('deep', away);
  mark('temple', away);
  if (rng.chance(G.marks.peak)) mark('peak', outside);
  const sects = rng.int(G.marks.sects[0], G.marks.sects[1]), firsts = [...NAMES.sectFirst];
  for (let i = 0; i < sects; i++) mark('sect', away, `${firsts.splice(rng.int(0, firsts.length - 1), 1)[0]} ${rng.pick(NAMES.sectLast)}`);
  return { nodes, edges, a, b };
}

/**
 * A group of places that hangs from the rest of the map by one road, or by one place: the first there is, or null.
 * A lone place at the end of one road is let be, unless it is one of the `key` places (a capital, the belt, the
 * Tower). Used while the roads are laid, and by the tests that hold a map to it.
 */
export function weakCut(count: number, edges: readonly Edge[], side: number, key: ReadonlySet<number>): Set<number> | null {
  const groups = (skipEdge: number, skipNode: number): number[][] => {
    const seen = new Array<boolean>(count).fill(false), out: number[][] = [];
    for (let start = 0; start < count; start++) {
      if (seen[start] || start === skipNode) continue;
      const group = [start];
      seen[start] = true;
      for (let i = 0; i < group.length; i++) for (let e = 0; e < edges.length; e++) {
        if (e === skipEdge) continue;
        const to = edges[e].a === group[i] ? edges[e].b : edges[e].b === group[i] ? edges[e].a : -1;
        if (to < 0 || to === skipNode || seen[to]) continue;
        seen[to] = true; group.push(to);
      }
      out.push(group);
    }
    return out.sort((x, y) => y.length - x.length || x[0] - y[0]);
  };
  const bad = (g: number[]): boolean => g.length >= side || g.some((id) => key.has(id));
  // one road...
  for (let e = 0; e < edges.length; e++) { const parts = groups(e, -1); if (parts.length > 1 && bad(parts[parts.length - 1]) && bad(parts[0])) return new Set(parts.slice(1).flat()); }
  // ...or one place
  for (let v = 0; v < count; v++) { const parts = groups(-1, v); for (const g of parts.slice(1)) if (bad(g)) return new Set(g); }
  return null;
}

// ------------------------------------------------------------------ the world, and its pre-run
/** How much work a world's pre-run was: counted, so a test can hold it to a cap (the plan's hole 4). */
export interface Past { years: number; seasons: number }
export const pastOf = (o: Overworld): Past => ({ years: dateOf(o.born).year - 1, seasons: seasonCount(o.born) });

/** Move a world on to this day, season by season, by its own rules. Returns the seasons that turned. */
export function advanceWorld(o: Overworld, toDay: number, prerun = false): number {
  let turned = 0;
  for (;;) {
    const edge = nextSeason(o.day);
    if (!(edge <= toDay)) break;
    o.day = edge;
    tickSeason(o, prerun);
    turned++;
  }
  if (toDay > o.day) o.day = toDay;
  stepRoads(o, o.day, true); // (what the newest season put on the roads has gone as far as this day)
  return turned;
}

/** A battle: an army came, whatever became of it. */
const FOUGHT = new Set<string>(['raided', 'struck', 'sacked', 'took', 'held']);
function build(seed: number): Overworld {
  const g = makeGraph(seed), rng = new Rng(((seed ^ 0x5eedc17e) >>> 0) || 1);
  // (one kingdom's colour is cool and the other's warm: never two alike)
  const C = NAMES.kingdomColors, first = rng.int(0, 5), second = rng.int(0, 4);
  const colorA = first < 3 ? C.cool[first] : C.warm[first - 3], colorB = (first < 3 ? C.warm : C.cool)[second % 3];
  const o: Overworld = {
    seed, day: 0, made: WORLDGEN.version, born: 0, nodes: g.nodes, edges: g.edges, settlements: [],
    factions: [
      { id: KINGDOM_A, kind: 'kingdom', name: '', color: colorA, capital: null },
      { id: KINGDOM_B, kind: 'kingdom', name: '', color: colorB, capital: null },
      { id: FREE, kind: 'free', name: 'the free settlements', color: 0xc8c8c8, capital: null },
      { id: BANDITS, kind: 'bandits', name: 'bandits', color: 0x6a5a5a, capital: null },
    ],
    feuds: [], wars: 0, home: -1, chronicle: [], gone: [], nextId: 1,
  };
  // the two seed cities, each a kingdom's first place. A kingdom is named for its capital ("Jade Court": the Jade Kingdom)
  // (only a capital has a grand name: owner, archive N119)
  const S = WORLDGEN.seed, firsts = [...NAMES.realm], grand = [...NAMES.grand];
  [g.a, g.b].forEach((node, k) => {
    const first = firsts.splice(rng.int(0, firsts.length - 1), 1)[0];
    const s = addSettlement(o, node, `${first} ${grand.splice(rng.int(0, grand.length - 1), 1)[0]}`, k, null, S.tier, S.people, { food: S.food, wood: S.wood, ore: S.ore });
    o.factions[k].capital = s.id;
    o.factions[k].name = `the ${first} Kingdom`;
    note(o, 'founded', { kind: 'settlement', id: s.id }, null, node);
  });
  // the pre-run: the world's own rules, until a war is on and old enough (never past WORLDGEN.maxYears)
  const W = WORLDGEN;
  for (;;) {
    advanceWorld(o, nextSeason(o.day), true);
    const d = dateOf(o.day);
    if (d.season !== 0) continue; // (a world is handed over on the first day of a year)
    if (d.year > W.maxYears) break;
    // (and the war has had a battle: no world is handed over in a phony war, the owner, archive N119. Added with
    // Phase 2, when a world was first found whose kingdoms had free settlements between them and had not yet met)
    if (d.year > W.minYears && atWar(o) && o.day - warsOn(o)[0].warSince! >= W.warAge * YEAR_DAYS && o.nodes.filter((n) => n.camp).length >= W.camps && o.chronicle.some((f) => f.day >= warsOn(o)[0].warSince! && FOUGHT.has(f.what))) break;
  }
  o.born = o.day;
  chooseHome(o, rng);
  makeCast(o); // (ITS PEOPLE, made on the day its history ends, from the world as it stands: src/sim/people.ts)
  return o;
}

/**
 * The home village. The owner, archive N117: "lets pick one that starts out in the boonies (makes it easier to
 * introduce systems)". So: the settlement most out of the way (`homeScore`): out of the armies' reach, at the map's
 * edge, where few roads meet, small, and left in peace of late. It replaces N114's "border village in the contested
 * belt": the belt is where the armies go, and a home there changed hands every few years. The Tower does not stand
 * beside it any more: it is a place of its own in the middle of the map (owner, archive N120).
 */
export function homeScore(o: Overworld, s: Settlement): number {
  const H = WORLDGEN.home, row = Math.floor(s.node / GRAPH.cols), roads = roadsFrom(o, s.node);
  // (how far the nearest place of another kingdom lies: for a free place, of any kingdom)
  const enemy = Math.min(H.far, ...o.settlements.filter((x) => x.faction !== s.faction && isKingdom(o, x.faction)).map((x) => roads[x.node]));
  const capital = o.settlements.find((x) => x.id === o.factions[s.faction]?.capital);
  const loud = !s.hall || !!s.blows?.length || !!s.lost || o.chronicle.some((f) => f.day > o.day - H.quietYears * YEAR_DAYS && f.whom?.kind === 'settlement' && f.whom.id === s.id && (f.what === 'struck' || f.what === 'sacked' || f.what === 'took'));
  return enemy * H.perEnemyRoad + (row === 0 || row === GRAPH.rows - 1 ? H.edge : 0) + (s.tier <= 2 ? H.small : 0) + (capital ? daysFrom(o, capital.node)[s.node] * H.perDay : 0) - H.perRoad * roadsOf(o, s.node).length - (loud ? H.loud : 0);
}
/** The settlements that could be home: not a capital, a town at most, and not at the Tower's foot if any other place could be. */
export function homeChoices(o: Overworld): Settlement[] {
  const all = o.settlements.filter((s) => !isCapital(o, s) && s.tier <= 3), tower = towerOf(o);
  if (tower < 0) return all;
  const roads = roadsFrom(o, tower), far = all.filter((s) => roads[s.node] >= WORLDGEN.home.fromTower);
  return far.length ? far : all;
}
function chooseHome(o: Overworld, rng: Rng): void {
  // (in a world's pre-run no capital can die, so its two seed kingdoms stand on its first day)
  const capA = o.settlements.find((s) => s.id === o.factions[KINGDOM_A].capital)!, capB = o.settlements.find((s) => s.id === o.factions[KINGDOM_B].capital)!;
  const dA = daysFrom(o, capA.node), dB = daysFrom(o, capB.node);
  let home: Settlement | undefined = homeChoices(o).sort((x, y) => homeScore(o, y) - homeScore(o, x) || x.id - y.id)[0];
  if (!home) {
    const edge = (n: MapNode): number => (Math.floor(n.id / GRAPH.cols) % (GRAPH.rows - 1) === 0 ? 1 : 0);
    const free = o.nodes.filter((n) => n.belt && !settlementAt(o, n.id)).sort((x, y) => edge(y) - edge(x) || landWorth(y) - landWorth(x) || x.id - y.id);
    const node = free[0] ?? o.nodes.filter((n) => !settlementAt(o, n.id) && !(n.mark && !LANDMARKS[n.mark.kind].settled)).sort((x, y) => Math.abs(dA[x.id] - dB[x.id]) - Math.abs(dA[y.id] - dB[y.id]) || x.id - y.id)[0];
    node.camp = null;
    home = addSettlement(o, node.id, freshName(o, rng), FREE, null, 2, 120, { food: 300, wood: 60, ore: 20 });
    note(o, 'founded', { kind: 'settlement', id: home.id }, null, node.id);
  }
  home.home = true;
  o.home = home.node;
  note(o, 'home', { kind: 'settlement', id: home.id }, null, home.node);
}

// ------------------------------------------------------------------ worlds by seed
// A world's pre-run is the same every time, so the last few made are remembered while the game runs (never saved).
const made = new Map<number, string>();
/** The world of this seed on the first day anyone can live in it. */
export function makeWorld(seed: number): Overworld {
  let json = made.get(seed);
  if (!json) {
    json = JSON.stringify(build(seed));
    if (made.size >= 24) made.delete(made.keys().next().value as number);
    made.set(seed, json);
  }
  return JSON.parse(json) as Overworld;
}
/** The world of this seed as it stands on this day, if nobody has done anything in it (never earlier than its first day). */
export function worldAt(seed: number, day: number): Overworld {
  const o = makeWorld(seed);
  // (never past WORLDS.farthest: a nonsense date must not cost an hour of history)
  if (Number.isFinite(day) && day > o.day) advanceWorld(o, Math.min(day, WORLDS.farthest * YEAR_DAYS));
  return o;
}
