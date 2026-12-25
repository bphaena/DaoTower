// The household's menus (Phase 2 of the overworld, piece 4): choosing furniture, a piece's own screen (the bed, the
// stove, the larder, the planter), and a plot of the yard. The rules: src/sim/farming.ts, src/sim/rest.ts.

import { CROPS, CROP_IDS, FARM, aboutDays, plantWords } from '../../data/farming';
import { FURNITURE, FURNITURE_IDS, HOUSE } from '../../data/house';
import { GROUPS, THINGS, useText } from '../../data/recipes';
import { DISHES, awakeLeft, canCraft, dateWords, hasPiece, isFood, larderOf, needCount, needName, nightLeft, packCount, plantBlock, plotAt, plotView, ripeInTime, winterAfter, yieldOf, yieldParts, type PlotId } from '../../sim/sim';
import type { Action, World, Player } from '../../sim/types';
import { css, type ListState } from '../ui';
import type { MenuHost } from './host';
import { menuPanel } from './panel';

const GREEN = 0x7fe0a0;

/** D10 — choose a piece of furniture for the spot in front of you. A piece with a use says what it does. */
export function drawDecorateMenu(m: MenuHost) {
  const u = m.hud, p = m.me, n = FURNITURE_IDS.length;
  const full = m.world.run.house.length >= HOUSE.maxPieces;
  const { X, Y } = menuPanel(m, 'FURNISH YOUR HOUSE', GREEN, 700, 130 + n * 40, full ? 'Your house is full. Take something away first.' : `You have ${p.gems} gems. Taking a piece away later gives back half.`);
  FURNITURE_IDS.forEach((id, i) => {
    const def = FURNITURE[id], y = Y + 72 + i * 40;
    const key = i < 10 ? `[${(i + 1) % 10}] ` : '';
    if (u.button(X + 30, y, 640, 34, `${key}${def.name}${def.about ? `: ${def.about}` : ''}  —  ${def.price} gems`, !full && p.gems >= def.price, def.about ? GREEN : 0x9a8ab0)) m.actions.push({ type: 'place', id });
    u.image(X + 54, y + 17, `furn_${id}`, 1.1);
  });
}

/** The height of a dish's or a crop's row: its button and the lines under it. */
const ROW = 78;
/** The need of a recipe, as "Grain 3/2". */
const needWords = (p: Player, id: string, n: number): string => `${needName(id)} ${needCount(p, id)}/${n}`;

/**
 * The rows of a stove or of an inn's kitchen: one button for each dish, with what it takes. `fee`: what the kitchen
 * asks a dish (0 at your own stove). `key`: the number of the first row's key. Returns the height it took.
 */
export function cookRows(m: MenuHost, X: number, Y: number, W: number, fee: number, key: number): number {
  const u = m.hud, p = m.me;
  DISHES.forEach((r, i) => {
    const y = Y + i * ROW, ok = canCraft(p, r) && p.gems >= fee, d = THINGS[r.id];
    if (u.button(X, y, W, 36, `[${key + i}] ${fee ? 'Have' : 'Make'} ${d.name}${fee ? ` made — ${fee} gems` : ''}`, ok, 0xe8c070)) m.actions.push({ type: 'craft', id: r.id });
    u.image(X + 22, y + 18, `res_${r.id}`, 2);
    u.fit(X + W / 2, y + 48, `Takes ${Object.entries(r.needs).map(([id, n]) => needWords(p, id, n)).join(', ')} (you carry / it takes).`, 11, ok ? '#c8b8e0' : '#8a7aa0', W, 0.5, 0.5);
    u.fit(X + W / 2, y + 64, `${d.name}: ${useText(r.id)}.`, 11, ok ? '#c8b8e0' : '#8a7aa0', W, 0.5, 0.5);
  });
  return DISHES.length * ROW;
}

/** What a harvest here is multiplied by, in words (only what the rules weighed; the season's luck is not told before the cut). */
function weatherWords(w: World, node: number, i: PlotId): string {
  const out: string[] = [];
  for (const part of yieldParts(w.overworld, node, i)) {
    if (part.k === 'ground') out.push(part.mult >= 1.15 ? 'rich ground' : part.mult <= 0.85 ? 'poor ground' : 'fair ground');
    if (part.k === 'drought') out.push('a year of drought');
    if (part.k === 'blight') out.push('a blight on the fields');
  }
  return out.join(', ');
}

/**
 * The rows of a plot: what grows in it and when it is ripe, or what can be planted. `key`: the number of the first
 * row's key. Returns the height it took.
 */
