// Prints the people of worlds (Phase 4 of the overworld; the owner's go, archive N149: "point us to people:report").
// Each world is made by the game's own rules, and its people are put into words by the rules' own sentences
// (src/sim/peoplewords.ts): the crowns with their named forebears, the schools and their masters, the rich, the
// gifted and the outlawed, every place with its notables and its residents; then what the people's annals tell over
// the hundred years after if nobody acts in the world; then the same people a hundred years on.
// Written to docs/people/, a page for each world; and (piece 3) fifty conversations with people of those worlds, by
// the rules of a conversation (src/sim/dialogue.ts): docs/people/conversations.md.
//
//   npm run people:report                  the three sample worlds
//   npm run people:report -- 12345         the world of the seed 12345 (any number of seeds)
//
// The rules run here through the test file that holds the people to their health (tests/people.test.ts).
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const SAMPLES = [7919, 23757, 63352];
const asked = process.argv.slice(2).map((s) => Number(s)).filter((n) => Number.isInteger(n) && n > 0);
const seeds = asked.length ? asked : SAMPLES;
const r = spawnSync('npx vitest run tests/people.test.ts tests/dialogue.test.ts -t "the printed"', { shell: true, stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, DST_PEOPLE_REPORT: seeds.join(',') }, encoding: 'utf8' });
if (r.status !== 0) {
  console.log(r.stdout);
  console.error('\nThe people could not be printed: see the lines above.');
  process.exit(1);
}
for (const seed of seeds) {
  const text = readFileSync(`docs/people/people-${seed}.md`, 'utf8');
  // (to the screen: the count and the crowns; the whole of it is in the file)
  console.log(text.split('\n## The schools')[0]);
  console.log(`(the schools, every place, a hundred years of lives and the people a hundred years on: docs/people/people-${seed}.md)\n\n${'='.repeat(100)}\n`);
}
console.log(`Written to docs/people/: ${seeds.map((s) => `people-${s}.md`).join(', ')}, and FIFTY CONVERSATIONS to read: docs/people/conversations.md`);
