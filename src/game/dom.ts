// THE WEB-PAGE LAYER (Phase 4 of the overworld, piece 0; the owner's standing rule B6, answered N143: HYBRID. "Keep
// walking around 2D pixel towns/maps in Phaser, AND upgrade text-, data-, and social-heavy screens ... to crisp
// HTML/DOM overlays": "crisp typography, scrolling, clickable rows, hover cards, zero canvas text-clipping!").
//
// ONE LAYER, laid exactly over the canvas and scaled with it: everything on it is placed in the game's own 1280 by
// 720 units, like everything a menu draws in Phaser. One stylesheet (src/game/dom.css) gives every screen one look.
//
// A SCREEN ON IT IS STILL ONE FUNCTION in src/game/menus/, given the scene as a `MenuHost`: it says what is in it,
// and acts only by pushing actions for the rules. Two ways to put one up:
//   `showScreen`   for a menu that is drawn again every frame, like every Phaser menu: it is built once, built again
//                  only when what it shows has changed (its `sig`), and taken down by `sweepScreens` the first frame
//                  nobody asks for it. So a menu's function stays "say what is in it", with no opening and closing.
//   `openScreen`   for a box that stands until it is closed (the save box, the feedback box).
//
// A MODAL SCREEN STILLS THE GAME'S KEYS, as a text box stills them: while one is up `domModal()` is true, the game's
// keyboard is switched off, and every key goes to the screen. EVERY SCREEN CAN BE WORKED BY THE KEYS ALONE: the
// arrows (or W and S) walk its rows and buttons, Enter or Space presses, a number or letter marked on a button
// (`data-key`) presses that button, and Escape closes.
//
// THE CHECK: src/game/domcheck.ts reads every word on this layer the way src/game/textcheck.ts reads Phaser's.

import type Phaser from 'phaser';
import './dom.css';

export const DOM_W = 1280, DOM_H = 720;

interface Screen {
  id: string; el: HTMLDivElement; modal: boolean; live: boolean; sig: string; seen: number;
  onClose?: () => void; onKey?: (ev: KeyboardEvent) => boolean;
}
let layer: HTMLDivElement | null = null;
let game: Phaser.Game | null = null;
let frame = 0;
const screens: Screen[] = [];

/** How much the layer is scaled by: screen pixels to one of the game's units. */
export const domScale = (): number => (layer ? layer.getBoundingClientRect().width / DOM_W : 1) || 1;

function fit(): void {
  if (!layer || !game) return;
  const r = game.canvas.getBoundingClientRect(), s = r.width / DOM_W || 1;
  const t = `translate(${r.left}px,${r.top}px) scale(${s})`;
  if (layer.style.transform !== t) layer.style.transform = t;
}
/** The layer, made the first time it is asked for. */
export function domLayer(g: Phaser.Game): HTMLDivElement {
  if (layer && game === g) return layer;
  game = g;
  layer = document.createElement('div');
  layer.id = 'dst-dom';
  document.body.appendChild(layer);
  window.addEventListener('resize', fit);
  window.addEventListener('scroll', fit, true);
  // (a canvas is laid out again after the window is: the layer follows it a frame later, for as long as the game runs)
  g.events.on('prerender', fit);
  window.addEventListener('keydown', onKey, true);
  // nothing clicked or wheeled on a screen reaches the game underneath
  for (const type of ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'click', 'wheel', 'contextmenu', 'touchstart', 'touchend']) layer.addEventListener(type, (ev) => ev.stopPropagation());
  // (but a button let go over a screen is let go for the game too: a mouse pressed on the world, with a screen opening under
  // it, would else stay "held" and fire by itself when the screen closed. Found by the browser check, 2026-12-28)
  for (const type of ['mouseup', 'pointerup', 'touchend']) layer.addEventListener(type, () => { for (const p of g.input.pointers) { p.buttons = 0; p.isDown = false; } });
  fit();
  return layer;
}

/** Is a screen up that takes every key (the scene stills its own, as for a text box)? */
export const domModal = (): boolean => screens.some((s) => s.modal);
/** Is this screen up? */
export const domOpen = (id: string): boolean => screens.some((s) => s.id === id);
/** The screens that are up, by name (for the automated browser check). */
export const domScreens = (): string[] => screens.map((s) => s.id);

