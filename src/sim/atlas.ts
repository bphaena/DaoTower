// THE ATLAS (Phase 1 of the overworld, piece 3): what the party knows of the world's map, and the map as plain data
// for a screen to draw. It reads the world's lasting state (src/sim/overworld.ts) and the inspector's words
// (src/sim/inspect.ts) and writes nothing but which menu a player has open. No screen code: the world map
// (src/game/menus/worldMapMenu.ts) draws what `atlasOf` returns and holds no rules of its own, and the World Sim
// Inspector (src/game/menus/inspectorMenu.ts) draws the same map whole.
//
// WHAT IS KNOWN, in this piece: the home village and the places at the end of its roads; and the Tower, with the
// way to it (Fable's pick: everybody knows where the Tower stands). Nothing can be learned yet, because nothing can
// be walked yet: from piece 4 a place is added when a signpost names it or the party stands in it, and what is known
// is then kept with the world. The test switch SHOW WHOLE MAP (`cheats.map`) shows everything.
//
// LIVE CUES, BY WHAT THE PARTY KNOWS (owner, 2026-12-23, archive N122: "I guess A for now but shouldn't it be based
// on what you know?"). Three small marks: crossed swords on a border at war, smoke over a place struck lately, a
// glint on a place that grew lately. Each is shown only on the map the party knows, and only once word of it could
// have reached the party: word travels the roads at a traveller's pace (ATLAS.news), from the place it happened to
// the place the party is in; word of a war or a truce sets out from the nearer capital. So a raid next door is on the
// map the next day, and one a week's road away a week later. The test switch and the inspector show the truth at once.
// Worked out each time from the chronicle: nothing is saved. NOT covered, and still the truth of this very day: who
// holds a place, its size, its Town Hall, its bandits (to ask the owner).
//
// IN THIS PIECE THE MAP ONLY SHOWS. Travel comes with piece 4 (docs/OVERWORLD_PHASE1.md).

import { TILE } from '../data/balance';
import { CONTINENT } from '../data/continent';
import { ECON } from '../data/economy';
import { ATLAS, BUILDINGS, GOOD_NAMES, GROUNDS, TIERS, type Good } from '../data/overworld';
import { waiting } from './buildings';
import { hostAlert } from './battle';
import { claimAlert, dueOf, stewardOf } from './founding';
import { dateWords, seasonWords } from './clock';
import { multsOf } from './economy';
import { spineLines } from './alarm';
import { epithetOf, factWords, markWords, ruinsWords, settlementCard, towerWords, worldLines } from './inspect';
import { gems, noteWords } from './pricewords';
import { roadLines, roadNoteWords } from './roadwords';
import { FREE, daysFrom, isBig, kingdomsOf, roadsOf, settlementAt, settlementOf, towerOf, wayBetween, type Feud } from './overworld';
import { isCapital } from './settlements';
import { wantedLine } from './wanted';
import { liesAt } from './left';
import { hasMarket } from './market';
import { partySpot } from './window';
import type { FactKind, Overworld } from './overworld';
import type { Player, World } from './types';

/** A place as the map shows it. */
export interface AtlasPlace {
  id: number;
  x: number; y: number; // where it lies, in the world's map units
  kind: 'settlement' | 'wild' | 'tower';
  name: string; // the settlement's name, or the ground's
  tier: number; // 0 for a place nobody lives in
  faction: number; // -1 for a place nobody lives in
  color: number; // its realm's colour
  capital: boolean;
  home: boolean; // the home village
  here: boolean; // the party is in it
  hall: boolean; // its Town Hall stands
  liege: number | null; // the place of the settlement it answers to, if that is on the map
  belt: boolean; // one of the rich places between the kingdoms
  epithet: string; // the name it has earned ("the Thrice-Stormed Crossing"), or ''
  mark: string; // a landmark's name ("Jade Spirit Vein"), or ''
  camp: string; // bandits: a stronghold's name, 'bandits' for a camp without one, or ''
  ruins: boolean; // the ruins of an abandoned place lie here
  mine: boolean; // the settlement the party founded (src/sim/founding.ts)
  claim: number; // the days left to answer a kingdom's claim on it, or -1
  host: number; // the days until a host reaches its gate (your home, or a settlement you founded: src/sim/battle.ts), or -1
  smoke: boolean; // word has come that it was raided, struck, sacked, taken, robbed or overrun lately
  glint: boolean; // word has come that it grew lately
}
/** A road as the map shows it. `open`: it leads off the map the party knows (only its first stretch is drawn). */
export interface AtlasRoad { a: number; b: number; days: number; border: boolean; open: boolean } // border: its two ends are enemies in a war the party has word of
export interface Atlas {
  whole: boolean; // the test switch is on: everything is shown
  bounds: { x0: number; y0: number; x1: number; y1: number }; // of every place of the world, known or not (so the picture does not jump as more is learned)
  places: AtlasPlace[]; // the known ones
  roads: AtlasRoad[];
  spots: { id: number; x: number; y: number }[]; // where the roads that lead off the known map point (no more is known of them)
  here: number; // the place the party is in
  at?: { x: number; y: number }; // on the land between the places: where the party truly stands, in the map's own units (the map marks that spot, not the nearest place)
  headline: string[]; // the date, where you are, and war or peace
}

