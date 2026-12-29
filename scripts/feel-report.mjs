// Plays the duels of the Tower-floor power spine (the owner's brief, archive N153 and N154; docs/ACT1_RESET_PLAN.md,
// section 7) and writes what came of them to docs/feel/duels.md: a scripted fighter of fixed skill against every kind
// of the world's people, on rungs 0 to 5. The duels are played by the game's own rules, through tests/feel.test.ts.
//
//   npm run feel:report          (about five minutes)
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const DOC = 'docs/feel/duels.md';
const r = spawnSync('npx vitest run tests/feel.test.ts -t "the printed table"', { shell: true, stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, DST_WRITE_FEEL: '1' }, encoding: 'utf8' });
if (r.status !== 0) {
  console.log(r.stdout);
  console.error('\nThe duels could not be played: see the lines above.');
  process.exit(1);
}
console.log(readFileSync(DOC, 'utf8'));
console.log(`\nWritten to ${DOC}`);
