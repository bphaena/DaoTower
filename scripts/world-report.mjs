// Prints worlds (Phase 1 of the overworld, piece 2; the owner's go, archive N114: "show me 3 printed worlds").
// Each is made by the game's own rules (src/sim/worldgen.ts) and put into words by the World Sim Inspector
// (src/sim/inspect.ts): how the world stands on its first day, where you start, the map, every place, its history,
// and the same world 10, 25 and 50 years on if nobody did anything in it. Written to docs/worlds/, a page and a
// drawn map for each world.
//
//   npm run world:report                  the three sample worlds
//   npm run world:report -- 12345         the world of the seed 12345 (any number of seeds)
//
// The rules run here through the test file that holds the worlds to their health (tests/worldgen.test.ts).
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const SAMPLES = [7919, 23757, 63352];
const asked = process.argv.slice(2).map((s) => Number(s)).filter((n) => Number.isInteger(n) && n > 0);
const seeds = asked.length ? asked : SAMPLES;
const r = spawnSync('npx vitest run tests/worldgen.test.ts -t "the printed worlds"', { shell: true, stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, DST_WORLD_REPORT: seeds.join(',') }, encoding: 'utf8' });
if (r.status !== 0) {
  console.log(r.stdout);
  console.error('\nThe worlds could not be printed: see the lines above.');
  process.exit(1);
}
for (const seed of seeds) {
  const text = readFileSync(`docs/worlds/world-${seed}.md`, 'utf8');
  // (to the screen: the page down to its map; the whole of it is in the file)
  console.log(text.split('\n## The map')[0]);
  console.log(`(the map, every place, the history and the years after: docs/worlds/world-${seed}.md, with the map drawn in docs/worlds/world-${seed}.svg)\n\n${'='.repeat(100)}\n`);
}
console.log(`Written to docs/worlds/: ${seeds.map((s) => `world-${s}.md`).join(', ')}`);
