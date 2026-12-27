// WORDS FOR PRICES AND TRADE (Phase 2 of the overworld, piece 1; the owner's standing rule B2: a testing screen in
// plain English, and the printed worlds). It reads the economy (src/sim/economy.ts) and writes to nothing. Every
// sentence here is put together from a term a rule weighed (`priceParts`): what a place holds and wants and what
// for, what the good did there last season, and what stands in the way. Nothing is made up afterwards (the owner,
// archive N117 and N118). Used by the inspector's card and ticker (src/sim/inspect.ts, src/sim/atlas.ts) and by the
// printed page of a world's markets (`marketReport`, written by `npm run world:report`).

import { ECON } from '../data/economy';
import { BUILDINGS, CLOCK, GOODS, GOOD_NAMES, GROUNDS, TIERS, YEAR_DAYS, type Good } from '../data/overworld';
import { dateWords, nextSeason, seasonWords } from './clock';
import { BOUGHT, DUES, MADE, SOLD, TAKEN, USED, bookOf, multsOf, priceParts, routesOf, wantsOf, type Cause, type PriceParts, type WantKind, type Wants } from './economy';
import { BANDITS, FREE, nameOf, settlementOf, type Flow, type MarketNote, type Overworld, type Settlement } from './overworld';
import { isCapital } from './settlements';
import { partyName } from './founding';
import { stepRoads } from './parties';
import { caravanLines, roadLines, roadNews } from './roadwords';
import { advanceWorld } from './worldgen';

