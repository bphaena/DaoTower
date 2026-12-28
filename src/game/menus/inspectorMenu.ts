// THE WORLD SIM INSPECTOR (Phase 1 of the overworld, piece 3; the owner's standing rule B2: "step 1 year or 10, a
// plain-English ticker, one click to any settlement"). A testing screen, reached from the pause screen's test
// switches. It shows the whole map, the card of whatever is clicked, and what has happened, with why; and it moves
// the world on by a season, a year or ten years, by the same rules as when those days are lived. It only draws and
// asks: the map, the cards, the ticker and the step are the rules' (src/sim/atlas.ts, src/sim/calendar.ts).

import { LAND_GROUNDS, SEA } from '../../data/continent';
import { TILESETS } from '../../data/floors';
import { CLOCK, GOODS, GOOD_NAMES, YEAR_DAYS, type Good } from '../../data/overworld';
import { SKETCH_RIVER, SKETCH_ROAD, landSketch } from '../../sim/landsketch';
import { atlasOf, devClaim, devHost, dateWords, inspectCard, marketMap, partyCard, roadKey, roadMarks, setCheat, stepWorld, tickerRows, turnDial } from '../../sim/sim';
import { css, wrapText, type ListState } from '../ui';
import type { MenuHost } from './host';
import { openPeople } from './peopleBox';
import { drawAtlas, drawSeed, type MapView } from './worldMapMenu';

type Row = { s: string; color: string };
const view: MapView = { sel: -1, party: -1 }; // the place picked on the map (-1: the world as a whole), and the party picked on its roads (-1: none)
const state: { big: boolean; since: number; show: Good | null; said: string; land: boolean } = { big: true, since: Infinity, show: null, said: '', land: false }; // the ticker shows only what shaped the world; the day the last step began on; the good whose price the map shows (null: the realms)
const cardList: ListState = { scroll: 0 }, tickList: ListState = { scroll: 0 };
let cardKey = '', cardRows: Row[] = [], tickKey = '', tickRows: Row[] = [], fresh = 0, marksNow = 0;

/** For the browser check: what the inspector shows. */
export const inspectorState = () => ({ sel: view.sel, party: view.party ?? -1, marks: marksNow, head: cardHead, big: state.big, show: state.show, fresh, ticker: tickRows.length, card: cardRows.length, land: state.land, landDots: landDots });
/** A new game starts with the inspector on the world as a whole. */
export function resetInspector(): void { view.sel = -1; view.party = -1; state.big = true; state.since = Infinity; state.show = null; state.land = false; cardList.scroll = tickList.scroll = 0; cardKey = tickKey = ''; }

const PINK = 0xff5ad8, ROW = 14, SIZE = 11, CHAR = SIZE * 0.6;

/** Lines of text in a box that scrolls. */
function scrollText(m: MenuHost, x: number, y: number, w: number, h: number, rows: Row[], list: ListState) {
  m.hud.list(x, y, w, h, ROW, rows.length, list, (i, rx, ry) => { m.hud.text(rx, ry, rows[i].s, SIZE, rows[i].color); });
}

