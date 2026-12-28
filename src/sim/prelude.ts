// THE FATE PRELUDE's rules (Phase 4 of the overworld, piece 7; the table: src/data/prelude.ts). Before the first
// life in a world begins, three cards of the life you led: each about a REAL person who lives at your home or a road
// from it, each with two answers and a SKIP. An answer gives one small thing (a point of Perception or Presence, or
// a few gems) and one real tie to that person (how he thinks of you, by `sway`; a debt is remembered with the lives
// you owe). Skipping gives nothing: the even start.
//
// Which cards, and about whom, is worked out from the world's seed and its people as they stand: nothing is drawn
// until it is asked for, and the same world deals the same cards. What was answered is kept with the world's people
// (`Cast.fate`), so a world is dealt its cards once.
//
// THE GAME OPENS IT, NOT THE RULES (`openPrelude`, by the scene, on a new life): a world made by a test, by the
// automated player or by the automated check begins as it always did.

import { FATE_PATTERNS, FATE_TIE_LINES, PRELUDE, type FateChoice, type FatePattern, type FateTie } from '../data/prelude';
import { POSTS } from '../data/people';
import { sway } from './acts';
import { fullName, type Cast, type Person } from './cast';
import { DEFEAT } from '../data/defeat';
import { roadsFrom, settlementAt, type Overworld } from './overworld';
import { PILLAR_NAMES, raisePillar } from './pillars';
import type { Player, World } from './types';

/** What a world remembers of its prelude: the day it was dealt, and each card answered (the pattern, which answer, about whom). */
export interface Fate { day: number; picks: { card: string; pick: number; who: number; tie: FateTie }[]; at?: number; said?: string } // at, said: the card in hand and what the last answer came to, while the screen is up (never kept by a load)

const mix = (a: number, b: number): number => { let x = (Math.imul(a ^ 0x9e3779b1, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35)) >>> 0; x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d) >>> 0; return (x ^ (x >>> 12)) >>> 0; };

/** One card as it is dealt: its pattern, and the person it is about. */
interface Dealt { pattern: FatePattern; who: Person }

/** The people a card can be about: the living with a name, at your home or within a road of it, home first. */
function nearPeople(o: Overworld, c: Cast): Person[] {
  const near = new Map<number, number>([[o.home, 0]]);
  if (PRELUDE.roads >= 1 && o.nodes[o.home]) for (const n of roadsFrom(o, o.home)) if (!near.has(n)) near.set(n, 1);
  return c.people.filter((p) => near.has(p.node) && !!settlementAt(o, p.node)).sort((a, b) => near.get(a.node)! - near.get(b.node)! || a.id - b.id);
}
/** The cards of this world, in order: three patterns by the world's seed, each about a different person (a pattern nobody near fits is passed over). */
export function dealt(o: Overworld): Dealt[] {
  const c = o.cast;
  if (!c) return [];
  const people = nearPeople(o, c), used = new Set<number>(), out: Dealt[] = [];
  const order = FATE_PATTERNS.map((p, i) => ({ p, k: mix(o.seed, i * 7919 + 13) })).sort((a, b) => a.k - b.k || a.p.id.localeCompare(b.p.id)).map((x) => x.p);
  for (const pattern of order) {
    if (out.length >= PRELUDE.cards) break;
    let who: Person | undefined;
    for (const post of pattern.who) { who = people.find((p) => !used.has(p.id) && (post === '' || p.post?.k === post)); if (who) break; }
    if (!who) continue;
    used.add(who.id);
    out.push({ pattern, who });
  }
  return out;
}

/** Is this world's prelude still to be dealt? (Never in the test room; never twice.) */
export const preludeDue = (w: World): boolean => !w.test && w.status === 'playing' && !!w.overworld.cast && !w.overworld.cast.fate && dealt(w.overworld).length > 0;

/** THE GAME OPENS THE PRELUDE on a new life: the party reads its first card. */
export function openPrelude(w: World): boolean {
  if (!preludeDue(w)) return false;
  w.overworld.cast!.fate = { day: Math.floor(w.overworld.day), picks: [], at: 0 };
  for (const p of w.players) p.menu = { kind: 'prelude', propId: -1 };
  return true;
}

