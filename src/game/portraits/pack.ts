// A PICTURE PACK: PNG layers that take the place of the built-in drawing, layer by layer. Drop pictures into
// `public/portraits/<slot>/<id>.png` (a slot is one of SLOTS in types.ts; an id is what that layer is called: an
// outfit's id, a mood, a mark's kind), list them in `public/portraits/manifest.json`, and call `loadLayerPack()`
// once: from then on the compositor puts those pictures down in the same order as always, and draws every layer the
// pack does not have itself. With no manifest there is no pack, and nothing changes.
//
// The manifest:
//   { "version": 1,
//     "layers": {
//       "outfit/noble_brocade": {},                      a picture as it is
//       "hair_front/parted_center": { "tint": "hair" },   a grey picture, coloured with this person's hair (so it greys with age)
//       "mark/scar_cheek_left": {}                        a scar: moved, turned and stretched a little for each person
//     } }
// or, with nothing to say about any layer:  { "version": 1, "layers": ["outfit/noble_brocade", "armor/iron_plate"] }
//
// Every picture is square and is laid over the whole portrait (so it is drawn on the same 320 by 320 frame, at any
// size). A layer has several names, the most exact first ("face/sharp_angry", then "face/angry"): the first the pack
// has is used. Which names a layer answers to: `composePortrait(state).layers[i].ids`.

import type { Slot } from './types';

/** What a grey picture is coloured with: this person's hair, skin or iris, or the outfit's colours. */
export type TintKey = 'hair' | 'skin' | 'iris' | 'primary' | 'trim' | 'faction';
export interface PackEntry { tint?: TintKey }
export interface LayerManifest { version: number; layers: Record<string, PackEntry> | string[] }
export interface PackLayer { image: CanvasImageSource; url: string; entry: PackEntry }
export interface LayerPack {
  /** Changes whenever the pack does (it is part of every cached portrait's key). */
  id: string;
  get(slot: Slot, id: string): PackLayer | undefined;
  /** Every layer the pack holds, as "slot/id". */
  names(): string[];
}

/** How the pack is fetched: given so a test, or a game with its own loader, can stand in for the browser. */
export interface PackIo {
  /** The manifest's words, or null when there is none. */
  readText(url: string): Promise<string | null>;
  /** A picture ready to draw, or null when it cannot be had. */
  loadImage(url: string): Promise<CanvasImageSource | null>;
}
const browserIo: PackIo = {
  async readText(url) {
    try { const res = await fetch(url); return res.ok ? await res.text() : null; } catch { return null; }
  },
  loadImage(url) {
    return new Promise((done) => {
      if (typeof Image === 'undefined') { done(null); return; }
      const img = new Image();
      img.onload = () => done(img);
      img.onerror = () => done(null);
      img.src = url;
    });
  },
};

let packs = 0;
/** A pack made from pictures already in hand (a test, or pictures the game loaded itself): "slot/id" to a picture. */
export function makeLayerPack(layers: Record<string, { image: CanvasImageSource; url?: string; entry?: PackEntry }>): LayerPack {
  const map = new Map<string, PackLayer>();
  for (const [name, v] of Object.entries(layers)) map.set(name, { image: v.image, url: v.url ?? '', entry: v.entry ?? {} });
  return { id: `pack${++packs}:${map.size}`, get: (slot, id) => map.get(`${slot}/${id}`), names: () => [...map.keys()] };
}

/**
 * THE PACK UNDER A FOLDER (`portraits/` beside the game's page by default). Never fails: no manifest, a broken
 * manifest or a picture that will not load only means that layer is drawn by the built-in painter.
 */
export async function loadLayerPack(baseUrl = 'portraits/', io: PackIo = browserIo): Promise<LayerPack> {
  const base = baseUrl.endsWith('/') ? baseUrl : baseUrl + '/';
  const text = await io.readText(base + 'manifest.json');
  let manifest: LayerManifest | null = null;
  if (text) { try { manifest = JSON.parse(text) as LayerManifest; } catch { manifest = null; } }
  const listed = manifest?.layers, found: Record<string, { image: CanvasImageSource; url: string; entry: PackEntry }> = {};
  const rows: [string, PackEntry][] = Array.isArray(listed) ? listed.map((n) => [String(n), {}]) : listed && typeof listed === 'object' ? Object.entries(listed).map(([n, e]) => [n, e && typeof e === 'object' ? e : {}]) : [];
  await Promise.all(rows.map(async ([name, entry]) => {
    // (a name is "slot/id" and nothing else: no path may climb out of the pack's folder)
    if (!/^[a-z_]+\/[A-Za-z0-9_-]+$/.test(name)) return;
    const url = `${base}${name}.png`;
    let image: CanvasImageSource | null = null;
    try { image = await io.loadImage(url); } catch { image = null; }
    if (image) found[name] = { image, url, entry };
  }));
  return makeLayerPack(found);
}
