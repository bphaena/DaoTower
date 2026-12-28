// WANTS THAT FIT THE ONE WHO HOLDS THEM (Reset Pass 1, piece 1A: docs/ACT1_RESET_PLAN.md).
//
// The owner's first deep playtest (archive N153): the Marshal of the Cinnabar Court "had want 'Wants to be rich'
// with greed -62 (open handed). Cross-check wants against sliders!" A person's wants, sliders and tags were three
// rolls that never looked at each other.
//
// - A WANT IS DRAWN BY WEIGHT (`drawWants`): a want his post makes likely is four times as heavy as another, and a
//   want that leans on a slider (WANT_LEANS: rich on greed, to command on boldness, to be safe on the lack of it, to
//   keep faith on honor) is heavier or lighter by that slider, from a fifth to nine fifths.
// - THE OPPOSITES CANNOT MEET (CONTRA, src/data/people.ts): a want it forbids weighs nothing.
// - WHAT WAS MADE BEFORE IS MENDED (`fitPerson`, `fitTraits`), with no dice: the want gives way to the slider, the
//   slider to the tag, the later of two tags to the earlier. Asked when a world is loaded, and after every draw.

import { CONTRA, SLIDERS, TAGS, WANTS, WANT_LEANS, type Slider, type Tag, type Want } from '../data/people';
import type { Rng } from './rng';

const sliderOf = (sl: readonly number[], s: Slider): number => sl[SLIDERS.indexOf(s)] ?? 0;

/** May one with these sliders and tags hold this want? */
export function wantFits(want: Want, sl: readonly number[], tags: readonly Tag[]): boolean {
  return !CONTRA.wants.some((r) => r.want === want && (r.tag !== undefined ? tags.includes(r.tag) : r.s !== undefined && (r.under !== undefined ? sliderOf(sl, r.s) < r.under : sliderOf(sl, r.s) > (r.over ?? 100))));
}
/** How heavy a want is in the draw (a whole number; 0: it cannot be held). */
export function wantWeight(want: Want, likely: readonly Want[], sl: readonly number[], tags: readonly Tag[]): number {
  if (!wantFits(want, sl, tags)) return 0;
  const lean = WANT_LEANS[want], by = lean ? Math.max(0.2, Math.min(1.8, 1 + (lean.sign * sliderOf(sl, lean.s)) / 100)) : 1;
  return Math.max(1, Math.round((likely.includes(want) ? 40 : 10) * by));
}
/** One or two wants, drawn by weight. */
export function drawWants(rng: Rng, likely: readonly Want[], sl: readonly number[], tags: readonly Tag[]): Want[] {
  const draw = (not?: Want): Want => {
    const ws = WANTS.map((k) => (k === not ? 0 : wantWeight(k, likely, sl, tags))), total = ws.reduce((a, b) => a + b, 0);
    let r = rng.int(0, Math.max(0, total - 1));
    for (let i = 0; i < ws.length; i++) { if (r < ws[i]) return WANTS[i]; r -= ws[i]; }
    return 'status'; // (never forbidden)
  };
  const first = draw();
  return rng.chance(0.6) ? [first, draw(first)] : [first];
}

/** May one with these tags take this tag too? */
export const tagFits = (tags: readonly Tag[], t: Tag): boolean => !CONTRA.tags.some(([a, b]) => (a === t && tags.includes(b)) || (b === t && tags.includes(a)));
/** A resident's tags, as bits: of two that cannot meet, the later is dropped. */
export function fitTraits(bits: number): number {
  for (const [a, b] of CONTRA.tags) { const ia = TAGS.indexOf(a), ib = TAGS.indexOf(b); if ((bits >> ia) & 1 && (bits >> ib) & 1) bits &= ~(1 << Math.max(ia, ib)); }
  return bits;
}

/**
 * A PERSON IS MADE TO FIT, with no dice. Of two tags that cannot meet the later goes; a slider gives way to a tag
 * (held at the tag's line); a want gives way to a slider or a tag, and if none is left he takes the first that fits,
 * of those his post makes likely and then of all. True if anything changed.
 */
export function fitPerson(p: { want: Want[]; sl: number[]; tags: Tag[] }, likely: readonly Want[] = []): boolean {
  let changed = false;
  for (const [a, b] of CONTRA.tags) if (p.tags.includes(a) && p.tags.includes(b)) { const later = TAGS.indexOf(a) > TAGS.indexOf(b) ? a : b; p.tags = p.tags.filter((t) => t !== later); changed = true; }
  for (const r of CONTRA.tagSliders) { const i = SLIDERS.indexOf(r.s); if (p.tags.includes(r.tag) && (p.sl[i] ?? 0) < r.under) { p.sl[i] = r.under; changed = true; } }
  const keep = p.want.filter((k) => wantFits(k, p.sl, p.tags));
  if (keep.length !== p.want.length) {
    changed = true;
    if (!keep.length) keep.push([...likely, ...WANTS].find((k) => wantFits(k, p.sl, p.tags)) ?? 'status');
    p.want = keep;
  }
  return changed;
}