export function plotRows(m: MenuHost, X: number, Y: number, W: number, node: number, i: PlotId, key: number): number {
  const u = m.hud, p = m.me, w = m.world, o = w.overworld, v = plotView(o, node, i);
  if (v.state === 'empty') {
    CROP_IDS.forEach((id, k) => {
      const def = CROPS[id], y = Y + k * ROW, why = plantBlock(o, p, node, i, id), late = !ripeInTime(o, i, id);
      if (u.button(X, y, W, 36, `[${key + k}] Plant ${THINGS[id].name}  (you carry ${packCount(p, id)})`, !why, GREEN)) m.actions.push({ type: 'plant', crop: id });
      u.image(X + 22, y + 18, `res_${id}`, 2);
      const line = why === 'the wrong season' ? `Not in this season: it is planted in ${plantWords(def)}.` : late && !why ? `Winter comes before it is ripe (${def.days} days): it would be lost.` : `Ripe in ${def.days} days, on ${dateWords(o.day + def.days)}.`;
      u.fit(X + W / 2, y + 48, line, 11, late && !why ? '#ff9a7a' : why ? '#8a7aa0' : '#c8b8e0', W, 0.5, 0.5);
      u.fit(X + W / 2, y + 64, `${def.about[0].toUpperCase()}${def.about.slice(1)}. Planted in ${i === 'in' ? 'any season, indoors' : plantWords(def)}.`, 11, why ? '#8a7aa0' : '#a8a0b8', W, 0.5, 0.5);
    });
    return CROP_IDS.length * ROW;
  }
  const name = THINGS[v.crop ?? '']?.name ?? 'A crop', left = Math.max(0, (v.ripe ?? 0) - o.day);
  if (v.state === 'ripe' || v.state === 'lost') {
    if (u.button(X, Y, W, 36, v.state === 'ripe' ? `[${key}] Harvest the ${name}: it gives ${yieldOf(o, node, i)}` : `[${key}] Clear away the ${name}: winter took it`, true, GREEN)) m.actions.push({ type: 'harvest' });
  } else {
    u.fit(X + W / 2, Y + 18, `${name}: ripe in ${aboutDays(left)}, on ${dateWords(v.ripe ?? o.day)}.`, 15, '#ffffff', W, 0.5, 0.5);
  }
  const weather = weatherWords(w, node, i);
  if (weather) u.fit(X + W / 2, Y + 54, `Its harvest follows ${weather}.`, 12, '#c8b8e0', W, 0.5, 0.5);
  if (i !== 'in' && v.state !== 'lost') u.fit(X + W / 2, Y + 76, `Left standing into winter it is lost: winter begins in ${aboutDays(winterAfter(o.day) - o.day)}.`, 12, '#a8a0b8', W, 0.5, 0.5);
  return 96;
}

/** A plot of your yard. */
export function drawPlotMenu(m: MenuHost) {
  const at = plotAt(m.world, m.me);
  if (!at) return;
  const field = at.i !== 'in' && at.i >= FARM.yard; // (a plot of the field behind a farm you own: src/sim/buildings.ts)
  const { X, Y } = menuPanel(m, field ? 'A PLOT OF YOUR FARM' : 'A PLOT OF YOUR YARD', GREEN, 640, 370, field ? `A handful of a crop is its own seed. A farm's field has up to ${FARM.farm} plots.` : `A handful of a crop is its own seed. ${FARM.yard} plots, each on its own.`);
  plotRows(m, X + 40, Y + 84, 560, at.node, at.i, 1);
}
/** What a number key means at a plot (`first`: the number of its first row's key). */
export function plotKeyAction(w: World, p: Player, n: number, first: number): Action | null {
  const at = plotAt(w, p), k = n - first;
  if (!at || k < 0) return null;
  const v = plotView(w.overworld, at.node, at.i);
  if (v.state === 'empty') return k < CROP_IDS.length ? { type: 'plant', crop: CROP_IDS[k] } : null;
  return k === 0 && v.state !== 'growing' ? { type: 'harvest' } : null;
}

const inPack: ListState = { scroll: 0 }, inLarder: ListState = { scroll: 0 };

