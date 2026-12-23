// THE WORLD SIM INSPECTOR, its words (the owner's standing rule B2, archive N111: a plain-English ticker, and a card
// for any settlement). It reads every layer of the overworld and writes to none. Its words go two ways: to the
// printed report (`npm run world:report`, scripts/world-report.mjs) and, from piece 3, to the inspector's screen in
// the game. A fact is stored as who did what to whom, where, when (src/sim/overworld.ts); its sentence is made here,
// each time it is shown.

import { BUILDINGS, CLOCK, GOODS, GOOD_NAMES, GROUNDS, PROTECTED, TIERS, TIER_MAX, YEAR_DAYS } from '../data/overworld';
import { dateOf, dateWords, seasonWords } from './clock';
import { BANDITS, FREE, isBig, KINGDOM_A, KINGDOM_B, atWar, daysFrom, headsOf, holdingsOf, nameOf, roadsOf, settlementAt, settlementOf, type Fact, type Overworld, type Ref, type Settlement } from './overworld';
import { borders, isCapital, peopleCap } from './settlements';
import { advanceWorld } from './worldgen';

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const num = (n: number): string => Math.round(n).toLocaleString('en-US');
const nth = (n: number): string => ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'][n] ?? `${n}th`;
const aTier = (tier: number): string => `a ${TIERS[tier]?.name ?? 'place'}`;
const days = (d: number): string => (d === 1 ? '1 day' : `${d} days`);

/** The name of whoever a fact speaks of. */
function refName(o: Overworld, r: Ref | null): string {
  if (!r) return 'nobody';
  if (r.kind === 'faction') return o.factions[r.id]?.name ?? 'a lost realm';
  if (r.kind === 'place') return o.nodes[r.id]?.name ?? 'a lost place';
  return nameOf(o, r.id);
}
const placeName = (o: Overworld, node: number | null): string => (node === null ? 'nowhere' : `the ${o.nodes[node]?.name ?? 'lost place'}`);

/** One fact, in a sentence. */
export function factWords(o: Overworld, f: Fact): string {
  const who = refName(o, f.who), whom = refName(o, f.whom), at = placeName(o, f.where);
  switch (f.what) {
    case 'founded': return f.whom ? `Settlers from ${whom} found ${who} on ${at}.` : `${who} is founded on ${at}.`;
    case 'grew': return `${who} grows into ${aTier(f.n ?? 0)}.`;
    case 'shrank': return `${who} shrinks to ${aTier(f.n ?? 0)}.`;
    case 'abandoned': return `${who} is abandoned. Its ruins stand on ${at}.`;
    case 'war': return `${cap(who)} declares war on ${whom}: their ${nth(f.n ?? 1)} war.`;
    case 'truce': return `${cap(who)} and ${whom} make a truce.`;
    case 'raided': return `Soldiers of ${who} raid ${whom} and carry off its stores.`;
    case 'sacked': return `Soldiers of ${who} sack ${whom}: its Town Hall is broken, and it is ${aTier(f.n ?? 0)} now.`;
    case 'took': return `${who} takes ${whom} from ${o.factions[f.n ?? -1]?.name ?? 'its lords'}.`;
    case 'broke': return `${who} breaks away from ${whom}.`;
    case 'swore': return `${who} swears itself to ${whom}.`;
    case 'famine': return `There is famine in ${who}.`;
    case 'drought': return 'A year of drought: the harvests fail everywhere.';
    case 'rebuilt': return `${who} mends its Town Hall.`;
    case 'camp': return `Bandits make a camp on ${at}.`;
    case 'robbed': return `Bandits from ${at} rob ${whom}.`;
    case 'cleared': return `${who} clears the bandit camp on ${at}.`;
    case 'overrun': return `Bandits overrun ${whom}. Its people flee, and its ruins stand on ${at}.`;
    case 'crowned': return `${who} becomes the capital of ${whom}.`;
    case 'fell': return `${cap(who)} falls: it holds no place any more.`;
    case 'home': return `${who} is where the tower stands.`;
  }
}
/** The ticker: what happened from one day to another (after `from`, up to `to`), one line a fact, with its date. `bigOnly`: only what shaped the world. */
export function ticker(o: Overworld, from = -Infinity, to = Infinity, bigOnly = false): string[] {
  return o.chronicle.filter((f) => f.day > from && f.day <= to && (!bigOnly || isBig(f))).map((f) => `${seasonWords(f.day)}: ${factWords(o, f)}`);
}

