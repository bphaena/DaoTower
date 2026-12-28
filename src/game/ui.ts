// A tiny "draw it again every frame" helper for HUD text, bars, icons and buttons, and (V3 stage 2) the
// three pieces every bigger menu shares: tabs, text that wraps, and lists that scroll.
//
// The rules that keep this file swappable (owner, 2026-12-18: "make sure we can change it later"):
//   1. a menu only says what is in it (its rows, tabs and words) and is told what was clicked;
//   2. what a menu remembers (which tab, how far it has scrolled) is kept by the menu, and handed in;
//   3. everything a menu does goes to the rules as an action.

import Phaser from 'phaser';
import { boxOf } from './textcheck';
import { clampScroll, wrapText, type ListState } from './wrap';

/** Call first thing in every scene: makes the scene draw in 1280 x 720 units on the bigger picture. */
export function fitCamera(scene: Phaser.Scene, res: number): void {
  scene.cameras.main.setOrigin(0, 0).setZoom(res);
}

export const FONT = '"Courier New", Courier, monospace';
export const css = (n: number) => '#' + n.toString(16).padStart(6, '0');

export { clampScroll, wrapText, type ListState } from './wrap';

export class Ui {
  private texts: Phaser.GameObjects.Text[] = [];
  private images: Phaser.GameObjects.Image[] = [];
  private unders: Phaser.GameObjects.Image[] = [];
  private nt = 0;
  private ni = 0;
  private nu = 0;
  /** the buttons drawn this frame, each with its own label (for the automated check: no other words may lie on one) */
  private pressed: { x: number; y: number; w: number; h: number; own: Phaser.GameObjects.Text }[] = [];
  readonly g: Phaser.GameObjects.Graphics;
  /** set by the scene each frame: did the left mouse button go down this frame, and where is the mouse */
  click = false;
  mx = 0;
  my = 0;
  /** set by the scene each frame: how many notches the mouse wheel turned (+ = down) */
  wheel = 0;
  /** a band of the screen kept clear (in this layer's own coordinates): a word whose spot falls inside it is not drawn. The battle strip's, for the words of the world under it. */
  keep: { x0: number; y0: number; x1: number; y1: number } | null = null;
  /** More such places, the same way: the corners of the HUD on the land, where the roads' people walk under it. */
  keeps: { x0: number; y0: number; x1: number; y1: number }[] = [];
  /** the words written ON the small map this frame (a place's name on the land's map): the automated check lets those lie on it, and no others */
  readonly onMap = new Set<Phaser.GameObjects.Text>();

  constructor(private scene: Phaser.Scene, private depth: number, private scroll: number) {
    this.g = scene.add.graphics().setDepth(depth).setScrollFactor(scroll);
  }

  begin(): void { this.nt = 0; this.ni = 0; this.nu = 0; this.pressed.length = 0; this.onMap.clear(); this.g.clear(); }

  /** For the automated check: words that lie on a button that is not theirs. Empty when all is well. */
  buttonFaults(): string[] {
    const out: string[] = [];
    const texts = this.texts.slice(0, this.nt).filter((t) => t.visible && t.alpha >= 0.3 && t.text.trim());
    for (const b of this.pressed) for (const t of texts) {
      if (t === b.own || !b.own.text.trim()) continue; // (a button with no label of its own is a box a menu writes in)
      const q = boxOf(t), ox = Math.min(q.r, b.x + b.w) - Math.max(q.x, b.x), oy = Math.min(q.b, b.y + b.h) - Math.max(q.y, b.y);
      if (ox > 2 && oy > 2) out.push(`on a button: "${q.s}" lies on the button "${b.own.text.slice(0, 30)}" (at ${Math.round(Math.max(q.x, b.x))},${Math.round(Math.max(q.y, b.y))})`);
    }
    return out;
  }

  end(): void {
    for (let i = this.nt; i < this.texts.length; i++) this.texts[i].setVisible(false);
    for (let i = this.ni; i < this.images.length; i++) this.images[i].setVisible(false);
    for (let i = this.nu; i < this.unders.length; i++) this.unders[i].setVisible(false);
  }