export function drawInspector(m: MenuHost) {
  const u = m.hud, w = m.world, o = w.overworld;
  u.rect(0, 0, 1280, 720, 0x0b0710, 0.97); // (a screen full of words: nothing of the world shows through it)
  u.text(30, 12, 'WORLD INSPECTOR', 26, css(PINK));
  drawSeed(m, 1250, 10);
  u.text(936, 22, dateWords(o.day), 13, '#e8e0f0', 1, 0.5);
  u.text(30, 46, 'A testing screen: the whole world as the rules see it. Click a place, or a mark on a road, for its card. A step moves the world on for good, as if those days had been lived.', 11, '#9a8ab0');

  // the whole map
  const a = atlasOf(w, true);
  if (view.sel >= 0 && !a.places.some((p) => p.id === view.sel)) view.sel = -1;
  // (what is on the roads today: on the map of the realms. The map of a price shows last season's trade instead)
  const marks = state.show ? [] : roadMarks(o);
  marksNow = marks.length;
  if ((view.party ?? -1) >= 0 && !marks.some((k) => k.id === view.party)) view.party = -1; // (its road has ended)
  const was = view.sel, wasParty = view.party;
  if (state.land) drawLand(m, { x: 30, y: 68, w: 640, h: 500 }, new Map(a.places.map((p) => [p.id, p.kind === 'settlement' ? p.color : 0xd8d0c0])));
  else drawAtlas(m, a, { x: 30, y: 68, w: 640, h: 500 }, view, 'inspect', state.show ? marketMap(w, state.show) : undefined, state.show ? undefined : { marks, key: roadKey(o) });
  if (view.sel !== was || view.party !== wasParty) cardList.scroll = 0;
  const party = (view.party ?? -1) >= 0 ? marks.find((k) => k.id === view.party) : undefined, whole = view.sel < 0 && !party;

  // the card of what is picked (or of the world), in lines that wrap and scroll
  const px = 682, pw = 568, inner = pw - 32, perLine = inner / CHAR;
  const key = `${view.sel}|${view.party}|${o.day}|${o.chronicle.length}`;
  if (key !== cardKey) {
    cardKey = key;
    const lines = (party ? partyCard(o, party.id) : null) ?? inspectCard(w, view.sel);
    cardRows = [];
    lines.forEach((line, i) => {
      if (i === 0) return;
      // (the world's own card: the line of each kingdom that stands is written in that kingdom's colour, which is the key to the map beside it)
      const realm = whole ? o.factions.find((f) => f.kind === 'kingdom' && f.capital !== null && line.toLowerCase().startsWith(`${f.name.toLowerCase()}`) && line.includes('capital')) : undefined;
      for (const part of wrapText(whole ? `· ${line}` : line, perLine)) cardRows.push({ s: part, color: realm ? css(realm.color) : '#e8e0f0' });
      cardRows.push({ s: '', color: '#e8e0f0' });
    });
    cardRows.pop();
    cardHead = lines[0];
  }
  const picked = a.places.find((p) => p.id === view.sel);
  u.panel(px, 68, pw, 246, party ? party.color : picked?.kind === 'settlement' ? picked.color : 0x6a5a8a);
  // (a settlement's card begins with a long line that says what it is: its name is the heading, the rest is the first line of the card)
  u.fit(px + 16, 76, cardHead, 14, '#ffffff', inner);
  scrollText(m, px + 16, 100, inner + 8, 206, cardRows, cardList);

  // the ticker: what happened and why, the newest first
  const tkey = `${o.day}|${o.chronicle.length}|${state.big}|${state.since}`;
  if (tkey !== tickKey) {
    tickKey = tkey;
    tickRows = []; fresh = 0;
    for (const t of tickerRows(w, state.big)) {
      const isNew = t.day > state.since;
      if (isNew) fresh++;
      wrapText(`${t.when}: ${t.what}`, perLine).forEach((part, i) => tickRows.push({ s: part, color: i === 0 ? (isNew ? '#ffd23e' : '#ffffff') : isNew ? '#e8d8a0' : '#b8a8d0' }));
      tickRows.push({ s: '', color: '#ffffff' });
    }
    tickRows.pop();
    tickList.scroll = 0;
  }
  u.panel(px, 322, pw, 246, 0x6a5a8a);
  u.text(px + 16, 330, state.big ? 'WHAT HAPPENED: THE BIG THINGS' : 'WHAT HAPPENED: EVERYTHING', 14, '#ffffff');
  u.text(px + pw - 16, 332, Number.isFinite(state.since) ? `${fresh} since the last step (in gold)` : 'the newest first', 11, Number.isFinite(state.since) ? '#ffd23e' : '#9a8ab0', 1, 0);
  if (tickRows.length) scrollText(m, px + 16, 354, inner + 8, 206, tickRows, tickList);
  else u.text(px + 16, 354, 'Nothing yet.', SIZE, '#9a8ab0');

  // the steps, and the switches
  const step = (days: number) => { state.since = o.day; stepWorld(w, days); };
  const bw = 196, gap = 8, bx = (i: number) => 30 + i * (bw + gap), sw = 150, sx = (i: number) => 30 + i * (sw + 6);
  u.text(30, 578, 'MOVE THE WORLD ON', 11, '#c8b8e0');
  if (u.button(sx(0), 594, sw, 30, 'STEP A DAY', true, PINK)) step(1);
  if (u.button(sx(1), 594, sw, 30, 'STEP A SEASON', true, PINK)) step(CLOCK.seasonDays);
  if (u.button(sx(2), 594, sw, 30, 'STEP A YEAR', true, PINK)) step(YEAR_DAYS);
  if (u.button(sx(3), 594, sw, 30, 'STEP 10 YEARS', true, PINK)) step(YEAR_DAYS * 10);
  u.text(660, 578, 'SHOW', 11, '#c8b8e0');
  if (u.button(660, 594, 150, 30, state.big ? 'TICKER: BIG THINGS' : 'TICKER: EVERYTHING', true, state.big ? 0x6a5a8a : PINK)) state.big = !state.big;
  if (u.button(816, 594, 124, 30, 'WORLD TODAY', !whole, 0xffd23e)) { view.sel = -1; view.party = -1; cardList.scroll = 0; }
  // THE LAND (the continuous world, archive N145): the continent as it lies, instead of the map of places and roads
  if (u.button(946, 594, 90, 30, state.land ? 'THE MAP' : 'THE LAND', true, state.land ? PINK : 0x6a5a8a)) state.land = !state.land;
  // THE PEOPLE (Phase 4): everyone the world holds, place by place, each with a card of every number (a web-page screen)
  if (u.button(1042, 594, 98, 30, 'THE PEOPLE', true, PINK)) openPeople(m.game, w, picked?.kind === 'settlement' ? picked.name : '');
  u.text(bx(0), 636, 'TEST SWITCHES', 11, '#c8b8e0');
  if (u.button(bx(0), 652, bw, 30, `CLOCK: x${w.cheats.time}`, true, w.cheats.time !== 1 ? PINK : 0x6a5a8a)) turnDial(w, 'time');
  if (u.button(bx(1), 652, bw + 60, 30, `YOUR OWN MAP: ${w.cheats.map ? 'ALL PLACES' : 'what you know'}`, true, w.cheats.map ? PINK : 0x6a5a8a)) setCheat(w, 'map', !w.cheats.map);
  // what the map shows: who holds what, or what a unit of one good costs in every settlement, with last season's trade in it
  u.text(510, 636, 'THE MAP SHOWS (a price, with its trade)', 11, '#c8b8e0');
  const shows: (Good | null)[] = [null, ...GOODS];
  shows.forEach((g, i) => { if (u.button(510 + i * 96, 652, 90, 30, g ? GOOD_NAMES[g].toUpperCase() : 'REALMS', true, state.show === g ? PINK : 0x6a5a8a)) state.show = g; });
  // TO SEE A HOST WITHOUT WAITING A YEAR (Phase 3): a host on a place of yours now, and a claim on a free settlement of yours
  u.text(998, 636, 'A SIEGE NOW', 11, '#c8b8e0');
  if (u.button(998, 652, 122, 30, 'SEND A HOST', !w.test, PINK)) state.said = devHost(w);
  if (u.button(1128, 652, 122, 30, 'SEND A CLAIM', !w.test, PINK)) state.said = devClaim(w);
  if (state.said) u.fit(1250, 584, state.said, 11, '#ffd23e', 540, 1, 0.5);
  if (u.button(1146, 594, 104, 30, 'BACK', true, 0xffd23e)) m.inspect = false;
  u.text(640, 702, w.loc.kind === 'tower' ? 'On a tower floor nothing is saved part way: the steps you take here are kept when you next reach a place that saves.' : 'The world is saved after every step.', 11, '#9a8ab0', 0.5, 0.5);
}
let cardHead = '', landDots = 0;