function stillKeys(): void {
  const kb = game?.input.keyboard;
  if (!kb) return;
  const want = !domModal();
  if (kb.enabled === want) return;
  kb.enabled = want;
  // (a key held as the screen opened is let go: nobody walks on by himself behind a box)
  for (const sc of game!.scene.getScenes(true)) sc.input.keyboard?.resetKeys();
}

function mount(id: string, modal: boolean, live: boolean, cls: string): Screen {
  const root = domLayer(game!), el = document.createElement('div');
  el.className = modal ? `dp-back ${cls}` : `dp-screen ${cls}`;
  el.dataset.screen = id;
  if (!modal) { el.style.left = '0'; el.style.top = '0'; el.style.width = `${DOM_W}px`; el.style.height = `${DOM_H}px`; }
  root.appendChild(el);
  const s: Screen = { id, el, modal, live, sig: '\u0000', seen: frame };
  screens.push(s);
  stillKeys();
  return s;
}
export interface ScreenOpts { modal?: boolean; cls?: string; onClose?: () => void; onKey?: (ev: KeyboardEvent) => boolean }

/**
 * A SCREEN DRAWN EVERY FRAME. `sig`: one line that changes whenever what the screen shows changes; `build` is called
 * only then (and the first time), with the screen's own empty element. What the reader had scrolled to and which row
 * had the keys are kept across a rebuild.
 */
export function showScreen(g: Phaser.Game, id: string, opts: ScreenOpts, sig: string, build: (root: HTMLDivElement) => void): HTMLDivElement {
  domLayer(g);
  let s = screens.find((x) => x.id === id);
  if (!s) s = mount(id, !!opts.modal, true, opts.cls ?? '');
  s.seen = frame; s.onClose = opts.onClose; s.onKey = opts.onKey;
  if (s.sig !== sig) {
    const scrolls = [...s.el.querySelectorAll<HTMLElement>('[data-scroll]')].map((e) => [e.dataset.scroll!, e.scrollTop] as const);
    const had = (document.activeElement as HTMLElement | null)?.dataset?.id;
    s.sig = sig;
    dropCards();
    s.el.replaceChildren();
    build(s.el);
    for (const [k, top] of scrolls) { const e = s.el.querySelector<HTMLElement>(`[data-scroll="${k}"]`); if (e) e.scrollTop = top; }
    cue(s.el);
    if (had) s.el.querySelector<HTMLElement>(`[data-id="${CSS.escape(had)}"]`)?.focus({ preventScroll: true });
    else if (s.modal) firstFocus(s);
  }
  return s.el;
}
/** A BOX THAT STANDS UNTIL IT IS CLOSED. `build` is given its element and a function that builds it again. */
export function openScreen(g: Phaser.Game, id: string, opts: ScreenOpts, build: (root: HTMLDivElement, again: () => void) => void): void {
  domLayer(g);
  if (domOpen(id)) return;
  const s = mount(id, opts.modal !== false, false, opts.cls ?? '');
  s.onClose = opts.onClose; s.onKey = opts.onKey;
  const again = (): void => { if (!screens.includes(s)) return; const had = (document.activeElement as HTMLElement | null)?.dataset?.id; dropCards(); s.el.replaceChildren(); build(s.el, again); cue(s.el); const back = had ? s.el.querySelector<HTMLElement>(`[data-id="${CSS.escape(had)}"]`) : null; if (back) back.focus({ preventScroll: true }); else firstFocus(s); };
  again();
}
/** A LIST THAT GOES ON BELOW ITS EDGE SAYS SO ("scroll for more", in the stylesheet), until its end is reached. */
function cue(root: HTMLElement): void {
  for (const s of root.querySelectorAll<HTMLElement>('.dp-scroll')) {
    const set = (): void => { s.classList.toggle('dp-more', s.scrollTop + s.clientHeight < s.scrollHeight - 2); };
    s.addEventListener('scroll', set, { passive: true });
    set(); requestAnimationFrame(set);
  }
}
/** (A screen is built again or taken down under the pointer: a card that was open goes with what it belonged to.) */
const dropCards = (): void => { layer?.querySelectorAll('[data-card]').forEach((c) => c.remove()); };
/** Take a screen down (its `onClose` is told, once). */
export function closeScreen(id: string): void {
  const i = screens.findIndex((s) => s.id === id);
  if (i < 0) return;
  const [s] = screens.splice(i, 1);
  dropCards();
  s.el.remove();
  stillKeys();
  s.onClose?.();
}
/** ONCE A FRAME, after every menu has been drawn: a screen nobody asked for this frame is taken down. */
export function sweepScreens(): void {
  for (const s of [...screens]) if (s.live && s.seen < frame) closeScreen(s.id);
  frame++;
}
/** Every screen comes down (a scene is ending). */
export function closeAllScreens(): void { for (const s of [...screens]) closeScreen(s.id); }

