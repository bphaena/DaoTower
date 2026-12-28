// THE PORTRAIT SHEET: draws the portrait builder's people so that eyes (the owner's, and a reviewer's) can judge
// them. Nothing here is part of the game; it only reads `src/game/portraits/`.
//
//     node scripts/portrait-sheet.mjs
//
// It writes into `tmp/` (which it tells git to ignore, so nothing here is ever committed):
//     tmp/portrait-preview.html     open this in a browser: every dial of a portrait, live, in one page
//     tmp/portrait-sheet.html       the contact sheet as a page
//     tmp/portrait-sheet.png        the contact sheet as one picture
//     tmp/portrait-sheet-<n>-<part>.png   each part of the sheet on its own (easier to look at closely)
//
// `DST_SHEET_ONLY=<part>` draws one part; `DST_CHROME=<path>` names the browser to take the pictures with.

import { build } from 'vite';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'tmp');
mkdirSync(out, { recursive: true });
writeFileSync(resolve(out, '.gitignore'), '*\n');

// ------------------------------------------------------------------ the engine, as one script a page can hold
const built = await build({
  root, configFile: false, logLevel: 'error',
  build: { write: false, minify: false, lib: { entry: resolve(root, 'src/game/portraits/index.ts'), formats: ['iife'], name: 'Portraits' } },
});
const chunk = (Array.isArray(built) ? built[0] : built).output.find((o) => o.type === 'chunk');
const engine = chunk.code.replace(/<\/script/g, '<\\/script');

