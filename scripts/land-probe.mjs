// PIECE 0 OF THE CONTINUOUS WORLD: PROVE THE NUMBERS (docs/OVERWORLD_CONTINUOUS.md, section 6). Builds the game with
// its test hooks, opens it in a headless browser, and walks a view along six roads of the land, on foot (4 tiles a
// second) and at a flying sword's pace (14), printing what a frame cost, what a chunk's picture cost to paint, and
// how many pictures and trees were ever alive. Run with:  node scripts/land-probe.mjs
// (Deleted once the game itself walks the land: the browser check's part `walk` then measures the real thing.)
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const PORT = 4181, URL = `http://localhost:${PORT}/DaoTower/`;
const built = spawnSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', 'dist-check', '--logLevel', 'error'], { stdio: 'inherit', env: { ...process.env, VITE_TEST_HOOKS: '1' } });
if (built.status !== 0) { console.error('The check build failed'); process.exit(1); }
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--outDir', 'dist-check', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let browser, failed = false;
try {
  for (let i = 0; i < 40; i++) { try { if ((await fetch(URL)).ok) break; } catch { /* not up yet */ } await sleep(250); }
  try { browser = await chromium.launch({ channel: 'msedge', args: ['--enable-precise-memory-info', '--js-flags=--expose-gc'] }); } catch { browser = await chromium.launch({ channel: 'chrome', args: ['--enable-precise-memory-info', '--js-flags=--expose-gc'] }); }
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(URL);
  await page.waitForFunction('window.__dst && window.__dst.landProbe', null, { timeout: 30000 });
  await sleep(1500);
  mkdirSync('scripts/shots', { recursive: true });
  // (DST_PACES=14,14,14 walks the same roads three times at a flying sword's pace: for the memory line)
  for (const pace of (process.env.DST_PACES ?? '4,14').split(',').map(Number)) {
    await page.evaluate(`window.__dst.landProbe(${pace})`);
    await sleep(4000);
    await page.screenshot({ path: `scripts/shots/land-probe-${pace}.png` });
    await page.waitForFunction('window.__dst.landProbeResult', null, { timeout: 900000, polling: 500 });
    const r = await page.evaluate('window.__dst.landProbeResult');
    console.log(`pace ${pace} tiles/s:`, JSON.stringify(r));
    if (r.frameMs.worst > 33 || r.most.pictures > 16) failed = true;
  }
  if (errors.length) { console.error('The browser logged errors:\n' + errors.join('\n')); failed = true; }
} finally {
  await browser?.close();
  server.kill();
}
process.exit(failed ? 1 : 0);