const short = (o: Overworld, faction: number): string => (faction === FREE ? 'free' : faction === BANDITS ? 'bandits' : (o.factions[faction]?.name ?? '').replace(/^the /, '').replace(/ Kingdom$/, ''));
/** A settlement in a few words: "Jade Court (city, Jade)". */
export const settlementWords = (o: Overworld, s: Settlement): string => `${s.name} (${TIERS[s.tier].name}, ${short(o, s.faction)})`;

/** The card of one settlement: everything about it, in lines. */
export function settlementCard(o: Overworld, s: Settlement): string[] {
  const n = o.nodes[s.node], liege = settlementOf(o, s.liege), f = o.factions[s.faction];
  const lines = [
    `${s.name}: ${aTier(s.tier)} of ${f.name}${isCapital(o, s) ? ', its capital' : ''}${s.home ? ' (the home village: the tower stands beside it)' : ''}`,
    `On ${placeName(o, s.node)} (${GROUNDS[n.ground].name}${n.belt ? ', in the rich belt' : ''}). Founded ${seasonWords(s.founded)}.`,
    `People: ${num(s.people)} of ${num(peopleCap(o, s))} at most. ${s.hungry > 0 ? `HUNGRY for ${s.hungry} season${s.hungry > 1 ? 's' : ''}.` : 'Fed.'}`,
    `Stores: ${GOODS.map((g) => `${GOOD_NAMES[g]} ${num(s.stores[g])}`).join(', ')}.`,
    `Town Hall: ${s.hall ? 'standing' : 'BROKEN'}. Buildings (${s.buildings.length} of ${TIERS[s.tier].slots} slots): ${s.buildings.length ? s.buildings.map((b) => BUILDINGS[b].name).join(', ') : 'none'}.`,
    liege ? `Answers to ${liege.name}. Loyalty ${Math.round(s.loyalty * 100)}%.` : 'Answers to nobody.',
    `Roads: ${roadsOf(o, s.node).map((r) => `${settlementAt(o, r.to)?.name ?? o.nodes[r.to].name} ${days(r.days)}`).join(', ')}.`,
  ];
  if (s.home) lines.push(`Protected here, whatever happens: ${PROTECTED.map((p) => ({ towerGate: 'the Tower Gate', house: 'your House', storage: 'Storage' })[p]).join(', ')}.`);
  if (n.ruins.length) lines.push(`Scars: ${n.ruins.map((r) => ruinWords(r)).join('; ')}.`);
  return lines;
}

/** What a ruin is, in words: an abandoned place leaves ruins; a sacked one, a burnt quarter in a place that lives on. */
export const ruinWords = (r: { name: string; day: number; why: string }): string => (r.why === 'sacked' ? `a burnt quarter of ${r.name} (sacked in Year ${dateOf(r.day).year})` : `the ruins of ${r.name} (abandoned in Year ${dateOf(r.day).year})`);

/** The state of the world in a few lines: each realm, and whether there is war. */
export function worldLines(o: Overworld): string[] {
  const out: string[] = [];
  for (const k of [KINGDOM_A, KINGDOM_B]) {
    const f = o.factions[k], c = settlementOf(o, f.capital), mine = holdingsOf(o, k);
    if (!c) { out.push(`${cap(f.name)} has fallen.`); continue; }
    const tiers = [4, 3, 2, 1].map((t) => { const n = mine.filter((s) => s.tier === t).length; return n ? `${n} ${t === 4 ? (n > 1 ? 'cities' : 'city') : TIERS[t].name + (n > 1 ? 's' : '')}` : ''; }).filter(Boolean).join(', ');
    out.push(`${cap(f.name)}: capital ${c.name}; ${mine.length} places (${tiers}); ${num(headsOf(o, k))} people.`);
  }
  const free = holdingsOf(o, FREE);
  out.push(free.length ? `Free settlements: ${free.map((s) => `${s.name} (${TIERS[s.tier].name})`).join(', ')}; ${num(headsOf(o, FREE))} people.` : 'No free settlements.');
  const camps = o.nodes.filter((n) => n.camp);
  out.push(camps.length ? `Bandit camps: ${camps.map((n) => `${n.name} (${n.camp!.size} strong)`).join(', ')}.` : 'No bandit camps.');
  const ruins = o.nodes.flatMap((n) => n.ruins.map((r) => `${ruinWords(r)} on ${n.name}`));
  out.push(ruins.length ? `Ruins and scars: ${ruins.join('; ')}.` : 'No ruins.');
  if (o.factions[KINGDOM_A].capital !== null && o.factions[KINGDOM_B].capital !== null) {
    out.push(atWar(o) ? `The two kingdoms are AT WAR, since ${seasonWords(o.warSince!)}: their ${nth(o.wars)} war.` : `The two kingdoms are at peace. They have fought ${o.wars} war${o.wars === 1 ? '' : 's'}. Tension ${Math.round(o.tension * 100)}%.`);
  }
  return out;
}