/** The place the party is in: the place it stands in; inside the tower, the Tower; in your house (and anywhere else), your home. */
export function partyNode(w: World): number {
  const t = towerOf(w.overworld);
  if (w.loc.kind === 'overworld' && w.overworld.nodes[w.loc.nodeId]) return w.loc.nodeId;
  if (w.loc.kind === 'land' && w.overworld.nodes[w.loc.near]) return w.loc.near; // (on the land between the places: the place whose country it is)
  return w.loc.kind === 'tower' && t >= 0 ? t : w.overworld.home;
}

/** The places the party knows (see the top of this file). `whole`: every place (the test switch, and the inspector). */
export function knownPlaces(w: World, whole = !!w.cheats.map): Set<number> {
  const o = w.overworld, known = new Set<number>();
  if (whole) { for (const n of o.nodes) known.add(n.id); return known; }
  if (o.home < 0) return known;
  known.add(o.home);
  for (const r of roadsOf(o, o.home)) known.add(r.to);
  const t = towerOf(o);
  if (t >= 0) { known.add(t); for (const id of wayBetween(o, o.home, t)) known.add(id); }
  // ...and what this life has learned: the places it has stood in, and those a signpost named (src/sim/travel.ts)
  for (const id of w.run.seen ?? []) if (o.nodes[id]) known.add(id);
  // ...and the settlement its house founded here, in whichever life (src/sim/founding.ts): it is on every map of its own
  const own = stewardOf(o);
  if (own) known.add(own.node);
  return known;
}

/** Days until word of something that happened at a place reaches the party (0: it is where the party is). `node` null: a thing between kingdoms (these, or all that stand), told from the nearest of their capitals. */
function wordDays(o: Overworld, dist: number[], node: number | null, of: number[] = kingdomsOf(o)): number {
  if (node !== null) return (Number.isFinite(dist[node]) ? dist[node] : 0) * ATLAS.news;
  const caps = of.map((k) => o.factions[k].capital).map((id) => settlementOf(o, id)?.node).filter((n): n is number => n !== undefined);
  const near = Math.min(...caps.map((n) => dist[n]).filter(Number.isFinite));
  return (Number.isFinite(near) ? near : 0) * ATLAS.news;
}
/**
 * The wars the party has heard of. Each pair of kingdoms: the truth, unless their war or their truce is so new that
 * word of it is still on the road (from the nearer of their two capitals): then the party still believes what was
 * true before. `whole`: the truth.
 */