const num = (n: number): string => Math.round(n).toLocaleString('en-US');
const listed = (names: string[]): string => (names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
const low = (g: Good): string => GOOD_NAMES[g].toLowerCase();
const realm = (o: Overworld, faction: number): string => (faction === FREE ? 'free' : faction === BANDITS ? 'bandits' : (o.factions[faction]?.name ?? '').replace(/^the /, '').replace(/ Kingdom$/, ''));

/** A price in gems, as it is written: whole from 10 up, to one place below. */
export const gems = (n: number): string => (n >= 10 ? num(n) : (Math.round(n * 10) / 10).toFixed(1));
/** How a price stands against the usual: 'high', 'cheap', or '' for neither. (It said 'dear' until the owner's N136: "Rename 'DEAR' to 'HIGH' ... so it reads immediately cleanly to modern players". The number is still ECON.dear.) */
export const priceMark = (mult: number): '' | 'high' | 'cheap' => (mult >= ECON.dear ? 'high' : mult <= ECON.cheap ? 'cheap' : '');
const seasons = (n: number): string => ['no seasons', 'a season', 'two seasons', 'three seasons', 'four seasons', 'five seasons', 'six seasons'][n] ?? `${n} seasons`;

const WANT_FOR: Record<WantKind, (g: Good, p: PriceParts) => string> = {
  use: (g) => (g === 'food' ? `to feed its people for ${seasons(ECON.cover[g])}` : `for ${seasons(ECON.cover[g])} of its people's use`),
  court: () => 'for its court',
  arms: (g) => (g === 'food' ? "to feed its kingdom's host in the war" : "for its kingdom's arms in the war"),
  build: (_g, p) => `for the ${p.build ? BUILDINGS[p.build].name : 'building'} it means to raise`,
  rise: () => "for its Town Hall's next tier",
  mend: () => 'to raise its fallen Town Hall again',
  settlers: () => 'for the settlers it will send out',
};

/** One thing that stands behind a price, in words. */
function causeWords(o: Overworld, p: PriceParts, c: Cause): string {
  const g = low(p.g);
  switch (c.k) {
    case 'ground': return `the ground here is poor in ${g}`;
    case 'rich': return `the ground here is rich in ${g}`;
    case 'hall': return 'its Town Hall has fallen, and little is made';
    case 'blight': return 'a blight is on its fields';
    case 'drought': return 'it is a year of drought';
    case 'taken': return `raiders or bandits carried off ${num(c.n ?? 0)} last season`;
    case 'dues': return (c.n ?? 0) > 0 ? `it sent ${num(c.n ?? 0)} to its liege in tribute last season` : `its vassals sent it ${num(-(c.n ?? 0))} in tribute last season`;
    case 'relief': return (c.n ?? 0) > 0 ? `it gave ${num(c.n ?? 0)} to places short of food last season` : `places with food to spare gave it ${num(-(c.n ?? 0))} last season`;
    case 'party': { const n = c.n ?? 0, when = c.at ? 'last season' : 'this season'; return n > 0 ? `${partyName(o)} bought ${num(n)} here ${when}` : `${partyName(o)} sold ${num(-n)} here ${when}`; }
    case 'sold': return (c.n ?? 0) > 0 ? `it exported ${num(c.n ?? 0)} to its neighbours last season` : `it took in ${num(-(c.n ?? 0))} from its neighbours last season`;
    case 'shut': return `the war has shut its ${(c.s ?? []).length === 1 ? 'road' : 'roads'} to ${listed((c.s ?? []).map((id) => nameOf(o, id)))}`;
    case 'camp': return `bandits from the ${o.nodes[c.at ?? 0]?.name ?? 'wilds'} lie in wait on the road its caravans take`;
    case 'full': return 'its storehouses hold all they can';
    case 'alone': return 'no settlement lies within two roads of it: nothing comes in and nothing goes out';
  }
}
/** Which causes speak for a price as it stands: a dear price is not explained by rich ground, nor a cheap one by a shut road. */
function tells(p: PriceParts, c: Cause): boolean {
  const dear = p.mult > 1, up = ['ground', 'hall', 'blight', 'drought', 'taken', 'shut', 'camp', 'alone'], down = ['rich', 'full'];
  if (c.k === 'dues' || c.k === 'relief' || c.k === 'sold' || c.k === 'party') return dear ? (c.n ?? 0) > 0 : (c.n ?? 0) < 0;
  if (c.k === 'alone') return true;
  return dear ? up.includes(c.k) : down.includes(c.k);
}

/** What moved, in words: "120 Ore from Maple Mill" (seen from the buyer) or "to Maple Mill" (from the seller). */
const partner = (o: Overworld, f: Flow, bought: boolean): string => `${num(f.n)} ${bought ? 'from' : 'to'} ${nameOf(o, bought ? f.from : f.to)}${f.far ? ' (from afar, at twice the price)' : ''}`;

/**
 * A PRICE IN FULL: what a unit costs and how that stands against the usual, what the place holds and wants and what
 * for, what it makes and uses, what the good did there last season, and why.
 */
export function priceWords(o: Overworld, s: Settlement, g: Good, w: Wants = wantsOf(o, s)): string {
  const p = priceParts(o, s, g, w), mark = priceMark(p.mult);
  const out: string[] = [];
  out.push(`${GOOD_NAMES[g]}: ${gems(p.price)} gems a unit${mark ? ` (${mark.toUpperCase()}: ${p.mult.toFixed(1)} times the usual ${ECON.base[g]})` : ` (the usual is ${ECON.base[g]})`}.`);
  const wants = p.wants.map(([k, n]) => `${num(n)} ${WANT_FOR[k](g, p)}`);
  out.push(`It holds ${num(p.have)} and wants ${num(p.want)}${wants.length ? `: ${listed(wants)}` : ''}.`);
  out.push(`In a season it makes about ${num(p.makes)} and uses ${num(p.uses)}.`);
  if (p.book) {
    const b = p.book, bits = [`made ${num(b[MADE])}`, `used ${num(b[USED])}`];
    if (b[BOUGHT] >= 1) bits.push(`bought ${p.from.length ? listed(p.from.map((f) => partner(o, f, true))) : num(b[BOUGHT])}`);
    if (b[SOLD] >= 1) bits.push(`sold ${p.to.length ? listed(p.to.map((f) => partner(o, f, false))) : num(b[SOLD])}`);
    if (b[BOUGHT] < 1 && b[SOLD] < 1) bits.push('traded none');
    out.push(`Last season it ${listed(bits)}.`);
  }
  const why = p.causes.filter((c) => tells(p, c)).map((c) => causeWords(o, p, c));
  if (why.length && (mark || p.causes.some((c) => c.k === 'alone'))) out.push(`Why: ${why.join('; ')}.`);
  return out.join(' ');
}
/** The short reason for a price that is dear or cheap: its causes alone, or what it holds against what it wants. */
export function priceWhy(o: Overworld, s: Settlement, g: Good, w: Wants = wantsOf(o, s)): string {
  const p = priceParts(o, s, g, w), why = p.causes.filter((c) => tells(p, c)).map((c) => causeWords(o, p, c));
  const saving = p.wants.filter(([k, n]) => k !== 'use' && k !== 'court' && n >= ECON.savingNamed * p.want).map(([k, n]) => `${num(n)} ${WANT_FOR[k](g, p)}`);
  const base = `it holds ${num(p.have)} and wants ${num(p.want)}${p.mult > 1 && saving.length ? ` (${listed(saving)})` : ''}; it makes ${num(p.makes)} a season and uses ${num(p.uses)}`;
  return `${base}${why.length ? `; ${why.join('; ')}` : ''}`;
}
/**
 * A price as a market's board tells it (Phase 2, piece 2): one short line a good, for somebody standing in the place.
 * "High here: the ground here is poor in ore; it sent 40 to its liege in tribute last season." Made of the same named
 * terms as every other reason (`priceParts`): nothing is invented for the board.
 */
export function boardWhy(o: Overworld, s: Settlement, g: Good, w: Wants = wantsOf(o, s)): string {
  const p = priceParts(o, s, g, w), mark = priceMark(p.mult), why = p.causes.filter((c) => tells(p, c)).map((c) => causeWords(o, p, c));
  const head = mark === 'high' ? 'High here' : mark === 'cheap' ? 'Cheap here' : p.mult > 1.1 ? 'A little high here' : p.mult < 0.9 ? 'A little cheap here' : 'About the usual price here';
  return `${head}: ${why.length ? why.join('; ') : `it holds ${num(p.have)} and wants ${num(p.want)}`}.`;
}
/** The four prices of a place in one line: "Prices, in gems a unit: Food 1.3, Ore 12.5 (HIGH), Wood 1.5 (cheap), Luxuries 9.0." */
export function pricesLine(o: Overworld, s: Settlement, w: Wants = wantsOf(o, s)): string {
  const m = multsOf(o, s, w);
  return `Prices, in gems a unit: ${GOODS.map((g) => { const mark = priceMark(m[g]); return `${GOOD_NAMES[g]} ${gems(ECON.base[g] * m[g])}${mark === 'high' ? ' (HIGH)' : mark === 'cheap' ? ' (cheap)' : ''}`; }).join(', ')}.`;
}
/** A settlement's market, for its card: the four prices in a line, then each price in full. */
export function marketLines(o: Overworld, s: Settlement): string[] {
  const w = wantsOf(o, s);
  const lines = [pricesLine(o, s, w), ...GOODS.map((g) => priceWords(o, s, g, w))];
  // (what the party has bought here, as the place remembers it: it fades over a year, and is weighed when the place next builds)
  const asked = GOODS.filter((g) => (s.demand?.[g] ?? 0) >= 1).map((g) => `${num(s.demand![g]!)} ${low(g)}`);
  if (asked.length) lines.push(`The place remembers ${partyName(o)} buying here: ${listed(asked)}.`);
  return lines;
}

/** A shortage that began or ended, in words. */
export function noteWords(o: Overworld, n: MarketNote): string {
  const name = nameOf(o, n.s);
  return n.on ? `${GOOD_NAMES[n.g]} ${n.g === 'lux' ? 'run' : 'runs'} short in ${name}: its price there passes ${ECON.shortAt} times the usual.` : `${name} has ${low(n.g)} enough again.`;
}
/** Last season's trade in a line each, the greatest worth first: "Maple Mill sent 120 Ore to Clay Steps (by the Wolf Bog)". */
export function flowLines(o: Overworld, most = Infinity): string[] {
  const worth = (f: Flow): number => f.n * ECON.base[f.g];
  return [...(o.flows ?? [])].sort((x, y) => worth(y) - worth(x) || x.from - y.from || x.to - y.to).slice(0, most)
    .map((f) => `${nameOf(o, f.from)} sent ${num(f.n)} ${GOOD_NAMES[f.g]} to ${nameOf(o, f.to)}${f.far ? ' (from afar, at twice the price: the place was starving)' : f.via !== undefined ? ` (by the ${o.nodes[f.via]?.name ?? 'road'})` : ''}`);
}

/** The world's markets in a few lines, for the card of the world: the spread of each price, and how much moved. */
export function marketSummary(o: Overworld): string[] {
  if (!o.settlements.length) return [];
  const all = o.settlements.map((s) => ({ s, m: multsOf(o, s) }));
  const lines = GOODS.map((g) => {
    const sorted = [...all].sort((x, y) => x.m[g] - y.m[g] || x.s.id - y.s.id), lo = sorted[0], hi = sorted[sorted.length - 1];
    const dear = all.filter((x) => x.m[g] >= ECON.dear).length;
    return `${GOOD_NAMES[g]} (usually ${ECON.base[g]} gems): from ${gems(ECON.base[g] * lo.m[g])} in ${lo.s.name} to ${gems(ECON.base[g] * hi.m[g])} in ${hi.s.name}; high in ${dear} of ${all.length} places`;
  });
  const flows = o.flows ?? [], worth = flows.reduce((n, f) => n + f.n * ECON.base[f.g], 0);
  const shut = routesOf(o).filter((r) => r.shut).length, camps = routesOf(o).filter((r) => r.camp && !r.shut).length;
  return [
    `Prices today. ${lines.join('. ')}.`,
    `Trade last season: ${flows.length ? `${num(worth)} gems' worth of goods moved, in ${flows.length} loads between ${new Set(flows.flatMap((f) => [f.from, f.to])).size} places` : 'nothing moved'}. Of the ${routesOf(o).length} ways between settlements a road or two apart, ${shut ? `${shut} ${shut === 1 ? 'is' : 'are'} shut by war` : 'none is shut by war'} and ${camps ? `${camps} ${camps === 1 ? 'is' : 'are'} watched by a band of bandits` : 'none is watched by bandits'}.`,
  ];
}

const cell = (mult: number, g: Good): string => { const mark = priceMark(mult), s = gems(ECON.base[g] * mult); return mark === 'high' ? `**${s} ▲**` : mark === 'cheap' ? `${s} ▽` : s; };
/** The table of every settlement's prices, in markdown. */
function priceTable(o: Overworld): string[] {
  const L = ['| Place | What it is | Food | Ore | Wood | Luxuries | Last season it bought | Last season it sold |', '| --- | --- | --- | --- | --- | --- | --- | --- |'];
  const order = [...o.settlements].sort((x, y) => y.tier - x.tier || x.faction - y.faction || x.id - y.id);
  for (const s of order) {
    const m = multsOf(o, s);
    const sum = (col: number): string => GOODS.map((g) => ({ g, n: bookOf(s, g)?.[col] ?? 0 })).filter((x) => x.n >= 1).map((x) => `${num(x.n)} ${low(x.g)}`).join(', ') || 'nothing';
    L.push(`| **${s.name}**${s.home ? ' ⌂' : ''} | ${s.faction === FREE ? `free ${TIERS[s.tier].name}` : `${TIERS[s.tier].name} of ${realm(o, s.faction)}`}${isCapital(o, s) ? ' (capital)' : ''}, ${num(s.people)} people, ${GROUNDS[o.nodes[s.node].ground].name} | ${GOODS.map((g) => cell(m[g], g)).join(' | ')} | ${sum(BOUGHT)} | ${sum(SOLD)} |`);
  }
  return L;
}
/** How a world's prices stand on a day, in three lines of numbers (for the page's "later" parts and the builder). */
function spreadLines(o: Overworld): string[] {
  return GOODS.map((g) => {
    const m = o.settlements.map((s) => multsOf(o, s)[g]).sort((x, y) => x - y), at = (q: number): number => m[Math.min(m.length - 1, Math.floor(q * m.length))] ?? 1;
    const dear = m.filter((x) => x >= ECON.dear).length, cheap = m.filter((x) => x <= ECON.cheap).length;
    return `${GOOD_NAMES[g]}: lowest ${gems(ECON.base[g] * m[0])}, middle ${gems(ECON.base[g] * at(0.5))}, highest ${gems(ECON.base[g] * m[m.length - 1])} gems; high in ${dear} and cheap in ${cheap} of ${m.length} places`;
  });
}

/**
 * THE PRINTED PAGE OF A WORLD'S MARKETS (`npm run world:report` writes it beside the world's own page): every
 * settlement's four prices, each dear or cheap price with its reasons, the home and the capitals in full, what moved
 * along the roads last season, the shortages lately told, and the same markets some years on.
 */
export function marketReport(world: Overworld, later: number[] = [10, 25, 50]): string {
  const o = JSON.parse(JSON.stringify(world)) as Overworld; // (the world handed in is not touched)
  const L: string[] = [];
  L.push(`# The markets of world ${o.seed}`, '', `**${dateWords(o.day)}.** The same world as in \`world-${o.seed}.md\`, seen through what things cost. A price is worked out fresh each time it is asked, from what a place holds and what it wants: nothing is stored for it. The usual price of a unit is ${listed(GOODS.map((g) => `${ECON.base[g]} gems for ${low(g)}`))}; no price goes below ${ECON.floor} times that or above ${ECON.ceiling} times. ▲ marks a price that is HIGH (${ECON.dear} times the usual or more), ▽ one that is cheap (${ECON.cheap} times or less).`, '');
  L.push('## The markets today', '', ...marketSummary(o).map((x) => `- ${x}`), '');
  L.push('## Every settlement, and what a unit costs there', '', ...priceTable(o), '');
  const focus = [...o.settlements.filter((s) => s.home), ...o.settlements.filter((s) => isCapital(o, s))];
  L.push('## Three markets in full', '', 'Your home and the capitals: every price with what it is made of.', '');
  for (const s of focus) { L.push(`### ${s.name}${s.home ? ' (your home)' : ' (a capital)'}`, '', ...marketLines(o, s).map((x) => `- ${x}`), ''); }
  L.push('## Why prices are high', '', 'Every price that is high today, the highest first, with what the rules weighed.', '');
  const dear: { s: Settlement; g: Good; m: number }[] = [];
  for (const s of o.settlements) { const m = multsOf(o, s); for (const g of GOODS) if (m[g] >= ECON.dear) dear.push({ s, g, m: m[g] }); }
  dear.sort((x, y) => y.m - x.m || x.s.id - y.s.id);
  L.push(...(dear.length ? dear.map((d) => `- **${d.s.name}**, ${low(d.g)} at ${gems(ECON.base[d.g] * d.m)} gems (${d.m.toFixed(1)} times the usual): ${priceWhy(o, d.s, d.g)}.`) : ['- No price is high anywhere today.']), '');
  L.push('## What moved along the roads last season', '', 'Settlements a road or two apart swap what each finds cheap for what the other finds cheap, value for value. Trade moves goods and never makes any. Since Phase 3 the goods ride in caravans: they leave the seller\'s stores when the caravan leaves and reach the buyer when it arrives.', '');
  const flows = flowLines(o);
  L.push(...(flows.length ? flows.map((x) => `- ${x}.`) : ['- Nothing moved.']), '');
  // ON THE ROADS (Phase 3): this season's parties, looked at half way through it, when the carts are loaded
  const r = JSON.parse(JSON.stringify(world)) as Overworld, half = Math.min(nextSeason(r.day) - 0.5, r.day + CLOCK.seasonDays / 2);
  stepRoads(r, half, true);
  L.push('## On the roads', '', `**${dateWords(half)}**, half way through the season. A caravan is loaded by what its own town holds and by what it has HEARD of the other town's prices; there it trades by the true prices of that day, and it brings home what was not worth selling. A camp's band lies in wait on one road and takes half of each load it stops, by its strength against the guards'; never on a day a patrol walks that road.`, '');
  L.push(...roadLines(r, half).map((x) => `- ${x}`), '');
  const carts = caravanLines(r, half);
  L.push('### The caravans of this season', '', ...(carts.length ? carts.map((x) => `- ${x}.`) : ['- None.']), '');
  const news = roadNews(r, 12);
  L.push('### Robbed on the roads lately', '', ...(news.length ? news.map((x) => `- ${x}`) : ['- Nobody.']), '');
  L.push('## Shortages lately told', '', ...((o.notes ?? []).length ? [...(o.notes ?? [])].reverse().slice(0, 16).map((n) => `- ${seasonWords(n.day)}: ${noteWords(o, n)}`) : ['- None.']), '');
  L.push('## If nobody did anything: the same markets, later', '');
  for (const years of later) {
    advanceWorld(o, world.day + years * YEAR_DAYS);
    L.push(`### ${years} years on (${seasonWords(o.day)})`, '', ...spreadLines(o).map((x) => `- ${x}.`), ...marketSummary(o).slice(1).map((x) => `- ${x}`), '');
    const h = o.settlements.find((s) => s.home);
    if (h) L.push(`- Your home, ${h.name}: ${pricesLine(o, h)}`, '');
  }
  L.push('---', `For the builder: the numbers are \`ECON\` in \`src/data/economy.ts\`, the rules \`src/sim/economy.ts\`; all first guesses. How it works: \`docs/HOW_IT_WORKS.md\`, "Prices and trade".`);
  return L.join('\n');
}
