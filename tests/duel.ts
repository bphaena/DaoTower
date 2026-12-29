// THE DUELIST (Reset Pass 1, piece 1B: docs/ACT1_RESET_PLAN.md, section 7). A scripted fighter of FIXED skill plays a
// duel against one of the world's people, so that a test can ask what the sums never did: "can a newcomer kill the
// captain of the watch?"
//
// - AVERAGE: keeps its distance, circles, fires, never parries, dashes once when a told blow is shown.
// - PLAIN: stands and fires.
// The fighter is a first life on a rung, exactly as the peer table measures one (`heroAt`, src/sim/ceiling.ts): the
// level of that rung, the plain dart it would hold, nothing worn. The other is a body of the peer table
// (src/sim/martial.ts) on his own rung. Dice are the world's own, from the seed it was made with.
//
// The tests that use it: tests/feel.test.ts. The table it prints: docs/feel/duels.md (`npm run feel:report`).

import { PLAYER, TILE } from '../src/data/balance';
import { MARTIAL } from '../src/data/martial';
import { heroAt } from '../src/sim/ceiling';
import { makeGear, rarityCap, refreshMaxHp } from '../src/sim/gear';
import { standUp, worth } from '../src/sim/martial';
import { createTestWorld, step } from '../src/sim/sim';
import { pressure } from '../src/sim/spine';
import { emptyInput, T_FLOOR, T_WALL, type Enemy, type InputCmd, type Player, type World } from '../src/sim/types';

export type Skill = 'average' | 'plain';
export interface Foe { kit: string; rung: number }
export interface Duel { won: boolean; seconds: number; hp: number; foe: number }

/** What a body of the peer table is drawn as (its picture only: the kit decides how it fights). */
const LOOK: Record<string, string> = { folk: 'townsman', spear: 'guard', bow: 'guard', sword: 'captain', master: 'elder' };
/** The bodies of the plan's table 5.1 that are built in this piece, by their kit. */
export const BODIES: { kit: string; name: string }[] = [
  { kit: 'folk', name: 'militia (a townsman with nerve)' },
  { kit: 'spear', name: 'watch, spear' },
  { kit: 'bow', name: 'watch, bow' },
  { kit: 'sword', name: 'captain' },
  { kit: 'master', name: 'master' },
];

/** The duelling ground, in tiles: a bare yard with a wall round it (wide enough to circle in: a town's square is about so). */
const YARD = { w: 56, h: 40 };
/**
 * A world to duel in: the test room, its floor made one bare yard (open ground: the land round a home is all trees
 * and walls, and a duel there measures the trees). The spine weighs there as anywhere outside the Tower. One a seed:
 * its dice run on from duel to duel.
 */
export function arena(seed: number): World {
  const w = createTestWorld(seed, '');
  w.test = 'duel'; // (no scene of the room: nothing is set down again when the yard is empty)
  w.enemies = []; w.pickups = [];
  const f = w.floor, p = w.players[0];
  f.w = YARD.w; f.h = YARD.h; f.props = [];
  f.tiles = new Uint8Array(YARD.w * YARD.h).fill(T_FLOOR);
  for (let x = 0; x < YARD.w; x++) { f.tiles[x] = T_WALL; f.tiles[x + (YARD.h - 1) * YARD.w] = T_WALL; }
  for (let y = 0; y < YARD.h; y++) { f.tiles[y * YARD.w] = T_WALL; f.tiles[YARD.w - 1 + y * YARD.w] = T_WALL; }
  p.x = (YARD.w * TILE) / 2; p.y = (YARD.h * TILE) / 2;
  f.spawn = { x: p.x, y: p.y };
  (w as World & { arena: { x: number; y: number } }).arena = { x: p.x, y: p.y };
  return w;
}