/** The map as a table of words, row by row as the places lie from north to south and west to east. */
function mapTable(o: Overworld): string[] {
  const cols = Math.round(Math.max(...o.nodes.map((n) => n.x)) / 200 + 0.5), rows = o.nodes.length / cols;
  const cell = (id: number): string => {
    const n = o.nodes[id], s = settlementAt(o, id);
    const marks = `${n.belt ? ' ◆' : ''}${n.camp ? ' ☠' : ''}${n.ruins.length ? ' ▒' : ''}`;
    return s ? `**${s.name}**${s.home ? ' ⌂' : ''}<br>${TIERS[s.tier].name}, ${short(o, s.faction)}${marks}` : `${n.name}<br>*wild ${GROUNDS[n.ground].name}*${marks}`;
  };
  const out = [`| ${Array.from({ length: cols }, (_, c) => (c === 0 ? 'West' : c === cols - 1 ? 'East' : ' ')).join(' | ')} |`, `|${' --- |'.repeat(cols)}`];
  for (let r = 0; r < rows; r++) out.push(`| ${Array.from({ length: cols }, (_, c) => cell(r * cols + c)).join(' | ')} |`);
  out.push('', '◆ in the rich belt between the kingdoms · ⌂ your home village · ☠ a bandit camp · ▒ ruins');
  return out;
}

/**
 * The printed report of one world (`npm run world:report`): how it stands on its first day, where you start, the
 * map, every place, its history, and the same world some years on if nobody did anything in it.
 */
