// THE WORLD SIM INSPECTOR, its words (the owner's standing rule B2, archive N111: a plain-English ticker, and a card
// for any settlement). It reads every layer of the overworld and writes to none. Its words go two ways: to the
// printed report (`npm run world:report`, scripts/world-report.mjs) and, from piece 3, to the inspector's screen in
// the game. A fact is stored as who did what to whom, where, when (src/sim/overworld.ts); its sentence is made here,
// each time it is shown.

import { BUILDINGS, CLOCK, EPITHET, GOODS, GOOD_NAMES, GRAPH, GROUNDS, PROTECTED, RULES, TIERS, TIER_MAX, WORLDGEN, YEAR_DAYS, type Good, type MarkKind } from '../data/overworld';
import { dateOf, dateWords, seasonWords } from './clock';
import { BANDITS, FREE, isBig, isKingdom, daysFrom, headsOf, holdingsOf, kingdomsOf, nameOf, roadsOf, settlementAt, settlementOf, roadsFrom, towerOf, wayBetween, type Fact, type Feud, type MapNode, type Overworld, type Ref, type Ruin, type Settlement, type Why, type WhyKind } from './overworld';
import { borders, heldByForce, isCapital, peopleCap, tensionParts } from './settlements';
import { marketLines, marketSummary, pricesLine } from './pricewords';
import { PartyName } from './founding';
import { advanceWorld, homeChoices, homeScore } from './worldgen';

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
  if (r.kind === 'party') return PartyName(o); // (by what the party has become in this world: src/sim/founding.ts)
  return nameOf(o, r.id);
}
const placeName = (o: Overworld, node: number | null): string => (node === null ? 'nowhere' : `the ${o.nodes[node]?.name ?? 'lost place'}`);

