// THE WORLD MAP (Phase 1 of the overworld, piece 3): the places you know, the roads between them, whose each is,
// who answers to whom, where there is war, where there are ruins, and you. It only draws: what is known and what is
// said of a place come from the rules (src/sim/atlas.ts), so this screen holds no facts of its own. In this piece
// the map only shows; picking a place to travel to comes with piece 4.
//
// `drawAtlas` is the map itself, and is also what the World Sim Inspector draws (inspectorMenu.ts), whole.

import { playSound } from '../../assets/loader';
import { copyCount, copyText, justCopied, lastCopied } from '../clipboard';
import { atlasOf, claimAlert, hostLine, daysWords, placeLines, tripTo, type Atlas, type AtlasPlace, type MarketMap, type RoadMark } from '../../sim/sim';
import { css, wrapText } from '../ui';
import type Phaser from 'phaser';
import type { MenuHost } from './host';

/** What a map on the screen remembers: the place picked (-1: none yet). */
export interface MapView { sel: number; party?: number } // the place picked; the party picked on the roads (the inspector only), -1 for none
/** What is on the roads today, for the inspector's map: a mark for each party, and the key to the marks. */
export interface RoadsView { marks: RoadMark[]; key: { mark: string; color: number; name: string; n: number }[] }
const mine: MapView = { sel: -1 };
/** For the browser check: the place picked on the world map. */
export const worldMapState = () => ({ sel: mine.sel, copied: lastCopied(), copies: copyCount() });

/**
 * THE SEED, AND A BUTTON THAT COPIES IT (the owner, archive N116: "Copy Seed"; asked for with N124): a world is its
 * seed, so the number is all a friend needs to stand in the same world. Its right edge is `right`. Drawn on the
 * world map and on the World Sim Inspector.
 */
export function drawSeed(m: MenuHost, right: number, y: number): void {
  const u = m.hud, seed = String(m.world.run.seed), done = justCopied(seed);
  if (u.button(right - 132, y, 132, 24, done ? 'COPIED' : 'COPY SEED', true, done ? 0x7ad87a : GOLD)) { copyText(seed); playSound(m, 'menu'); }
  u.text(right - 142, y + 12, `World seed ${seed}`, 12, '#c8b8e0', 1, 0.5);
}
/** Forget what was picked (a new game starts with the map on where you are). */
export function resetWorldMap(): void { mine.sel = -1; }

type Box = { x: number; y: number; w: number; h: number };
type Rect = { x: number; y: number; r: number; b: number };
const hits = (a: Rect, b: Rect): boolean => a.x < b.r && b.x < a.r && a.y < b.b && b.y < a.b;

/** A closed shape through these points, filled and (if `line`) outlined with the styles set before. */
function shape(g: Phaser.GameObjects.Graphics, pts: [number, number][], line = false) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillPath();
  if (line) g.strokePath();
}
/** How big a place is drawn. */
const radiusOf = (p: AtlasPlace): number => (p.kind === 'tower' ? 9 : p.kind === 'wild' ? 3.5 : 4.5 + p.tier * 2.5);
const SMOKE = 0xb4aca4, GLINT = 0xfff2a8;
/** Crossed swords: a border at war (a cue, shown by what the party has heard: src/sim/atlas.ts). */
function swords(g: Phaser.GameObjects.Graphics, x: number, y: number) {
  g.fillStyle(0x0b0710, 0.9).fillCircle(x, y, 8);
  g.lineStyle(2, 0xf0e8e0, 1); g.lineBetween(x - 5, y + 5, x + 5, y - 5); g.lineBetween(x + 5, y + 5, x - 5, y - 5);
  g.lineStyle(2, 0xe0584a, 1); g.lineBetween(x - 6, y + 2, x - 2, y + 6); g.lineBetween(x + 6, y + 2, x + 2, y + 6); // (the hilts)
}
/** Smoke rising: a place attacked lately. */
function smoke(g: Phaser.GameObjects.Graphics, x: number, y: number) {
  g.fillStyle(SMOKE, 0.9); g.fillCircle(x, y, 2.5); g.fillCircle(x + 3, y - 5, 3); g.fillCircle(x + 7, y - 11, 3.5);
}
/** A glint: a place that grew lately. */
function glint(g: Phaser.GameObjects.Graphics, x: number, y: number) {
  g.fillStyle(GLINT, 1); shape(g, [[x, y - 6], [x + 1.5, y - 1.5], [x + 6, y], [x + 1.5, y + 1.5], [x, y + 6], [x - 1.5, y + 1.5], [x - 6, y], [x - 1.5, y - 1.5]]);
}
const RED = 0xe0584a, ROAD = 0x8a7a5c, GOLD = 0xffd23e, TOWER = 0x9a8cff, MARK = 0xc0a0ff, CAMP = 0xff6a5a, RUIN = 0xb8b4a8;

