// THE COMPOSITOR: a `PortraitState` in, a picture out. It puts the layers down in the paper doll's fixed order:
//
//    1  backdrop            (left out on a clear ground)
//    2  the hair behind     (+ the back of a hat or hood)
//    3  neck, shoulders and the outfit
//    4  armour, then jewelry
//    5  the head: ears, jaw, the flat shadows
//    6  the features, in the mood asked for
//    7  court paint, then each mark this person carries
//    8  what has just happened to him: blood, mud, a bruise, sweat, a drunkard's flush
//    9  the hair in front
//   10  what is worn on the head
//
// Each layer is drawn by the built-in painter (the files in layers/) unless a picture pack (pack.ts) has a PNG for
// it. Finished portraits are kept (the newest few hundred), keyed by everything that decides how they look, so
// opening a dialogue with someone already seen costs a lookup.

import { fullState } from './dna';
import { type Ctx2D, type Mat, type Node, countShapes, nodesToSvg, paintNodes, SvgDefs, VIEW } from './display';
import { buildArmor } from './layers/armor';
import { buildBackdrop } from './layers/backdrop';
import { buildBody } from './layers/body';
import { buildFace, buildOverHair } from './layers/face';
import { buildHair } from './layers/hair';
import { buildHead } from './layers/head';
import { buildHeadgear, coverOf } from './layers/headgear';
import { buildJewelry } from './layers/jewelry';
import { buildMakeup, buildMark } from './layers/marks';
import { buildOverlay } from './layers/overlays';
import type { LayerPack, PackLayer, TintKey } from './pack';
import { hash32 } from './rand';
import { buildRig } from './rig';
import type { FullPortraitState, PortraitState, RenderOptions, Slot } from './types';

/** One layer of a portrait: its slot, the names a picture pack may know it by (the most exact first), and its built-in drawing. `tf`: how a mark's picture is moved and turned for this person (the built-in drawing already is). */
export interface PortraitLayer { slot: Slot; ids: string[]; nodes: Node[]; tf?: Mat }
export interface Composition { state: FullPortraitState; layers: PortraitLayer[]; tints: Record<TintKey, string> }

export const DEFAULT_SIZE = 256;

/** The layers of a portrait, back to front. Nothing is painted and nothing is kept: this is the drawing as a list. */
export function composePortrait(state: PortraitState, opts: RenderOptions = {}): Composition {
  const s = fullState(state), r = buildRig(s), sx = s.sex ? 'f' : 'm';
  const cover = coverOf(s.headgearId), hair = buildHair(r, cover), body = buildBody(r), gear = buildHeadgear(r, body);
  const layers: PortraitLayer[] = [];
  const put = (slot: Slot, ids: string[], nodes: Node[], tf?: Mat) => { if (nodes.length) layers.push(tf ? { slot, ids, nodes, tf } : { slot, ids, nodes }); };
  if (!opts.transparent) put('backdrop', ['default'], buildBackdrop(r, opts.backdrop));
  put('hair_back', [s.dna.hairBack], hair.back);
  put('headgear_back', [s.headgearId], gear.back);
  put('outfit', [`${s.outfitId}_${sx}`, s.outfitId], body.nodes);
  if (s.armorId !== 'none') put('armor', [`${s.armorId}_${sx}`, s.armorId], buildArmor(r, body));
  // (earrings hang over the side locks, so they are drawn after the hair)
  const ears = s.jewelryId === 'silver_earrings';
  if (s.jewelryId !== 'none' && !ears) put('jewelry', [s.jewelryId], buildJewelry(r));
  put('head', [`${s.dna.face}_${sx}`, s.dna.face], buildHead(r, cover.all ? '' : hair.fringe));
  put('face', [`${s.dna.eyes}_${s.mood}`, s.mood], buildFace(r));
  if (r.makeup) put('makeup', ['formalMakeup'], buildMakeup(r));
  const marks = r.marks.map((m) => ({ m, b: buildMark(r, m) }));
  for (const { m, b } of marks) put('mark', [m.kind], b.nodes, b.tf);
  for (const o of s.overlays) if (o !== 'formalMakeup' && o !== 'bareFace') put('overlay', [o], buildOverlay(r, body, o));
  // (the brows show through hair that falls over them, and a mood's floating signs are drawn over it)
  const ghost = buildOverHair(r, !(s.dna.bangs === 'slicked_back' || s.dna.bangs === 'cropped'));
  put('hair_front', [`${s.dna.bangs}_${s.dna.hairFront}`, s.dna.bangs], [...hair.front, ...ghost]);
  if (ears) put('jewelry', [s.jewelryId], buildJewelry(r));
  // (what of a mark lies over the hair: a patch and its cord, a scar through a brow, a sign on the forehead)
  for (const { m, b } of marks) put('mark', [`${m.kind}_over`], b.over, b.tf);
  if (s.headgearId !== 'none') put('headgear', [s.headgearId], gear.front);
  return { state: s, layers, tints: { hair: r.hair, skin: r.skin, iris: r.iris, primary: body.primary, trim: body.trim, faction: body.faction } };
}