/** The first player becomes a first life on this rung, whole: as `heroAt` measures it. */
export function hero(w: World, rung: number): Player {
  const p = w.players[0], at = (w as World & { arena: { x: number; y: number } }).arena;
  p.x = at.x; p.y = at.y;
  w.run.seals = rung;
  delete w.run.broken; delete p.frail;
  p.level = rung + 1;
  p.weapon = makeGear(9000 + rung, PLAYER.startWeapon, rung < 1 ? 0 : Math.max(0, rarityCap(rung) - 1));
  p.offhand = null; p.robe = null; p.boots = null;
  p.dead = false; p.menu = null; p.fireCd = 0; p.reloadT = 0; p.dashCd = 0; p.invuln = 0; p.strain = 0; p.linger = 0;
  refreshMaxHp(p);
  p.hp = p.maxHp;
  return p;
}

/** One step's keys for the scripted fighter. `st`: what it remembers (which way it circles, the told blow it has dashed for). */
function keys(w: World, p: Player, e: Enemy, skill: Skill, st: { turn: number; told: number; t: number }): InputCmd {
  const cmd = emptyInput();
  cmd.aimX = e.x; cmd.aimY = e.y - 6; cmd.fire = true;
  if (skill === 'plain') return cmd;
  const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
  // it keeps between 230 and 330 pixels off, and walks round him (the other way every few seconds, or when a wall stops it)
  st.t += 1 / 60;
  if (st.t > 3.5) { st.t = 0; st.turn = -st.turn; }
  const far = d > 330 ? 1 : d < 230 ? -1 : 0;
  cmd.moveX = ux * far - uy * st.turn * 0.8; cmd.moveY = uy * far + ux * st.turn * 0.8;
  // a told blow (a wind-up) within its reach: one dash, sideways, for that blow
  const winding = e.stunT <= 0 && (e.state === 'windup' || e.state.endsWith('Wind'));
  if (!winding) st.told = 0;
  else if (!st.told && d < 420) { st.told = 1; cmd.dash = true; cmd.moveX = -uy * st.turn; cmd.moveY = ux * st.turn; }
  return cmd;
}

/**
 * ONE DUEL: a first life on `rung` against one body, to the fall of either or `most` seconds (then it is not won).
 * Whatever else walked in is taken off first. The foe is whole and has drawn.
 */
export function duel(w: World, rung: number, foe: Foe, skill: Skill, most = 60): Duel {
  const p = hero(w, rung), nth = ((w as World & { duels?: number }).duels = ((w as World & { duels?: number }).duels ?? 0) + 1);
  w.enemies = []; w.projectiles = []; w.zones = []; w.shockwaves = []; w.beams = [];
  delete w.alarm; delete w.fallen; delete w.parley;
  w.deathT = 0; w.status = 'playing';
  // (no two duels of a world begin alike: he stands on another side of it each time, a little nearer or further, and it circles the other way)
  const a = nth * 2.4, far = 240 + (nth % 3) * 40;
  const e = standUp(w, LOOK[foe.kit] ?? 'townsman', { k: foe.kit, rung: foe.rung }, p.x + Math.cos(a) * far, p.y + Math.sin(a) * far);
  e.angry = true;
  const st = { turn: nth % 2 ? 1 : -1, told: 0, t: (nth % 4) * 0.8 };
  let n = 0;
  for (; n < most * 60 && !p.dead && !e.dead; n++) { step(w, { [p.id]: keys(w, p, e, skill, st) }); }
  const out = { won: e.dead && !p.dead, seconds: n / 60, hp: p.dead ? 0 : p.hp, foe: e.dead ? 0 : e.hp / e.maxHp };
  // (the fallen get up for the next duel: nothing of this one is left behind)
  w.enemies = []; w.deathT = 0; delete w.fallen; delete w.fellTo;
  p.dead = false;
  return out;
}

/** ON PAPER: the seconds of his fire a first life on `rung` needs to fell this body, and the blows of the body's that fell it (the spine's weight counted in). */
export function paper(rung: number, foe: Foe): { seconds: number; blows: number } {
  const h = heroAt(rung), v = worth(foe.kit, foe.rung), pr = pressure(rung, foe.rung);
  return { seconds: v.hp / (h.dps * pr.yours), blows: h.hp / (v.blow * pr.his) };
}
export const kitOf = (k: string): boolean => !!MARTIAL[k];