/**
 * The map, in a box of the screen. Places are clicked to pick them (`view.sel`); each is told to the browser check
 * as a spot `<tag>:<id>`. Names are written only where they have room: nothing on a map may lie over anything else
 * (the rest is told in the panel beside it, at a click).
 */
/** The colour of a price on the inspector's map of a good: green at the floor, grey at the usual, red at the ceiling. */
function priceColor(mult: number, over: MarketMap): number {
  const t = mult >= 1 ? Math.min(1, Math.log(mult) / Math.log(over.ceiling)) : -Math.min(1, Math.log(mult) / Math.log(over.floor));
  const from = [0x9a, 0x96, 0xa6], to = t >= 0 ? [0xff, 0x4a, 0x3a] : [0x3e, 0xd0, 0x6e], k = Math.abs(t);
  return (Math.round(from[0] + (to[0] - from[0]) * k) << 16) | (Math.round(from[1] + (to[1] - from[1]) * k) << 8) | Math.round(from[2] + (to[2] - from[2]) * k);
}
/**
 * The map in a box. `over` (the inspector only, Phase 2): the map of one good's price. Every settlement is then
 * filled by its price (its realm's colour is the ring round it) and named with it, and last season's trade in the
 * good is drawn along the roads as arrows, the thicker the more went that way.
 */