const times = (n: number): string => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
/** Names in a row: "a", "a and b", "a, b and c". */
const listed = (names: string[]): string => (names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
const yearsWords = (n: number): string => (n === 1 ? 'a year' : `${n} years`);
const places = (n: number): string => (n === 0 ? 'no place' : n === 1 ? '1 place' : `${n} places`);
/** What a place's ground gives, as the thing people go there for. */
const GOOD_FOR: Record<Good, string> = { food: 'good farmland', ore: 'ore', wood: 'timber', lux: 'luxuries' };
/** Why people went hungry or left, after "after", "by" and the like are chosen by the sentence. */
const HUNGER: Partial<Record<WhyKind, string>> = {
  drought: 'in the drought', looted: 'after soldiers carried off its stores', bandits: 'with bandits on its road',
  poor: 'on ground too poor to feed its people', harvest: 'after a failed harvest', war: 'in the war', dwindled: 'as its people drifted away',
  blight: 'in the blight', monsters: 'when the beasts came', tide: 'when the beast tide came',
};
/** What weighed on a vassal, to follow "It was". */
const UNREST: Partial<Record<WhyKind, (w: Why) => string>> = {
  taken: (w) => `taken by force in Year ${w.y ?? '?'} and never won over`, far: (w) => `${w.n ?? 'many'} roads from its capital`,
  hungry: () => 'hungry', broken: () => 'without a Town Hall', war: () => 'worn down by the war',
  alone: (w) => `left without help when it was stormed in Year ${w.m ?? '?'}`,
};

/** One cause of the tension between the two kingdoms, in words, with a place to name where the rules kept one. */
function causeWords(o: Overworld, k: WhyKind, w: Why = { k }): string {
  switch (k) {
    case 'belt': return `both reaching for the rich belt${w.at !== undefined ? `, the ${o.nodes[w.at]?.name ?? 'lost place'} above all` : ''}`;
    case 'border': return `their lands touching${w.n ? ` on ${w.n === 1 ? 'one road' : `${w.n} roads`}` : ''}${w.s !== undefined && w.t !== undefined ? `, the newest between ${nameOf(o, w.s)} and ${nameOf(o, w.t)}` : ''}`;
    case 'vein': { const v = o.nodes.find((n) => n.mark?.kind === 'vein'); return v ? `both wanting the ${v.mark!.name} on the ${v.name}` : 'both wanting the same spirit vein'; }
    case 'defect': return 'a place that went over to the other side';
    case 'back': return `places that changed hands and were not given back${w.x !== undefined ? ` (${nameOf(o, w.x)}${(w.m ?? 1) > 1 ? ` and ${(w.m ?? 1) - 1} more` : ''})` : ''}`;
    case 'near': return 'only wild ground between their outposts';
    case 'split': return 'one crown broken in two by a succession crisis';
    default: return 'old rivalry: two crowns in one land';
  }
}
/** What the tension between two kingdoms is made of right now, and what feeds it: for two at peace. */
export function tensionWords(o: Overworld, f: Feud): string {
  const b = borders(o, f.a, f.b), held = heldByForce(o, f.a, f.b), w: Why = { k: 'rivalry', n: b.contact, m: held.length };
  if (f.grudge?.defect) w.k2 = 'defect';
  if (b.pair) { w.s = b.pair[0]; w.t = b.pair[1]; }
  if (b.prize !== null) w.at = b.prize;
  if (held.length) w.x = held[0].id;
  const rates = tensionParts(o, f, b).filter((p) => p[1] > 0).sort((x, y) => y[1] - x[1]);
  const perYear = rates.reduce((n, p) => n + p[1], 0) * (YEAR_DAYS / CLOCK.seasonDays) * 100;
  const left = perYear > 0 ? Math.ceil(((1 - f.tension) * 100) / perYear) : Infinity;
  return `Tension ${Math.round(f.tension * 100)}% (at 100% it is war; no dice are thrown for it). It rises by about ${perYear.toFixed(1)}% a year, fed by: ${rates.map(([k, v]) => `${causeWords(o, k, w)} (+${(v * (YEAR_DAYS / CLOCK.seasonDays) * 100).toFixed(1)}%)`).join('; ')}. At this pace, war in about ${Number.isFinite(left) ? left : '?'} years.`;
}
/**
 * WHY a fact happened, as a sentence of its own, or '' where the rules wrote no reason down (owner, archive N117).
 * The reason was written by the rule that acted (src/sim/settlements.ts); here it only gets its words.
 */
export function whyWords(o: Overworld, f: Fact): string {
  const w = f.why;
  if (!w) return '';
  const who = refName(o, f.who), whom = refName(o, f.whom);
  switch (f.what) {
    case 'founded': if (w.k === 'charter') return `${w.s !== undefined ? nameOf(o, w.s) : 'A town of the kingdom'} sold the charter and sent ${num(w.n ?? 0)} settlers.`;
      if (w.k === 'own') return `${num(w.n ?? 0)} people followed them there, and no kingdom stands behind it.`;
      if (w.k === 'vein' && w.at !== undefined) return `${whom} was full, with ${num(w.n ?? 0)} people, and the ${o.nodes[w.at]?.mark?.name ?? 'spirit vein'} lies there.`;
      return `${whom} was full, with ${num(w.n ?? 0)} people, and the ground there promised ${GOOD_FOR[w.g ?? 'food']}.`;
    case 'grew': return w.k === 'tribute' ? `It grew on the tribute of the ${w.n} places that answer to it.` : `It grew on its ${GOOD_FOR[w.g ?? 'food']}.`;
    case 'shrank': case 'abandoned': return `Its people left ${HUNGER[w.k] ?? 'in hard times'}.`;
    case 'famine': return `It came ${HUNGER[w.k] ?? 'in hard times'}.`;
    case 'war': {
      const first = `After ${w.y ?? 0} years ${(f.n ?? 1) > 1 ? 'of peace' : 'as neighbours'}`;
      const parts = (w.parts ?? [[w.k, 100]]).map(([k, share]) => `${causeWords(o, k, w)} (${share}%)`);
      return `${first}. What set them against each other: ${parts.join('; ')}.`;
    }
    case 'truce': return `After ${w.y ?? 0} years of war, in which ${who} lost ${places(w.n ?? 0)} and ${whom} ${places(w.m ?? 0)}.`;
    case 'raided': case 'struck': case 'sacked': case 'took': {
      const came = w.k === 'claim' ? 'Its steward had refused their claim.' : w.k === 'back' ? `They came to win back what was theirs until Year ${w.y ?? '?'}.`
        : w.k === 'finish' ? 'They came to finish what they had begun.'
        : w.k === 'vein' ? `They came for the ${(w.at !== undefined ? o.nodes[w.at]?.mark?.name : undefined) ?? 'spirit vein'}.`
        : w.k === 'rich' ? `They came for the ${GOOD_FOR[w.g ?? 'food']} of the rich belt.`
        : w.k === 'weak' ? 'They came because it had no wall.' : 'It lay within their reach.';
      const march = `${w.host ? " It was the king's own host: the war had brought the kingdom nothing for a year and more." : ''}${w.far ? ' They had marched far to reach it.' : ''}`;
      if (f.what === 'raided') return `${came}${march}${(w.n ?? 0) > 0 ? ' Its wall kept them from the Town Hall.' : ''}`;
      const wall = (w.n ?? 0) > 0 ? 'Its wall did not hold' : w.k === 'weak' ? '' : 'It had no wall';
      const size = (w.m ?? 0) >= 1.5 ? `${who} has ${w.m} times its people` : '';
      const stood = wall && size ? ` ${wall}, and ${size}.` : wall || size ? ` ${wall || size}.` : '';
      const help = w.s !== undefined ? ` The soldiers of ${nameOf(o, w.s)} who came to its relief were beaten with it.` : w.alone ? ' No help came from its liege.' : '';
      return `${came}${march}${stood}${help}`;
    }
    case 'broke': case 'defected': {
      if (w.k === 'crisis') return `${cap(whom)} held ${w.n ?? 'many'} places, and ${who} lay ${w.m === 1 ? 'a road' : `${w.m ?? 'some'} roads`} from its capital; the land already had as many crowns as it bears, so it raised none of its own${w.y ? `; nothing had changed the map in ${w.y} years` : ''}.`;
      const one = UNREST[w.k]?.(w) ?? 'restless', two = w.k2 ? UNREST[w.k2]?.(w) : undefined;
      return `It was ${one}${two ? `, and ${two}` : ''}.`;
    }
    case 'swore': if (w.k === 'chose') return 'Its steward chose it.';
      return `${whom} has ${w.n} times its people${w.k2 === 'bandits' ? ', and there were bandits on its road' : w.k2 === 'hungry' ? ', and it was hungry' : w.k2 === 'war' ? ', and there was war' : ''}.`;
    case 'blight': return `It began where the fields feed the most mouths${w.y ? `, after ${w.y} years in which nothing had shaken the land` : ''}.`;
    case 'awakening': return w.y ? `Nothing had thinned them in ${w.y} quiet years.` : '';
    case 'tide': return w.y ? `It came after ${w.y} years in which nothing had shaken the land.` : '';
    case 'cleared': return w.k === 'hero' ? `They went in on foot and left none of its ${w.m ?? 'many'} bandits standing.` : w.name ? `${who} had ${num(w.n ?? 0)} people${w.x ? ` and ${w.x === 1 ? 'a barracks' : `${w.x} barracks`}` : ''}${w.t ? `, and the soldiers of ${w.t === 1 ? 'one other place' : `${w.t} other places`} of its realm marched with it` : ''}${w.far ? '; it had marched far to reach it' : ''}${w.y ? `; the stronghold had robbed the roads for ${w.y} years, and more marched on it for every one of them` : ''}; the stronghold held ${w.m ?? 'its'} bandits.` : '';
    case 'withered': return w.k === 'settled' ? 'A settlement stands on its ground now.' : 'Nobody was left within its reach to rob.';
    case 'proclaimed': return w.k === 'crisis'
      ? `${cap(o.factions[w.x ?? -1]?.name ?? 'the old kingdom')} held ${w.n ?? 'many'} places, and ${who} lay ${w.m === 1 ? 'a road' : `${w.m ?? 'some'} roads`} from its capital${w.y ? `; nothing had changed the map in ${w.y} years` : ''}.`
      : `It had grown into ${aTier(w.m ?? 0)} and answered to no kingdom; ${num(w.n ?? 0)} people stand behind it.`;
    case 'fell': return w.k === 'tired' ? `After ${yearsWords(w.y ?? 0)} of war it held ${w.n === 1 ? 'one place' : `${w.n ?? 'few'} places`} against its enemy's ${w.m ?? 'many'}, and had lost ${w.t === 1 ? 'one' : (w.t ?? 'some')} to it in that war.` : w.n ? 'What was left of it was too little to crown another capital against its conqueror.' : '';
    case 'annexed': return `${who} has ${w.m ?? 'many'} times its people, and it had no lord to call on.`;
    case 'claimed': return `${who} has ${w.m ?? 'many'} times its people.`;
    case 'stronghold': return w.m ? 'Every band of this land has had its lair by now: this is an old one, broken once and come back.' : '';
    case 'camp': return w.k === 'hunger' && w.s !== undefined ? `Hunger in ${nameOf(o, w.s)} drove people to the roads.` : w.k === 'war' ? 'The war left the roads unwatched.' : 'Nobody was watching that road.';
    case 'overrun': return `${w.name ? 'The stronghold' : 'The camp'} had grown to ${w.n} in ${w.y === 1 ? 'a year' : `${w.y ?? 0} years`}, and no army had marched on it; ${whom} had ${num(w.m ?? 0)} people.`;
    default: return '';
  }
}

/** One fact, in a sentence; and, unless `bare`, a second one that says why (where the rules wrote a reason down). */
export function factWords(o: Overworld, f: Fact, bare = false): string {
  const what = whatWords(o, f), why = bare ? '' : whyWords(o, f);
  return why ? `${what} ${why}` : what;
}
function whatWords(o: Overworld, f: Fact): string {
  const who = refName(o, f.who), whom = refName(o, f.whom), at = placeName(o, f.where);
  switch (f.what) {
    case 'founded': if (f.whom?.kind === 'party') return `A wandering cultivator founds ${who} on ${at}, ${f.why?.k === 'charter' ? `under a charter of ${o.factions[settlementOf(o, f.why.s ?? null)?.faction ?? -1]?.name ?? 'a kingdom'}` : 'answering to nobody'}.`;
      return f.whom ? `Settlers from ${whom} found ${who} on ${at}.` : `${who} is founded on ${at}.`;
    case 'grew': return `${who} grows into ${aTier(f.n ?? 0)}.`;
    case 'shrank': return `${who} shrinks to ${aTier(f.n ?? 0)}.`;
    case 'abandoned': return `${who} is abandoned. Its ruins stand on ${at}.`;
    case 'war': return f.why?.name ? `${cap(who)} declares war on ${whom}: ${f.why.name}, their ${nth(f.n ?? 1)}.` : `${cap(who)} declares war on ${whom}: their ${nth(f.n ?? 1)} war.`;
    case 'truce': return f.why?.name ? `${cap(f.why.name)} ends: ${who} and ${whom} make a truce.` : `${cap(who)} and ${whom} make a truce.`;
    case 'held': return f.who?.kind === 'place' ? `The outlaws of ${f.why?.name ?? `the camp on ${at}`} throw back the soldiers of ${whom} at their fire.` : f.whom?.kind === 'place' ? `${who} throws back the raiders of ${f.why?.name ?? `the bandit camp on ${whom}`} at its gate.` : f.why?.k === 'fought' ? `The defenders of ${who} break the host of ${whom} at its gate.` : f.why?.k === 'relief' && f.why.s !== undefined ? `Soldiers of ${nameOf(o, f.why.s)} march to the relief of ${who} and throw back the army of ${whom}.` : f.why?.k === 'walls' ? `The walls of ${who} hold off the assault of ${whom}.` : `${who} throws back the soldiers of ${whom}.`;
    case 'defected': return `${who} defects from ${o.factions[f.n ?? -1]?.name ?? 'its lords'} to ${o.factions[f.why?.x ?? -1]?.name ?? 'their rivals'}, under the wing of ${whom}.`;
    case 'stronghold': return `The bandits on ${at} have held it ${f.n} years: it is a stronghold now, ${f.why?.name ?? 'with a name'}.`;
    case 'blight': return `A blight takes the fields around ${who}: for ${f.n === 1 ? 'a year' : `${f.n} years`} the harvests rot within ${RULES.omens.blight.roads} roads of it${f.why?.hit?.length ? `, in ${listed(f.why.hit.map((id) => nameOf(o, id)))} too` : ''}.`;
    case 'awakening': return `The beasts of the ${(f.where !== null ? o.nodes[f.where]?.mark?.name : undefined) ?? 'deep'} come out: ${struckWords(o, f, RULES.omens.awakening.roads, RULES.omens.awakening.loss)}.`;
    case 'tide': return `A tide of beasts pours out of the Tower: ${struckWords(o, f, RULES.omens.tide.roads, RULES.omens.tide.loss)}.`;
    case 'raided': return `Soldiers of ${who} raid ${whom} and carry off its stores.`;
    case 'struck': return `Soldiers of ${who} storm ${whom} and set fire to its Town Hall: the ${nth(f.n ?? 1)} blow of the ${RULES.war.blows} that would fell it.`;
    case 'sacked': return `Soldiers of ${who} storm ${whom} once more: its Town Hall falls, and it is ${aTier(f.n ?? 0)} now.`;
    case 'took': return `${who} takes ${whom} from ${o.factions[f.n ?? -1]?.name ?? 'its lords'}.`;
    case 'broke': return f.why?.k === 'crisis'
      ? `A succession crisis splits ${whom}: ${who} breaks away${(f.n ?? 1) > 1 ? `, and ${(f.n ?? 1) - 1 === 1 ? 'one place follows' : `${(f.n ?? 1) - 1} places follow`} it` : ''}.`
      : `${who} breaks away from ${whom}.`;
    case 'swore': return `${who} swears itself to ${whom}.`;
    case 'claimed': return `${who} lays claim to ${whom} for ${o.factions[f.n ?? -1]?.name ?? 'its kingdom'}, and waits a season for its steward's answer.`;
    case 'famine': return `There is famine in ${who}.`;
    case 'drought': return 'A year of drought: the harvests fail everywhere.';
    case 'rebuilt': return f.whom?.kind === 'party' ? `${whom} raises the fallen Town Hall of ${who} again, at once.` : `${who} raises its Town Hall again${f.whom ? `, with wood and ore from ${whom}` : ''}.`;
    case 'built': return `${whom} builds a ${f.why?.name ?? 'building'} in ${who}, and holds its deed.`;
    case 'camp': return `Bandits make a camp on ${at}.`;
    case 'robbed': return f.why?.name ? `The bandits of ${f.why.name}, on ${at}, rob ${whom}.` : `Bandits from ${at} rob ${whom}.`;
    case 'withered': return `${f.why?.name ? `${f.why.name}, the bandit stronghold on ${at}, is no more: its bandits drift away` : `The bandit camp on ${at} breaks up`}${f.n === undefined ? '' : f.n < 1 ? ', in its first year' : `, ${yearsWords(f.n)} after it was made`}.`;
    case 'proclaimed': return f.why?.k === 'crisis'
      ? `A succession crisis splits ${o.factions[f.why.x ?? -1]?.name ?? 'the kingdom'}: ${who} proclaims ${whom}${(f.n ?? 1) > 1 ? `, and ${(f.n ?? 1) - 1 === 1 ? 'one place follows' : `${(f.n ?? 1) - 1} places follow`} it` : ''}.`
      : `${who} proclaims itself the capital of a new kingdom: ${whom}${(f.n ?? 1) > 1 ? `, with ${(f.n ?? 1) - 1 === 1 ? 'one free place' : `${(f.n ?? 1) - 1} free places`} behind it` : ''}.`;
    case 'annexed': return `${who} marches into ${whom}, which had no lord, and claims it for ${o.factions[f.n ?? -1]?.name ?? 'its kingdom'}. No battle is fought.`;
    case 'cleared': return `${who} ${f.why?.name ? `storms ${f.why.name}, the bandit stronghold on ${at}` : `clears the bandit camp on ${at}`}${f.n === undefined ? '' : f.n < 1 ? ', in its first year' : `, ${f.n === 1 ? 'a year' : `${f.n} years`} after it was made`}.`;
    case 'overrun': return `${f.why?.name ? `The bandits of ${f.why.name}, the stronghold on the ${who},` : `Bandits from the camp on the ${who}`} overrun ${whom}. Its people flee, and its ruins stand on ${at}.`;
    case 'crowned': return `${who} becomes the capital of ${whom}.`;
    case 'fell': return f.whom && f.why?.k === 'tired'
      ? `${cap(who)} yields to ${whom}${f.why.name ? ` at the end of ${f.why.name}` : ''} and is no more${f.n ? `, ${yearsWords(f.n)} after it began` : ''}: ${f.why.n === 1 ? 'the one place it held is' : `the ${f.why.n ?? 'few'} places it held are`} the victor's now.`
      : f.whom
      ? `${cap(who)} falls to ${whom}${f.n ? `, ${yearsWords(f.n)} after it began` : ''}: its capital is taken${f.why?.n ? `, and the ${f.why.n === 1 ? 'one place' : `${f.why.n} places`} it still held ${f.why.n === 1 ? 'stands' : 'stand'} alone now` : ', and it holds no place any more'}.`
      : `${cap(who)} falls: it holds no place any more${f.n ? `, ${yearsWords(f.n)} after it began` : ''}.`;
    case 'home': return `${who} is where a new life begins.`;
  }
}
/** Whom a tide or an awakening struck, by name (owner, archive N124): those that lived, and those it emptied. */
function struckWords(o: Overworld, f: Fact, roads: number, loss: number): string {
  const w = f.why, pct = Math.round(loss * 100);
  if (!w?.hit) return `${w?.n === 1 ? 'the one place' : `the ${w?.n ?? 'few'} places`} within ${roads} roads lose ${pct}% of their people${f.n ? `, and ${f.n === 1 ? 'one is' : `${f.n} are`} emptied` : ''}`;
  const lived = w.hit.map((id) => nameOf(o, id)), gone = (w.gone ?? []).map((id) => nameOf(o, id));
  const first = lived.length ? `${listed(lived)}, within ${roads} roads, ${lived.length === 1 ? 'loses' : 'lose'} ${pct}% of ${lived.length === 1 ? 'its' : 'their'} people` : `every place within ${roads} roads is struck`;
  return `${first}${gone.length ? `, and ${listed(gone)} ${gone.length === 1 ? 'is' : 'are'} emptied` : ''}`;
}
/** The ticker: what happened from one day to another (after `from`, up to `to`), one line a fact, with its date. `bigOnly`: only what shaped the world. */
export function ticker(o: Overworld, from = -Infinity, to = Infinity, bigOnly = false): string[] {
  return o.chronicle.filter((f) => f.day > from && f.day <= to && (!bigOnly || isBig(f))).map((f) => `${seasonWords(f.day)}: ${factWords(o, f)}`);
}

const short = (o: Overworld, faction: number): string => (faction === FREE ? 'free' : faction === BANDITS ? 'bandits' : (o.factions[faction]?.name ?? '').replace(/^the /, '').replace(/ Kingdom$/, ''));
/** A kingdom's name in a word or two, for a small place on a screen: "Jade", "Loom Realm". */
export const realmShort = short;
/** A settlement in a few words: "Jade Court (city, Jade)". */
export const settlementWords = (o: Overworld, s: Settlement): string => `${s.name} (${TIERS[s.tier].name}, ${short(o, s.faction)})`;

/** The card of one settlement: everything about it, in lines. */
export function settlementCard(o: Overworld, s: Settlement, market: 'full' | 'line' = 'full'): string[] {
  const n = o.nodes[s.node], liege = settlementOf(o, s.liege), f = o.factions[s.faction];
  const lines = [
    `${s.name}${epithetOf(o, s) ? `, "${epithetOf(o, s)}"` : ''}: ${aTier(s.tier)} of ${f.name}${isCapital(o, s) ? ', its capital' : ''}${s.home ? ' (the home village)' : ''}`,
    `On ${placeName(o, s.node)} (${GROUNDS[n.ground].name}${n.belt ? ', in the rich belt' : ''}${n.mark ? `; ${markWords(n)}` : ''}). Founded ${seasonWords(s.founded)}.`,
    `People: ${num(s.people)} of ${num(peopleCap(o, s))} at most. ${s.hungry > 0 ? `HUNGRY for ${s.hungry} season${s.hungry > 1 ? 's' : ''}.` : 'Fed.'}`,
    `Stores: ${GOODS.map((g) => `${GOOD_NAMES[g]} ${num(s.stores[g])}`).join(', ')}.`,
    // (what a unit of each costs here today, and in full what each price is made of: Phase 2)
    ...(market === 'full' ? marketLines(o, s) : [pricesLine(o, s)]),
    `Town Hall: ${s.hall ? (s.blows?.length ? `standing, but struck ${times(s.blows.length)} in the last ${RULES.war.blowYears} years (it falls at ${RULES.war.blows})` : 'standing') : 'FALLEN, not yet raised again'}. Buildings (${s.buildings.length} of ${TIERS[s.tier].slots} slots): ${s.buildings.length ? s.buildings.map((b) => BUILDINGS[b].name).join(', ') : 'none'}.`,
    `${liege ? `Answers to ${liege.name}. Loyalty ${Math.round(s.loyalty * 100)}%.` : 'Answers to nobody.'}${s.lost ? ` Taken by force from ${o.factions[s.lost.from]?.name ?? 'its lords'} in Year ${dateOf(s.lost.day).year}.` : ''}`,
    `Roads: ${roadsOf(o, s.node).map((r) => `${settlementAt(o, r.to)?.name ?? o.nodes[r.to].name} ${days(r.days)}`).join(', ')}.`,
  ];
  if (s.home) lines.push(`Protected here, whatever happens: ${PROTECTED.filter((p) => p !== 'towerGate').map((p) => ({ towerGate: 'the Tower Gate', house: 'your House', storage: 'Storage' })[p]).join(', ')}.`, towerWords(o, s.node));
  const story = storyOf(o, s);
  if (story.length) lines.push(`Its story: ${story.join(' ')}`);
  const here = ruinsWords(n.ruins, s.name);
  if (here.length) lines.push(`${cap(here.join('; '))}.`);
  return lines;
}

/**
 * The name a settlement has earned (the owner, archive N119: "Dragon Well — 'The Thrice-Stormed Crossing'"): for the
 * storms it has lived through, the times its Town Hall was burnt, the beast tides that broke over it, or the armies it
 * has thrown back (owner, archive N124: a place that survived "multiple Town Hall burnings + relieved sieges + Beast
 * Tides" earns one). The heaviest of what it has borne names it. What earned it fades with living memory (EPITHET.fade).
 */
export function epithetOf(o: Overworld, s: Settlement): string {
  const noun = ({ plain: 'Plain', valley: 'Vale', crossing: 'Crossing', forest: 'Wood', ridge: 'Ridge', pass: 'Pass', marsh: 'Fen' } as Record<string, string>)[o.nodes[s.node].ground] ?? 'Place';
  const storms = s.storms ?? 0, stood = s.stood ?? 0, burnt = s.burnt ?? 0, scars = s.scars ?? 0;
  if (storms >= EPITHET.ever) return `the Ever-Besieged ${noun}`;
  if (storms >= EPITHET.oft) return `the Oft-Stormed ${noun}`;
  if (burnt >= EPITHET.burnt) return `the ${burnt === 2 ? 'Twice' : 'Oft'}-Burnt ${noun}`;
  if (storms >= EPITHET.thrice) return `the Thrice-Stormed ${noun}`;
  if (scars >= EPITHET.scarred) return `the Beast-Scarred ${noun}`;
  if (storms + scars >= EPITHET.unbowed && stood >= EPITHET.unbowed) return `the Unbowed ${noun}`;
  if (storms + scars + burnt >= EPITHET.tried) return `the Much-Tried ${noun}`;
  if (!storms && stood >= EPITHET.unbroken) return `the Unbroken ${noun}`;
  return '';
}
/** A landmark, with what it is. */
export function markWords(n: MapNode): string {
  if (n.mark?.kind === 'tower') return 'the Tower: many go in and few come back. Nobody settles at its foot, and its gate is never closed';
  const what: Record<MarkKind, string> = { tower: '', vein: 'a spirit vein of the purest ore', peak: 'a peak where the qi is dense', deep: 'a breeding ground of beasts: nobody settles it', temple: 'a ruin older than both kingdoms: nobody settles it', sect: 'the seat of a small sect: no kingdom settles it, and no bandit camps there' };
  return n.mark ? `the ${n.mark.name}, ${what[n.mark.kind]}` : '';
}
/** Where the Tower stands, as seen from a place: how far it is by road, and the way there. */
export function towerWords(o: Overworld, from: number): string {
  const tower = towerOf(o);
  if (tower < 0) return '';
  const way = wayBetween(o, from, tower), d = daysFrom(o, tower)[from];
  const via = way.slice(1, -1).map((id) => settlementAt(o, id)?.name ?? `the ${o.nodes[id].name}`);
  return `The Tower stands on the ${o.nodes[tower].name}, in the middle of the map: ${way.length - 1 === 1 ? 'one road' : `${way.length - 1} roads`} and ${days(d)} from here${via.length ? `, by way of ${via.join(', ')}` : ''}. Its gate is never closed.`;
}
/** A settlement's own story: the newest things that shaped it, a sentence each with its year and its reason. */
export function storyOf(o: Overworld, s: Settlement, most = 4): string[] {
  const mine = (r: Ref | null): boolean => r?.kind === 'settlement' && r.id === s.id;
  // (a tide, an awakening or a blight that struck it is part of its story too: owner, archive N124)
  return o.chronicle.filter((f) => isBig(f) && f.what !== 'home' && (mine(f.who) || mine(f.whom) || !!f.why?.hit?.includes(s.id))).slice(-most).map((f) => `Year ${dateOf(f.day).year}: ${factWords(o, f)}`);
}
/**
 * What the past has left on a place, in words. A place that was abandoned leaves ruins, told with what emptied it; a
 * Town Hall that fell and was raised again is told once, with every time it fell and who felled it (the owner, archive
 * N117, on "a burnt quarter of Dragon Well (sacked in Year 94); a burnt quarter of Dragon Well (sacked in Year
 * 119)": "This doesn't read very interestingly"). `standing`: the name of the settlement that stands there now.
 */
export function ruinsWords(ruins: readonly Ruin[], standing = ''): string[] {
  const out: string[] = [], year = (r: Ruin): string => `Year ${dateOf(r.day).year}`;
  const ends: Partial<Record<WhyKind, string>> = { drought: 'emptied by the drought', looted: 'emptied after soldiers stripped it', bandits: 'overrun by bandits', monsters: 'emptied by the beasts of the deep', tide: 'emptied by a beast tide from the Tower', blight: 'emptied by the blight', poor: 'on ground that could not feed it', harvest: 'emptied by a failed harvest', war: 'emptied by the war', dwindled: 'left by its last people' };
  for (const r of ruins) if (r.why !== 'sacked') out.push(`the ruins of ${r.name}, ${r.cause === 'bandits' && r.by ? `overrun by the bandits of ${r.by}` : ((r.cause && ends[r.cause]) ?? 'abandoned')} in ${year(r)}`);
  for (const name of [...new Set(ruins.filter((r) => r.why === 'sacked').map((r) => r.name))]) {
    const falls = ruins.filter((r) => r.why === 'sacked' && r.name === name);
    const whens = falls.map((r) => `in ${year(r)}${r.by ? ` by ${r.by}` : ''}`);
    out.push(`${name === standing ? 'its' : `${name}'s`} Town Hall has been burnt to the ground ${times(falls.length)}, ${whens.length > 1 ? `${whens.slice(0, -1).join(', ')} and ${whens[whens.length - 1]}` : whens[0]}`);
  }
  return out;
}

const capOf = (o: Overworld, k: number): Settlement | undefined => settlementOf(o, o.factions[k].capital);
/** The state of the world in a few lines: each realm, and whether there is war. */
export function worldLines(o: Overworld): string[] {
  const out: string[] = [];
  for (const k of o.factions.filter((x) => x.kind === 'kingdom').map((x) => x.id)) {
    const f = o.factions[k], c = settlementOf(o, f.capital), mine = holdingsOf(o, k);
    if (!c) { out.push(`${cap(f.name)} has fallen${f.fell !== undefined ? `, in Year ${dateOf(f.fell).year}` : ''}.`); continue; }
    const tiers = [4, 3, 2, 1].map((t) => { const n = mine.filter((s) => s.tier === t).length; return n ? `${n} ${t === 4 ? (n > 1 ? 'cities' : 'city') : TIERS[t].name + (n > 1 ? 's' : '')}` : ''; }).filter(Boolean).join(', ');
    out.push(`${cap(f.name)}${f.since ? ` (proclaimed in Year ${dateOf(f.since).year})` : ''}: capital ${c.name}; ${mine.length} places (${tiers}); ${num(headsOf(o, k))} people.`);
  }
  if (o.risen || o.fallen) out.push(`Since Year 1, ${o.risen ?? 0} ${(o.risen ?? 0) === 1 ? 'kingdom has' : 'kingdoms have'} been proclaimed and ${o.fallen ?? 0} ${(o.fallen ?? 0) === 1 ? 'has' : 'have'} fallen.`);
  const free = holdingsOf(o, FREE);
  out.push(free.length ? `Free settlements: ${free.map((s) => `${s.name} (${TIERS[s.tier].name})`).join(', ')}; ${num(headsOf(o, FREE))} people.` : 'No free settlements.');
  const tower = towerOf(o);
  if (tower >= 0) {
    const d = daysFrom(o, tower), tides = o.chronicle.filter((f) => f.what === 'tide');
    const rim = o.nodes.filter((n) => roadsFrom(o, tower)[n.id] <= RULES.omens.tide.roads && n.ruins.some((r) => r.cause === 'tide')).length;
    out.push(`The Tower stands on the ${o.nodes[tower].name}, in the middle of the map${kingdomsOf(o).length ? `: ${listed(kingdomsOf(o).map((k) => `${days(d[capOf(o, k)!.node])} from ${capOf(o, k)!.name}`))}` : ''}. ${tides.length ? `A tide of beasts last poured out of it in Year ${dateOf(tides[tides.length - 1].day).year}${rim ? `; ${rim === 1 ? 'one place' : `${rim} places`} near it ${rim === 1 ? 'holds' : 'hold'} the ruins of an outpost a tide emptied` : ''}.` : 'No tide of beasts has come out of it that anyone remembers.'}`);
  }
  const camps = o.nodes.filter((n) => n.camp);
  out.push(camps.length ? `Bandits: ${camps.map((n) => `${n.camp!.name ? `${n.camp!.name}, a stronghold on the ${n.name}${n.camp!.back ? ' (an old band, broken once and come back)' : ''}` : `a camp on the ${n.name}`} (${n.camp!.size} strong, there since Year ${dateOf(n.camp!.since).year})`).join('; ')}.` : 'No bandit camps.');
  const ruins = o.nodes.flatMap((n) => ruinsWords(n.ruins.filter((r) => r.why !== 'sacked')).map((x) => `${x}, on the ${n.name}${settlementAt(o, n.id) ? ` (${settlementAt(o, n.id)!.name} stands there now)` : n.quiet !== undefined && n.quiet > o.day ? ` (nobody will settle there before Year ${dateOf(n.quiet).year})` : ' (still empty)'}`));
  out.push(ruins.length ? `Ruins: ${ruins.join('; ')}.` : 'No ruins of places that were abandoned.');
  const marks = o.nodes.filter((n) => n.mark && n.mark.kind !== 'tower');
  if (marks.length) out.push(`Landmarks: ${marks.map((n) => `${markWords(n)}, on the ${n.name}${settlementAt(o, n.id) ? ` (held by ${settlementAt(o, n.id)!.name})` : ''}`).join('; ')}.`);
  // how every two kingdoms stand: the wars first
  const pairs = [...o.feuds].sort((x, y) => (x.warSince === null ? 1 : 0) - (y.warSince === null ? 1 : 0) || x.a - y.a || x.b - y.b);
  for (const f of pairs) {
    const both = `${cap(o.factions[f.a].name)} and ${o.factions[f.b].name}`;
    out.push(f.warSince !== null ? `${both} are AT WAR, since ${seasonWords(f.warSince)}: ${f.warName ? `${f.warName}, their ${nth(f.wars)}` : `their ${nth(f.wars)} war`}.` : `${both} are at peace. They have fought ${f.wars} war${f.wars === 1 ? '' : 's'}. ${tensionWords(o, f)}`);
  }
  if (kingdomsOf(o).length === 1) out.push(`${cap(o.factions[kingdomsOf(o)[0]].name)} stands alone: no other kingdom is left to make war on it.`);
  if (!kingdomsOf(o).length) out.push('No kingdom stands.');
  out.push(...marketSummary(o));
  return out;
}

/** The map as a table of words, row by row as the places lie from north to south and west to east. */
function mapTable(o: Overworld): string[] {
  const cols = Math.round(Math.max(...o.nodes.map((n) => n.x)) / 200 + 0.5), rows = o.nodes.length / cols;
  const cell = (id: number): string => {
    const n = o.nodes[id], s = settlementAt(o, id);
    const marks = `${n.belt ? ' ◆' : ''}${n.camp ? ' ☠' : ''}${n.ruins.some((r) => r.why === 'abandoned') ? ' ▒' : ''}${n.mark?.kind === 'tower' ? '<br>**▲ THE TOWER**' : n.mark ? ` ✦<br>*${n.mark.name}*` : ''}`;
    return s ? `**${s.name}**${s.home ? ' ⌂' : ''}<br>${TIERS[s.tier].name}, ${short(o, s.faction)}${marks}` : `${n.name}<br>*wild ${GROUNDS[n.ground].name}*${marks}`;
  };
  const out = [`| ${Array.from({ length: cols }, (_, c) => (c === 0 ? 'West' : c === cols - 1 ? 'East' : ' ')).join(' | ')} |`, `|${' --- |'.repeat(cols)}`];
  for (let r = 0; r < rows; r++) out.push(`| ${Array.from({ length: cols }, (_, c) => cell(r * cols + c)).join(' | ')} |`);
  out.push('', '◆ in the rich belt between the kingdoms · ⌂ your home village · ▲ the Tower · ☠ bandits · ▒ ruins of an abandoned place · ✦ a landmark');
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
  const caps = kingdomsOf(o).map((k) => settlementOf(o, o.factions[k].capital)!);
  L.push(`# World ${o.seed}`, '', `**${dateWords(o.day)}.** This is the world as a new life finds it, after ${dateOf(o.born).year - 1} years of history that the game ran by its own rules.`, '');
  L.push('## The world today', '', ...worldLines(o).map((x) => `- ${x}`), '');
  L.push('## Where you start', '');
  const dH = daysFrom(o, home.node);
  L.push(`**${home.name}**, ${aTier(home.tier)} of ${o.factions[home.faction].name}, with ${num(home.people)} people, on ${placeName(o, home.node)} (${GROUNDS[o.nodes[home.node].ground].name}${o.nodes[home.node].belt ? ', in the rich belt between the kingdoms' : ''}).`);
  if (caps.length) {
    L.push(`It is ${listed(caps.map((c, i) => `${days(dH[c.node])} ${i === 0 ? 'by road ' : ''}from ${c.name}`))}.`);
    // why here: the most out-of-the-way settlement on the border (owner, archive N117)
    const H = WORLDGEN.home, fromHome = roadsFrom(o, home.node);
    const others = homeChoices(o).sort((x, y) => homeScore(o, y) - homeScore(o, x) || x.id - y.id);
    const rival = o.settlements.filter((s) => s.faction !== home.faction && isKingdom(o, s.faction)).sort((x, y) => fromHome[x.node] - fromHome[y.node] || x.id - y.id)[0];
    const far = rival ? fromHome[rival.node] : Infinity, other = rival ? rival.faction : -1;
    const row = Math.floor(home.node / GRAPH.cols), edge = row === 0 ? 'at the northern edge of the map' : row === GRAPH.rows - 1 ? 'at the southern edge of the map' : 'not at the edge of the map';
    const last = o.chronicle.filter((f) => f.whom?.kind === 'settlement' && f.whom.id === home.id && (f.what === 'struck' || f.what === 'sacked' || f.what === 'took')).pop();
    const quiet = !last ? 'no army has ever struck or taken it' : o.day - last.day > H.quietYears * YEAR_DAYS ? `no army has struck or taken it since Year ${dateOf(last.day).year}` : `an army was last here in Year ${dateOf(last.day).year}`;
    L.push(`**Why here:** of the ${others.length} places that could be home it is the most out of the way: ${edge}, ${roadsOf(o, home.node).length === 1 ? 'at the end of one road' : `${roadsOf(o, home.node).length} roads meet there`}, ${Number.isFinite(far) ? `${far} roads from the nearest place of ${o.factions[other].name} (an army marches ${RULES.war.reach})` : 'with no kingdom for an enemy'}, and ${quiet}. (Its score ${homeScore(o, home).toFixed(1)}; the next: ${others.filter((s) => s !== home).slice(0, 3).map((s) => `${s.name} ${homeScore(o, s).toFixed(1)}`).join(', ') || 'none'}.)`);
  }
  L.push('Your House and Storage stand here. Nothing that happens to the place can take or empty them.', '', towerWords(o, home.node), '');
  L.push(...settlementCard(o, home, 'line').slice(2).filter((x) => !x.startsWith('The Tower stands')).map((x) => `- ${x}`), '', `What things cost, place by place, and why: \`world-${o.seed}-markets.md\`.`, '');
  L.push('## The map', '');
  if (picture) L.push(`![The map of world ${o.seed}](${picture})`, '', 'The same map as a table, west to east:', '');
  L.push(...mapTable(o), '');
  L.push('## Every place', '', '| Place | Ground | Who lives there | People | Food / Ore / Wood / Luxuries | Buildings | Roads |', '| --- | --- | --- | --- | --- | --- | --- |');
  for (const n of o.nodes) {
    const s = settlementAt(o, n.id);
    const roads = roadsOf(o, n.id).map((r) => `${settlementAt(o, r.to)?.name ?? o.nodes[r.to].name} ${r.days}d`).join(', ');
    const notes = `${n.mark ? ` ${cap(markWords(n))}.` : ''}${n.camp ? ` ${n.camp.name ? `${n.camp.name}, a bandit stronghold` : 'Bandit camp'}, ${n.camp.size} strong.` : ''}${n.ruins.length ? ` ${cap(ruinsWords(n.ruins, s?.name).join('; '))}.` : ''}`;
    L.push(s
      ? `| **${s.name}**${s.home ? ' ⌂' : ''}${epithetOf(o, s) ? `<br>*"${epithetOf(o, s)}"*` : ''} on ${n.name} | ${GROUNDS[n.ground].name}${n.belt ? ' ◆' : ''} | ${TIERS[s.tier].name} of ${short(o, s.faction)}${isCapital(o, s) ? ' (capital)' : ''}${s.hall ? '' : ', Town Hall broken'}${s.hungry ? ', hungry' : ''}.${notes} | ${num(s.people)} | ${GOODS.map((g) => num(s.stores[g])).join(' / ')} | ${s.buildings.map((b) => BUILDINGS[b].name).join(', ') || 'none'} | ${roads} |`
      : `| ${n.name} | ${GROUNDS[n.ground].name}${n.belt ? ' ◆' : ''} | nobody (wild).${notes} | | | | ${roads} |`);
  }
  L.push('', 'How rich each kind of ground is, and what each building does, is in `docs/HOW_IT_WORKS.md` ("The overworld").', '');
  L.push('## History', '', 'What shaped the world, year by year, and why: each reason was written down by the rule that acted, at the moment it acted (raids, robberies, famines and bandit camps are left out here; the newest of them are in the ticker below).', '');
  let year = 0;
  for (const f of o.chronicle) {
    if (!isBig(f) || f.what === 'home') continue;
    const y = dateOf(f.day).year;
    if (y !== year) { year = y; L.push(`- **Year ${y}.**`); }
    const why = whyWords(o, f);
    L.push(`  - ${factWords(o, f, true)}${why ? ` *${why}*` : ''}`);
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
  const touch = world.feuds.map((f) => { const b = borders(world, f.a, f.b); return `${realmShort(world, f.a)} and ${realmShort(world, f.b)}: ${b.contact} roads, ${b.near} wild places between, ${b.belt} belt places both reach`; }).join('; ') || 'nowhere';
  L.push('---', `For the builder: seed ${o.seed}; pre-run ${dateOf(world.born).year - 1} years (${Math.round(world.born / CLOCK.seasonDays)} seasons); ${world.settlements.length} settlements on ${world.nodes.length} places; ${world.edges.length} roads; where the kingdoms touch: ${touch}; saved size ${num(JSON.stringify(world).length / 1024)} KB.`);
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
    } else if (n.mark?.kind === 'tower') {
      // (the Tower: a tall dark shape, the one thing on the map that is nobody's)
      out.push(`<circle cx="${x}" cy="${y - 8}" r="30" fill="#7d6cff" opacity="0.18"/>`, `<polygon points="${x - 9},${y + 8} ${x - 6},${y - 30} ${x},${y - 40} ${x + 6},${y - 30} ${x + 9},${y + 8}" fill="#2c2440" stroke="#7d6cff" stroke-width="2"/>`);
      out.push(`<text x="${x}" y="${y + 24}" font-size="15" font-weight="bold" fill="#3a2c6a" text-anchor="middle" stroke="#f3ecd9" stroke-width="4" paint-order="stroke">THE TOWER</text>`);
      out.push(`<text x="${x}" y="${y + 38}" font-size="12" font-style="italic" fill="#6b5d44" text-anchor="middle" stroke="#f3ecd9" stroke-width="3" paint-order="stroke">${esc(n.name)} (${GROUNDS[n.ground].name})</text>`);
    } else {
      out.push(`<circle cx="${x}" cy="${y}" r="6" fill="#b9ad8f" stroke="#6b5d44"/>`);
      out.push(`<text x="${x}" y="${y + 21}" font-size="12" font-style="italic" fill="#6b5d44" text-anchor="middle" stroke="#f3ecd9" stroke-width="3" paint-order="stroke">${esc(n.name)} (${GROUNDS[n.ground].name})</text>`);
    }
    // (bandits over the place, a landmark over them: both centred, so a long name does not run into the next place)
    const high = s ? 9 + s.tier * 5 + 8 : 12;
    if (n.camp) out.push(`<text x="${x}" y="${y - high}" font-size="13" font-weight="bold" fill="#8b1a1a" text-anchor="middle" stroke="#f3ecd9" stroke-width="3" paint-order="stroke">${esc(n.camp.name ?? 'bandits')} ${n.camp.size}</text>`);
    if (n.mark && n.mark.kind !== 'tower') out.push(`<text x="${x}" y="${y - high - (n.camp ? 15 : 0)}" font-size="12" font-weight="bold" fill="#5a3a8a" text-anchor="middle" stroke="#f3ecd9" stroke-width="3" paint-order="stroke">✦ ${esc(n.mark.name)}</text>`);
    if (n.ruins.some((r) => r.why !== 'sacked')) out.push(`<text x="${x - (s ? 9 + s.tier * 5 : 6) - 6}" y="${y + 4}" font-size="12" fill="#555" text-anchor="end" stroke="#f3ecd9" stroke-width="3" paint-order="stroke">ruins</text>`);
  }
  // the key
  const ky = Math.round(H) - 38;
  let kx = 24;
  const key = (mark: string, words: string, w: number): void => { out.push(mark.replace(/KX/g, String(kx + 10)).replace(/KY/g, String(ky)), `<text x="${kx + 26}" y="${ky + 5}" font-size="13" fill="#2c2418">${esc(words)}</text>`); kx += w; };
  for (const k of [...kingdomsOf(o), FREE]) key(`<circle cx="KX" cy="KY" r="9" fill="${hex(o.factions[k].color)}" stroke="#2c2418" stroke-width="2"/>`, o.factions[k].name, 40 + o.factions[k].name.length * 7.2);
  key(`<rect x="${kx + 2}" y="${ky - 8}" width="16" height="16" fill="#ddd" stroke="#2c2418" stroke-width="2"/>`, 'a capital city', 130);
  key('<circle cx="KX" cy="KY" r="10" fill="none" stroke="#b8860b" stroke-width="4"/>', 'your home', 105);
  key(`<polygon points="${kx + 5},${ky + 9} ${kx + 7},${ky - 6} ${kx + 10},${ky - 11} ${kx + 13},${ky - 6} ${kx + 15},${ky + 9}" fill="#2c2440" stroke="#7d6cff" stroke-width="1.5"/>`, 'the Tower', 105);
  key('<circle cx="KX" cy="KY" r="11" fill="#e6d39a"/>', 'the rich belt', 120);
  out.push(`<text x="24" y="${ky + 28}" font-size="12" fill="#6b5d44">World ${o.seed}, ${esc(seasonWords(o.day))}. A bigger mark is a bigger place. A number on a road is the days it takes; a dotted road is a slow one. Red: bandits and how many (a name is a stronghold). ✦ a landmark.</text>`);
  out.push('</svg>');
  return out.join('\n');
}
