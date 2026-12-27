// THE ROADS IN WORDS (Phase 3 of the overworld, piece 1; the plan is docs/OVERWORLD_PHASE3.md). What moves on the
// roads, told in plain English for whoever reads the world: the World Sim Inspector (its marks on the map, a card for
// each party, its ticker), the printed worlds ("On the roads") and, from piece 2, the boards. The rules are in
// src/sim/parties.ts; this file only reads them. It never asks a party for its kind's name either: how a kind is
// said and drawn is in its row (PARTY_KINDS), so a new kind has its words with its row.

import { CLOCK, GOODS, GOOD_NAMES } from '../data/overworld';
import { PARTIES, PARTY_KINDS, WORDS } from '../data/parties';
import { dateWords } from './clock';
import { partyName } from './founding';
import { nameOf, settlementAt, settlementOf, type Overworld, type Party, type Ref, type RoadNote, type Settlement } from './overworld';
import { endOf, heardOf, kindOf, whereIs } from './parties';

const num = (n: number): string => Math.round(n).toLocaleString('en-US');
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const listed = (names: string[]): string => (names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
const days = (d: number): string => { const n = Math.round(d * 10) / 10; return n === 1 ? '1 day' : `${n} days`; };
/** A place by its name: the settlement that stands there, or "the Wolf Bog". */
export const placeName = (o: Overworld, node: number): string => settlementAt(o, node)?.name ?? `the ${o.nodes[node]?.name ?? 'lost place'}`;
/** A camp by its name ("Seven Graves Den"), or by its place ("the bandits on the Grey Bog"). */
export const campName = (o: Overworld, node: number): string => o.nodes[node]?.camp?.name ?? `the bandits on the ${o.nodes[node]?.name ?? 'road'}`;
/** Whose a party is, after "of": a settlement, a camp, a realm, the player. */
function whose(o: Overworld, r: Ref): string {
  if (r.kind === 'settlement') return nameOf(o, r.id);
  if (r.kind === 'place') return campName(o, r.id);
  if (r.kind === 'faction') return o.factions[r.id]?.name ?? 'a lost realm';
  if (r.kind === 'party') return partyName(o);
  return 'nobody';
}
/** So many of each good, in words: "40 ore and 3 wood" ('' for nothing). A fifth number is gems. */
export function loadWords(load: readonly number[] | undefined): string {
  if (!load) return '';
  const parts: string[] = [];
  GOODS.forEach((g, k) => { if ((load[k] ?? 0) > 0) parts.push(`${num(load[k])} ${GOOD_NAMES[g].toLowerCase()}`); });
  if ((load[4] ?? 0) > 0) parts.push(`${num(load[4])} gems`);
  return listed(parts);
}

/** A party in a few words: "a caravan of Amber Ford". */
export function partyWords(o: Overworld, p: Party): string {
  const name = kindOf(p)?.name ?? 'a party';
  // (a camp's own: "a band of bandits from Seven Graves Den", "a band of bandits from the Grey Bog")
  if (p.of.kind === 'place') return `${name} from ${o.nodes[p.of.id]?.camp?.name ?? `the ${o.nodes[p.of.id]?.name ?? 'wilds'}`}`;
  return `${name} of ${whose(o, p.of)}`;
}

/** A party as somebody meeting it would say it: "A caravan of Amber Ford, bound for Wind Haven"; a band, which lies in wait, is bound for nowhere. */
export function metWords(o: Overworld, p: Party, title: (node: number) => string = (node) => placeName(o, node)): string {
  const s = partyWords(o, p), bound = kindOf(p)?.travel !== 'watch' && p.to !== p.from;
  return `${s.charAt(0).toUpperCase()}${s.slice(1)}${bound ? `, bound for ${title(p.to)}` : ''}`; // (`title`: how the place is called on the signposts)
}

// ------------------------------------------------------------------ the inspector's marks and cards
/** A party on the road today, for a map: between the places `a` and `b`, so far along; how it is drawn is its row's. */
export interface RoadMark { id: number; a: number; b: number; f: number; mark: string; color: number; label: string }
/** Every party that is on a road on this day (not those still at home, nor those whose road has ended). */
export function roadMarks(o: Overworld, day = o.day): RoadMark[] {
  const out: RoadMark[] = [];
  for (const p of o.parties ?? []) {
    const def = kindOf(p), at = def ? whereIs(o, p, day) : null;
    if (!def || !at) continue;
    out.push({ id: p.id, a: at.a, b: at.b, f: at.f, mark: def.mark, color: def.color, label: partyWords(o, p) });
  }
  return out;
}
/** The key to the marks: each kind that is on the roads this season, with how many. */
export function roadKey(o: Overworld): { mark: string; color: number; name: string; n: number }[] {
  const out: { mark: string; color: number; name: string; n: number }[] = [];
  for (const k of Object.keys(PARTY_KINDS)) {
    const n = (o.parties ?? []).filter((p) => p.kind === k).length;
    if (n) out.push({ mark: PARTY_KINDS[k].mark, color: PARTY_KINDS[k].color, name: n === 1 ? PARTY_KINDS[k].name.replace(/^an? /, '') : PARTY_KINDS[k].many, n });
  }
  return out;
}
/**
 * THE CARD OF A PARTY (the World Sim Inspector, v3): everything the rules know of it, in lines; the first is its
 * heading. Null when there is no such party (its road has ended).
 */
export function partyCard(o: Overworld, id: number, day = o.day): string[] | null {
  const p = (o.parties ?? []).find((x) => x.id === id), def = p ? kindOf(p) : undefined;
  if (!p || !def) return null;
  const L: string[] = [cap(partyWords(o, p))], end = endOf(o, p), at = whereIs(o, p, day);
  const by = p.via.length ? `, by ${listed(p.via.map((v) => placeName(o, v)))}` : '';
  if (def.travel === 'watch') L.push(`It lies in wait on the road between ${placeName(o, p.from)} and ${placeName(o, p.to)}, until ${dateWords(end)}.`);
  else {
    const rounds = Math.max(1, p.n ?? 1);
    L.push(`Its road: from ${placeName(o, p.from)} to ${placeName(o, p.to)}${by}, ${days(p.days)} ${def.travel === 'round' ? (rounds > 1 ? `each way, ${rounds} times there and back` : 'each way, there and back') : 'one way'}.`);
  }
  if (def.travel !== 'watch') {
    if (day < p.left) L.push(`Not on the road yet: it sets out on ${dateWords(p.left)}, and its road ends on ${dateWords(end)}.`);
    else if (at) L.push(`It set out on ${dateWords(p.left)}. Today it is between ${placeName(o, at.a)} and ${placeName(o, at.b)}, ${Math.round(at.f * 100)}% of the way. Its road ends on ${dateWords(end)}.`);
    else L.push(`It set out on ${dateWords(p.left)}, and its road has ended.`);
  }
  L.push(`${num(p.guards)} ${def.crew}.`);
  // what it carries
  const cargo = loadWords(p.cargo), got = loadWords(p.got);
  if (def.does === 'trade') {
    const home = p.of.kind === 'settlement' ? settlementOf(o, p.of.id) : undefined, far = settlementAt(o, p.to);
    if (p.at === 0) {
      const w = home && far ? heardOf(home, 'prices', { kind: 'settlement', id: far.id }) : undefined;
      L.push(`Its cart is loaded on the day it leaves, by what ${home?.name ?? 'its town'} holds and what it has heard of the prices in ${far?.name ?? 'the other place'}: ${w ? `word ${days(Math.max(0, Math.floor(day - w.day)))} old` : 'it has heard nothing, and goes by the usual prices'}.`);
    } else L.push(`${cargo ? `It carries ${cargo} to sell` : 'It has nothing left to sell'}${got ? `, and has bought ${got}` : ''}. At the far end it trades by the true prices of that day; what it could not sell it brings home.`);
  } else if (cargo || got) L.push(`It carries ${listed([cargo, got].filter((x) => x))}.`);
  if (p.gems !== undefined) L.push(p.gems > 0 ? `A strongbox of ${num(p.gems)} gems.` : 'Its strongbox is empty.');
  if (p.hit !== undefined) L.push(p.hit < 0 ? 'You stopped it on the road, and took from it what you could carry.' : `It was stopped on the road by ${campName(o, p.hit)}, who took half of what it carried.`);
  // what the rules do with it
  if (def.stops) {
    const chest = loadWords(o.nodes[p.from]?.camp?.chest);
    L.push(`It stops what sets out along this road, by its strength against the guards' (never on a day a patrol walks the road), and takes half of each load: a strongbox whole. Its camp's chest holds ${chest || 'nothing'}.`);
  }
  if (def.wards) L.push('No band of bandits stops anything on a road it is walking that day.');
  if (def.prey) L.push('Bandits who lie in wait on its road may stop it.');
  const words = (p.word ?? []).map((w) => `${WORDS[w.k]?.name ?? w.k} of ${whose(o, w.of)} (${dateWords(w.day)})`);
  if (words.length) L.push(`It carries word: ${listed(words)}.`);
  else if (def.word.length) L.push(`It carries word from each place it stops at to the next: ${listed(def.word.map((k) => WORDS[k]?.name ?? k))}.`);
  return L;
}

// ------------------------------------------------------------------ what happened on the roads
/** A thing that happened on a road, in a line: "Seven Graves Den stopped a caravan of Amber Ford on its way to Heron Hearth: 40 ore lost." */
export function roadNoteWords(o: Overworld, n: RoadNote): string {
  const kind = PARTY_KINDS[n.k]?.name ?? 'a party', goods = loadWords(n.took.slice(0, 4)), gems = n.took[4] ?? 0;
  const lost = goods && gems ? `${goods} lost, and its strongbox of ${num(gems)} gems` : goods ? `${goods} lost` : `its strongbox of ${num(gems)} gems taken`;
  return `${n.by < 0 ? 'You' : cap(campName(o, n.by))} stopped ${kind} of ${whose(o, n.of)} on its way to ${placeName(o, n.to)}: ${lost}.`;
}

/** WORD FROM THE ROAD, at a market's board: what this place has heard of prices elsewhere, the freshest first. Each: the place, how many times the usual each good cost there, and how many days old the word is. */
export interface HeardRow { node: number; name: string; mult: number[]; days: number }
export function heardRows(o: Overworld, s: Settlement, day = o.day): HeardRow[] {
  const rows: HeardRow[] = [];
  for (const w of s.heard ?? []) {
    const of = w.k === 'prices' && w.of.kind === 'settlement' ? settlementOf(o, w.of.id) : undefined;
    if (of && w.v.length === GOODS.length) rows.push({ node: of.node, name: of.name, mult: w.v.map((v: number) => v / 100), days: Math.max(0, Math.floor(day - w.day)) });
  }
  return rows.sort((a, b) => a.days - b.days || a.name.localeCompare(b.name));
}

/** Whom the party passed on a road, in words: "2 caravans and a patrol". */
export function passedWords(met: readonly Party[]): string {
  const count = new Map<string, number>();
  for (const p of met) count.set(p.kind, (count.get(p.kind) ?? 0) + 1);
  const parts = [...count].map(([k, n]) => (n === 1 ? PARTY_KINDS[k]?.name ?? 'a party' : `${n} ${PARTY_KINDS[k]?.many ?? 'parties'}`));
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0] ?? 'nobody';
}

