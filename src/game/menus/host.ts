// What a menu needs from the scene that shows it. The scene itself is passed in; a menu only draws,
// and asks for things to happen by pushing actions for the rules to carry out.

import type Phaser from 'phaser';
import { RARITIES } from '../../data/rarities';
import type { Action, Gear, Player, PlayerLook, World } from '../../sim/types';
import type { Ui } from '../ui';

export const S = 3; // every art pixel is drawn 3x3 on screen
export const W = 1280, H = 720;
export type Img = Phaser.GameObjects.Image;
/** A rarity's colour, brightened where the real one is too dark to read on a dark panel. */
export const rarCol = (rarity: number) => { const r = RARITIES[rarity]; return r.color === 0x1a1022 ? 0x8a4dff : r.color; };

export type MenuHost = Phaser.Scene & {
  world: World;
  /** the player at this keyboard */
  readonly me: Player;
  /** draws in screen space */
  hud: Ui;
  /** what the player has asked for; handed to the rules on the next step */
  actions: Action[];
  paused: boolean;
  ended: boolean;
  pauseTab: 'gear' | 'pack' | 'spares' | 'controls' | 'skills' | 'wiki';
  testList: boolean; // the pause screen is showing the test room's list of scenarios
  inspect: boolean; // the pause screen is showing the World Sim Inspector (inspectorMenu.ts)
  /** where the pause screen drew each passive that can be clicked on and off, this frame (for the automated browser check) */
  spots: { x: number; y: number; what: string }[];
  /** which of the true form's things to bring into a new life (-1 = nothing) */
  echoPick: number;
  /** counts down between menu tick sounds */
  tickT: number;
  gearLook(g: Gear | null): { key: string; tint: number; glow: number | null; soft: number };
  lookStep(part: keyof PlayerLook, by: number): Action;
};
