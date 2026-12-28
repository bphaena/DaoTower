// KIN AND TIES (Phase 4 of the overworld, piece 1). Who is whose family, and who is tied to whom.
//
// THE OWNER'S TWO LAWS HERE:
//  - Kin are light links, `{ id, r }` (archive N141, fix 4): spouse, parent, child, concubine. Both ends always agree.
//  - "20 total ties per person (`kin` + social, strictly O(N), zero N x N all-pairs loops)" (archive N149). A person's
//    kin and ties together are never more than PEOPLE.ties; kin come first, and the weakest tie gives way to a new
//    one. Nothing in the game ever weighs every person against every other: a person is weighed only against the
//    few of his own place, or along the ties he already has. `WEIGHED` counts every such weighing, and a test holds
//    a season's count under PEOPLE.ties a person (tests/people.test.ts).
//
// Kin are made and unmade only by the six changes (src/sim/acts.ts), which call these.

import { type KinRole, PEOPLE, TIES, type TieKind } from '../data/people';
import type { Cast, Kin, Person, Tie } from './cast';

/** How many times one person has been weighed against another since it was last set to nothing (a test reads it). */
export const WEIGHED = { n: 0 };

/** What the other end of a kin link says. A concubine's lord is her spouse; she is his concubine. */
export const KIN_BACK: Record<KinRole, KinRole> = { spouse: 'spouse', parent: 'child', child: 'parent', concubine: 'spouse' };
/** Do two links, one from each end, agree? */
export const kinAgree = (mine: KinRole, theirs: KinRole): boolean => KIN_BACK[mine] === theirs || KIN_BACK[theirs] === mine;

export const kinIds = (p: Person, r?: KinRole): number[] => p.kin.filter((k) => !r || k.r === r).map((k) => k.id);
export const isKin = (p: Person, id: number): boolean => p.kin.some((k) => k.id === id);
/** Is he wed (a spouse who is not his concubine's lord counts; a concubine is wed to her lord)? */
export const wedTo = (p: Person): number | undefined => p.kin.find((k) => k.r === 'spouse')?.id;
export const tieTo = (p: Person, id: number, k?: TieKind): Tie | undefined => p.ties.find((t) => t.id === id && (!k || t.k === k));
export const linksOf = (p: Person): number => p.kin.length + p.ties.length;

/** The ties that never give way and never fade: a master, a patron, and a grudge over the dead. */
const held = (t: Tie): boolean => t.k === 'master' || t.k === 'patron' || t.over !== undefined;
/** Room for one more link: the weakest tie that may give way is dropped (its other end too). False: he is all kin and held ties, and takes no more. */
function makeRoom(c: Cast | null, p: Person): boolean {
  if (linksOf(p) < PEOPLE.ties) return true;
  let at = -1;
  for (let i = 0; i < p.ties.length; i++) if (!held(p.ties[i]) && (at < 0 || p.ties[i].v < p.ties[at].v)) at = i;
  if (at < 0) return false;
  const gone = p.ties.splice(at, 1)[0], back = TIES[gone.k].back;
  if (c && back) { const other = c.people.find((x) => x.id === gone.id); if (other) other.ties = other.ties.filter((t) => !(t.id === p.id && t.k === back)); }
  return true;
}

/**
 * Two people become kin: `r` is what `b` is to `a` (b is a's spouse, a's parent, a's child, a's concubine). Both ends
 * are written, or neither (one of them has no room: only a person of twenty kin). The dead can be kin (a late
 * father): their end is written too while they are still in the cast.
 */