  /** A picture over the shapes and under the words, placed by its top left corner. With cropH it shows only the
   *  rows cropY to cropY + cropH of the picture (in the picture's own pixels): for things that roll through a window. */
  under(x: number, y: number, key: string, scale = 2, tint = 0xffffff, alpha = 1, cropY = 0, cropH = -1): Phaser.GameObjects.Image {
    let im = this.unders[this.nu++];
    if (!im) {
      im = this.scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(this.depth + 0.5).setScrollFactor(this.scroll);
      this.unders.push(im);
    }
    if (im.texture.key !== key) im.setTexture(key);
    if (cropH >= 0) im.setCrop(0, cropY, im.width, cropH); else if (im.isCropped) im.setCrop();
    return im.setPosition(x, y).setScale(scale).setTint(tint).setAlpha(alpha).setVisible(true);
  }

  text(x: number, y: number, s: string, size = 16, color = '#ffffff', ox = 0, oy = 0, alpha = 1): Phaser.GameObjects.Text {
    let t = this.texts[this.nt++];
    if (!t) {
      t = this.scene.add.text(0, 0, '', { fontFamily: FONT, fontStyle: 'bold', stroke: '#0b0710', strokeThickness: 4 }).setDepth(this.depth + 1).setScrollFactor(this.scroll);
      this.texts.push(t);
    }
    const style = size + color;
    if (t.getData('s') !== style) { t.setFontSize(size).setColor(color).setData('s', style); }
    if (t.text !== s) t.setText(s);
    return t.setPosition(Math.round(x), Math.round(y)).setOrigin(ox, oy).setAlpha(alpha).setVisible(!this.hidden(x, y));
  }

  /** Whether a word at this spot is kept off the screen (`keep`): what is drawn beside a word asks, and goes with it. */
  hidden(x: number, y: number): boolean { const k = this.keep; return (!!k && x >= k.x0 && x <= k.x1 && y >= k.y0 && y <= k.y1) || this.keeps.some((q) => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1); }

  image(x: number, y: number, key: string, scale = 3, tint = 0xffffff, rotation = 0): Phaser.GameObjects.Image {
    let im = this.images[this.ni++];
    if (!im) {
      im = this.scene.add.image(0, 0, key).setDepth(this.depth + 1).setScrollFactor(this.scroll);
      this.images.push(im);
    }
    if (im.texture.key !== key) im.setTexture(key);
    return im.setPosition(x, y).setScale(scale).setTint(tint).setRotation(rotation).setVisible(true);
  }

  rect(x: number, y: number, w: number, h: number, color: number, alpha = 1): void {
    this.g.fillStyle(color, alpha).fillRect(x, y, w, h);
  }
  frame(x: number, y: number, w: number, h: number, color: number, thick = 2, alpha = 1): void {
    this.g.lineStyle(thick, color, alpha).strokeRect(x, y, w, h);
  }
  bar(x: number, y: number, w: number, h: number, frac: number, color: number, back = 0x1a1020): void {
    this.rect(x - 2, y - 2, w + 4, h + 4, 0x0b0710);
    this.rect(x, y, w, h, back);
    this.rect(x, y, Math.max(0, Math.min(1, frac)) * w, h, color);
  }
  panel(x: number, y: number, w: number, h: number, border = 0xffd23e): void {
    this.rect(x, y, w, h, 0x120a1c, 0.94);
    this.frame(x, y, w, h, border, 3);
  }
  /** Draws a button and returns true on the frame it is clicked. */
  button(x: number, y: number, w: number, h: number, label: string, enabled = true, color = 0xffd23e): boolean {
    const over = this.mx >= x && this.mx <= x + w && this.my >= y && this.my <= y + h;
    this.rect(x, y, w, h, enabled ? (over ? 0x4a2f66 : 0x2b1d3a) : 0x1c1420);
    this.frame(x, y, w, h, enabled ? color : 0x4a4a5a, 2);
    this.pressed.push({ x, y, w, h, own: this.fit(x + w / 2, y + h / 2, label, 16, enabled ? '#ffffff' : '#777788', w - 12, 0.5, 0.5) });
    return enabled && over && this.click;
  }

