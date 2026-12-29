// A PERSON IS A PEER, NOT FODDER (Reset Pass 1, piece 1B: docs/ACT1_RESET_PLAN.md, 5.1). The one place that says what
// one of the world's people is worth in a fight: his KIT (a row of MARTIAL, src/data/martial.ts), the RUNG he stands
// on (src/sim/spine.ts), and from those his health and his blow (`arm`). src/sim/presence.ts stands a place's people
// up through `standUp`; src/sim/muster.ts arms the roads' through `arm`.
//
// "A body's level is its rung and one": the level over his head is the floor of the Tower you must have cleared to
// stand level with him, plus one, as a floor's enemies are numbered.

import { ENEMIES, MAIN_BLOW } from '../data/enemies';
import { MARTIAL, MASTER_POSTS, WATCH_BOW } from '../data/martial';
import { heroAt } from './ceiling';
import { enemyDamageMult } from './core';
import { spawnEnemy } from './enemies';
import type { Enemy, World } from './types';

/** How one of the world's people fights: his row of MARTIAL and the rung he stands on. */
export interface Kit { k: string; rung: number }

/** The kit of a named person: a school's master has the master's, everyone else who is named the sword's. */
export const kitOfPost = (post: string | undefined): string => (post && MASTER_POSTS.includes(post) ? 'master' : 'sword');
/** The kit of one of a place's watch: one in three (by his own seed) carries a bow. */
export const kitOfWatch = (seed: number): string => ((seed >>> 0) % WATCH_BOW === 0 ? 'bow' : 'spear');

/**
 * ARM A BODY: he stands on this rung, his level is the rung and one, his health is so many seconds of a peer's fire
 * and his main blow is so many to fell a peer (his row of MARTIAL). Whatever else his kind's row says of him (his
 * speed, his reach, how long he winds up) is his still.
 */
export function arm(w: World, e: Enemy, k: string, rung: number): void {
  const row = MARTIAL[k] ?? MARTIAL.folk, h = heroAt(rung), def = ENEMIES[e.type];
  e.rung = rung; e.level = rung + 1;
  e.maxHp = Math.max(1, Math.round(h.dps * row.fell * w.cheats.enemyHp)); e.hp = e.maxHp;
  const main = def.ai[MAIN_BLOW[def.behavior] ?? ''] || 10;
  e.mods.damage = 1;
  e.mods.damage = h.hp / row.blows / (main * enemyDamageMult(e));
}
/** What a body of this kit and rung is worth: its health, and what its main blow lands for on a peer (before the spine's weight). For the tables and the tests. */
export function worth(k: string, rung: number): { hp: number; blow: number } {
  const row = MARTIAL[k] ?? MARTIAL.folk, h = heroAt(rung);
  return { hp: Math.round(h.dps * row.fell), blow: h.hp / row.blows };
}

/** STAND ONE OF THE WORLD'S PEOPLE UP as a body: his kit's row of ENEMIES (his own look's, for one who is no fighter), drawn with his own look, armed by his kit and rung. */
export function standUp(w: World, look: string, kit: Kit, x: number, y: number): Enemy {
  const row = MARTIAL[kit.k] ?? MARTIAL.folk, type = row.type && ENEMIES[row.type] ? row.type : look;
  const e = spawnEnemy(w, type, x, y, kit.rung + 1);
  if (type !== look) e.look = look;
  arm(w, e, kit.k, kit.rung);
  return e;
}
