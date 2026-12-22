// Opens the testers' guide (public/guide/index.html) in a real browser and checks it:
// every link inside the page leads somewhere, every picture loads, the side list marks the
// section on screen, a tick is remembered, the light/dark switch works, and a phone-wide
// screen never has to scroll sideways. Pictures land in scripts/shots/guide-*.png.
//   npm run check:guide                        the file in public/guide
//   npm run check:guide -- <address>           a served copy, for example the beta's
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const url = process.argv[2] || pathToFileURL(resolve('public/guide/index.html')).href;
const out = resolve('scripts/shots');
mkdirSync(out, { recursive: true });

let browser;
try { browser = await chromium.launch({ channel: 'msedge' }); } catch { browser = await chromium.launch({ channel: 'chrome' }); }
const problems = [];
const run = async (name, width, height, fn) => {
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: 'dark' });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`${name}: console error: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`${name}: page error: ${e.message}`));
  await page.goto(url);
  await page.waitForLoadState('load');
  await fn(page, name);
  await ctx.close();
};
const shot = (page, n) => page.screenshot({ path: join(out, `guide-${n}.png`) });
const to = async (page, id) => { await page.evaluate((i) => { document.getElementById(i).scrollIntoView({ behavior: 'instant' }); }, id); await page.waitForTimeout(250); };

await run('desk', 1280, 800, async (page, n) => {
  const r = await page.evaluate(async () => {
    const bad = [];
    for (const a of document.querySelectorAll('a[href^="#"]')) if (!document.getElementById(a.getAttribute('href').slice(1))) bad.push('dead link ' + a.getAttribute('href'));
    const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
    for (const i of new Set(ids)) if (ids.filter((x) => x === i).length > 1) bad.push('id used twice: ' + i);
    for (const im of document.images) im.loading = 'eager';
    await Promise.all([...document.images].map((im) => (im.complete ? 0 : new Promise((ok) => { im.onload = im.onerror = ok; }))));
    for (const im of document.images) if (!im.naturalWidth) bad.push('picture did not load: ' + im.getAttribute('src'));
    const boxes = [...document.querySelectorAll('#trylist input')].map((b) => b.dataset.id);
    if (new Set(boxes).size !== boxes.length) bad.push('a tick box id is used twice');
    const sections = document.querySelectorAll('main section').length, listed = document.querySelectorAll('.side ol a').length;
    if (sections !== listed) bad.push(`${sections} sections but ${listed} lines in the side list`);
    if (document.documentElement.scrollWidth > innerWidth) bad.push('the page is wider than the screen');
    return { bad, boxes: boxes.length };
  });
  problems.push(...r.bad.map((b) => `${n}: ${b}`));
  await shot(page, 'top');
  await page.evaluate(() => document.querySelector('.legend').scrollIntoView({ block: 'end', behavior: 'instant' })); await page.waitForTimeout(250);
  await shot(page, 'screen');
  for (const id of ['weapons', 'machine', 'floor', 'try']) { await to(page, id); await shot(page, id); }
  const on = await page.evaluate(() => document.querySelector('.side a.on')?.getAttribute('href'));
  if (on !== '#try') problems.push(`${n}: the side list marks ${on}, not #try`);
  await page.click('#trylist input');
  const c = await page.textContent('#count');
  if (c !== `1 of ${r.boxes} done`) problems.push(`${n}: the count says "${c}"`);
  await page.reload();
  if (!(await page.isChecked('#trylist input'))) problems.push(`${n}: the tick was forgotten`);
  await page.click('#theme');
  const t = await page.evaluate(() => document.documentElement.dataset.theme);
  if (t !== 'light') problems.push(`${n}: the switch left the page ${t}`);
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(200);
  await shot(page, 'light-top');
  await to(page, 'machine'); await shot(page, 'light-machine');
});

await run('phone', 390, 800, async (page, n) => {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (wide > 0) problems.push(`${n}: the page is ${wide}px wider than the screen`);
  await shot(page, 'phone-top');
  await page.click('#menu'); await page.waitForTimeout(300);
  await shot(page, 'phone-menu');
  await page.click('.side a[href="#machine"]'); await page.waitForTimeout(400);
  if (await page.evaluate(() => document.body.classList.contains('open'))) problems.push(`${n}: the list stayed open after a click`);
  await shot(page, 'phone-machine');
});

await browser.close();
console.log(problems.length ? 'GUIDE CHECK FAILED:\n' + problems.join('\n') : 'GUIDE CHECK PASSED');
process.exit(problems.length ? 1 : 0);