// ------------------------------------------------------------------ the contact sheet (runs in the page)
function sheet() {
  const P = window.Portraits, only = window.SHEET_ONLY || '';
  const main = document.getElementById('sheet');
  const person = (seed, sex, age, more) => Object.assign({ seed, sex, age }, more || {});
  const cell = (row, state, label, opts) => {
    const size = (opts && opts.size) || 256, box = document.createElement('figure');
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    try { P.paintPortrait(c.getContext('2d'), state, Object.assign({ size }, opts || {})); }
    catch (e) { box.classList.add('bad'); label = `${label}: ${e && e.message}`; window.SHEET_ERRORS.push(label); }
    const cap = document.createElement('figcaption');
    cap.textContent = label;
    box.append(c, cap);
    row.append(box);
    return box;
  };
  const part = (id, title, note, fill) => {
    if (only && only !== id) return;
    const sec = document.createElement('section');
    sec.id = id;
    const h = document.createElement('h2');
    h.textContent = title;
    const p = document.createElement('p');
    p.textContent = note;
    const row = document.createElement('div');
    row.className = 'row';
    sec.append(h, p, row);
    main.append(sec);
    fill(row);
  };
  const OUT = ['peasant_tunic', 'traveller_cloak', 'merchant_silk', 'innkeeper_apron', 'scholar_robe', 'daoist_sect_robe'];

  part('faces', 'Twenty-four strangers', 'Each made from nothing but a seed number and a sex: no two should look like the same person.', (row) => {
    for (let i = 0; i < 24; i++) cell(row, person(1000 + i * 7919, i % 2, 16 + ((i * 5) % 17), { outfitId: OUT[i % OUT.length] }), `seed ${1000 + i * 7919}, ${i % 2 ? 'woman' : 'man'}, ${16 + ((i * 5) % 17)}`);
  });
  part('ageing', 'Four lives', 'The same four people at 16, 28, 42, 56, 70 and 88: still themselves, visibly older.', (row) => {
    for (const [seed, sex] of [[4242, 0], [777, 1], [90210, 0], [31337, 1]]) for (const age of [16, 28, 42, 56, 70, 88]) cell(row, person(seed, sex, age, { outfitId: sex ? 'scholar_robe' : 'traveller_cloak' }), `${sex ? 'woman' : 'man'} ${seed}, age ${age}`);
  });
  part('moods', 'Eight moods', 'One man and one woman in every mood: each should read at a glance.', (row) => {
    for (const [seed, sex, age] of [[5150, 0, 27], [8086, 1, 22]]) for (const mood of P.MOODS) cell(row, person(seed, sex, age, { mood, outfitId: 'daoist_sect_robe' }), mood);
  });
  part('outfits', 'Eleven outfits', 'Every outfit on a man and on a woman.', (row) => {
    for (const outfitId of P.OUTFITS) for (const [seed, sex] of [[1212, 0], [3434, 1]]) cell(row, person(seed, sex, 30, { outfitId }), `${outfitId} (${sex ? 'woman' : 'man'})`);
  });
  part('colours', 'Faction colours', 'The same robe and armour in four factions\u2019 colours.', (row) => {
    const sets = [{ primary: '#7a1f2b', trim: '#d8b45a', faction: '#d8b45a' }, { primary: '#1f4a7a', trim: '#c9d6e8', faction: '#e8e8f0' }, { primary: '#2f6b3f', trim: '#e0c070', faction: '#f0d060' }, { primary: '#3a3a44', trim: '#b04040', faction: '#d04848' }];
    sets.forEach((colors, i) => cell(row, person(606, 0, 34, { outfitId: 'daoist_sect_robe', colors }), `sect robe ${i + 1}`));
    sets.forEach((colors, i) => cell(row, person(707, 1, 29, { outfitId: 'noble_brocade', armorId: 'lamellar_guard', colors }), `brocade + lamellar ${i + 1}`));
  });
  part('gear', 'Armour, headgear and jewelry', 'Every piece that can be put on.', (row) => {
    for (const armorId of P.ARMORS) if (armorId !== 'none') { cell(row, person(2468, 0, 36, { armorId, outfitId: 'peasant_tunic' }), armorId); cell(row, person(1357, 1, 26, { armorId, outfitId: 'traveller_cloak' }), `${armorId} (woman)`); }
    for (const headgearId of P.HEADGEAR) if (headgearId !== 'none') { cell(row, person(9090, 0, 31, { headgearId, outfitId: 'scholar_robe' }), headgearId); cell(row, person(8181, 1, 24, { headgearId, outfitId: 'merchant_silk' }), `${headgearId} (woman)`); }
    for (const jewelryId of P.JEWELRY) if (jewelryId !== 'none') { cell(row, person(7272, 1, 25, { jewelryId, outfitId: 'noble_brocade' }), jewelryId); cell(row, person(6363, 0, 45, { jewelryId, outfitId: 'merchant_silk' }), `${jewelryId} (man)`); }
  });
  part('marks', 'Twelve marks', 'Each mark alone on the same face.', (row) => {
    for (const kind of P.MARKS) cell(row, person(1111, 0, 33, { marks: [P.grantMark(1111, kind)], outfitId: 'traveller_cloak' }), kind);
  });
  part('heroes', 'Eighteen war heroes', 'Each rolled their own scars: no two the same.', (row) => {
    for (let i = 0; i < 18; i++) { const seed = 50000 + i * 104729, sex = i % 3 === 2 ? 1 : 0; const marks = P.rollMarks(seed, sex, 1); cell(row, person(seed, sex, 28 + ((i * 7) % 30), { marks, armorId: i % 2 ? 'lamellar_guard' : 'iron_plate' }), marks.map((m) => m.kind).join(' + ')); }
  });
  part('onehero', 'One hero, six days', 'The same man in different moods and clothes: his scars never move.', (row) => {
    const seed = 50000 + 4 * 104729, marks = P.rollMarks(seed, 0, 1).concat([P.grantMark(seed, 'scar_cheek_left', 'the siege')]);
    const looks = [{ mood: 'calm', armorId: 'general_gilded_armor' }, { mood: 'angry', armorId: 'iron_plate', headgearId: 'guard_helm' }, { mood: 'pleased', outfitId: 'noble_brocade' }, { mood: 'hurt', outfitId: 'prisoner_shift', overlays: ['blood'] }, { mood: 'smug', outfitId: 'traveller_cloak', headgearId: 'straw_hat' }, { mood: 'grieving', outfitId: 'peasant_tunic', overlays: ['mud'] }];
    for (const l of looks) cell(row, person(seed, 0, 41, Object.assign({ marks }, l)), `${l.mood}, ${l.armorId || l.outfitId}`);
  });
  part('overlays', 'What has just happened', 'Blood, mud, both, a bruise, sweat, drink and court paint, on one man and one woman.', (row) => {
    const sets = [['blood'], ['mud'], ['blood', 'mud'], ['bruised'], ['sweat'], ['drunkenFlush'], ['formalMakeup'], ['blood', 'mud', 'bruised', 'sweat']];
    for (const [seed, sex, age, mood] of [[2020, 0, 30, 'hurt'], [3030, 1, 23, 'afraid']]) for (const overlays of sets) cell(row, person(seed, sex, age, { overlays, mood: overlays[0] === 'drunkenFlush' ? 'pleased' : overlays[0] === 'formalMakeup' ? 'calm' : mood, outfitId: 'peasant_tunic' }), overlays.join(' + '));
  });
  part('princess', 'The princess in disguise', 'Court silk, crown and paint; then the same woman bare-faced in a commoner\u2019s clothes; then muddied on the road.', (row) => {
    for (const seed of [123456, 424242]) {
      cell(row, person(seed, 1, 19, { outfitId: 'royal_court_silk', headgearId: 'royal_crown', jewelryId: 'gold_collar', overlays: ['formalMakeup'], mood: 'calm' }), 'at court');
      cell(row, person(seed, 1, 19, { outfitId: 'commoner_disguise', overlays: ['bareFace'], mood: 'calm' }), 'bare-faced, disguised');
      cell(row, person(seed, 1, 19, { outfitId: 'commoner_disguise', headgearId: 'hood_up', overlays: ['bareFace', 'mud'], mood: 'afraid' }), 'hooded, muddy, afraid');
    }
  });
  if (P.portraitFromNpc) part('cast', 'The cast, by post', 'What `portraitFromNpc` gives each kind of person with nothing else said.', (row) => {
    const posts = ['ruler', 'heir', 'marshal', 'master', 'disciple', 'magnate', 'prodigy', 'chief', 'head', 'innkeeper', 'captain', 'smith', 'trader', 'healer', 'priest', 'scribe', 'steward'];
    posts.forEach((post, i) => cell(row, P.portraitFromNpc({ seed: 8800 + i * 31, sex: i % 2, age: ({ ruler: 52, heir: 19, marshal: 46, master: 68, disciple: 17, magnate: 49, prodigy: 16, chief: 38, head: 61, innkeeper: 44, captain: 35, smith: 41, trader: 33, healer: 57, priest: 63, scribe: 27, steward: 50 })[post] ?? 30 + ((i * 11) % 30), post, might: 2 + (i % 5) }), post));
    ['guard', 'server', 'porter', 'farmer', 'hand', 'miner', 'cutter', 'grunt'].forEach((job, i) => cell(row, P.portraitFromNpc({ seed: 9900 + i * 17, sex: (i + 1) % 2, age: 18 + ((i * 13) % 40), job }), `job: ${job}`));
  });
  part('sizes', 'Sizes, a clear ground, and the SVG twin', 'The same portrait at 256, 192, 128, 96 and 64 pixels; on a clear ground; and drawn as SVG (it must match the canvas).', (row) => {
    const st = person(5150, 0, 27, { mood: 'smug', outfitId: 'daoist_sect_robe', headgearId: 'jade_hairpin' });
    for (const size of [256, 192, 128, 96, 64]) cell(row, st, `${size} px`, { size });
    cell(row, st, 'clear ground', { transparent: true }).classList.add('checker');
    const fig = document.createElement('figure'), img = document.createElement('img'), cap = document.createElement('figcaption');
    img.src = P.portraitSvgUrl(st); img.width = 256; img.height = 256;
    cap.textContent = 'as SVG';
    fig.append(img, cap); row.append(fig);
  });
}

