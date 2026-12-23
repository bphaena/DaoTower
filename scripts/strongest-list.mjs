// Prints the list of the strongest thing on each floor (the owner's brief, archive N67 and N107) and writes it to
// docs/STRONGEST_BY_FLOOR.md. The list is made by the game's own rules (src/sim/ceiling.ts), run here through the
// test that guards the printed copy.
//
//   npm run list:strongest
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const DOC = 'docs/STRONGEST_BY_FLOOR.md';
const r = spawnSync('npx vitest run tests/ceiling.test.ts -t "the printed list"', { shell: true, stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, DST_WRITE_LIST: '1' }, encoding: 'utf8' });
if (r.status !== 0) {
  console.log(r.stdout);
  console.error('\nThe list could not be made: see the lines above.');
  process.exit(1);
}
console.log(readFileSync(DOC, 'utf8'));
console.log(`\nWritten to ${DOC}`);
