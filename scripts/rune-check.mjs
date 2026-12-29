// THE RUNE DOJO, PLAYED IN A REAL BROWSER (Shot 1 of the `rune-tower` branch; the owner, archive N156):
//   Title -> RUNE DOJO -> Workbench -> Dummy combo -> Qi Shield -> Clash Counter -> Adaptive Master -> Live Tuner -> Weapon Rack -> Tower Portal
// It builds its own copy of the game (in dist-rune) with the test hooks on, plays it headless, saves pictures to
// scripts/shots-rune, and fails if anything is wrong or the browser logs any error.
// Run with:  npm run check:rune
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { chromium } from 'playwright-core';

const PORT = 4183, URL = `http://localhost:${PORT}/DaoTower/`, SHOTS = 'scripts/shots-rune';
rmSync(SHOTS, { recursive: true, force: true });
mkdirSync(SHOTS, { recursive: true });
const built = spawnSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', 'dist-rune', '--logLevel', 'error'], { stdio: 'inherit', env: { ...process.env, VITE_TEST_HOOKS: '1' } });
if (built.status !== 0) { console.error('The check build failed'); process.exit(1); }
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--outDir', 'dist-rune', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [], faults = [], notes = [];
let browser, failed = '';
try {
  for (let i = 0; i < 40; i++) { try { if ((await fetch(URL)).ok) break; } catch { /* not up yet */ } await sleep(250); }
  try { browser = await chromium.launch({ channel: 'msedge' }); } catch { browser = await chromium.launch({ channel: 'chrome' }); }
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  let n = 0;
  const shot = async (name) => {
    const file = `${String(++n).padStart(2, '0')}-${name}`;
    await page.screenshot({ path: `${SHOTS}/${file}.png` });
    for (const f of await page.evaluate('window.__dst.textFaults()')) faults.push(`${file}: ${f}`);
  };
  const ev = (js) => page.evaluate(js);
  const world = (fn) => page.evaluate(`(${fn})(window.__dst.world())`);
  const check = (ok, what) => { if (!ok) throw new Error(what); };
  const key = async (k, wait = 250) => { await page.keyboard.press(k); await sleep(wait); };
  const tap = async (id, wait = 250) => { await page.click(`[data-id="${id}"]`); await sleep(wait); };
  const screens = () => ev('window.__dst.domScreens()');
  const view = () => ev('window.__dst.rune()');
  /** wait until something is true of the world (looked at every frame); answers whether it came */
  const until = (cond, ms = 8000) => page.evaluate(`new Promise((done) => { const t0 = performance.now(); const look = () => { let ok = false; try { const w = window.__dst.world(), p = w.players[0], b = w.rune && w.rune.of[p.id], v = window.__dst.rune(); ok = !!(${cond}); } catch (e) { ok = false; } if (ok) done(true); else if (performance.now() - t0 > ${ms}) done(false); else requestAnimationFrame(look); }; look(); })`);
  /** ...and stop the game on that very frame, so its picture can be taken */
  const freezeWhen = (cond, ms = 8000) => page.evaluate(`new Promise((done) => { const t0 = performance.now(); const look = () => { let ok = false; try { const w = window.__dst.world(), p = w.players[0], b = w.rune && w.rune.of[p.id], v = window.__dst.rune(); ok = !!(${cond}); } catch (e) { ok = false; } if (ok) { window.__dst.game.loop.sleep(); done(true); } else if (performance.now() - t0 > ${ms}) done(false); else requestAnimationFrame(look); }; look(); })`);
  const wake = () => ev('window.__dst.game.loop.wake()');
  /** where a spot of the world is on the screen */
  const at = async (x, y) => ev(`window.__dst.screenOf(${x}, ${y})`);
  const aimAt = async (x, y) => { const s = await at(x, y); await page.mouse.move(Math.max(4, Math.min(1276, s.x)), Math.max(4, Math.min(716, s.y))); await sleep(60); };
  const place = (x, y) => ev(`(() => { const p = window.__dst.world().players[0]; p.x = ${x}; p.y = ${y}; p.vx = 0; p.vy = 0; })()`);
  const partner = () => world((w) => { const e = w.enemies.find((q) => !q.dead && q.fighter && q.fighter.kind !== 'dummy'); return e ? { x: e.x, y: e.y, hp: e.hp, maxHp: e.maxHp, kind: e.fighter.kind, tele: e.fighter.tele ? e.fighter.tele.runes : null } : null; });
  // (the check cannot fall: its health is kept topped up. The shield's own sums are not touched)
  const hale = () => ev('clearInterval(window.__hale); window.__hale = setInterval(() => { const w = window.__dst.world && window.__dst.world(); const p = w && w.players[0]; if (p && !p.dead) p.hp = p.maxHp; }, 30)');
  const rested = () => world((w) => { const p = w.players[0], b = w.rune.of[p.id]; p.strain = 0; p.linger = 0; p.pushes = 2; p.stunT = 0; b.cd = b.cd.map(() => 0); b.brk = null; b.ring = null; });

  await page.goto(URL);
  await ev('localStorage.clear()');
  await page.reload(); await sleep(1800);

  // ---------------------------------------------------------------- 1. the title screen, and one click
  check((await ev('window.__dst.scene()')) === 'title', 'The game did not start on the title screen');
  await shot('title');
  await page.mouse.click(640, 556); await sleep(1500);
  check((await ev('window.__dst.scene()')) === 'game', 'One click on RUNE DOJO should start the game');
  check(await world((w) => !!w.rune && !!w.rune.dojo && w.loc.kind === 'test' && w.test === 'dojo'), 'RUNE DOJO should open the dojo, a world of its own');
  check(await world((w) => w.enemies.filter((e) => e.fighter).length === 2), 'The dojo should hold the dummy and a sparring partner');
  check((await screens()).includes('dojoBar'), 'The dojo bar should be on the screen');
  check((await ev('localStorage.length')) === 0 || !(await ev('Object.keys(localStorage).some((k) => (localStorage.getItem(k) || "").includes("dojo"))')), 'The dojo must never be saved');
  await hale();
  await page.mouse.move(640, 300); await sleep(400);
  await shot('dojo');

  // ---------------------------------------------------------------- 2. the Technique Workbench
  await key('b', 400);
  check((await view()).bench && (await screens()).includes('workbench'), 'B should open the Technique Workbench');
  check(await world((w) => w.rune.still === true), 'The world should stand still while the workbench is open');
  await shot('workbench-forms');
  check((await page.locator('.rn-tile').count()) === 10, 'A tab of the workbench should show ten runes');
  check((await page.locator('.rn-slot').count()) === 5, 'The workbench should show five slots');
  for (const tab of ['element', 'twist', 'martial']) { await tap(`bench:tab:${tab}`); check((await page.locator('.rn-tile').count()) === 10, `The ${tab} tab should show ten runes`); await shot(`workbench-${tab}`); }
  // a technique made from nothing: Beam + Force + Force + Force + Overcharge
  await tap('bench:skill:0'); await tap('bench:clear');
  check(await world((w) => w.rune.of[0].skills[0].length === 0), 'Emptying a technique should empty it');
  await tap('bench:tab:form'); await tap('bench:rune:beam');
  await tap('bench:tab:element'); await tap('bench:rune:force'); await tap('bench:rune:force'); await tap('bench:rune:force');
  await tap('bench:tab:twist'); await tap('bench:rune:overcharge');
  check(await world((w) => w.rune.of[0].skills[0].join() === 'beam,force,force,force,overcharge'), 'Five runes clicked should be the technique');
  await tap('bench:rune:swift');
  check(await world((w) => w.rune.of[0].skills[0].length === 5), 'A technique holds five runes and no more');
  await page.hover('[data-id="bench:rune:overcharge"]'); await sleep(250);
  await shot('workbench-five-runes');
  const stats = await page.locator('.rn-stat span:last-child').allTextContents();
  check(stats.length >= 4 && stats.every((s) => !/NaN|undefined/.test(s)) && Number(stats[0]) > 0, `The workbench should tell damage, hits, strain and rest: ${stats.join(' | ')}`);
  // a slot clicked gives its rune back; a rune dragged onto a slot takes its place
  await tap('bench:slot:4');
  check(await world((w) => w.rune.of[0].skills[0].join() === 'beam,force,force,force'), 'A click on a slot should take its rune out');
  await page.dragAndDrop('[data-id="bench:rune:pierce"]', '[data-id="bench:slot:1"]'); await sleep(300);
  check(await world((w) => w.rune.of[0].skills[0].join() === 'beam,pierce,force,force'), `A rune dragged onto a slot should take its place (${await world((w) => w.rune.of[0].skills[0].join())})`);
  await tap('bench:skill:weapon'); await shot('workbench-weapon');
  await tap('bench:presets');
  check(await world((w) => w.rune.of[0].skills.map((s) => s.join('+')).join(' ') === 'slash+fire+counterBreak palm+force+force+stagger ward+wave+water+deflect blink+thrust+metal+crack'), 'Load Starter Presets should bring the four starters back');
  await tap('bench:skill:1'); await shot('workbench-presets');
  await key('b', 400);
  check(!(await view()).bench && !(await screens()).includes('workbench'), 'B should close the workbench');
  await sleep(200);
  check(await world((w) => !w.rune.still), 'The world should move again when the workbench is closed');

  // ---------------------------------------------------------------- 3. the dummy: a string of plain strikes, the punch thrown down the screen, the four techniques
  const dummy = await world((w) => { const e = w.enemies.find((q) => q.fighter && q.fighter.kind === 'dummy'); return { x: e.x, y: e.y }; });
  await place(dummy.x + 44, dummy.y); await sleep(200); await aimAt(dummy.x, dummy.y - 16);
  await page.mouse.down(); await sleep(1300); await page.mouse.up(); await sleep(150);
  const d1 = await world((w) => ({ ...w.rune.dojo.dummy }));
  check(d1.hits >= 3 && d1.combo > 0 && d1.last > 0 && d1.dps > 0, `Holding the left button on the dummy should land a string of blows and the dummy should tell of them: ${JSON.stringify(d1)}`);
  await shot('dummy-combo');
  // (thrown straight down the screen: the picture the owner asked to have mended)
  // (in the open, so nothing stands in front of the fist)
  const open = { x: 13 * 48 + 24, y: 13 * 48 + 24 };
  await place(open.x, open.y); await sleep(1200); await aimAt(open.x, open.y + 140);
  await page.mouse.down();
  check(await freezeWhen('v.punchAge > 0.05 && v.punchAge < 0.1', 3000), 'A punch should have been thrown');
  const hand1 = (await view()).punchHand;
  await shot('punch-down'); await wake(); await sleep(120);
  check(await freezeWhen(`v.punchAge > 0.05 && v.punchAge < 0.1 && v.punchHand !== ${hand1}`, 3000), 'The second punch should come from the other hand'); await shot('punch-down-other-hand'); await wake();
  await page.mouse.up(); await sleep(300);
  await place(open.x, open.y); await sleep(1200); await aimAt(open.x + 160, open.y - 22);
  await page.mouse.down(); await freezeWhen('v.punchAge > 0.05 && v.punchAge < 0.1', 1500); await page.mouse.up(); await shot('punch-side'); await wake(); await sleep(400);
  await rested();
  for (const k of ['1', '2', '3', '4']) {
    await rested(); await place(dummy.x + 60, dummy.y); await sleep(120); await aimAt(dummy.x, dummy.y - 16);
    const before = await world((w) => w.rune.dojo.dummy.combo + w.rune.dojo.dummy.hits);
    await page.keyboard.press(k);
    await until('w.rune.acts.length > 0 || w.rune.queue.length > 0', 600); await sleep(140);
    await shot(`technique-${k}`);
    await sleep(1500);
    const after = await world((w) => ({ sum: w.rune.dojo.dummy.combo + w.rune.dojo.dummy.hits, strain: w.rune.dojo.dummy.strain, runes: w.rune.dojo.dummy.runes }));
    check(after.sum !== before && after.runes.length > 0, `Technique ${k} should have struck the dummy: ${JSON.stringify(after)}`);
  }
  await shot('dummy-board');
  // the kick, and solid bodies: walking into the dummy does not go through it
  await rested(); await place(dummy.x + 80, dummy.y); await sleep(150);
  await page.keyboard.down('a'); await sleep(900); await page.keyboard.up('a');
  const gap = await world((w) => { const e = w.enemies.find((q) => q.fighter && q.fighter.kind === 'dummy'), p = w.players[0]; return Math.hypot(p.x - e.x, p.y - e.y); });
  check(gap > 22, `A body is solid: walking into the dummy should stop against it (the two are ${gap.toFixed(1)} apart)`);
  await key('f', 500);

  // ---------------------------------------------------------------- 4. the Qi Shield: held, perfect, broken
  await tap('spar:fighter', 500);
  check(await world((w) => w.rune.dojo.mode === 'fighter' && w.enemies.some((e) => e.fighter && e.fighter.kind === 'fighter')), 'One click should set a Martial Fighter across the mats');
  let f = await partner();
  await place(f.x - 120, f.y); await rested(); await aimAt(f.x, f.y - 16);
  await page.mouse.down({ button: 'right' });
  check(await until('b.guard', 1500), 'Holding the right button should raise the Qi Shield');
  await sleep(450); await shot('shield-held');
  // (the perfect moment has passed: what lands now goes into strain)
  check(await until('p.strain > 3 && b.guard', 12000), 'A blow on a held shield should go into the strain bar');
  const held = await world((w) => ({ strain: w.players[0].strain, hp: w.players[0].hp, max: w.players[0].maxHp }));
  await shot('shield-absorbing');
  await page.mouse.up({ button: 'right' }); await sleep(300);
  // PERFECT: tapped as the blow lands (the check taps in time with his hands until one is caught)
  await rested();
  const perfect = page.evaluate(`new Promise((done) => { const t0 = performance.now(); const look = () => { const v = window.__dst.rune(), w = window.__dst.world(), b = w.rune.of[0]; if (b.goldT > 0.12) { window.__dst.game.loop.sleep(); done(true); } else if (performance.now() - t0 > 30000) done(false); else requestAnimationFrame(look); }; look(); })`);
  let caught = false;
  perfect.then((x) => { caught = x; });
  for (let i = 0; i < 60 && !caught; i++) {
    // (a blow of his is on its way: the button goes down a moment before it lands)
    const due = await until('w.rune.acts.some((a) => a.side === "foe" && !a.flying && a.t > 0 && a.t < 0.12) || b.goldT > 0', 1500);
    if (caught) break;
    if (due) { await page.mouse.down({ button: 'right' }); await sleep(120); await page.mouse.up({ button: 'right' }); await sleep(380); }
    f = await partner(); if (f) { const me = await world((w) => ({ x: w.players[0].x, y: w.players[0].y })); await aimAt(f.x, f.y - 16); if (Math.hypot(f.x - me.x, f.y - me.y) > 260) await place(f.x - 100, f.y); }
  }
  check(await perfect, 'A Qi Shield raised as the blow lands should be PERFECT (gold)');
  await shot('shield-perfect-gold'); await wake(); await sleep(500);
  // BROKEN: a blow bigger than what the strain bar has left
  await world((w) => { const p = w.players[0]; p.strain = 96; p.linger = 0; p.pushes = 2; });
  await page.mouse.down({ button: 'right' });
  const broke = await freezeWhen('b.brk && b.brk.t > 0.25', 15000);
  check(broke, 'A blow the strain bar cannot hold should break the guard and ask for the rings');
  await shot('guard-break-rings'); await wake();
  await page.mouse.up({ button: 'right' });
  check(await until('!b.brk', 4000), 'The rings should come to an end');
  const after = await world((w) => ({ stun: w.players[0].stunT, strain: w.players[0].strain, pushes: w.players[0].pushes }));
  check(after.stun > 0 && after.pushes === 0 && after.strain >= 99, `A broken guard should leave you stunned, at your limit, with no push-throughs left: ${JSON.stringify(after)}`);
  await sleep(150); await shot('guard-broken-stun');
  notes.push(`held shield: strain ${held.strain.toFixed(1)}; after the break: ${JSON.stringify(after)}`);

  // ---------------------------------------------------------------- 5. the clash: his runes shown, and a counter
  const counterOnce = async (name) => {
    for (let tries = 0; tries < 6; tries++) {
      await rested();
      f = await partner(); if (f) { await place(f.x - 170, f.y); await aimAt(f.x, f.y - 16); }
      await world((w) => { const e = w.enemies.find((q) => !q.dead && q.fighter && q.fighter.kind !== 'dummy'); if (e) { e.fighter.castCd = 0; e.stunT = 0; } });
      if (!(await freezeWhen('w.enemies.some((e) => !e.dead && e.fighter && e.fighter.tele && !e.fighter.tele.fake && e.fighter.tele.t > 0.12 && e.fighter.tele.t < e.fighter.tele.dur - 0.25)', 9000))) continue;
      const hit = await ev('window.__dst.runeMatch()');
      const k = hit.findIndex(Boolean);
      await shot(`${name}-runes-shown`);
      await wake();
      if (k < 0 || k > 3) { await ev('window.__dst.runeAnswer(3)'); await sleep(120); await page.keyboard.press('4'); } else await page.keyboard.press(String(k + 1));
      if (await freezeWhen('v.calls.includes("COUNTER!")', 1500)) return true;
      await wake();
    }
    return false;
  };
  check(await counterOnce('fighter'), 'A technique that beats the runes he shows, loosed while he shows them, should be a COUNTER');
  await sleep(120); await shot('counter-flash'); await wake(); await sleep(250); await shot('counter-callout');
  await sleep(900);

  // ---------------------------------------------------------------- 6. the Adaptive Master: counter, counter-counter, the three-stack, and what he learns
  await tap('spar:master', 600);
  check(await world((w) => w.rune.dojo.mode === 'master'), 'One click should set the Adaptive Master across the mats');
  const hp0 = (await partner()).maxHp;
  check(await counterOnce('master'), 'The master can be countered too');
  await wake();
  check(await freezeWhen('w.rune.clash && w.rune.clash.t > 0.1', 2500), 'A master countered should answer with a counter of his own, and a window should open');
  check(await world((w) => w.rune.slowT > 0), 'The clash window should be in slowed time');
  await shot('clash-window');
  let k2 = (await ev('window.__dst.runeMatch()')).findIndex(Boolean);
  await wake();
  if (k2 < 0 || k2 > 3) { await ev('window.__dst.runeAnswer(3)'); await sleep(90); k2 = 3; }
  await world((w) => { const b = w.rune.of[0]; b.cd = b.cd.map(() => 0); w.players[0].strain = 0; });
  await page.keyboard.press(String(k2 + 1));
  const before3 = await world((w) => ({ clash: w.rune.clash, skills: w.rune.of[0].skills, stun: w.players[0].stunT, brk: !!w.rune.of[0].brk, ring: !!w.rune.of[0].ring }));
  const got3 = await freezeWhen('v.calls.includes("COUNTER-COUNTER-COUNTER!")', 2000);
  if (!got3) console.log('three-stack missed:', JSON.stringify({ k2, before3, view: await view(), after: await world((w) => ({ clash: w.rune.clash, stun: w.players[0].stunT, hp: w.players[0].hp, cd: w.rune.of[0].cd, strain: w.players[0].strain, master: w.enemies.filter((q) => q.fighter).map((q) => ({ hp: q.hp, stun: q.stunT, mem: q.fighter.memory })) })) }));
  check(got3, 'Answering his answer should be the THREE-STACK');
  await wake(); await sleep(230); await shot('three-stack'); await sleep(450); await shot('three-stack-after');
  const m1 = await world((w) => { const e = w.enemies.find((q) => q.fighter && q.fighter.kind === 'master'); return e ? { hp: e.hp, max: e.maxHp, adapted: e.fighter.memory.adapted, said: e.fighter.memory.said } : null; });
  check(m1 && (hp0 - m1.hp) / m1.max >= 0.3, `The three-stack should take about a third of his health: ${JSON.stringify(m1)}`);
  check(m1.adapted.length >= 1 && /SWITCHING FORMS/.test(m1.said), `A master countered should mark the technique ADAPTED and say so: ${JSON.stringify(m1)}`);
  check(/SWITCHING FORMS/.test((await view()).said), 'What the master says should be on the screen');
  notes.push(`the master after one full clash: ${Math.round(m1.hp)} of ${m1.max}; he said "${m1.said}"`);
  await sleep(1300); await shot('master-adapted');

  // ---------------------------------------------------------------- 7. the Live Tuning drawer
  await tap('spar:passive', 400);
  await key('t', 400);
  check((await view()).tuner && (await screens()).includes('tuner'), 'T should open the Live Tuning drawer');
  check((await page.locator('.rn-range').count()) >= 8, 'The drawer should have a slider for each number of feel');
  await ev(`(() => { const i = document.querySelector('[data-id="tuner:perfectWindow"]'); i.value = '0.3'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`); await sleep(250);
  check(await world((w) => Math.abs(w.rune.feel.a.perfectWindow - 0.3) < 1e-9), 'Moving a slider should change the number in the world at once');
  await tap('tuner:set:b');
  check(await world((w) => w.rune.feel.set === 'b'), 'FEEL B should switch to the second set');
  await ev(`(() => { const i = document.querySelector('[data-id="tuner:counterStack"]'); i.value = '0.9'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`); await sleep(250);
  check(await world((w) => Math.abs(w.rune.feel.b.counterStack - 0.9) < 1e-9 && Math.abs(w.rune.feel.a.counterStack - 0.6) < 1e-9), 'A slider moved in set B should leave set A as it was');
  await tap('tuner:copy');
  const copied = JSON.parse((await view()).copied);
  check(copied.feel === 'B' && copied.A.perfectWindow === 0.3 && copied.B.counterStack === 0.9, `Copy Tuned Numbers should give both sets as JSON: ${JSON.stringify(copied).slice(0, 200)}`);
  await page.mouse.move(700, 400); await sleep(200);
  await shot('tuner');
  // (the game is played with the drawer open: a click on the world still strikes)
  await place(dummy.x + 44, dummy.y); await sleep(200); await aimAt(dummy.x, dummy.y - 16);
  const c0 = await world((w) => w.rune.dojo.dummy.lastT);
  await page.mouse.down(); await sleep(500); await page.mouse.up();
  check(await world((w) => w.rune.dojo.dummy.lastT) > c0, 'The game should play on with the tuning drawer open');
  await tap('tuner:reset'); await tap('tuner:set:a');
  check(await world((w) => w.rune.feel.set === 'a' && w.rune.feel.a.perfectWindow === 0.18), 'Reset should bring the numbers back');
  await key('t', 300);
  check(!(await screens()).includes('tuner'), 'T should close the drawer');

  // ---------------------------------------------------------------- 8. the Weapon Rack and its roller
  await tap('bar:rack', 400);
  check((await screens()).includes('rack'), 'The Weapons button should open the rack');
  check((await page.locator('.rn-wlist .dp-row').count()) === 6, 'The rack should hold six weapons');
  await tap('rack:spear');
  check(await world((w) => w.rune.of[0].weapon.base === 'spear' && w.rune.of[0].weapon.runes.length === 0), 'A click should put the spear in your hand');
  let rolled = null;
  const seen = new Set();
  for (let i = 0; i < 60; i++) { await tap('rack:roll', 90); rolled = await world((w) => w.rune.of[0].weapon); check(rolled.runes.length >= 1 && rolled.runes.length <= 3, `A rolled weapon carries one to three runes: ${JSON.stringify(rolled)}`); seen.add(rolled.runes.length); if (seen.size === 3 && rolled.runes.length === 3) break; }
  check(seen.size === 3, `The roller should give one, two and three runes in sixty rolls: ${[...seen]}`);
  await shot('weapon-rack-three-runes');
  await key('Escape', 400);
  check(!(await screens()).includes('rack') && !(await view()).rack, 'Escape should close the rack');
  await sleep(200);
  // its weapon skill, on R
  await rested(); await place(dummy.x + 70, dummy.y); await sleep(150); await aimAt(dummy.x, dummy.y - 16);
  await key('r', 200); await shot('weapon-skill');
  check(await world((w) => w.rune.of[0].cd[4] > 0), 'A weapon of two or three runes should have a Weapon Skill on R');
  await page.mouse.down(); await sleep(700); await page.mouse.up(); await shot('weapon-strikes');
  await key('q', 250);
  check(await world((w) => w.rune.of[0].weapon.base === 'sword'), 'Q should swap to the other weapon');

  // ---------------------------------------------------------------- 9. three guards, and bodies that are solid
  await tap('spar:squad', 500);
  check(await world((w) => w.enemies.filter((e) => e.fighter && e.fighter.kind === 'guard').length === 3), 'The 3-Guard Squad should be three guards');
  const mid = await world((w) => ({ x: 17 * 48, y: 11 * 48 }));
  await place(mid.x, mid.y); await rested();
  // (they come round: waited for, up to twelve seconds, since the far one has the longest way to walk)
  await until('(() => { const gs = w.enemies.filter((e) => e.fighter && e.fighter.kind === "guard" && !e.dead); const ang = gs.map((e) => Math.atan2(e.y - p.y, e.x - p.x)).sort((x, y) => x - y); let wide = 0; for (let i = 0; i < ang.length; i++) wide = Math.max(wide, i + 1 < ang.length ? ang[i + 1] - ang[i] : ang[0] + Math.PI * 2 - ang[i]); return gs.length === 3 && wide < Math.PI * 1.1 && gs.every((e) => Math.hypot(e.x - p.x, e.y - p.y) < 130); })()', 12000);
  const ring = await world((w) => { const p = w.players[0], gs = w.enemies.filter((e) => e.fighter && e.fighter.kind === 'guard' && !e.dead); const ang = gs.map((e) => Math.atan2(e.y - p.y, e.x - p.x)).sort((a, b) => a - b); let widest = 0; for (let i = 0; i < ang.length; i++) { const d = i + 1 < ang.length ? ang[i + 1] - ang[i] : ang[0] + Math.PI * 2 - ang[i]; widest = Math.max(widest, d); } return { n: gs.length, widest, near: gs.map((e) => Math.hypot(e.x - p.x, e.y - p.y)), apart: gs.flatMap((a, i) => gs.slice(i + 1).map((c) => Math.hypot(a.x - c.x, a.y - c.y))) }; });
  check(ring.near.every((d) => d > 20) && ring.apart.every((d) => d > 20), `Bodies should never stand inside one another: ${JSON.stringify(ring)}`);
  check(ring.widest < Math.PI * 1.25, `Three guards should come round you, not stand in a line: the widest gap is ${(ring.widest * 57.3).toFixed(0)} degrees`);
  await shot('squad-surround');

  // ---------------------------------------------------------------- 10. the Tower's door
  await tap('spar:passive', 300);
  const door = await world((w) => { const q = w.floor.props.find((x) => x.kind === 'dojoDoor'); return { x: q.x, y: q.y }; });
  await place(door.x, door.y + 150); await sleep(500); await shot('tower-door');
  await page.keyboard.down('w'); const through = await until('w.loc.kind === "tower"', 4000); await page.keyboard.up('w');
  check(through, 'Walking into the door in the north wall should take you into the Tower');
  await sleep(900);
  check(await world((w) => w.loc.kind === 'tower' && w.loc.floor === 0 && w.rune.dojo.away && w.enemies.length > 0), 'The door should lead to the Tower\'s first floor, with its enemies');
  check(await world((w) => w.rune.of[0].weapon.base === 'sword' && w.rune.of[0].skills.length === 4 && w.players[0].weapon === null), 'You should carry your rune weapon and your four techniques into the Tower');
  await shot('tower-floor-1');
  // a real fight: the nearest of them, with everything
  const foe = await world((w) => { const p = w.players[0]; const e = w.enemies.filter((q) => !q.dead && !q.bossRoom && !q.cart).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; p.x = e.x - 60; p.y = e.y; return { id: e.id, hp: e.hp }; });
  await sleep(300);
  for (let i = 0; i < 14; i++) {
    const e = await world((w) => { const p = w.players[0]; const q = w.enemies.filter((x) => !x.dead && !x.bossRoom && !x.cart).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; return q ? { x: q.x, y: q.y, d: Math.hypot(q.x - p.x, q.y - p.y) } : null; });
    if (!e) break;
    await aimAt(e.x, e.y - 16);
    if (i === 0) { await page.mouse.down({ button: 'right' }); await sleep(300); await page.mouse.up({ button: 'right' }); }
    await page.keyboard.press(String(1 + (i % 4))); await page.mouse.down(); await sleep(420); await page.mouse.up();
    if (i === 2) await shot('tower-fight');
    // (bodies are solid in the Tower too)
    const inside = await world((w) => { const p = w.players[0]; return w.enemies.filter((q) => !q.dead && !q.cart && Math.hypot(q.x - p.x, q.y - p.y) < 14).length; });
    check(inside === 0, 'An enemy of the Tower should never stand inside you');
  }
  check(await world((w) => w.enemies.some((q) => q.dead || q.hp < q.maxHp) || w.enemies.length === 0) || (await world((w) => w.run.kills > 0)), 'Your techniques should hurt the Tower\'s enemies');
  notes.push(`tower fight: first foe ${JSON.stringify(foe)}; kills ${await world((w) => w.run.kills ?? 0)}`);
  await shot('tower-fight-end');
  check((await screens()).includes('dojoBar'), 'The bar should be on the screen in the Tower too');
  // (a life that fell in that fight wakes in the hall by itself: G is for one still standing, so wait until the game is being played)
  const state = await world((w) => ({ status: w.status, dead: w.players[0].dead, hp: Math.round(w.players[0].hp), where: w.loc.kind }));
  notes.push(`before G: ${JSON.stringify(state)}`);
  await until('w.status === "playing" && !p.dead', 8000);
  await key('g', 300);
  await until('w.loc.kind === "test" && !w.rune.dojo.away', 4000);
  await sleep(500);
  check(await world((w) => w.loc.kind === 'test' && !w.rune.dojo.away && w.enemies.some((e) => e.fighter && e.fighter.kind === 'dummy')), 'G should bring you back to the dojo');
  await shot('back-in-the-dojo');
  await tap('bar:floor:2', 1100);
  check(await world((w) => w.loc.kind === 'tower' && w.loc.floor === 1), 'The Floor 2 button should lead to the Tower\'s second floor');
  await shot('tower-floor-2');
  await tap('bar:home', 900);
  check(await world((w) => w.loc.kind === 'test'), 'The bar\'s button should bring you back too');
  // the pause screen still works, and nothing of the dojo lies on it
  await key('Escape', 500); await shot('paused');
  check(await ev('window.__dst.paused()') && !(await screens()).includes('dojoBar'), 'Esc should pause, and the bar should be gone under the pause screen');
  await key('Escape', 400);
  check(await world((w) => !w.rune.dojo.away && Object.values(w.rune.of).every((b) => b.cd.every((c) => Number.isFinite(c)))), 'The dojo should be whole at the end');
} catch (e) {
  failed = String(e?.message ?? e);
} finally {
  await browser?.close();
  server.kill();
}
for (const nn of notes) console.log(`note: ${nn}`);
if (faults.length) { console.log(`\nWORDS THAT COULD NOT BE READ (${faults.length}):`); for (const f of [...new Set(faults)].slice(0, 40)) console.log(`  ${f}`); }
if (errors.length) { console.log(`\nTHE BROWSER LOGGED ${errors.length} ERROR(S):`); for (const e of [...new Set(errors)].slice(0, 20)) console.log(`  ${e}`); }
if (failed) console.log(`\nFAILED: ${failed}`);
if (failed || errors.length || faults.length) { console.log('\nRUNE CHECK: FAILED'); process.exit(1); }
console.log(`\nRUNE CHECK: PASSED (0 console errors). Pictures: ${SHOTS}`);
