// Opens the published game and checks it starts with no errors.
//   node scripts/live-check.mjs          checks the beta link (the newest code)
//   node scripts/live-check.mjs main     checks the main game link
//   node scripts/live-check.mjs v2       checks a frozen version
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
const WHICH = process.argv[2] ?? 'beta';
const URL = 'https://bphaena.github.io/DaoTower/' + (WHICH === 'main' ? '' : WHICH + '/');
mkdirSync('scripts/shots', { recursive: true });
let browser;
try { browser = await chromium.launch({ channel: 'msedge' }); } catch { browser = await chromium.launch({ channel: 'chrome' }); }
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
const res = await page.goto(URL);
await new Promise((r) => setTimeout(r, 2500));
await page.screenshot({ path: 'scripts/shots/live-title.png' });
await page.keyboard.press('n'); // new game
await new Promise((r) => setTimeout(r, 500));
await page.keyboard.press('1'); // Normal
await new Promise((r) => setTimeout(r, 800));
await page.keyboard.press('Enter'); // V2 on: the look screen (V1 has none, where this does nothing)
await new Promise((r) => setTimeout(r, 2500));
const ok = await page.evaluate('!!(window.__dst && window.__dst.world && window.__dst.world().players[0].hp > 0 && ["town", "overworld"].includes(window.__dst.world().loc.kind))');
await page.screenshot({ path: 'scripts/shots/live.png' });
await browser.close();
console.log(`${URL}  HTTP ${res.status()}, game running: ${ok}, errors: ${errors.length ? errors.join(' | ') : 'none'}`);
process.exit(ok && !errors.length ? 0 : 1);
