// WHAT THE RUNE DOJO'S SCREENS REMEMBER (Shot 1 of the `rune-tower` branch; archive N156): which of them is open,
// which technique and which tab the workbench shows, the words rising over the mats. Nothing here is a rule of the
// game: the rules are src/sim/runes.ts and its neighbours, and everything a screen asks of them is one action.

import type Phaser from 'phaser';
import { STARTER_SKILLS, type RuneTab } from '../data/runes';
import { techLabel } from '../sim/sim';
import type { MenuHost } from './menus/host';
import type { Ui } from './ui';

/** The scene, as the rune world's screens need it. */
export type RuneHost = MenuHost & {
  wui: Ui;
  hitstop: number;
  keys: Record<string, Phaser.Input.Keyboard.Key>;
  say(text: string, sub: string, color: string, seconds: number): void;
};

export interface Call { text: string; sub?: string; x: number; y: number; at: number; dur: number; size: number; color: string }
export interface Fx { kind: 'arc' | 'burst' | 'beam' | 'line' | 'spark' | 'ring'; x: number; y: number; a: number; b: number; c: number; color: number; at: number; dur: number }
export interface Punch { at: number; aim: number; hand: number; pose: 'strike' | 'cast' | 'none'; form: string }

export const RV = {
  bench: false, rack: false, tuner: false,
  slot: 0, // the technique the workbench shows: 0 to 3, or 4 for the weapon's own
  tab: 'form' as RuneTab,
  copied: '', // the numbers last copied from the tuner
  fresh: 0, // (bumped when the tuner's sliders must be laid again)
  now: 0,
  calls: [] as Call[],
  fx: [] as Fx[],
  punch: {} as Record<number, Punch>,
  said: null as { text: string; id: number; at: number } | null, // what a master last said aloud
  big: null as Call | null, // the one great callout (COUNTER!): the HUD draws it, in a place of its own
  flash: null as { color: number; a: number; dur: number; at: number } | null, // the screen's colour for a moment (never so much that the fight is hidden)
  hands: {} as Record<number, Phaser.GameObjects.Image[]>,
  space: null as Phaser.Input.Keyboard.Key | null,
};
export function resetRuneView(): void {
  RV.bench = RV.rack = RV.tuner = false; RV.slot = 0; RV.tab = 'form'; RV.copied = ''; RV.fresh = 0;
  RV.calls = []; RV.fx = []; RV.punch = {}; RV.said = null; RV.big = null; RV.flash = null; RV.hands = {}; RV.space = null;
}
/** What a technique is called: a starter's own name, or its runes' ("FIRE · SLASH"). */
export function skillName(runes: readonly string[]): string {
  const s = STARTER_SKILLS.find((x) => x.runes.join() === runes.join());
  return s ? s.name : runes.length ? techLabel(runes) : 'EMPTY';
}
/** A click on a web-page button leaves the keys with it: they are given back to the game at once (Space is the shield, not "press that button again"). */
export const letGo = (): void => { (document.activeElement as HTMLElement | null)?.blur?.(); };