/** The colour of a dot of the land's sketch: its ground's own. */
const GROUND_COLOURS = [...LAND_GROUNDS.map((g) => TILESETS[`ground_${g}`].floor.base), 0x24508a];
/**
 * THE LAND: the whole continent, small. A dot stands for a few tiles (the rules sample it: src/sim/landsketch.ts);
 * every road and river as it runs, every place where it lies in its realm's colour, the Tower in pink, and the
 * parties on the roads today. To look at only: a place is picked on the map of places.
 */
function drawLand(m: MenuHost, box: { x: number; y: number; w: number; h: number }, colours: Map<number, number>) {
  const u = m.hud, o = m.world.overworld, s = landSketch(o, box.w - 8, box.h - 42);
  u.rect(box.x, box.y, box.w, box.h, 0x17121f, 0.98);
  u.frame(box.x, box.y, box.w, box.h, 0x5a4a6a, 2);
  // (one picture, painted again when the world has moved on: the ground from the sketch, then the places and the parties over it)
  const now = `${o.seed}|${o.day}|${o.chronicle.length}|${s.w}x${s.h}|${[...colours.values()].join()}`;
  if (now !== landKey || !m.textures.exists(`inspect_land_${landN}`)) {
    landKey = now;
    // (a new picture under a new name, and the old one dropped: a picture's name is never used twice)
    if (m.textures.exists(`inspect_land_${landN}`)) m.textures.remove(`inspect_land_${landN}`);
    landN++;
    const canvas = document.createElement('canvas');
    canvas.width = s.w; canvas.height = s.h;
    const c = canvas.getContext('2d')!, img = c.createImageData(s.w, s.h);
    for (let i = 0; i < s.dots.length; i++) {
      const d = s.dots[i], col = d & SKETCH_ROAD ? 0xe8cf8a : d & SKETCH_RIVER ? 0x4a8ae0 : GROUND_COLOURS[Math.min(SEA, d & 15)];
      img.data[i * 4] = col >> 16; img.data[i * 4 + 1] = (col >> 8) & 255; img.data[i * 4 + 2] = col & 255; img.data[i * 4 + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    for (const p of s.places) {
      c.fillStyle = '#0b0710'; c.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, Math.round(p.w) + 2, Math.round(p.h) + 2);
      c.fillStyle = css(p.tower ? PINK : colours.get(p.node) ?? 0xd8d0c0); c.fillRect(Math.round(p.x), Math.round(p.y), Math.round(p.w), Math.round(p.h));
    }
    for (const k of s.marks) {
      c.fillStyle = '#0b0710'; c.beginPath(); c.arc(k.x, k.y, 4, 0, Math.PI * 2); c.fill();
      c.fillStyle = css(k.color); c.beginPath(); c.arc(k.x, k.y, 2.5, 0, Math.PI * 2); c.fill();
    }
    m.textures.addCanvas(`inspect_land_${landN}`, canvas);
  }
  landDots = s.dots.length;
  u.under(box.x + Math.round((box.w - s.w) / 2), box.y + 4, `inspect_land_${landN}`, 1);
  u.fit(box.x + 10, box.y + box.h - 34, "THE LAND: each place where it lies (its realm's colour; the Tower in pink), each road and river.", 11, '#c8b8e0', box.w - 20);
  u.fit(box.x + 10, box.y + box.h - 19, `The dots on the roads: who travels today. A dot of this picture is ${s.tiles.toFixed(1)} tiles of the land across.`, 11, '#c8b8e0', box.w - 20);
}
let landKey = '', landN = 0;