// ------------------------------------------------------------------ the live preview (runs in the page)
function preview() {
  const P = window.Portraits, $ = (id) => document.getElementById(id);
  const pick = (id, list, first) => { const s = $(id); for (const v of list) { const o = document.createElement('option'); o.value = v; o.textContent = v; s.append(o); } s.value = first || list[0]; s.oninput = draw; };
  const boxes = (id, list) => { const host = $(id); for (const v of list) { const l = document.createElement('label'); const b = document.createElement('input'); b.type = 'checkbox'; b.value = v; b.oninput = draw; l.append(b, document.createTextNode(' ' + v)); host.append(l); } };
  const ticked = (id) => [...$(id).querySelectorAll('input:checked')].map((b) => b.value);
  pick('mood', P.MOODS); pick('outfit', P.OUTFITS); pick('armor', P.ARMORS); pick('headgear', P.HEADGEAR); pick('jewelry', P.JEWELRY);
  boxes('overlays', P.OVERLAYS); boxes('marks', P.MARKS);
  for (const id of ['seed', 'sex', 'age', 'primary', 'trim', 'tint', 'clear']) $(id).oninput = draw;
  $('roll').onclick = () => { $('seed').value = String(Math.floor(performance.now() * 7919) % 1000000); draw(); };
  $('hero').onclick = () => { const kinds = P.rollMarks(Number($('seed').value) | 0, Number($('sex').value), 1).map((m) => m.kind); for (const b of $('marks').querySelectorAll('input')) b.checked = kinds.includes(b.value); draw(); };
  function state(age) {
    const seed = Number($('seed').value) | 0, s = { seed, sex: Number($('sex').value), age: age === undefined ? Number($('age').value) : age, mood: $('mood').value, outfitId: $('outfit').value, armorId: $('armor').value, headgearId: $('headgear').value, jewelryId: $('jewelry').value, overlays: ticked('overlays'), marks: ticked('marks').map((k) => P.grantMark(seed, k)) };
    if ($('tint').checked) s.colors = { primary: $('primary').value, trim: $('trim').value, faction: $('trim').value };
    return s;
  }
  function draw() {
    $('ageOut').textContent = $('age').value;
    const opts = { size: 512, transparent: $('clear').checked }, big = $('big');
    const ctx = big.getContext('2d');
    ctx.clearRect(0, 0, 512, 512);
    const t0 = performance.now();
    P.paintPortrait(ctx, state(), opts);
    const ms = performance.now() - t0;
    P.portraitCanvas(state(), { size: 256 });
    const t1 = performance.now();
    P.portraitCanvas(state(), { size: 256 });
    $('time').textContent = `drawn in ${ms.toFixed(1)} ms; fetched again from the cache in ${(performance.now() - t1).toFixed(3)} ms`;
    const strip = $('strip');
    strip.textContent = '';
    for (const age of [14, 22, 34, 46, 58, 70, 84]) { const c = document.createElement('canvas'); c.width = 128; c.height = 128; P.paintPortrait(c.getContext('2d'), state(age), { size: 128 }); c.title = `age ${age}`; strip.append(c); }
    const moods = $('moods');
    moods.textContent = '';
    for (const mood of P.MOODS) { const c = document.createElement('canvas'); c.width = 128; c.height = 128; P.paintPortrait(c.getContext('2d'), Object.assign(state(), { mood }), { size: 128 }); c.title = mood; moods.append(c); }
    $('json').textContent = JSON.stringify(state());
  }
  draw();
}