/** A piece of furniture: take it away, and what it is for. */
export function drawFurnitureMenu(m: MenuHost) {
  const u = m.hud, p = m.me, w = m.world;
  const prop = w.floor.props.find((q) => q.id === p.menu!.propId);
  const def = FURNITURE[prop?.look ?? ''];
  if (!def) return;
  const use = def.rest ? 'bed' : def.use ?? '';
  const H = use === 'larder' ? 520 : use === 'planter' ? 460 : use === 'bed' ? 330 : use === 'stove' ? 340 : def.about ? 220 : 190;
  const W = use === 'larder' ? 820 : 640;
  const { X, Y } = menuPanel(m, def.name.toUpperCase(), GREEN, W, H, def.about ? def.about[0].toUpperCase() + def.about.slice(1) : '');
  if (u.button(X + 40, Y + 70, W - 80, 40, `[1] Take it away (+${Math.floor(def.price * HOUSE.refund)} gems)`, true, 0xe8c890)) m.actions.push({ type: 'removeFurniture' });
  const top = Y + 128, cx = X + W / 2;
  if (use === 'bed') {
    const wait = awakeLeft(w), incense = hasPiece(w.run, 'incense');
    if (u.button(X + 40, top, W - 80, 46, p.hp < p.maxHp ? '[2] Sleep until morning: wake fully healed' : '[2] Sleep until morning', wait <= 0, GREEN)) m.actions.push({ type: 'rest' });
    u.fit(cx, top + 70, wait > 0 ? 'You are not tired yet: you lie down again only after half a day awake.' : `You wake on ${dateWords(w.overworld.day + nightLeft(w))}.`, 13, wait > 0 ? '#ff9a7a' : '#e8e0f0', W - 60, 0.5, 0.5);
    u.fit(cx, top + 96, `A night in your own bed leaves you rested: +${Math.round(FARM.rested * 100)}% strain tolerance for ${aboutDays(FARM.restedDays * (incense ? FARM.incense : 1))}.`, 13, '#e8e0f0', W - 60, 0.5, 0.5);
    u.fit(cx, top + 122, incense ? 'The incense burner makes it last twice as long.' : 'An incense burner in the house makes it last twice as long.', 12, '#a8a0b8', W - 60, 0.5, 0.5);
    u.fit(cx, top + 150, 'The last bed you slept in is where you wake after a death.', 12, '#a8a0b8', W - 60, 0.5, 0.5);
  } else if (use === 'stove') {
    cookRows(m, X + 40, top, W - 80, 0, 2);
  } else if (use === 'planter') {
    plotRows(m, X + 40, top, W - 80, w.overworld.home, 'in', 2);
    u.fit(cx, Y + H - 50, 'A pot of earth indoors: any crop, in any season, and winter never takes it.', 12, '#a8a0b8', W - 60, 0.5, 0.5);
  } else if (use === 'larder') {
    const larder = larderOf(w.run);
    const mine = Object.keys(p.pack).filter((id) => packCount(p, id) > 0 && isFood(id)), kept = Object.keys(larder).filter((id) => larder[id] > 0);
    const col = (x: number, title: string, ids: string[], count: (id: string) => number, state: ListState, out: boolean, none: string) => {
      u.text(x + 180, top + 8, title, 14, '#e8c890', 0.5, 0.5);
      if (!ids.length) u.fit(x + 180, top + 60, none, 12, '#7a6a90', 350, 0.5, 0.5);
      const hit = u.list(x, top + 26, 360, 330, 36, ids.length, state, (i, rx, ry, rw, over) => {
        const d = THINGS[ids[i]];
        u.rect(rx, ry, rw, 32, over ? 0x3a2a4a : 0x1c1420);
        u.image(rx + 18, ry + 16, `res_${ids[i]}`, 2);
        u.fit(rx + 38, ry + 16, `${d.name}  x${count(ids[i])}`, 13, css(d.color), rw - 48, 0, 0.5);
      });
      if (hit >= 0) m.actions.push({ type: 'larder', id: ids[hit], out });
    };
    col(X + 40, 'IN YOUR PACK: click to put in', mine, (id) => packCount(p, id), inPack, false, 'You carry no food.');
    col(X + W - 400, 'IN THE LARDER: click to take out', kept, (id) => larder[id], inLarder, true, 'The larder is empty.');
  } else if (def.use === 'rack') {
    u.fit(cx, top + 14, 'While it stands here your Storage holds two more things.', 13, '#e8e0f0', W - 60, 0.5, 0.5);
  } else if (def.use === 'incense') {
    u.fit(cx, top + 14, 'While it stands here, the rest of a night in your bed lasts twice as long.', 13, '#e8e0f0', W - 60, 0.5, 0.5);
  }
}
/** What a number key means at a piece of furniture. */
export function furnitureKey(w: World, p: Player, n: number): Action | null {
  if (n === 1) return { type: 'removeFurniture' };
  const def = FURNITURE[w.floor.props.find((q) => q.id === p.menu?.propId)?.look ?? ''];
  if (def?.rest) return n === 2 ? { type: 'rest' } : null;
  if (def?.use === 'stove') return DISHES[n - 2] ? { type: 'craft', id: DISHES[n - 2].id } : null;
  if (def?.use === 'planter') return plotKeyAction(w, p, n, 2);
  return null;
}

/** A need's picture: a group shows the first thing that answers it. */
export const needIcon = (id: string): string => `res_${GROUPS[id]?.of[0] ?? id}`;
