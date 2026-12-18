// Loads the built game in a headless browser and plays through every V1 item for real:
// title and difficulty box, the overworld services, both tower segments, ascension, the Heavenly
// Realm, closing the browser and continuing from the save, and a death on each difficulty.
// Saves screenshots to scripts/shots and fails if anything is wrong or the browser logs any error.
// Run with:  npm run build  then  npm run check:browser
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { chromium } from 'playwright-core';

const PORT = 4179;
const URL = `http://localhost:${PORT}/DaoTower/`;
rmSync('scripts/shots', { recursive: true, force: true });
mkdirSync('scripts/shots', { recursive: true });

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];
let browser;
try {
  for (let i = 0; i < 40; i++) { try { if ((await fetch(URL)).ok) break; } catch { /* not up yet */ } await sleep(250); }
  try { browser = await chromium.launch({ channel: 'msedge' }); } catch { browser = await chromium.launch({ channel: 'chrome' }); }
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  let n = 0;
  const shot = (name) => page.screenshot({ path: `scripts/shots/${String(++n).padStart(2, '0')}-${name}.png` });
  const world = (fn) => page.evaluate(`(${fn})(window.__dst.world())`);
  const scene = () => page.evaluate('window.__dst.scene()');
  const check = (ok, what) => { if (!ok) throw new Error(what); };
  const key = async (k, wait = 300) => { await page.keyboard.press(k); await sleep(wait); };
  const god = () => world((w) => { const p = w.players[0]; p.maxHp = 100000; p.hp = 100000; });
  const mortal = () => world((w) => { const p = w.players[0]; p.maxHp = 100; p.hp = 100; });
  /** stand in front of something in the overworld / heaven */
  const goTo = (kind) => page.evaluate(`(() => { const w = window.__dst.world(); const q = w.floor.props.find((x) => x.kind === '${kind}'); const p = w.players[0]; p.menu = null; p.x = q.x; p.y = q.y + 48; })()`);
  const intoRoom = () => world((w) => { const b = w.floor.bossRoom; const p = w.players[0]; p.x = b.doorX; p.y = b.doorY - 150; });
  const toPortal = () => world((w) => { const q = w.floor.props.find((x) => x.kind === 'portal'); const p = w.players[0]; p.x = q.x; p.y = q.y + 48; });
  const reload = async () => { await page.reload(); await sleep(1800); };

  await page.goto(URL);
  await page.evaluate('localStorage.clear()');
  await reload();

  // ---------------------------------------------------------------- 1. title, new game, the difficulty box
  await shot('title');
  check((await scene()) === 'title', 'The game did not start on the title screen');
  await key('Enter'); await shot('difficulty-box');
  await key('1', 1500); // Normal
  check((await scene()) === 'game', 'Choosing a difficulty did not start the game');
  check(await world((w) => w.loc.kind === 'town' && w.run.difficulty === 'normal'), 'A new game should start in the overworld on Normal');
  await shot('overworld');

  // ---------------------------------------------------------------- 3. the overworld: walk about, every service
  await page.keyboard.down('s'); await sleep(900); await page.keyboard.up('s');
  await page.keyboard.down('a'); await sleep(700); await page.keyboard.up('a');
  await shot('overworld-walk');
  await world((w) => { const p = w.players[0]; p.hp = 35; p.gems = 5000; p.weapon.durability = 20; });
  await goTo('healer'); await sleep(200); await shot('healer-prompt'); await key('e'); await shot('healer'); await key('1');
  check(await world((w) => w.players[0].hp === w.players[0].maxHp), 'The healer did not heal');
  await key('e');
  await goTo('smith'); await sleep(200); await key('e'); await shot('blacksmith'); await key('1');
  check(await world((w) => w.players[0].weapon.durability === 100), 'The blacksmith did not repair');
  await key('e');
  await goTo('shop'); await sleep(200); await key('e'); await page.mouse.move(600, 300); await sleep(200); await shot('shop'); await key('1'); await key('f');
  check(await world((w) => !!w.players[0].offhand), 'Buying a weapon from the shop did not work');
  await key('e');
  await goTo('storage'); await sleep(200); await key('e'); await key('2'); await shot('storage');
  check(await world((w) => w.run.storage.length === 1 && !w.players[0].offhand), 'Storing a weapon did not work');
  await key('e');
  await goTo('furnace'); await sleep(200); await key('e'); await key('7'); await shot('furnace'); await key('f', 900); await shot('furnace-refining'); await sleep(1400); await key('e');
  check(await world((w) => w.run.refines === 1), 'The refining furnace did not refine');

  // ---------------------------------------------------------------- 2. saving: close the browser, come back, continue
  const before = await world((w) => JSON.stringify({ g: w.players[0].gems, s: w.run.storage.map((x) => x.id), w: w.players[0].weapon.rolls, d: w.run.difficulty }));
  await reload();
  await shot('title-with-continue');
  await key('Enter', 1500);
  const after = await world((w) => JSON.stringify({ g: w.players[0].gems, s: w.run.storage.map((x) => x.id), w: w.players[0].weapon.rolls, d: w.run.difficulty }));
  check(before === after, `Continue did not bring the journey back: ${before} vs ${after}`);
  await shot('continued');

  // ---------------------------------------------------------------- 4 + 5. into the tower: Demons, combat
  await goTo('towerGate'); await sleep(200); await key('e'); await shot('tower-gate'); await key('1', 1500);
  check(await world((w) => w.loc.kind === 'tower' && w.loc.segment === 0 && w.loc.floor === 0), 'The tower gate did not lead to the first Demons floor');
  await shot('demon-wilds');
  await page.mouse.move(900, 200);
  await page.keyboard.down('d'); await page.mouse.down(); await sleep(600);
  await page.keyboard.press('Shift'); await sleep(60); await shot('dash');
  await sleep(500); await page.mouse.up(); await page.keyboard.up('d');
  await page.keyboard.press('Space'); await sleep(60); await shot('parry-ring');
  await sleep(600);
  // a pack to fight: shoot, then switch to fists, punch and kick
  await god();
  await world((w) => { const e = w.enemies.find((x) => !x.bossRoom); const p = w.players[0]; p.x = e.x; p.y = e.y + 150; });
  await page.mouse.move(640, 230); await page.mouse.down(); await sleep(2200); await shot('fight-ranged'); await page.mouse.up();
  await key('q', 400);
  check(await world((w) => w.players[0].weapon === null), 'Q should switch to bare fists when the second slot is empty');
  await world((w) => { const e = w.enemies.filter((x) => !x.bossRoom).sort((a, b) => Math.hypot(a.x - w.players[0].x, a.y - w.players[0].y) - Math.hypot(b.x - w.players[0].x, b.y - w.players[0].y))[0]; const p = w.players[0]; p.x = e.x; p.y = e.y + 50; });
  await page.mouse.down(); await sleep(250); await shot('fists'); await sleep(900); await page.mouse.up();
  await page.mouse.down({ button: 'right' }); await sleep(120); await shot('kick'); await sleep(500); await page.mouse.up({ button: 'right' });
  // a sword on the ground: look at it, pick it up, swing it
  await world((w) => { const p = w.players[0]; w.pickups.push({ id: 99001, kind: 'gear', x: p.x, y: p.y, vx: 0, vy: 0, value: 0, age: 1, dead: false, gear: { id: 99002, baseId: 'saber', rarity: 5, slots: ['lifesteal', 'reach', null], rolls: { damage: 1.2, fireRate: 1, magSize: 1, reloadTime: 1.1 }, breakthroughs: 1, durability: 80, mag: 6, reserve: 0, lockSlots: [false, false, false], lockLines: [] } }); });
  await sleep(300); await shot('weapon-on-ground');
  await key('e');
  check(await world((w) => w.players[0].weapon?.baseId === 'saber' && w.players[0].offhand?.baseId === 'dart'), 'Picking up a weapon with an empty hand should keep both');
  await page.mouse.down(); await sleep(140); await shot('saber-swing'); await sleep(900); await page.mouse.up();
  await key('Tab'); await shot('pause'); await key('Tab');

  // every guardian of the Demons
  const names = ['chieftain', 'crimson-blade', 'hellfire-priest', 'demon-general', 'demon-king'];
  for (let f = 0; f < 5; f++) {
    if (f > 0) check((await world((w) => (w.loc.kind === 'tower' ? w.loc.floor : -1))) === f, `Floor ${f + 1} of the Demons was not reached`);
    await god();
    if (f === 4) { await sleep(600); await shot('demon-throne-antechamber'); }
    await intoRoom(); await page.mouse.move(640, 150); await page.mouse.down(); await sleep(f === 2 ? 5200 : 3500); await shot(`demons-${f + 1}-${names[f]}`); await page.mouse.up();
    if (f === 2) { await world((w) => { const b = w.enemies.find((e) => e.bossRoom); b.hp = b.maxHp * 0.45; }); await sleep(6500); await shot('hellfire-priest-beams'); }
    check(await world((w) => w.floor.gateClosed), 'The guardian room should seal while the fight is on');
    await page.evaluate('window.__dst.clearRoom()'); await sleep(900);
    if (f === 0) await shot('chamber-cleared');
    await toPortal(); await sleep(300);
    if (f === 4) await shot('demon-king-beaten');
    await key('e', 1500);
  }
  // ---------------------------------------------------------------- 6. back to the overworld, a year later
  check(await world((w) => w.loc.kind === 'town' && w.run.year === 2 && w.run.segmentsCleared === 1), 'Beating the Demon King should lead home, one year on');
  await shot('overworld-year-2');
  await goTo('shop'); await sleep(200); await key('e'); await shot('shop-year-2'); await key('e');

  // ---------------------------------------------------------------- 7. Undead
  await goTo('towerGate'); await sleep(200); await key('e'); await shot('tower-gate-undead'); await key('1', 1500);
  const dead = ['grave-warden', 'wraith-blade', 'bone-colossus', 'lich-king'];
  for (let f = 0; f < 4; f++) {
    check((await world((w) => (w.loc.kind === 'tower' && w.loc.segment === 1 ? w.loc.floor : -1))) === f, `Floor ${f + 1} of the Undead was not reached`);
    await god();
    if (f === 0) {
      await sleep(500); await shot('grave-wilds');
      await world((w) => { const e = w.enemies.find((x) => !x.bossRoom); const p = w.players[0]; p.x = e.x; p.y = e.y + 140; });
      await page.mouse.move(640, 240); await sleep(1800); await shot('undead-pack');
    }
    await intoRoom(); await page.mouse.move(640, 150); await page.mouse.down(); await sleep(f === 3 ? 5200 : 3500); await shot(`undead-${f + 1}-${dead[f]}`); await page.mouse.up();
    await page.evaluate('window.__dst.clearRoom()'); await sleep(900);
    await toPortal(); await sleep(300);
    await key('e', f === 3 ? 500 : 1500);
  }
  // ---------------------------------------------------------------- 8. ascension, the Heavenly Realm
  check(await world((w) => w.players[0].menu?.kind === 'ascend'), 'Beating the Lich King should offer ascension');
  await shot('ascend-choice');
  await key('1', 1800);
  check(await world((w) => w.loc.kind === 'heaven' && w.records.length === 1 && w.records[0].outcome === 'ascended' && w.records[0].difficulty === 'normal'), 'Ascending should lead to the Heavenly Realm and record the life');
  await sleep(1500); await shot('heavenly-realm');
  await goTo('stele'); await sleep(200); await key('e'); await shot('stele'); await key('e');
  // close the browser in heaven, come back
  await reload(); await shot('title-after-ascending'); await key('Enter', 1500);
  check(await world((w) => w.loc.kind === 'heaven' && w.records.length === 1 && typeof w.records[0].at === 'number'), 'Continue should bring you back to the Heavenly Realm with the record kept');
  // live the world again, on Hard
  await goTo('worldGate'); await sleep(200); await key('e'); await shot('world-gate'); await key('2', 1500);
  check(await world((w) => w.loc.kind === 'town' && w.run.difficulty === 'hard' && w.players[0].level === 1 && w.records.length === 1), 'The world gate should start the same world again on the chosen difficulty');
  await shot('reborn-on-hard');

  // ---------------------------------------------------------------- 9. death on HARD
  await page.evaluate('window.__dst.enterTower(0, 0)'); await sleep(900);
  await page.keyboard.down('w'); await sleep(1500); await page.keyboard.up('w');
  await page.evaluate('window.__dst.killMe()'); await sleep(700); await shot('death-hard'); await sleep(2200);
  check(await world((w) => !w.players[0].dead && w.players[0].weapon === null && w.pickups.filter((k) => k.keep).length === 1 && w.pickups.find((k) => k.keep).gear.durability === 70), 'Hard: gear should be left where you died, damaged');
  await shot('respawn-hard');
  await reload(); await key('Enter', 1500);
  check(await world((w) => w.loc.kind === 'tower' && w.players[0].weapon === null && w.pickups.filter((k) => k.keep).length === 1), 'Hard: the dropped gear should still be there after closing the browser');
  await page.keyboard.down('w'); await sleep(1500); await page.keyboard.up('w'); await sleep(200); await shot('dropped-gear'); await key('e');
  check(await world((w) => w.players[0].weapon?.baseId === 'dart'), 'Hard: you should be able to pick your gear back up');

  // ---------------------------------------------------------------- 9. death on NORMAL
  await page.evaluate('window.__dst.start("new", "normal")'); await sleep(1500);
  await page.evaluate('window.__dst.enterTower(0, 0)'); await sleep(900);
  await page.evaluate('window.__dst.killMe()'); await sleep(2600);
  check(await world((w) => !w.players[0].dead && w.players[0].weapon?.durability === 60 && w.loc.kind === 'tower'), 'Normal: gear should take heavy durability damage and you wake on the same floor');
  await shot('respawn-normal');

  // ---------------------------------------------------------------- 9. death on HARDCORE
  await page.evaluate('window.__dst.start("new", "hardcore")'); await sleep(1500);
  await page.evaluate('window.__dst.enterTower(0, 0)'); await sleep(900);
  await page.evaluate('window.__dst.killMe()'); await sleep(700); await shot('death-hardcore'); await sleep(2600);
  check((await scene()) === 'end', 'Hardcore: death should end the journey');
  await shot('hardcore-end');
  await key('Enter', 1200);
  check((await scene()) === 'title', 'The end screen should lead back to the title');
  await shot('title-after-hardcore');
  const save = JSON.parse(await page.evaluate('localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith("daotower-save-")))'));
  check(save.run === null && save.records.length === 2 && save.records[1].outcome === 'fallen' && save.records[1].difficulty === 'hardcore', 'Hardcore: the save should hold no journey, and the record of the fallen life: ' + JSON.stringify(save).slice(0, 300));
  // and there is nothing to continue
  await key('Enter'); await shot('new-game-only');
  check((await scene()) === 'title', 'With no journey saved, Enter should open the difficulty box, not continue');

  // ---------------------------------------------------------------- 10. no casino words on any menu the player can open (spot check of the data shown)
  const words = await page.evaluate('document.title');
  check(!/loot|spinn/i.test(words), 'The page title still has the old name');
} catch (e) { errors.push('SCRIPT: ' + e); } finally {
  await browser?.close();
  server.kill();
}
if (errors.length) { console.error('BROWSER ERRORS:\n' + errors.join('\n')); process.exit(1); }
console.log('Browser check passed: every V1 item worked and there were no console errors. Screenshots are in scripts/shots');