export function drawAtlas(m: MenuHost, a: Atlas, box: Box, view: MapView, tag: string, over?: MarketMap, roads?: RoadsView): void {
  const u = m.hud, g = u.g, padX = 62, padTop = 30, padBottom = 34;
  const kx = (box.w - padX * 2) / Math.max(1, a.bounds.x1 - a.bounds.x0), ky = (box.h - padTop - padBottom) / Math.max(1, a.bounds.y1 - a.bounds.y0);
  const X = (x: number): number => box.x + padX + (x - a.bounds.x0) * kx, Y = (y: number): number => box.y + padTop + (y - a.bounds.y0) * ky;
  u.rect(box.x, box.y, box.w, box.h, 0x17121f, 0.98);
  u.frame(box.x, box.y, box.w, box.h, 0x5a4a6a, 2);
  const at = new Map<number, AtlasPlace>(a.places.map((p) => [p.id, p]));
  // the rich belt: a pale ground under its places
  for (const p of a.places) if (p.belt) g.fillStyle(0xe6d39a, 0.1).fillCircle(X(p.x), Y(p.y), 27);
  // the roads. One that leads off the map you know is drawn for its first stretch only
  const mids: { x: number; y: number; days: number }[] = [], wars: { x: number; y: number }[] = [];
  for (const r of a.roads) {
    const pa = at.get(r.a), pb = at.get(r.b), from = pa ?? pb!, off = a.spots.find((s) => s.id === (pa ? r.b : r.a));
    const x1 = X(from.x), y1 = Y(from.y);
    let x2 = pb && pa ? X(pb.x) : X(off!.x), y2 = pb && pa ? Y(pb.y) : Y(off!.y);
    if (r.open) { x2 = x1 + (x2 - x1) * 0.42; y2 = y1 + (y2 - y1) * 0.42; }
    const len = Math.hypot(x2 - x1, y2 - y1) || 1, slow = r.days > 2.5;
    g.lineStyle(2, r.border ? RED : ROAD, r.open ? 0.45 : 0.9);
    if (!slow) g.lineBetween(x1, y1, x2, y2);
    else for (let d = 0; d < len; d += 8) { const e = Math.min(len, d + 4); g.lineBetween(x1 + ((x2 - x1) * d) / len, y1 + ((y2 - y1) * d) / len, x1 + ((x2 - x1) * e) / len, y1 + ((y2 - y1) * e) / len); }
    if (r.open) g.lineStyle(1, ROAD, 0.6).strokeCircle(x2, y2, 3);
    else mids.push({ x: (x1 + x2) / 2, y: (y1 + y2) / 2, days: r.days });
    if (r.border && !r.open) wars.push({ x: x1 + (x2 - x1) * 0.3, y: y1 + (y2 - y1) * 0.3 }); // (a third of the way along: the road's length stands at its middle)
  }
  // last season's trade in the good shown: an arrow along each road it went by, beside the road, the thicker the more
  if (over) for (const r of over.roads) {
    const pa = at.get(r.a), pb = at.get(r.b);
    if (!pa || !pb) continue;
    const x1 = X(pa.x), y1 = Y(pa.y), x2 = X(pb.x), y2 = Y(pb.y), len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const ux = (x2 - x1) / len, uy = (y2 - y1) / len, ox = -uy * 4, oy = ux * 4, wide = 1.5 + 4 * Math.sqrt(r.n / Math.max(1, over.most));
    const sx = x1 + ux * 14 + ox, sy = y1 + uy * 14 + oy, ex = x2 - ux * 16 + ox, ey = y2 - uy * 16 + oy;
    g.lineStyle(wide, GOLD, 0.85).lineBetween(sx, sy, ex, ey);
    const head = 5 + wide;
    g.fillStyle(GOLD, 0.95).fillTriangle(ex + ux * head, ey + uy * head, ex - uy * head * 0.6, ey + ux * head * 0.6, ex + uy * head * 0.6, ey - ux * head * 0.6);
  }
  const cost = new Map<number, { mult: number; price: string }>((over?.places ?? []).map((p) => [p.id, p]));
  // who answers to whom: a thin line in the realm's colour, beside the road if there is one
  for (const p of a.places) {
    const l = p.liege === null ? undefined : at.get(p.liege);
    if (!l || over) continue;
    const x1 = X(p.x), y1 = Y(p.y), x2 = X(l.x), y2 = Y(l.y), len = Math.hypot(x2 - x1, y2 - y1) || 1, ox = (-(y2 - y1) / len) * 3, oy = ((x2 - x1) / len) * 3;
    g.lineStyle(1, p.color, 0.45).lineBetween(x1 + ox, y1 + oy, x2 + ox, y2 + oy);
  }
  // the places
  const taken: Rect[] = [], inside = u.mx >= box.x && u.mx <= box.x + box.w && u.my >= box.y && u.my <= box.y + box.h;
  // crossed swords on every border at war that the party has word of (a name keeps clear of them)
  for (const s of wars) { swords(g, s.x, s.y); taken.push({ x: s.x - 9, y: s.y - 9, r: s.x + 9, b: s.y + 9 }); }
  let hover: AtlasPlace | null = null, near = 20;
  for (const p of a.places) {
    const x = X(p.x), y = Y(p.y), r = radiusOf(p);
    m.spots.push({ x, y, what: `${tag}:${p.id}` });
    const d = Math.hypot(u.mx - x, u.my - y);
    if (inside && d < near) { near = d; hover = p; }
    if (p.kind === 'tower') {
      g.fillStyle(TOWER, 0.16).fillCircle(x, y - 6, 17);
      g.fillStyle(0x241c3a, 1).lineStyle(1.5, TOWER, 1);
      shape(g, [[x - 6, y + 7], [x - 4, y - 14], [x, y - 21], [x + 4, y - 14], [x + 6, y + 7]], true);
      taken.push({ x: x - 8, y: y - 22, r: x + 8, b: y + 8 });
    } else if (p.kind === 'wild') {
      g.fillStyle(0x8a8272, 1).fillCircle(x, y, r);
      taken.push({ x: x - r - 1, y: y - r - 1, r: x + r + 1, b: y + r + 1 });
    } else {
      if (p.home) g.lineStyle(2.5, GOLD, 1).strokeCircle(x, y, r + 4.5);
      const c = cost.get(p.id);
      // (on the map of a price the place is filled by its price, and its realm's colour is the ring round it)
      if (over && c) g.fillStyle(priceColor(c.mult, over), 1).lineStyle(2.5, p.color, 1);
      else g.fillStyle(p.color, p.hall ? 1 : 0.35).lineStyle(p.hall ? 2 : 1.5, 0x0b0710, 1);
      if (p.capital) { g.fillRect(x - r, y - r, r * 2, r * 2); g.strokeRect(x - r, y - r, r * 2, r * 2); }
      else { g.fillCircle(x, y, r); g.strokeCircle(x, y, r); }
      if (!p.hall && !over) g.lineStyle(1.5, p.color, 1).strokeCircle(x, y, r); // (a fallen Town Hall: the place is drawn hollow)
      taken.push({ x: x - r - (p.home ? 6 : 1), y: y - r - (p.home ? 6 : 1), r: x + r + (p.home ? 6 : 1), b: y + r + (p.home ? 6 : 1) });
    }
    // the settlement you founded: a green ring; a claim that waits on it: two red rings, not to be missed
    if (p.mine) g.lineStyle(2, 0x7fe0a0, 1).strokeCircle(x, y, r + 4.5);
    if (p.claim >= 0 || p.host >= 0) { g.lineStyle(3, 0xff4a3a, 1).strokeCircle(x, y, r + 8.5); g.lineStyle(1.5, 0xff4a3a, 0.7).strokeCircle(x, y, r + 13); taken.push({ x: x - r - 14, y: y - r - 14, r: x + r + 14, b: y + r + 14 }); }
    // small marks beside it: bandits, a landmark, ruins
    if (p.camp) { g.fillStyle(CAMP, 1); g.fillTriangle(x + r + 2, y - r - 7, x + r + 8, y - r - 1, x + r + 2, y - r + 5); }
    if (p.mark) { g.fillStyle(MARK, 1); const mx = x - r - 6, my = y - r - 2; shape(g, [[mx, my - 4], [mx + 4, my], [mx, my + 4], [mx - 4, my]]); }
    if (p.ruins) { g.fillStyle(RUIN, 1); g.fillRect(x - r - 8, y + r - 1, 3, 5); g.fillRect(x - r - 4, y + r + 1, 3, 3); }
    // the live cues, by what you have heard: smoke over a place attacked lately, a glint on one that grew
    if (p.smoke) { const sx = x + (p.here ? 8 : 2), sy = y - r - 4; smoke(g, sx, sy); taken.push({ x: sx - 3, y: sy - 15, r: sx + 11, b: sy + 3 }); }
    if (p.glint) { const gx = x + r + 6, gy = y + r + 2; glint(g, gx, gy); taken.push({ x: gx - 6, y: gy - 6, r: gx + 6, b: gy + 6 }); }
    if (p.here && !a.at) { g.fillStyle(0xffffff, 1); g.fillTriangle(x - 5, y - r - (p.kind === 'tower' ? 22 : 11), x + 5, y - r - (p.kind === 'tower' ? 22 : 11), x, y - r - (p.kind === 'tower' ? 15 : 4)); }
  }
  // between the places: the party's mark is where it truly stands on the land
  if (a.at) {
    const x = Math.max(box.x + 8, Math.min(box.x + box.w - 8, X(a.at.x))), y = Math.max(box.y + 14, Math.min(box.y + box.h - 6, Y(a.at.y)));
    g.fillStyle(0x17121f, 1).fillTriangle(x - 7, y - 12, x + 7, y - 12, x, y + 1);
    g.fillStyle(0xffffff, 1).fillTriangle(x - 5, y - 11, x + 5, y - 11, x, y - 2);
    taken.push({ x: x - 7, y: y - 12, r: x + 7, b: y + 1 });
  }
  // what is on the roads today (the inspector only): a mark for each party, where it is on its road. A click picks it
  let onMark: RoadMark | null = null;
  if (roads) {
    let best = 9;
    for (const k of roads.marks) {
      const pa = at.get(k.a), pb = at.get(k.b);
      if (!pa || !pb) continue;
      const x1 = X(pa.x), y1 = Y(pa.y), x2 = X(pb.x), y2 = Y(pb.y), len = Math.hypot(x2 - x1, y2 - y1) || 1;
      // (beside the road, on the right of its way: two that meet do not lie on each other; and never on a place's own
      // disc: one that is just leaving or arriving is drawn a little way out)
      // (clear of each end's own disc, however big the place: a caravan standing in a city can still be picked)
      const fa = Math.min(0.5, (radiusOf(pa) + 8) / len), fb = Math.min(0.5, (radiusOf(pb) + 8) / len);
      const f = Math.max(fa, Math.min(1 - fb, k.f));
      const x = x1 + (x2 - x1) * f - ((y2 - y1) / len) * 5, y = y1 + (y2 - y1) * f + ((x2 - x1) / len) * 5;
      roadMark(g, k.mark, x, y, k.color);
      if (k.id === view.party) g.lineStyle(2, 0xffffff, 0.95).strokeCircle(x, y, 9);
      taken.push({ x: x - 6, y: y - 6, r: x + 6, b: y + 6 });
      m.spots.push({ x, y, what: `${tag}-party:${k.id}` });
      const d = Math.hypot(u.mx - x, u.my - y);
      if (inside && d < best) { best = d; onMark = k; }
    }
    // (a mark under the pointer is what a click picks, not the place beside it; but on a place's own disc, the place)
    const disc = hover ? radiusOf(hover as AtlasPlace) + 1 : -1;
    if (onMark && near > disc) hover = null; else onMark = null;
  }
  // the names, each where it has room: the most telling first
  type Label = { p: AtlasPlace; s: string; size: number; color: string; order: ('below' | 'above' | 'right' | 'left')[]; rank: number };
  const labels: Label[] = [];
  if (over) {
    // the key to the colours, along the foot of the map (the names keep clear of it)
    const kx0 = box.x + 10, ky0 = box.y + box.h - 22, steps = 24, bar = 90;
    for (let i = 0; i < steps; i++) { const mult = Math.exp(Math.log(over.floor) + ((Math.log(over.ceiling) - Math.log(over.floor)) * i) / (steps - 1)); g.fillStyle(priceColor(mult, over), 1).fillRect(kx0 + (i * bar) / steps, ky0, bar / steps + 1, 10); }
    u.fit(kx0 + bar + 10, ky0 + 5, `${over.name.toUpperCase()}: grey is the usual ${over.usual} gems, green cheaper, red higher. Arrows: last season's trade.`, 10, '#c8b8e0', box.w - bar - 30, 0, 0.5, 9);
    taken.push({ x: box.x, y: ky0 - 6, r: box.x + box.w, b: box.y + box.h });
  } else if (roads) {
    // the key to the marks on the roads, along the foot of the map
    const ky0 = box.y + box.h - 14;
    let kx = box.x + 12;
    u.text(kx, ky0, roads.key.length ? 'ON THE ROADS THIS SEASON' : 'NOTHING IS ON THE ROADS', 10, '#c8b8e0', 0, 0.5); kx += 158;
    for (const k of roads.key) { const s = `${k.n} ${k.name}`; roadMark(g, k.mark, kx, ky0, k.color); u.text(kx + 10, ky0, s, 10, '#c8b8e0', 0, 0.5); kx += 10 + s.length * 6 + 16; }
    taken.push({ x: box.x, y: ky0 - 10, r: box.x + box.w, b: box.y + box.h });
  }
  for (const p of a.places) {
    if (p.kind === 'tower') labels.push({ p, s: 'THE TOWER', size: 12, color: css(0xc0b4ff), order: ['below', 'above', 'right', 'left'], rank: 0 });
    else if (p.kind === 'settlement') labels.push({ p, s: cost.has(p.id) ? `${p.name} ${cost.get(p.id)!.price}` : p.name, size: p.capital ? 13 : 12, color: p.home ? css(GOLD) : '#ffffff', order: ['below', 'above', 'right', 'left'], rank: p.here || p.home ? 0 : 5 - p.tier });
    if (p.camp && p.camp !== 'bandits') labels.push({ p, s: p.camp, size: 10, color: css(CAMP), order: ['above', 'right', 'left', 'below'], rank: 6 });
    if (p.mark) labels.push({ p, s: p.mark, size: 10, color: css(MARK), order: ['above', 'below', 'right', 'left'], rank: 7 });
    if (p.kind === 'wild') labels.push({ p, s: p.name, size: 10, color: p.here || p.host ? '#ffffff' : '#8a7aa0', order: ['below', 'above', 'right', 'left'], rank: p.here || p.host ? 0 : 8 });
  }
  labels.sort((p, q) => p.rank - q.rank || p.p.id - q.p.id);
  const fits = (q: Rect): boolean => q.x >= box.x + 3 && q.y >= box.y + 3 && q.r <= box.x + box.w - 3 && q.b <= box.y + box.h - 3 && !taken.some((t) => hits(q, t));
  for (const l of labels) {
    const x = X(l.p.x), y = Y(l.p.y), r = radiusOf(l.p) + (l.p.home ? 5 : 0), w = l.s.length * l.size * 0.6 + 6, h = l.size + 4;
    const up = l.p.kind === 'tower' ? 22 : r + (l.p.here ? 12 : 3), down = l.p.kind === 'tower' ? 9 : r + 3;
    // (the place you stand in, and a place a host marches on, are always named: a name that finds no room beside its
    // dot is tried a little further out)
    const must = l.rank === 0 && (l.p.here || !!l.p.host);
    let put = false;
    for (const e of must ? [0, 12, 24, 36] : [0]) {
      for (const where of l.order) {
        const q: Rect = where === 'below' ? { x: x - w / 2, y: y + down + e, r: x + w / 2, b: y + down + e + h } : where === 'above' ? { x: x - w / 2, y: y - up - e - h, r: x + w / 2, b: y - up - e }
          : where === 'right' ? { x: x + r + 9 + e, y: y - h / 2, r: x + r + 9 + e + w, b: y + h / 2 } : { x: x - r - 11 - e - w, y: y - h / 2, r: x - r - 11 - e, b: y + h / 2 };
        if (!fits(q)) continue;
        taken.push(q);
        g.fillStyle(0x17121f, 0.78).fillRect(q.x + 1, q.y + 1, q.r - q.x - 2, q.b - q.y - 2); // (so that a road under a name does not strike it through)
        u.text((q.x + q.r) / 2, (q.y + q.b) / 2, l.s, l.size, l.color, 0.5, 0.5);
        put = true;
        break;
      }
      if (put) break;
    }
  }
  // how long each road is, where there is still room
  for (const mid of mids) {
    const s = `${mid.days}d`, w = s.length * 9 * 0.6 + 6;
    const q: Rect = { x: mid.x - w / 2, y: mid.y - 7, r: mid.x + w / 2, b: mid.y + 7 };
    if (!fits(q)) continue;
    taken.push(q);
    g.fillStyle(0x17121f, 0.85).fillRect(q.x + 2, q.y + 1, q.r - q.x - 4, q.b - q.y - 2);
    u.text(mid.x, mid.y, s, 9, '#a89a7c', 0.5, 0.5);
  }
  // pointing and picking
  const sel = at.get(view.sel);
  // (one ring at a time: with a party picked on the roads, the ring is round its mark)
  if (sel && !((view.party ?? -1) >= 0)) g.lineStyle(2, 0xffffff, 0.95).strokeCircle(X(sel.x), Y(sel.y) - (sel.kind === 'tower' ? 6 : 0), radiusOf(sel) + (sel.kind === 'tower' ? 11 : 8));
  if (hover) {
    const h = hover as AtlasPlace;
    if (h.id !== view.sel) g.lineStyle(1.5, 0xffffff, 0.5).strokeCircle(X(h.x), Y(h.y) - (h.kind === 'tower' ? 6 : 0), radiusOf(h) + (h.kind === 'tower' ? 11 : 8));
    if (u.click && h.id !== view.sel) { view.sel = h.id; if (view.party !== undefined) view.party = -1; playSound(m, 'menu'); }
    else if (u.click && (view.party ?? -1) >= 0) { view.party = -1; playSound(m, 'menu'); } // (back from a party's card to the place's)
  }
  if (onMark) {
    const k = onMark as RoadMark;
    if (u.click && k.id !== view.party) { view.party = k.id; playSound(m, 'menu'); }
  }
}

