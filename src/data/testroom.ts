// THE TEST ROOM (the owner's brief of 2026-12-22: "a test room: a screen behind the same test switch as GOD MODE";
// built first, with the first piece of step 1: owner, "A", archive N77). One room, a set-up character and a few
// enemies that come back, in a throwaway world: nothing in it is saved and the journey in progress is not touched.
// Every piece of the work adds a scenario here. The rules are in src/sim/testroom.ts.

import type { FloorDef } from './floors';

export const TEST_FLOOR: FloorDef = {
  kind: 'test', theme: 'overworld', tileset: 'house', title: 'The Test Room',
  objective: 'Nothing here is saved  ·  ESC to leave, or to change the rules', width: 24, height: 14, // (the whole room fits on the screen)
};

export interface ScenarioDef {
  id: string;
  name: string;
  blurb: string; // on the list
  lines: string[]; // what to try, shown on the screen while you are in it: at most six lines of at most 46 letters (they stand beside the warnings in the middle of the screen)
  level: number; // your cultivation level
  boon?: number; // a true form's gift, as if you had ascended before (0.16 = +16% strain tolerance)
  weapon: { base: string; rarity: number } | null;
  offhand: { base: string; rarity: number } | null;
  robe: { base: string; rarity: number; art: string | null } | null;
  boots: { base: string; rarity: number; art: string | null } | null;
  prof: number; // proficiency level with the weapons you are given
  enemies: { type: string; n: number }[];
  enemyLevel: number;
  again: number; // seconds after the last one falls before they are back
}

export const SCENARIOS: ScenarioDef[] = [
  {
    id: 'strain', name: 'STRAIN',
    blurb: 'A sword, daggers and a Fire Blast robe at level 1. Fill the strain bar, push past it, faint, and pay in health.',
    lines: [
      'Q: the daggers. Hold ATTACK to fill the bar',
      'At the limit, let go and press again: a ring',
      'Press once more as it closes: PUSH BEYOND',
      '2 pushes, then a faint, then half your health',
      'An empty bar brings the pushes back',
      'SHIFT, SPACE, kick, C and G cost strain too',
    ],
    level: 1,
    weapon: { base: 'sword', rarity: 2 }, offhand: { base: 'daggers', rarity: 2 },
    robe: { base: 'daoist', rarity: 2, art: 'fire' }, boots: null,
    prof: 3,
    enemies: [{ type: 'hellhound', n: 2 }, { type: 'cultist', n: 1 }],
    enemyLevel: 1, again: 3,
  },
];
