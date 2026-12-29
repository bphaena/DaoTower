// A RUNE WORLD'S STEP: the conductor of everything on the `rune-tower` branch (Shot 1; the owner, archive N156).
//
// src/sim/sim.ts calls this once a step, after the base game's players and enemies have moved, in any world that has
// `w.rune` (the dojo, and the floors of the Tower reached through its door). The order matters:
//   a staggered fighter loses what he was doing -> each cultivator's hands (shield, strikes, techniques, clashes)
//   -> bodies are pushed apart -> every technique in the world moves -> footing -> the clash window -> the hall.

import { separateBodies } from './bodies';
import { stepClash } from './clash';
import { stepDojo } from './dojo';
import { tendFighters } from './fighter';
import { stepPoise } from './poise';
import { stepActs } from './runeExec';
import { stepRunePlay } from './runePlay';
import type { InputCmd, World } from './types';

export function stepRunes(w: World, inputs: Record<number, InputCmd>, dt: number): void {
  const r = w.rune;
  if (!r) return;
  tendFighters(w);
  for (const p of w.players) { const cmd = inputs[p.id]; if (cmd) stepRunePlay(w, p, cmd, dt); }
  separateBodies(w);
  stepActs(w, dt);
  stepPoise(w, dt);
  stepClash(w, dt);
  if (r.dojo) stepDojo(w, dt);
}