/** A party's mark on a map of the roads: a cart, a coach, a shield, a blade, a banner (PARTY_KINDS, `mark`). */
function roadMark(g: Phaser.GameObjects.Graphics, mark: string, x: number, y: number, color: number) {
  g.fillStyle(color, 1).lineStyle(1.5, 0x0b0710, 1);
  if (mark === 'cart') { g.fillRect(x - 3.5, y - 3.5, 7, 7); g.strokeRect(x - 3.5, y - 3.5, 7, 7); }
  else if (mark === 'coach') shape(g, [[x, y - 5], [x + 5, y], [x, y + 5], [x - 5, y]], true);
  else if (mark === 'shield') { g.fillCircle(x, y, 4); g.strokeCircle(x, y, 4); }
  else if (mark === 'blade') shape(g, [[x, y - 5.5], [x + 5, y + 4], [x - 5, y + 4]], true);
  else { g.fillRect(x - 4, y - 6, 9, 6); g.strokeRect(x - 4, y - 6, 9, 6); g.lineStyle(2, color, 1).lineBetween(x - 4, y - 6, x - 4, y + 6); }
}

/** The key to the map's marks, in two columns. */
function drawKey(m: MenuHost, x: number, y: number, w: number) {
  const u = m.hud, g = u.g, col = w / 2, row = 17;
  const rows: [(cx: number, cy: number) => void, string][] = [
    [(cx, cy) => { g.fillStyle(0xc8c8c8, 1).fillCircle(cx, cy, 5); }, 'a settlement, by size'],
    [(cx, cy) => { g.fillStyle(0xc8c8c8, 1).fillRect(cx - 5, cy - 5, 10, 10); }, 'a capital city'],
    [(cx, cy) => { g.lineStyle(2, GOLD, 1).strokeCircle(cx, cy, 6); }, 'your home'],
    [(cx, cy) => { g.fillStyle(0xffffff, 1).fillTriangle(cx - 5, cy - 4, cx + 5, cy - 4, cx, cy + 4); }, 'you are here'],
    [(cx, cy) => { g.fillStyle(0x241c3a, 1).lineStyle(1.5, TOWER, 1); shape(g, [[cx - 4, cy + 6], [cx - 3, cy - 3], [cx, cy - 7], [cx + 3, cy - 3], [cx + 4, cy + 6]], true); }, 'the Tower'],
    [(cx, cy) => { g.fillStyle(CAMP, 1).fillTriangle(cx - 3, cy - 6, cx + 3, cy, cx - 3, cy + 6); }, 'bandits, or a stronghold'],
    [(cx, cy) => { g.fillStyle(MARK, 1); shape(g, [[cx, cy - 5], [cx + 5, cy], [cx, cy + 5], [cx - 5, cy]]); }, 'a landmark'],
    [(cx, cy) => { g.fillStyle(RUIN, 1); g.fillRect(cx - 4, cy - 3, 3, 6); g.fillRect(cx, cy - 1, 3, 4); }, 'ruins of a lost place'],
    [(cx, cy) => { g.lineStyle(2, RED, 1).lineBetween(cx - 7, cy, cx + 7, cy); }, 'a border at war'],
    [(cx, cy) => { smoke(g, cx - 3, cy + 5); }, 'attacked lately'],
    [(cx, cy) => { glint(g, cx, cy); }, 'grew lately'],
    [(cx, cy) => { g.lineStyle(2, ROAD, 1); g.lineBetween(cx - 7, cy, cx - 3, cy); g.lineBetween(cx + 1, cy, cx + 5, cy); }, 'a slow road'],
    [(cx, cy) => { g.lineStyle(1.5, 0xc8c8c8, 0.8).lineBetween(cx - 7, cy + 2, cx + 7, cy - 2); }, 'answers to its liege'],
    [(cx, cy) => { g.fillStyle(0xe6d39a, 0.25).fillCircle(cx, cy, 7); }, 'the rich belt'],
  ];
  rows.forEach(([mark, words], i) => {
    const cx = x + (i % 2) * col + 8, cy = y + Math.floor(i / 2) * row + 6;
    mark(cx, cy);
    u.fit(cx + 14, cy, words, 11, '#c8b8e0', col - 26, 0, 0.5);
  });
}