// ------------------------------------------------------------------ the picture pack in use
let pack: LayerPack | null = null;
/** Use this picture pack from now on (null: the built-in drawing only). Portraits kept from before are dropped. */
export function setLayerPack(p: LayerPack | null): void { pack = p; clearPortraitCache(); }
export const currentLayerPack = (): LayerPack | null => pack;
function packed(l: PortraitLayer): PackLayer | undefined {
  if (!pack) return undefined;
  for (const id of l.ids) { const hit = pack.get(l.slot, id); if (hit) return hit; }
  return undefined;
}

// ------------------------------------------------------------------ what is kept
/** The newest so many of anything, the least lately used dropped first. */
export class Lru<V> {
  private map = new Map<string, V>();
  hits = 0; misses = 0;
  constructor(public limit: number) {}
  get(key: string): V | undefined {
    const v = this.map.get(key);
    if (v === undefined) { this.misses++; return undefined; }
    this.map.delete(key); this.map.set(key, v); this.hits++;
    return v;
  }
  set(key: string, v: V): void {
    this.map.delete(key); this.map.set(key, v);
    while (this.map.size > this.limit) { const first = this.map.keys().next().value; if (first === undefined) break; this.map.delete(first); }
  }
  has(key: string): boolean { return this.map.has(key); }
  clear(): void { this.map.clear(); }
  get size(): number { return this.map.size; }
}
const svgs = new Lru<string>(240), canvases = new Lru<PortraitCanvas>(240), urls = new Lru<string>(240);
export function clearPortraitCache(): void { svgs.clear(); canvases.clear(); urls.clear(); }
/** How many finished portraits of each kind are kept (240 by default). */
export function setPortraitCacheSize(n: number): void { for (const c of [svgs, canvases, urls]) { c.limit = Math.max(1, Math.floor(n)); c.set('', c.get('') as never); c.clear(); } }
export const portraitCacheStats = () => ({ svg: svgs.size, canvas: canvases.size, url: urls.size, hits: svgs.hits + canvases.hits + urls.hits, misses: svgs.misses + canvases.misses + urls.misses });

/** Everything that decides how a portrait looks, as one line of text: two states with the same key are the same picture. */
export function portraitKey(state: PortraitState, opts: RenderOptions = {}): string {
  return JSON.stringify([fullState(state), opts.size ?? DEFAULT_SIZE, opts.transparent ? 1 : 0, opts.backdrop ?? '', pack?.id ?? '']);
}