// ------------------------------------------------------------------ the roads of a world, in lines
/**
 * ON THE ROADS: what a world has moving this season, in lines (the card of the world in the inspector, and the
 * printed worlds). Who is out, which road each band watches and what lies in its chest, and how old the word is by
 * which the caravans are loaded.
 */
export function roadLines(o: Overworld, day = o.day): string[] {
  const all = o.parties ?? [], L: string[] = [];
  if (!all.length) return ['Nothing is on the roads: the season\'s caravans, carriages and patrols set out when a season next turns here.'];
  const kinds = Object.keys(PARTY_KINDS).map((k) => ({ def: PARTY_KINDS[k], n: all.filter((p) => p.kind === k).length })).filter((x) => x.n > 0);
  const out = all.filter((p) => whereIs(o, p, day)).length;
  L.push(`On the roads this season: ${listed(kinds.map((x) => `${x.n} ${x.n === 1 ? x.def.name.replace(/^an? /, '') : x.def.many}`))}. ${out} of them ${out === 1 ? 'is' : 'are'} out today.`);
  // the goods on the carts
  const carried = [0, 0, 0, 0];
  for (const p of all) for (const load of [p.cargo, p.got]) if (load) load.forEach((n, k) => { carried[k] += n; });
  if (carried.some((n) => n > 0)) L.push(`On the carts today: ${loadWords(carried)}. Goods leave the seller's stores when a caravan leaves and reach the buyer when it arrives.`);
  // the bands
  for (const p of all) {
    const def = kindOf(p);
    if (!def?.stops) continue;
    const camp = o.nodes[p.from]?.camp, chest = loadWords(camp?.chest);
    const walked = all.some((q) => kindOf(q)?.wards && ((q.from === p.from && q.to === p.to) || (q.from === p.to && q.to === p.from)));
    L.push(`${cap(campName(o, p.from))}: a band of ${num(p.guards)}, of ${num(camp?.size ?? 0)} in the camp, lies in wait on the road to ${placeName(o, p.to)}${walked ? ', which a patrol walks this season' : ''}. The camp's chest holds ${chest || 'nothing'}.`);
  }
  if (!all.some((p) => kindOf(p)?.stops)) L.push('No band of bandits lies in wait on any road.');
  // the word the caravans go by
  let heard = 0, oldest = 0, sum = 0;
  for (const s of o.settlements) for (const w of s.heard ?? []) { heard++; const age = Math.max(0, day - w.day); sum += age; oldest = Math.max(oldest, age); }
  if (heard) L.push(`What the places have heard of each other's prices: ${num(heard)} words, ${days(Math.round(sum / heard))} old on average, the oldest ${days(Math.floor(oldest))} (word older than ${PARTIES.caravan.fresh} days is trusted less, and it is forgotten after ${WORDS.prices.keep}).`);
  return L;
}
/** What has happened on the roads of late, the newest first, in a line each with its day. */
export function roadNews(o: Overworld, most = PARTIES.notesKept): string[] {
  return [...(o.roadNotes ?? [])].reverse().slice(0, most).map((n) => `${dateWords(n.day)}: ${roadNoteWords(o, n)}`);
}
/** Each caravan of the season, in a line: where it goes, when, and what it carries today (for the printed worlds). */
export function caravanLines(o: Overworld, day = o.day): string[] {
  const out: string[] = [];
  for (const p of o.parties ?? []) {
    if (kindOf(p)?.does !== 'trade') continue;
    const at = whereIs(o, p, day), cargo = loadWords(p.cargo), got = loadWords(p.got);
    const where = day < p.left ? `sets out on day ${Math.floor(p.left % CLOCK.seasonDays) + 1} of the season` : at ? `between ${placeName(o, at.a)} and ${placeName(o, at.b)}` : 'home again';
    out.push(`${whose(o, p.of)} to ${placeName(o, p.to)}${p.via.length ? ` (by ${listed(p.via.map((v) => placeName(o, v)))})` : ''}, ${days(p.days)} each way: ${where}; ${p.at === 0 ? 'not loaded yet' : `${cargo ? `carrying ${cargo}` : 'nothing left to sell'}${got ? `, bought ${got}` : ''}`}; ${num(p.guards)} guards${p.hit !== undefined ? `; stopped by ${p.hit < 0 ? 'you' : campName(o, p.hit)}` : ''}`);
  }
  return out;
}