// ------------------------------------------------------------------ the keys
const focusables = (s: Screen): HTMLElement[] => [...s.el.querySelectorAll<HTMLElement>('button:not(:disabled), [tabindex="0"], input, textarea')].filter((e) => e.offsetParent !== null);
function firstFocus(s: Screen): void {
  const all = focusables(s);
  (s.el.querySelector<HTMLElement>('[data-first]') ?? all.find((e) => e.classList.contains('dp-on')) ?? all[0])?.focus({ preventScroll: true });
}
const typingIn = (e: Element | null): boolean => !!e && (e.tagName === 'TEXTAREA' || (e.tagName === 'INPUT' && (e as HTMLInputElement).type !== 'file'));

function onKey(ev: KeyboardEvent): void {
  // (the screen on top first; one that is not modal is only offered the key)
  for (let i = screens.length - 1; i >= 0; i--) {
    const s = screens[i];
    if (s.onKey?.(ev)) { ev.stopImmediatePropagation(); ev.preventDefault(); return; }
    if (!s.modal) continue;
    ev.stopImmediatePropagation();
    const at = document.activeElement as HTMLElement | null, typing = typingIn(at);
    if (ev.key === 'Escape') { ev.preventDefault(); closeScreen(s.id); return; }
    if (typing && ev.key !== 'Tab') return; // (typing: every other key is a letter)
    const all = focusables(s), k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
    // (a key marked on a button presses that button, before it means anything else)
    const marked = [...s.el.querySelectorAll<HTMLElement>('[data-key]')].find((e) => e.dataset.key === k && !(e as HTMLButtonElement).disabled);
    if (marked) { ev.preventDefault(); marked.click(); return; }
    const step = k === 'ArrowDown' || k === 's' || (k === 'Tab' && !ev.shiftKey) || k === 'ArrowRight' ? 1 : k === 'ArrowUp' || k === 'w' || k === 'Tab' || k === 'ArrowLeft' ? -1 : 0;
    if (step && all.length) {
      ev.preventDefault();
      const j = all.indexOf(at as HTMLElement);
      const to = all[j < 0 ? (step > 0 ? 0 : all.length - 1) : (j + step + all.length) % all.length];
      to.focus({ preventScroll: true }); to.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (k === 'Enter' || k === ' ') { ev.preventDefault(); if (at && s.el.contains(at)) at.click(); }
    return;
  }
}

// ------------------------------------------------------------------ what a screen is made of
type Kid = Node | string | null | undefined | false;
/** An element: its tag, its classes, what is in it. Words are always set as text, never as markup. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const k of kids) if (k !== null && k !== undefined && k !== false) e.append(k);
  return e;
}
/** A panel, placed in the game's units. */
export function panel(x: number, y: number, w: number, h: number, ...kids: Kid[]): HTMLDivElement {
  const p = el('div', 'dp-panel', ...kids);
  p.style.left = `${x}px`; p.style.top = `${y}px`; p.style.width = `${w}px`; p.style.height = `${h}px`;
  return p;
}
/** A panel in the middle of a modal screen: as wide as said, as tall as what is in it (never taller than the screen). */
export function dialog(w: number, ...kids: Kid[]): HTMLDivElement {
  const p = el('div', 'dp-panel dp-scroll', ...kids);
  p.style.width = `${w}px`; p.style.maxHeight = `${DOM_H - 40}px`;
  return p;
}
/** A list that scrolls. `name`: what it is called, so that where the reader was is kept when the screen is built again. */
export function scroller(name: string, h: number, ...kids: Kid[]): HTMLDivElement {
  const s = el('div', 'dp-scroll', ...kids);
  s.dataset.scroll = name; s.style.height = `${h}px`;
  return s;
}
/** A button. `key`: a key that presses it (shown by the caller in its label, as "[1] ..."). */
export function button(label: string, fn: () => void, o: { key?: string; quiet?: boolean; off?: boolean; id?: string; first?: boolean } = {}): HTMLButtonElement {
  const b = el('button', `dp-btn${o.quiet ? ' dp-quiet' : ''}`, label);
  b.type = 'button'; b.disabled = !!o.off;
  if (o.key) b.dataset.key = o.key.toLowerCase();
  if (o.id) b.dataset.id = o.id;
  if (o.first) b.dataset.first = '1';
  b.addEventListener('click', () => { if (!b.disabled) fn(); });
  return b;
}
/** A row of a list: clicked, or walked to with the keys and pressed. `id`: its own name on this screen. */
export function row(id: string, on: boolean, fn: (() => void) | null, ...kids: Kid[]): HTMLDivElement {
  const r = el('div', `dp-row${on ? ' dp-on' : ''}${fn ? '' : ' dp-still'}`, ...kids);
  r.dataset.id = id;
  if (fn) { r.tabIndex = 0; r.addEventListener('click', fn); }
  return r;
}
/** A small coloured square. */
export function pip(color: string): HTMLSpanElement { const p = el('span', 'dp-pip'); p.style.background = color; return p; }

/** A CARD THAT OPENS WHEN POINTED AT (or walked to with the keys), beside what it belongs to and always on the screen. */
export function hoverCard(target: HTMLElement, build: () => Kid[]): void {
  let card: HTMLDivElement | null = null;
  const show = (): void => {
    if (card?.isConnected || !layer) return;
    card = el('div', 'dp-card', ...build());
    card.dataset.card = '1';
    layer.appendChild(card);
    const s = domScale(), L = layer.getBoundingClientRect(), r = target.getBoundingClientRect(), cw = card.offsetWidth, ch = card.offsetHeight;
    let x = (r.right - L.left) / s + 8, y = (r.top - L.top) / s;
    if (x + cw > DOM_W - 6) x = (r.left - L.left) / s - cw - 8;
    card.style.left = `${Math.max(6, Math.min(DOM_W - cw - 6, x))}px`;
    card.style.top = `${Math.max(6, Math.min(DOM_H - ch - 6, y))}px`;
  };
  const hide = (): void => { card?.remove(); card = null; };
  target.addEventListener('pointerenter', show); target.addEventListener('pointerleave', hide);
  target.addEventListener('focus', show); target.addEventListener('blur', hide);
}

/** A picture of the game's, as a web page can show it (made once a picture; '' where the game has none). */
const pics = new Map<string, string>();
export function picOf(g: Phaser.Game, key: string): string {
  let url = pics.get(key);
  if (url === undefined) {
    url = '';
    try { if (g.textures.exists(key)) { const src = g.textures.get(key).getSourceImage() as unknown as HTMLCanvasElement; if (typeof src.toDataURL === 'function') url = src.toDataURL(); } } catch { /* no picture: the screen does without */ }
    pics.set(key, url);
  }
  return url;
}

/** Where an element is, in the game's units (for the automated browser check, which clicks by place). */
export function spotOf(e: Element): { x: number; y: number; seen: boolean } {
  const s = domScale(), L = layer!.getBoundingClientRect(), r = e.getBoundingClientRect();
  const x = (r.left + r.width / 2 - L.left) / s, y = (r.top + r.height / 2 - L.top) / s;
  const box = e.closest('.dp-scroll')?.getBoundingClientRect();
  return { x, y, seen: r.width > 0 && (!box || (r.top >= box.top - 1 && r.bottom <= box.bottom + 1)) };
}