export function warsKnown(w: World, whole = !!w.cheats.map): Feud[] {
  const o = w.overworld;
  if (whole || o.home < 0) return o.feuds.filter((f) => f.warSince !== null);
  const dist = daysFrom(o, partyNode(w));
  return o.feuds.filter((f) => {
    const truth = f.warSince !== null, turned = truth ? f.warSince! : (f.truce ?? -Infinity);
    return o.day - turned >= wordDays(o, dist, null, [f.a, f.b]) ? truth : !truth;
  });
}
/** Is there a war anywhere, as far as the party has heard? */
export const warKnown = (w: World, whole = !!w.cheats.map): boolean => warsKnown(w, whole).length > 0;
const SMOKE: FactKind[] = ['raided', 'struck', 'sacked', 'took', 'robbed', 'overrun'];
/** The places smoke stands over and the places that glint, by what the party has heard (see the top of this file). */
export function cuesOf(w: World, whole = !!w.cheats.map): { smoke: Set<number>; glint: Set<number> } {
  const o = w.overworld, smoke = new Set<number>(), glint = new Set<number>();
  if (o.home < 0) return { smoke, glint };
  const dist = daysFrom(o, partyNode(w));
  for (const f of o.chronicle) {
    if (o.day - f.day > ATLAS.lately || !(f.what === 'grew' || SMOKE.includes(f.what))) continue;
    // where it happened: the place struck (a robbery is told at the bandits' camp: the smoke is over the place robbed)
    const node = f.what === 'robbed' && f.whom?.kind === 'settlement' ? (settlementOf(o, f.whom.id)?.node ?? f.where) : f.where;
    if (node === null || (!whole && o.day - f.day < wordDays(o, dist, node))) continue;
    (f.what === 'grew' ? glint : smoke).add(node);
  }
  return { smoke, glint };
}

/** Is there a map to open here? Not in the test room and not in the Heavenly Realm: neither is anywhere in a world. */
export const mapOpens = (w: World): boolean => !w.test && w.loc.kind !== 'test' && w.loc.kind !== 'heaven' && w.status === 'playing' && w.overworld.home >= 0;
/** The map key: opens the world map, or closes it. (An open menu stops the clock: src/sim/clock.ts.) */
export function toggleMap(w: World, p: Player): void {
  if (p.menu?.kind === 'worldMap') { p.menu = null; return; }
  if (p.menu || p.dead || !mapOpens(w)) return;
  p.menu = { kind: 'worldMap', propId: -1 };
  w.events.push({ type: 'sound', name: 'menu' });
}

