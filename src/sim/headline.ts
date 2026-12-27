// THE HEADLINE (Phase 1 of the overworld, piece 4, step 8; the owner, archive N116, pillar 3, and N127: "A"): one line
// of news about a settlement, shown under its name as the party walks in, and gone with the name. It is made from
// what the world's chronicle already holds, told from the place's own side ("Sacked last summer by Amber Ford"), and
// from nothing else: no fact, no line. A thing that shaped the world stays news longer than a small one (HEADLINE in
// src/data/overworld.ts). With no news, a fallen Town Hall, a shortage or a war says how the place stands.
//
// You stand in the place, so this is the truth of the day, not word that came by road (the map's cues are that:
// src/sim/atlas.ts). Wild places and the Tower have no headline.

import { CLOCK, GOOD_NAMES, HEADLINE, TIERS } from '../data/overworld';
import { dateOf, seasonCount, seasonWords } from './clock';
import { isBig, isKingdom, nameOf, roadsFrom, settlementAt, type Fact, type Overworld, type Ref, type Settlement } from './overworld';
import type { World } from './types';
import { hostAlert } from './battle';
import { partyName } from './founding';

/** When a thing happened, as someone in the street would say it: "this spring", "last summer", "in Year 157". */
export function agoWords(now: number, day: number): string {
  const back = seasonCount(now) - seasonCount(day), d = dateOf(day), season = CLOCK.seasons[d.season].toLowerCase();
  return back <= 0 ? `this ${season}` : back <= CLOCK.seasons.length ? `last ${season}` : `in Year ${d.year}`;
}

const cap = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : s);
const aTier = (tier: number | undefined): string => `a ${TIERS[tier ?? 0]?.name ?? 'place'}`;

/** A fact told from this settlement's own side, or null if it is not this settlement's news. */
function told(o: Overworld, s: Settlement, f: Fact, when: string): string | null {
  const is = (r: Ref | null): boolean => !!r && r.kind === 'settlement' && r.id === s.id;
  const name = (r: Ref | null): string => (!r ? 'nobody' : r.kind === 'party' ? partyName(o) : r.kind === 'faction' ? (o.factions[r.id]?.name ?? 'a lost realm') : r.kind === 'place' ? `the ${o.nodes[r.id]?.name ?? 'lost place'}` : nameOf(o, r.id));
  const me = is(f.who), mine = is(f.whom), who = name(f.who), whom = name(f.whom), hit = !!f.why?.hit?.includes(s.id);
  switch (f.what) {
    case 'sacked': return mine ? `Sacked ${when} by ${who}: its Town Hall fell.` : me ? `Its soldiers sacked ${whom} ${when}.` : null;
    case 'struck': return mine ? `Stormed ${when} by ${who}: its Town Hall burned.` : me ? `Its soldiers stormed ${whom} ${when}.` : null;
    case 'raided': return mine ? `Raided ${when} by soldiers of ${who}.` : me ? `Its soldiers raided ${whom} ${when}.` : null;
    case 'took': return mine ? `Taken ${when} by ${who}.` : me ? `Its soldiers took ${whom} ${when}.` : null;
    case 'annexed': return mine ? `Claimed ${when} by ${who}, without a battle.` : me ? `It claimed ${whom} ${when}, without a battle.` : null;
    case 'robbed': return mine ? `Robbed ${when} by ${f.why?.name ? `the bandits of ${f.why.name}` : 'bandits'}.` : null;
    case 'held': return !me ? null : f.whom?.kind === 'place' ? `Threw back the raiders of ${f.why?.name ?? 'a bandit camp'} at its gate ${when}.` : f.why?.k === 'fought' ? `Broke the host of ${whom} at its gate ${when}.` : f.why?.k === 'relief' && f.why.s !== undefined ? `Saved ${when} from the army of ${whom} by soldiers of ${nameOf(o, f.why.s)}.` : `Threw back the army of ${whom} ${when}.`;
    case 'grew': return me ? `Grew into ${aTier(f.n)} ${when}.` : null;
    case 'shrank': return me ? `Shrank to ${aTier(f.n)} ${when}.` : null;
    case 'founded': return !me ? null : f.whom?.kind === 'party' ? `Founded ${when} by a wandering cultivator${f.why?.k === 'charter' ? ', under a charter' : ', answering to nobody'}.` : f.whom ? `Founded ${when} by settlers from ${whom}.` : `Founded ${when}.`;
    case 'claimed': return mine ? `Claimed ${when} by ${who}: the claim waits for its steward's answer.` : me ? `It laid claim to ${whom} ${when}.` : null;
    case 'rebuilt': return !me ? null : f.whom?.kind === 'party' ? `${cap(whom)} raised its Town Hall again ${when}.` : `Raised its Town Hall again ${when}.`;
    case 'built': return me ? `${cap(whom)} built a ${f.why?.name ?? 'building'} here ${when}.` : null;
    case 'famine': return me ? `There was famine here ${when}.` : null;
    case 'defected': return me ? `Went over to ${o.factions[f.why?.x ?? -1]?.name ?? 'another kingdom'} ${when}.` : null;
    case 'broke': return me ? `Broke away from ${whom} ${when}.` : null;
    case 'swore': return me ? `Swore itself to ${whom} ${when}.` : null;
    case 'crowned': return me ? `Became the capital of ${whom} ${when}.` : null;
    case 'proclaimed': return me ? `Proclaimed ${whom} ${when}, with itself as its capital.` : null;
    // (a camp the party broke on foot is the news of every settlement near it)
    case 'cleared': if (f.who?.kind === 'party') return f.where !== null && roadsFrom(o, s.node)[f.where] <= HEADLINE.near ? (f.why?.name ? `${cap(partyName(o))} broke ${f.why.name}, the bandit stronghold, ${when}.` : `${cap(partyName(o))} broke the bandit camp on its road ${when}.`) : null;
      return !me ? null : f.why?.name ? `Its soldiers stormed ${f.why.name}, the bandit stronghold, ${when}.` : `Its soldiers cleared a bandit camp ${when}.`;
    case 'blight': return me || hit ? `A blight took its fields ${when}.` : null;
    case 'awakening': return hit ? `Struck ${when} by the beasts of the ${(f.where !== null ? o.nodes[f.where]?.mark?.name : undefined) ?? 'deep'}.` : null;
    case 'tide': return hit ? `Struck ${when} by a tide of beasts out of the Tower.` : null;
    default: return null; // (a war, a truce, a drought, a bandit camp somewhere: not this place's own news)
  }
}

