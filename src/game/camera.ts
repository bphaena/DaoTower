// THE CAMERA: how the view follows you, awareness (holding Z pulls it out), and which camera draws what. The two cameras
// are made in GameScene.create. Moved out of GameScene.ts as it was (handoff task 29, 2026-12-21).

import type Phaser from 'phaser';
import { AWARENESS, TILE } from '../data/balance';
import { type InputCmd, type Player, type World } from '../sim/types';
import { RES } from './main';
import { H, W } from './menus/host';
import { HUD_SAFE, roomAxis } from './safe';

/** What the camera needs from the scene. */
export type CameraHost = Phaser.Scene & {
  readonly me: Player;
  readonly world: World;
  readonly paused: boolean;
  readonly keys: Record<string, Phaser.Input.Keyboard.Key>;
  /** how much more of the world the view shows (1 = as normal) */
  aware: number;
  /** jump to the player this frame instead of easing there */
  snapCamera: boolean;
  /** draws the HUD, the map and the menus (the main camera draws the world) */
  readonly hudCam?: Phaser.Cameras.Scene2D.Camera;
};

/** Awareness (handoff task 12): holding Z while standing still and not attacking pulls the view out, further at higher
 *  levels (AWARENESS in src/data/balance.ts). Moving, attacking, kicking, dashing, being hit, a menu or letting go
 *  brings it back quickly. Only the view changes. */
export function updateAwareness(m: CameraHost, cmd: InputCmd, dt: number) {
  const p = m.me, A = AWARENESS;
  const focus = !!m.keys.Z?.isDown && !m.paused && !p.menu && !p.dead && cmd.moveX === 0 && cmd.moveY === 0
    && !cmd.fire && !cmd.kick && p.dashT <= 0 && p.hurtT <= 0;
  const want = focus ? Math.min(A.max, A.base + A.perLevel * (p.level - 1)) : 1;
  m.aware += (want - m.aware) * (1 - Math.exp(-dt / (want > m.aware ? A.pullOut : A.snapBack)));
  if (Math.abs(want - m.aware) < 0.002) m.aware = want;
}

/** Each object is drawn by one camera: the HUD's if it does not scroll with the world, otherwise the world's. */
export function filterCameras(m: CameraHost) {
  const hudCam = m.hudCam, main = m.cameras.main;
  if (!hudCam) return;
  for (const o of m.children.list) o.cameraFilter = (o as unknown as { scrollFactorX: number }).scrollFactorX === 0 ? main.id : hudCam.id;
  // one shake for the whole screen: the HUD's camera takes the world camera's jolt for this frame. (The engine keeps a
  // jolt in the camera's own units, and it lands on the screen times the camera's zoom: hence the ratio. These two
  // fields are the engine's own, not part of what it promises; the browser check proves they still do this.)
  type Jolt = { isRunning: boolean; _offsetX: number; _offsetY: number };
  const a = main.shakeEffect as unknown as Jolt, b = hudCam.shakeEffect as unknown as Jolt;
  if (a.isRunning && b.isRunning) { const k = main.zoom / hudCam.zoom; b._offsetX = a._offsetX * k; b._offsetY = a._offsetY * k; }
}

export function updateCamera(m: CameraHost, dt: number) {
  const cam = m.cameras.main, p = m.me, ptr = m.input.activePointer, z = m.aware, was = RES / cam.zoom;
  // the camera shows W * z by H * z of the world (awareness pulls it out). What follows you, easing, is the middle of
  // the view, a little ahead toward the mouse; so the view pulls out around you, not around its top left corner
  const cx = cam.scrollX + (W * was) / 2, cy = cam.scrollY + (H * was) / 2;
  // (inside a building the view follows you, and stops where the room's edge would come further in than the HUD's own
  // band: src/game/safe.ts. The owner, archive N153: a room held still hid you under the HUD at its edges)
  const f = m.world.floor, room = m.world.loc.kind === 'room' || (!!m.world.rune && m.world.loc.kind === 'test'), S = HUD_SAFE; // (the Rune Dojo is one big room)
  const tx = room ? roomAxis(p.x, f.w * TILE, W * z, S.side * z, S.side * z) : p.x + (ptr.x / RES - W / 2) * 0.18;
  // (out of doors, while you speak, the view stands a little lower: the panel along the foot of the screen cut both speakers at the knee)
  const speaking = p.menu?.kind === 'talk' || p.menu?.kind === 'parley';
  const ty = room ? roomAxis(p.y - 20, f.h * TILE, H * z, S.top * z, (p.menu?.kind === 'talk' ? S.talk : S.bottom) * z) : p.y - 20 + (speaking ? S.lift * z : (ptr.y / RES - H / 2) * 0.18);
  const k = m.snapCamera ? 1 : 1 - Math.pow(0.0005, dt);
  m.snapCamera = false;
  cam.setZoom(RES / z);
  cam.scrollX = cx + (tx - cx) * k - (W * z) / 2;
  cam.scrollY = cy + (ty - cy) * k - (H * z) / 2;
}
