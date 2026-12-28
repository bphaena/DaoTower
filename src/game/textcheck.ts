// WORDS THAT CANNOT BE READ. For the automated browser check (owner, 2026-12-22, archive N90: "text sometimes overlap
// making them unreadable ... what tests are you even doing"): every piece of text on the screen, in every scene that
// is up, and which of them lie over each other or run off the screen. The check asks this after every picture it
// takes and fails if there is any. Text that moves with the world (damage numbers) is not looked at.

import Phaser from 'phaser';

const W = 1280, H = 720;
export type Box = { x: number; y: number; r: number; b: number; s: string };

/** The letters of a text, without the empty band its outline and line height leave around them. */
export function boxOf(t: Phaser.GameObjects.Text): Box {
  const b = t.getBounds(), size = parseFloat(String(t.style.fontSize)) || 16, stroke = t.style.strokeThickness || 0;
  const mx = stroke / 2 + 1, my = size * 0.2 + stroke / 2 + 1;
  return { x: b.x + mx, y: b.y + my, r: b.right - mx, b: b.bottom - my, s: t.text.replace(/\s+/g, ' ').trim().slice(0, 40) };
}

function textsOf(list: Phaser.GameObjects.GameObject[], world: boolean, out: Phaser.GameObjects.Text[], alpha = 1) {
  for (const o of list) {
    const v = o as unknown as { visible?: boolean; alpha?: number; scrollFactorX?: number; list?: Phaser.GameObjects.GameObject[] };
    if (v.visible === false) continue;
    const a = alpha * (v.alpha ?? 1);
    if (o instanceof Phaser.GameObjects.Container) { textsOf(o.list, world, out, a); continue; }
    if (!(o instanceof Phaser.GameObjects.Text) || a < 0.3 || !o.text.trim()) continue;
    if (world && o.scrollFactorX !== 0) continue; // (in the game's scene: only what is fixed to the screen)
    out.push(o);
  }
}

/** Every pair of texts that overlap, and every text that runs off the screen, as plain lines. Empty when all is well. */
export function textFaults(game: Phaser.Game): string[] {
  const faults: string[] = [];
  for (const scene of game.scene.getScenes(true)) {
    const texts: Phaser.GameObjects.Text[] = [];
    textsOf(scene.children.list, scene.scene.key === 'Game', texts);
    const boxes = texts.map(boxOf).filter((q) => q.r > q.x && q.b > q.y);
    for (const q of boxes) if (q.x < -2 || q.y < -2 || q.r > W + 2 || q.b > H + 2) faults.push(`off the screen: "${q.s}" (${Math.round(q.x)},${Math.round(q.y)} to ${Math.round(q.r)},${Math.round(q.b)})`);
    // THE SMALL MAP IS A PICTURE, and no line of the HUD may lie on it (the owner, archive N153: "objective lines overlapping
    // the corner minimap"). Only a place's own name, written on the land's map on purpose, may.
    const map = scene.children.list.find((o) => o instanceof Phaser.GameObjects.Image && o.texture.key === 'minimap' && o.visible) as Phaser.GameObjects.Image | undefined;
    const onMap = (scene as unknown as { hud?: { onMap?: Set<Phaser.GameObjects.Text> } }).hud?.onMap;
    if (map) for (const t of texts) {
      if (onMap?.has(t)) continue;
      const q = boxOf(t), ox = Math.min(q.r, map.x + map.displayWidth) - Math.max(q.x, map.x), oy = Math.min(q.b, map.y + map.displayHeight) - Math.max(q.y, map.y);
      if (q.r > q.x && q.b > q.y && ox > 2 && oy > 2) faults.push(`on the small map: "${q.s}" (at ${Math.round(Math.max(q.x, map.x))},${Math.round(Math.max(q.y, map.y))})`);
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      const ox = Math.min(a.r, b.r) - Math.max(a.x, b.x), oy = Math.min(a.b, b.b) - Math.max(a.y, b.y);
      if (ox > 2 && oy > 2) faults.push(`overlap: "${a.s}" and "${b.s}" (at ${Math.round(Math.max(a.x, b.x))},${Math.round(Math.max(a.y, b.y))})`);
    }
  }
  return faults;
}
