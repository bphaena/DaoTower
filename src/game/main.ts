import Phaser from 'phaser';
import { EndScene } from './EndScene';
import { feedbackOpen, feedbackReady } from './feedback';
import { GameScene } from './GameScene';
import { TEST_HOOKS } from './env';
import { LandProbe } from './LandProbe';
import { TitleScene } from './TitleScene';
import { textFaults } from './textcheck';

export const GAME_W = 1280;
export const GAME_H = 720;
// The picture is drawn at this many times 1280 x 720 so text stays sharp on big screens.
// Everything in the game still thinks in 1280 x 720: each scene's camera zooms by this much.
export const RES = 2;

// every piece of text is drawn at the full picture resolution, and smoothed rather than blocky
const makeText = Phaser.GameObjects.GameObjectFactory.prototype.text;
Phaser.GameObjects.GameObjectFactory.prototype.text = function (this: Phaser.GameObjects.GameObjectFactory, ...args: Parameters<typeof makeText>) {
  const t = makeText.apply(this, args);
  t.setResolution(RES);
  t.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return t;
};

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W * RES,
  height: GAME_H * RES,
  backgroundColor: '#0b0710',
  pixelArt: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [TitleScene, GameScene, EndScene, ...(TEST_HOOKS ? [LandProbe] : [])],
  // the big picture is shrunk or stretched to the window smoothly (the pixel art is already drawn in whole pixels)
  callbacks: { postBoot: (g) => { g.canvas.style.imageRendering = 'auto'; } },
});

// handy for automated browser checks
(window as unknown as Record<string, unknown>).__dst = { game, feedbackReady, feedbackOpen, textFaults: () => textFaults(game) };
// (piece 0 of the continuous world: walk a view along the land's roads and measure it. A development or check build only)
if (TEST_HOOKS) (window as unknown as { __dst: Record<string, unknown> }).__dst.landProbe = (pace: number, seed?: number) => { for (const s of game.scene.getScenes(true)) game.scene.stop(s.scene.key); game.scene.start('LandProbe', { pace, seed }); };