const css = `
  body { margin: 0; background: #1b1c22; color: #e8e4da; font: 14px/1.4 system-ui, sans-serif; }
  h1 { margin: 16px 20px 0; font-size: 22px; } h2 { margin: 0 0 2px; font-size: 18px; } p { margin: 0 0 10px; color: #a9a59a; }
  section { padding: 14px 20px 6px; width: 1608px; box-sizing: border-box; }
  .row { display: flex; flex-wrap: wrap; gap: 6px; align-items: flex-end; }
  figure { margin: 0 0 8px; width: 256px; } figure canvas, figure img { display: block; border-radius: 6px; }
  figcaption { font-size: 12px; color: #c9c4b6; padding: 3px 2px 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  figure.bad canvas { outline: 3px solid #e04040; } figure.bad figcaption { color: #ff8080; white-space: normal; }
  figure.checker canvas { background: repeating-conic-gradient(#555 0% 25%, #777 0% 50%) 0 0 / 24px 24px; }
`;
const page = (title, body, script) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${title}</title><style>${css}</style></head>
<body>${body}
<script>${engine}</script>
<script>window.SHEET_ERRORS = []; window.SHEET_ONLY = ${JSON.stringify(process.env.DST_SHEET_ONLY || '')};\n(${script})();</script>
</body></html>
`;
const sheetFile = resolve(out, 'portrait-sheet.html'), previewFile = resolve(out, 'portrait-preview.html');
writeFileSync(sheetFile, page('Portrait sheet', '<h1>DAO! SPIRIT! TOWER! &mdash; the portrait sheet</h1><main id="sheet"></main>', sheet.toString()));
writeFileSync(previewFile, page('Portrait preview', `
<h1>DAO! SPIRIT! TOWER! &mdash; the portrait builder</h1>
<style>
  .lab { display: grid; grid-template-columns: 512px 1fr; gap: 20px; padding: 14px 20px; max-width: 1500px; }
  .dials { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px 16px; align-content: start; }
  .dials label { display: block; } .dials select, .dials input[type=number] { width: 100%; box-sizing: border-box; padding: 4px; background: #2a2c35; color: inherit; border: 1px solid #555; border-radius: 4px; }
  .ticks { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 4px 14px; } .ticks b { width: 100%; }
  button { padding: 6px 12px; background: #3d5f66; color: #fff; border: 0; border-radius: 4px; cursor: pointer; }
  #big { border-radius: 10px; background: repeating-conic-gradient(#555 0% 25%, #777 0% 50%) 0 0 / 32px 32px; }
  .strip canvas { border-radius: 6px; margin: 0 4px 4px 0; } #json { font: 11px monospace; color: #8f8b80; word-break: break-all; } #time { color: #a9a59a; }
</style>
<div class="lab">
  <div><canvas id="big" width="512" height="512"></canvas><div id="time"></div></div>
  <div class="dials">
    <label>Seed <input id="seed" type="number" value="4242"></label>
    <label>Sex <select id="sex"><option value="0">man</option><option value="1">woman</option></select></label>
    <label>Age <span id="ageOut"></span> <input id="age" type="range" min="10" max="100" value="24" style="width:100%"></label>
    <label>Mood <select id="mood"></select></label>
    <label>Outfit <select id="outfit"></select></label>
    <label>Armour <select id="armor"></select></label>
    <label>Headgear <select id="headgear"></select></label>
    <label>Jewelry <select id="jewelry"></select></label>
    <label><input id="tint" type="checkbox"> Faction colours <input id="primary" type="color" value="#7a1f2b"> <input id="trim" type="color" value="#d8b45a"></label>
    <div class="ticks"><b>What has just happened</b><span id="overlays" class="ticks"></span></div>
    <div class="ticks"><b>Marks</b><span id="marks" class="ticks"></span></div>
    <div class="ticks"><button id="roll">A new stranger</button> <button id="hero">Roll a war hero's scars</button> <label><input id="clear" type="checkbox"> clear ground</label></div>
    <div class="ticks"><b>This person through life (14 to 84)</b><div id="strip" class="strip"></div></div>
    <div class="ticks"><b>Every mood</b><div id="moods" class="strip"></div></div>
    <div class="ticks" id="json"></div>
  </div>
</div>`, preview.toString()));
console.log(`wrote ${previewFile}\nwrote ${sheetFile}`);

// ------------------------------------------------------------------ the pictures
const require = createRequire(import.meta.url);
let chromium = null;
for (const name of ['playwright-core', 'playwright']) { try { chromium = require(name).chromium; break; } catch { /* the next */ } }
if (!chromium) { console.log('No Playwright here: open the two pages in a browser instead.'); process.exit(0); }
const tries = [];
if (process.env.DST_CHROME) tries.push({ executablePath: process.env.DST_CHROME });
for (const path of ['/opt/pw-browsers/chromium']) if (existsSync(path)) tries.push({ executablePath: path });
tries.push({ channel: 'msedge' }, { channel: 'chrome' }, {});
let browser = null;
for (const how of tries) { try { browser = await chromium.launch({ ...how, args: ['--no-sandbox'] }); break; } catch { /* the next */ } }
if (!browser) { console.log('No browser could be started: open the two pages in a browser instead.'); process.exit(0); }
try {
  const tab = await browser.newPage({ viewport: { width: 1608, height: 900 }, deviceScaleFactor: 1 });
  const faults = [];
  tab.on('pageerror', (e) => faults.push(String(e)));
  await tab.goto('file://' + sheetFile);
  await tab.waitForTimeout(400);
  faults.push(...await tab.evaluate(() => window.SHEET_ERRORS));
  await tab.screenshot({ path: resolve(out, 'portrait-sheet.png'), fullPage: true });
  const ids = await tab.evaluate(() => [...document.querySelectorAll('section')].map((s) => s.id));
  for (let i = 0; i < ids.length; i++) await tab.locator(`#${ids[i]}`).screenshot({ path: resolve(out, `portrait-sheet-${String(i + 1).padStart(2, '0')}-${ids[i]}.png`) });
  // (the live page too: it must at least start without a fault)
  await tab.goto('file://' + previewFile);
  await tab.waitForTimeout(300);
  await tab.screenshot({ path: resolve(out, 'portrait-preview.png'), fullPage: true });
  console.log(`wrote ${resolve(out, 'portrait-sheet.png')} and ${ids.length} parts: ${ids.join(', ')}`);
  if (faults.length) { console.log(`FAULTS (${faults.length}):\n` + faults.join('\n')); process.exitCode = 1; }
  else console.log('No faults.');
} finally { await browser.close(); }
