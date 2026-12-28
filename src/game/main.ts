import Phaser from 'phaser';
import { EndScene } from './EndScene';
import { domModal, domScreens } from './dom';
import { domFaults } from './domcheck';
import { feedbackOpen, feedbackReady, openFeedback } from './feedback';
import { GameScene } from './GameScene';
import { TEST_HOOKS } from './env';
import { TitleScene } from './TitleScene';
import { initStorage, lastExport, savePending, saveText, storageMode } from './storage';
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

// THE SAVE IS READ FIRST, once, and then lives in memory (src/game/storage.ts): no screen ever waits for it.
function start(): void {
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W * RES,
  height: GAME_H * RES,
  backgroundColor: '#0b0710',
  pixelArt: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [TitleScene, GameScene, EndScene],
  // the big picture is shrunk or stretched to the window smoothly (the pixel art is already drawn in whole pixels)
  callbacks: { postBoot: (g) => { g.canvas.style.imageRendering = 'auto'; } },
});

// handy for automated browser checks
(window as unknown as Record<string, unknown>).__dst = { game, feedbackReady, feedbackOpen, textFaults: () => [...textFaults(game), ...domFaults()], domScreens, domModal, feedbackShow: TEST_HOOKS ? () => openFeedback(game, undefined, true) : undefined, storageMode, savePending, saveText, lastExport };
}
void initStorage().then(start, start);