export function worldReport(world: Overworld, later: number[] = [10, 25, 50], picture = ''): string {
  const o = JSON.parse(JSON.stringify(world)) as Overworld; // (the world handed in is not touched)
  const L: string[] = [];
  const home = o.settlements.find((s) => s.home)!;
  const capA = settlementOf(o, o.factions[KINGDOM_A].capital), capB = settlementOf(o, o.factions[KINGDOM_B].capital);
  L.push(`# World ${o.seed}`, '', `**${dateWords(o.day)}.** This is the world as a new life finds it, after ${dateOf(o.born).year - 1} years of history that the game ran by its own rules.`, '');
  L.push('## The world today', '', ...worldLines(o).map((x) => `- ${x}`), '');
  L.push('## Where you start', '');
  const dH = daysFrom(o, home.node);
  L.push(`**${home.name}**, ${aTier(home.tier)} of ${o.factions[home.faction].name}, with ${num(home.people)} people, on ${placeName(o, home.node)} (${GROUNDS[o.nodes[home.node].ground].name}, in the rich belt between the kingdoms).`);
  if (capA && capB) L.push(`It is ${days(dH[capA.node])} by road from ${capA.name} and ${days(dH[capB.node])} from ${capB.name}.`);
  L.push('The Tower Gate, your House and Storage stand here. Nothing that happens to the place can close, take or empty them.', '');
  L.push(...settlementCard(o, home).slice(2).map((x) => `- ${x}`), '');
  L.push('## The map', '');
  if (picture) L.push(`![The map of world ${o.seed}](${picture})`, '', 'The same map as a table, west to east:', '');
  L.push(...mapTable(o), '');
  L.push('## Every place', '', '| Place | Ground | Who lives there | People | Food / Ore / Wood / Luxuries | Buildings | Roads |', '| --- | --- | --- | --- | --- | --- | --- |');
  for (const n of o.nodes) {
    const s = settlementAt(o, n.id);
    const roads = roadsOf(o, n.id).map((r) => `${settlementAt(o, r.to)?.name ?? o.nodes[r.to].name} ${r.days}d`).join(', ');
    const notes = `${n.camp ? ` Bandit camp, ${n.camp.size} strong.` : ''}${n.ruins.length ? ` Here: ${n.ruins.map((r) => ruinWords(r)).join('; ')}.` : ''}`;
    L.push(s
      ? `| **${s.name}**${s.home ? ' ⌂' : ''} on ${n.name} | ${GROUNDS[n.ground].name}${n.belt ? ' ◆' : ''} | ${TIERS[s.tier].name} of ${short(o, s.faction)}${isCapital(o, s) ? ' (capital)' : ''}${s.hall ? '' : ', Town Hall broken'}${s.hungry ? ', hungry' : ''}.${notes} | ${num(s.people)} | ${GOODS.map((g) => num(s.stores[g])).join(' / ')} | ${s.buildings.map((b) => BUILDINGS[b].name).join(', ') || 'none'} | ${roads} |`
      : `| ${n.name} | ${GROUNDS[n.ground].name}${n.belt ? ' ◆' : ''} | nobody (wild).${notes} | | | | ${roads} |`);
  }
  L.push('', 'How rich each kind of ground is, and what each building does, is in `docs/HOW_IT_WORKS.md` ("The overworld").', '');
  L.push('## History', '', 'What shaped the world, year by year (raids, robberies, famines and bandit camps are left out here; the newest of them are in the ticker below).', '');
  let year = 0;
  for (const f of o.chronicle) {
    if (!isBig(f) || f.what === 'home') continue;
    const y = dateOf(f.day).year;
    if (y !== year) { year = y; L.push(`- **Year ${y}.** ${factWords(o, f)}`); } else L[L.length - 1] += ` ${factWords(o, f)}`;
  }
  const small = o.chronicle.filter((f) => !isBig(f));
  L.push('', '### The ticker: the newest small things', '', ...small.slice(-12).map((f) => `- ${seasonWords(f.day)}: ${factWords(o, f)}`), '');
  L.push('## If nobody did anything: the same world, later', '');
  let before = o.day;
  for (const years of later) {
    advanceWorld(o, world.day + years * YEAR_DAYS);
    L.push(`### ${years} years on (${seasonWords(o.day)})`, '');
    const news = ticker(o, before, o.day, true);
    L.push(...(news.length ? news.map((x) => `- ${x}`) : ['- Nothing that shaped the world.']), '', ...worldLines(o).map((x) => `- ${x}`), '');
    const h = o.settlements.find((s) => s.home);
    if (h) L.push(`- Your home, ${h.name}: ${aTier(h.tier)} of ${o.factions[h.faction].name}, ${num(h.people)} people${h.hall ? '' : ', its Town Hall broken'}.`, '');
    before = o.day;
  }
  const b = borders(world);
  L.push('---', `For the builder: seed ${o.seed}; pre-run ${dateOf(world.born).year - 1} years (${Math.round(world.born / CLOCK.seasonDays)} seasons); ${world.settlements.length} settlements on ${world.nodes.length} places; ${world.edges.length} roads; where the kingdoms touch: ${b.contact} roads, ${b.near} wild places between, ${b.belt} belt places both reach; saved size ${num(JSON.stringify(world).length / 1024)} KB.`);
  return L.join('\n');
}

// ------------------------------------------------------------------ the map, drawn
const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
/**
 * The world's map as a picture (an SVG, for the printed report): every place where it lies, every road with its
 * days, each settlement in its realm's colour and as big as its tier. This is the graph of places, not the tile
 * maps that pieces 3 and 4 draw.
 */
