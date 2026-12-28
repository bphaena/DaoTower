// WORDS ON THE WEB-PAGE LAYER THAT CANNOT BE READ: the twin of src/game/textcheck.ts (Phase 4 of the overworld,
// piece 0). The automated browser check asks both after every picture it takes, and fails if either finds anything.
// It reads every piece of text on the layer (src/game/dom.ts) where the browser truly drew it, and says:
//   cut off          a line that is wider than the box that holds it (it ends in "…", or is simply clipped)
//   outside          words that lie outside their panel, or off the screen
//   overlap          two pieces of text lying over each other
//   a blank          a word that was never filled in ("undefined", "NaN", "[object Object]", "{name}")
// Words that have been scrolled out of a list are not looked at: a list that scrolls is the point of the layer.
// Everything is measured in the game's own 1280 by 720 units, whatever size the window is.

import { DOM_H, DOM_W, domScale } from './dom';

type Box = { x: number; y: number; r: number; b: number; s: string; e: Element };
const BLANK = /\bundefined\b|\bNaN\b|\[object |\{[a-zA-Z_]+\}|\bnull\b/;

/** Every element of the layer that holds words of its own, with where those words were drawn. */
function boxes(layer: HTMLElement): Box[] {
  const out: Box[] = [], L = layer.getBoundingClientRect(), s = domScale(), range = document.createRange();
  const walk = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const text = (n.nodeValue ?? '').replace(/\s+/g, ' ').trim(), e = n.parentElement;
    if (!text || !e) continue;
    const st = getComputedStyle(e);
    if (st.visibility === 'hidden' || st.display === 'none' || Number(st.opacity) < 0.3) continue;
    range.selectNodeContents(n);
    const r = range.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    // (scrolled out of its list, wholly or in part: not on the screen to be read, and not a fault)
    const sc = e.closest('.dp-scroll')?.getBoundingClientRect();
    if (sc && (r.top < sc.top - 1 || r.bottom > sc.bottom + 1)) continue;
    // (the letters, without the empty band a line's height leaves round them)
    const pad = Math.max(0, (r.height / Math.max(1, Math.round(r.height / (parseFloat(st.lineHeight) || r.height))) - parseFloat(st.fontSize)) / 2);
    out.push({ x: (r.left - L.left) / s, y: (r.top - L.top + pad) / s, r: (r.right - L.left) / s, b: (r.bottom - L.top - pad) / s, s: text.slice(0, 40), e });
  }
  return out;
}

/** Every fault of the web-page layer's words, as plain lines. Empty when all is well (and when no screen is up). */
export function domFaults(): string[] {
  const layer = document.getElementById('dst-dom');
  if (!layer || !layer.children.length) return [];
  const faults: string[] = [], L = layer.getBoundingClientRect(), s = domScale(), all = boxes(layer);
  const at = (q: Box): string => `(${Math.round(q.x)},${Math.round(q.y)} to ${Math.round(q.r)},${Math.round(q.b)})`;
  for (const q of all) {
    if (BLANK.test(q.s)) faults.push(`a blank on a web-page screen: "${q.s}"`);
    if (q.x < -2 || q.y < -2 || q.r > DOM_W + 2 || q.b > DOM_H + 2) faults.push(`off the screen (web page): "${q.s}" ${at(q)}`);
    // cut off: the box that holds the words is narrower than they are
    for (let e: Element | null = q.e; e && e !== layer; e = e.parentElement) {
      const h = e as HTMLElement, st = getComputedStyle(h);
      if (st.overflowX !== 'visible' && h.scrollWidth > h.clientWidth + 1) { faults.push(`cut off (web page): "${q.s}" is wider than the box that holds it ${at(q)}`); break; }
      if (st.overflowY === 'hidden' && h.scrollHeight > h.clientHeight + 1 && !h.classList.contains('dp-scroll')) { faults.push(`cut off (web page): "${q.s}" is taller than the box that holds it ${at(q)}`); break; }
      if (h.classList.contains('dp-panel') || h.classList.contains('dp-card')) {
        const p = h.getBoundingClientRect(), px = (p.left - L.left) / s, py = (p.top - L.top) / s, pr = (p.right - L.left) / s, pb = (p.bottom - L.top) / s;
        if (q.x < px - 2 || q.y < py - 2 || q.r > pr + 2 || q.b > pb + 2) faults.push(`outside its panel (web page): "${q.s}" ${at(q)}`);
        break;
      }
    }
  }
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j];
    if (a.e === b.e || a.e.contains(b.e) || b.e.contains(a.e)) continue; // (one line of words, in pieces)
    // (a card that opens over a screen lies over it on purpose; two cards, or two things of one screen, never)
    const ca = a.e.closest('.dp-card'), cb = b.e.closest('.dp-card');
    if (ca !== cb) continue;
    const ox = Math.min(a.r, b.r) - Math.max(a.x, b.x), oy = Math.min(a.b, b.b) - Math.max(a.y, b.y);
    if (ox > 2 && oy > 2) faults.push(`overlap (web page): "${a.s}" and "${b.s}" (at ${Math.round(Math.max(a.x, b.x))},${Math.round(Math.max(a.y, b.y))})`);
  }
  // a card must not lie off the screen, nor a modal's panel
  for (const p of layer.querySelectorAll('.dp-panel, .dp-card')) {
    const r = p.getBoundingClientRect(), x = (r.left - L.left) / s, y = (r.top - L.top) / s, rr = (r.right - L.left) / s, b = (r.bottom - L.top) / s;
    if (r.width > 0 && (x < -2 || y < -2 || rr > DOM_W + 2 || b > DOM_H + 2)) faults.push(`off the screen (web page): a panel at (${Math.round(x)},${Math.round(y)} to ${Math.round(rr)},${Math.round(b)})`);
  }
  return faults;
}