/**
 * The one line of news about the settlement in this place, or null: the freshest thing its chronicle tells of it (a
 * thing that shaped the world counts for longer), else how it stands (its Town Hall fallen; its kingdom at war).
 */
export function headlineOf(w: World, nodeId: number): string | null {
  const o = w.overworld, s = settlementAt(o, nodeId);
  if (!s) return null;
  const year = CLOCK.seasonDays * CLOCK.seasons.length;
  // a host on its way to it (the party's home, or a settlement it founded) is its news before anything else (src/sim/battle.ts)
  if (s.home || s.steward) {
    const h = hostAlert(o);
    if (h && h.s === s) { const d = Math.max(1, Math.ceil(h.days)); return `The host of ${h.by} is ${d} day${d === 1 ? '' : 's'} from its gate.`; }
  }
  // a claim that waits on the party's own settlement is its news before anything else, until it is answered (the owner, archive N130)
  if (s.steward && s.claim) {
    for (let i = o.chronicle.length - 1; i >= 0; i--) {
      const f = o.chronicle[i];
      if (f.what !== 'claimed' || f.whom?.kind !== 'settlement' || f.whom.id !== s.id) continue;
      const words = told(o, s, f, agoWords(o.day, f.day));
      if (words) return words;
      break;
    }
  }
  let best: string | null = null, top = 0;
  for (let i = o.chronicle.length - 1; i >= 0; i--) {
    const f = o.chronicle[i], age = (o.day - f.day) / year;
    if (age >= Math.max(HEADLINE.big, HEADLINE.small)) break; // (the chronicle is oldest first: nothing older is news)
    const score = (isBig(f) ? HEADLINE.big : HEADLINE.small) - age;
    if (score <= top) continue;
    const words = told(o, s, f, agoWords(o.day, f.day));
    if (words) { best = words; top = score; }
  }
  if (best) return best;
  if (!s.hall) return 'Its Town Hall lies fallen.';
  // A SHORTAGE YOU CAN SEE (Phase 2, piece 2): a place that has been told short of a good says so as you walk in
  // (the goods its market has told to be short and not yet eased: `Settlement.short`, the same that the world's
  // shortage notes tell of)
  const short = (s.short ?? []).map((g) => GOOD_NAMES[g].toLowerCase());
  if (short.length) { const all = short.length > 1 ? `${short.slice(0, -1).join(', ')} and ${short[short.length - 1]}` : short[0]; return `${all[0].toUpperCase()}${all.slice(1)} ${short.length > 1 || short[0] === 'luxuries' ? 'run' : 'runs'} short here.`; }
  if (isKingdom(o, s.faction)) {
    const wars = o.feuds.filter((f) => f.warSince !== null && (f.a === s.faction || f.b === s.faction)).sort((a, b) => b.warSince! - a.warSince!);
    if (wars.length) return `At war with ${o.factions[wars[0].a === s.faction ? wars[0].b : wars[0].a]?.name ?? 'a rival'} since ${seasonWords(wars[0].warSince!)}.`;
  }
  return null;
}
