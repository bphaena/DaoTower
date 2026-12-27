// TEST RULES (owner, 2026-12-18: "Advanced difficulty menu to customize game rules for testing purposes.
// (keep inventory, enemy health, loot rarities, etc)"). Switches on the pause screen, beside GOD MODE and
// INSTAKILL. Like those two they belong to the session, not the save: they are off again every time the
// game is loaded. The choices are TEST_RULES in src/data/balance.ts.

import { TEST_RULES } from '../data/balance';
import { RARITY_MAX } from '../data/rarities';
import type { Player, World } from './types';

export type Switch = 'god' | 'kill' | 'keep' | 'calm' | 'lore' | 'map' | 'roads'; // roads: nobody stops the party on a road (src/sim/travel.ts); // lore: the wiki reads as known in full (src/sim/wiki.ts); map: the world map shows every place (src/sim/atlas.ts)
export type Dial = 'enemyHp' | 'loot' | 'time'; // time: how fast the world's clock runs (owner, archive N104: "We can have a slider for testing")

/** The switches a new session starts with: everything off, everything as the game is meant to be. */
export const noCheats = (): World['cheats'] => ({ god: false, kill: false, keep: false, calm: false, enemyHp: 1, loot: 0, time: 1 });

/** Turn a test switch on or off. The screen calls this directly from the pause screen, where the world is standing still. */
export function setCheat(w: World, which: Switch, on: boolean): void {
  w.cheats[which] = on;
}

/** Turn a dial to its next setting (and round again to the first). Enemies already on the floor change with it. */
export function turnDial(w: World, which: Dial): void {
  const steps = TEST_RULES[which], was = w.cheats[which];
  const now = steps[(steps.indexOf(was) + 1) % steps.length];
  w.cheats[which] = now;
  if (which === 'enemyHp') for (const e of w.enemies) {
    const part = e.hp / e.maxHp;
    e.maxHp = Math.max(1, Math.round((e.maxHp / was) * now));
    e.hp = Math.max(1, Math.round(e.maxHp * part));
  }
}

/** A gift of gems for testing (owner, 2026-12-25, archive N137: "I need a button to give myself gems for testing").
 *  Unlike the switches it is no state of the session: the gems are the player's own and are saved with the journey.
 *  They are not counted among the gems a life earned. */
export function giveGems(p: Player, n: number = TEST_RULES.gems): void {
  p.gems = Math.max(0, Math.min(TEST_RULES.gemsMost, Math.floor(p.gems + n)));
}

/** The best tier a drop may be, with the loot dial turned. */
export const lootCap = (w: World, cap: number): number => Math.min(RARITY_MAX, cap + w.cheats.loot);
/** How lucky a drop is, with the loot dial turned. */
export const lootLuck = (w: World, luck: number): number => luck * (1 + w.cheats.loot * TEST_RULES.lootLuckPerTier);

/** Is anything switched on? And what, in a few words (for the corner of the screen). */
export function cheatsOn(w: World): string[] {
  const c = w.cheats, out: string[] = [];
  if (c.god) out.push('god mode');
  if (c.kill) out.push('instakill');
  if (c.keep) out.push('nothing lost on death');
  if (c.calm) out.push('no strain');
  if (c.lore) out.push('wiki known in full');
  if (c.enemyHp !== 1) out.push(`enemy health x${c.enemyHp}`);
  if (c.loot) out.push(`loot +${c.loot} tier${c.loot > 1 ? 's' : ''}`);
  if (c.time !== 1) out.push(`clock x${c.time}`);
  if (c.map) out.push('whole map shown');
  return out;
}