// ------------------------------------------------------------------ as SVG
/** The portrait as the text of an SVG picture. Needs no canvas: it can be set as a page's `innerHTML`, or shown in an `<img>` through `portraitSvgUrl`. */
export function portraitSvg(state: PortraitState, opts: RenderOptions = {}): string {
  const key = portraitKey(state, opts), kept = svgs.get(key);
  if (kept !== undefined) return kept;
  const size = opts.size ?? DEFAULT_SIZE, c = composePortrait(state, opts), defs = new SvgDefs(`p${hash32(key).toString(36)}_`);
  let body = '';
  for (const l of c.layers) {
    const hit = packed(l);
    const inner = hit && hit.url ? `<image href="${hit.url}" width="${VIEW}" height="${VIEW}"${l.tf ? ` transform="matrix(${l.tf.join(' ')})"` : ''}/>` : nodesToSvg(l.nodes, defs);
    body += `<g data-slot="${l.slot}" data-id="${l.ids[l.ids.length - 1]}">${inner}</g>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW} ${VIEW}" width="${size}" height="${size}"><defs>${defs.out.join('')}</defs>${body}</svg>`;
  svgs.set(key, svg);
  return svg;
}
/** The same, as an address an `<img>` can show at once. */
export function portraitSvgUrl(state: PortraitState, opts: RenderOptions = {}): string {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(portraitSvg(state, opts));
}

// ------------------------------------------------------------------ on a canvas
/** What the compositor needs of a canvas's context beyond the painter's (to lay a pack's picture down, and to colour it). */
export interface PortraitCtx extends Ctx2D {
  scale(x: number, y: number): void;
  drawImage(image: CanvasImageSource, dx: number, dy: number, dw: number, dh: number): void;
  clearRect(x: number, y: number, w: number, h: number): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  globalCompositeOperation: string;
}
/** A canvas, as far as the compositor cares. */
export interface PortraitCanvas { width: number; height: number; getContext(kind: '2d'): unknown; toDataURL?(type?: string): string }
let makeCanvas: (size: number) => PortraitCanvas = (size) => {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  return c;
};
/** Where canvases come from (the page's own by default; a test, or a worker with OffscreenCanvas, gives its own). */
export function setCanvasFactory(f: (size: number) => PortraitCanvas): void { makeCanvas = f; clearPortraitCache(); }

/** A pack's grey picture, coloured: the colour multiplied in, the picture's own edges kept. */
function tinted(image: CanvasImageSource, color: string, size: number): CanvasImageSource {
  const c = makeCanvas(size), x = c.getContext('2d') as PortraitCtx;
  x.drawImage(image, 0, 0, size, size);
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = color; x.fillRect(0, 0, size, size);
  x.globalCompositeOperation = 'destination-in';
  x.drawImage(image, 0, 0, size, size);
  x.globalCompositeOperation = 'source-over';
  return c as unknown as CanvasImageSource;
}
/** The portrait painted onto a canvas's context, `size` pixels square, from its top left corner. Nothing is kept. */
export function paintPortrait(ctx: PortraitCtx, state: PortraitState, opts: RenderOptions = {}): Composition {
  const size = opts.size ?? DEFAULT_SIZE, c = composePortrait(state, opts);
  ctx.save();
  ctx.scale(size / VIEW, size / VIEW);
  for (const l of c.layers) {
    const hit = packed(l);
    if (hit) {
      ctx.save();
      if (l.tf) ctx.transform(l.tf[0], l.tf[1], l.tf[2], l.tf[3], l.tf[4], l.tf[5]);
      ctx.drawImage(hit.entry.tint ? tinted(hit.image, c.tints[hit.entry.tint] ?? '#ffffff', size) : hit.image, 0, 0, VIEW, VIEW);
      ctx.restore();
    } else paintNodes(ctx, l.nodes);
  }
  ctx.restore();
  return c;
}
/** The portrait as a canvas of its own (kept: the same canvas is handed back for the same state, so never draw on it). */
export function portraitCanvas(state: PortraitState, opts: RenderOptions = {}): PortraitCanvas {
  const key = portraitKey(state, opts), kept = canvases.get(key);
  if (kept) return kept;
  const size = opts.size ?? DEFAULT_SIZE, c = makeCanvas(size);
  paintPortrait(c.getContext('2d') as PortraitCtx, state, opts);
  canvases.set(key, c);
  return c;
}
/** The portrait as an address an `<img>` can show (a PNG where there is a canvas to make one on; else the SVG). Kept. */
export function portraitUrl(state: PortraitState, opts: RenderOptions = {}): string {
  const key = portraitKey(state, opts), kept = urls.get(key);
  if (kept !== undefined) return kept;
  let url = '';
  try { const c = portraitCanvas(state, opts); url = typeof c.toDataURL === 'function' ? c.toDataURL('image/png') : ''; } catch { url = ''; }
  if (!url) url = portraitSvgUrl(state, opts);
  urls.set(key, url);
  return url;
}

/** How many flat shapes a portrait is made of (for the tests and the curious). */
export const shapeCount = (c: Composition): number => c.layers.reduce((sum, l) => sum + countShapes(l.nodes), 0);