/** The world map, with the screen to itself. */
export function drawWorldMap(m: MenuHost) {
  const u = m.hud, w = m.world, a = atlasOf(w);
  m.spots = [];
  u.rect(0, 0, 1280, 720, 0x0b0710, 0.97);
  u.text(30, 14, 'THE WORLD', 26, css(GOLD));
  u.fit(210, 22, a.headline.join('   ·   '), 13, '#e8e0f0', 1040);
  drawSeed(m, 1250, 48); // (on the second line: the first is the headline's, which grows with every war it has to tell)
  const alert = claimAlert(w.overworld), host = hostLine(w.overworld);
  // (a claim that waits on your settlement takes this line, in red: the owner, archive N130)
  if (alert) u.fit(30, 54, `A CLAIM ON ${alert.s.name.toUpperCase()} WAITS FOR YOUR ANSWER: ${alert.by.name} claims it for ${alert.kingdom}. ${Math.ceil(alert.days)} day${Math.ceil(alert.days) === 1 ? '' : 's'} left, at its Town Hall.`, 13, '#ff5a4a', 820);
  else if (host) u.fit(30, 54, `${host}.`, 13, '#ff5a4a', 820); // (and a host on its way to a place of yours: Phase 3)
  else u.fit(30, 54, a.whole ? 'TESTING, THE WHOLE MAP: every place of this world.' : 'The places you know. Roads that end in a small ring lead on to places you have not learned of yet.', 12, a.whole ? '#ff5ad8' : '#9a8ab0', 820);
  if (!a.places.some((p) => p.id === mine.sel)) mine.sel = a.here;
  drawAtlas(m, a, { x: 30, y: 78, w: 826, h: 620 }, mine, 'map');
  // beside it: the place picked, in a traveller's words
  const px = 868, pw = 382, top = 78, high = 620, keyTop = top + high - 167;
  const lines = placeLines(w, mine.sel), picked = a.places.find((p) => p.id === mine.sel);
  const trip = tripTo(w, mine.sel), walkTop = keyTop - 54, textEnd = trip ? walkTop - 8 : keyTop - 10; // (a place you can walk to: the button stands over the key)
  u.panel(px, top, pw, high, picked && picked.kind === 'settlement' ? picked.color : picked?.kind === 'tower' ? TOWER : 0x6a5a8a);
  u.fit(px + 16, top + 14, lines[0], 20, picked?.home ? css(GOLD) : '#ffffff', pw - 32);
  let y = top + 48;
  for (const line of lines.slice(1)) {
    const tall = Math.ceil(wrapText(line, (pw - 32) / (12 * 0.6)).length * 12 * 1.25);
    if (y + tall > textEnd) { u.text(px + 16, y, '…', 12, '#9a8ab0'); break; }
    u.wrapped(px + 16, y, pw - 32, line, 12, '#e8e0f0');
    y += tall + 7;
  }
  u.rect(px + 12, keyTop - 4, pw - 24, 1, 0x4a4a5a);
  drawKey(m, px + 14, keyTop + 6, pw - 28);
  u.text(px + pw / 2, top + high - 26, 'Click a place to read of it.   [M] or [E] closes the map.', 11, '#c8b8e0', 0.5, 0.5);
  u.text(px + pw / 2, top + high - 11, 'To walk to a place you know, pick it and press [1].', 11, '#9a8ab0', 0.5, 0.5);
  if (trip && u.button(px + 16, walkTop, pw - 32, 40, `[1] WALK THERE: ${daysWords(trip.days)}${trip.via.length > 2 ? `, by ${trip.via.length - 1} roads` : ''}`, true, 0xd8bc80)) m.actions.push({ type: 'travel', to: mine.sel });
}