const fill = (t: string, o: Overworld, who: Person): string => {
  const s = settlementAt(o, who.node), post = who.post ? POSTS[who.post.k]?.name ?? 'one' : 'one';
  return t.split('{who}').join(fullName(who)).split('{post}').join(post).split('{place}').join(s?.name ?? 'your home')
    .split('{he}').join(who.sex ? 'she' : 'he').split('{him}').join(who.sex ? 'her' : 'him').split('{his}').join(who.sex ? 'her' : 'his');
};
const gainWords = (ch: FateChoice): string => (ch.per ? `+1 ${PILLAR_NAMES.per}` : ch.pre ? `+1 ${PILLAR_NAMES.pre}` : `+${ch.gems ?? 0} gems`);
const TIE_WORDS: Record<FateTie, string> = { friend: 'a friend in', mentor: 'a mentor in', grudge: 'a grudge held by', debt: 'a debt to' };

/** What the screen shows: the card in hand (or what the last answer came to), and which of how many. */
export interface PreludeView { n: number; of: number; title: string; text: string; rows: { label: string; hint: string }[]; told?: string }
export function preludeView(w: World): PreludeView | null {
  const o = w.overworld, f = o.cast?.fate;
  if (!f || f.at === undefined) return null;
  const cards = dealt(o), d = cards[f.at];
  if (!d) return null;
  return {
    n: f.at + 1, of: cards.length, title: d.pattern.title, text: fill(d.pattern.text, o, d.who),
    ...(f.said ? { told: f.said } : {}),
    rows: d.pattern.choices.map((ch) => ({ label: fill(ch.label, o, d.who), hint: `${gainWords(ch)}, and ${TIE_WORDS[ch.tie]} ${fullName(d.who)}` })),
  };
}

/** The prelude is over: the screen closes, and the life begins. */
function close(w: World): void {
  const f = w.overworld.cast?.fate;
  if (f) { delete f.at; delete f.said; }
  for (const p of w.players) if (p.menu?.kind === 'prelude') p.menu = null;
  w.events.push({ type: 'save' });
}
/**
 * AN ANSWER TO THE CARD IN HAND: 0 or 1 its choices, -1 skip this card, -2 skip all that is left.
 * A choice gives its one thing to the one who answered, and its tie to the card's person.
 */
export function answerPrelude(w: World, p: Player, pick: number): void {
  const o = w.overworld, c = o.cast, f = c?.fate;
  if (!c || !f || f.at === undefined || p.menu?.kind !== 'prelude') return;
  if (pick === -2) { close(w); return; }
  const cards = dealt(o), d = cards[f.at], ch = d && (pick === 0 || pick === 1) ? d.pattern.choices[pick] : undefined;
  if (d && ch) {
    if (ch.per) raisePillar(w.run, 'per', 1);
    if (ch.pre) raisePillar(w.run, 'pre', 1);
    if (ch.gems) p.gems += ch.gems;
    const t = PRELUDE.ties[ch.tie];
    sway(o, c, d.who, { trust: t.trust, aff: t.aff, fear: t.fear }, { k: 'fate' }, true);
    if (ch.tie === 'debt') c.owed = [...(c.owed ?? []), { id: d.who.id, name: fullName(d.who), day: Math.floor(o.day) }].slice(-DEFEAT.rescue.owed);
    f.picks.push({ card: d.pattern.id, pick, who: d.who.id, tie: ch.tie });
    f.said = fill(ch.told, o, d.who);
    w.events.push({ type: 'notice', text: f.said, color: 0xffd9a0 });
  } else delete f.said;
  f.at += 1;
  if (f.at >= cards.length) close(w);
}

/** What a person's page says of a tie the prelude made with him, or ''. */
export function fateLine(o: Overworld, p: Person): string {
  const t = o.cast?.fate?.picks.find((x) => x.who === p.id);
  return t ? `${p.sex ? 'She' : 'He'} ${FATE_TIE_LINES[t.tie]}.` : '';
}

/** A loaded world's prelude is made sound: its answers are about people who are (or were) of this world, and a card left in hand is closed (the screen is not opened by a load). */
export function cleanPrelude(o: Overworld): void {
  const c = o.cast as (Cast & { fate?: unknown }) | undefined;
  if (!c || c.fate === undefined) return;
  const f = c.fate as Fate;
  if (!f || typeof f !== 'object' || typeof f.day !== 'number' || !Number.isFinite(f.day) || !Array.isArray(f.picks)) { delete c.fate; return; }
  const ties: FateTie[] = ['friend', 'mentor', 'grudge', 'debt'];
  c.fate = { day: f.day, picks: f.picks.filter((x) => x && typeof x.card === 'string' && (x.pick === 0 || x.pick === 1) && typeof x.who === 'number' && ties.includes(x.tie)).slice(0, PRELUDE.cards).map((x) => ({ card: x.card, pick: x.pick, who: x.who, tie: x.tie })) };
}
