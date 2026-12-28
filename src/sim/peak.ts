// A LANDMARK, STOOD AT; AND THE SACRED PEAK (Reset Pass 1, piece 1A: docs/ACT1_RESET_PLAN.md).
//
// The owner's first deep playtest (archive N153): "Hermit Crag is confusing". A landmark was a picture with a name
// over it and nothing to press. Now E at any landmark opens a small page: its name, what kind of thing it is (the
// wiki's own words) and what it gives TODAY (MARK_GIVES: only what a rule really does).
//
// AT A SACRED PEAK (the Hermit Crag is one of its four names) you may SIT AND MEDITATE (the owner, archive N154):
// your strain is cleared, and what is left of being Broken is cut in half. Once a day (Fable's pick: `Run.sat` is the
// day last sat), and the halving shares its day with a bed's (src/sim/broken.ts).

import { PLAYER } from '../data/balance';
import type { MarkKind } from '../data/overworld';
import { MARK_GIVES, MARK_WORDS } from '../data/wiki';
import { ACTIONS } from './actions';
import { brokenWords, easeBroken, isBroken } from './broken';
import { dist } from './core';
import type { InteractTarget } from './interact';
import { restStrain } from './strain';
import type { Player, Prop, World } from './types';

/** Is this picture a landmark's? (It stands in a lot of its place: src/sim/nodes.ts.) */
export const isMark = (q: Prop): boolean => q.kind === 'building' && !!q.look?.startsWith('mark_') && q.look.slice(5) in MARK_WORDS;
const kindOf = (q: Prop): MarkKind => q.look!.slice(5) as MarkKind;

/** The landmark E would open, if the player stands at one. */
export function markTarget(w: World, p: Player): InteractTarget | null {
  let best: Prop | null = null, bd = PLAYER.interactRadius;
  for (const q of w.floor.props) {
    if (!isMark(q) || (q.node !== undefined && !(w.loc.kind === 'overworld' && w.loc.nodeId === q.node))) continue; // (on the land: from its own place's ground, as every thing is)
    const d = dist(p.x, p.y, q.x, q.y) - 20;
    if (d <= bd) { bd = d; best = q; }
  }
  if (!best) return null;
  const peak = kindOf(best) === 'peak';
  return { prop: best, label: `${(best.name ?? MARK_WORDS[kindOf(best)].name).toUpperCase()}: what is this place?`, note: peak ? 'A sacred peak: you may sit and meditate here' : MARK_WORDS[kindOf(best)].name };
}

/** E at a landmark: its page. */
export function openMark(w: World, p: Player, q: Prop): void {
  p.menu = { kind: 'mark', propId: q.id };
  w.events.push({ type: 'sound', name: 'menu' });
}

/** May the party sit today? '' if it may, or why not. */
export function sitBlock(w: World): string {
  return w.run.sat === Math.floor(w.overworld.day) ? 'You have sat here today. Come back tomorrow.' : '';
}

/** A landmark's page, for the screen. */
export interface MarkView { name: string; kind: string; color: number; what: string; gives: string; sit?: { block: string; broken: string } }
export function markView(w: World, p: Player): MarkView | null {
  const q = p.menu?.kind === 'mark' ? w.floor.props.find((x) => x.id === p.menu!.propId) : undefined;
  if (!q || !isMark(q)) return null;
  const k = kindOf(q), d = MARK_WORDS[k];
  return { name: q.name ?? d.name, kind: d.name, color: d.color, what: d.what, gives: MARK_GIVES[k], ...(k === 'peak' ? { sit: { block: sitBlock(w), broken: brokenWords(w) } } : {}) };
}

/** SIT AND MEDITATE at the sacred peak whose page is open. */
export function meditate(w: World, p: Player): boolean {
  const v = markView(w, p);
  if (!v?.sit || v.sit.block) { w.events.push({ type: 'sound', name: 'deny' }); return false; }
  w.run.sat = Math.floor(w.overworld.day);
  for (const q of w.players) if (!q.dead) restStrain(q);
  const was = isBroken(w), eased = easeBroken(w);
  w.events.push({ type: 'notice', text: eased ? `You sit until your breath is still. Your strain is gone, and you will be whole in ${brokenWords(w)}.` : was ? 'You sit until your breath is still. Your strain is gone. (Your hurts were eased once already today.)' : 'You sit until your breath is still. Your strain is gone.', color: 0xc8d4e8 }, { type: 'sound', name: 'buy' }, { type: 'save' });
  return true;
}
ACTIONS.meditate = (w, p) => { meditate(w, p); };