export function worldSvg(o: Overworld): string {
  const pad = 90, xs = o.nodes.map((n) => n.x), ys = o.nodes.map((n) => n.y);
  const x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad, W = Math.max(...xs) - x0 + pad, H = Math.max(...ys) - y0 + pad + 70;
  const X = (n: { x: number }): number => Math.round(n.x - x0), Y = (n: { y: number }): number => Math.round(n.y - y0);
  const out: string[] = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.round(W)} ${Math.round(H)}" font-family="Georgia, serif">`, `<rect width="100%" height="100%" fill="#f3ecd9"/>`];
  for (const n of o.nodes) if (n.belt) out.push(`<circle cx="${X(n)}" cy="${Y(n)}" r="62" fill="#e6d39a" opacity="0.55"/>`);
  for (const e of o.edges) {
    const a = o.nodes[e.a], b = o.nodes[e.b], mx = (X(a) + X(b)) / 2, my = (Y(a) + Y(b)) / 2;
    out.push(`<line x1="${X(a)}" y1="${Y(a)}" x2="${X(b)}" y2="${Y(b)}" stroke="#8a7a5c" stroke-width="3" stroke-dasharray="${e.days > 2.5 ? '3 5' : ''}"/>`);
    out.push(`<text x="${mx}" y="${my - 4}" font-size="12" fill="#6b5d44" text-anchor="middle" stroke="#f3ecd9" stroke-width="3" paint-order="stroke">${e.days}d</text>`);
  }
  for (const n of o.nodes) {
    const s = settlementAt(o, n.id), x = X(n), y = Y(n);
    if (s) {
      const r = 9 + s.tier * 5, c = hex(o.factions[s.faction].color);
      if (s.home) out.push(`<circle cx="${x}" cy="${y}" r="${r + 9}" fill="none" stroke="#b8860b" stroke-width="4"/>`);
      if (s.tier === TIER_MAX) out.push(`<rect x="${x - r}" y="${y - r}" width="${r * 2}" height="${r * 2}" fill="${c}" stroke="#2c2418" stroke-width="3"/>`);
      else out.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="#2c2418" stroke-width="${s.hall ? 2 : 1}" stroke-dasharray="${s.hall ? '' : '4 3'}"/>`);
      out.push(`<text x="${x}" y="${y + r + 17}" font-size="15" font-weight="bold" fill="#2c2418" text-anchor="middle" stroke="#f3ecd9" stroke-width="4" paint-order="stroke">${esc(s.name)}${s.home ? ' (home)' : ''}</text>`);
      out.push(`<text x="${x}" y="${y + r + 32}" font-size="12" fill="#4a3f2c" text-anchor="middle" stroke="#f3ecd9" stroke-width="3" paint-order="stroke">${TIERS[s.tier].name}, ${num(s.people)}</text>`);
    } else {
      out.push(`<circle cx="${x}" cy="${y}" r="6" fill="#b9ad8f" stroke="#6b5d44"/>`);
      out.push(`<text x="${x}" y="${y + 21}" font-size="12" font-style="italic" fill="#6b5d44" text-anchor="middle" stroke="#f3ecd9" stroke-width="3" paint-order="stroke">${esc(n.name)} (${GROUNDS[n.ground].name})</text>`);
    }
    if (n.camp) out.push(`<text x="${x + 16}" y="${y - 12}" font-size="13" font-weight="bold" fill="#8b1a1a" stroke="#f3ecd9" stroke-width="3" paint-order="stroke">bandits ${n.camp.size}</text>`);
    if (n.ruins.some((r) => r.why !== 'sacked')) out.push(`<text x="${x - 16}" y="${y - 12}" font-size="12" fill="#555" text-anchor="end" stroke="#f3ecd9" stroke-width="3" paint-order="stroke">ruins</text>`);
  }
  // the key
  const ky = Math.round(H) - 38;
  let kx = 24;
  const key = (mark: string, words: string, w: number): void => { out.push(mark.replace(/KX/g, String(kx + 10)).replace(/KY/g, String(ky)), `<text x="${kx + 26}" y="${ky + 5}" font-size="13" fill="#2c2418">${esc(words)}</text>`); kx += w; };
  for (const k of [KINGDOM_A, KINGDOM_B, FREE]) key(`<circle cx="KX" cy="KY" r="9" fill="${hex(o.factions[k].color)}" stroke="#2c2418" stroke-width="2"/>`, o.factions[k].name, 40 + o.factions[k].name.length * 7.2);
  key(`<rect x="${kx + 2}" y="${ky - 8}" width="16" height="16" fill="#ddd" stroke="#2c2418" stroke-width="2"/>`, 'a capital city', 130);
  key('<circle cx="KX" cy="KY" r="10" fill="none" stroke="#b8860b" stroke-width="4"/>', 'your home, with the tower', 205);
  key('<circle cx="KX" cy="KY" r="11" fill="#e6d39a"/>', 'the rich belt', 120);
  out.push(`<text x="24" y="${ky + 28}" font-size="12" fill="#6b5d44">World ${o.seed}, ${esc(seasonWords(o.day))}. A bigger mark is a bigger place. A number on a road is the days it takes; a dotted road is a slow one.</text>`);
  out.push('</svg>');
  return out.join('\n');
}
