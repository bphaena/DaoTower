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
// IN THIS PIECE THE MAP ONLY SHOWS. Travel comes with piece 4 (docs/OVERWORLD_PHASE1.md).

import { GROUNDS, TIERS } from '../data/overworld';
import { dateWords, seasonWords } from './clock';
import { epithetOf, factWords, markWords, ruinsWords, settlementCard, towerWords, worldLines } from './inspect';
import { FREE, KINGDOM_A, KINGDOM_B, atWar, daysFrom, enemies, isBig, roadsOf, settlementAt, settlementOf, towerOf, wayBetween } from './overworld';
import { isCapital } from './settlements';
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
}
/** A road as the map shows it. `open`: it leads off the map the party knows (only its first stretch is drawn). */
export interface AtlasRoad { a: number; b: number; days: number; border: boolean; open: boolean }
export interface Atlas {
  whole: boolean; // the test switch is on: everything is shown
  bounds: { x0: number; y0: number; x1: number; y1: number }; // of every place of the world, known or not (so the picture does not jump as more is learned)
  places: AtlasPlace[]; // the known ones
  roads: AtlasRoad[];
  spots: { id: number; x: number; y: number }[]; // where the roads that lead off the known map point (no more is known of them)
  here: number; // the place the party is in
  headline: string[]; // the date, where you are, and war or peace
}

/** The place the party is in. Until places can be walked (piece 4): the home village, and inside the tower, the Tower. */
export function partyNode(w: World): number {
  const t = towerOf(w.overworld);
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
  return known;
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
  const xs = o.nodes.map((n) => n.x), ys = o.nodes.map((n) => n.y);
  const places: AtlasPlace[] = [];
  for (const n of o.nodes) {
    if (!known.has(n.id)) continue;
    const s = settlementAt(o, n.id), liege = s ? settlementOf(o, s.liege) : undefined;
    places.push({
      id: n.id, x: n.x, y: n.y, kind: n.id === tower ? 'tower' : s ? 'settlement' : 'wild',
      name: s?.name ?? n.name, tier: s?.tier ?? 0, faction: s?.faction ?? -1, color: s ? o.factions[s.faction].color : 0x8a8272,
      capital: !!s && isCapital(o, s), home: !!s?.home, here: n.id === here, hall: s ? s.hall : true,
      liege: liege && known.has(liege.node) ? liege.node : null, belt: n.belt,
      epithet: s ? epithetOf(o, s) : '', mark: n.mark && n.mark.kind !== 'tower' ? n.mark.name : '',
      camp: n.camp ? (n.camp.name ?? 'bandits') : '', ruins: n.ruins.some((r) => r.why === 'abandoned'),
    });
  }
  const roads: AtlasRoad[] = [], spots = new Map<number, { id: number; x: number; y: number }>();
  for (const e of o.edges) {
    const ka = known.has(e.a), kb = known.has(e.b);
    if (!ka && !kb) continue;
    const sa = settlementAt(o, e.a), sb = settlementAt(o, e.b);
    roads.push({ a: e.a, b: e.b, days: e.days, border: !!sa && !!sb && enemies(o, sa.faction, sb.faction), open: !(ka && kb) });
    const off = ka ? (kb ? -1 : e.b) : e.a;
    if (off >= 0) spots.set(off, { id: off, x: o.nodes[off].x, y: o.nodes[off].y });
  }
  const at = settlementAt(o, here), headline = [dateWords(o.day), `You are ${here === tower ? 'in the Tower' : `in ${at?.name ?? `the ${o.nodes[here].name}`}`}.`];
  const a = o.factions[KINGDOM_A], b = o.factions[KINGDOM_B];
  if (a.capital !== null && b.capital !== null) headline.push(atWar(o) ? `${cap(a.name)} and ${b.name} are at war since ${seasonWords(o.warSince!)}${o.warName ? `: ${o.warName}` : ''}.` : `${cap(a.name)} and ${b.name} are at peace.`);
  return { whole, bounds: { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }, places, roads, spots: [...spots.values()], here, headline };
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
  } else lines.push(`The ${n.name}`, `Wild ${ground}. Nobody lives here.`);
  if (n.mark && id !== tower) lines.push(`${cap(markWords(n))}.`);
  if (n.camp) lines.push(n.camp.name ? `${n.camp.name}, a bandit stronghold, stands here: about ${about(n.camp.size)} strong.` : `Bandits camp here: about ${about(n.camp.size)} of them.`);
  const past = ruinsWords(n.ruins, s?.name);
  if (past.length) lines.push(`${cap(past.join('; '))}.`);
  const roads = roadsOf(o, id).map((r) => `${known.has(r.to) ? (r.to === tower ? 'the Tower' : (settlementAt(o, r.to)?.name ?? `the ${o.nodes[r.to].name}`)) : 'a place you do not know'}, ${r.days === 1 ? '1 day' : `${r.days} days`}`);
  if (roads.length) lines.push(`Roads: ${roads.join('; ')}.`);
  const here = partyNode(w);
  if (id === tower && here !== tower) lines.push(towerWords(o, here).replace(/^The Tower stands on [^:]+: /, 'It is ').replace(' Its gate is never closed.', ''));
  else if (id !== here) { const d = daysFrom(o, here)[id]; if (Number.isFinite(d)) lines.push(`${d === 1 ? '1 day' : `${d} days`} by road from where you are.`); }
  else lines.push('You are here.');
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
  if (id < 0 || !o.nodes[id]) return ['The world today', ...worldLines(o)];
  const s = settlementAt(o, id);
  if (!s) return placeLines(w, id, true);
  // (a settlement's card opens with "Name: what it is": the name is the heading, the rest the card's first line)
  const [first, ...rest] = settlementCard(o, s), cut = first.indexOf(': ');
  return cut < 0 ? [first, ...rest] : [first.slice(0, cut), `${cap(first.slice(cut + 2))}.`, ...rest];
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
  return out;
}
