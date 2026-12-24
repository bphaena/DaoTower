// THE DEEP SOAK (the owner, 2026-12-23, archive N124: "make it run a 1,000 year test (10,000 would be better if
// possible)"). Runs worlds ten thousand years past their first day with nobody acting in them, by the game's own
// rules, holds each to the long run's lines (LONGEVITY in src/data/overworld.ts) and prints a summary: wars fought,
// kingdoms risen and fallen, the saved size, the time it took.
//
//   npm run world:soak                 ten thousand years, the soak's own worlds
//   npm run world:soak -- 3000         another number of years (never past WORLDS.farthest)
//
// It takes some seconds a world, so it is not part of `npm test`: the thousand-year test is. The rules run here
// through the test file that holds the long run (tests/longevity.test.ts).
import { spawnSync } from 'node:child_process';

const years = Number(process.argv[2]);
const env = { ...process.env, DST_SOAK: '1', ...(Number.isInteger(years) && years > 0 ? { DST_SOAK_YEARS: String(years) } : {}) };
const r = spawnSync('npx vitest run tests/longevity.test.ts -t "the deep soak" --silent=false', { shell: true, stdio: ['ignore', 'pipe', 'inherit'], env, encoding: 'utf8' });
const out = r.stdout ?? '';
const from = out.indexOf('THE DEEP SOAK');
// (the summary alone when all is well; everything when it is not)
if (r.status === 0 && from >= 0) console.log(out.slice(from).split('\n').filter((l) => l.startsWith('THE DEEP SOAK') || l.startsWith('  world ')).join('\n'), '\n\nEvery world held to the long run\'s lines.');
else { console.log(out); console.error('\nThe deep soak failed: see the lines above.'); process.exit(1); }