/** The world's map, as much of it as the party knows. `whole`: all of it. */
export function atlasOf(w: World, whole = !!w.cheats.map): Atlas {
  const o = w.overworld, known = knownPlaces(w, whole), here = partyNode(w), tower = towerOf(o);
  const cues = cuesOf(w, whole), wars = warsKnown(w, whole);
  const foes = (a: number, b: number): boolean => wars.some((f) => (f.a === a && f.b === b) || (f.a === b && f.b === a)); // (as `enemies`, by the wars the party has word of)
  const xs = o.nodes.map((n) => n.x), ys = o.nodes.map((n) => n.y);
  const places: AtlasPlace[] = [];
  for (const n of o.nodes) {
    if (!known.has(n.id)) continue;
    const s = settlementAt(o, n.id), liege = s ? settlementOf(o, s.liege) : undefined;
    const coming = (s && (s.home || s.steward)) || n.camp?.own ? hostAlert(o) : null;
    places.push({
      id: n.id, x: n.x, y: n.y, kind: n.id === tower ? 'tower' : s ? 'settlement' : 'wild',
      name: s?.name ?? n.name, tier: s?.tier ?? 0, faction: s?.faction ?? -1, color: s ? o.factions[s.faction].color : 0x8a8272,
      capital: !!s && isCapital(o, s), home: !!s?.home, here: n.id === here, hall: s ? s.hall : true,
      liege: liege && known.has(liege.node) ? liege.node : null, belt: n.belt,
      epithet: s ? epithetOf(o, s) : '', mark: n.mark && n.mark.kind !== 'tower' ? n.mark.name : '',
      camp: n.camp ? (n.camp.own ? (n.camp.name ? `${n.camp.name}, yours` : 'your camp') : n.camp.name ?? 'bandits') : '', ruins: n.ruins.some((r) => r.why === 'abandoned'),
      mine: !!s?.steward, claim: s?.steward && s.claim ? (claimAlert(o)?.days ?? -1) : -1,
      host: coming && coming.node === n.id ? coming.days : -1,
      smoke: cues.smoke.has(n.id), glint: cues.glint.has(n.id),
    });
  }
  const roads: AtlasRoad[] = [], spots = new Map<number, { id: number; x: number; y: number }>();
  for (const e of o.edges) {
    const ka = known.has(e.a), kb = known.has(e.b);
    if (!ka && !kb) continue;
    const sa = settlementAt(o, e.a), sb = settlementAt(o, e.b);
    roads.push({ a: e.a, b: e.b, days: e.days, border: !!sa && !!sb && foes(sa.faction, sb.faction), open: !(ka && kb) });
    const off = ka ? (kb ? -1 : e.b) : e.a;
    if (off >= 0) spots.set(off, { id: off, x: o.nodes[off].x, y: o.nodes[off].y });
  }
  const at = settlementAt(o, here), where = here === tower ? 'the Tower' : at?.name ?? `the ${o.nodes[here].name}`;
  const headline = [dateWords(o.day), w.loc.kind === 'land' ? `You are on the open land, near ${where}.` : `You are in ${where}.`];
  // (war or peace as the party has heard it: word of a new war or a new truce may still be on the road)
  const both = (f: Feud): string => `${cap(o.factions[f.a].name)} and ${o.factions[f.b].name}`;
  // (the oldest war is told in full, and the rest counted: a headline is one line)
  const told = [...wars].sort((x, y) => (x.warSince ?? o.day) - (y.warSince ?? o.day) || x.a - y.a || x.b - y.b)[0];
  const more = wars.length > 1 ? ` ${wars.length - 1 === 1 ? 'One more war is' : `${wars.length - 1} more wars are`} being fought.` : '';
  if (told) headline.push(`${told.warSince === null ? `${both(told)} are at war, by the last word to reach you.` : `${both(told)} are at war since ${seasonWords(told.warSince)}${told.warName ? `: ${told.warName}` : ''}.`}${more}`);
  else if (o.feuds.length) headline.push(o.feuds.some((f) => f.warSince !== null) ? 'The kingdoms are at peace, by the last word to reach you.' : o.feuds.length === 1 ? `${both(o.feuds[0])} are at peace.` : 'The kingdoms are at peace.');
  return { whole, bounds: { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }, places, roads, spots: [...spots.values()], here, ...(w.loc.kind === 'land' ? { at: { x: partySpot(w).x / TILE / CONTINENT.scale, y: partySpot(w).y / TILE / CONTINENT.scale } } : {}), headline };
}
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * What a traveller would be told of a place, in lines: the first is its name. (The inspector's card of a settlement,
 * with its stores and its loyalty, is `settlementCard` in src/sim/inspect.ts: this one is for the player's own map.)
 */
export function placeLines(w: World, id: number, whole = !!w.cheats.map): string[] {
  const o = w.overworld, n = o.nodes[id], known = knownPlaces(w, whole), s = settlementAt(o, id), tower = towerOf(o);
  if (!n || !known.has(id)) return ['An unknown place', 'A road leads there. Nothing more is known of it.'];
  const ground = `${GROUNDS[n.ground].name}${n.belt ? ', in the rich belt between the kingdoms' : ''}`;
  const lines: string[] = [];
  if (id === tower) lines.push('The Tower', `${cap(markWords(n).replace(/^the Tower: /, ''))}.`, `It stands on the ${n.name} (${ground}).`);
  else if (s) {
    const f = o.factions[s.faction], liege = settlementOf(o, s.liege), earned = epithetOf(o, s);
    lines.push(s.name);
    if (earned) lines.push(`Called "${earned}".`);
    lines.push(`${cap(aTier(s.tier))} ${s.faction === FREE ? 'that answers to no kingdom' : `of ${f.name}`}${isCapital(o, s) ? ', and its capital' : ''}${s.home ? '. Your home' : ''}.`);
    lines.push(`On the ${n.name} (${ground}). About ${about(s.people)} people.`);
    if (!s.hall) lines.push('Its Town Hall has fallen and is not yet raised again.');
    else if (s.blows?.length) lines.push(`Its Town Hall has been struck ${s.blows.length === 1 ? 'once' : 'twice'} of late.`);
    if (liege) lines.push(`It answers to ${liege.name}.`);
    { const price = wantedLine(o, s); if (price) lines.push(price); } // (a price on your head there: src/sim/wanted.ts)
    // where to trade what (every settlement trades the four goods; wares and gear need a market: src/sim/market.ts)
    lines.push(hasMarket(s) ? 'A market: goods, wares of the Tower, gear.' : 'A trade board: the four goods only.');
    // a host on its way to it (your home, or a settlement you founded), known wherever you are (src/sim/battle.ts)
    { const h = s.home || s.steward ? hostAlert(o) : null; if (h && h.s === s) { const d = Math.max(1, Math.ceil(h.days)); lines.push(`A HOST MARCHES ON IT: the host of ${h.by}, at its gate in ${d} day${d === 1 ? '' : 's'}. Be there to fight it.`); } }
    // the settlement the party founded: its steward's news, known wherever you are
    if (s.steward) {
      const alert = claimAlert(o);
      lines.push('You founded it, and are its steward.');
      if (alert) lines.push(`A CLAIM WAITS: ${alert.by.name} claims it for ${alert.kingdom}. ${Math.ceil(alert.days)} day${Math.ceil(alert.days) === 1 ? '' : 's'} left to answer at its Town Hall.`);
      else if (Object.keys(dueOf(s)).length) lines.push("Your steward's share waits at its Town Hall.");
    }
    // what the party owns here, and what waits in it (a deed is the world's: it is known wherever you are)
    const mine = Object.entries(s.deeds ?? {}).filter(([k]) => s.buildings[+k]);
    if (mine.length) {
      const wait = mine.some(([, d]) => waiting(d).any);
      lines.push(`Yours here: ${mine.map(([k]) => `a ${BUILDINGS[s.buildings[+k]].name}`).join(', ')}.${wait ? ' Something waits for you at its Town Hall.' : ''}`);
    }
  } else lines.push(`The ${n.name}`, `Wild ${ground}. Nobody lives here.`);
  const cues = cuesOf(w, whole);
  if (cues.smoke.has(id)) lines.push('Smoke: word has come that it was attacked not long ago.');
  if (cues.glint.has(id)) lines.push('Word has come that it has grown not long ago.');
  if (n.mark && id !== tower) lines.push(`${cap(markWords(n))}.`);
  if (liesAt(w, id, id === tower)) lines.push(id === tower ? 'What you dropped when you died lies inside the Tower, on the floor where you fell.' : 'What you dropped when you died lies here.');
  if (n.camp?.own) {
    // (a camp of the party's own: src/sim/outlaw.ts)
    lines.push(`${n.camp.name ? `${n.camp.name} is` : 'The camp here is'} YOURS: a band of about ${about(n.camp.size)}${n.camp.watch !== undefined ? `, lying in wait on the road to ${settlementAt(o, n.camp.watch)?.name ?? `the ${o.nodes[n.camp.watch]?.name ?? "wilds"}`}` : ''}.`);
    const h = hostAlert(o);
    if (h && !h.s && h.node === n.id) { const d = Math.max(1, Math.ceil(h.days)); lines.push(`SOLDIERS MARCH ON IT: those of ${h.by}, at its fire in ${d} day${d === 1 ? '' : 's'}. Be there to fight them, or it is cleared.`); }
  } else if (n.camp) lines.push(n.camp.name ? `${n.camp.name}, a bandit stronghold, stands here: about ${about(n.camp.size)} strong.` : `Bandits camp here: about ${about(n.camp.size)} of them.`);
  const past = ruinsWords(n.ruins, s?.name);
  if (past.length) lines.push(`${cap(past.join('; '))}.`);
  const roads = roadsOf(o, id).map((r) => `${known.has(r.to) ? (r.to === tower ? 'the Tower' : (settlementAt(o, r.to)?.name ?? `the ${o.nodes[r.to].name}`)) : 'a place you do not know'}, ${r.days === 1 ? '1 day' : `${r.days} days`}`);
  if (roads.length) lines.push(`Roads: ${roads.join('; ')}.`);
  const here = partyNode(w);
  if (id === tower && here !== tower) lines.push(towerWords(o, here).replace(/^The Tower stands on [^:]+: /, 'It is ').replace(' Its gate is never closed.', ''));
  else if (id !== here) { const d = daysFrom(o, here)[id]; if (Number.isFinite(d)) lines.push(`${d === 1 ? '1 day' : `${d} days`} by road from where you are.`); }
  else lines.push(w.loc.kind === 'land' ? 'You are on the open land beside it.' : 'You are here.');
  return lines;
}
const aTier = (tier: number): string => `a ${TIERS[tier]?.name ?? 'place'}`;
/** A head count as a traveller would say it: to the nearest ten, or the nearest hundred past a thousand. */
const about = (n: number): string => (n >= 1000 ? Math.round(n / 100) * 100 : Math.max(10, Math.round(n / 10) * 10)).toLocaleString('en-US');

// ------------------------------------------------------------------ for the World Sim Inspector (the owner's standing rule B2)
/**
 * The inspector's card: everything the rules know of a place, in lines (the first is its heading). A settlement has
 * its whole card, with its stores, its loyalty and its story; any other place is told as on the map, whole; and with
 * no place picked (`id` below 0) it is the state of the world.
 */
export function inspectCard(w: World, id: number): string[] {
  const o = w.overworld;
  if (id < 0 || !o.nodes[id]) return ['The world today', ...worldLines(o), ...roadLines(o)];
  const s = settlementAt(o, id);
  if (!s) return placeLines(w, id, true);
  // (a settlement's card opens with "Name: what it is": the name is the heading, the rest the card's first line)
  const [first, ...rest] = settlementCard(o, s), cut = first.indexOf(': ');
  const spine = spineLines(w, s.node); // (THE SPINE: who stands on what rung here. src/sim/alarm.ts)
  return cut < 0 ? [first, ...rest, ...spine] : [first.slice(0, cut), `${cap(first.slice(cut + 2))}.`, ...rest, ...spine];
}
/** A place on the inspector's map of prices: what a unit of the good costs there, and how that stands against the usual. */
export interface MarketPlace { id: number; mult: number; price: string }
/** What went along one road last season, one way: so many units from the place `a` to the place `b`. */
export interface MarketRoad { a: number; b: number; n: number }
/** THE MAP OF A GOOD'S PRICE (the inspector, Phase 2): every settlement's price for it, and last season's trade in it, road by road. */
export interface MarketMap { g: Good; name: string; usual: number; floor: number; ceiling: number; places: MarketPlace[]; roads: MarketRoad[]; most: number }
export function marketMap(w: World, g: Good): MarketMap {
  const o = w.overworld, sums = new Map<string, MarketRoad>();
  const places = o.settlements.map((s) => { const mult = multsOf(o, s)[g]; return { id: s.node, mult, price: gems(ECON.base[g] * mult) }; });
  for (const f of o.flows ?? []) {
    if (f.g !== g) continue;
    const from = settlementOf(o, f.from), to = settlementOf(o, f.to);
    if (!from || !to) continue; // (one of the two has been abandoned since)
    // (the roads a load went by: the one between two neighbours, the two through the wild place between, or the whole way of food bought from afar)
    const way = f.far ? wayBetween(o, from.node, to.node) : f.via !== undefined ? [from.node, f.via, to.node] : [from.node, to.node];
    for (let i = 0; i + 1 < way.length; i++) {
      const key = `${way[i]}>${way[i + 1]}`, old = sums.get(key);
      if (old) old.n += f.n; else sums.set(key, { a: way[i], b: way[i + 1], n: f.n });
    }
  }
  const roads = [...sums.values()];
  return { g, name: GOOD_NAMES[g], usual: ECON.base[g], floor: ECON.floor, ceiling: ECON.ceiling, places, roads, most: roads.reduce((n, r) => Math.max(n, r.n), 0) };
}
/** A line of the inspector's ticker: a fact with its reason, and when. */
export interface TickerRow { day: number; when: string; what: string }
/** The ticker: what has happened in this world, the newest first. `bigOnly`: only what shaped it. `most`: no more lines than this. */
export function tickerRows(w: World, bigOnly: boolean, most = 300): TickerRow[] {
  const o = w.overworld, out: TickerRow[] = [];
  for (let i = o.chronicle.length - 1; i >= 0 && out.length < most; i--) {
    const f = o.chronicle[i];
    if (bigOnly && !isBig(f)) continue;
    out.push({ day: f.day, when: seasonWords(f.day), what: factWords(o, f) });
  }
  // (the markets' own small news, among everything: a shortage that began or ended; and the roads': a caravan stopped)
  if (!bigOnly && (o.notes?.length || o.roadNotes?.length)) {
    for (const n of o.notes ?? []) out.push({ day: n.day, when: seasonWords(n.day), what: noteWords(o, n) });
    for (const n of o.roadNotes ?? []) out.push({ day: n.day, when: seasonWords(n.day), what: roadNoteWords(o, n) });
    out.sort((x, y) => y.day - x.day);
    out.length = Math.min(out.length, most);
  }
  return out;
}