  /** One line of text that must not be wider than `maxW`: it is written smaller (down to `min`), and past that cut
   *  short with "…". For names and numbers of any length in a place of a fixed width. */
  fit(x: number, y: number, s: string, size: number, color: string, maxW: number, ox = 0, oy = 0, min = 10): Phaser.GameObjects.Text {
    // (the font is fixed-width: every letter is 0.6 of its size wide)
    const fits = Math.max(min, Math.min(size, Math.floor(maxW / (Math.max(1, s.length) * 0.6))));
    const room = Math.max(1, Math.floor(maxW / (fits * 0.6)));
    return this.text(x, y, s.length > room ? s.slice(0, room - 1) + '…' : s, fits, color, ox, oy);
  }

  /** A row of tabs, the active one lit. Returns the index of the tab clicked this frame, or -1. */
  tabs(x: number, y: number, labels: string[], active: number, color = 0xffd23e, w = 170, h = 34, size = 14): number {
    let hit = -1;
    labels.forEach((label, i) => {
      const tx = x + i * (w + 6), on = i === active;
      const over = this.mx >= tx && this.mx <= tx + w && this.my >= y && this.my <= y + h;
      this.rect(tx, y, w, h, on ? 0x4a2f66 : over ? 0x2b1d3a : 0x1c1420);
      this.frame(tx, y, w, h, on ? color : 0x4a4a5a, 2);
      if (on) this.rect(tx, y + h - 3, w, 3, color);
      this.text(tx + w / 2, y + h / 2, label, size, on ? '#ffffff' : '#9a8ab0', 0.5, 0.5);
      if (over && this.click && !on) hit = i;
    });
    return hit;
  }

  /** Text that wraps to fit a width. Returns how tall it came out, so the next thing can go under it. */
  wrapped(x: number, y: number, w: number, s: string, size = 12, color = '#c8b8e0'): number {
    // (the font is fixed-width: every letter is 0.6 of its size wide)
    const rows = wrapText(s, w / (size * 0.6));
    this.text(x, y, rows.join('\n'), size, color);
    return Math.ceil(rows.length * size * 1.25);
  }

  /**
   * A list that scrolls: `count` rows of `rowH`, as many as fit in `h` shown at once. The mouse wheel turns it
   * while the mouse is over it, and its bar can be clicked. `row` draws one row; the menu decides what is in it.
   * Returns the index of the row clicked this frame, or -1.
   */
  list(x: number, y: number, w: number, h: number, rowH: number, count: number, state: ListState, row: (i: number, x: number, y: number, w: number, over: boolean) => void): number {
    const shown = Math.max(1, Math.floor(h / rowH)), more = count > shown, barW = more ? 12 : 0;
    const inside = this.mx >= x && this.mx <= x + w && this.my >= y && this.my <= y + h;
    if (inside && this.wheel) state.scroll += this.wheel;
    let first = clampScroll(state, count, shown), hit = -1;
    if (more) {
      // the bar: click above or below the thumb to move a page
      const bx = x + w - barW, th = Math.max(16, (h * shown) / count), ty = y + ((h - th) * first) / (count - shown);
      this.rect(bx, y, barW, h, 0x1c1420);
      this.rect(bx + 2, ty, barW - 4, th, 0x6a5a8a);
      if (this.click && this.mx >= bx && this.mx <= bx + barW && this.my >= y && this.my <= y + h) {
        state.scroll += this.my < ty ? -shown : this.my > ty + th ? shown : 0;
        first = clampScroll(state, count, shown);
      }
    }
    for (let i = first; i < Math.min(count, first + shown); i++) {
      const ry = y + (i - first) * rowH, rw = w - barW - (more ? 4 : 0);
      const over = this.mx >= x && this.mx <= x + rw && this.my >= ry && this.my < ry + rowH;
      row(i, x, ry, rw, over);
      if (over && this.click) hit = i;
    }
    return hit;
  }
}