export function makeKin(c: Cast | null, a: Person, b: Person, r: KinRole): boolean {
  if (a.id === b.id || isKin(a, b.id)) return false;
  WEIGHED.n++;
  if (!makeRoom(c, a) || !makeRoom(c, b)) return false;
  a.kin.push({ id: b.id, r });
  b.kin.push({ id: a.id, r: KIN_BACK[r] });
  return true;
}
/** A living person's parent is a gravestone (the lineage pass: a king's named father). The stone holds no end. */
export function makeForebear(p: Person, stone: number): boolean {
  if (isKin(p, stone) || !makeRoom(null, p)) return false;
  p.kin.push({ id: stone, r: 'parent' });
  return true;
}
/** A kin link is cut at both ends (a concubine put aside; a marriage ended by the six changes). */
export function cutKin(a: Person, b: Person): void {
  a.kin = a.kin.filter((k: Kin) => k.id !== b.id);
  b.kin = b.kin.filter((k: Kin) => k.id !== a.id);
}

/**
 * A tie is made, or one that is there is made stronger: from `a` to `id`, of this kind and strength. `b`: the other
 * person, if the tie is held from both ends (a rival's rival) and he is at hand; the party (id 0) and the dead hold
 * no end. False: no room.
 */
export function makeTie(c: Cast | null, a: Person, id: number, k: TieKind, v: number, day: number, b?: Person | null, over?: number): boolean {
  if (a.id === id) return false;
  WEIGHED.n++;
  const set = (p: Person, to: number, kind: TieKind): boolean => {
    const had = p.ties.find((t) => t.id === to && t.k === kind && t.over === over);
    if (had) { had.v = Math.max(had.v, Math.min(PEOPLE.tieMost, Math.round(v))); had.day = day; return true; }
    if (!makeRoom(c, p)) return false;
    const t: Tie = { id: to, k: kind, v: Math.max(1, Math.min(PEOPLE.tieMost, Math.round(v))), day };
    if (over !== undefined) t.over = over;
    p.ties.push(t);
    return true;
  };
  if (!set(a, id, k)) return false;
  const back = TIES[k].back;
  if (b && back) set(b, a.id, back);
  return true;
}
/** A tie is cut (from `a`'s end, and the other's if he is at hand). */
export function cutTie(a: Person, id: number, k: TieKind, b?: Person | null): void {
  a.ties = a.ties.filter((t) => !(t.id === id && t.k === k));
  const back = TIES[k].back;
  if (b && back) b.ties = b.ties.filter((t) => !(t.id === a.id && t.k === back));
}
/** A year has gone by: the ties that are not kept up fade, and one faded to nothing is gone. (Each person's own list: never a pair.) */
export function fadeTies(p: Person): void {
  if (!p.ties.length) return;
  let any = false;
  for (const t of p.ties) if (!held(t)) { t.v -= PEOPLE.tieFade; if (t.v <= 0) any = true; }
  if (any) p.ties = p.ties.filter((t) => t.v > 0);
}
/** Links to people nobody remembers any more are swept out (their stones were dropped): every person's own list, once. */
export function sweepLinks(c: Cast, known: (id: number) => boolean): void {
  for (const p of c.people) {
    if (p.kin.some((k) => !known(k.id))) p.kin = p.kin.filter((k) => known(k.id));
    if (p.ties.some((t) => t.id !== 0 && !known(t.id))) p.ties = p.ties.filter((t) => t.id === 0 || known(t.id));
  }
}
/** The ids of the dead somebody living still holds a grudge over (one walk of every person's own ties). */
export function mourned(c: Cast): Set<number> {
  const out = new Set<number>();
  for (const p of c.people) for (const t of p.ties) if (t.over !== undefined) out.add(t.over);
  return out;
}
/** What kin and ties are sound: each id once among kin, no link to himself, never more than the cap. (The cleaner and the tests.) */
export function soundLinks(p: Person): boolean {
  const seen = new Set<number>();
  for (const k of p.kin) { if (k.id === p.id || seen.has(k.id)) return false; seen.add(k.id); }
  return linksOf(p) <= PEOPLE.ties && p.ties.every((t) => t.id !== p.id && t.v >= 1 && t.v <= PEOPLE.tieMost);
}
