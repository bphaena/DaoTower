// LAYER 1: THE BACKDROP. A quiet wash of one colour, lighter behind the head (the rim that lifts a bust off its
// ground), darker toward the corners, with two faint strokes of an ink brush. Left out altogether when the portrait
// is asked for on a clear ground.

import { mix, rgba, shade } from '../color';
import { ellipse, fill, rect, taper, VIEW, type Node } from '../display';
import type { Rig } from '../rig';

/** The quiet tones a backdrop is chosen from by a person's seed. */
export const BACKDROPS = ['#3f5f66', '#5a4a6e', '#6e5a48', '#3f6652', '#44587a', '#73484a', '#58606a'] as const;

export function buildBackdrop(r: Rig, color?: string): Node[] {
  const base = color ?? r.dice('backdrop').pick(BACKDROPS), lightC = mix(base, '#f4ead8', 0.62), dark = shade(base, 0.14);
  return [
    fill(rect(0, 0, VIEW, VIEW), { lin: [0, 0, 0, VIEW], stops: [[0, mix(base, lightC, 0.3)], [1, dark]] }),
    fill(taper([[-10, 250], [90, 214], [200, 232], [330, 196]], (t) => 30 + 26 * Math.sin(t * Math.PI)), rgba(dark, 0.35)),
    fill(taper([[-10, 96], [110, 70], [230, 92], [330, 60]], (t) => 14 + 18 * Math.sin(t * Math.PI)), rgba(lightC, 0.16)),
    fill(ellipse(r.cx, r.eyeY - 6, 124), { rad: [r.cx, r.eyeY - 6, 124], stops: [[0, rgba(lightC, 0.95)], [0.6, rgba(lightC, 0.5)], [1, rgba(lightC, 0)]] }),
    fill(rect(0, 0, VIEW, VIEW), { rad: [VIEW / 2, VIEW * 0.46, VIEW * 0.78], stops: [[0.62, rgba('#0a0a14', 0)], [1, rgba('#0a0a14', 0.42)]] }),
  ];
}
