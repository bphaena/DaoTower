// Loads the built game in a headless browser and plays through everything for real:
// title, difficulty box and look, the overworld services, your house, all five lands of the tower
// (chests, champions, robes, boots and their arts), ascension, the Heavenly Realm (stele, altar,
// going back to the world you left, a new incarnation), closing the browser and continuing from
// the save, and a death on each difficulty.
// Saves screenshots to scripts/shots and fails if anything is wrong or the browser logs any error.
// It builds its own copy of the game (in dist-check) with the test hooks switched on; the published game has none.
// Run with:  npm run check:browser
// It plays a new random world each run and prints the world's seed first. To play the same world again (for example
// to repeat a failure), give that seed:  DST_SEED=100007123 npm run check:browser  (Git Bash; up to 9 digits).
// The same seed gives the same lands in the same order and the same floors; the play itself is timed by the clock, so
// fights and drops can still go differently from one run to the next.
// To play one part only (quicker, while working on it):  DST_ONLY=floor npm run check:browser  (the names are in PARTS
// below). It starts a new game at the title screen, sets up what the earlier parts would have left behind, and plays
// only that part. A part is enough before a push to the alpha; the whole check is run before the alpha moves to the beta (the owner, 2026-12-23).
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const PORT = 4179;
// the world to play: DST_SEED if given, otherwise a new one (ending in 123, so typing it also proves the digits 1 to 3
// do not choose a difficulty while a seed is being typed)
const SEED_ASKED = process.env.DST_SEED;
if (SEED_ASKED !== undefined && (!/^[1-9][0-9]{0,9}$/.test(SEED_ASKED) || Number(SEED_ASKED) > 2147483646)) { console.error(`DST_SEED must be a whole number from 1 to 2147483646, not "${SEED_ASKED}"`); process.exit(1); }
const typedSeed = SEED_ASKED ?? String(100000 + Math.floor(Math.random() * 899999)) + '123';
// one part only (handoff task 24, 2026-12-21). With no DST_ONLY every part is played, exactly as before. The title
// screen and the new game are played in every run; then each part, in this order:
const PARTS = {
  title: 'the overworld and every service in it, the slot machine, your house, and saving (close the browser, continue)',
  dom: "the web-page screens (Phase 4, piece 0): YOUR SAVE on the pause and title screens (a file written, read, refused, REPLACE, TAKE ONE WORLD, UNDO), the feedback box, the wiki by the keys and a card on pointing; each in a window of 1280 by 720 and of 960 by 540. Played last",
  rooms: "rooms, and people you can see (Phase 4, piece 2): a city's streets with its people in them, a first glance at one of them, in at the inn's door, the innkeeper and the counter, the Town Hall and its desk, a school's court, and a blow that is seen",
  spine: "the spine, the alarm and the fall (Reset Pass 1, piece 1B): a blow that is seen in a village (the alarm raised, the watch drawn and come at a run, a guard's level in red and what a blow on him is worth), the fall told on the dark screen, BROKEN on the HUD, the healer's mend, what cannot be parried in crimson and gold, a guardian's fall as a rung, and the same watch level with you",
  hands: "hands and eyes (Reset Pass 1, piece 1A): the weapon put up at home and in a city, a click that uses a thing and a click that speaks to the one under the pointer, the mouse held across a street (nobody struck), H, every room's corners clear of the HUD with the small map put away, a sacred peak's page and sitting at it, another landmark's page",
  voice: "a voice (Phase 4, piece 3): E beside an innkeeper, things asked and answered in the panel along the foot of the screen, \"why do you want to know?\" and its three answers, a gift, the counter by asking for his service, and PEOPLE on the pause screen",
  hire: "hands for hire (Phase 4, piece 4): somebody of your home asked to work, the offer and its wage, hired by a key, a fighter beside you with his name, HOUSEHOLD on the pause screen (a steward's page, a fighter's), the Hall's ledger with your household and TAKE",
  parley: "words in a fight, and losing to people (Phase 4, piece 6): a band with steel drawn and the [L-ALT] speak mark, the strip with four things to say, what came of it, the leader's halt and its answer, worked in a camp's room (the held screen), let go, the law's cell, a breakout",
  fate: "the Fate Prelude and the test room's four scenes of people (Phase 4, piece 7): the first card, an answer told and the second card, a card skipped, the life beginning; THE INN: A STRANGER (and speaking with one), THE SCHOOL: A TRIAL, THE ROAD: A PARLEY, THE HALL: A CELL (and paid out of it)",
  school: "a school's trial (Phase 4, piece 5): into a school's court, SPAR said to its first disciple, the trial named, the bout with its line across the top (the drill, the touches), nobody hurt, a student's rank, practice offered after, PEOPLE with your rank",
  people: "the people of the world (Phase 4, piece 1): THE PEOPLE in the inspector, everyone place by place, the four tiers by their keys, the card of a ruler, of a notable and of a resident; in a window of 1280 by 720 and of 960 by 540",
  machine: 'the slot machine at the furnace (lock a reel, spin)',
  overworld: 'the world map (M) and the World Sim Inspector on the pause screen: every place clicked, a season, a year and ten years stepped',
  walk: "the land walked (the continuous world, piece 2): out of the home's gate on your own feet, along a road to the next place and on along another and back, with the pictures; what a frame cost, how many pictures and chunks were ever alive, and that memory did not grow",
  rest: 'a death and the bed (wake at home a day later; after a night at an inn, wake at the inn; an inn that is lost falls back to home), and a tower floor that remembers who was beaten on it',
  market: "a market's board at home and in a town: its prices and reasons, one bought and sold back by the keys, a shelf bought out (the smith asks more), a purse spent; the smith's, the shop's and the inn's prices there",
  hall: "a Town Hall's ledger (deeds bought, shares waiting, collecting), the BUILD tab and a building raised, YOUR STALL with goods left and a season's sale, the field behind a farm of your own, a fallen Town Hall given wood and ore and raised",
  found: "a settlement of your own: a charter bought at a town's hall, the stake on open ground, the founding screen (empty-handed, laden, a name typed by the keys), founding, the STEWARD tab at its fullest with a claim waiting, the claim on the world map and on arrival, an order, the share, the bed",
  outlaw: "an outlaw's camp (Phase 3, piece 5): a camp beaten, its fire's choice, the camp kept, the chief's screen at its fullest, soldiers sent on it, the battle at the fire, the band sent away",
  siege: "a host at your gates (Phase 3, piece 3): SEND A CLAIM and SEND A HOST in the inspector, the host told in red on arrival, on the world map and in the ledger, a rest that stops on the host's day, the battle (the gate held, a wave, the square held against you), the host broken; a host met on the real road (a marching column, struck, broken); and the test room's THE SIEGE",
  road: "the people of the roads, live (the continuous world, piece 3): a band in its trees, stepping out, its toll (asked, closed, asked again, paid), walked through; watching a road until somebody comes; a caravan passing, its cart's lock struck, steel drawn, the last guard running, its load fallen and picked up, a full pack; a patrol that wants you; a price on your head (said on arriving, on the map, a ledger shut, no carriage, paid); a board's WORD OF THE ROADS; the test room's two scenes on a real road",
  farm: "the yard of your house (a plot planted, growing, ripe, lost to winter), the stove (bread, a sandwich), the larder at its fullest, the planter, the bed and the half a day awake, a weapon rack's two more places, an inn's kitchen, the crops on a board",
  floor: "the first land's first floor: its key areas, gathering, the test rules, fights, dashing, parrying, fists, a sword, robes and boots and their arts, chests, the champion and the vault",
  stage2: 'the hidden market, the way back down, monster blood and forms, the weapon skill, daggers held to the limit of your strain, fruit trees, awareness, rich ground, the hints under the map, all four puzzle rooms',
  lands: 'all five lands and every guardian, to the last ruler',
  strain: 'the test room, played last: the strain bar, the limit, the ring and a push beyond, a miss, a faint, the price in health, passives and switching them, skills on parts and practice, bind sets, the two sums, and leaving with the journey untouched',
};
// these need the whole climb before them (the house you furnished, the life you ascended, the echo you carry), so they
// cannot be played alone yet
const NOT_ALONE = {
  heaven: 'ascension, the Heavenly Realm, the altar, going back to the world you left, a new life on Hard',
  death: 'a death on Hard, Normal and Hardcore',
};
const ONLY = process.env.DST_ONLY;
if (ONLY !== undefined && !ONLY.split(',').every((x) => Object.prototype.hasOwnProperty.call(PARTS, x))) {
  const list = Object.entries(PARTS).map(([k, v]) => `  ${k}: ${v}`).join('\n');
  const later = Object.entries(NOT_ALONE).map(([k, v]) => `  ${k}: ${v}`).join('\n');
  console.error(`${Object.prototype.hasOwnProperty.call(NOT_ALONE, ONLY) ? `The part "${ONLY}" cannot be played alone yet.` : `There is no part called "${ONLY}".`} The parts that can be played alone (DST_ONLY=<name>):\n${list}\nPlayed only in the whole check:\n${later}`);
  process.exit(1);
}
/** should this part be played? (all of them when no part was asked for) */
// (DST_ONLY may name several parts, with commas, played in the check's own order: to find what one part leaves for the next)
const part = (name) => ONLY === undefined || ONLY.split(',').includes(name);
const ALONE = ONLY !== undefined; // (playing one part only: set up what the parts before it would have left)
if (ALONE) console.log(`PLAYING ONE PART ONLY: "${ONLY}" (${PARTS[ONLY] ?? 'several parts in a row'}). Enough for a push to the alpha; before the alpha moves to the beta, run the whole check.`);
console.log(`World seed: ${typedSeed}${SEED_ASKED ? ' (asked for)' : ''}.  To play this world again:  ${ALONE ? `DST_ONLY=${ONLY} ` : ''}DST_SEED=${typedSeed} npm run check:browser`);
const URL = `http://localhost:${PORT}/DaoTower/`;
rmSync('scripts/shots', { recursive: true, force: true });
mkdirSync('scripts/shots', { recursive: true });

const built = spawnSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', 'dist-check', '--logLevel', 'error'], { stdio: 'inherit', env: { ...process.env, VITE_TEST_HOOKS: '1' } });
if (built.status !== 0) { console.error('The check build failed'); process.exit(1); }
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--outDir', 'dist-check', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];
let browser;
const faults = []; // words that could not be read, on any picture taken
try {
  for (let i = 0; i < 40; i++) { try { if ((await fetch(URL)).ok) break; } catch { /* not up yet */ } await sleep(250); }
  // (the two flags let the part "walk" read what the game holds in memory, after a sweep: they change nothing of how it plays)
  const FLAGS = ['--enable-precise-memory-info', '--js-flags=--expose-gc'];
  try { browser = await chromium.launch({ channel: 'msedge', args: FLAGS }); } catch { browser = await chromium.launch({ channel: 'chrome', args: FLAGS }); }
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  // H(w): THE MAP OF THE PLACE THE PARTY STANDS IN. On the land (the continuous world) the map under the party's feet
  // holds every place near it, and the land between; a floor of the tower or your house is its own map.
  await page.addInitScript('window.H = (w) => (window.__dst && window.__dst.here ? window.__dst.here() : w.floor)');
  await page.addInitScript('window.__noPrelude = true'); // (a new life's Fate Prelude is opened by the part that plays it)
  let n = 0;
  // every picture is also read for words that cannot be read: text over text, or off the screen (owner, 2026-12-22: "text sometimes overlap making them unreadable").
  // They are gathered and told together at the end, so one run finds them all.
  const shot = async (name) => {
    const file = `${String(++n).padStart(2, '0')}-${name}`;
    await page.screenshot({ path: `scripts/shots/${file}.png` });
    for (const f of await page.evaluate('[...window.__dst.textFaults(), ...(window.__dst.buttonFaults ? window.__dst.buttonFaults() : [])]')) faults.push(`${file}: ${f}`);
    // A WEB-PAGE SCREEN IS ALSO LOOKED AT IN A SMALL WINDOW (Phase 4, piece 0; the owner, archive N149: "overlap checks at 1280×720 & 960×540"):
    // the layer is scaled with the canvas, and what a browser does to small letters is not what it does to large ones.
    if ((await page.evaluate('window.__dst.domScreens ? window.__dst.domScreens().length : 0')) > 0) {
      await page.setViewportSize({ width: 960, height: 540 }); await sleep(250);
      await page.screenshot({ path: `scripts/shots/${file}-at-960.png` });
      for (const f of await page.evaluate('window.__dst.textFaults()')) faults.push(`${file}, in a window of 960 by 540: ${f}`);
      await page.setViewportSize({ width: 1280, height: 720 }); await sleep(250);
    }
  };
  // (NOBODY STOPS THE AUTOMATED PLAYER ON A ROAD, but in the part "road": the test switch `roads`, set before every look at the world)
  const world = (fn) => page.evaluate(`((w) => { if (w && w.cheats && !window.__roadsOn) w.cheats.roads = true; return (${fn})(w); })(window.__dst.world())`);
  const scene = () => page.evaluate('window.__dst.scene()');
  const check = (ok, what) => { if (!ok) throw new Error(what); };
  const key = async (k, wait = 300) => { await page.keyboard.press(k); await sleep(wait); };
  // cannot die (kept topped up, because a level-up works the real health out again)
  const god = () => page.evaluate('clearInterval(window.__god); window.__god = setInterval(() => { const p = window.__dst.world && window.__dst.world().players[0]; if (p && !p.dead) { p.maxHp = 100000; p.hp = 100000; } }, 40)');
  const mortal = () => page.evaluate('clearInterval(window.__god)');
  const where = () => world((w) => ({ kind: w.loc.kind, seg: w.loc.segment ?? -1, floor: w.loc.floor ?? -1, final: !!H(w).def.final, boss: H(w).def.boss, theme: H(w).def.theme, level: H(w).def.level, year: w.run.year, cleared: w.run.segmentsCleared }));
  /** stand in front of something in the overworld / heaven */
  const goTo = (kind) => page.evaluate(`(() => { const w = window.__dst.world(); const q = H(w).props.find((x) => x.kind === '${kind}'); const p = w.players[0]; p.menu = null; p.x = q.x; p.y = q.y + 48; })()`);
  const intoRoom = () => world((w) => { const b = H(w).bossRoom; const p = w.players[0]; p.x = b.doorX; p.y = b.doorY - 150; });
  const toPortal = () => world((w) => { const q = H(w).props.find((x) => x.kind === 'portal'); const p = w.players[0]; p.x = q.x; p.y = q.y + 48; });
  const reload = async () => { await page.reload(); await sleep(1800); };
  // (the helpers below were written beside the step that first used them; they live here so a part played alone has
  // them too. Handoff task 24, 2026-12-21)
  // the tower gate stands at the Tower, a place of its own (Phase 1, piece 4): from anywhere else the waystone leads there first
  const toGate = async () => {
    if (!(await world((w) => H(w).props.some((q) => q.kind === 'towerGate')))) { await goTo('waystone'); await sleep(200); await key('e'); await key('1', 1500); }
    await goTo('towerGate');
  };
  const face = async (tx, ty) => { await page.evaluate(`(() => { const p = window.__dst.world().players[0]; p.menu = null; p.x = ${tx - 0.5} * 48; p.y = ${ty + 0.5} * 48; })()`); await page.mouse.move(1100, 345); await sleep(250); };
  const areaOf = (act) => `H(w).areas.find((a) => a.activity === '${act}')`;
  const toArea = (act, dy = 70) => page.evaluate(`(() => { const w = window.__dst.world(), a = ${areaOf(act)}, p = w.players[0]; p.x = a.x; p.y = a.y + ${dy}; })()`);
  // (the dead about to rise in the undead lands count as the area's enemies too: they go as well, or an arena in the
  // Grave Wilds never counts as cleared. That failed the check once, 2026-12-20, on a world that began there)
  const emptyArea = (act) => page.evaluate(`(() => { const w = window.__dst.world(), a = ${areaOf(act)}; for (const e of w.enemies) if (e.area === a.id) e.dead = true; w.floor.risers = w.floor.risers.filter((r) => r.area !== a.id); })()`);
  const areaIs = (act, state) => page.evaluate(`(() => { const w = window.__dst.world(); return ${areaOf(act)}.state === '${state}'; })()`);
  const TAB_X = 772, TAB_STEP = 91; // the middle of the pause screen's first tab, and from one tab to the next (pauseMenu.ts)
  const click = async (x, y) => { await page.mouse.move(x, y); await sleep(80); await page.mouse.down(); await sleep(120); await page.mouse.up(); await sleep(200); };
  // the first time you walk up to a blacksmith he teaches you Blacksmithing, and his talk stands on the screen until it is answered
  const pastTalk = async () => { await sleep(150); if (await page.evaluate('window.__dst.smith().teaching')) { await click(640, 533); return true; } return false; };
  // (never a pack that stands by a champion: the arts tried there killed the floor's champion in world 630452123, before the check that looks for one)
  const nearPack = (dy) => page.evaluate(`(() => { const w = window.__dst.world(), p = w.players[0]; const champs = w.enemies.filter((x) => x.champion && !x.dead), far = (x) => !champs.some((c) => Math.hypot(c.x - x.x, c.y - x.y) < 600); const e = w.enemies.filter((x) => !x.bossRoom && !x.champion && far(x)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; p.x = e.x; p.y = e.y + ${dy}; })()`);

  await page.goto(URL);
  await page.evaluate('localStorage.clear()');
  await reload();

  // ---------------------------------------------------------------- 1. title, new game, the difficulty box
  await shot('title');
  check((await scene()) === 'title', 'The game did not start on the title screen');
  await key('Enter'); await shot('difficulty-box');
  // a seed typed here is the world you get (the digits 1 to 3 must not pick a difficulty while typing)
  await key('s', 150); for (const ch of typedSeed) await key(ch, 60);
  await shot('seed-typing'); await key('Enter', 200);
  check((await scene()) === 'title', 'Typing a seed should not leave the title screen');
  await key('1', 500); // Normal
  check((await scene()) === 'title', 'After the difficulty box you should choose how you look');
  await shot('look-default');
  await key('1'); await key('1'); await key('2'); await key('2'); await key('2'); await key('2'); await key('3'); await key('5');
  await shot('look-changed');
  await key('Enter', 1500);
  check((await scene()) === 'game', 'Choosing a look did not start the game');
  check(await world((w) => w.loc.kind === 'overworld' && w.run.difficulty === 'normal'), 'A new game should start in the overworld on Normal');
  check(await world((w) => w.run.seed) === Number(typedSeed), 'The world should have the seed typed on the title screen');
  check(await world((w) => JSON.stringify(w.players[0].look) === JSON.stringify({ hair: 2, hairColor: 4, band: 1, skin: 1, robe: 1 })), 'The look chosen on the title screen was not the one you got');
  await shot('overworld');
  console.log(`Lands in this world, in order: ${await world((w) => w.run.order.map((i) => ['demons', 'undead', 'swamp', 'spiders', 'spire'][i]).join(', '))}`);

  if (part('title')) { // ======================================== part "title" (DST_ONLY=title)
  // ---------------------------------------------------------------- 3. the overworld: walk about, every service
  await page.keyboard.down('s'); await sleep(900); await page.keyboard.up('s');
  await page.keyboard.down('a'); await sleep(700); await page.keyboard.up('a');
  await shot('overworld-walk');
  await world((w) => { const p = w.players[0]; p.hp = 35; p.gems = 5000; p.weapon.durability = 20; });
  // V3 stage 2: the workbench makes food from what you gathered, and key 1 eats from the belt
  await world((w) => { const p = w.players[0]; p.pack = { demonfruit: 3, emberroot: 1, brimstone: 2 }; p.belt = ['demonfruit', null, null]; });
  await goTo('workbench'); await sleep(200); await shot('workbench-prompt'); await key('e'); await page.mouse.move(640, 190); await sleep(200); await shot('workbench');
  check(await world((w) => w.players[0].menu?.kind === 'craft'), 'E at the workbench should open it');
  await page.mouse.down(); await sleep(120); await page.mouse.up(); await sleep(300); await shot('workbench-made');
  check(await world((w) => Object.keys(w.players[0].pack).some((id) => id === 'emberstew' || id === 'brimfruit')), 'Clicking a recipe you have the makings of should make it');
  await key('e'); await sleep(200);
  check(await world((w) => { const p = w.players[0]; const n = p.pack.demonfruit ?? 0; return p.hp < p.maxHp && n >= 1; }), 'Should be hurt and holding fruit before eating');
  const fruitBefore = await world((w) => w.players[0].pack.demonfruit ?? 0), hpBefore = await world((w) => w.players[0].hp);
  await key('1', 400); await shot('belt-eaten');
  check(await world((w) => w.players[0].pack.demonfruit ?? 0) === fruitBefore - 1 && await world((w) => w.players[0].hp) > hpBefore, 'Key 1 should eat a fruit from the belt and heal');
  {
    // Tier 2 blood (owner, 2026-12-19): a True Demon makes elder blood at the workbench from a guardian's potion and that floor's find, then drinks it
    const keep = await world((w) => { const p = w.players[0]; const k = { pack: p.pack, belt: p.belt }; p.blood = { demons: [0, 1, 2, 3, 4] }; p.form = 'demons'; p.pack = { blood_demons_0: 1, emberroot: 3 }; p.belt = [null, null, null]; return k; });
    await goTo('workbench'); await sleep(200); await key('e'); await page.mouse.move(640, 190); await sleep(200); await shot('workbench-elder-blood');
    await page.mouse.down(); await sleep(120); await page.mouse.up(); await sleep(300);
    check(await world((w) => w.players[0].pack.blood2_demons_0 === 1 && !w.players[0].pack.blood_demons_0), 'A True Demon should be able to make elder blood at the workbench');
    await key('e'); await sleep(200);
    const slot = await world((w) => { const p = w.players[0]; p.beltCd = 0; return p.belt.indexOf('blood2_demons_0') + 1; });
    check(slot > 0, 'Elder blood should go onto the belt');
    await key(String(slot), 500);
    check(await world((w) => (w.players[0].blood2.demons ?? []).join() === '0'), 'Drinking elder blood from the belt should count');
    await key('Tab'); await key('c'); await shot('pause-elder-blood');
    // all of it: the pause screen's numbers should be the grown ones (+30% damage, 20 s, every 40 s), not the words of tier 1
    await world((w) => { w.players[0].blood2 = { demons: [0, 1, 2, 3, 4] }; }); await sleep(150); await shot('pause-elder-blood-full');
    // (the numbers themselves are checked by a rule test: 'the numbers shown for a true monster grow with its elder blood')
    await key('Tab');
    await world(`(w) => { const p = w.players[0], k = ${JSON.stringify(keep)}; p.blood = {}; p.blood2 = {}; p.form = null; p.formT = 0; p.formCd = 0; p.pack = k.pack; p.belt = k.belt; p.beltCd = 0; }`);
  }
  await goTo('healer'); await sleep(200); await shot('healer-prompt'); await key('e'); await shot('healer'); await key('1');
  check(await world((w) => w.players[0].hp === w.players[0].maxHp), 'The healer did not heal');
  {
    // the world's clock (Phase 1 of the overworld, piece 1; owner, archive N114): it stands still while any menu is open...
    const day = await world((w) => w.overworld.day);
    await sleep(700);
    check(await world((w) => w.players[0].menu?.kind === 'healer') && (await world((w) => w.overworld.day)) === day, 'The clock should stand still while a menu is open');
    await key('e');
    // ...runs by itself when none is...
    await sleep(700);
    const ran = (await world((w) => w.overworld.day)) - day;
    check(ran > 0 && ran < 0.05, 'The clock should run by itself in the overworld, at a day in a minute or two (it moved ' + ran + ' days in under a second)');
    // ...stands still while the game is paused, where the CLOCK dial makes it run faster for testing
    await key('Tab'); await sleep(200);
    const paused = await world((w) => w.overworld.day);
    const worldWas = await world((w) => JSON.stringify(w.overworld));
    await sleep(500);
    check((await world((w) => w.overworld.day)) === paused, 'The clock should stand still while the game is paused');
    await click(135, 672); await sleep(150); await shot('pause-clock-dial');
    check(await world((w) => w.cheats.time === 3), 'The CLOCK dial on the pause screen should turn to x3');
    for (let i = 0; i < 8 && (await world((w) => w.cheats.time)) !== 120; i++) { await click(135, 672); await sleep(80); }
    await key('Tab'); await sleep(1600); await shot('clock-fast');
    const fast = (await world((w) => w.overworld.day)) - paused;
    check(fast > 1, 'With the dial at x120 a day should pass in under a second (' + fast + ' days passed)');
    await key('Tab'); await sleep(150);
    for (let i = 0; i < 8 && (await world((w) => w.cheats.time)) !== 1; i++) { await click(135, 672); await sleep(80); }
    await key('Tab'); await sleep(150);
    // (the world as it was before the dial was turned, so that the rest of this check plays in the year it began in)
    await world(`(w) => { w.overworld = JSON.parse(${JSON.stringify(worldWas)}); w.run.year = Math.floor(w.overworld.day / 60) + 1; }`);
    check(await world((w) => w.cheats.time === 1 && !w.players[0].menu), 'The CLOCK dial should come round to x1');
  }
  // the blacksmith: the first time, he teaches you Blacksmithing ("I'll teach ya to forge")
  check(await world((w) => (w.kept.smith[0] ?? -1) < 0), 'Nobody should know Blacksmithing before the blacksmith has taught them');
  await goTo('smith'); await sleep(200); await key('e'); await sleep(200); await shot('blacksmith-teaches');
  check(await page.evaluate('window.__dst.smith().teaching') && await world((w) => w.kept.smith[0] === 0), 'The first talk with the blacksmith should teach Blacksmithing, at level 1, with his talk on the screen');
  check(await pastTalk() && !(await page.evaluate('window.__dst.smith().teaching')), 'TEACH ME should end the blacksmith\'s talk');
  await shot('blacksmith'); await key('1');
  check(await world((w) => w.players[0].weapon.durability === 100), 'The blacksmith did not repair');
  await key('e');
  await goTo('shop'); await sleep(200); await key('e'); await page.mouse.move(600, 300); await sleep(200); await shot('shop'); await key('1'); await key('f');
  check(await world((w) => !!w.players[0].offhand), 'Buying a weapon from the shop did not work');
  // a robe and boots from the shop
  const robeAt = await world((w) => w.run.shop.findIndex((e) => e.item.slot === 'robe'));
  await page.mouse.move(600, 300 + robeAt * 50 - 50); await sleep(200); await shot('shop-robe');
  // ...and the fullest line the shop can have to show: a robe with a stat and an art, at a long price (it ran under its price once: the text check then failed on a world that happened to stock one)
  const robeWas = await page.evaluate(`(() => { const e = window.__dst.world().run.shop[${robeAt}], was = JSON.stringify({ stat: e.item.stat ?? null, art: e.item.art ?? null, price: e.price }); e.item.stat = 'regen'; e.item.art = 'fire'; e.price = 99999; return was; })()`);
  await sleep(200); await shot('shop-robe-fullest');
  await page.evaluate(`(() => { const e = window.__dst.world().run.shop[${robeAt}], was = ${robeWas}; e.item.stat = was.stat; e.item.art = was.art; e.price = was.price; })()`);
  await sleep(100);
  await key(String(robeAt + 1));
  const bootsAt = await world((w) => w.run.shop.findIndex((e) => e.item.slot === 'boots'));
  await key(String(bootsAt + 1));
  check(await world((w) => !!w.players[0].robe && !!w.players[0].boots), 'Buying a robe and boots from the shop did not put them on');
  await key('e'); await sleep(200); await shot('wearing-robe-and-boots');
  await goTo('storage'); await sleep(200); await key('e'); await key('2'); await shot('storage');
  check(await world((w) => w.run.storage.length === 1 && !w.players[0].offhand), 'Storing a weapon did not work');
  await key('e');
  await world((w) => { w.players[0].robe.durability = 10; });
  await goTo('smith'); await sleep(200); await key('e'); await pastTalk(); await shot('blacksmith-robe'); await key('1');
  check(await world((w) => w.players[0].robe.durability === 100), 'The blacksmith did not mend the robe');
  await key('e');
  } // (part "title" goes on after the machine)
  if (part('title') || part('machine')) { // =================== part "machine" (DST_ONLY=machine; also in "title")
  if (ALONE && ONLY === 'machine') await world((w) => { w.players[0].gems = 5000; }); // (as the overworld part leaves you)
  // ---- the forge (the owner's brief of 2026-12-22; Blacksmithing: archive N95 to N97). Everything it touches is set aside and put back
  await page.evaluate(`(() => { const w = window.__dst.world(), p = w.players[0];
    window.__forge = JSON.stringify({ robe: p.robe, boots: p.boots, maxHp: p.maxHp, hp: p.hp, weapon: p.weapon, pack: p.pack, purity: p.purity, spares: p.spares, parts: p.parts, gems: p.gems, lessons: p.lessons, smith: w.kept.smith[p.id] ?? -1 });
    p.pack = { brimstone: 9, rawsilk: 6 }; p.purity = { brimstone: 1, rawsilk: 0.3 }; p.gems = 50000; p.parts = []; p.spares = []; })()`);
  await goTo('smith'); await sleep(200); await key('e'); await pastTalk(); await key('e');
  // a free lesson for every floor cleared, given as you walk up, while you are below his level
  const lv = await page.evaluate(`(() => { const d = window.__dst, w = d.world(), p = w.players[0]; w.kept.smith[p.id] = 0; p.lessons = 2; return 1; })()`);
  await goTo('smith'); await sleep(200); await key('e'); await sleep(300); await shot('smith-lesson');
  check(lv === 1 && await world((w) => w.players[0].lessons === 0 && w.kept.smith[0] > 0), 'Two lessons owed should be given as you walk up to the blacksmith');
  await click(527, 173); await sleep(200);
  check(await page.evaluate('window.__dst.smith().tab === "forge"'), 'The FORGE tab should open the forge');
  await shot('smith-forge');
  check(await page.evaluate('window.__dst.smith().mat === "brimstone"'), 'The forge should start on the first material you carry');
  const slot0 = await page.evaluate('window.__dst.smith().slot');
  await click(642, 510); await sleep(250); await shot('smith-forged');
  check(await world(`(w) => { const p = w.players[0], l = p.parts[0]; return p.parts.length === 1 && p.pack.brimstone === 6 && l.part.land === 'demons' && l.part.slot === '${slot0}' && l.baseId === p.weapon.baseId && l.part.rarity <= 2; }`), 'FORGE IT YOURSELF should take 3 of the material and put a part of its land in the bag (a low tier, at level 3)');
  await click(942, 510); await sleep(250);
  check(await world((w) => { const p = w.players[0]; return p.parts.length === 2 && p.pack.brimstone === 3 && p.gems < 50000 && p.parts[1].part.rarity >= 2; }), 'HE FORGES IT should cost gems and come out at his level (Orange or better, of pure material)');
  await page.evaluate(`(() => { const p = window.__dst.world().players[0]; for (const id of ['emberroot', 'brimstone', 'hornfiling', 'royalash', 'gravemoss', 'tombdust', 'soulwax', 'bogreed', 'glowcap', 'warpaint', 'rawsilk', 'broodshell', 'venomgland', 'moonpetal', 'runechalk', 'blackink', 'quicksilver']) { p.pack[id] = 99; p.purity[id] = 0.57; } })()`);
  await sleep(250); await shot('smith-forge-fullest');
  // fit a part: the forged part goes onto the weapon, and the part it replaces comes off whole into the bag
  await click(753, 173); await sleep(200); await page.mouse.move(400, 245); await sleep(200); await shot('smith-fit');
  const wasPart = await world(`(w) => JSON.stringify(w.players[0].weapon.parts.find((q) => q.slot === '${slot0}'))`);
  await click(786, 245); await sleep(250);
  check(await world(`(w) => { const p = w.players[0], q = p.weapon.parts.find((x) => x.slot === '${slot0}'); return q.land === 'demons' && p.parts.length === 2 && JSON.stringify(p.parts[0].part) === ${JSON.stringify(wasPart)}; }`), 'ON MY WEAPON should fit the part, and put the part it replaced in the bag, whole');
  await click(1036, 245); await sleep(150); await shot('smith-scrap-sure'); await click(1036, 245); await sleep(200);
  check(await world((w) => w.players[0].parts.length === 1), 'SCRAP, clicked twice, should throw a loose part away');
  await page.evaluate(`(() => { const p = window.__dst.world().players[0]; const ts = [['piercing', 'fortune', 'flow'], ['double', 'rebound', 'split'], ['beam', 'might', 'insight']];
    p.parts = [0, 1, 2, 3, 4, 5].map((i) => ({ baseId: p.weapon.baseId, rolls: {}, part: { slot: p.weapon.parts[i % 3].slot, rarity: 7, land: ['spire', 'undead', 'swamp'][i % 3], els: { metal: 0.5 }, traits: ts[i % 3].map((t) => ({ id: t, tier: 7 })), skill: { id: p.weapon.baseId } } })); })()`);
  await page.mouse.move(400, 291); await sleep(250); await shot('smith-fit-fullest');
  // take apart: a part off a spare weapon, which is lost either way
  await page.evaluate(`(() => { const w = window.__dst.world(), p = w.players[0]; p.parts = [];
    p.spares = [0, 1, 2, 3, 4, 5].map((i) => { const g = JSON.parse(JSON.stringify(p.weapon)); g.id = w.nextId++; const r = i ? 7 : 0; g.rarity = r; for (const q of g.parts) { q.rarity = r; q.land = ['demons', 'swamp', 'undead'][i % 3]; q.traits = r ? [{ id: 'might', tier: 7 }, { id: 'insight', tier: 7 }, { id: 'flow', tier: 7 }] : [null]; } return g; }); })()`);
  await click(979, 173); await sleep(250); await shot('smith-apart-fullest');
  await click(968, 286); await sleep(150); await shot('smith-apart-sure');
  check(await page.evaluate('window.__dst.smith().sure !== ""') && await world((w) => w.players[0].spares.length === 6), 'One click on taking a part off should only ask whether you are sure');
  const gemsWas = await world((w) => w.players[0].gems);
  await click(968, 286); await sleep(300); await shot('smith-apart-done');
  check(await world(`(w) => { const p = w.players[0]; return p.spares.length === 5 && p.parts.length <= 1 && p.gems < ${gemsWas}; }`), 'HE DOES IT, clicked twice, should cost gems and use up the weapon, with its part in the bag or shattered');
  check(await page.evaluate('window.__dst.smith().news !== ""'), 'The blacksmith\'s screen should say what came of taking the part off');
  // ---- robes and boots at the forge (owner, 2026-12-23, archive N110): a part forged for what you wear, fitted onto it, and taken off it
  await page.evaluate(`(() => { const w = window.__dst.world(), p = w.players[0]; p.parts = []; p.spares = []; p.pack.brimstone = 9; p.purity.brimstone = 1; p.gems = 50000;
    const part = (slot, rarity, land) => ({ slot, rarity, land, els: land === 'demons' ? { fire: 1 } : { wood: 1 } });
    p.robe = { id: w.nextId++, slot: 'robe', baseId: 'battle', rarity: 5, roll: 1.3, stat: 'regen', statRoll: 1.3, art: 'summon', durability: 100, parts: [part('cloth', 7, 'spiders'), part('lining', 5, 'spiders'), part('sash', 3, 'spiders')] };
    p.boots = { id: w.nextId++, slot: 'boots', baseId: 'iron', rarity: 6, roll: 1.3, stat: null, statRoll: 1.3, art: 'windstep', durability: 100, parts: [part('sole', 6, 'spiders'), part('upper', 7, 'spiders'), part('binding', 5, 'spiders')] }; })()`);
  await click(527, 173); await sleep(200); await click(262, 281); await sleep(200); await shot('smith-forge-worn');
  check(await page.evaluate('window.__dst.smith().hand === "robe" && window.__dst.smith().slot === "cloth"'), 'At the forge, a click on your robe should make the part one of the robe\'s, starting with its Cloth');
  await click(642, 510); await sleep(250);
  check(await world((w) => { const p = w.players[0], l = p.parts[0]; return p.parts.length === 1 && l.baseId === 'battle' && l.part.slot === 'cloth' && l.part.land === 'demons' && typeof l.rolls.armor === 'number'; }), 'FORGE IT YOURSELF, with your robe picked, should put a Demon Cloth in the bag');
  await click(406, 281); await sleep(200);
  check(await page.evaluate('window.__dst.smith().hand === "boots" && window.__dst.smith().slot === "sole"'), 'At the forge, a click on your boots should make the part one of the boots\'');
  await click(942, 510); await sleep(250);
  check(await world((w) => { const p = w.players[0], l = p.parts[1]; return p.parts.length === 2 && l.baseId === 'iron' && l.part.slot === 'sole'; }), 'HE FORGES IT, with your boots picked, should put a Sole in the bag');
  await click(753, 173); await sleep(200); await page.mouse.move(400, 245); await sleep(200); await shot('smith-fit-worn');
  await click(922, 245); await sleep(250);
  check(await world((w) => { const p = w.players[0]; return p.robe.parts[0].land === 'demons' && p.parts.length === 2 && p.parts[0].part.slot === 'cloth' && p.parts[0].part.rarity === 7 && p.parts[0].rolls.armor === 1.3; }), 'ON MY ROBE should fit the forged Cloth, and put the robe\'s old Cloth in the bag, whole, with its number');
  await click(979, 173); await sleep(250); await shot('smith-apart-worn');
  await click(740, 286); await sleep(150); await shot('smith-apart-worn-sure');
  check(await page.evaluate('window.__dst.smith().sure !== ""') && await world((w) => !!w.players[0].robe), 'One click on taking a part off your robe should only ask whether you are sure');
  await click(740, 286); await sleep(300);
  check(await world((w) => { const p = w.players[0]; return p.robe === null && !!p.boots && p.parts.length >= 2 && p.parts.length <= 3; }), 'Taking a part off the robe you wear should use the robe up, with its part in the bag or shattered');
  await page.evaluate(`(() => { const w = window.__dst.world(), p = w.players[0], was = JSON.parse(window.__forge); p.robe = was.robe; p.boots = was.boots; p.maxHp = was.maxHp; p.hp = was.hp; p.weapon = was.weapon; p.pack = was.pack; p.purity = was.purity; p.spares = was.spares; p.parts = was.parts; p.gems = was.gems; p.lessons = was.lessons; w.kept.smith[p.id] = was.smith; })()`);
  await key('e'); await sleep(200);
  // the furnace is a slot machine for weapons: lock a reel, spin the rest, watch them land
  await goTo('furnace'); await sleep(200); await key('e'); await shot('machine'); await key('2'); await shot('machine-locked');
  check(await page.evaluate('(() => { const m = window.__dst.machine(), l = m.locks[window.__dst.world().players[0].weapon.id]; return !m.busy && !!l && l.join() === "false,true,false"; })()'), 'Key 2 at the machine should lock the second reel, and only that one');
  const before = await world((w) => { const p = w.players[0], g = p.weapon; return { gems: p.gems, dur: g.durability, spun: g.spun ?? 0, speed: g.rolls.fireRate }; });
  // (any pull can wake the True Fire, 1 time in 50 when cold. It has a screen of its own: wait it out and go back, so the next step meets the furnace)
  let earlyFire = false;
  const pastFire = async () => {
    if (!(await page.evaluate('!!window.__dst.machine().fire'))) return;
    earlyFire = true;
    for (let i = 0; i < 60 && !(await page.evaluate('!!window.__dst.machine().fireOver')); i++) await sleep(250);
    await key('f'); await sleep(300);
  };
  // a pull's new parts wait to be taken or left (the owner's brief of 2026-12-22, "Keep Old vs. Take New"; reel by reel):
  // wait for the reels, mark these reels with their number keys, and answer with F
  const choosing = async () => { for (let i = 0; i < 50 && (await page.evaluate('window.__dst.machine().busy')); i++) await sleep(150); await sleep(150); return page.evaluate('window.__dst.machine().choosing'); };
  const answer = async (marks = []) => { if (!(await choosing())) return false; for (const k of marks) await key(String(k), 150); await key('f', 300); return true; };
  await key('f', 500); await shot('machine-spinning'); await sleep(550); await shot('machine-slowing'); await sleep(1500); await shot('machine-landed'); await sleep(1800); await shot('machine-after'); await pastFire();
  check(await world((w) => w.run.refines === 1), 'The machine did not spin');
  // the choice: the weapon is as it was, each free reel offers a new part, the locked one offers nothing
  const held = await world((w) => JSON.stringify(w.players[0].weapon.parts));
  check(await choosing(), 'After a pull the machine should ask, reel by reel, whether to keep the old part or take the new one');
  await shot('machine-choice');
  const offered = await world((w) => { const p = w.players[0]; return { same: JSON.stringify(p.weapon.parts), parts: p.offer ? p.offer.parts : null }; });
  check(offered.same === held && !!offered.parts && !!offered.parts[0] && offered.parts[1] === null && !!offered.parts[2], 'A pull should leave the weapon as it was and offer a new part for each free reel, and none for the locked one');
  await key('1', 200); await shot('machine-choice-marked');
  check(await page.evaluate('window.__dst.machine().picks.join() === "true,false,false"'), 'Key 1 while choosing should mark the first reel\'s new part to be taken');
  await key('f', 400); await shot('machine-choice-taken');
  check(await world(`(w) => { const p = w.players[0], q = p.weapon.parts, was = ${held}, o = ${JSON.stringify(offered.parts)}; return p.offer === null && q[0].land === o[0].land && q[0].rarity === o[0].rarity && JSON.stringify(q[0].skill) === JSON.stringify(o[0].skill) && JSON.stringify(q[1]) === JSON.stringify(was[1]) && JSON.stringify(q[2]) === JSON.stringify(was[2]); }`), 'F should take the marked new part and leave every other part exactly as it was');
  check(!(await page.evaluate('window.__dst.machine().choosing')), 'Once answered, the machine should be ready for the next pull');
  check(await world(`(w) => { const g = w.players[0].weapon, b = ${JSON.stringify(before)}; return g.parts.length === 3 && g.spun === b.spun + 1 && g.rolls.fireRate === b.speed; }`), 'A spin should turn the free reels and leave the locked one alone');
  // a weapon's first pull is free (owner, 2026-12-21); the next is paid for in gems. No pull wears the weapon (owner, 2026-12-23, archive N122)
  check(await world(`(w) => { const p = w.players[0], b = ${JSON.stringify(before)}; return b.spun > 0 || (p.gems === b.gems && p.weapon.durability >= b.dur); }`), "A weapon's first pull should cost no gems and no durability");
  await key('f', 500); await sleep(4000); await shot('machine-second-pull'); await pastFire(); await answer();
  check(await world(`(w) => { const p = w.players[0], b = ${JSON.stringify(before)}; return w.run.refines === 2 && p.gems < b.gems && p.weapon.durability >= b.dur; }`), 'A second pull should cost gems and no durability');
  // a worn weapon's pull costs less, and mends it a little; a broken one is pulled like any other (owner, 2026-12-23, archive N122)
  await world((w) => { w.players[0].weapon.durability = 0; });
  await sleep(200); await shot('machine-worn');
  const gemsWorn = await world((w) => w.players[0].gems);
  await key('f', 500); await sleep(4000); await shot('machine-mended'); await pastFire(); await answer();
  check(await world((w) => w.run.refines === 3 && w.players[0].weapon.durability > 0 && w.players[0].weapon.durability <= 3), 'A pull of a broken weapon should go through and mend it a little');
  check(await world(`(w) => w.players[0].gems < ${gemsWorn}`), 'A pull of a broken weapon should still cost gems');
  await world((w) => { w.players[0].weapon.durability = 100; });
  // the heat (owner, 2026-12-20 and 2026-12-21): pulls warmed the furnace; a fed spare warms it more and makes it lean; a full bar wakes the True Fire
  check(earlyFire || await world((w) => w.players[0].heat.furnace > 0), 'Pulls should have warmed the furnace'); // (the True Fire leaves it cold)
  await page.evaluate(`(() => { const w = window.__dst.world(), p = w.players[0]; window.__mine = JSON.stringify(p.weapon);
    for (const r of [3, 1]) { const g = JSON.parse(JSON.stringify(p.weapon)); g.id = w.nextId++; g.rarity = r; for (const q of g.parts ?? []) q.rarity = r; p.spares.push(g); } })()`);
  await sleep(300); await shot('machine-heat');
  const warm = await world((w) => w.players[0].heat.furnace);
  await click(1087, 297); await shot('machine-feed');
  check(await page.evaluate('window.__dst.machine().feeding'), 'FEED at the machine should open the list of spare weapons');
  await click(903, 243); await shot('machine-feed-sure');
  check(await world((w) => w.players[0].spares.length === 2), 'One click on a spare should only ask whether you are sure');
  await click(903, 243); await sleep(400); await shot('machine-fed');
  check(await world(`(w) => { const p = w.players[0]; return p.spares.length === 1 && p.spares[0].rarity === 1 && p.leans.furnace === 3 && p.heat.furnace > ${warm}; }`), 'A second click should feed the spare: it is gone, the furnace is warmer and leans toward its tier');
  // a gathered material is fed the same way (owner, 2026-12-22: "allow you to feed anything"): one click, one of it
  const silkBefore = await world((w) => { const p = w.players[0]; window.__pk = JSON.stringify(p.pack); p.pack = { rawsilk: 3 }; return (p.fed.furnace ?? []).filter((x) => x === 'spiders').length; });
  await sleep(300); await shot('machine-feed-material');
  await click(903, 285); await sleep(400); await shot('machine-fed-material');
  check(await world(`(w) => { const p = w.players[0]; return p.pack.rawsilk === 2 && (p.fed.furnace ?? []).filter((x) => x === 'spiders').length === ${silkBefore} + 1 && p.leans.furnace === 3; }`), 'A click on a material in the feed list should feed one: one fewer in the pack, the next pull leans to its land, and no tier lean changes');
  // the fullest list: six spares with the longest names and every material there is. It scrolls
  await page.evaluate(`(() => { const w = window.__dst.world(), p = w.players[0]; window.__fed = JSON.stringify({ spares: p.spares, pack: p.pack });
    p.spares = [0, 1, 2, 3, 4, 5].map((i) => { const g = JSON.parse(JSON.stringify(p.weapon)); g.id = w.nextId++; g.baseId = i % 2 ? 'breath' : 'talisman'; g.rarity = 7; for (const q of g.parts ?? []) { q.rarity = 7; q.land = ['demons', 'swamp', 'undead'][i % 3]; } return g; });
    for (const id of ['emberroot', 'brimstone', 'hornfiling', 'royalash', 'gravemoss', 'tombdust', 'soulwax', 'bogreed', 'glowcap', 'warpaint', 'rawsilk', 'broodshell', 'venomgland', 'moonpetal', 'runechalk', 'blackink', 'quicksilver']) p.pack[id] = 99; })()`);
  await sleep(300); await shot('machine-feed-fullest');
  await page.mouse.move(640, 380); for (let i = 0; i < 9; i++) { await page.mouse.wheel(0, 200); await sleep(80); } await sleep(300); await shot('machine-feed-fullest-materials');
  await page.evaluate(`(() => { const p = window.__dst.world().players[0], was = JSON.parse(window.__fed); p.spares = was.spares; p.pack = JSON.parse(window.__pk); })()`);
  await sleep(200);
  await click(640, 524); await sleep(200);
  check(await page.evaluate('!window.__dst.machine().feeding'), 'BACK should close the list of spare weapons');
  await shot('machine-leaning');
  // a full bar: pull until the True Fire wakes (6 times in 10 at a full bar)
  let woke = false;
  for (let i = 0; i < 9 && !woke; i++) {
    await world((w) => { const p = w.players[0]; p.heat.furnace = 99; p.weapon.durability = 100; });
    if (i === 0) { await sleep(300); await shot('machine-hot'); }
    await key('f', 500);
    woke = await world((w) => w.players[0].heat.furnace === 0);
    if (woke) {
      // the reels turn for a moment, then the True Fire's own screen: the fate reel (one part or all), a tier reel for each part taken, and the way back
      await shot('machine-true-fire'); await sleep(1200); await shot('fire-fate'); await sleep(1700); await shot('fire-tiers'); await sleep(3600);
      check(await page.evaluate('(() => { const m = window.__dst.machine(); return m.fire && m.fireOver; })()'), "The True Fire's screen should have played to its end");
      await shot('fire-over');
      await key('f', 400);
      check(await page.evaluate('(() => { const m = window.__dst.machine(); return !m.fire && !m.busy; })()'), "F should leave the True Fire's screen for the furnace");
      check(await world((w) => w.run.refines > 0 && !!w.players[0].menu), 'The furnace should still be open after the True Fire');
      await shot('machine-after-fire');
    }
    else await sleep(4200);
    await answer(); // (nothing marked: the old parts stay)
  }
  check(woke, 'Nine pulls at a full bar should wake the True Fire at least once');
  check(await world((w) => w.players[0].leans.furnace === undefined), 'The True Fire should use up what the furnace leaned toward');
  // each reel lands on a whole named part (owner, 2026-12-22, "I agree with A"): what it is made of, its passives, its
  // ability. Lock the first, pull the rest: the locked part stays as it is, the others are new parts of the same tier
  await world((w) => { const p = w.players[0], g = p.weapon; p.gems = Math.max(p.gems, 5000); g.durability = 100; p.heat = {};
    g.parts[0].rarity = 5; g.parts[0].land = 'demons'; g.parts[0].els = { fire: 1 }; g.parts[0].traits = [{ id: 'might', tier: 5 }, { id: 'insight', tier: 3 }]; g.parts[0].skill = { id: g.baseId };
    g.parts[1].rarity = 4; g.parts[1].land = 'swamp'; g.parts[1].els = { water: 0.5, wood: 0.5 }; g.parts[1].traits = [{ id: 'beam', tier: 4 }];
    g.parts[2].rarity = 1; g.parts[2].traits = [null]; });
  await page.mouse.move(360, 292); await sleep(300); await shot('machine-named-parts');
  await key('2'); await key('1'); await sleep(150);
  check(await page.evaluate('(() => { const m = window.__dst.machine(), l = m.locks[window.__dst.world().players[0].weapon.id]; return !!l && l.join() === "true,false,false"; })()'), 'Key 1 at the machine should lock the first reel, and key 2 free the second');
  const tb = await world((w) => { const p = w.players[0]; return { gems: p.gems, dur: p.weapon.durability, refines: w.run.refines }; });
  await page.mouse.move(640, 60); await key('f', 500); await shot('machine-parts-spinning');
  await sleep(2100); await pastFire(); await page.mouse.move(620, 292); await sleep(200); await shot('machine-parts-landed');
  check(await choosing(), 'The pull of two reels should end in a choice');
  await key('2', 150); await key('3', 150); await shot('machine-parts-choice');
  await key('f', 400);
  check(await world(`(w) => { const p = w.players[0], g = p.weapon, b = ${JSON.stringify(tb)}; const q0 = g.parts[0], t0 = q0.traits[0];
    return w.run.refines === b.refines + 1 && p.gems < b.gems && g.durability >= b.dur
      && t0 && t0.id === 'might' && t0.tier === 5 && q0.rarity === 5 && q0.land === 'demons' && q0.skill && q0.skill.id === g.baseId
      && g.parts[1].rarity >= 4 && g.parts[2].rarity >= 1 && g.parts.length === 3
      && g.parts.every((q) => Array.isArray(q.traits) && q.traits.every((t) => !t || t.tier <= q.rarity))
      && g.parts.slice(1).every((q) => q.land === null || q.land === 'swamp'); }`), 'A pull should cost gems and no durability, leave the locked part as it is, and land each free reel on a whole new part of its tier (in the overworld, of the material it had)');
  await key('1'); await sleep(100);
  // the fullest choice there can be: Dark Matter parts with three long passives and an ability each, the old ones and the new
  await page.evaluate(`(() => { const p = window.__dst.world().players[0], g = p.weapon; window.__full = JSON.stringify({ weapon: g, gems: p.gems, heat: p.heat }); p.gems = 1e7; g.durability = 100;
    const ts = [['piercing', 'fortune', 'flow'], ['double', 'rebound', 'split'], ['beam', 'might', 'insight']];
    g.parts.forEach((q, i) => { q.rarity = 7; q.land = ['spire', 'undead', 'swamp'][i]; q.els = { metal: 0.5, water: 0.5 }; q.traits = ts[i].map((t) => ({ id: t, tier: 7 })); q.skill = { id: g.baseId }; }); })()`);
  await sleep(200); await key('f', 500); await sleep(3000); await pastFire();
  check(await choosing(), 'A pull of three Dark Matter parts should end in a choice');
  await key('2', 150); await page.mouse.move(640, 60); await sleep(150); await shot('machine-choice-fullest');
  await page.mouse.move(360, 400); await sleep(200); await shot('machine-choice-fullest-pointing');
  await key('2', 150); await key('f', 400);
  check(await world((w) => w.players[0].offer === null && w.players[0].weapon.parts.every((q) => q.traits.length === 3 && q.traits[0] && ['piercing', 'double', 'beam'].includes(q.traits[0].id))), 'Answering with nothing marked should leave every part as it was');
  await page.evaluate(`(() => { const p = window.__dst.world().players[0], was = JSON.parse(window.__full); p.weapon = was.weapon; p.gems = was.gems; p.heat = was.heat; })()`);
  await sleep(200);
  // a part is framed by what it is made of (owner, 2026-12-22: "demons have a red fire border, undead have a bone border, spiders have a web background, etc")
  const lands = await world((w) => w.players[0].weapon.parts.map((q) => q.land));
  await world((w) => { const q = w.players[0].weapon.parts; q[0].land = 'undead'; q[1].land = 'spiders'; q[2].land = 'spire'; });
  await sleep(250); await shot('machine-frames');
  check(await page.evaluate('["card_plain", "card_demons", "card_spiders", "card_undead", "card_spire", "card_swamp"].every((k) => window.__dst.painted(k))'), 'Every material should have a card frame painted for the reels');
  await world(`(w) => { const q = w.players[0].weapon.parts, l = ${JSON.stringify(lands)}; q.forEach((x, i) => { x.land = l[i]; }); }`);
  // (as it was: later steps expect the weapon you came with)
  await page.evaluate(`(() => { const p = window.__dst.world().players[0]; p.weapon = JSON.parse(window.__mine); p.weapon.durability = 100; p.spares = []; p.heat = {}; p.leans = {}; })()`);
  // robes and boots at the slot machine (owner, 2026-12-22: "I want robes and boots to spin the same as weapons"): three parts each, keep or take
  await page.evaluate(`(() => { const w = window.__dst.world(), p = w.players[0];
    window.__worn = JSON.stringify({ robe: p.robe, boots: p.boots, gems: p.gems, heat: p.heat });
    const part = (slot, rarity, land, els) => ({ slot, rarity, land, els });
    p.gems = 1e7; p.heat = {};
    p.robe = { id: w.nextId++, slot: 'robe', baseId: 'battle', rarity: 2, roll: 1.1, stat: 'health', statRoll: 1.2, art: 'fire', durability: 100, spun: 1,
      parts: [part('cloth', 2, 'demons', { fire: 1 }), part('lining', 1, 'demons', { fire: 1 }), part('sash', 3, 'demons', { fire: 1 })] };
    p.boots = { id: w.nextId++, slot: 'boots', baseId: 'leather', rarity: 2, roll: 1, stat: null, statRoll: 1.1, art: 'windstep', durability: 100, spun: 1,
      parts: [part('sole', 2, 'spiders', { wood: 1 }), part('upper', 2, 'spiders', { wood: 1 }), part('binding', 2, 'spiders', { wood: 1 })] }; })()`);
  await key('t'); await page.mouse.move(640, 60); await sleep(200); await shot('machine-robe');
  check(await world((w) => w.players[0].menu && w.players[0].menu.item === 'robe'), 'T at the furnace should put your robe in it');
  await page.mouse.move(360, 292); await sleep(250); await shot('machine-robe-pointing');
  await key('1', 200);
  const rb = await world((w) => { const p = w.players[0]; return { gems: p.gems, cloth: JSON.stringify(p.robe.parts[0]), roll: p.robe.roll }; });
  await page.mouse.move(640, 60); await key('f', 500); await shot('machine-robe-spinning');
  await sleep(2400); await pastFire();
  check(await choosing(), 'A pull of a robe should end in a choice, reel by reel');
  await page.evaluate('window.__offer = JSON.stringify(window.__dst.world().players[0].offer)');
  await shot('machine-robe-choice');
  check(await world(`(w) => { const p = w.players[0], b = ${JSON.stringify(rb)}, o = p.offer; return p.gems < b.gems && p.robe.durability === 100 && o && o.parts[0] === null && o.parts[1].slot === 'lining' && typeof o.parts[1].stat === 'string' && o.parts[2].slot === 'sash' && p.robe.stat === 'health' && p.robe.art === 'fire'; }`), 'A pull of a robe should cost gems and durability, leave the locked Cloth out, and offer a Lining with a stat and a Sash, changing nothing yet');
  await key('2', 150); await key('3', 150); await shot('machine-robe-choice-marked');
  await key('f', 400);
  check(await world(`(w) => { const p = w.players[0], r = p.robe, b = ${JSON.stringify(rb)}, o = JSON.parse(window.__offer);
    return p.offer === null && JSON.stringify(r.parts[0]) === b.cloth && r.roll === b.roll && r.stat === o.parts[1].stat && r.statRoll === o.rolls.stat
      && r.art === (o.parts[2].skill ? o.parts[2].skill.id : null) && r.parts[1].land === o.parts[1].land && r.parts[2].rarity === o.parts[2].rarity; }`), 'Taking a robe\'s new Lining and Sash should bring their stat and their art (or none), and leave the locked Cloth as it was');
  await key('1', 150);
  // the fullest choice a robe can show: Dark Matter parts, the longest stat, an art on the old Sash and the new
  await page.evaluate(`(() => { const p = window.__dst.world().players[0], r = p.robe; r.baseId = 'silk'; r.durability = 100; r.stat = 'regen'; r.art = 'summon'; p.heat = {};
    r.parts.forEach((q, i) => { q.rarity = 7; q.land = ['spire', 'undead', 'swamp'][i]; q.els = { metal: 0.5, water: 0.5 }; }); r.rarity = 7; })()`);
  await sleep(200); await key('f', 500); await sleep(3000); await pastFire();
  check(await choosing(), 'A pull of three Dark Matter parts of a robe should end in a choice');
  await page.evaluate(`(() => { const o = window.__dst.world().players[0].offer; o.parts.forEach((q, i) => { q.rarity = 7; q.land = ['swamp', 'spire', 'undead'][i]; }); o.parts[1].stat = 'crit'; o.parts[2].skill = { id: 'frost' }; })()`);
  await key('2', 150); await page.mouse.move(640, 60); await sleep(200); await shot('machine-robe-choice-fullest');
  await page.mouse.move(620, 400); await sleep(200); await shot('machine-robe-choice-fullest-pointing');
  await key('2', 150); await key('f', 400);
  check(await world((w) => { const p = w.players[0]; return p.offer === null && p.robe.stat === 'regen' && p.robe.art === 'summon' && p.robe.parts.every((q, i) => q.land === ['spire', 'undead', 'swamp'][i]); }), 'Answering with nothing marked should leave every part of the robe as it was');
  await page.mouse.move(640, 60); await sleep(200); await shot('machine-robe-fullest');
  // boots: Sole, Upper and Binding
  await key('t'); await sleep(200); await shot('machine-boots');
  check(await world((w) => w.players[0].menu && w.players[0].menu.item === 'boots'), 'T again should put your boots in the furnace');
  await world((w) => { w.players[0].heat = {}; });
  await key('f', 500); await sleep(3000); await pastFire();
  check(await choosing(), 'A pull of boots should end in a choice');
  await page.evaluate('window.__offer = JSON.stringify(window.__dst.world().players[0].offer)');
  await shot('machine-boots-choice');
  await key('1', 150); await key('2', 150); await key('3', 150); await key('f', 400);
  check(await world(`(w) => { const p = w.players[0], b = p.boots, o = JSON.parse(window.__offer);
    return p.offer === null && b.statRoll === o.rolls.speed && b.roll === o.rolls.armor && b.stat === null && b.art === (o.parts[2].skill ? o.parts[2].skill.id : null)
      && b.parts.every((q, i) => q.land === o.parts[i].land && q.rarity === o.parts[i].rarity && q.stat === undefined && q.skill === undefined); }`), 'Taking all three new parts of the boots should bring their speed, their armour and their art (or none)');
  await shot('machine-boots-taken');
  await page.evaluate(`(() => { const p = window.__dst.world().players[0], was = JSON.parse(window.__worn); p.robe = was.robe; p.boots = was.boots; p.gems = was.gems; p.heat = was.heat; })()`);
  await key('t'); await sleep(200);
  check(await world((w) => w.players[0].menu && w.players[0].menu.item === 'weapon'), 'T a third time should put your weapon back in the furnace');
  await key('e');
  // spare weapons (owner, 2026-12-21): with a weapon in each hand, a tap of E puts a find in the pack, holding E swaps it in
  const lay = (rarity) => page.evaluate(`(() => { const w = window.__dst.world(), p = w.players[0]; p.menu = null;
    const copy = (r) => { const g = JSON.parse(JSON.stringify(p.weapon)); g.id = w.nextId++; g.rarity = r; for (const q of g.parts ?? []) q.rarity = r; return g; };
    if (!window.__before) window.__before = { weapon: JSON.stringify(p.weapon), offhand: JSON.stringify(p.offhand) };
    if (!p.offhand) p.offhand = copy(1);
    w.pickups.push({ id: w.nextId++, kind: 'gear', x: p.x, y: p.y, vx: 0, vy: 0, value: 0, gear: copy(${rarity}), age: 0, dead: false }); })()`);
  await lay(3); await sleep(250); await shot('spare-prompt');
  await key('e');
  check(await world((w) => { const p = w.players[0]; return p.spares.length === 1 && p.spares[0].rarity === 3 && p.weapon.rarity !== 3 && !w.pickups.some((k) => k.kind === 'gear' && !k.dead); }), 'A tap of E with a weapon in each hand should put the find in the pack');
  await key('Tab'); await key('c'); await key('c'); await page.mouse.move(200, 170); await sleep(150); await shot('pause-spares');
  await click(375, 157); // TO MAIN, on the first row
  check(await world((w) => { const p = w.players[0]; return p.weapon.rarity === 3 && p.spares.length === 1 && p.spares[0].rarity !== 3; }), 'TO MAIN on the pause screen should swap the spare with the weapon in your hands');
  await shot('pause-spares-swapped');
  // TO SECOND: straight into your second slot (the owner, archive N153: "No way to equip a spare into the second slot")
  const sb = await world((w) => { const p = w.players[0]; return { spare: p.spares[0].id, off: p.offhand.id, weapon: p.weapon.id }; });
  await click(480, 157); // TO SECOND, on the first row
  check(await world(`(w) => { const p = w.players[0], b = ${JSON.stringify(sb)}; return p.offhand.id === b.spare && p.spares.length === 1 && p.spares[0].id === b.off && p.weapon.id === b.weapon; }`), 'TO SECOND on the pause screen should put the spare straight into your second slot');
  await shot('pause-spares-to-second');
  // the weapons you hold, on YOUR GEAR (owner, 2026-12-21: "No way to drop weapons, or move them to or from inventory"): TO PACK and DROP stand over each card
  await key('c'); await key('c'); await key('c'); await key('c'); await sleep(150); await shot('pause-gear-buttons');
  check(await page.evaluate("window.__dst.pauseTab() === 'gear'"), 'C on the pause screen should go round its six tabs and come back to YOUR GEAR');
  const hb = await world((w) => { const p = w.players[0]; return { weapon: p.weapon.id, offhand: p.offhand.id, spares: p.spares.length }; });
  await click(475, 117); // TO PACK, over the second slot
  check(await world(`(w) => { const p = w.players[0], b = ${JSON.stringify(hb)}; return !p.offhand && p.weapon.id === b.weapon && p.spares.length === b.spares + 1 && p.spares[p.spares.length - 1].id === b.offhand; }`), 'TO PACK over the second slot should move that weapon into the pack');
  await click(294, 117); // DROP, over the weapon in your hands
  check(await world(`(w) => { const p = w.players[0], b = ${JSON.stringify(hb)}; return !p.weapon && w.pickups.some((k) => k.kind === 'gear' && !k.dead && k.gear.id === b.weapon); }`), 'DROP over the weapon in your hands should leave it on the ground');
  await sleep(150); await shot('pause-gear-empty-hands');
  // (as it was: the steps after this expect a weapon in each hand)
  await world(`(w) => { const p = w.players[0], b = ${JSON.stringify(hb)}; const k = w.pickups.find((q) => q.kind === 'gear' && !q.dead && q.gear.id === b.weapon); p.weapon = k.gear; w.pickups = w.pickups.filter((q) => q !== k); p.offhand = p.spares.pop(); }`);
  await key('Tab');
  await lay(4); await sleep(250);
  await page.keyboard.down('e'); await sleep(220); await shot('spare-holding'); await sleep(600); await page.keyboard.up('e'); await sleep(250);
  check(await world((w) => { const p = w.players[0]; return p.weapon.rarity === 4 && p.spares.length === 1 && w.pickups.some((k) => k.kind === 'gear' && !k.dead && k.gear.rarity === 3); }), 'Holding E should swap the find into your hand and leave the weapon you held on the ground');
  await shot('spare-swapped');
  // loot spreads out (owner, 2026-12-21): three weapons dropped on one spot slide apart, so each can be picked up by itself
  await page.evaluate(`(() => { const w = window.__dst.world(), p = w.players[0]; w.pickups = w.pickups.filter((k) => k.kind !== 'gear');
    for (const r of [2, 4, 5]) { const g = JSON.parse(JSON.stringify(p.weapon)); g.id = w.nextId++; g.rarity = r; for (const q of g.parts ?? []) q.rarity = r; w.pickups.push({ id: w.nextId++, kind: 'gear', x: p.x + 150, y: p.y + 60, vx: 0, vy: 0, value: 0, gear: g, age: 0, dead: false }); } })()`);
  await sleep(1200);
  check(await world((w) => { const k = w.pickups.filter((q) => q.kind === 'gear' && !q.dead); return k.length === 3 && k.every((a, i) => k.every((b, j) => i === j || Math.hypot(a.x - b.x, a.y - b.y) > 55)); }), 'Three weapons dropped on one spot should slide apart');
  await shot('loot-spread');
  // (as it was: later parts expect the weapon you started with)
  await page.evaluate(`(() => { const w = window.__dst.world(), p = w.players[0], b = window.__before; p.weapon = JSON.parse(b.weapon); p.offhand = JSON.parse(b.offhand); p.spares = []; p.holdE = null; w.pickups = w.pickups.filter((k) => k.kind !== 'gear'); window.__before = null; })()`);
  } // (end of part "machine")
  if (part('title')) { // ======================================== part "title", its end

  // ---------------------------------------------------------------- 2. saving: close the browser, come back, continue
  // ---------------------------------------------------------------- your house (D10): furniture, the bed, the mirror
  await goTo('home'); await sleep(200); await shot('house-outside'); await key('e', 1200);
  check(await world((w) => w.loc.kind === 'house'), 'The door of your house did not let you in');
  await shot('house-empty');
  await face(4, 3); await key('e'); await shot('furnish-menu'); await key('1');
  check(await world((w) => w.run.house.length === 1 && w.run.house[0].id === 'bed'), 'Putting a bed in your house did not work');
  let k = 2;
  for (const [tx, ty] of [[8, 3], [11, 4], [5, 6], [9, 6], [12, 7], [3, 7], [7, 4], [13, 3], [10, 8]]) { await face(tx, ty); await key('e', 150); await key(String(k % 10), 150); k++; }
  check(await world((w) => w.run.house.length === 10), 'Not every kind of furniture could be placed');
  await world((w) => { const p = w.players[0]; p.x = 8.5 * 48; p.y = 7.5 * 48; });
  await sleep(300); await shot('house-furnished');
  await world((w) => { w.players[0].hp = 20; });
  await face(4, 3); await key('e'); await shot('bed-menu'); await key('2');
  check(await world((w) => w.players[0].hp === w.players[0].maxHp), 'Sleeping in your bed did not heal you');
  await face(8, 3); await key('e'); await key('1');
  check(await world((w) => w.run.house.length === 9), 'Taking a piece of furniture away did not work');
  await goTo('mirror'); await sleep(200); await key('e'); await shot('mirror'); await key('1'); await key('3'); await key('3'); await sleep(200); await shot('mirror-changed');
  check(await world((w) => w.players[0].look.hair === 3 && w.players[0].look.band === 3), 'The mirror did not change your look');
  await key('e');
  await world((w) => { const q = H(w).props.find((x) => x.kind === 'door'); const p = w.players[0]; p.menu = null; p.x = q.x; p.y = q.y - 48; });
  await sleep(200); await key('e', 1200);
  check(await world((w) => w.loc.kind === 'overworld'), 'The door did not lead back outside');

  const before = await world((w) => JSON.stringify({ g: w.players[0].gems, s: w.run.storage.map((x) => x.id), w: w.players[0].weapon.rolls, d: w.run.difficulty, r: w.players[0].robe.id, h: w.run.house.length, l: w.players[0].look }));
  await reload();
  await shot('title-with-continue');
  await key('Enter', 1500);
  const after = await world((w) => JSON.stringify({ g: w.players[0].gems, s: w.run.storage.map((x) => x.id), w: w.players[0].weapon.rolls, d: w.run.difficulty, r: w.players[0].robe.id, h: w.run.house.length, l: w.players[0].look }));
  check(before === after, `Continue did not bring the journey back: ${before} vs ${after}`);
  await shot('continued');
  } // (end of part "title")

  if (part('overworld')) { // ==================================== part "overworld" (DST_ONLY=overworld): the world map and the World Sim Inspector
    check(await world((w) => w.loc.kind === 'overworld'), 'The world map part begins in the overworld');
    const spotsOf = (tag) => page.evaluate(`window.__dst.spots().filter((s) => s.what.startsWith('${tag}:'))`);
    const menuKind = () => world((w) => w.players[0].menu?.kind ?? null);
    const faultsNow = async (what) => { for (const f of await page.evaluate('[...window.__dst.textFaults(), ...(window.__dst.buttonFaults ? window.__dst.buttonFaults() : [])]')) faults.push(`${what}: ${f}`); };
    // M opens the map of the world: the places you know, and you
    await world((w) => { w.players[0].menu = null; });
    await key('m', 500); await shot('world-map');
    check((await menuKind()) === 'worldMap', 'M should open the world map');
    const known = await spotsOf('map');
    const facts = await world((w) => { const o = w.overworld; return { all: o.nodes.length, home: o.home, tower: o.nodes.findIndex((n) => n.mark && n.mark.kind === 'tower'), day: o.day }; });
    check(known.length >= 3 && known.length < facts.all / 2, `A new life should know a few places of the ${facts.all}, not ${known.length}`);
    check(known.some((s) => s.what === `map:${facts.home}`) && known.some((s) => s.what === `map:${facts.tower}`), 'The map should show your home and the Tower');
    check((await page.evaluate('window.__dst.worldMap().sel')) === facts.home, 'The map should open on the place you are in');
    await sleep(700);
    check(await world((w) => w.overworld.day) === facts.day, 'The clock should stand still while the map is open');
    // the seed, and the button that copies it (owner, archive N116 and N124)
    const seedNow = String(await world((w) => w.run.seed));
    await click(1184, 60); await sleep(200); await shot('world-map-seed-copied');
    check((await page.evaluate('window.__dst.worldMap().copied')) === seedNow, `COPY SEED on the world map should copy the world's seed (${seedNow})`);
    await faultsNow('world map, seed copied');
    // a click on a place tells of it: every place known, each read for words that cannot be read
    for (const s of known) { await click(s.x, s.y); check((await page.evaluate('window.__dst.worldMap().sel')) === Number(s.what.split(':')[1]), `A click on a place of the map should pick it (${s.what})`); await faultsNow(`world map, place ${s.what}`); }
    const tw = known.find((s) => s.what === `map:${facts.tower}`);
    await click(tw.x, tw.y); await shot('world-map-tower');
    // the live cues, by what you have heard (owner, 2026-12-23, archive N122): smoke over your home (struck today: known at once), a glint on
    // the place next door (it grew ten days ago: word has come), and nothing yet of a raid next door today (word is still on the road)
    const nextDoor = known.map((s) => Number(s.what.split(':')[1])).find((id) => id !== facts.home && id !== facts.tower);
    await world(`(w) => { const o = w.overworld; o.chronicle.push({ day: o.day, what: 'struck', who: null, whom: null, where: o.home, n: 1, test: true }, { day: o.day - 10, what: 'grew', who: null, whom: null, where: ${nextDoor}, n: 2, test: true }); }`);
    const hm = known.find((s) => s.what === `map:${facts.home}`);
    await click(hm.x, hm.y); await sleep(200); await shot('world-map-cues'); await faultsNow('world map, cues at home');
    const nd = known.find((s) => s.what === `map:${nextDoor}`);
    await click(nd.x, nd.y); await sleep(200); await shot('world-map-cues-next-door'); await faultsNow('world map, cues next door');
    await world((w) => { const o = w.overworld; o.chronicle = o.chronicle.filter((f) => !f.test); });
    await key('m', 300);
    check((await menuKind()) === null, 'M should close the world map again');
    await key('m', 300); await key('e', 300);
    check((await menuKind()) === null, 'E should close the world map');
    await key('m', 300); await key('Escape', 300);
    check((await menuKind()) === null && !(await page.evaluate('window.__dst.paused()')), 'Esc should close the world map, not pause');
    // the World Sim Inspector, from the pause screen's test switches
    await key('Tab'); await shot('pause-with-inspector');
    await click(128, 698); await sleep(300);
    check(await page.evaluate('window.__dst.inspect()'), 'WORLD INSPECTOR on the pause screen should open the inspector');
    await shot('inspector');
    const copies = await page.evaluate('window.__dst.worldMap().copies');
    await click(1184, 22); await sleep(200);
    check((await page.evaluate('window.__dst.worldMap().copies')) === copies + 1 && (await page.evaluate('window.__dst.worldMap().copied')) === seedNow, 'COPY SEED in the inspector should copy the world\'s seed');
    await faultsNow('inspector, seed copied');
    const every = await spotsOf('inspect');
    check(every.length === facts.all, `The inspector should show every place of the world (${every.length} of ${facts.all})`);
    check((await page.evaluate('window.__dst.inspector().ticker')) > 0, 'The inspector\'s ticker should tell the history of the world');
    // one click to any place: each has its card, read for words that cannot be read
    for (const s of every) { await click(s.x, s.y); check((await page.evaluate('window.__dst.inspector().sel')) === Number(s.what.split(':')[1]), `A click on a place in the inspector should pick it (${s.what})`); await faultsNow(`inspector, place ${s.what}`); }
    const capital = await world((w) => { const o = w.overworld; return o.settlements.find((s) => s.id === o.factions[0].capital).node; });
    const cs = every.find((s) => s.what === `inspect:${capital}`);
    await click(cs.x, cs.y); await shot('inspector-capital');
    // Phase 3, piece 1: STEP A DAY, and what is on the roads: a mark for each party where it is, a card at a click
    const dayNow = () => world((w) => w.overworld.day);
    const day0 = await dayNow();
    for (let i = 0; i < 3; i++) { await click(105, 609); await sleep(250); }
    check(Math.abs((await dayNow()) - day0 - 3) < 1e-6, `STEP A DAY, three times, should move the world on by three days (${(await dayNow()) - day0})`);
    const onRoads = await world((w) => (w.overworld.parties ?? []).length);
    check(onRoads > 10, `A world should have its season's parties (${onRoads})`);
    const marks = await spotsOf('inspect-party');
    check(marks.length > 3 && marks.length === (await page.evaluate('window.__dst.inspector().marks')), `The inspector's map should mark the parties that are on the roads today (${marks.length})`);
    await shot('inspector-roads');
    await faultsNow('inspector, the roads');
    let cards = 0;
    for (const s of marks.slice(0, 40)) {
      await click(s.x, s.y);
      const st = await page.evaluate('window.__dst.inspector()');
      // (a mark that lies under another, or on a place's disc, gives that one's card: counted, not failed)
      if (st.party === Number(s.what.split(':')[1])) { cards++; check(/^A /.test(st.head) && st.card > 3, `A party's card should say what it is (${st.head})`); }
      await faultsNow(`inspector, the card of ${s.what}`);
    }
    check(cards >= Math.min(3, marks.length), `A click on a mark should give the party's card (${cards} of ${marks.length})`);
    await shot('inspector-party');
    // the card of a caravan, which has the most to say
    const cart = await world((w) => { const p = (w.overworld.parties ?? []).find((x) => x.kind === 'caravan' && x.at > 0 && (x.cargo ?? []).some((n) => n > 0)); return p ? p.id : -1; });
    const cartSpot = (await spotsOf('inspect-party')).find((s) => s.what === `inspect-party:${cart}`);
    if (cartSpot) {
      await click(cartSpot.x, cartSpot.y);
      // (a mark another mark lies on gives that one's card: said, not failed; but never a place's card)
      const got = await page.evaluate('window.__dst.inspector().party');
      check(got >= 0, 'A click on a loaded caravan\'s mark should give a party\'s card, not a place\'s');
      if (got !== cart) console.log(`  (the loaded caravan's mark lies under another party's: the picture shows party ${got})`);
      await shot('inspector-caravan'); await faultsNow('inspector, a loaded caravan');
    }
    await click(cs.x, cs.y);
    check((await page.evaluate('window.__dst.inspector().party')) === -1, 'A click on a place should put the party\'s card away');
    // Phase 2, piece 1: the card tells what things cost there and why, and the map can show one good's price everywhere, with last season's trade in it
    check(await world((w) => { const o = w.overworld; return o.settlements.every((s) => Array.isArray(s.books) && s.books.length === 24) && Array.isArray(o.flows) && o.flows.length > 0; }), 'Every settlement should keep its books, and the world last season\'s trade');
    const priceViews = [['food', 651], ['ore', 747], ['wood', 843], ['lux', 939]];
    for (const [good, x] of priceViews) {
      await click(x, 667); await sleep(200);
      check((await page.evaluate('window.__dst.inspector().show')) === good, `THE MAP SHOWS should switch the inspector's map to the price of ${good}`);
      await shot(`inspector-price-${good}`);
      await faultsNow(`inspector, the map of the price of ${good}`);
    }
    check((await spotsOf('inspect')).length === facts.all, 'The map of a price should still show every place');
    const home = await world((w) => w.overworld.home);
    const hs = every.find((s) => s.what === `inspect:${home}`);
    await click(hs.x, hs.y); await shot('inspector-price-home');
    await click(562, 667); await sleep(200);
    check((await page.evaluate('window.__dst.inspector().show')) === null, 'REALMS should put the map of who holds what back');
    await click(cs.x, cs.y);
    // step a season, a year, ten years: the world moves on, and is saved
    const savedDay = () => page.evaluate('window.__dst.saveText().length');
    const dateNow = () => world((w) => { const d = w.overworld.day; return { day: d, year: 1 + Math.floor(d / 60) }; });
    const d0 = await dateNow(), size0 = await savedDay();
    // (a world at war may send a host to a gate in sight within these days: the clock stops there, as the rule is. The
    // check then has the siege settled by the world's own weights and the days stepped on: src/game/GameScene.ts)
    const onward = async (from, days) => { let b = await dateNow(); for (let n = 0; n < 12 && b.day - from.day < days - 1e-6; n++) { check(await page.evaluate('window.__dst.liftSieges(' + (from.day + days) + ')'), `A step of the world cut short (${b.day - from.day} of ${days} days) should have been stopped by a host at a gate`); await sleep(200); b = await dateNow(); } return b; };
    await click(261, 609); await sleep(300);
    const d1 = await onward(d0, 15);
    check(Math.abs(d1.day - d0.day - 15) < 1e-6, `STEP A SEASON should move the world on by a season (${d1.day - d0.day} days)`);
    await shot('inspector-a-season');
    await click(417, 609); await sleep(300);
    const d2 = await onward(d1, 60);
    check(Math.abs(d2.day - d1.day - 60) < 1e-6, `STEP A YEAR should move the world on by a year (${d2.day - d1.day} days; ${JSON.stringify(await world((w) => ({ battle: !!w.battle, menu: w.players[0].menu?.kind ?? null, hosts: (w.overworld.parties || []).filter((p) => p.kind === 'host').length, held: !!w.overworld.cast.held })))})`);
    await click(573, 609); await sleep(600);
    const d3 = await onward(d2, 600);
    check(d3.year === d2.year + 10, 'STEP 10 YEARS should move the world on by ten years');
    check((await page.evaluate('window.__dst.inspector().fresh')) > 0, 'Ten years should bring something for the ticker to tell');
    await shot('inspector-10-years');
    check((await savedDay()) !== size0 || await page.evaluate(`window.__dst.saveText().includes('"day":${d3.day}')`), 'The world should be saved after a step');
    check(await world((w) => w.overworld.settlements.some((s) => s.home)), 'Your home should still stand after eleven years');
    // the ticker with everything in it, and the world as a whole
    await click(755, 609); await sleep(200);
    check(!(await page.evaluate('window.__dst.inspector().big')), 'TICKER should switch between the big things and everything');
    await click(884, 609); await sleep(200);
    check((await page.evaluate('window.__dst.inspector().sel')) === -1, 'THE WORLD TODAY should put the world\'s own card back');
    await shot('inspector-everything');
    // THE LAND (the continuous world, piece 1): the whole continent as it lies, and back to the map of places
    await click(1021, 609); await sleep(900);
    { const li = await page.evaluate('window.__dst.inspector()'); check(li.land === true && li.landDots > 100000, `THE LAND should show the whole continent, sampled (${JSON.stringify(li)})`); }
    await shot('inspector-the-land'); await faultsNow('the inspector, THE LAND');
    await click(1021, 609); await sleep(300);
    check((await page.evaluate('window.__dst.inspector().land')) === false, 'THE MAP should lead back from THE LAND to the map of places');
    // every card again, in the world as it stands eleven years on
    for (const s of await spotsOf('inspect')) { await click(s.x, s.y); await faultsNow(`inspector after the steps, place ${s.what}`); }
    // the switch that shows the player's own map whole
    await click(360, 667); await sleep(200);
    check(await world((w) => w.cheats.map === true), 'YOUR OWN MAP should switch the whole map on');
    await shot('inspector-switches');
    await click(1152, 609); await sleep(200);
    check(!(await page.evaluate('window.__dst.inspect()')) && await page.evaluate('window.__dst.paused()'), 'BACK should lead from the inspector to the pause screen');
    await key('Tab', 400);
    await key('m', 500); await shot('world-map-whole');
    const whole = await spotsOf('map');
    check(whole.length === facts.all, 'With the switch on, the world map should show every place');
    for (const s of whole) { await click(s.x, s.y); await faultsNow(`whole world map, place ${s.what}`); }
    await shot('world-map-whole-picked');
    await key('m', 300);
    await world((w) => { w.cheats.map = false; });
    await key('m', 400);
    check((await spotsOf('map')).length < facts.all / 2, 'With the switch off again, the map should show only what you know');
    await key('m', 300);
    check((await menuKind()) === null, 'The world map should be closed at the end of its part');
    // ---------------------------------------------- the roads (Phase 1, piece 4, step 3): a gate for each road, a signpost, the walk
    {
      const from = await world((w) => ({ node: w.loc.nodeId, day: w.overworld.day, home: w.overworld.home }));
      check(from.node === from.home, 'The roads are walked from home');
      const gates = await world((w) => H(w).props.filter((q) => q.kind === 'roadGate').map((g) => ({ to: g.to, days: g.days })));
      const roads = await world((w) => w.overworld.edges.filter((e) => e.a === w.loc.nodeId || e.b === w.loc.nodeId).length);
      check(gates.length === roads && roads > 0, `Your home should have a gate for each of its ${roads} roads, not ${gates.length}`);
      // stand inside the edge at a gate: the prompt names where the road leads and how long it is
      const stand = (to) => page.evaluate(`(() => { const w = window.__dst.world(), f = H(w), T = 48, X = f.ox * T, Y = f.oy * T, g = f.props.find((q) => q.kind === 'roadGate' && q.to === ${to}), p = w.players[0]; p.menu = null; p.x = Math.max(X + T * 1.5, Math.min(X + (f.w - 1.5) * T, g.x)); p.y = Math.max(Y + T * 1.5, Math.min(Y + (f.h - 1.5) * T, g.y)); })()`);
      for (const g of gates) { await stand(g.to); await sleep(500); await shot(`road-gate-${gates.indexOf(g) + 1}`); await faultsNow(`the gate of the road to place ${g.to}`); }
      const g = gates[0];
      // THE LAND IS ONE (the continuous world, piece 2): a gate is a way and not a menu, the signpost beside it is where
      // the road is read, and the road is walked on your own feet
      await stand(g.to); await sleep(300); await key('e', 400);
      check((await menuKind()) === null, 'E at a gate should open nothing: a gate is a way, not a menu');
      await page.evaluate(`(() => { const w = window.__dst.world(), q = H(w).props.find((x) => x.kind === 'signpost' && x.to === ${g.to}), p = w.players[0]; p.menu = null; p.x = q.x; p.y = q.y + 30; })()`);
      await sleep(500); await shot('road-signpost'); await faultsNow('before a signpost');
      await key('e', 400); await shot('road-menu'); await faultsNow('the signpost\'s screen');
      check((await menuKind()) === 'road', 'E at a road\'s signpost should open its screen');
      await key('e', 300);
      check((await menuKind()) === null, 'E should close the signpost\'s screen');
      const dayAtMenu = await world((w) => w.overworld.day);
      await page.evaluate(`(() => { const d = window.__dst, w = d.world(), q = H(w).props.find((x) => x.kind === 'roadGate' && x.to === ${g.to}), p = w.players[0]; p.x = q.x; p.y = q.y; d.walk(d.roadLine(${from.home}, ${g.to})); })()`);
      await sleep(2500); await shot('road-walking-out'); await faultsNow('walking out of the gate');
      for (let i = 0; i < 240 && (await page.evaluate('window.__dst.walking()')) > 0; i++) { await sleep(500); if (i === 16) { await shot('road-walking'); await faultsNow('walking the road'); } }
      check((await page.evaluate('window.__dst.walking()')) === 0, 'The walk along the road should come to its far end');
      check((await page.evaluate(`window.__dst.walkIn(${g.to}, ${from.home})`)) === 2, 'The place at the end of the road should be on the map under your feet, with a gate that leads back');
      for (let i = 0; i < 40 && (await page.evaluate('window.__dst.walking()')) > 0; i++) await sleep(250);
      await sleep(600); await shot('road-arrived');
      const there = await world((w) => ({ kind: w.loc.kind, node: w.loc.nodeId, day: w.overworld.day, seen: w.run.seen ?? [], back: H(w).props.some((q) => q.kind === 'roadGate' && q.to === w.overworld.home) }));
      check(there.kind === 'overworld' && there.node === g.to, `Walking in through the gate should be arriving in place ${g.to} (now ${there.kind} ${there.node})`);
      check(there.day - dayAtMenu > 0 && there.day - dayAtMenu < g.days, `A road of ${g.days} cart's days should take your own feet a part of that, not ${(there.day - dayAtMenu).toFixed(2)}`);
      check(there.seen.includes(g.to) && there.back, 'The place you walked to should be on your map, with a gate that leads back');
      await sleep(2800); await shot('road-place'); await faultsNow('the place at the end of the road');
      // every gate of this place, for the pictures and the words
      const gates2 = await world((w) => H(w).props.filter((q) => q.kind === 'roadGate').map((q) => q.to));
      for (const to of gates2) { await stand(to); await sleep(500); await shot(`road-place-gate-${gates2.indexOf(to) + 1}`); await faultsNow(`a gate of place ${g.to}, to ${to}`); }
      // and back by the world map: pick your home, [1] walks there
      await key('m', 500);
      const hm = (await spotsOf('map')).find((s) => s.what === `map:${from.home}`);
      check(hm, 'The map should still show your home');
      await click(hm.x, hm.y); await sleep(200); await shot('world-map-walk'); await faultsNow('world map, a place to walk to');
      await key('1', 1800);
      check(await world((w) => w.loc.nodeId === w.overworld.home && !w.players[0].menu), '[1] on the world map should walk to the place picked, and close the map');
      await shot('home-by-road');
      // home again, by the gate of the road you came by
      check(await world(`(w) => { const p = w.players[0], q = H(w).props.find((x) => x.kind === 'roadGate' && x.to === ${g.to}); return Math.hypot(p.x - q.x, p.y - q.y) < 48 * 1.7; }`), 'You should arrive by the gate of the road you walked');
      await page.evaluate('(() => { const w = window.__dst.world(), p = w.players[0]; p.x = H(w).spawn.x; p.y = H(w).spawn.y; })()');
    }
    // ---------------------------------------------- other places (Phase 1, piece 4, step 4): a town's shop, blacksmith and inn; the wilds
    {
      const places = await world((w) => { const o = w.overworld, at = (id) => o.settlements.find((s) => s.node === id); return {
        home: o.home,
        town: (o.settlements.find((s) => !s.home && s.tier === 3) ?? o.settlements.find((s) => !s.home && s.tier >= 3)).node,
        city: (o.settlements.find((s) => !s.home && s.tier === 4) ?? { node: -1 }).node,
        village: (o.settlements.find((s) => !s.home && s.tier < 3) ?? { node: -1 }).node,
        camp: (o.nodes.find((n) => n.camp && !at(n.id)) ?? { id: -1 }).id,
        mark: (o.nodes.find((n) => n.mark && n.mark.kind !== 'tower' && !at(n.id)) ?? { id: -1 }).id,
        ruin: (o.nodes.find((n) => n.ruins.some((r) => r.why === 'abandoned') && !at(n.id)) ?? { id: -1 }).id,
      }; });
      const go = async (id, name) => { await page.evaluate(`window.__dst.enterPlace(${id})`); await sleep(3200); await shot(name); await faultsNow(name); };
      const near = async (kind, name) => { await goTo(kind); await sleep(500); await shot(name); await faultsNow(name); };
      // a town: everything it holds, walked up to
      await go(places.town, 'town');
      // the headline (owner, archive N127: "A"): the town's one line of news stands under its name as you walk in
      {
        const hl = await page.evaluate(`(() => ({ news: window.__dst.banner().news ?? null, t: window.__dst.banner().t, want: window.__dst.headline(${places.town}) }))()`);
        check(hl.news === hl.want && hl.t > 0, `Walking into a town should show its headline under its name (shown ${JSON.stringify(hl.news)}, the world says ${JSON.stringify(hl.want)})`);
        // the fullest banner there can be: a long name, words under it that take two lines, and the longest line of news
        await page.evaluate(`(() => { const b = window.__dst.banner(); b.text = 'Yellow Reed Landing of the Nine Bends'; b.sub = 'your home, a settlement of the Vermilion Kingdom that answers to nobody at all'; b.news = 'Saved last summer from the army of Yellow Reed Landing by soldiers of Nine Bends Bridge.'; b.t = 5; })()`);
        await sleep(300); await shot('banner-fullest'); await faultsNow('the fullest banner with a headline');
        await page.evaluate('window.__dst.banner().t = 0');
      }
      check(await world((w) => ['shop', 'smith', 'inn'].every((k) => H(w).props.some((q) => q.kind === k)) && !H(w).props.some((q) => q.kind === 'healer' || q.kind === 'waystone')), 'A town should have a shop, a blacksmith and an inn, and no healer or waystone');
      await near('shop', 'town-shop-prompt'); await key('e', 400); await shot('town-shop'); await faultsNow('a town\'s shop');
      check((await menuKind()) === 'shop' && await world((w) => (w.run.stock?.[w.loc.nodeId]?.items.length ?? 0) >= 3), 'A town\'s shop should have shelves of its own');
      await key('e', 300);
      await near('smith', 'town-smith-prompt');
      await near('inn', 'town-inn-prompt');
      await world((w) => { w.players[0].hp = 9; });
      const before = await world((w) => { w.players[0].gems += 60; return w.overworld.day; }); // (a bed costs a few gems since Phase 2)
      await key('e', 400); await shot('town-inn'); await faultsNow('the inn');
      check((await menuKind()) === 'inn', 'E at the inn should open it');
      await key('1', 1200); await shot('town-inn-slept');
      const slept = await world((w) => ({ day: w.overworld.day, hp: w.players[0].hp, max: w.players[0].maxHp, bed: w.run.bed, at: w.loc.nodeId, menu: w.players[0].menu }));
      check(slept.hp === slept.max && !slept.menu && slept.bed === slept.at, 'Sleeping at the inn should mend you and make its bed the one you wake in');
      check(slept.day > before + 0.2 && slept.day - Math.floor(slept.day) < 0.05, `You should wake in the morning (day ${before.toFixed(2)} to ${slept.day.toFixed(2)})`);
      // the carriage post (Phase 1, piece 4, step 7): its list with too few gems, then a ride
      check(await world((w) => H(w).props.filter((q) => q.kind === 'carriage').length === 1), 'A town should have a carriage post');
      await near('carriage', 'town-carriage-prompt');
      const gemsWas = await world((w) => { const g = w.players[0].gems; w.players[0].gems = 3; return g; });
      await key('e', 400); await shot('town-carriage-poor'); await faultsNow('the carriage post, too poor to ride');
      check((await menuKind()) === 'carriage', 'E at the carriage post should open it');
      await key('1', 500);
      check((await menuKind()) === 'carriage' && await world(`(w) => w.loc.nodeId === ${places.town}`), 'With too few gems the carriage should not leave');
      await world((w) => { w.players[0].gems = 5000; }); await sleep(200);
      const offer = await page.evaluate(`(() => { const w = window.__dst.world(); return { rides: window.__dst.rides(), day: w.overworld.day }; })()`);
      await shot('town-carriage'); await faultsNow('the carriage post');
      if (offer.rides.length) {
        await key('1', 3200); await shot('town-carriage-arrived'); await faultsNow('stepping down from the carriage');
        const rode = await world((w) => ({ at: w.loc.nodeId, day: w.overworld.day, gems: w.players[0].gems, menu: w.players[0].menu, post: H(w).props.some((q) => q.kind === 'carriage') }));
        const r = offer.rides[0];
        check(rode.at === r.to && !rode.menu && rode.gems === 5000 - r.price, `The carriage should take you to the first place on its list for its price (${JSON.stringify(r)}, ${JSON.stringify(rode)})`);
        check(Math.abs(rode.day - offer.day - r.days) < 0.2 && r.days < r.foot, `A carriage should take a third of the days on foot (${r.days} of ${r.foot}; ${(rode.day - offer.day).toFixed(2)} passed)`);
        check(rode.post, 'You should step down in a place with a carriage post');
      } else console.log('(this world\'s first town has no carriage ride to offer: the ride is not played)');
      if ((await menuKind()) !== null) await key('e', 300);
      await world(`(w) => { w.players[0].gems = ${gemsWas}; }`);
      await go(places.town, 'town-again');
      // every gate of the town, the town hall, and the other kinds of place: for the pictures and the words
      await near('building', 'town-hall');
      if (places.city >= 0) { await go(places.city, 'city'); await near('inn', 'city-inn'); await near('shop', 'city-shop'); }
      if (places.village >= 0) await go(places.village, 'village');
      for (const [what, id] of [['camp', places.camp], ['landmark', places.mark], ['ruins', places.ruin]]) {
        if (id < 0) continue;
        await go(id, `wild-${what}`);
        check(await world((w) => H(w).props.some((q) => q.kind === 'building' && q.name) && w.enemies.length > 0), `A wild place should show its ${what}, and its beasts should roam it`);
        await god(); // (the pictures are taken among what lives there)
        await near('building', `wild-${what}-near`);
        if (what === 'camp') {
          // THE WILDS (Phase 1, piece 5; owner, archive N128): the camp's band stands round it; the last one beaten, the camp is gone from the world
          const band = await world((w) => ({ n: w.enemies.filter((e) => e.slot >= 1000).length, camp: !!w.overworld.nodes[w.loc.nodeId].camp, facts: w.overworld.chronicle.length }));
          check(band.n >= 4 && band.camp, `A bandit camp should have its band standing round it (${band.n})`);
          await sleep(1500); await shot('wild-camp-fight');
          await world((w) => { for (const e of w.enemies) if (e.slot >= 1000) e.dead = true; });
          // (Phase 3, piece 5: a beaten camp waits for its answer at its fire. Here it is broken, as it always was)
          await sleep(900);
          check(await world((w) => !!w.overworld.nodes[w.loc.nodeId].camp), 'A beaten camp should stand until its fire is answered');
          // (to the camp's own fire: a camp's ground may hold a landmark too, and that is a building as well)
          await world((w) => { const q = H(w).props.find((x) => x.kind === 'building' && (x.look === 'camp' || x.look === 'ruin')) ?? H(w).props.find((x) => x.kind === 'building'); const p = w.players[0]; p.menu = null; p.x = q.x; p.y = q.y + 48; });
          await sleep(500); await shot('wild-camp-beaten'); await faultsNow('wild-camp-beaten'); await faultsNow('a camp beaten');
          await key('e', 500);
          check(await world((w) => w.players[0].menu && w.players[0].menu.kind === 'camp'), 'E at a beaten camp\'s fire should open its choice: ' + JSON.stringify(await world((w) => { const p = w.players[0]; return { menu: p.menu?.kind ?? null, me: [Math.round(p.x), Math.round(p.y)], dead: p.dead, hp: Math.round(p.hp), foes: w.enemies.filter((e) => !e.dead && !e.peace).length, kinds: w.enemies.filter((e) => !e.dead).slice(0, 6).map((e) => e.kind + ':' + (e.slot ?? '') + ':' + (e.who ?? '') + ':' + (e.party ?? '')), props: w.floor.props.filter((q) => Math.hypot(q.x - p.x, q.y - p.y) < 160).map((q) => q.kind + ':' + (q.look ?? '') + ':' + Math.round(Math.hypot(q.x - p.x, q.y - p.y))), battle: !!w.battle, parley: !!w.parley, loc: w.loc }; })));
          await key('1', 900); await shot('wild-camp-broken'); await faultsNow('a camp broken');
          const after = await world((w) => { const o = w.overworld, f = o.chronicle[o.chronicle.length - 1]; return { camp: !!o.nodes[w.loc.nodeId].camp, what: f.what, who: f.who && f.who.kind, ruin: H(w).props.some((q) => q.look === 'ruin' && /broken/i.test(q.name || '')), loot: w.pickups.length }; });
          check(!after.camp && after.what === 'cleared' && after.who === 'party' && after.ruin && after.loot > 0, `Beating the last bandit should break the camp in the world, write it in the chronicle and leave its loot (${JSON.stringify(after)})`);
          const banner = await page.evaluate('window.__dst.banner().text');
          check(/BROKEN|FALLEN/.test(banner), `The screen should say the camp is broken (it says "${banner}")`);
        } else {
          // a pack of the place's beasts, close up (they notice you)
          await world((w) => { const e = w.enemies[0], p = w.players[0]; p.x = e.x + 150; p.y = e.y; });
          await sleep(1400); await shot(`wild-${what}-beasts`); await faultsNow(`beasts at a ${what}`);
          // a thing to gather: E at a spot puts it in your pack, and the spot is bare
          const had = await world((w) => Object.values(w.players[0].pack).reduce((a, b) => a + b, 0));
          await goTo('node'); await sleep(400); await shot(`wild-${what}-gather`); await faultsNow('a gathering spot');
          await key('e', 400);
          const got = await world((w) => ({ pack: Object.values(w.players[0].pack).reduce((a, b) => a + b, 0), bare: H(w).props.filter((q) => q.kind === 'node' && q.open).length, all: H(w).props.filter((q) => q.kind === 'node').length }));
          check(got.pack > had && got.bare === 1 && got.all >= 4, `E at a gathering spot in the wilds should put what grows there in your pack (${JSON.stringify(got)}, ${had} before)`);
        }
        await mortal();
        await world((w) => { const p = w.players[0]; p.maxHp = 100; p.hp = 100; });
      }
      // THE LOOK OF A PLACE (owner, archive N128): each ground, wild and settled, as you walk in and as a whole map
      // (scripts/shots/NN-ground-*-map.png is the ground painted under the place, a tile to 16 pixels: look at them)
      {
        const whole = async (name) => {
          const url = await page.evaluate('window.__dst.ground()');
          writeFileSync(`scripts/shots/${String(++n).padStart(2, '0')}-${name}-map.png`, Buffer.from(url.split(',')[1], 'base64'));
        };
        const looks = await world((w) => { const o = w.overworld, out = {}; for (const n of o.nodes) { if (n.mark && n.mark.kind === 'tower') continue; const k = (o.settlements.some((s) => s.node === n.id) ? 'settled-' : 'wild-') + n.ground; if (!(k in out)) out[k] = n.id; } return out; });
        for (const [k, id] of Object.entries(looks)) {
          await go(id, `ground-${k}`); await whole(`ground-${k}`);
          const seen = await world((w) => ({ set: H(w).def.tileset, want: 'ground_' + w.overworld.nodes[w.loc.nodeId].ground, folk: H(w).props.filter((q) => q.kind === 'folk').length, settled: w.overworld.settlements.some((s) => s.node === w.loc.nodeId) }));
          check(seen.set === seen.want, `A place should be painted with its own ground (${k}: ${seen.set})`);
          check(seen.settled ? seen.folk > 0 : seen.folk === 0, `People should walk a settlement's streets, and nobody a wild place (${k}: ${seen.folk})`);
        }
        // walls: none in a lot; one wall is a stone wall with gatehouses and a guard at each, two a heavy one with corner towers
        const was = await world(`(w) => { const s = w.overworld.settlements.find((x) => x.node === ${places.town}); const b = [...s.buildings]; s.buildings = [...b.filter((x) => x !== 'wall' && x !== 'barracks').slice(0, 6), 'wall', 'barracks']; return b; }`);
        for (const level of [1, 2]) {
          if (level === 2) await world(`(w) => { w.overworld.settlements.find((x) => x.node === ${places.town}).buildings.push('wall'); }`);
          await go(places.town, `walls-${level}`); await whole(`walls-${level}`);
          const got = await world((w) => ({ walls: H(w).def.walls, lot: H(w).props.some((q) => q.kind === 'building' && q.look === 'wall'), gates: H(w).props.filter((q) => q.kind === 'roadGate').length, guards: H(w).props.filter((q) => q.kind === 'folk' && q.look === 'guard').length, towers: H(w).props.filter((q) => q.kind === 'rampart').length }));
          check(got.walls === level && !got.lot, `A wall should stand round the place and never in a lot (level ${got.walls}, in a lot: ${got.lot})`);
          check(got.guards === level * got.gates + 2 && got.towers === (level === 2 ? 4 : 0), `A walled place should have guards at its gates and by its barracks, and corner towers on a heavy wall (${JSON.stringify(got)})`);
          await near('roadGate', `walls-${level}-gate`);
          await world((w) => { const p = w.players[0], f = H(w); p.x = (f.ox + 4) * 48; p.y = (f.oy + f.h - 4) * 48; }); await sleep(900); await shot(`walls-${level}-corner`);
        }
        await world(`(w) => { w.overworld.settlements.find((x) => x.node === ${places.town}).buildings = ${JSON.stringify(was)}; }`);
      }
      // home again, and its bed is the one to wake in (the rest of the check begins at home)
      await page.evaluate(`window.__dst.enterPlace(${places.home})`); await sleep(1500);
      await world((w) => { delete w.run.bed; });
      check(await world((w) => w.loc.nodeId === w.overworld.home), 'The part should end at home');
    }
  } // (end of part "overworld")

  if (part('walk')) { // ========================================= part "walk" (DST_ONLY=walk): the continuous world, piece 2: the land walked, and what it costs
    // THE NUMBERS OF THE PLAN'S SECTION 7 (docs/OVERWORLD_CONTINUOUS.md), measured on a real walk by the keys: from home
    // along a road to the next place, and on along another, and back. What a frame of the game's own work cost; that no
    // frame painted more than one picture of the land; how many pictures, chunks and bodies were ever alive; and that
    // what the game holds in memory has not grown. (DST_WALK_LEGS=<n> walks more roads: the phase's end walks for ten minutes.)
    const faultsNow = async (what) => { for (const x of await page.evaluate('[...window.__dst.textFaults(), ...(window.__dst.buttonFaults ? window.__dst.buttonFaults() : [])]')) faults.push(what + ': ' + x); };
    const LEGS = Math.max(2, Number(process.env.DST_WALK_LEGS ?? 4));
    // (THE WILDS ARE AS THEY ARE for this walk: the test switch `roads`, which also keeps the packs of the land in their
    // woods, is off, so what is measured is the land with its beasts on it. The walker cannot die.)
    await page.evaluate('window.__roadsOn = true');
    const home = await world((w) => { for (const q of w.players) q.menu = null; w.cheats.roads = false; return w.overworld.home; });
    await page.evaluate('window.__dst.enterPlace(' + home + ')'); await sleep(1500);
    await god();
    const heap = () => page.evaluate('(() => { if (window.gc) window.gc(); return performance.memory ? performance.memory.usedJSHeapSize / 1e6 : 0; })()');
    // (THE ROADS' PEOPLE ARE ON THEM, piece 3: whoever the world has on these roads, and on each counted road six
    // parties more, sent to meet the walker. A band that bars the road is paid, so the walk goes on: the walker
    // carries the gems for it, and has its own back at the end.)
    const gems0 = await world((w) => { const g = w.players[0].gems; w.players[0].gems = 100000; return g; });
    const met = { parties: 0, sent: [], seen: new Set(), tolls: 0 };
    const walked = async (limit) => {
      for (let i = 0; i < limit * 4 && (await page.evaluate('window.__dst.walking()')) > 0; i++) {
        await sleep(250);
        const ms = await page.evaluate('window.__dst.musters().map((m) => m.party)');
        met.parties = Math.max(met.parties, ms.length); for (const id of ms) met.seen.add(id);
        if (await world((w) => w.players[0].menu?.kind === 'meet')) { await key('1', 150); met.tolls++; if (await world((w) => !!w.players[0].menu)) await key('e', 150); }
      }
      return (await page.evaluate('window.__dst.walking()')) === 0;
    };
    const send = async (from, to) => {
      const kinds = ['caravan', 'patrol', 'carriage', 'caravan', 'patrol', 'caravan'];
      for (let k = 0; k < kinds.length; k++) { const id = await page.evaluate('window.__dst.coming("' + kinds[k] + '", ' + to + ', ' + from + ', ' + (4 + k * 9) + ', 6' + (kinds[k] === 'patrol' ? '' : ', [5, 5, 5, 2]') + ')'); if (id > 0) met.sent.push(id); }
    };
    const leg = async (from, to, name) => {
      await page.evaluate('(() => { const d = window.__dst, w = d.world(), q = H(w).props.find((x) => x.kind === "roadGate" && x.to === ' + to + '), p = w.players[0]; p.menu = null; p.x = q.x; p.y = q.y; d.walk(d.roadLine(' + from + ', ' + to + ')); })()');
      if (name) { await sleep(5000); await shot(name + '-1'); await faultsNow('the land walked: ' + name); await sleep(7000); await shot(name + '-2'); await faultsNow('the land walked, further on: ' + name); }
      check(await walked(240), 'The walk from place ' + from + ' to place ' + to + ' should come to the end of its road');
      check((await page.evaluate('window.__dst.walkIn(' + to + ', ' + from + ')')) === 2, 'Place ' + to + ' should be on the map under your feet at the end of its road, with a gate that leads back');
      check(await walked(30), 'The party should walk in through the gate of place ' + to);
      await sleep(300);
      check(await world('(w) => w.loc.kind === "overworld" && w.loc.nodeId === ' + to), 'Walking in through its gate should be arriving in place ' + to);
    };
    // the first walk warms everything a first walk makes once (a ground's pictures, a town's); then the count begins
    const way = await world((w) => { const o = w.overworld, next = (a, not) => { const r = o.edges.filter((e) => e.a === a || e.b === a).map((e) => (e.a === a ? e.b : e.a)); return r.find((x) => !not.includes(x)) ?? r[0]; }; const a = next(o.home, []), b = next(a, [o.home]); return { a, b }; });
    await shot('walk-home'); await faultsNow('at home on the land, the small map in the corner');
    await leg(home, way.a, 'walk-road');
    await sleep(2500); await shot('walk-arrived'); await faultsNow('arrived on foot');
    // the map of the world from the open land: its mark is where you truly stand, between two places
    await leg(way.a, home, '');
    await page.evaluate('(() => { const d = window.__dst, l = d.roadLine(' + home + ', ' + way.a + '); d.walk(l.slice(0, Math.floor(l.length / 2))); })()');
    check(await walked(120), 'The walk to the middle of the road should end');
    check(await world((w) => w.loc.kind === 'land'), 'The middle of a road should be the open land');
    await key('m', 500); await shot('walk-world-map'); await faultsNow('the map of the world, opened on the open land');
    check(await world((w) => w.players[0].menu?.kind === 'worldMap'), 'M should open the map of the world on the open land');
    await key('m', 300);
    await page.evaluate('(() => { const d = window.__dst, l = d.roadLine(' + home + ', ' + way.a + '); d.walk(l.slice(Math.floor(l.length / 2))); })()');
    check(await walked(120), 'The walk on from the middle of the road should end');
    check((await page.evaluate('window.__dst.walkIn(' + way.a + ', ' + home + ')')) === 2 && await walked(30), 'The party should walk in through the gate at the road\'s end');
    await sleep(300);
    const heap0 = await heap();
    await page.evaluate('window.__dst.frames(true)');
    const made0 = (await page.evaluate('window.__dst.land()')).made;
    const t0 = Date.now();
    let at = way.a, back = home, peak = { pictures: 0, chunks: 0, bodies: 0, onMap: 0 };
    for (let i = 0; i < LEGS; i++) {
      // (to and fro over two roads: home, the next place, the one beyond it)
      const to = i % 4 === 0 ? way.b : i % 4 === 1 ? way.a : i % 4 === 2 ? home : way.a;
      await send(at, to);
      await leg(at, to, i === 0 ? 'walk-road-on' : '');
      back = at; at = to;
      const l = await page.evaluate('window.__dst.land()');
      peak = { pictures: Math.max(peak.pictures, l.most), chunks: Math.max(peak.chunks, l.chunks), bodies: Math.max(peak.bodies, l.bodies), onMap: Math.max(peak.onMap, l.onMap) };
    }
    peak.bodies = Math.max(peak.bodies, await page.evaluate('window.__dst.bodiesMost()'));
    void back;
    const secs = (Date.now() - t0) / 1000;
    const fr = await page.evaluate('window.__dst.frames()'), land = await page.evaluate('window.__dst.land()');
    const heap1 = await heap();
    const q = (a, f) => (a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * f))] : 0);
    const work = { half: q(fr.work, 0.5), most: q(fr.work, 0.99), worst: q(fr.work, 1) }, gap = { half: q(fr.gap, 0.5), most: q(fr.gap, 0.99), worst: q(fr.gap, 1) };
    console.log('THE LAND WALKED: ' + LEGS + ' roads in ' + secs.toFixed(0) + ' s, ' + fr.work.length + ' frames. The game\'s own work in a frame: half under ' + work.half.toFixed(2) + ' ms, 99 in 100 under ' + work.most.toFixed(2) + ' ms, the worst ' + work.worst.toFixed(2) + ' ms. From one frame to the next: half ' + gap.half.toFixed(1) + ' ms, 99 in 100 under ' + gap.most.toFixed(1) + ' ms, the worst ' + gap.worst.toFixed(1) + ' ms.');
    console.log('   pictures of the land alive at most: ' + peak.pictures + ' (line: 16); painted in one frame at most: ' + land.mostInFrame + ' (line: 1); a picture took ' + q(land.paintMs, 0.5).toFixed(1) + ' ms (half), ' + q(land.paintMs, 1).toFixed(1) + ' ms (worst). Chunks kept at most: ' + peak.chunks + ' (line: 64), on the map: ' + peak.onMap + ' (25), made on the way: ' + (land.made - made0) + '. Bodies at most: ' + peak.bodies + '. Memory: ' + heap0.toFixed(1) + ' MB before, ' + heap1.toFixed(1) + ' MB after.');
    console.log('   the roads\' people: ' + met.sent.length + ' parties sent to meet the walker, ' + met.seen.size + ' were bodies on the way, ' + met.parties + ' at once at most (line: 6); tolls paid: ' + met.tolls + '.');
    check(met.parties <= 6, 'More than six parties of the roads were bodies at once: ' + met.parties);
    check(!met.sent.length || met.seen.size > 0, 'Parties were sent to meet the walker, and none was ever a body on the road');
    check(work.half < 8 && work.most < 16 && work.worst < 33, 'A frame\'s work on the land is over its line (half under 8 ms, 99 in 100 under 16, none over 33): ' + JSON.stringify(work));
    check(peak.pictures <= 16 && land.mostInFrame <= 1, 'The land\'s pictures are over their line (16 alive, one painted in a frame): ' + peak.pictures + ' alive, ' + land.mostInFrame + ' in a frame');
    check(peak.chunks <= 64 && peak.onMap === 25, 'The chunks kept are over their line (64 kept, 25 on the map): ' + JSON.stringify(peak));
    check(!heap0 || heap1 - heap0 <= 15, 'What the game holds in memory grew by more than 15 MB over the walk: ' + heap0.toFixed(1) + ' to ' + heap1.toFixed(1) + ' MB');
    // home again, by the waystone's way (as any part ends), and the roads clear again for the parts that follow
    await mortal();
    await page.evaluate('window.__roadsOn = false');
    await world('(w) => { w.cheats.roads = true; const o = w.overworld, sent = ' + JSON.stringify(met.sent) + '; o.parties = (o.parties ?? []).filter((p) => !sent.includes(p.id)); w.players[0].gems = ' + gems0 + '; }');
    await page.evaluate('window.__dst.enterPlace(' + home + ')'); await sleep(1500);
    check(await world((w) => w.loc.kind === 'overworld' && w.loc.nodeId === w.overworld.home), 'The part should end at home');
  } // (end of part "walk")

  if (part('rest')) { // ========================================= part "rest" (DST_ONLY=rest): Phase 1, piece 4, steps 5 and 6
    // (it leaves the journey as it found it: at home, no death counted, gear whole, the climb forgotten, the home bed)
    const was = await world((w) => { const p = w.players[0]; const s = { god: w.cheats.god, deaths: w.run.deaths, gems: p.gems, dur: [p.weapon, p.offhand, p.robe, p.boots].map((g) => (g ? g.durability : null)) }; w.cheats.god = false; return s; });
    const faultsNow = async (what) => { for (const x of await page.evaluate('[...window.__dst.textFaults(), ...(window.__dst.buttonFaults ? window.__dst.buttonFaults() : [])]')) faults.push(`${what}: ${x}`); };
    const at = () => world((w) => ({ kind: w.loc.kind, node: w.loc.nodeId, home: w.overworld.home, day: w.overworld.day, dead: w.players[0].dead, hp: w.players[0].hp, max: w.players[0].maxHp }));
    const nearProp = (kind) => world(`(w) => { const p = w.players[0], q = H(w).props.find((x) => x.kind === '${kind}'); return !!q && Math.hypot(p.x - q.x, p.y - q.y) < 48 * 1.6; }`);
    // a floor of the tower: six of its wanderers are beaten, then you fall
    await page.evaluate('window.__dst.enterTower(0, 0)'); await sleep(900);
    const full = await world((w) => w.enemies.length);
    await world((w) => { w.players[0].invuln = 5; for (const e of w.enemies.filter((q) => !q.bossRoom).slice(0, 6)) e.dead = true; });
    await sleep(300);
    const d0 = (await at()).day;
    await page.evaluate('window.__dst.killMe()'); await sleep(700); await shot('rest-death'); await sleep(2300);
    const woke = await at();
    await shot('rest-wake-home'); await faultsNow('waking at home');
    check(woke.kind === 'overworld' && woke.node === woke.home && !woke.dead && woke.hp === woke.max, 'A death in the tower should wake you at home, mended');
    check(await nearProp('home'), 'You should wake before your house');
    check(woke.day - d0 >= 1 && woke.day - d0 < 1.3, `A death should cost a day (it took ${(woke.day - d0).toFixed(2)})`);
    // back on the floor at once: the six are still gone (they come back over 30 days)
    await sleep(3500);
    await page.evaluate('window.__dst.enterTower(0, 0)'); await sleep(900);
    check((await world((w) => w.enemies.length)) === full - 6, `A floor should remember who was beaten on it (${full} at first, six beaten)`);
    await shot('rest-floor-remembers');
    // a night at an inn, and the next death wakes you there
    const town = await world((w) => (w.overworld.settlements.find((s) => !s.home && s.tier === 3) ?? w.overworld.settlements.find((s) => !s.home && s.tier >= 3)).node);
    await page.evaluate(`window.__dst.enterPlace(${town})`); await sleep(1200);
    await world((w) => { w.players[0].gems += 100; }); // (a bed costs a few gems since Phase 2: by the price of food there)
    await goTo('inn'); await sleep(300); await key('e', 400); await key('1', 1200);
    check(await world((w) => w.run.bed === w.loc.nodeId), 'A night at the inn should make its bed the one you wake in');
    await page.evaluate('window.__dst.enterTower(0, 0)'); await sleep(900);
    await world((w) => { w.cheats.god = false; });
    await page.evaluate('window.__dst.killMe()'); await sleep(3000);
    const inn = await at();
    await shot('rest-wake-inn'); await faultsNow('waking at the inn');
    check(inn.kind === 'overworld' && inn.node === town && await nearProp('inn'), 'After a night at an inn, a death should wake you before that inn');
    // THE OWNER'S GUARD (archive N126): the inn's town shrinks below a town while you are away: you wake at home
    await page.evaluate('window.__dst.enterTower(0, 0)'); await sleep(900);
    // (with too few people to grow back: a season that turns between here and the death would otherwise raise a village of a town's numbers to a town again. Found by the whole check in world 447853123)
    await world(`(w) => { w.cheats.god = false; const s = w.overworld.settlements.find((x) => x.node === ${town}); s.tier = 2; s.people = Math.min(s.people, 40); }`);
    await page.evaluate('window.__dst.killMe()'); await sleep(3000);
    const safe = await at();
    await shot('rest-wake-home-inn-lost');
    check(safe.kind === 'overworld' && safe.node === safe.home && !safe.dead && await nearProp('home'), 'An inn whose town shrank below a town should fall back to your home bed (' + JSON.stringify(safe) + ', by the house: ' + (await nearProp('home')) + ')');
    check(await world((w) => w.run.bed === undefined), 'The lost inn should be forgotten as the bed to wake in');
    await world(`(w) => { w.overworld.settlements.find((s) => s.node === ${town}).tier = 3; }`);
    // as it was found
    await world(`(w) => { const p = w.players[0], was = ${JSON.stringify(was)}; w.cheats.god = was.god; w.run.deaths = was.deaths; p.gems = was.gems; w.run.reach = null; delete w.run.bed; delete w.run.left;
      [p.weapon, p.offhand, p.robe, p.boots].forEach((g, i) => { if (g && was.dur[i] !== null) g.durability = was.dur[i]; }); }`);
    await sleep(3000);
  } // (end of part "rest")

  if (part('market')) { // ======================================= part "market" (DST_ONLY=market): Phase 2, piece 2, the market's board and counter
    // (it gives the gems, the pack and the wear back; what was bought and sold stays in the world, as it would)
    const was = await world((w) => { const p = w.players[0]; return { gems: p.gems, pack: { ...p.pack }, dur: [p.weapon, p.offhand, p.robe, p.boots].map((g) => (g ? g.durability : null)) }; });
    const faultsNow = async (what) => { for (const x of await page.evaluate('[...window.__dst.textFaults(), ...(window.__dst.buttonFaults ? window.__dst.buttonFaults() : [])]')) faults.push(`${what}: ${x}`); };
    const market = () => page.evaluate('window.__dst.market()');
    const menu = () => world((w) => w.players[0].menu && w.players[0].menu.kind);
    const home = await world((w) => w.overworld.home);
    // your home has a board on its square: E opens it
    await page.evaluate(`window.__dst.enterPlace(${home})`); await sleep(1200);
    check(await world((w) => H(w).props.filter((q) => q.kind === 'board').length === 1), 'Your home should have a market board on its square');
    check(await page.evaluate("window.__dst.painted('prop_board')"), 'The market board should have a picture');
    await goTo('board'); await sleep(300); await shot('market-board-at-home'); await faultsNow('before the board at home');
    await key('e', 500);
    check(await menu() === 'market', 'E at the board should open the market');
    const hm = await market();
    check(hm && hm.rows.length === 4 && hm.rows.every((r) => r.buy > r.sell && r.buy > 0), 'The board should show four goods, each dearer to buy than to sell');
    check(hm.rows.every((r) => r.mult <= 2.5 && r.buy <= 1.1 * 1.5 * r.price / r.mult + 1e-6), 'At your home nothing should cost more than one and a half times the usual (and the spread)');
    await shot('market-home'); await faultsNow('the market at home');
    await key('e', 400);
    // the healer asks by the price of food here: wounded, his screen says what a heal costs today
    const hpWas = await world((w) => { const p = w.players[0], h = p.hp; p.hp = Math.max(1, Math.round(p.maxHp * 0.3)); return h; });
    await goTo('healer'); await sleep(200); await key('e', 500); await shot('market-healer-home'); await faultsNow('the healer at home');
    check(await menu() === 'healer', 'E at the healer should open him');
    await key('e', 400);
    await world(`(w) => { w.players[0].hp = ${hpWas}; }`);
    // a town with a shelf of ore that a pack can buy out
    const towns = (await page.evaluate('window.__dst.markets()')).filter((m) => !m.home && m.tier >= 3 && m.ore >= 5);
    check(towns.length > 0, 'Some town should have ore on its shelf');
    const town = towns.filter((m) => m.smith < 2).sort((a, b) => a.ore - b.ore)[0] ?? towns[0];
    await page.evaluate(`window.__dst.enterPlace(${town.node})`); await sleep(1200);
    await world((w) => { const p = w.players[0]; p.gems = 100000; p.pack = {}; if (p.weapon) p.weapon.durability = 20; });
    await goTo('board'); await sleep(300); await key('e', 500);
    check(await menu() === 'market', 'E at a town\'s board should open its market');
    const before = await market();
    await shot('market-town'); await faultsNow('the market of a town');
    // the keys: 2 buys one ore, 6 sells one
    await key('2', 400);
    check(await world((w) => (w.players[0].pack.ironstone ?? 0) === 1), 'The key 2 should buy one ore');
    const afterOne = await market();
    check(afterOne.rows[1].shelf === before.rows[1].shelf - 1 && afterOne.rows[1].buy >= before.rows[1].buy, 'One bought should be off the shelf, and the next no cheaper');
    const g1 = await world((w) => w.players[0].gems);
    await key('6', 400);
    check(await world((w) => (w.players[0].pack.ironstone ?? 0) === 0), 'The key 6 should sell one ore');
    check((await world((w) => w.players[0].gems)) - g1 < 100000 - g1 && (await world((w) => w.players[0].gems)) < 100000, 'Buying one and selling it back should lose gems');
    // buy the shelf out: the smith asks more at once, and the board says the shelf is empty
    for (let i = 0; i < 40 && (await market()).rows[1].shelf > 0; i++) {
      await world((w) => { delete w.players[0].pack.ironstone; });
      await page.evaluate("window.__dst.act({ type: 'buyGood', g: 'ore', n: 99 })"); await sleep(200);
    }
    const bought = await market();
    check(bought.rows[1].shelf === 0 && bought.rows[1].far, 'The shelf of ore should be bought out');
    check(bought.repair >= before.repair && bought.smith >= before.smith, `The smith should ask no less once the ore is gone (${before.repair} before, ${bought.repair} after)`);
    await shot('market-town-shelf-bought-out'); await faultsNow('the market with its shelf bought out');
    // sell until the purse is spent: it buys nothing more
    await world((w) => { const p = w.players[0]; p.pack = { riverjade: 5000, wildmillet: 99, pinewood: 99, ironstone: 99 }; });
    await key('8', 400);
    check(await world((w) => w.players[0].pack.riverjade === 4999), 'The key 8 should sell one of the luxuries');
    for (let i = 0; i < 60 && (await market()).purse > 0; i++) { await page.evaluate("window.__dst.act({ type: 'sellGood', id: 'riverjade', n: 500 })"); await sleep(150); if (i > 20) await page.evaluate("window.__dst.act({ type: 'sellGood', id: 'wildmillet', n: 1 })"); }
    const spent = await market();
    // (spent: less is left than the cheapest thing sold costs here. Food runs from 1.6 to 5 gems by the world and the season)
    check(spent.purse <= 5, `The purse should be spent (left: ${spent.purse})`);
    await sleep(300); await shot('market-town-purse-spent'); await faultsNow('the market with its purse spent');
    await key('e', 400);
    // the smith and the shop here show the prices of the place
    await goTo('smith'); await sleep(200); await key('e', 500); await shot('market-smith-after'); await faultsNow('the smith in a town short of ore'); await key('e', 400);
    await goTo('shop'); await sleep(200); await key('e', 500); await shot('market-shop-town'); await faultsNow('the shop of a town'); await key('e', 400);
    await goTo('inn'); await sleep(200); await key('e', 500); await shot('market-inn-price'); await faultsNow('the inn with its price'); await key('e', 400);
    // ---- piece 3: the Tower feeds the markets, selling loot, smelting. A capital of a world whose five lands were
    // cleared long ago, with the fullest pack, bag and spares a board can be asked to show.
    const kept = await world((w) => { const p = w.players[0]; return { climb: w.overworld.climb ?? null, spares: p.spares, parts: p.parts, robe: p.robe, boots: p.boots, purity: { ...p.purity } }; });
    const capital = await world((w) => { const o = w.overworld, f = o.factions.find((x) => x.kind === 'kingdom'); return o.settlements.find((s) => s.id === f.capital).node; });
    await world((w) => { w.overworld.climb = [1, 1, 1, 1, 1].map(() => w.overworld.day - 400); });
    await page.evaluate(`window.__dst.enterPlace(${capital})`); await sleep(1200);
    await world((w) => {
      const p = w.players[0];
      p.gems = 250000; p.spares = []; p.parts = [];
      p.pack = { ironstone: 30, pinewood: 30, wildmillet: 10, riverjade: 10, ironingot: 4, pineresin: 3, hempcloth: 7, emberroot: 9, brimstone: 12, hornfiling: 5, royalash: 3, demonfruit: 6, gravemoss: 8, tombdust: 4, soulwax: 6, rawsilk: 2, moonpetal: 3, runechalk: 5, quicksilver: 2, bogreed: 4 };
      for (const id of Object.keys(p.pack)) p.purity[id] = 0.61;
    });
    for (let i = 0; i < 6; i++) await page.evaluate(`window.__dst.giveSpare(['needles', 'bow', 'dart', 'seal', 'breath', 'needles'][${i}], ${[7, 6, 5, 4, 2, 0][i]})`);
    for (let i = 0; i < 6; i++) await page.evaluate(`window.__dst.giveLoose(['needles', 'bow', 'dart', 'seal', 'breath', 'bow'][${i}], ${[7, 6, 5, 3, 1, 0][i]})`);
    await page.evaluate("window.__dst.giveArmor('daoist', 6, null)");
    await goTo('board'); await sleep(300); await key('e', 500);
    check(await menu() === 'market', 'E at a capital\'s board should open its market');
    await shot('market-capital-goods'); await faultsNow('the market of a capital');
    check(await page.evaluate('window.__dst.marketTab(1)') === 1, 'The board should turn to its WARES tab');
    await sleep(400); await shot('market-wares-fullest'); await faultsNow('the wares of a capital, the fullest');
    const packKinds = await world((w) => Object.keys(w.players[0].pack).filter((id) => w.players[0].pack[id] > 0));
    const real = ['emberroot', 'brimstone', 'gravemoss', 'rawsilk', 'moonpetal', 'bogreed'].filter((id) => packKinds.includes(id));
    check(real.length >= 3, `The test's materials should be real things of this game (found: ${real.join(', ')})`);
    const g2 = await world((w) => w.players[0].gems);
    await page.evaluate("window.__dst.act({ type: 'buyWare', id: 'hempcloth', n: 1 })"); await sleep(300);
    check(await world((w) => w.players[0].pack.hempcloth === 8), 'Hemp cloth should be bought at the board');
    check((await world((w) => w.players[0].gems)) < g2, 'Hemp cloth should cost gems');
    const g3 = await world((w) => w.players[0].gems);
    await page.evaluate(`window.__dst.act({ type: 'sellGood', id: '${real[0]}', n: 1 })`); await sleep(300);
    check((await world((w) => w.players[0].gems)) > g3, 'A material of the Tower should sell for gems');
    check(await page.evaluate('window.__dst.marketTab(2)') === 2, 'The board should turn to its SELL GEAR tab');
    await sleep(400); await shot('market-sell-gear-fullest'); await faultsNow('selling gear in a capital, the fullest');
    const g4 = await world((w) => w.players[0].gems);
    await page.evaluate("window.__dst.act({ type: 'sellLoot', ref: { kind: 'spare', i: 5 } })"); await sleep(300);
    check(await world((w) => w.players[0].spares.length === 5), 'A spare weapon should be sold at the board');
    check((await world((w) => w.players[0].gems)) > g4, 'A sold weapon should bring gems');
    await world((w) => { delete w.players[0].pack.wildmillet; });
    await page.evaluate("window.__dst.act({ type: 'sellLoot', ref: { kind: 'spare', i: 4 }, for: 'food' })"); await sleep(300);
    check(await world((w) => w.players[0].spares.length === 4 && (w.players[0].pack.wildmillet ?? 0) > 0), 'A spare weapon should be traded for food off the shelf');
    await sleep(300); await shot('market-sell-gear-after'); await faultsNow('selling gear, after two sales');
    await page.evaluate('window.__dst.marketTab(0)'); await key('e', 400);
    // the blacksmith of a capital that has heard of all five lands: his level, and smelting
    await goTo('smith'); await sleep(200); await key('e', 500); await pastTalk(); // (in this part alone the blacksmith has not taught yet: his first talk is answered)
    check(await world((w) => w.players[0].menu && w.players[0].menu.kind) === 'smith', 'E at a capital\'s blacksmith should open him');
    await sleep(300); await shot('market-smith-smelt'); await faultsNow('the smith with smelting');
    const ingots = await world((w) => w.players[0].pack.ironingot ?? 0);
    await key('2', 400);
    check(await world((w) => (w.players[0].pack.ironingot ?? 0)) === ingots + 1, 'The key 2 at the smith should smelt one Iron Ingot');
    await key('e', 400);
    await goTo('shop'); await sleep(200); await key('e', 500); await shot('market-shop-capital-climbed'); await faultsNow('the shop of a capital that has heard of five lands'); await key('e', 400);
    await world(`(w) => { const p = w.players[0], k = ${JSON.stringify(kept)}; if (k.climb) w.overworld.climb = k.climb; else delete w.overworld.climb; p.spares = k.spares; p.parts = k.parts; p.robe = k.robe; p.boots = k.boots; p.purity = k.purity; }`);
    // a plain village has a TRADE BOARD (the owner, archive N138): the four goods only, bought and sold with the same keys
    const hamlet = (await page.evaluate('window.__dst.markets()')).filter((m) => !m.market)[0];
    check(!!hamlet, 'Some village should have a plain trade board');
    if (hamlet) {
      await page.evaluate(`window.__dst.enterPlace(${hamlet.node})`); await sleep(1200);
      await shot('market-village-arrival'); await faultsNow('walking into a village with a trade board');
      check(await world((w) => H(w).props.filter((q) => q.kind === 'board').length === 1 && /TRADE BOARD/.test(H(w).def.objective)), 'A plain village should have a trade board on its square, and say so as you walk in');
      await world((w) => { const p = w.players[0]; p.gems = 100000; p.pack = { pinewood: 40 }; });
      await goTo('board'); await sleep(300); await shot('market-village-board'); await faultsNow('before a village\'s trade board');
      await key('e', 500);
      check(await menu() === 'market', 'E at a village\'s trade board should open it');
      await shot('market-village'); await faultsNow('the trade board of a village');
      const woodWas = await world((w) => w.players[0].pack.pinewood ?? 0);
      await key('7', 250);
      check((await world((w) => w.players[0].pack.pinewood ?? 0)) === woodWas - 1, 'The key 7 at a village\'s trade board should sell one wood');
      await key('3', 250);
      check((await world((w) => w.players[0].pack.pinewood ?? 0)) === woodWas, 'The key 3 at a village\'s trade board should buy one wood');
      await key('e', 400);
    }
    // as it was found
    await world(`(w) => { const p = w.players[0], was = ${JSON.stringify(was)}; p.gems = was.gems; p.pack = was.pack; p.menu = null;
      [p.weapon, p.offhand, p.robe, p.boots].forEach((g, i) => { if (g && was.dur[i] !== null) g.durability = was.dur[i]; }); }`);
    await page.evaluate(`window.__dst.enterPlace(${home})`); await sleep(1500);
  } // (end of part "market")

  if (part('farm')) { // ======================================= part "farm" (DST_ONLY=farm): Phase 2, piece 4, the yard, the stove, the larder, the planter, the bed, an inn's kitchen
    // (it gives back the gems, the pack, the house and what was planted; the days it lets go by stay gone, as they would)
    const was = await world((w) => { const p = w.players[0]; return { gems: p.gems, pack: { ...p.pack }, belt: [...p.belt], house: w.run.house.map((h) => ({ ...h })), storage: w.run.storage.length }; });
    const faultsNow = async (what) => { for (const x of await page.evaluate('[...window.__dst.textFaults(), ...(window.__dst.buttonFaults ? window.__dst.buttonFaults() : [])]')) faults.push(what + ': ' + x); };
    const menu = () => world((w) => w.players[0].menu && w.players[0].menu.kind);
    const home = await world((w) => w.overworld.home);
    const pack = (id) => world('(w) => w.players[0].pack["' + id + '"] ?? 0');
    await page.evaluate('window.__dst.enterPlace(' + home + ')'); await sleep(1200);
    // the first day of spring: everything can be planted
    const toSpring = await world((w) => { const d = w.overworld.day, at = ((d % 60) + 60) % 60; return (60 - at) % 60 || (Number.isInteger(d) ? 0 : 60); });
    if (toSpring > 0) { await page.evaluate('window.__dst.passTime(' + toSpring + ')'); await sleep(600); }
    check(await world((w) => Math.floor((w.overworld.day % 60) / 15) === 0), 'It should be spring now');
    await world((w) => { const p = w.players[0]; p.gems = 5000; Object.assign(p.pack, { wheat: 20, greens: 6, tea: 6, wildmillet: 6, pinewood: 8, rawmeat: 4 }); delete w.overworld.fields; });
    const plotCount = await world((w) => H(w).props.filter((q) => q.kind === 'plot').length);
    check(plotCount === 6, 'Your home should have six plots in its yard, not ' + plotCount);
    for (const key of ['prop_plot_empty', 'prop_plot_sown', 'prop_plot_grow', 'prop_plot_lost', 'prop_plot_ripe_wheat', 'prop_plot_ripe_greens', 'prop_plot_ripe_tea', 'furn_stove', 'furn_larder', 'furn_planter', 'res_wheat', 'res_bread', 'res_sandwich', 'res_rawmeat'])
      check(await page.evaluate('window.__dst.painted("' + key + '")'), 'There should be a picture ' + key);
    const onPlot = (i) => world('(w) => { const q = H(w).props.filter((x) => x.kind === "plot").sort((a, b) => a.plot - b.plot)[' + i + ']; const p = w.players[0]; p.menu = null; p.x = q.x; p.y = q.y; }');
    // an empty plot: E opens it, 1 plants wheat
    await onPlot(0); await sleep(300); await shot('farm-yard-empty'); await faultsNow('before an empty plot');
    await key('e', 500);
    check(await menu() === 'plot', 'E at an empty plot should open it');
    await shot('farm-plot-empty'); await faultsNow('an empty plot');
    await key('1', 400);
    check(await world((w) => !!w.overworld.fields && w.overworld.fields[w.overworld.home + ':0'] && w.overworld.fields[w.overworld.home + ':0'].crop === 'wheat'), 'The key 1 at an empty plot should plant wheat');
    check(await pack('wheat') === 19, 'Planting should take one handful of wheat');
    check(await menu() === null, 'A plot should close when it is planted');
    // the yard in every state: sown, half grown, ripe, lost to winter (what is planted is the world's own: written there as the days would have left it)
    await world((w) => { const o = w.overworld, h = o.home, d = o.day; Object.assign(o.fields, { [h + ':1']: { crop: 'tea', day: d - 9 }, [h + ':2']: { crop: 'wheat', day: d - 12 }, [h + ':3']: { crop: 'greens', day: d - 6 }, [h + ':4']: { crop: 'wheat', day: d - 35 } }); });
    await sleep(500);
    const looks = await world((w) => H(w).props.filter((q) => q.kind === 'plot').sort((a, b) => a.plot - b.plot).map((q) => q.look).join(' '));
    check(looks === 'sown grow ripe_wheat ripe_greens lost empty', 'The plots should show how they stand, not: ' + looks);
    await onPlot(1); await sleep(300); await shot('farm-yard-growing'); await faultsNow('before a growing plot');
    await key('e', 500); await shot('farm-plot-growing'); await faultsNow('a growing plot');
    check(await menu() === 'plot', 'E at a growing plot should open it');
    await key('e', 300);
    // a ripe plot: the prompt says what it gives, and one press of E cuts it
    await onPlot(2); await sleep(300); await shot('farm-plot-ripe'); await faultsNow('before a ripe plot');
    const wheatWas = await pack('wheat');
    await key('e', 500);
    check((await pack('wheat')) > wheatWas, 'E at a ripe plot should harvest it');
    check(await world((w) => !w.overworld.fields[w.overworld.home + ':2']), 'A harvested plot should be empty');
    await onPlot(4); await sleep(300); await shot('farm-plot-lost'); await faultsNow('before a lost plot');
    await key('e', 400);
    check(await world((w) => !w.overworld.fields[w.overworld.home + ':4']), 'E at a plot winter took should clear it');
    // THE HOUSE: a stove, a larder, a planter, a bed, incense and a rack
    await world((w) => { w.run.house = [{ id: 'bed', tx: 4, ty: 3, solid: true }, { id: 'stove', tx: 7, ty: 3, solid: true }, { id: 'larder', tx: 10, ty: 3, solid: true }, { id: 'planter', tx: 12, ty: 5, solid: true }, { id: 'incense', tx: 4, ty: 6, solid: true }, { id: 'rack', tx: 7, ty: 6, solid: true }]; delete w.run.woke; delete w.run.larder; });
    await goTo('home'); await sleep(200); await key('e', 1200);
    check(await world((w) => w.loc.kind === 'house'), 'The door of your house should let you in');
    await world((w) => { const p = w.players[0]; p.x = 9.5 * 48; p.y = 7.5 * 48; }); await sleep(300); await shot('farm-house');
    // choosing furniture: thirteen pieces, the useful ones say what they do
    await face(10, 7); await key('e', 400);
    check(await menu() === 'decorate', 'E at an empty spot should offer furniture');
    await shot('farm-furnish'); await faultsNow('choosing furniture');
    await key('e', 300);
    const use = async (tx, ty) => { await face(tx, ty); await key('e', 450); };
    // the stove: 2 bakes bread, 3 makes a sandwich
    await use(7, 3);
    check(await menu() === 'furniture', 'E at the stove should open it');
    await shot('farm-stove'); await faultsNow('the stove');
    await key('2', 350);
    check(await pack('bread') === 1, 'The key 2 at the stove should bake bread');
    await key('3', 350);
    check(await pack('sandwich') === 1 && await pack('bread') === 0, 'The key 3 at the stove should make a sandwich of the bread and meat');
    await shot('farm-stove-cooked'); await faultsNow('the stove, after cooking');
    await key('e', 300);
    // the larder, with the fullest pack of food there is
    await world((w) => { const p = w.players[0]; for (const id of ['demonfruit', 'gravepear', 'bogberry', 'silkfig', 'starplum', 'emberstew', 'mosspie', 'reedbroth', 'silkwrap', 'mooncake', 'brimfruit', 'dustfruit', 'glowfruit', 'shellfruit', 'chalkfruit', 'quicksilver']) p.pack[id] = 99; p.pack.bread = 99; p.pack.sandwich = 99; w.run.larder = { wheat: 99, greens: 99, tea: 99, rawmeat: 99, wildmillet: 99, silverfruit: 99, ashfruit: 99, hornfruit: 99, waxfruit: 99, paintfruit: 99, venomfruit: 99, inkfruit: 99 }; });
    await use(10, 3);
    await shot('farm-larder-fullest'); await faultsNow('the larder, the fullest');
    await page.evaluate("window.__dst.act({ type: 'larder', id: 'bread', out: false })"); await sleep(300);
    check(await world((w) => w.run.larder.bread === 99 && !w.players[0].pack.bread), 'Bread should go into the larder');
    await page.evaluate("window.__dst.act({ type: 'larder', id: 'bread', out: true })"); await sleep(300);
    check(await pack('bread') === 99, 'Bread should come back out of the larder');
    await key('e', 300);
    // the planter: one more plot, indoors
    await use(12, 5);
    await shot('farm-planter'); await faultsNow('the planter');
    await key('2', 350);
    check(await world((w) => w.overworld.fields[w.overworld.home + ':in'] && w.overworld.fields[w.overworld.home + ':in'].crop === 'wheat'), 'The key 2 at the planter should plant wheat in it');
    await shot('farm-planter-sown'); await faultsNow('the planter, sown');
    await key('e', 300);
    // the bed: a night, and then not tired
    await use(4, 3);
    await shot('farm-bed'); await faultsNow('the bed');
    const dayWas = await world((w) => w.overworld.day);
    await key('2', 900);
    check((await world((w) => w.overworld.day)) > dayWas, 'Sleeping should let the night go by');
    check(await world((w) => w.run.rested > w.overworld.day + 1.5), 'A night in your own bed with incense burning should leave you rested for two days');
    await use(4, 3);
    await shot('farm-bed-not-tired'); await faultsNow('the bed, not tired');
    const dayNow = await world((w) => w.overworld.day);
    await key('2', 500);
    check(Math.abs((await world((w) => w.overworld.day)) - dayNow) < 0.05, 'You should not sleep again before half a day awake');
    if (await menu()) await key('e', 300);
    // the weapon rack: your Storage holds fourteen
    await world((w) => { const p = w.players[0]; p.x = 8.5 * 48; p.y = 8.5 * 48; });
    await world((w) => { const q = H(w).props.find((x) => x.kind === 'door'); const p = w.players[0]; p.menu = null; p.x = q.x; p.y = q.y - 48; }); await sleep(200); await key('e', 1200);
    check(await world((w) => w.loc.kind === 'overworld'), 'The door should lead outside');
    for (let i = 0; i < 14; i++) await page.evaluate("window.__dst.giveSpare('sword', " + (i % 6) + ')');
    await world('(w) => { w.run.storage.push(...w.players[0].spares.splice(-14).slice(0, Math.max(0, 14 - w.run.storage.length))); }');
    await goTo('storage'); await sleep(200); await key('e', 500);
    check(await menu() === 'storage', 'E at the storage should open it');
    await shot('farm-storage-rack'); await faultsNow('the storage with a weapon rack');
    check(await world((w) => w.run.storage.length === 14), 'With a weapon rack your Storage should hold fourteen things');
    await key('e', 300);
    await world('(w) => { w.run.storage.length = ' + was.storage + '; }');
    // AN INN'S KITCHEN, in a town
    const town = (await page.evaluate('window.__dst.markets()')).filter((m) => !m.home && m.tier >= 3)[0];
    await page.evaluate('window.__dst.enterPlace(' + town.node + ')'); await sleep(1200);
    await world((w) => { const p = w.players[0]; p.gems = 5000; p.pack.bread = 0; delete p.pack.bread; p.pack.sandwich = 0; delete p.pack.sandwich; p.pack.wheat = 4; p.pack.pinewood = 2; p.pack.rawmeat = 2; });
    await goTo('inn'); await sleep(250); await key('e', 500);
    check(await menu() === 'inn', 'E at the inn should open it');
    await shot('farm-inn'); await faultsNow('the inn and its kitchen');
    const gems1 = await world((w) => w.players[0].gems);
    await key('2', 350);
    check(await pack('bread') === 1 && (await world((w) => w.players[0].gems)) < gems1, 'The key 2 at the inn should buy bread');
    await key('4', 350);
    check(await pack('bread') === 2 && await pack('wheat') === 2, 'The key 4 at the inn should have bread baked of your own grain');
    await key('3', 350); await key('3', 350); await key('3', 350); await key('3', 350);
    await shot('farm-inn-kitchen-empty'); await faultsNow('the inn, its kitchen sold out');
    check(await world((w) => w.run.kitchen[w.loc.nodeId].n === 4), 'An inn should sell four dishes a day and no more');
    await key('e', 300);
    // the board's WARES: the crops, a handful of each is its own seed
    await goTo('board'); await sleep(250); await key('e', 500);
    check(await page.evaluate('window.__dst.marketTab(1)') === 1, 'The board should turn to its WARES tab');
    await sleep(400); await shot('farm-board-seeds'); await faultsNow('the board with the crops on it');
    await page.evaluate("window.__dst.act({ type: 'buyWare', id: 'tea', n: 2 })"); await sleep(300);
    check(await pack('tea') >= 2, 'A board should sell tea to plant');
    await key('e', 300);
    // back as it was
    await world('(w) => { const p = w.players[0], was = ' + JSON.stringify(was) + '; p.gems = was.gems; p.pack = was.pack; p.belt = was.belt; w.run.house = was.house; delete w.overworld.fields; delete w.run.larder; delete w.run.rested; p.spares.length = Math.min(p.spares.length, 6); }');
    await page.evaluate('window.__dst.enterPlace(' + home + ')'); await sleep(1000);
  } // (end of part "farm")

  if (part('hall')) { // ======================================= part "hall" (DST_ONLY=hall): Phase 2, piece 5, a Town Hall's ledger, deeds, a field, a stall, building, a fallen hall raised
    // (it gives back the gems and the pack, and the town it was played in is put back as it stood)
    const was = await world((w) => { const p = w.players[0]; return { gems: p.gems, pack: { ...p.pack }, node: w.loc.kind === 'overworld' ? w.loc.nodeId : w.overworld.home }; });
    const faultsNow = async (what) => { for (const x of await page.evaluate('[...window.__dst.textFaults(), ...(window.__dst.buttonFaults ? window.__dst.buttonFaults() : [])]')) faults.push(what + ': ' + x); };
    const menu = () => world((w) => w.players[0].menu && w.players[0].menu.kind);
    // the biggest place that is not your home and has a market, a farm, a mine and a workshop or a sawmill
    const town = await world((w) => { const o = w.overworld; const s = o.settlements.filter((x) => !x.home && x.hall && x.buildings.includes('market') && x.buildings.includes('farm') && x.buildings.indexOf('market') < x.buildings.length - 1 && x.buildings.indexOf('farm') < x.buildings.length - 1).sort((a, b) => b.buildings.length - a.buildings.length || b.people - a.people)[0]; return s ? { id: s.id, node: s.node, name: s.name, buildings: [...s.buildings] } : null; });
    check(!!town, 'A world should have a place with a market and a farm');
    const S = 'w.overworld.settlements.find((x) => x.id === ' + town.id + ')';
    const toHall = () => world((w) => { const q = H(w).props.find((x) => x.kind === 'building' && (x.look === 'hall' || x.look === 'hallRuin')); const p = w.players[0]; p.menu = null; p.x = q.x; p.y = q.y + 48; });
    // (in an old world every slot is built on: its last building is cleared away, so that one slot is free to build in)
    await world('(w) => { ' + S + '.buildings.pop(); }');
    await page.evaluate('window.__dst.enterPlace(' + town.node + ')'); await sleep(1200);
    await world((w) => { const p = w.players[0]; p.gems = 250000; Object.assign(p.pack, { pinewood: 80, ironstone: 60, wildmillet: 30, tea: 12, hempcloth: 7, wheat: 20, greens: 6, rawmeat: 4, ironingot: 5, pineresin: 3, riverjade: 9 }); });
    await toHall(); await sleep(400); await shot('hall-before'); await faultsNow('before a Town Hall');
    await key('e', 500);
    check(await menu() === 'hall', 'E at a Town Hall should open its ledger');
    await shot('hall-ledger'); await faultsNow('the ledger');
    // buy the market, the farm and a mine (or whatever else is for sale): by the buttons' own action
    const slots = await world('(w) => { const s = ' + S + '; return { market: s.buildings.indexOf("market"), farm: s.buildings.indexOf("farm"), other: s.buildings.findIndex((b) => b === "mine" || b === "sawmill" || b === "workshop") }; }');
    for (const slot of [slots.market, slots.farm, slots.other]) if (slot >= 0) { await page.evaluate("window.__dst.act({ type: 'deed', slot: " + slot + ' })'); await sleep(500); }
    check(await world('(w) => Object.keys(' + S + '.deeds || {}).length') >= 2, 'Buying at the ledger should give deeds');
    check(await menu() === 'hall', 'The ledger should stay open when a farm is bought and the place is drawn again');
    const field = await world((w) => H(w).props.filter((q) => q.kind === 'plot').length);
    check(field >= 6, 'A farm you own should have a field of plots, not ' + field);
    // the ledger at its fullest: shares waiting everywhere, a stall's gems, ruins
    await world('(w) => { const s = ' + S + '; for (const k of Object.keys(s.deeds)) s.deeds[k].wait = { food: 38.6, ore: 12.2, wood: 7.9, lux: 3.4 }; s.deeds[' + slots.market + '].gems = 1234; s.ruined = ["mine", "granary"]; }');
    await sleep(400); await shot('hall-ledger-fullest'); await faultsNow('the ledger at its fullest');
    const jadeWas = await world((w) => w.players[0].pack.riverjade ?? 0), gemsWas = await world((w) => w.players[0].gems);
    await key('1', 500);
    check(await world((w) => w.players[0].pack.riverjade ?? 0) > jadeWas, 'The key 1 at the ledger should collect what waits');
    check(await world((w) => w.players[0].gems) === gemsWas + 1234, "Collecting should bring a stall's gems");
    await world('(w) => { const s = ' + S + '; delete s.ruined; }');
    // BUILD: with a slot cleared
    await world('(w) => { ' + S + '.ruined = ["sawmill"]; }');
    check(await page.evaluate('window.__dst.hallTab(1)') === 1, 'The ledger should turn to its BUILD tab');
    await sleep(400); await shot('hall-build'); await faultsNow('the BUILD tab');
    const free = await world('(w) => { const s = ' + S + '; return s.buildings.length; }');
    const kind = await world('(w) => { const s = ' + S + '; return ["sawmill", "mine", "workshop", "farm"].find((b) => s.buildings.filter((x) => x === b).length < 2 && w.overworld.nodes[s.node].rich[{ sawmill: "wood", mine: "ore", workshop: "lux", farm: "food" }[b]] > 0); }');
    await page.evaluate("window.__dst.act({ type: 'build', b: '" + kind + "' })"); await sleep(700);
    check(await world('(w) => ' + S + '.buildings.length') === free + 1, 'Building in a free slot should add a ' + kind);
    check(await world('(w) => !!(' + S + '.deeds[' + free + '] && ' + S + '.deeds[' + free + '].built)'), 'What you build should be yours');
    check(await menu() === 'hall', 'The ledger should stay open when something is built');
    await page.evaluate('window.__dst.hallTab(0)'); await sleep(300); await shot('hall-ledger-after-build'); await faultsNow('the ledger after building');
    // YOUR STALL: leave goods, at its fullest
    check(await page.evaluate('window.__dst.hallTab(2)') === 2, 'The ledger should turn to YOUR STALL');
    await world((w) => { const p = w.players[0]; Object.assign(p.pack, { pinewood: 80, ironstone: 60, wildmillet: 30, tea: 12, hempcloth: 7, wheat: 20, greens: 6, rawmeat: 4, ironingot: 5, pineresin: 3, riverjade: 9 }); });
    for (const id of ['tea', 'ironstone', 'wheat', 'rawmeat', 'pineresin']) { await page.evaluate("window.__dst.act({ type: 'stall', id: '" + id + "', out: false })"); await sleep(120); }
    await world('(w) => { ' + S + '.deeds[' + slots.market + '].gems = 87; }');
    await sleep(300); await shot('hall-stall-fullest'); await faultsNow('YOUR STALL at its fullest');
    check(await world('(w) => Object.keys(' + S + '.deeds[' + slots.market + '].stock || {}).length') === 5, 'Goods left at a stall should lie there');
    // a season turns: the stall sells
    const untilSeason = await world((w) => 15 - (((w.overworld.day % 15) + 15) % 15));
    await key('e', 300);
    await page.evaluate('window.__dst.passTime(' + (untilSeason + 0.01) + ')'); await sleep(600);
    check(await world('(w) => (' + S + '.deeds[' + slots.market + '].gems || 0)') > 87, 'A stall should sell what was left when the season opens');
    // the field behind your farm
    const plotAt = await world((w) => { const q = H(w).props.filter((x) => x.kind === 'plot').sort((a, b) => a.plot - b.plot)[0]; const p = w.players[0]; p.menu = null; if (q) { p.x = q.x; p.y = q.y; } return q ? q.plot : -1; });
    check(plotAt >= 6, "A farm's field should be numbered after a yard's plots");
    await sleep(400); await shot('hall-farm-field'); await faultsNow('the field behind a farm of your own');
    await key('e', 500);
    check(await menu() === 'plot', "E at a plot of your farm's field should open it");
    await shot('hall-farm-plot'); await faultsNow('a plot of your farm');
    await key('e', 300);
    // no stall: the third tab says what one is
    await world('(w) => { const s = ' + S + '; delete s.deeds[' + slots.market + ']; }');
    await toHall(); await sleep(300); await key('e', 500);
    await page.evaluate('window.__dst.hallTab(2)'); await sleep(300); await shot('hall-no-stall'); await faultsNow('YOUR STALL with none');
    await key('e', 300);
    // a fallen Town Hall: give, raise
    await world('(w) => { const s = ' + S + '; s.hall = false; s.stores.wood = 12; s.stores.ore = 3; }');
    await page.evaluate('window.__dst.enterPlace(' + town.node + ')'); await sleep(1200);
    await toHall(); await sleep(400); await shot('hall-fallen-before'); await faultsNow('before a fallen Town Hall');
    await key('e', 500);
    check(await menu() === 'hall', 'E at a fallen Town Hall should open it');
    await shot('hall-fallen'); await faultsNow('a fallen Town Hall');
    await key('1', 300); await key('2', 300);
    check(await world((w) => (w.players[0].pack.pinewood ?? 0) === 0 && (w.players[0].pack.ironstone ?? 0) === 0), 'The keys 1 and 2 should give your wood and ore');
    await world('(w) => { const s = ' + S + '; s.stores.wood = Math.max(s.stores.wood, 60 * s.tier); s.stores.ore = Math.max(s.stores.ore, 20 * s.tier); }');
    await sleep(300); await shot('hall-fallen-ready'); await faultsNow('a fallen Town Hall, the wood and ore there');
    await key('3', 700);
    check(await world('(w) => ' + S + '.hall'), 'The key 3 should raise the Town Hall');
    check(await menu() === 'hall', 'The ledger should open on the raised hall');
    await sleep(300); await shot('hall-raised'); await faultsNow('the ledger of a raised hall');
    await key('e', 300);
    // back as it was
    await world('(w) => { const s = ' + S + ', p = w.players[0], was = ' + JSON.stringify(was) + '; delete s.deeds; delete s.ruined; s.buildings = ' + JSON.stringify(town.buildings) + '; s.hall = true; p.gems = was.gems; p.pack = was.pack; if (w.overworld.fields) for (const k of Object.keys(w.overworld.fields)) if (k.startsWith("' + town.node + ':")) delete w.overworld.fields[k]; }');
    await page.evaluate('window.__dst.enterPlace(' + was.node + ')'); await sleep(1000);
  } // (end of part "hall")

  if (part('found')) { // ======================================= part "found" (DST_ONLY=found): Phase 2, piece 6, a settlement of your own
    // (it gives back the gems and the pack; the settlement it founds is abandoned at the end, and its ruins stay)
    const was = await world((w) => { const p = w.players[0]; return { gems: p.gems, pack: { ...p.pack }, node: w.loc.kind === 'overworld' ? w.loc.nodeId : w.overworld.home }; });
    const faultsNow = async (what) => { for (const x of await page.evaluate('[...window.__dst.textFaults(), ...(window.__dst.buttonFaults ? window.__dst.buttonFaults() : [])]')) faults.push(what + ': ' + x); };
    const menu = () => world((w) => w.players[0].menu && w.players[0].menu.kind);
    const toThing = (kind) => page.evaluate("(() => { const w = window.__dst.world(), p = w.players[0]; const q = H(w).props.find((x) => " + (kind === 'hall' ? "x.kind === 'building' && (x.look === 'hall' || x.look === 'hallRuin')" : "x.kind === 'stake'") + "); p.menu = null; if (q) { p.x = q.x; p.y = q.y + 48; } return !!q; })()");
    const sites = await page.evaluate('window.__dst.sites()');
    check(sites.length > 0, 'A world should have wild ground a settlement can be founded on');
    // the ground with a town that can grant a charter near it, and the most to be warned of
    const site = sites.filter((s) => s.charters.some((c) => c.people >= 250)).sort((a, b) => b.dangers - a.dangers)[0] ?? sites.sort((a, b) => b.dangers - a.dangers)[0];
    const town = site.charters.filter((c) => c.people >= 250).sort((a, b) => b.people - a.people)[0];
    const O = 'w.overworld.settlements.find((x) => x.steward)';
    await world((w) => { const p = w.players[0]; p.gems = 5000; for (const id of ['pinewood', 'ironstone', 'wildmillet', 'wheat', 'greens', 'rawmeat', 'pineresin', 'ironingot']) delete p.pack[id]; });
    if (town) {
      // CHARTER: the fourth tab of a kingdom's town
      await page.evaluate('window.__dst.enterPlace(' + town.node + ')'); await sleep(1200);
      await toThing('hall'); await sleep(300); await key('e', 500);
      check(await menu() === 'hall', "E at a town's hall should open its ledger");
      check(await page.evaluate('window.__dst.hallTab(3)') === 3, 'A town of a kingdom should have a CHARTER tab');
      await sleep(400); await shot('found-charter'); await faultsNow('the CHARTER tab');
      await key('1', 500);
      check(await world((w) => !!w.overworld.charter), 'The key 1 on the CHARTER tab should buy the charter');
      check(await world((w) => w.players[0].gems) === 4700, 'A charter should cost 300 gems');
      await shot('found-charter-held'); await faultsNow('the CHARTER tab, the charter held');
      await key('e', 300);
    }
    // the stake on open ground
    await page.evaluate('window.__dst.enterPlace(' + site.id + ')'); await sleep(1200);
    check(await toThing('stake'), 'Wild ground that can be settled should have a stake');
    await sleep(400); await shot('found-stake'); await faultsNow('before the stake');
    await key('e', 500);
    check(await menu() === 'found', 'E at the stake should open the founding screen');
    await shot('found-screen-empty'); await faultsNow('the founding screen, empty-handed');
    await world((w) => { Object.assign(w.players[0].pack, { pinewood: 70, ironstone: 30, wildmillet: 99, wheat: 99, greens: 40 }); });
    await sleep(300); await shot('found-screen'); await faultsNow('the founding screen, laden');
    // a name typed by the keys: the letters are the name's, and none of them moves you, closes the screen or opens the map
    const stood = await world((w) => ({ x: w.players[0].x, y: w.players[0].y }));
    await click(996, 200);
    check((await page.evaluate('window.__dst.foundState()')).typing, 'A click on TYPE YOUR OWN should begin a name');
    for (const k of ['W', 'a', 's', 'd', 'e', ' ', 'M', 'e', 'r', 'e', '1', 'Backspace', 'e']) await key(k, 60);
    await sleep(200); await shot('found-typing'); await faultsNow('the founding screen, a name being typed');
    check((await page.evaluate('window.__dst.foundState()')).typed === 'Wasde Mere', 'The keys should spell the name, not ' + (await page.evaluate('window.__dst.foundState()')).typed);
    check(await menu() === 'found', 'A letter of a name should not close the screen');
    const now = await world((w) => ({ x: w.players[0].x, y: w.players[0].y }));
    check(now.x === stood.x && now.y === stood.y, 'A letter of a name should not move you');
    await key('Enter', 300);
    check(!(await page.evaluate('window.__dst.foundState()')).typing, 'ENTER should end the name');
    // the longest name there is
    check(await page.evaluate("window.__dst.foundName('Saint Marrowwmm-Wm')") === 'Saint Marrowwmm-Wm', 'A name of eighteen letters should fit');
    await sleep(300); await shot('found-screen-long-name'); await faultsNow('the founding screen, the longest name');
    await page.evaluate("window.__dst.foundName('Wasde Mere')"); await sleep(200);
    // found it: under the charter where there is one, else on your own
    await key(town ? '1' : '2', 1500);
    check(await world('(w) => !!' + O), 'The key should found the settlement');
    check(await world('(w) => ' + O + '.name') === 'Wasde Mere', 'It should bear the typed name');
    check(await world((w) => H(w).props.some((q) => q.kind === 'building' && q.look === 'hall')), 'Its Town Hall should stand');
    await shot('found-founded'); await faultsNow('the place just founded');
    // STEWARD, at its fullest: a claim waiting, an order, a share, people who came
    await world('(w) => { const o = w.overworld, s = ' + O + ', a = o.settlements.filter((x) => x.faction < 2 && x.hall && !x.steward).sort((x, y) => y.people - x.people)[0]; s.faction = 2; s.liege = null; s.stores = { food: 1234.6, ore: 88.2, wood: 141.7, lux: 12.4 }; s.due = { food: 61.4, ore: 9.8, wood: 22.6, lux: 3.2 }; s.came = { n: 15, from: a.id }; s.order = "barracks"; s.claim = { by: a.id, k: a.faction, day: Math.floor(o.day), m: Math.round(a.people / s.people) }; }');
    await toThing('hall'); await sleep(300); await key('e', 500);
    check(await menu() === 'hall', 'E at your own Town Hall should open it');
    await page.evaluate('window.__dst.hallTab(0)'); await sleep(300);
    await shot('found-ledger-claim'); await faultsNow('your own ledger, a claim waiting');
    check(await page.evaluate('window.__dst.hallTab(3)') === 3, 'Your own Town Hall should have a STEWARD tab');
    await sleep(400); await shot('found-steward-claim'); await faultsNow('the STEWARD tab at its fullest, a claim waiting');
    await key('e', 300);
    // the claim on the world map, and in red on arrival anywhere
    await key('m', 600); await shot('found-map-claim'); await faultsNow('the world map, a claim waiting'); await key('m', 300);
    await page.evaluate('window.__dst.enterPlace(' + was.node + ')'); await sleep(900);
    check(/A CLAIM ON WASDE MERE/.test((await page.evaluate('window.__dst.banner()')).alert ?? ''), 'An arrival should say in red that a claim waits');
    await shot('found-arrival-claim'); await faultsNow('an arrival with a claim waiting');
    // answer it: refuse. Since Phase 3 the claimant's host musters and marches, and nothing is decided yet (the part "siege" fights one)
    await page.evaluate('window.__dst.enterPlace(' + site.id + ')'); await sleep(1200);
    await toThing('hall'); await sleep(300); await key('e', 500); await page.evaluate('window.__dst.hallTab(3)'); await sleep(200);
    await page.evaluate("window.__dst.act({ type: 'claim', yield: false })"); await sleep(700);
    check(await world('(w) => { const s = ' + O + '; return !!s.claim && s.claim.host === true && s.faction === 2 && (w.overworld.parties || []).some((p) => p.host && p.host.c === "claim" && p.aim.id === s.id); }'), 'A refusal should send the claimant\'s host marching, and decide nothing yet');
    await shot('found-steward-answered'); await faultsNow('the STEWARD tab, the claim refused and a host on its way');
    // (the host is called off, and the settlement is free for the rest of the part)
    await world('(w) => { const o = w.overworld, s = ' + O + '; o.parties = (o.parties || []).filter((p) => !p.host); delete s.claim; s.faction = 2; s.liege = null; delete s.freeUntil; }');
    await sleep(300); await shot('found-steward-free'); await faultsNow('the STEWARD tab of a free settlement');
    // an order, the share by the key 1, the bed by the key 2
    await page.evaluate("window.__dst.act({ type: 'order', b: 'wall' })"); await sleep(300);
    check(await world('(w) => ' + O + '.order') === 'wall', 'An order should be kept');
    await world('(w) => { const p = w.players[0]; delete p.pack.pinewood; ' + O + '.due = { wood: 22.6 }; }');
    await key('1', 400);
    check(await world((w) => w.players[0].pack.pinewood ?? 0) === 22, 'The key 1 on the STEWARD tab should take your share');
    await page.evaluate('window.__dst.passTime(0.6)'); await sleep(400);
    await toThing('hall'); await sleep(300); await key('e', 500); await page.evaluate('window.__dst.hallTab(3)'); await sleep(300);
    await shot('found-steward-tired'); await faultsNow('the STEWARD tab, tired');
    await key('2', 900);
    check(await world((w) => w.run.bed) === site.id, 'The key 2 on the STEWARD tab should sleep in your bed there');
    // back as it was: the settlement is abandoned (its ruins stay), the pack and the gems given back
    check(await page.evaluate('window.__dst.abandonOwn()'), 'The settlement should be abandoned at the end of the part');
    await world('(w) => { const p = w.players[0], was = ' + JSON.stringify(was) + '; p.gems = was.gems; p.pack = was.pack; p.menu = null; delete w.run.bed; }');
    await page.evaluate('window.__dst.enterPlace(' + was.node + ')'); await sleep(1000);
  } // (end of part "found")

  if (part('road')) { // ======================================= part "road" (DST_ONLY=road): Phase 3, piece 2, the road you walk
    // (it gives the gems and the pack back, and puts the world's own parties and camps back on its roads)
    const faultsNow = async (what) => { for (const x of await page.evaluate('[...window.__dst.textFaults(), ...(window.__dst.buttonFaults ? window.__dst.buttonFaults() : [])]')) faults.push(what + ': ' + x); };
    const menuKind = () => world((w) => w.players[0].menu?.kind ?? null);
    const spotsOf = (tag) => page.evaluate("window.__dst.spots().filter((s) => s.what.startsWith('" + tag + ":'))");
    const stand = (to) => page.evaluate('(() => { const w = window.__dst.world(), f = H(w), T = 48, X = f.ox * T, Y = f.oy * T, g = f.props.find((q) => q.kind === "roadGate" && q.to === ' + to + '), p = w.players[0]; p.menu = null; p.x = Math.max(X + T * 1.5, Math.min(X + (f.w - 1.5) * T, g.x)); p.y = Math.max(Y + T * 1.5, Math.min(Y + (f.h - 1.5) * T, g.y)); })()');
    // (on the land a road is read, and watched, at the signpost beside its gate)
    const atPost = (to) => page.evaluate('(() => { const w = window.__dst.world(), q = H(w).props.find((x) => x.kind === "signpost" && x.to === ' + to + '), p = w.players[0]; p.menu = null; p.x = q.x; p.y = q.y + 30; })()');
    const was = await world((w) => { const p = w.players[0], o = w.overworld; window.__parties = o.parties; o.parties = []; return { node: w.loc.nodeId, gems: p.gems, pack: { ...p.pack }, camps: o.nodes.map((n) => !!n.camp) }; });
    await page.evaluate('window.__roadsOn = true');
    await world((w) => { w.cheats.roads = false; });
    await god();

    // ---- A BAND'S TOLL, IN THE OPEN: the signpost with its watch; the walk by the map stopped short of the band; the band in its trees, stepping out, asking; the question closed and asked again; paid; walked through
    const musters = () => page.evaluate('window.__dst.musters()');
    const mine = async (id) => (await musters()).find((m) => m.party === id) ?? null;
    const line = () => page.evaluate('window.__dst.meetLine()');
    // (walk to a spot of the road from a to b, so many tiles short of its ambush place (less than none: past it); a question asked on the way stops the walk)
    const walkOn = async (a, b, short, most = 14000) => { const at = await page.evaluate('window.__dst.roadSpot(' + a + ', ' + b + ', ' + short + ')'); await page.evaluate('window.__dst.walk(' + JSON.stringify([at]) + ')'); for (let t = 0; t < most && (await page.evaluate('window.__dst.walking()')) > 0 && !(await menuKind()); t += 150) await sleep(150); await page.evaluate('window.__dst.walk([])'); };
    const band = await page.evaluate('window.__dst.roadBand()');
    check(band, 'There should be a wild place beside a settlement, to put a band on its road');
    await page.evaluate('window.__dst.enterPlace(' + band.from + ')'); await sleep(1200);
    await world((w) => { w.players[0].gems = 1234; });
    // (the road is read at its signpost, which offers the watch; a walk that a band can stop is the world map's)
    await atPost(band.to); await sleep(300); await key('e', 400); await shot('road-signpost-watch'); await faultsNow("the signpost's screen, with the watch");
    check((await menuKind()) === 'road', "E at a road's signpost should open its screen");
    await key('e', 300);
    const day0 = await world((w) => w.overworld.day);
    await world('(w) => { const s = (w.run.seen ??= []); if (!s.includes(' + band.to + ')) s.push(' + band.to + '); }');
    await key('m', 500);
    { const sp = (await spotsOf('map')).find((s) => s.what === 'map:' + band.to); check(sp, 'The place at the end of the band\'s road should be on your map'); await click(sp.x, sp.y); await sleep(200); }
    await key('1', 1800);
    const met = await world((w) => ({ kind: w.loc.kind, near: w.loc.near, menu: w.players[0].menu?.kind ?? null, day: w.overworld.day }));
    check(met.kind === 'land' && met.menu === null && met.day > day0, 'A band lying on your road should stop the walk by the map, and set you down on the road short of it (' + JSON.stringify(met) + ')');
    await sleep(1200);
    let bm = await mine(band.party);
    // (A ROAD CAN BE SHORTER THAN A BAND SEES: between two places that lie side by side the walk is set down at the road's
    // very start, and that is within the ten tiles the band sees. Then it is right that the band stands in the road at once.)
    const sees = await page.evaluate('(() => { const d = window.__dst, p = d.world().players[0], at = d.roadSpot(' + band.from + ', ' + band.to + ', 0); return Math.hypot(p.x - at.x, p.y - at.y) / 48 < 10; })()');
    if (sees) console.log('   (the band\'s road is so short that its start is within the band\'s sight: the band stands in the road at once)');
    check(bm && bm.up >= 3 && bm.out === sees && bm.peace && bm.carts === 0, 'The band should be bodies in its trees, with no cart, and not yet in the road unless it sees you where you are set down (' + JSON.stringify(bm) + ')');
    check((await line()) === null, 'Nothing should be said in the battle strip while nobody asks and nobody fights');
    await sleep(800); await shot('road-band-ahead'); await faultsNow('set down on the road, a band ahead');
    // you walk on: it steps out of the trees and bars the road
    await walkOn(band.from, band.to, 9);
    await sleep(900);
    bm = await mine(band.party);
    check(bm.out && bm.peace, 'The band should step out of the trees as you come near (' + JSON.stringify(bm) + ')');
    await shot('road-band-steps-out'); await faultsNow('a band steps out of the trees');
    await walkOn(band.from, band.to, 4);
    await sleep(500);
    check((await menuKind()) === 'meet' && (await mine(band.party)).asked, 'Near them, the band should ask its toll');
    await shot('road-stopped-toll'); await faultsNow('stopped on the road: the toll');
    await key('e', 400);
    check((await menuKind()) === null, 'E should close the question');
    await sleep(1500);
    check(/asks a toll of 247 gems\. Pay, fight, or turn back\.$/.test((await line()) ?? ''), 'The battle strip should say what is asked (' + (await line()) + ')');
    check((await mine(band.party)).peace, 'Nobody should draw steel while you stand before them and the question is unanswered');
    await shot('road-toll-strip'); await faultsNow('before a band that bars the road: the strip');
    await key('e', 400);
    check((await menuKind()) === 'meet', 'E beside them should ask again');
    await shot('road-toll-asked-again'); await faultsNow('the toll, asked again');
    await key('1', 500);
    check(await world((w) => w.players[0].gems === 1234 - 247 && !w.players[0].menu) && (await mine(band.party)).paid, '[1] should pay a fifth of your gems, and they stand aside');
    await sleep(600); await shot('road-toll-paid'); await faultsNow('the toll paid');
    // through them, and on
    await walkOn(band.from, band.to, -1);
    await walkOn(band.from, band.to, -9);
    check((await mine(band.party))?.peace !== false && await world((w) => w.players[0].gems === 1234 - 247 && !w.players[0].menu), 'Paid, you should walk through them and on, and nothing more is asked');
    await sleep(600); await shot('road-toll-passed'); await faultsNow('past the band');

    // ---- WATCH THE ROAD: the days run until somebody is about to come into sight, and then they really come
    await page.evaluate('window.__dst.enterPlace(' + band.from + ')'); await sleep(1200);
    await world((w) => { const p = w.players[0]; for (const id of ['wildmillet', 'ironstone', 'pinewood', 'riverjade']) delete p.pack[id]; });
    const to2 = await world('(w) => (H(w).props.find((q) => q.kind === "roadGate" && q.to !== ' + band.to + ') ?? H(w).props.find((q) => q.kind === "roadGate")).to');
    await world('(w) => { const o = w.overworld; o.parties = (o.parties ?? []).filter((p) => p.id !== ' + band.party + '); }');
    const cid = await page.evaluate('window.__dst.roadParty("caravan", ' + to2 + ', 0.4, 4)');
    check(cid > 0, 'A caravan should be sent from where you stand');
    await atPost(to2); await sleep(300); await key('e', 400);
    const dayW = await world((w) => w.overworld.day);
    await key('1', 1500); // ([1] WATCH THE ROAD)
    check((await menuKind()) === null && Math.abs((await world((w) => w.overworld.day)) - dayW - 0.4) < 0.03, 'Watching the road should run the days until somebody is about to come into sight, and no further');
    check((await page.evaluate('window.__dst.notices()')).some((x) => /Somebody is coming along the road: a caravan of /.test(typeof x === 'string' ? x : x.text ?? '')), 'The watch should say who is coming');
    await stand(to2); await sleep(1800);
    const cm0 = await mine(cid);
    check(cm0 && cm0.peace && cm0.carts >= 1 && cm0.up >= 1, 'The caravan should really come: bodies by the gate, with its cart (' + JSON.stringify(cm0) + ')');
    check(await page.evaluate("window.__dst.painted('char_cart_0')"), 'A cart should have a picture');
    await shot('road-watch-they-come'); await faultsNow('watching the road: they come');

    // ---- A CARAVAN ON THE OPEN ROAD: it comes up the road at peace and passes; a blow on its cart's lock draws steel; the last guard runs; the lock broken, its load lies on the road and is picked up piece for piece, as far as the pack holds
    await world('(w) => { const o = w.overworld; o.parties = (o.parties ?? []).filter((p) => p.id !== ' + cid + '); }');
    const rid = await page.evaluate('window.__dst.coming("caravan", ' + band.from + ', ' + to2 + ', 8, 4, [20, 30, 25, 6])');
    check(rid > 0, 'A caravan should be staged under way on the road');
    await page.evaluate('window.__dst.onRoad(' + band.from + ', ' + to2 + ', 0)'); await sleep(1500);
    let cm = await mine(rid);
    check(cm && cm.peace && cm.up === cm.stood && cm.carts >= 1 && cm.moving >= cm.up, 'A caravan near you should be bodies on the road, every one of them walking (' + JSON.stringify(cm) + ')');
    await shot('road-caravan-comes'); await faultsNow('a caravan coming up the road');
    await sleep(7000);
    check((await mine(rid)).peace && (await line()) === null && (await menuKind()) === null, 'A caravan that passes should ask nothing of you, and nothing should be said of it');
    await shot('road-caravan-passing'); await faultsNow('a caravan passing on the road');
    const load = await world('(w) => (w.overworld.parties.find((p) => p.id === ' + rid + ').cargo).reduce((a, b) => a + b, 0)');
    // (beside its cart)
    await world('(w) => { const e = w.enemies.find((x) => x.party === ' + rid + ' && x.cart), p = w.players[0]; p.x = e.x; p.y = e.y + 64; }');
    await sleep(500); await shot('road-cart-locked'); await faultsNow('beside a locked cart');
    check((await page.evaluate('window.__dst.strike(' + rid + ', "touch")')) === 1 && !(await mine(rid)).peace, "A blow on a cart's lock should draw its guards' steel");
    await sleep(900);
    check(/guards still stand\.$/.test((await line()) ?? ''), 'The battle strip should say how the fight stands (' + (await line()) + ')');
    await shot('road-steel-drawn'); await faultsNow('steel is drawn');
    await page.evaluate('window.__dst.strike(' + rid + ', "guards", 1)'); await sleep(700);
    cm = await mine(rid);
    // (where the meeting is beside the road's end, the last of them is away at once, as the rule is: there is no runner to
    // see or to cut down, he tells of it, and a price is set)
    const away = !cm.runner && cm.fled >= 1;
    check((cm.runner || away) && cm.up === 0, "The last of a cart's people should run (" + JSON.stringify(cm) + ')');
    if (!away) {
      check(/and one runs for the gate\.$/.test((await line()) ?? ''), 'The strip should say that one runs (' + (await line()) + ')');
      await shot('road-witness-runs'); await faultsNow('the last guard runs');
      await page.evaluate('window.__dst.strike(' + rid + ', "runner")'); await sleep(300); // (cut down: nobody will tell)
    }
    // (a step back first: a piece that falls at your feet is picked up at once, and this counts what lies)
    await world('(w) => { const e = w.enemies.find((x) => x.party === ' + rid + ' && x.cart), p = w.players[0]; p.x = e.x; p.y = e.y + 230; }');
    await page.evaluate('window.__dst.strike(' + rid + ', "carts")'); await sleep(800);
    const lying = () => world('(w) => w.pickups.filter((k) => k.kind === "load" && k.party === ' + rid + ' && !k.dead).reduce((n, k) => n + k.value, 0)');
    check((await lying()) === load, "A broken lock should spill the cart's whole load on the road, and no more (" + (await lying()) + ' of ' + load + ')');
    check(await page.evaluate("['load_0', 'load_1', 'load_2', 'load_3'].every((k) => window.__dst.painted(k))"), 'A piece of each good should have a picture');
    await shot('road-load-fallen'); await faultsNow('a cart broken open');
    // (the pack nearly full of ore: two crates go in, the third stays. The ore is walked over last)
    await world((w) => { w.players[0].pack.ironstone = 79; });
    const pieces = await world('(w) => w.pickups.filter((k) => k.kind === "load" && k.party === ' + rid + ').sort((a, b) => (a.good === 1) - (b.good === 1)).map((k) => k.id)');
    let walked = 0;
    for (const id of pieces) { await world('(w) => { const k = w.pickups.find((x) => x.id === ' + id + '), p = w.players[0]; if (k) { p.x = k.x; p.y = k.y; } }'); await sleep(160); if (++walked === 3) { await shot('road-loot-words'); await faultsNow('picking up a load: the words'); } }
    await shot('road-pack-full'); await faultsNow('a full pack: what stays on the road');
    const got = await world('(w) => { const p = w.players[0]; return { ore: p.pack.ironstone ?? 0, goods: ["wildmillet", "pinewood", "riverjade"].reduce((n, id) => n + (p.pack[id] ?? 0), 0), left: (w.overworld.parties.find((q) => q.id === ' + rid + ')?.cargo ?? []).reduce((a, b) => a + b, 0) }; }');
    check(got.ore === 99 && got.goods === 20 + 25 + 6 && got.left === 10 && (await lying()) === 10, 'What you pick up should come out of the cart unit for unit, and what your pack cannot hold should stay on the road, still the caravan\'s (' + JSON.stringify(got) + ')');
    check(/nobody guards it\. You have taken [\d,]+ gems' worth\.$/.test((await line()) ?? ''), 'The strip should say the haul (' + (await line()) + ')');
    await sleep(900); await shot('road-robbed'); await faultsNow('a cart robbed');
    await page.evaluate('window.__dst.enterPlace(' + band.from + ')'); await sleep(1200);
    if (away) { check(await world((w) => (w.overworld.wanted ?? []).length > 0), 'One got away to tell: there should be a price on your head'); await world((w) => { delete w.overworld.wanted; }); } // (and the world is left as the parts after this one expect it)
    else check(await world((w) => !(w.overworld.wanted ?? []).length), 'Nobody lived to tell: there should be no price on your head');

    // ---- A PATROL THAT WANTS YOU: it sees you on its road, comes after you and asks the price; the strip says so; paid there
    check((await page.evaluate('window.__dst.price(90)')) === 90, 'A price should be set with the law of the town you stand in');
    await world('(w) => { const o = w.overworld; o.parties = (o.parties ?? []).filter((p) => p.id !== ' + rid + '); w.players[0].gems = 987; }');
    const pid = await page.evaluate('window.__dst.coming("patrol", ' + band.from + ', ' + to2 + ', 8, 6)');
    check(pid > 0, 'A patrol should be staged under way on the road');
    await page.evaluate('window.__dst.onRoad(' + band.from + ', ' + to2 + ', 0)');
    for (let t = 0; t < 12000 && (await menuKind()) !== 'meet'; t += 200) { await sleep(200); if (t === 1400) { await shot('wanted-patrol-comes'); await faultsNow('a patrol that has seen you'); } }
    check((await menuKind()) === 'meet' && (await mine(pid)).asked, 'A patrol of a law that wants you should come after you and ask its price (' + JSON.stringify(await mine(pid)) + ')');
    await shot('wanted-patrol-asks'); await faultsNow('a patrol asks the price on your head');
    await key('e', 400); await sleep(900);
    check(/asks the price on your head: 90 gems\. Pay, fight, or turn back\.$/.test((await line()) ?? ''), 'The strip should say what the patrol asks (' + (await line()) + ')');
    await shot('wanted-patrol-strip'); await faultsNow('a patrol round you: the strip');
    await key('e', 400); await key('1', 500);
    check(await world((w) => !(w.overworld.wanted ?? []).length && w.players[0].gems === 987 - 90 && !w.players[0].menu), '[1] should pay the price to the patrol, and that law has no more quarrel with you');
    await sleep(1200); await shot('wanted-patrol-paid'); await faultsNow('the price paid to a patrol');
    await world('(w) => { const o = w.overworld; o.parties = (o.parties ?? []).filter((p) => p.id !== ' + pid + '); }');

    // ---- A PRICE ON YOUR HEAD: said as you arrive, on the map's card, a ledger shut, no carriage; paid at the Town Hall
    const town = await world((w) => (w.overworld.settlements.find((s) => !s.home && s.tier === 3 && s.hall) ?? w.overworld.settlements.find((s) => !s.home && s.tier >= 3 && s.hall)).node);
    await page.evaluate('window.__dst.enterPlace(' + town + ')'); await sleep(1200);
    const kinds = () => world((w) => H(w).props.map((q) => q.kind + (q.look ? ':' + q.look : '')).sort().join());
    const open = await kinds();
    // (a price under the one the watch draws on sight for, `ALARM.onSight`: this is the town of one who is wanted and left alone; the watch's challenge is part "spine")
    check((await page.evaluate('window.__dst.price(180)')) === 180, 'A price should be set with the law of the town you stand in');
    await world((w) => { w.players[0].gems = 5000; if (!(w.run.seen ?? []).includes(w.loc.nodeId)) (w.run.seen ??= []).push(w.loc.nodeId); });
    await page.evaluate('window.__dst.enterPlace(' + town + ')'); await sleep(900);
    check((await page.evaluate('window.__dst.notices()')).some((x) => /price of 180 gems on your head/.test(typeof x === 'string' ? x : x.text ?? '')), 'A price on your head should be said as you arrive where it is kept');
    await shot('wanted-arriving'); await faultsNow('arriving where you are wanted');
    await key('m', 500);
    const spot = (await spotsOf('map')).find((s) => s.what === 'map:' + town);
    check(spot, 'The town should be on your map');
    await click(spot.x, spot.y); await sleep(250); await shot('wanted-map-card'); await faultsNow("the map's card of a place where you are wanted");
    await key('m', 400);
    if (await world((w) => H(w).props.some((q) => q.kind === 'carriage'))) {
      await goTo('carriage'); await sleep(300); await key('e', 500);
      check((await page.evaluate('window.__dst.rides()')).length === 0, 'No carriage should carry somebody with a price on their head there');
      await shot('wanted-carriage'); await faultsNow('a carriage post, wanted'); await key('e', 300);
    }
    // (shops, boards, healers and inns are never shut)
    check((await kinds()) === open && await world((w) => H(w).props.some((q) => q.kind === 'board')), 'A town where you are wanted should have everything it had before: nothing of it is shut away');
    await goTo('board'); await sleep(300); await key('e', 500);
    check((await menuKind()) === 'market', 'A board should open for somebody who is wanted');
    await page.evaluate('window.__dst.marketTab(3)'); await sleep(300); await shot('market-word-of-the-roads'); await faultsNow("a market's word of the roads");
    await page.evaluate('window.__dst.marketTab(0)'); await key('e', 300);
    const toHall = () => world((w) => { const q = H(w).props.find((x) => x.kind === 'building' && (x.look === 'hall' || x.look === 'hallRuin')); const p = w.players[0]; p.menu = null; p.x = q.x; p.y = q.y + 48; });
    await toHall(); await sleep(300); await key('e', 500);
    check((await menuKind()) === 'hall', 'E at the Town Hall should open it');
    await shot('wanted-ledger-shut'); await faultsNow('a ledger shut by a price');
    await key('1', 500);
    check(await world((w) => w.players[0].gems === 5000 - 180 && !(w.overworld.wanted ?? []).length), '[1] at a shut ledger should pay the price');
    await shot('wanted-paid'); await faultsNow('the ledger, open again'); await key('e', 300);
    // a plain trade board has the same word, as its second tab
    const village = await world((w) => (w.overworld.settlements.find((s) => s.tier < 3 && (s.heard ?? []).length > 0 && !s.buildings.includes('market')) ?? { node: -1 }).node);
    if (village >= 0) {
      await page.evaluate('window.__dst.enterPlace(' + village + ')'); await sleep(1200);
      await goTo('board'); await sleep(300); await key('e', 500);
      await page.evaluate('window.__dst.marketTab(3)'); await sleep(300); await shot('board-word-of-the-roads'); await faultsNow("a trade board's word of the roads");
      await page.evaluate('window.__dst.marketTab(0)'); await key('e', 300);
    }

    // ---- the world as it was
    await world('(w) => { const p = w.players[0], o = w.overworld, was = ' + JSON.stringify(was) + '; p.gems = was.gems; p.pack = was.pack; p.menu = null; delete o.wanted; o.parties = (window.__parties ?? []).slice(); o.nodes.forEach((n, i) => { if (!was.camps[i]) n.camp = null; else if (n.camp) { delete n.camp.chest; } }); w.cheats.roads = true; }');
    await page.evaluate('window.__roadsOn = false');
    await page.evaluate('window.__dst.enterPlace(' + was.node + ')'); await sleep(1000);

    // ---- THE TEST ROOM'S TWO SCENES ON A ROAD (a world of their own; leaving goes to the title, and CONTINUE brings the journey back)
    await world((w) => { w.events.push({ type: 'save' }); }); await sleep(400);
    await mortal();
    await page.evaluate('window.__roadsOn = true'); // (a scene's people walk its road)
    await page.evaluate("window.__dst.testRoom('toll')"); await sleep(1800);
    check(await world((w) => w.test === 'toll' && w.loc.kind === 'land' && !w.players[0].menu && w.players[0].gems === 400), 'THE ROAD: A TOLL should begin on a real road of the test world, with nothing asked yet');
    { const m = (await musters())[0]; check(m && m.up === 5 && !m.out && m.peace, 'Its band should lie in the trees ahead, five strong (' + JSON.stringify(m) + ')'); }
    await shot('test-road-toll'); await faultsNow('the test room: a toll');
    const tb = await world((w) => { const p = w.overworld.parties[0]; return { camp: p.from, town: p.to, id: p.id }; });
    await walkOn(tb.town, tb.camp, 9); await sleep(900);
    check((await mine(tb.id)).out, 'The band should step out as you walk up the road');
    await shot('test-road-toll-steps-out'); await faultsNow('the test room: a toll, the band steps out');
    await walkOn(tb.town, tb.camp, 4); await sleep(500);
    check((await menuKind()) === 'meet' && await world((w) => w.players[0].gems === 400), 'THE ROAD: A TOLL should ask its toll when you are near');
    await shot('test-road-toll-asked'); await faultsNow('the test room: a toll, asked');
    await key('e', 400); await sleep(1500); await shot('test-road-toll-lines'); await faultsNow('the test room: a toll, its lines');
    await page.evaluate("window.__dst.testRoom('ambush')"); await sleep(1800);
    check(await world((w) => w.test === 'ambush' && w.loc.kind === 'land' && !w.players[0].menu), 'THE ROAD: AN AMBUSH should begin on a real road of the test world');
    { const m = (await musters())[0]; check(m && m.up === 5 && m.carts === 2 && m.peace && m.moving >= 5, 'Its caravan should be coming up the road: five guards and two carts, walking, at peace (' + JSON.stringify(m) + ')'); }
    await shot('test-road-ambush'); await faultsNow('the test room: an ambush');
    await sleep(9000); await shot('test-road-ambush-near'); await faultsNow('the test room: an ambush, the caravan near');
    { const m = (await musters())[0]; await page.evaluate('window.__dst.strike(' + m.party + ', "touch")'); await sleep(1500); await shot('test-road-ambush-steel'); await faultsNow('the test room: an ambush, steel drawn'); }
    await page.evaluate('window.__roadsOn = false');
    await key('Tab'); await sleep(300);
    await click(800, 618); await sleep(900);
    check((await scene()) === 'title', 'Leaving the test room should go to the title screen');
    await key('Enter', 1800);
    check((await scene()) === 'game' && await world((w) => !w.test && w.loc.kind === 'overworld'), 'CONTINUE after the test room should bring back the journey');
  } // (end of part "road")

  if (part('siege')) { // ====================================== part "siege" (DST_ONLY=siege): Phase 3, piece 3, a host at your gates
    const faultsNow = async (what) => { for (const x of await page.evaluate('[...window.__dst.textFaults(), ...(window.__dst.buttonFaults ? window.__dst.buttonFaults() : [])]')) faults.push(what + ': ' + x); };
    const home = await world((w) => { for (const q of w.players) q.menu = null; return w.overworld.home; });
    await page.evaluate('window.__dst.enterPlace(' + home + ')'); await sleep(1500);
    await god();
    // ---- THE INSPECTOR'S TWO BUTTONS: a claim needs a free settlement of your own (said), a host is sent on your home
    await key('Tab'); await click(128, 698); await sleep(300);
    check(await page.evaluate('window.__dst.inspect()'), 'WORLD INSPECTOR on the pause screen should open the inspector');
    await click(1189, 667); await sleep(250);
    check(await world((w) => !w.overworld.settlements.some((s) => s.claim)), 'SEND A CLAIM with no settlement of your own should lay no claim');
    await shot('inspector-send-claim'); await faultsNow('inspector, no claim to send');
    await click(1059, 667); await sleep(250);
    const host = await world((w) => { const o = w.overworld, p = (o.parties || []).find((q) => q.host), s = o.settlements.find((x) => x.home); return p && s && p.aim.id === s.id ? { left: p.left, day: o.day, name: s.name } : null; });
    check(host && Math.abs(host.left - host.day) < 0.02, 'SEND A HOST should put a host on the road to your home, setting out today');
    await shot('inspector-send-host'); await faultsNow('inspector, a host sent');
    await click(1152, 609); await sleep(200); await key('Tab', 400);
    // ---- TOLD IN RED: as you arrive anywhere, on the world map, in the ledger of the place it marches on
    await page.evaluate('window.__dst.enterPlace(' + home + ')'); await sleep(1300);
    await shot('siege-banner'); await faultsNow('a host on its way, the arrival banner');
    await key('m', 500); await shot('siege-map-line'); await faultsNow('a host on its way, the world map'); await key('m', 300);
    const hall = await world((w) => { const q = H(w).props.find((x) => x.kind === 'building' && x.look === 'hall'), p = w.players[0]; if (q) { p.x = q.x; p.y = q.y + 70; p.menu = { kind: 'hall', propId: q.id }; } return !!q; });
    if (hall) { await sleep(500); await shot('siege-hall-line'); await faultsNow('a host on its way, the ledger'); }
    await world((w) => { for (const q of w.players) q.menu = null; });
    // ---- THE OWNER'S GUARD: days asked for past the host's day stop ON it, and the battle is yours
    const cut = await page.evaluate('window.__dst.passTime(200)');
    check(cut === true, 'Days that go by past a host\'s day should stop on the day it reaches the gate');
    await sleep(1200);
    const b0 = await world((w) => (w.battle ? { total: w.battle.total, walls: w.battle.walls, militia: w.allies.filter((a) => a.post && !a.range).length, archers: w.allies.filter((a) => a.range).length, siege: !!w.overworld.settlements.find((s) => s.home).siege } : null));
    check(b0 && b0.siege && b0.total >= 8 && b0.militia >= 3 && b0.archers === b0.walls * 2, 'With the host at the gate and you in the place, the battle should begin: a host counted, the militia out, two archers a wall');
    await shot('siege-begins'); await faultsNow('the battle begins');
    // a wave comes in by the gate (not waited for: the gate's seconds are skipped)
    await world((w) => { const b = w.battle, p = w.players[0]; b.next = b.t; p.x = b.gx + (b.sx - b.gx) * 0.45; p.y = b.gy + (b.sy - b.gy) * 0.45; });
    await sleep(1800);
    check(await world((w) => w.enemies.filter((e) => e.host && !e.dead).length > 0 && w.battle.sent > 0), 'A wave of the host should come in by the gate');
    await shot('siege-wave'); await faultsNow('the battle, a wave');
    await sleep(2500); await shot('siege-fight'); await faultsNow('the battle, fought');
    // they hold the square, with nobody of yours in it: the count is said in red
    await world((w) => { const b = w.battle, p = w.players[0]; w.allies = w.allies.filter((a) => !a.post || a.range); for (const e of w.enemies) if (e.host) { e.x = b.sx + (e.id % 5 - 2) * 26; e.y = b.sy + (e.id % 3 - 1) * 26; } p.x = b.gx; p.y = b.gy; b.hold = 6; });
    await sleep(700);
    check(await world((w) => !!w.battle && w.battle.hold > 6), 'With the host in the square and no defender there, the count should run');
    await shot('siege-hold'); await faultsNow('the battle, the square held against you');
    // the host is broken: half of it down
    for (let i = 0; i < 40 && await world((w) => !!w.battle); i++) { await world((w) => { if (!w.battle) return; w.battle.hold = 0; w.enemies = w.enemies.filter((e) => !e.host); w.battle.next = w.battle.t; }); await sleep(350); }
    check(await world((w) => { const o = w.overworld, s = o.settlements.find((x) => x.home), f = [...o.chronicle].reverse().find((x) => x.what === 'held'); return !w.battle && !s.siege && !w.enemies.some((e) => e.host) && !w.allies.some((a) => a.post) && !!f && f.why && f.why.k === 'fought' && f.who.id === s.id; }), 'With half the host down the battle should end: the place held, told as fought, and nothing of the battle left');
    await sleep(1200); await shot('siege-held'); await faultsNow('the battle, won');
    // ---- A HOST ON THE REAL ROAD (the continuous world, piece 3; the owner's yes, N146): it marches as a column, at peace until it is struck; struck, it fights; half of it down, it breaks and runs
    // (no host of this part's first half is still on the roads: the one met here is the one sent here)
    await page.evaluate('window.__roadsOn = true'); await world((w) => { w.cheats.roads = false; const o = w.overworld; o.parties = (o.parties ?? []).filter((p) => !p.host); for (const s of o.settlements) delete s.claim; });
    const hr = await page.evaluate('window.__dst.hostOnRoad(7)');
    check(hr, 'A host should be sent on your home, and met on its road');
    await sleep(1600);
    const hm = async () => (await page.evaluate('window.__dst.musters()')).find((m) => m.party === hr.party) ?? null;
    // (whose it is, and for which crown it set out: a sender that changes sides while its host marches has no quarrel left, and nothing comes of that host)
    const sent = await world('(w) => { const p = w.overworld.parties.find((x) => x.id === ' + hr.party + '); return { of: p.of.id, k: p.host.k }; }');
    let h1 = await hm();
    // (a column set down where its road bends gets under way a few at a time: it is given some seconds to be marching)
    for (let n = 0; n < 12 && h1 && h1.moving < 6; n++) { await sleep(600); h1 = await hm(); }
    check(h1 && h1.host && h1.peace && h1.up >= Math.min(12, h1.host.total) - 1 && h1.moving >= 6, 'A host near you should be a marching column, at peace (' + JSON.stringify(h1) + ')');
    check((await page.evaluate('window.__dst.meetLine()')) === null, 'Nothing should be said of a host nobody has struck');
    await sleep(7500); await shot('host-road-column'); await faultsNow('a host on the road'); // (the place's big name has gone by then)
    // (one or two of its soldiers are cut down: all on the road but two are spared)
    check((await page.evaluate('window.__dst.strike(' + hr.party + ', "soldiers", ' + Math.max(0, h1.up - 2) + ')')) >= 1, 'A soldier of the host should be there to strike');
    await sleep(1400);
    h1 = await hm();
    check(h1 && !h1.peace && h1.fell >= 1, 'Struck, a host should fight (' + JSON.stringify(h1) + ')');
    if (!h1.broke) { const said = await page.evaluate('window.__dst.meetLine()'); check(/^THE HOST OF .+, ON THE ROAD: \d+ of \d+ still march\. They break when \d+ more are down/.test(said ?? ''), 'The strip should say how the host stands (' + said + ')'); }
    await shot('host-road-fight'); await faultsNow('a host struck on the road');
    for (let i = 0; i < 40; i++) { const m = await hm(); if (!m || m.broke) break; await page.evaluate('window.__dst.strike(' + hr.party + ', "soldiers", ' + Math.max(0, m.up - 2) + ')'); await sleep(450); }
    await sleep(700);
    { const end = await world('(w) => { const o = w.overworld, f = [...o.chronicle].reverse().find((x) => x.what === "held"); return { gone: !(o.parties ?? []).some((p) => p.id === ' + hr.party + '), told: (!!f && f.day >= Math.floor(o.day) - 1) || o.settlements.find((s) => s.id === ' + sent.of + ')?.faction !== ' + sent.k + ', free: !o.settlements.find((s) => s.home).siege, day: o.day, last: o.chronicle.slice(-3).map((x) => x.what + "@" + x.day) }; }');
      check(end.gone && end.told && end.free, 'Half of it down on the road, the host should break: off the roads, and the chronicle tells that the place held (unless its sender changed sides on the way) (' + JSON.stringify(end) + '; ' + JSON.stringify(await hm()) + '; ' + JSON.stringify((await page.evaluate('window.__dst.notices()')).slice(-4)) + ')'); }
    await shot('host-road-breaks'); await faultsNow('a host broken on the road');
    await sleep(2500);
    await world((w) => { w.cheats.roads = true; }); await page.evaluate('window.__roadsOn = false');
    await page.evaluate('window.__dst.enterPlace(' + home + ')'); await sleep(1300);
    // ---- THE TEST ROOM'S SCENE (a world of its own; leaving goes to the title, and CONTINUE brings the journey back)
    await world((w) => { w.events.push({ type: 'save' }); }); await sleep(400);
    await page.evaluate("window.__dst.testRoom('siege')"); await sleep(1800);
    check(await world((w) => w.test === 'siege' && w.loc.kind === 'overworld' && !!w.battle && w.battle.total === 20 && w.battle.sent === 0), 'THE SIEGE should begin with a host of twenty at the gate of a town');
    await shot('test-siege'); await faultsNow('the test room: the siege');
    await world((w) => { const b = w.battle, p = w.players[0]; b.next = b.t; p.x = b.gx + (b.sx - b.gx) * 0.45; p.y = b.gy + (b.sy - b.gy) * 0.45; });
    await sleep(2200); await shot('test-siege-wave'); await faultsNow('the test room: the siege, a wave');
    await mortal();
    await key('Tab'); await sleep(300);
    await click(800, 618); await sleep(900);
    check((await scene()) === 'title', 'Leaving the test room should go to the title screen');
    await key('Enter', 1800);
    check((await scene()) === 'game' && await world((w) => !w.test && w.loc.kind === 'overworld'), 'CONTINUE after the test room should bring back the journey');
  } // (end of part "siege")

  if (part('outlaw')) { // ===================================== part "outlaw" (DST_ONLY=outlaw): Phase 3, piece 5, an outlaw's camp
    const faultsNow = async (what) => { for (const x of await page.evaluate('[...window.__dst.textFaults(), ...(window.__dst.buttonFaults ? window.__dst.buttonFaults() : [])]')) faults.push(what + ': ' + x); };
    const atFire = () => world((w) => { const q = H(w).props.find((x) => x.kind === 'building' && (x.look === 'camp' || x.look === 'ruin')), p = w.players[0]; if (q) { p.menu = null; p.x = q.x; p.y = q.y + 48; } return !!q; });
    await world((w) => { for (const q of w.players) q.menu = null; });
    await god();
    // ---- a stronghold in the wilds, with a chest: walked into
    const node = await world((w) => {
      const o = w.overworld, free = (n) => !o.settlements.some((s) => s.node === n.id) && !n.mark && o.edges.some((e) => e.a === n.id || e.b === n.id);
      const n = o.nodes.find((x) => x.camp && free(x)) || o.nodes.find(free);
      n.camp = { since: o.day - 60 * 30, size: 70, name: (n.camp && n.camp.name) || 'Black Knife Hold', chest: [61, 13, 31, 5, 181] };
      for (const x of o.nodes) if (x.camp && x.camp.own) delete x.camp.own;
      w.cheats.roads = true;
      return n.id;
    });
    await page.evaluate('window.__dst.enterPlace(' + node + ')'); await sleep(1500);
    check(await world((w) => w.enemies.some((e) => (e.slot || 0) >= 1000)), 'A camp\'s bandits should stand round it');
    await atFire(); await sleep(500); await shot('outlaw-camp'); await faultsNow('a camp, its band standing');
    // ---- BEATEN: the fire asks
    await world((w) => { w.enemies = w.enemies.filter((e) => (e.slot || 0) < 1000); }); await sleep(900);
    check(await world('(w) => !!w.overworld.nodes[' + node + '].camp && !w.overworld.nodes[' + node + '].camp.own'), 'A beaten camp should stand until its fire is answered');
    await shot('outlaw-beaten'); await faultsNow('a camp beaten, the banner');
    await sleep(6500); await shot('outlaw-fire-prompt'); await faultsNow('a camp beaten, the prompt at its fire');
    await key('e', 500);
    check(await world((w) => w.players[0].menu && w.players[0].menu.kind === 'camp'), 'E at a beaten camp\'s fire should open its choice');
    await shot('outlaw-fire-choice'); await faultsNow('the fire: break it or keep it');
    // ---- KEPT
    await key('2', 900);
    check(await world('(w) => { const c = w.overworld.nodes[' + node + '].camp; return !!c && c.own === true && c.size === 35 && c.mine && c.mine[4] === 90 && c.chest[4] === 91 && w.allies.filter((a) => a.kind === "outlaw").length === 4; }'), 'Keeping a camp should make it yours: half its band, your share of its chest at the fire, the band sitting there');
    await shot('outlaw-kept'); await faultsNow('a camp kept, the banner');
    await sleep(6000); await shot('outlaw-camp-yours'); await faultsNow('your camp, its band at the fire');
    // ---- THE CHIEF'S SCREEN AT ITS FULLEST: a full share, prices on your head with every law, soldiers on their way
    await world('(w) => { const o = w.overworld, c = o.nodes[' + node + '].camp; c.mine = [9999, 9999, 9999, 9999, 99999]; c.size = 120; o.wanted = o.factions.map((f, id) => ({ by: { kind: "faction", id }, gems: 99999, day: o.day })).filter((x) => o.factions[x.by.id].capital !== null).slice(0, 3); for (const p of o.parties || []) if (p.kind === "band" && p.from === ' + node + ') c.watch = p.to; }');
    await key('Tab'); await click(128, 698); await sleep(300);
    await click(1059, 667); await sleep(250);
    check(await world('(w) => (w.overworld.parties || []).some((p) => p.host && p.host.c === "camp" && p.aim.kind === "place" && p.aim.id === ' + node + ')'), 'SEND A HOST, standing in a camp of your own, should send soldiers on it');
    await shot('outlaw-inspector-send'); await faultsNow('inspector, soldiers sent on your camp');
    await click(1152, 609); await sleep(200); await key('Tab', 400);
    await atFire(); await sleep(300); await key('e', 500);
    await shot('outlaw-fire-chief'); await faultsNow('the fire: the chief\'s screen at its fullest');
    const had = await world((w) => w.players[0].gems);
    await key('1', 400);
    check((await world((w) => w.players[0].gems)) - had === 99999, '[1] at your fire should hand you the gems that wait there');
    await key('3', 300); await shot('outlaw-fire-leave-asked'); await faultsNow('the fire: send the band away, asked twice');
    check(await world('(w) => !!w.overworld.nodes[' + node + '].camp'), 'SEND THE BAND AWAY should ask twice');
    await sleep(4300);
    await key('e', 300);
    // told on arrival and on the map
    await page.evaluate('window.__dst.enterPlace(' + node + ')'); await sleep(1300);
    await shot('outlaw-banner'); await faultsNow('soldiers on their way to your camp, the arrival banner');
    await key('m', 500); await shot('outlaw-map'); await faultsNow('soldiers on their way to your camp, the world map'); await key('m', 300);
    // ---- THE OWNER'S GUARD holds at a fire too: the days stop on the soldiers' day, and the battle is yours
    const cut = await page.evaluate('window.__dst.passTime(200)');
    check(cut === true, 'Days that go by past the soldiers\' day should stop on the day they reach your camp');
    await sleep(1200);
    check(await world((w) => !!w.battle && w.battle.camp === true && w.battle.militia >= 2), 'With the soldiers at your camp and you in it, the battle should begin at the fire, your band beside you');
    await shot('outlaw-battle-begins'); await faultsNow('the battle at the fire begins');
    await world((w) => { const b = w.battle, p = w.players[0]; b.next = b.t; p.x = b.gx + (b.sx - b.gx) * 0.5; p.y = b.gy + (b.sy - b.gy) * 0.5; });
    await sleep(2200); await shot('outlaw-battle-wave'); await faultsNow('the battle at the fire, a wave');
    for (let i = 0; i < 40 && await world((w) => !!w.battle); i++) { await world((w) => { if (!w.battle) return; w.battle.hold = 0; w.enemies = w.enemies.filter((e) => !e.host); w.battle.next = w.battle.t; }); await sleep(350); }
    check(await world('(w) => { const o = w.overworld, c = o.nodes[' + node + '].camp, f = [...o.chronicle].reverse().find((x) => x.what === "held"); return !w.battle && !!c && c.own && !c.siege && !!f && f.who.kind === "place" && f.who.id === ' + node + ' && w.allies.some((a) => a.kind === "outlaw"); }'), 'With half the soldiers down the camp should have held, and the chronicle should say so');
    await sleep(600); await shot('outlaw-battle-held'); await faultsNow('the battle at the fire, won');
    // ---- the band sent away, and nothing of it left for the parts that follow
    await sleep(6000);
    await atFire(); await sleep(300); await key('e', 400); await key('3', 300); await key('3', 600);
    check(await world('(w) => !w.overworld.nodes[' + node + '].camp && !w.allies.some((a) => a.kind === "outlaw")'), 'SEND THE BAND AWAY, pressed twice, should end the camp');
    await shot('outlaw-left'); await faultsNow('the band sent away');
    await world((w) => { delete w.overworld.wanted; w.cheats.roads = false; for (const q of w.players) q.menu = null; });
    await page.evaluate('window.__dst.enterPlace(' + (await world((w) => w.overworld.home)) + ')'); await sleep(1300);
    await mortal();
  } // (end of part "outlaw")

  if (part('floor')) { // ======================================== part "floor" (DST_ONLY=floor)
  // (the overworld part leaves you wearing a robe and boots from the shop; a robe found on the ground drops the old one)
  if (ALONE) { await page.evaluate('window.__dst.giveArmor("silk", 1, null)'); await page.evaluate('window.__dst.giveArmor("leather", 1, null)'); }
  // ---------------------------------------------------------------- into the tower: the first land, combat
  // the waystone at home leads to the Tower's own place (Phase 1, piece 4, step 2), and no time passes
  {
    const home = await world((w) => w.overworld.home), day = await world((w) => w.overworld.day);
    check(await world((w) => w.loc.kind === 'overworld' && w.loc.nodeId === w.overworld.home && !H(w).props.some((q) => q.kind === 'towerGate')), 'The floor part should begin at home, where there is no tower gate any more');
    await goTo('waystone'); await sleep(250); await shot('waystone-prompt'); await key('e'); await shot('waystone');
    check(await world((w) => w.players[0].menu?.kind === 'waystone'), 'E at the waystone should open it');
    await key('1', 1500); await shot('tower-place');
    check(await world((w) => w.loc.kind === 'overworld' && w.loc.nodeId !== w.overworld.home && H(w).def.title === 'The Tower' && H(w).props.some((q) => q.kind === 'towerGate')), 'The waystone should lead to the Tower\'s own place, where the gate stands');
    check((await world((w) => w.overworld.day)) - day < 0.2, 'Stepping through the waystone should take no time');
    // ...and back: the stone at the Tower leads home
    await goTo('waystone'); await sleep(250); await key('e'); await shot('waystone-home'); await key('1', 1500);
    check((await world((w) => w.loc.nodeId)) === home, 'The waystone at the Tower should lead home');
    await shot('home-by-waystone');
  }
  const gateFaults = async (what) => { for (const x of await page.evaluate('[...window.__dst.textFaults(), ...(window.__dst.buttonFaults ? window.__dst.buttonFaults() : [])]')) faults.push(what + ': ' + x); };
  await toGate(); await sleep(200); await key('e'); await shot('tower-gate'); await gateFaults('the Tower gate, with its law');
  // THE TOWER'S LAW (Phase 3, piece 4): it admits three. A party of four is barred, in red (the same cultivator stands in three more times, for a moment)
  await world((w) => { const p = w.players[0]; w.players.push(p, p, p); }); await sleep(300);
  await shot('tower-gate-barred'); await gateFaults('the Tower gate, barred to four');
  await key('1', 600);
  check(await world((w) => w.loc.kind === 'overworld'), 'The Tower should not admit four cultivators');
  await world((w) => { w.players.length = 1; }); await sleep(200);
  await key('1', 1500);
  check(await world((w) => w.loc.kind === 'tower' && w.loc.segment === 0 && w.loc.floor === 0 && H(w).def.level === 1), 'The tower gate did not lead to the first floor of the first land');
  // ---------------------------------------------------------------- V3 stage 1: the floor's key areas
  await shot('tower-arrive');
  // the slot machine takes the whole screen on a tower floor too: the map must not show through it (owner, 2026-12-22:
  // "The map isn't disappearing when I open the furnace". The machine's own part plays it in the overworld, which has no map)
  {
    const mapShown = () => page.evaluate('window.__dst.mapShown()');
    check(await mapShown(), 'A tower floor should show its map');
    check(await world((w) => H(w).props.some((q) => q.kind === 'furnace') && !!w.players[0].weapon), 'The first floor should have a furnace, and the hero a weapon');
    const was = await world((w) => [w.players[0].x, w.players[0].y]);
    await goTo('furnace'); await sleep(200); await key('e'); await sleep(200);
    check(await world((w) => w.players[0].menu?.kind === 'furnace'), 'E at a furnace on a tower floor should open the machine');
    await shot('machine-on-a-floor');
    check(!(await mapShown()), 'The map should not show through the slot machine');
    await page.evaluate(`(() => { const p = window.__dst.world().players[0]; p.menu = null; p.x = ${was[0]}; p.y = ${was[1]}; })()`); await sleep(250);
    check(await mapShown(), 'The map should come back when the machine is closed');
  }
  // (rich ground is not hidden but is not in the floor's list either: it is added on about one floor in two, as the rule
  // test "every floor gets every one of its areas" also allows. World 741059123 failed here, 2026-12-21)
  check(await world((w) => H(w).areas.length >= 6 && H(w).areas.filter((a) => !a.hidden && a.activity !== 'grove').length === H(w).def.areas.length), 'The floor should have every one of its key areas');
  check(await world((w) => H(w).tiles.includes(7)), 'The floor should have roads');
  await god();
  await toArea('clear'); await sleep(700); await shot('area-camp');
  check(await areaIs('clear', 'entered'), 'Walking into a camp should count as finding it');
  check(await world((w) => { const a = H(w).areas.find((q) => q.activity === 'clear'); return H(w).props.find((q) => q.id === a.chests[0]).locked === true; }), 'A camp\'s chest should be sealed while its enemies live');
  await emptyArea('clear'); await sleep(500); await shot('area-cleared');
  check(await areaIs('clear', 'cleared') && await world((w) => w.run.areas === 1), 'Emptying a camp should clear it');
  await world((w) => { const a = H(w).areas.find((q) => q.activity === 'clear'), c = H(w).props.find((q) => q.id === a.chests[0]), p = w.players[0]; w.pickups.length = 0; p.x = c.x; p.y = c.y + 48; });
  await sleep(200); await key('e', 500);
  check(await world((w) => { const a = H(w).areas.find((q) => q.activity === 'clear'); return H(w).props.find((q) => q.id === a.chests[0]).open === true; }), 'A cleared camp\'s chest should open');
  // V3 stage 2: gather what grows in the cleared camp, and see it in the pack
  await world((w) => { const a = H(w).areas.find((q) => q.activity === 'clear'), n = H(w).props.find((q) => q.kind === 'node' && q.area === a.id), p = w.players[0]; p.x = n.x; p.y = n.y + 20; });
  await sleep(400); await shot('gather-spot'); await key('e', 400); await shot('gathered');
  check(await world((w) => Object.values(w.players[0].pack).reduce((n, v) => n + v, 0) >= 1 && w.run.gathered >= 1), 'E at a gathering spot should put something in your pack');
  await key('Tab'); await key('c'); await shot('pause-pack');
  // the test rules on the pause screen: click one on, see it, click it off
  const purse = await world((w) => w.players[0].gems);
  await click(1158, 594); await click(1158, 620); await click(1158, 646); await click(1158, 698); await sleep(120); await shot('pause-test-rules');
  check(await world((w) => w.cheats.keep === true && w.cheats.enemyHp === 0.5 && w.cheats.loot === 1), 'The three test rule buttons should each change their rule');
  // the gems button gives its gems at each click (the purse is put back, so the rest of the play is as it was)
  check((await world((w) => w.players[0].gems)) === purse + 1000, 'The gems button on the pause screen should give 1000 gems');
  await world(`(w) => { w.players[0].gems = ${purse}; }`);
  await click(1158, 594); await click(1158, 620); await click(1158, 620); await click(1158, 620); await click(1158, 646); await click(1158, 646);
  check(await world((w) => !w.cheats.keep && w.cheats.enemyHp === 1 && w.cheats.loot === 0), 'The test rules should turn back to normal');
  await key('Tab');
  await toArea('ambush', 40); await sleep(700); await shot('area-ambush');
  check(await world((w) => { const a = H(w).areas.find((q) => q.activity === 'ambush'); return a.wave === 1 && w.enemies.some((e) => e.area === a.id); }), 'Walking up to the bait should spring the ambush');
  await emptyArea('ambush');
  await toArea('seal'); await sleep(600); await emptyArea('seal'); await sleep(500); await shot('area-shrine');
  check(await areaIs('seal', 'cleared'), 'Defeating a shrine\'s keepers should break its seal');
  await mortal();
  await world((w) => { const p = w.players[0]; p.x = H(w).spawn.x; p.y = H(w).spawn.y; p.maxHp = 100; p.hp = 100; });
  await sleep(300);
  await page.mouse.move(900, 200);
  await page.keyboard.down('d'); await page.mouse.down(); await sleep(600);
  await page.keyboard.press('Shift'); await sleep(60); await shot('dash');
  await sleep(500); await page.mouse.up(); await page.keyboard.up('d');
  await page.keyboard.press('Space'); await sleep(60); await shot('parry-ring');
  await sleep(600);
  // a pack to fight: shoot, then switch to fists, punch and kick
  await god();
  await nearPack(150);
  await page.mouse.move(640, 230); await page.mouse.down(); await sleep(2200); await shot('fight-ranged'); await page.mouse.up();
  await key('q', 400);
  check(await world((w) => w.players[0].weapon === null), 'Q should switch to bare fists when the second slot is empty');
  await nearPack(50);
  await page.mouse.down(); await sleep(250); await shot('fists'); await sleep(900); await page.mouse.up();
  await page.mouse.down({ button: 'right' }); await sleep(120); await shot('kick'); await sleep(500); await page.mouse.up({ button: 'right' });
  // a sword on the ground: look at it, pick it up, swing it
  // (on clear ground: where you arrive, with nothing else lying about, so E can only mean the sword)
  await world((w) => { const p = w.players[0]; p.x = H(w).spawn.x; p.y = H(w).spawn.y; w.pickups.length = 0; w.pickups.push({ id: 99001, kind: 'gear', x: p.x, y: p.y, vx: 0, vy: 0, value: 0, age: 1, dead: false, gear: { id: 99002, baseId: 'saber', rarity: 5, parts: [{ slot: 'blade', rarity: 5, land: null, traits: [{ id: 'lifesteal', tier: 5 }, null] }, { slot: 'hilt', rarity: 5, land: null, traits: [{ id: 'reach', tier: 3 }, null] }, { slot: 'handle', rarity: 5, land: null, traits: [null, null] }], rolls: { damage: 1.2, fireRate: 1, magSize: 1, reloadTime: 1.1 }, breakthroughs: 1, durability: 80, mag: 6, reserve: 0 } }); });
  await sleep(300); await shot('weapon-on-ground');
  // a tall card (six traits, one of them two lines long) with momentum and a parry chain running: it stands on the left, between
  // the lines under your health and the prompt (with both of those running, the last line may touch its top: the owner's
  // choice, knowing it) (handoff task 30, 2026-12-21). Then all put back.
  await world((w) => { const p = w.players[0], g = w.pickups.find((k) => k.id === 99001).gear; window.__groundBefore = { parts: JSON.stringify(g.parts), stacks: p.boostStacks, t: p.boostT, mult: p.parryMult, chain: p.parryChainT };
    ['lifesteal', 'beam', 'might', 'swift', 'insight', 'tempered'].forEach((id, i) => { g.parts[i % 3].traits[Math.floor(i / 3)] = { id, tier: 5 - (i % 3) }; }); p.boostStacks = 2; p.boostT = 4; p.parryMult = 2; p.parryChainT = 4;
    // and something to point at, straight to the left and off the screen: its pointer stands at the card's right edge,
    // not under the card (Fable's review of task 30)
    w.pickups.push({ id: 99005, kind: 'gear', x: p.x - 1200, y: p.y, vx: 0, vy: 0, value: 0, age: 1, dead: false, keep: true, gear: { ...g, id: 99006 } }); });
  await sleep(200); await shot('weapon-on-ground-tallest');
  await world((w) => { const p = w.players[0], b = window.__groundBefore; w.pickups.find((k) => k.id === 99001).gear.parts = JSON.parse(b.parts); p.boostStacks = b.stacks; p.boostT = b.t; p.parryMult = b.mult; p.parryChainT = b.chain;
    w.pickups.splice(w.pickups.findIndex((k) => k.id === 99005), 1); });
  await key('e');
  check(await world((w) => w.players[0].weapon?.baseId === 'saber' && w.players[0].offhand?.baseId === 'dart'), 'Picking up a weapon with an empty hand should keep both');
  await page.mouse.down(); await sleep(140); await shot('saber-swing'); await sleep(900); await page.mouse.up();
  // (a Radiant saber in the hands of a level 1 hero is a heavy weapon since 2026-12-22: a swing or two is all the strain bar holds. The hero is rested before going on)
  const rested = () => world((w) => { const p = w.players[0]; p.strain = 0; p.stunT = 0; p.stunKind = null; p.push = null; p.pushGo = null; p.price = null; p.pushes = 2; p.over = 0; });
  await rested();

  // ---------------------------------------------------------------- robes and boots: found on the ground, and their arts
  await world((w) => { const p = w.players[0]; w.pickups.push({ id: 99003, kind: 'armor', x: p.x, y: p.y, vx: 0, vy: 0, value: 0, age: 1, dead: false, armor: { id: 99004, slot: 'robe', baseId: 'battle', rarity: 6, roll: 1.2, stat: 'damage', statRoll: 1.1, art: 'frost', durability: 100 } }); });
  await sleep(300); await shot('robe-on-ground');
  await key('e');
  check(await world((w) => w.players[0].robe?.baseId === 'battle' && w.pickups.some((x) => x.armor && !x.dead)), 'Picking up a robe should put it on and drop the old one');
  await sleep(1200); await shot('battle-robe-on');
  // (in the spire's land a caster steps through the air as soon as you come near, out of the seal's ring: world
  // 109394123 failed here every time. So for this step their step is not ready, and the press comes at once.
  // Fable's review, 2026-12-20)
  await world((w) => { if (H(w).def.theme === 'spire') for (const e of w.enemies) if (!e.bossRoom) e.buffT = Math.max(e.buffT, 4); });
  await nearPack(70); await sleep(100); await key('g', 250); await shot('art-frost-seal');
  check(await world((w) => w.enemies.some((e) => e.frozenT > 0) && w.players[0].artCd > 0), 'Frost Seal did not freeze anything');
  await sleep(600); await shot('frozen');
  await page.evaluate('window.__dst.giveArmor("silk", 4, "fire")'); await world((w) => { w.players[0].artCd = 0; });
  const hpSum = () => world((w) => w.enemies.reduce((n, e) => n + e.hp, 0) + w.enemies.length * 1e6);
  let burned = false;
  // stand beside the nearest pack (trying each side, in case a wall is in the way) and let it go
  for (const dy of [70, -70, 40]) {
    await world((w) => { w.players[0].artCd = 0; w.players[0].strain = 0; }); // (rested each try: G at the strain limit starts a ring, not the art)
    await nearPack(dy); await sleep(150);
    const hp0 = await hpSum();
    await key('g', 120);
    if (!burned) await shot('art-fire-blast');
    if ((await hpSum()) < hp0) { burned = true; break; }
  }
  check(burned, 'Fire Blast did not burn anything');
  await page.evaluate('window.__dst.giveArmor("daoist", 2, "summon")'); await world((w) => { w.players[0].artCd = 0; w.players[0].strain = 0; });
  await nearPack(160); await sleep(300); await key('g', 900); await shot('art-bone-call');
  check(await world((w) => w.allies.length === 3), 'Bone Call did not raise three skeletons: ' + JSON.stringify(await world((w) => { const p = w.players[0]; return { allies: w.allies.length, strain: Math.round(p.strain), ring: !!p.push, stun: p.stunT, artCd: p.artCd, art: p.robe && p.robe.art, menu: p.menu && p.menu.kind }; })));
  await sleep(2500); await shot('skeletons-fighting');
  await page.evaluate('window.__dst.giveArmor("sandals", 3, "windstep")');
  await sleep(2500);
  await page.keyboard.down('d'); await key('Shift', 260); await key('Shift', 120); await page.keyboard.up('d');
  check(await world((w) => w.players[0].dashN === 0), 'Wind Step should give two dashes in a row');
  // seven kinds practised, from a beginner to a master, to see the proficiency list under the weapon cards
  // (put back afterwards, so the rest of the check plays as before)
  await world((w) => { const p = w.players[0]; window.__profBefore = { ...p.prof }; Object.assign(p.prof, { saber: 1400, sword: 400, spear: 160, daggers: 85, dart: 40, bow: 12, intent: 3 }); });
  await key('Tab'); await shot('pause-gear'); await key('c'); await key('c'); await key('c'); await shot('pause-controls'); await key('Tab');
  await world((w) => { w.players[0].prof = window.__profBefore; })

  // ---------------------------------------------------------------- the wiki (owner, archive N84, N105): the pause screen's sixth tab
  {
    // (a row below the list's edge is scrolled to first: THE WORLD has more pages than its list shows at once since Phase 2)
    const spot = async (what) => {
      let s;
      for (let i = 0; i < 30 && !s; i++) {
        s = (await page.evaluate('window.__dst.spots()')).find((q) => q.what === what);
        if (!s) { await page.mouse.move(400, 300); await page.mouse.wheel(0, 120); await sleep(80); }
      }
      check(s, `The wiki should draw "${what}"`); await click(s.x, s.y); await page.mouse.move(640, 700); await sleep(200);
    };
    const wiki = () => page.evaluate('window.__dst.wiki()');
    const land = await world((w) => H(w).def.theme);
    check(await world((w) => { const k = w.kept.wiki?.[0] ?? {}; return k['land:' + H(w).def.theme] === 1 && k['floor:' + H(w).def.tileset] === 1; }), 'Arriving on a floor should put its land and the floor in the wiki');
    check(await world((w) => Object.keys(w.kept.wiki?.[0] ?? {}).some((k) => k.startsWith('weapon:'))), 'The weapon you carry should be in the wiki within a second or two');
    // one kind of enemy killed often enough to know it in full, another only met (as a few floors of play would leave it)
    await page.evaluate(`(() => { const w = window.__dst.world(), k = w.kept.wiki[0]; window.__wikiWas = JSON.stringify(k);
      k['met:imp'] = 1; k['kill:imp'] = 15; k['met:hellhound'] = 1; k['kill:hellhound'] = 2; k['met:cultist'] = 1; })()`);
    await key('Tab'); for (let i = 0; i < 5; i++) await key('c', 120);
    check(await page.evaluate("window.__dst.pauseTab() === 'wiki'"), 'The pause screen should have a WIKI tab, the sixth');
    await page.mouse.move(640, 700); await sleep(200); await shot('wiki-as-found');
    check((await wiki()).section === 'enemies', 'The wiki should open on its first section');
    await spot('wiki:row:enemies:imp'); await shot('wiki-enemy-known');
    check((await wiki()).open === 'enemies:imp', 'A click on a row of the wiki should open that page');
    check(await world((w) => w.kept.wiki[0]['seen:enemies:imp'] === 4 && !w.kept.wiki[0]['seen:enemies:hellhound']), 'A page of the wiki that has been opened should be marked as read, and one that has not should stay NEW');
    await spot('wiki:row:enemies:hellhound'); await shot('wiki-enemy-part-known');
    await spot('wiki:row:enemies:witch'); await shot('wiki-enemy-unknown');
    await spot('wiki:row:enemies:imp'); await spot('wiki:link:lands:demons');
    const led = await wiki();
    check(led.section === 'lands' && led.open === 'lands:demons', 'A line of the wiki that names a land should lead to that land\'s page');
    await shot('wiki-link-followed');
    await spot('wiki:sec:lands'); await spot('wiki:row:lands:' + land); await shot('wiki-land-as-found');
    await spot('wiki:sec:gear'); await shot('wiki-gear-as-found');
    // KNOW ALL: every page as it reads when filled in, for the fullest pictures (nothing is written into what you know)
    const before = await world((w) => JSON.stringify(w.kept.wiki[0]));
    await spot('wiki:all');
    check(await world((w) => w.cheats.lore === true), 'KNOW ALL should be a test switch');
    for (const sec of ['enemies', 'lands', 'overworld', 'places', 'materials', 'gear', 'skills', 'elements']) { await spot('wiki:sec:' + sec); await shot('wiki-all-' + sec); }
    // the world outside the tower (Phase 1, piece 5): its longest pages
    await spot('wiki:sec:overworld');
    // (Phase 3: the roads, a price on your head, a host at your gates, the Tower's law; and a settlement of your own, whose claim now sends a host)
    for (const k of ['found', 'road', 'wanted', 'host', 'law']) { await spot('wiki:row:overworld:life:' + k); check((await wiki()).open === 'overworld:life:' + k, 'The wiki should open the page "' + k + '"'); await shot('wiki-all-world-' + k); await gateFaults('the wiki, the page "' + k + '"'); }
    await spot('wiki:row:overworld:ground:forest'); await shot('wiki-all-world-ground');
    await spot('wiki:row:overworld:tier:3'); await shot('wiki-all-world-town');
    await page.mouse.move(400, 300); for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, 200); await sleep(60); } await sleep(200);
    await spot('wiki:row:overworld:camp'); await shot('wiki-all-world-camp');
    await spot('wiki:sec:lands'); await spot('wiki:row:lands:demons'); await shot('wiki-all-land-five-floors');
    await spot('wiki:row:lands:undead'); await shot('wiki-all-land-two-elements');
    await spot('wiki:sec:places'); await spot('wiki:row:places:trial'); await shot('wiki-all-place-puzzle-room'); // (the longest page of the places)
    await spot('wiki:row:places:hideout'); await shot('wiki-all-place-hidden-market');
    await spot('wiki:sec:enemies'); await page.mouse.move(400, 300); for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, 200); await sleep(60); } await sleep(200);
    const rows = (await page.evaluate('window.__dst.spots()')).filter((q) => q.what.startsWith('wiki:row:'));
    check(rows.length > 5 && !rows.some((q) => q.what === 'wiki:row:enemies:imp'), 'The mouse wheel should scroll the wiki\'s list of pages');
    const ruler = rows.find((q) => /king|archmage|warlord|queen|matriarch/i.test(q.what)) ?? rows[rows.length - 1];
    await click(ruler.x, ruler.y); await page.mouse.move(640, 700); await sleep(200); await shot('wiki-all-enemy-scrolled');
    await spot('wiki:sec:materials'); await page.mouse.move(400, 300); for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, 200); await sleep(60); } await sleep(200);
    const mats = (await page.evaluate('window.__dst.spots()')).filter((q) => q.what.startsWith('wiki:row:'));
    await click(mats[mats.length - 1].x, mats[mats.length - 1].y); await page.mouse.move(640, 700); await sleep(200); await shot('wiki-all-material-last');
    check(await world((w) => JSON.stringify(w.kept.wiki[0])) === before, 'KNOW ALL should write nothing into what you know');
    await spot('wiki:all');
    check(await world((w) => !w.cheats.lore), 'KNOW ALL should switch off again');
    await page.evaluate(`(() => { const w = window.__dst.world(); w.kept.wiki[0] = JSON.parse(window.__wikiWas); })()`);
    await key('c', 120); // (round to YOUR GEAR again)
    check(await page.evaluate("window.__dst.pauseTab() === 'gear'"), 'C from the WIKI tab should come back to YOUR GEAR');
    await key('Tab');
  }

  // ---------------------------------------------------------------- chests and champions
  await page.evaluate(`(() => { const w = window.__dst.world(), p = w.players[0], f = H(w); const c = f.props.find((x) => x.kind === 'chest' && x.area === undefined);
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const tx = Math.floor(c.x / 48) + dx, ty = Math.floor(c.y / 48) + dy; if (f.tiles[ty * f.w + tx] === 0) { p.x = (tx + 0.5) * 48; p.y = (ty + 0.5) * 48; break; } } })()`);
  await sleep(400); await shot('chest'); await key('e', 500); await shot('chest-open');
  check(await world((w) => w.run.chests === 2 && H(w).props.some((x) => x.kind === 'chest' && x.area === undefined && x.open)), 'The chest did not open');
  check(await world((w) => { const n = w.enemies.filter((e) => e.champion).length; return n >= 1; }), 'Every floor should have a champion, in its arena');
  await world((w) => { const e = w.enemies.find((x) => x.champion); const p = w.players[0]; p.x = e.x; p.y = e.y + 170; });
  await page.mouse.move(640, 230); await sleep(900); await shot('champion');
  await page.mouse.down(); await sleep(1500); await page.mouse.up();
  // the arena's champion holds the key to the vault
  check(await world((w) => { const a = H(w).areas.find((q) => q.activity === 'vault'); return !a.doorOpen; }), 'The vault should start shut');
  await toArea('elite', 110); await sleep(600); await shot('area-arena');
  await emptyArea('elite'); await sleep(400);
  check(await world((w) => H(w).keys === 1), 'The arena\'s champion should leave the vault key');
  await world((w) => { const a = H(w).areas.find((q) => q.activity === 'vault'), i = a.door[1], p = w.players[0]; p.x = (i % H(w).w + 0.5) * 48; p.y = (Math.floor(i / H(w).w) + 1.6) * 48; });
  await sleep(600); await shot('area-vault');
  check(await world((w) => H(w).areas.find((q) => q.activity === 'vault').doorOpen && H(w).keys === 0), 'Bringing the key to the vault should open it');
  } // (end of part "floor")

  if (part('stage2')) { // ======================================= part "stage2" (DST_ONLY=stage2)
  if (ALONE) await god(); // (the floor part leaves you unable to die)
  // ---------------------------------------------------------------- the hidden market: a smith and a merchant on about one floor in three
  {
    let found = false;
    for (let s = 0; s < 5 && !found; s++) for (let f = 0; f < 4 && !found; f++) {
      await page.evaluate(`window.__dst.enterTower(${s}, ${f})`); await sleep(400);
      found = await world((w) => H(w).areas.some((a) => a.activity === 'haven'));
    }
    if (!found) console.log('(this world hides no market on its first four floors of any land: about one world in five hundred. Not checked this time.)');
    else {
      await god(); await sleep(600);
      check(await world((w) => { const a = H(w).areas.find((q) => q.activity === 'haven'); return a.hidden && a.state === 'untouched' && H(w).stock.length === 3; }), 'A hidden market should start unfound, with three things for sale');
      await shot('hidden-market-somewhere');
      await world((w) => { for (const e of w.enemies) if (!e.bossRoom) e.dead = true; const p = w.players[0]; p.gems = 100000; p.weapon.durability = 30; });
      await goTo('towerSmith'); await sleep(900); await shot('hidden-market-found');
      check(await world((w) => H(w).areas.find((q) => q.activity === 'haven').state === 'entered'), 'Walking into the hidden market should find it');
      await key('e'); await pastTalk(); await shot('hidden-smith');
      check(await world((w) => w.players[0].menu?.kind === 'smith'), 'E beside the hidden smith should open the smith');
      await key('1');
      check(await world((w) => w.players[0].weapon.durability === 100 && w.players[0].gems < 100000), 'The hidden smith did not repair');
      await key('e');
      await goTo('towerShop'); await sleep(300); await key('e'); await page.mouse.move(600, 300); await sleep(200); await shot('hidden-merchant');
      check(await world((w) => w.players[0].menu?.kind === 'merchant'), 'E beside the hidden merchant should open their wares');
      await key('1');
      check(await world((w) => H(w).stock.length === 2), 'Buying from the hidden merchant did not work');
      await key('e'); await sleep(300); await shot('hidden-market-bought');
      await key('Tab'); await sleep(200); await key('Tab');
    }
    await page.evaluate('window.__dst.enterTower(0, 0)'); await sleep(900);
  }
  {
    // V3 stage 2: the way back down. Up a floor, step off the pad, come back, press E.
    // (the search for a hidden market, above, may have walked higher in this land than its second floor: the climb is
    // forgotten first, so that "the floor you had reached" is the one this part walks to. Found 2026-12-23, world 897713123.)
    await world((w) => { w.run.reach = null; });
    await page.evaluate('window.__dst.enterTower(0, 1)'); await sleep(900);
    await key('e', 300);
    check(await world((w) => w.loc.floor === 1), 'The pad you arrive on should do nothing until you step away from it');
    await world((w) => { const p = w.players[0]; w.enemies = w.enemies.filter((e) => e.bossRoom); p.y -= 220; });
    await sleep(300);
    await world((w) => { const p = w.players[0], q = H(w).props.find((x) => x.kind === 'arrival'); p.x = q.x; p.y = q.y - 40; });
    await sleep(400); await shot('way-down-prompt'); await key('e', 400); await shot('way-back-menu');
    check(await world((w) => w.players[0].menu?.kind === 'way' && w.loc.floor === 1), 'E at the pad should open the way back: down a floor, or out to the overworld');
    await key('1', 900); await shot('way-down-arrived');
    check(await world((w) => w.loc.floor === 0 && H(w).again === true && H(w).props.filter((q) => q.kind === 'chest').every((q) => q.open)), '[1] at the pad should lead to the floor below, with its chests already empty');
    // out to the overworld from a land's first floor (owner, 2026-12-22, archive N100), and back by the tower gate to the floor reached
    const yearWas = await world((w) => w.run.year);
    await world((w) => { const p = w.players[0]; w.enemies = w.enemies.filter((e) => e.bossRoom); p.y -= 220; });
    await sleep(300);
    await world((w) => { const p = w.players[0], q = H(w).props.find((x) => x.kind === 'arrival'); p.x = q.x; p.y = q.y - 40; });
    await sleep(400); await shot('way-out-prompt'); await key('e', 400); await shot('way-back-menu-first-floor');
    await key('1', 500);
    check(await world((w) => w.loc.kind === 'tower' && w.loc.floor === 0), 'On a land\'s first floor [1] should do nothing: nothing lies below');
    await key('2', 1500); await shot('way-out-overworld');
    check(await world((w) => w.loc.kind === 'overworld' && w.run.reach && w.run.reach.floor === 1 && w.run.segmentsCleared === 0), '[2] at the pad should lead out to the overworld, and how far you climbed should be kept');
    check((await world((w) => w.run.year)) === yearWas, 'No time should pass when you leave a land part way');
    check(await world((w) => H(w).def.title === 'The Tower'), 'Out by the pad you should stand at the Tower, before its gate');
    await toGate(); await sleep(300); await shot('tower-gate-return-prompt'); await key('e'); await shot('tower-gate-return'); await key('1', 1500);
    check(await world((w) => w.loc.kind === 'tower' && w.loc.segment === 0 && w.loc.floor === 1 && !H(w).again), 'The tower gate should lead back to the floor you had reached');
    await page.evaluate('window.__dst.enterTower(0, 0)'); await sleep(900);
    check(await world((w) => w.loc.floor === 0 && H(w).again === true), 'Back on the first floor, as a floor walked back down to');
    // V3 stage 2: monster blood. Drink the last potion of this land from the belt, become its true monster, press V.
    const land = await world((w) => H(w).def.theme);
    await world((w) => {
      const p = w.players[0], theme = H(w).def.theme, n = w.run.order.length && H(w) && Object.keys(p).length ? 0 : 0;
      const floors = (theme === 'demons' || theme === 'spire') ? 5 : 4;
      p.blood = { [theme]: Array.from({ length: floors - 1 }, (_, i) => i) };
      const id = 'blood_' + theme + '_' + (floors - 1);
      p.pack = { ...p.pack, [id]: 1 }; p.belt = [id, null, null]; p.beltCd = 0; w.enemies = [];
      return n;
    });
    await sleep(300); await shot('blood-on-belt'); await key('1', 900); await shot('true-monster');
    check(await world((w) => w.players[0].form === H(w).def.theme), `Drinking the last ${land} potion should make you its true monster`);
    await key('Tab'); await key('c'); await shot('pause-true-monster'); await key('Tab');
    await key('v', 500); await shot('transformed');
    check(await world((w) => w.players[0].formT > 0), 'V should transform a true monster');
    // The weapon's skill (owner, 2026-12-21, archive N73): its parts carry it, and C uses it with no proficiency at all
    // (with strain switched off for this one press: the weapon in your hands is whatever this world dropped, and a heavy one with
    // the skill on all three parts can cost more strain than you have, so that C opens the ring of a push instead. That failed the
    // check in world 540197123, 2026-12-23, with a Radiant Great Saber at level 7. Strain has a part of its own.)
    await world((w) => { const p = w.players[0]; w.cheats.calm = true; delete p.prof[p.weapon.baseId]; p.skillRest = {}; for (const q of p.weapon.parts) q.skill = { id: p.weapon.baseId }; });
    await sleep(200); await key('c', 250); await shot('weapon-skill');
    await world((w) => { w.cheats.calm = false; });
    check(await world((w) => { const p = w.players[0]; return p.skillRest[p.weapon.baseId] > 0 && (p.practice['skill:' + p.weapon.baseId] ?? 0) > 0; }), 'C should use the skill the parts of the weapon in your hands carry, with no proficiency, and that should be practice');
    // One kind of blood at a time (owner, 2026-12-19): another land's potion asks first, the same key again drinks it
    const other = land === 'undead' ? 'swamp' : 'undead';
    await world(`(w) => { const p = w.players[0], id = 'blood_${other}_0'; p.pack = { ...p.pack, [id]: 1 }; p.belt = [id, null, null]; p.beltCd = 0; }`);
    await key('1', 700); await shot('blood-ask');
    check(await world((w) => w.players[0].form === H(w).def.theme && !!w.players[0].bloodAsk), 'A potion of another land should ask before it ends your blood');
    await world((w) => { w.players[0].beltCd = 0; }); await key('1', 700); await shot('blood-switched');
    check(await world(`(w) => { const p = w.players[0]; return p.form === null && Object.keys(p.blood).join() === '${other}'; }`), 'Pressing again should drink it and end the old blood');
    await world((w) => { const p = w.players[0]; p.blood = {}; p.form = null; p.formT = 0; p.formCd = 0; p.maxHp = 100000; p.hp = 100000; });
    // Twin Daggers held down: the strain bar fills, and at its end the blades wait (their stamina bar became strain, 2026-12-21)
    await world((w) => { const p = w.players[0]; window.__weaponBefore = p.weapon; p.weapon = { ...p.weapon, id: p.weapon.id + 100000, baseId: 'daggers' }; p.strain = 0; });
    await page.mouse.move(900, 360); await sleep(300); await page.mouse.down(); await sleep(1500); await shot('daggers-strain');
    let atLimit = false;
    for (let i = 0; i < 120 && !atLimit; i++) { await sleep(100); atLimit = await world((w) => w.players[0].maxedT > 0); }
    await shot('daggers-at-limit');
    check(atLimit, 'Holding attack with Twin Daggers should take your strain to its limit');
    check(await world((w) => { const p = w.players[0]; return p.push === null && p.stunT === 0 && p.pushes === 2; }), 'Holding a key at your limit should never start a push');
    await page.mouse.up(); await world((w) => { const p = w.players[0]; p.weapon = window.__weaponBefore; p.strain = 0; });
    // Puzzle rooms (owner, 2026-12-19): find one of each puzzle in this world, look at it, and solve it.
    await god();
    const trial = (fn) => world(`(w) => { const f = H(w), a = f.areas.find((x) => x.activity === 'trial'), t = a.trial, p = w.players[0]; const q = (id) => f.props.find((x) => x.id === id); return (${fn})(w, f, a, t, p, q); }`);
    const atDoor = () => trial((w, f, a, t, p) => { const i = a.door[1]; p.x = ((i % f.w) + 0.5) * 48; p.y = (Math.floor(i / f.w) + 2.5) * 48; });
    // fruit on the scenery (handoff task 11, 2026-12-20): in every land, a piece holding fruit shows it, and a kick
    // knocks it down and leaves it bare
    for (const theme of ['demons', 'undead', 'swamp', 'spiders', 'spire']) {
      const seg = await world(`(w) => w.run.order.findIndex((i) => ['demons', 'undead', 'swamp', 'spiders', 'spire'][i] === '${theme}')`);
      await page.evaluate(`window.__dst.enterTower(${seg}, 0)`); await sleep(700);
      const tree = await world((w) => {
        const all = H(w).props.filter((q) => q.kind === 'decor');
        const t = all.find((q) => q.fruit && !all.some((o) => o !== q && Math.hypot(o.x - q.x, o.y - q.y) < 100));
        if (!t) return null;
        w.enemies = w.enemies.filter((e) => e.bossRoom);
        // (beside it, not in front: standing in front, the player hides the tree in the picture)
        const p = w.players[0]; p.x = t.x + 56; p.y = t.y + 4; p.kickCd = 0;
        return t.id;
      });
      check(tree !== null, `No piece of scenery with fruit on it in the ${theme} land's first floor`);
      const things = (w) => w.pickups.filter((k) => k.kind === 'res').length + Object.values(w.players[0].pack).reduce((a, b) => a + b, 0);
      const before = await world(things);
      await page.mouse.move(520, 350); await sleep(500); await shot(`fruit-${theme}`);
      await page.keyboard.down('f'); await sleep(150); await page.keyboard.up('f'); await sleep(600); await shot(`fruit-${theme}-kicked`);
      check(await world(`(w) => { const t = H(w).props.find((q) => q.id === ${tree}); return t.open && !t.fruit; }`), `A kick should knock the fruit off the ${theme} land's scenery`);
      check(await world(things) > before, `The ${theme} land's fruit should fall when kicked`);
    }
    // awareness (handoff task 12, 2026-12-20): hold Z standing still and the view pulls out, further at a higher level;
    // the HUD, the map and the words on screen stay the same size; moving brings the view back
    {
      const aware = () => page.evaluate('window.__dst.aware()');
      const level = await world((w) => w.players[0].level);
      const stand = async (seg, fl, mid) => {
        await page.evaluate(`window.__dst.enterTower(${seg}, ${fl})`); await sleep(700);
        await world(`(w) => { w.enemies = w.enemies.filter((e) => e.bossRoom); const p = w.players[0]; ${mid ? 'const a = H(w).areas.find((x) => !x.hidden); p.x = a.x; p.y = a.y;' : ''} }`);
        await page.mouse.move(640, 360); await sleep(600);
      };
      const hold = async (name) => { await page.keyboard.down('z'); await sleep(1200); await shot(name); const z = await aware(); await page.keyboard.up('z'); await sleep(400); return z; };
      // in the open: the first land's first floor
      await stand(0, 0, false);
      await shot('awareness-off');
      check(await aware() === 1, 'The view should not be pulled out before Z is held');
      await world((w) => { w.players[0].level = 1; });
      const z1 = await hold('awareness-level1');
      await world((w) => { w.players[0].level = 30; });
      const z30 = await hold('awareness-level30');
      check(z1 > 1.1 && z1 < 1.2, `Awareness at level 1 should show about 15% more, not ${z1}`);
      check(z30 > 1.95 && z30 <= 2, `Awareness at level 30 should show twice as far, not ${z30}`);
      // in a room: a floor made of rooms, in the middle of one of its areas
      const roomy = await world((w) => w.run.order.findIndex((i) => i === 0)); // (the Demon Lands' third floor is made of rooms)
      await stand(roomy, 2, true);
      const zr = await hold('awareness-room');
      check(zr > 1.95, 'Awareness should work in a room too');
      // moving brings it back at once, even with Z still held
      await page.keyboard.down('z'); await sleep(1000); await page.keyboard.down('d'); await sleep(300);
      const moving = await aware(); await page.keyboard.up('d'); await page.keyboard.up('z');
      check(moving < 1.05, `Moving should bring the view back, not leave it at ${moving}`);
      // the screen still shakes and flashes as one (Fable's review, 2026-12-20): the HUD's camera takes the world
      // camera's jolt every frame, with the view as normal and with it pulled out; and a flash is one wash over
      // everything (the HUD camera's), not one from each camera
      const asOne = async (what) => {
        await page.evaluate('window.__dst.jolt()');
        let seen = 0;
        for (let i = 0; i < 5; i++) {
          await sleep(70);
          const c = await page.evaluate('window.__dst.cams()');
          if (!c.shaking[0]) continue;
          check(c.shaking[1], `${what}: the HUD should shake while the world does`);
          check(Math.abs(c.jolt[0][0] - c.jolt[1][0]) < 0.01 && Math.abs(c.jolt[0][1] - c.jolt[1][1]) < 0.01, `${what}: the HUD and the world should shake together, not ${JSON.stringify(c.jolt)}`);
          check(!c.flashing[0] && c.flashing[1], `${what}: a flash should be drawn once, by the HUD's camera`);
          if (c.jolt[0][0] !== 0 || c.jolt[0][1] !== 0) seen++;
        }
        check(seen >= 2, `${what}: the screen should have been seen shaking`);
        await sleep(500);
      };
      await sleep(400);
      await asOne('View as normal');
      await page.keyboard.down('z'); await sleep(1200);
      check(await aware() > 1.9, 'The view should be pulled out for the shake check');
      await asOne('View pulled out');
      await page.keyboard.up('z'); await sleep(400);
      await world(`(w) => { w.players[0].level = ${level}; }`);
    }
    // rich ground (handoff task 13, 2026-12-20): about one floor in two; stand at its edge to see its guards and its six
    // spots, then clear it and gather one
    {
      const seed = await world((w) => w.run.seed);
      const find = `(() => { const w = window.__dst.world(); for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < 3; fl++) { w.run.reach = null; window.__dst.enterTower(s, fl); if (H(w).areas.some((a) => a.activity === 'grove')) return true; } return false; })()`;
      let have = await page.evaluate(find);
      for (let s = 1; s < 40 && !have; s++) { await world(`(w) => { w.run.seed = ${s}; }`); have = await page.evaluate(find); }
      check(have, 'No floor with rich ground could be found');
      await sleep(700);
      await world((w) => { const g = H(w).areas.find((a) => a.activity === 'grove'); const p = w.players[0]; p.x = g.x; p.y = (g.ty + g.h + 2) * 48; p.invuln = 8; w.enemies = w.enemies.filter((e) => e.bossRoom || e.area === g.id); for (const e of w.enemies) e.angry = false; });
      await page.mouse.move(640, 200); await sleep(500); await shot('grove');
      check(await world((w) => { const g = H(w).areas.find((a) => a.activity === 'grove'); return w.enemies.filter((e) => e.area === g.id).length >= 5 && H(w).props.filter((q) => q.kind === 'node' && q.area === g.id).length === 6; }), 'Rich ground should have its guards and six gathering spots');
      await world((w) => { const g = H(w).areas.find((a) => a.activity === 'grove'); for (const e of w.enemies) if (e.area === g.id) e.dead = true; const n = H(w).props.find((q) => q.kind === 'node' && q.area === g.id); const p = w.players[0]; p.x = n.x; p.y = n.y + 40; });
      await sleep(5000); // (after the "CLEARED" banner)
      const before = await world((w) => Object.values(w.players[0].pack).reduce((a, b) => a + b, 0));
      await key('e', 600); await shot('grove-cleared');
      check(await world((w) => H(w).areas.find((a) => a.activity === 'grove').state === 'cleared'), 'Rich ground should count as cleared once its guards fall');
      check(await world((w) => Object.values(w.players[0].pack).reduce((a, b) => a + b, 0)) > before, 'A gathering spot in rich ground should give the floor\'s find');
      await world(`(w) => { w.run.seed = ${seed}; }`);
    }
    // the lines under the map (handoff task 7, 2026-12-20): a floor with both a hidden market and a puzzle room shows
    // the legend and two hint lines; none of them may run off the screen or into each other
    {
      const seed = await world((w) => w.run.seed);
      const both = `(() => { const w = window.__dst.world(); for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < 3; fl++) { w.run.reach = null; window.__dst.enterTower(s, fl); if (H(w).def.kind === 'fight' && H(w).areas.some((a) => a.activity === 'haven') && H(w).areas.some((a) => a.activity === 'trial')) return true; } return false; })()`;
      let have = await page.evaluate(both);
      for (let s = 1; s < 40 && !have; s++) { await world(`(w) => { w.run.seed = ${s}; }`); have = await page.evaluate(both); }
      check(have, 'No floor with both a hidden market and a puzzle room could be found');
      await sleep(900); await world((w) => { w.enemies = w.enemies.filter((e) => e.bossRoom); }); await sleep(400);
      await shot('map-hints');
      await world(`(w) => { w.run.seed = ${seed}; }`);
    }
    let puzzles = 0;
    for (const kind of ['braziers', 'chimes', 'runes', 'stone']) {
      // (if this world has none of this kind, borrow another world's floors for a moment: only the seed changes)
      const seed = await world((w) => w.run.seed);
      let have = await page.evaluate(`window.__dst.findTrial('${kind}')`);
      for (let s = 1; s < 40 && !have; s++) { await world(`(w) => { w.run.seed = ${s}; }`); have = await page.evaluate(`window.__dst.findTrial('${kind}')`); }
      check(have, `No ${kind} chamber could be found`);
      puzzles++;
      await sleep(900);
      await world((w) => { w.enemies = w.enemies.filter((e) => e.bossRoom); });
      check(await trial((w, f, a, t) => !t.solved && !a.doorOpen && a.door.every((i) => f.tiles[i] === 5)), `The ${kind} chamber should start sealed`);
      await atDoor(); await page.mouse.move(640, 200); await sleep(kind === 'chimes' ? 1500 : 600); await shot(`sealed-${kind}`);
      if (kind === 'braziers') {
        const n = await trial((w, f, a, t) => t.pieces.length);
        for (let i = 0; i < n; i++) {
          await trial(`(w, f, a, t, p, q) => { const b = q(t.pieces[${i}]); p.x = b.x; p.y = b.y + 48; }`);
          await sleep(250); if (i === 0) await shot('brazier-unlit'); await key('e', 350); if (i === 0) await shot('brazier-lit');
        }
      } else if (kind === 'chimes') {
        await sleep(2500);
        const seq = await trial((w, f, a, t) => t.seq);
        for (const s of seq) { await trial(`(w, f, a, t, p, q) => { const b = q(t.pieces[${s}]); p.x = b.x; p.y = b.y + 48; }`); await sleep(250); await key('e', 350); }
      } else if (kind === 'runes') {
        // (step off the tiles first: walking up to the door crossed them)
        await trial((w, f, a, t, p, q) => { const b = q(t.pieces[7]); p.x = b.x; p.y = b.y + 72; }); await sleep(250);
        const presses = await trial((w, f, a, t, p, q) => {
          const mask = (i) => { const r = Math.floor(i / 3), c = i % 3; let m = 1 << i; if (r > 0) m |= 1 << (i - 3); if (r < 2) m |= 1 << (i + 3); if (c > 0) m |= 1 << (i - 1); if (c < 2) m |= 1 << (i + 1); return m; };
          const start = t.pieces.reduce((m, id, i) => m | ((q(id).open ? 1 : 0) << i), 0);
          for (let set = 0; set < 512; set++) { let s = start; for (let i = 0; i < 9; i++) if (set & (1 << i)) s ^= mask(i); if (s === 511) return [...Array(9).keys()].filter((i) => set & (1 << i)); }
          return [];
        });
        for (const i of presses) {
          await trial(`(w, f, a, t, p, q) => { const b = q(t.pieces[${i}]); p.x = b.x; p.y = b.y; }`); await sleep(250);
          await trial((w, f, a, t, p, q) => { const b = q(t.pieces[7]); p.x = b.x; p.y = b.y + 72; }); await sleep(250);
        }
      } else {
        for (const [dx, dy] of [[0, -1], [-1, 0], [0, 1], [1, 0]]) {
          await trial(`(w, f, a, t, p, q) => { const b = q(t.stone); p.x = b.x - ${dx} * 48; p.y = b.y - ${dy} * 48; }`);
          await sleep(250); await key('e', 900);
          if (dy === -1) await shot('stone-sliding');
        }
      }
      await sleep(400);
      check(await trial((w, f, a, t) => t.solved && a.doorOpen && w.enemies.filter((e) => e.area === a.id && e.champion).length === 1), `Solving the ${kind} puzzle should open the chamber and wake its warden`);
      await atDoor(); await sleep(700); await shot(`sealed-${kind}-open`);
      // the whole warden room (handoff task 4a, 2026-12-20): stand in its middle, so the camera shows all of it, with its warden and chest inside
      check(await trial((w, f, a, t, p, q) => { const inside = (o) => o.x >= a.tx * 48 && o.x <= (a.tx + a.w) * 48 && o.y >= a.ty * 48 && o.y <= (a.ty + a.h) * 48; const e = w.enemies.find((x) => x.area === a.id && x.champion); return !!e && inside(e) && inside(q(a.chests[0])); }), `The ${kind} chamber's warden and chest should be inside the room`);
      // (untouchable for the moment, or a hit's red flash can fill the picture; and after the 4.5 s banner has gone, so it hides nothing)
      await trial((w, f, a, t, p) => { p.x = a.x; p.y = a.y; p.invuln = 6; }); await sleep(4200); await shot(`warden-room-${kind}`);
      await world((w) => { w.enemies = w.enemies.filter((e) => e.bossRoom); });
      await sleep(400);
      check(await trial((w, f, a, t, p, q) => a.state === 'cleared' && !q(a.chests[0]).locked), 'With the warden gone the chamber should be cleared and its chest unsealed');
      await world(`(w) => { w.run.seed = ${seed}; }`);
    }
    check(puzzles === 4, 'All four kinds of puzzle room should have been checked');
    // (the last puzzle's floor was emptied by this check's own hand, a few lines up: that is not to be remembered as beaten.
    // In a world whose last puzzle is on the first land's first floor, the part "lands" found no pack there: world 639094123)
    await world((w) => { w.floor.slots = undefined; w.run.reach = { segment: 0, floor: 1 }; });
    await page.evaluate('window.__dst.enterTower(0, 0)'); await sleep(900);
  }
  } // (end of part "stage2")

  if (part('lands')) { // ======================================== part "lands" (DST_ONLY=lands)
  // (the stage 2 part leaves you on the first land's first floor, unable to die)
  if (ALONE) { await god(); await page.evaluate('window.__dst.enterTower(0, 0)'); await sleep(900); }
  // ---------------------------------------------------------------- all five lands, every guardian
  const lands = await world((w) => w.run.order.length);
  const firstYear = await world((w) => w.run.year);
  check(lands === 5, 'A world should have five lands');
  const themes = [];
  let floorsClimbed = 0;
  for (let s = 0; s < lands; s++) {
    if (s > 0) {
      const t = await where();
      check(t.kind === 'overworld' && t.year === firstYear && t.cleared === s, `Beating the ruler of land ${s} should lead home, and no year should pass for it`);
      if (s === 1) { await shot('overworld-year-2'); await goTo('shop'); await sleep(200); await key('e'); await shot('shop-year-2'); await key('e'); }
      await toGate(); await sleep(200); await key('e'); await shot(`tower-gate-land-${s + 1}`); await key('1', 1500);
    }
    for (let f = 0; ; f++) {
      const t = await where();
      check(t.kind === 'tower' && t.seg === s && t.floor === f, `Land ${s + 1} floor ${f + 1} was not reached: ${JSON.stringify(t)}`);
      floorsClimbed++;
      check(t.level === floorsClimbed, `Floor levels should rise by one each floor: ${JSON.stringify(t)}`);
      if (f === 0) themes.push(t.theme);
      await god();
      await sleep(500); await shot(`${t.theme}-${f + 1}-floor`);
      if (!t.final && (f === 0 || s > 0)) { await nearPack(140); await page.mouse.move(640, 240); await sleep(1500); await shot(`${t.theme}-${f + 1}-pack`); }
      await intoRoom(); await page.mouse.move(640, 150); await page.mouse.down(); await sleep(t.final ? 4500 : 3000); await shot(`${t.theme}-${f + 1}-${t.boss}`); await page.mouse.up();
      check(await world((w) => H(w).gateClosed), 'The guardian room should seal while the fight is on');
      await page.evaluate('window.__dst.clearRoom()'); await sleep(900);
      if (s === 0 && f === 0) await shot('chamber-cleared');
      await toPortal(); await sleep(300);
      // the way up says what the floor still holds (owner, 2026-12-21): areas not cleared, gathering spots
      // (after the "CHAMBER CLEARED" banner has gone; the floor's enemies are left alone, or its areas would clear themselves)
      if (s === 0 && f === 0) { await sleep(4200); await shot('way-up-prompt'); check(await world((w) => H(w).props.some((q) => q.kind === 'node' && !q.open)) , 'The first floor should still have gathering spots at the way up'); }
      if (t.final) { await shot(`${t.theme}-ruler-beaten`); await key('e', s === lands - 1 ? 500 : 1500); break; }
      await key('e', 1500);
    }
  }
  check(new Set(themes).size === 5 && floorsClimbed === 22, `Five different lands and 22 floors were expected: ${themes} ${floorsClimbed}`);
  } // (end of part "lands")

  if (!ALONE) { // ================================================ "heaven" and "death": only in the whole check
  // ---------------------------------------------------------------- ascension, the Heavenly Realm
  check(await world((w) => w.players[0].menu?.kind === 'ascend'), 'Beating the last ruler should offer ascension');
  await shot('ascend-choice');
  await key('1', 1800);
  check(await world((w) => w.loc.kind === 'heaven' && w.records.length === 1 && w.records[0].outcome === 'ascended' && w.records[0].difficulty === 'normal' && w.records[0].value > 0), 'Ascending should lead to the Heavenly Realm and record the life and its worth');
  await mortal();
  await sleep(1500); await shot('heavenly-realm');
  await goTo('stele'); await sleep(200); await key('e'); await shot('stele'); await key('e');
  // D51: give one thing to the true form
  await goTo('altar'); await sleep(200); await key('e'); await page.mouse.move(300, 290); await sleep(200); await shot('altar'); await key('1', 900);
  check(await world((w) => w.vault.length === 1 && w.run.imprinted && !!w.players[0].weapon), 'The altar should copy one thing to the true form and leave you the thing itself');
  await shot('altar-given'); await key('e');
  // close the browser in heaven, come back
  await reload(); await shot('title-after-ascending'); await key('Enter', 1500);
  check(await world((w) => w.loc.kind === 'heaven' && w.records.length === 1 && typeof w.records[0].at === 'number' && w.vault.length === 1), 'Continue should bring you back to the Heavenly Realm with the record and the true form kept');
  // D48: back down to the world you left
  await goTo('worldGate'); await sleep(200); await key('e'); await shot('world-gate'); await key('4', 1500);
  check(await world((w) => w.loc.kind === 'overworld' && w.run.ascended && w.run.house.length === 9), 'The world gate should lead back to the world you left, as you left it');
  await shot('back-in-the-world-you-left');
  await toGate(); await sleep(200); await key('e'); await shot('tower-gate-conquered'); await key('f', 1500);
  check(await world((w) => w.loc.kind === 'heaven'), 'The tower gate of a conquered world should lead back up to the Heavenly Realm');
  await goTo('worldGate'); await sleep(200); await key('e'); await key('4', 1500);
  await toGate(); await sleep(200); await key('e'); await key('3', 1500);
  check(await world((w) => w.loc.kind === 'tower' && w.loc.segment === 2 && w.loc.floor === 0), 'A conquered world should let you climb any land again');
  await page.evaluate('window.__dst.killMe()'); await sleep(2800);
  check(await world((w) => !w.players[0].dead && !!w.players[0].weapon && w.records.length === 1), 'Dying in a world you already ascended from should only wear your gear');
  check(await world((w) => w.loc.kind === 'overworld' && w.loc.nodeId === w.overworld.home), 'A death should wake you at home (Phase 1, piece 4, step 5)');
  // close the browser there, come back, and go up again: on to a new incarnation, on Hard, carrying an echo
  await reload(); await key('Enter', 1500);
  check(await world((w) => w.loc.kind === 'overworld' && w.run.ascended), 'Continue should carry on in the conquered world, at home where you woke');
  await page.evaluate('window.__dst.goHeaven()'); await sleep(1500);
  check(await world((w) => w.loc.kind === 'heaven'), 'There should be a way back up to the Heavenly Realm');
  const firstHp = await world((w) => w.players[0].maxHp - 0);
  await goTo('worldGate'); await sleep(200); await key('e'); await key('5'); await sleep(200); await shot('world-gate-echo'); await key('2', 1500);
  check(await world((w) => w.loc.kind === 'overworld' && w.run.difficulty === 'hard' && w.players[0].level === 1 && w.records.length === 1 && w.run.incarnation === 2 && !w.run.ascended && w.run.boon > 0 && w.run.house.length === 0), 'The world gate should start a new incarnation on the chosen difficulty, with the true form\'s boon');
  check(await world((w) => !!w.players[0].offhand && w.vault.length === 1), 'The new life should carry an echo of what the true form holds');
  check(firstHp > 0, 'health should be a number');
  await shot('reborn-on-hard');
  await key('Tab'); await shot('reborn-pause'); await key('Tab');

  // ---------------------------------------------------------------- 9. death on HARD
  await page.evaluate('window.__dst.enterTower(0, 0)'); await sleep(900);
  await page.keyboard.down('w'); await sleep(1500); await page.keyboard.up('w');
  const towerId = await world((w) => w.overworld.nodes.findIndex((n) => n.mark && n.mark.kind === 'tower'));
  await page.evaluate('window.__dst.killMe()'); await sleep(700); await shot('death-hard'); await sleep(2200);
  // (one rule for a death anywhere, Phase 1, piece 4, step 5: you wake before your house a day later; on Hard what you
  // dropped lies where you fell, written down with the life by place)
  check(await world((w) => !w.players[0].dead && w.players[0].weapon === null && w.players[0].offhand === null && w.loc.kind === 'overworld' && w.loc.nodeId === w.overworld.home), 'Hard: you should wake at home with empty hands');
  check(await world((w) => (w.run.left ?? []).length === 1 && w.run.left[0].at === 't0:0' && w.run.left[0].drops.length === 2 && w.run.left[0].drops[0].item.durability === 70), 'Hard: gear should be left where you died, damaged, and remembered by place');
  await shot('respawn-hard');
  await key('m', 500);
  { const tw = (await page.evaluate('window.__dst.spots()')).find((s) => s.what === 'map:' + towerId); if (tw) { await click(tw.x, tw.y); await sleep(200); } }
  await shot('world-map-dropped-gear'); await key('m', 300);
  await reload(); await key('Enter', 1500);
  check(await world((w) => w.loc.kind === 'overworld' && w.players[0].weapon === null && (w.run.left ?? []).length === 1), 'Hard: the dropped gear should still be remembered after closing the browser');
  await page.evaluate('window.__dst.enterTower(0, 0)'); await sleep(900);
  check(await world((w) => w.pickups.filter((k) => k.keep).length === 2 && !w.run.left), 'Hard: back on the floor, the gear should lie where you fell');
  await page.keyboard.down('w'); await sleep(1500); await page.keyboard.up('w'); await sleep(200); await shot('dropped-gear'); await key('e');
  check(await world((w) => !!w.players[0].weapon), 'Hard: you should be able to pick your gear back up');

  // ---------------------------------------------------------------- 9. death on NORMAL
  // (first: a reel locked in one journey must not still be locked in the next. The browser has been closed and opened
  // since the machine was used, which empties the screen's memory by itself, so a reel is locked again here, in a journey
  // that is then left for a new one without closing anything. Handoff task 26, 2026-12-21)
  await page.evaluate('window.__dst.start("new", "normal")'); await sleep(1500);
  await goTo('furnace'); await sleep(200); await key('e'); await key('2');
  check(await page.evaluate('Object.values(window.__dst.machine().locks).some((l) => l.includes(true))'), 'A reel should be locked before the new journey starts');
  await page.evaluate('window.__dst.start("new", "normal")'); await sleep(1500);
  check(await page.evaluate('(() => { const m = window.__dst.machine(); return Object.keys(m.locks).length === 0 && !m.busy; })()'), 'A new journey should start with no reel locked at the machine');
  await page.evaluate('window.__dst.enterTower(0, 0)'); await sleep(900);
  const dayOfDeath = await world((w) => w.overworld.day);
  await page.evaluate('window.__dst.killMe()'); await sleep(2600);
  check(await world((w) => !w.players[0].dead && w.players[0].weapon?.durability === 60 && w.loc.kind === 'overworld' && w.loc.nodeId === w.overworld.home), 'Normal: gear should take heavy durability damage and you wake at home');
  check((await world((w) => w.overworld.day)) - dayOfDeath >= 1, 'A death should cost a day');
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
  const save = JSON.parse(await page.evaluate('window.__dst.saveText()'));
  check(save.run === null && save.records.length === 2 && save.records[1].outcome === 'fallen' && save.records[1].difficulty === 'hardcore', 'Hardcore: the save should hold no journey, and the record of the fallen life: ' + JSON.stringify(save).slice(0, 300));
  // and there is nothing to continue
  await key('Enter'); await shot('new-game-only');
  check((await scene()) === 'title', 'With no journey saved, Enter should open the difficulty box, not continue');
  } // (end of "heaven" and "death")

  if (part('strain')) { // ======================================= part "strain" (DST_ONLY=strain): the test room
    // (played last: the test room is a world of its own, and leaving it goes to the title screen)
    if ((await scene()) === 'title') { await page.evaluate("window.__dst.start('new', 'normal')"); await sleep(1500); }
    check((await scene()) === 'game', 'A journey should be running before the test room is opened');
    await world((w) => { w.players[0].gems = 4321; w.events.push({ type: 'save' }); }); await sleep(400);
    const saved = () => page.evaluate('window.__dst.saveText()');
    const before = await saved();
    check(before.includes('4321'), 'The journey should be saved before the test room is opened');
    // the pause screen: NO STRAIN, and the way into the test room
    // THE FULLEST PAUSE SCREENS THERE CAN BE (owner, 2026-12-22: "text sometimes overlap making them unreadable"): two
    // weapons of the longest names with every part Dark Matter, nine passives, three abilities, clashing
    // materials, a breakthrough, a robe and boots with arts, a full pack of spares, every kind practised. Every tab
    // is pictured, and every picture is read for text over text (the shot does that).
    await page.evaluate(`(() => { const w = window.__dst.world(), p = w.players[0];
      window.__was = JSON.stringify({ weapon: p.weapon, offhand: p.offhand, robe: p.robe, boots: p.boots, spares: p.spares, prof: p.prof, level: p.level });
      const full = (baseId, skills) => { const x = JSON.parse(JSON.stringify(p.weapon ?? p.offhand)); x.id = w.nextId++; x.baseId = baseId; x.rarity = 7; x.breakthroughs = 2; x.durability = 3;
        const ts = [['piercing', 'fortune', 'flow'], ['double', 'rebound', 'split'], ['beam', 'might', 'insight']], lands = ['demons', 'swamp', 'undead'];
        x.parts.forEach((q, i) => { q.rarity = 7; q.land = lands[i]; q.els = i === 0 ? { fire: 1 } : i === 1 ? { water: 0.6, wood: 0.5 } : { earth: 0.5, metal: 0.5 }; q.traits = ts[i].map((t) => ({ id: t, tier: 7 })); q.skill = { id: skills[i] }; });
        return x; };
      p.weapon = full('breath', ['breath', 'lotus', 'seal']); p.offhand = full('talisman', ['talisman', 'needles', 'dart']);
      p.spares = [0, 1, 2, 3, 4, 5].map((i) => full(i % 2 ? 'breath' : 'talisman', ['bow', 'lotus', 'seal']));
      for (const k of ['sword', 'saber', 'spear', 'daggers', 'dart', 'seal', 'needles', 'breath', 'bow', 'lotus', 'talisman', 'intent']) p.prof[k] = 40;
    })()`);
    await page.evaluate("window.__dst.giveArmor('silk', 7, 'summon')"); await page.evaluate("window.__dst.giveArmor('leather', 7, 'windstep')");
    // (what you wear, of as many materials as it can be: the longest line a card has to say what it is made of and which hits that moves)
    await page.evaluate(`(() => { const p = window.__dst.world().players[0];
      p.robe.parts.forEach((q, i) => { q.land = ['undead', 'spire', 'demons'][i]; q.els = [{ earth: 0.62, metal: 0.41 }, { metal: 0.7, water: 0.33 }, { fire: 1.3 }][i]; });
      p.boots.parts.forEach((q, i) => { q.land = ['swamp', 'spiders', 'undead'][i]; q.els = [{ water: 0.71, wood: 0.4 }, { wood: 1.3 }, { earth: 0.3, metal: 0.72 }][i]; }); })()`);
    await key('Tab'); await page.mouse.move(640, 700); await sleep(200); await shot('pause-fullest-gear');
    await page.mouse.move(200, 500); await sleep(200); await shot('pause-fullest-gear-pointing'); // (pointing at a passive tells it in full where the blurb stands)
    for (const [i, name] of [[1, 'pack'], [2, 'spares'], [3, 'controls'], [4, 'skills']]) { await click(TAB_X + i * TAB_STEP, 45); await page.mouse.move(640, 700); await sleep(200); await shot(`pause-fullest-${name}`); }
    await click(580, 124); await page.mouse.move(640, 700); await sleep(200); await shot('pause-fullest-skills-second');
    await click(TAB_X, 45);
    await page.evaluate(`(() => { const p = window.__dst.world().players[0], was = JSON.parse(window.__was); Object.assign(p, was); })()`);
    await sleep(150); await click(135, 646);
    check(await world((w) => w.cheats.calm === true), 'The NO STRAIN button should turn strain off');
    await click(135, 646);
    check(await world((w) => w.cheats.calm === false), 'The NO STRAIN button should turn strain back on');
    await click(1158, 672); await shot('test-room-list');
    check(await page.evaluate('window.__dst.testList()'), 'TEST ROOM on the pause screen should open the list of scenarios');
    // the list scrolls (owner, 2026-12-22: "Can't scroll in the test room screen"): the wheel turns it, and back
    await page.mouse.move(640, 300); await page.mouse.wheel(0, 400); await sleep(300); await shot('test-room-list-scrolled');
    check(await page.evaluate('window.__dst.testScroll()') > 0, 'The mouse wheel should scroll the list of scenarios');
    await page.mouse.wheel(0, -2000); await sleep(300);
    check(await page.evaluate('window.__dst.testScroll()') === 0, 'The mouse wheel should scroll the list of scenarios back to its top');
    await click(948, 143); await sleep(1500); await shot('test-room');
    check(await world((w) => w.test === 'strain' && w.loc.kind === 'test' && w.players[0].weapon.baseId === 'sword' && w.players[0].offhand.baseId === 'daggers' && w.players[0].robe.art === 'fire' && w.enemies.length === 3), 'GO should drop you into the strain scenario, set up');
    await god();
    // daggers out, and hold: the bar fills, and then the blades wait
    await key('q', 700); await page.mouse.move(640, 120); await page.mouse.down(); await sleep(1500); await shot('strain-filling');
    let full = false;
    for (let i = 0; i < 120 && !full; i++) { await sleep(100); full = await world((w) => w.players[0].maxedT > 0); }
    await shot('strain-at-limit');
    check(full, 'Holding the daggers should fill the strain bar');
    await page.mouse.up(); await sleep(150);
    // let go and press again: a ring. Let it close: a miss, a stun, and no push used
    await world((w) => { const p = w.players[0]; p.strain = 104; p.fireCd = 0; });
    await page.mouse.down(); await sleep(90); await page.mouse.up(); await sleep(150); await shot('push-ring');
    check(await world((w) => !!w.players[0].push && w.players[0].push.row === 'basic:daggers'), 'A fresh press at your limit should start a ring');
    await sleep(900); await shot('push-missed');
    check(await world((w) => { const p = w.players[0]; return p.stunT > 0 && p.stunKind === 'miss' && p.pushes === 2; }), 'Letting the ring close should stun you and use up no push');
    // press as the ring closes: a push beyond (the clock of a headless browser stutters, so it gets a few tries)
    let passed = false;
    for (let go = 0; go < 5 && !passed; go++) {
      await world((w) => { const p = w.players[0]; p.stunT = 0; p.stunKind = null; p.push = null; p.pushes = 2; p.over = 0; p.strain = 104; p.fireCd = 0; });
      await sleep(120); await page.mouse.down(); await sleep(70); await page.mouse.up();
      for (let i = 0; i < 200; i++) { const t = await world((w) => (w.players[0].push ? w.players[0].push.t : -1)); if (t < 0 || t >= 0.54) break; await sleep(8); }
      await page.mouse.down(); await sleep(70); await page.mouse.up(); await sleep(60);
      passed = await world((w) => w.players[0].pushes === 1 && w.players[0].stunT === 0);
      if (!passed) await sleep(300);
    }
    await shot('push-passed');
    check(passed, 'Pressing as the ring closes should push beyond your limit');
    // no pushes left: a faint, then half your health
    await mortal();
    await world((w) => { const p = w.players[0]; w.cheats.god = false; p.stunT = 0; p.stunKind = null; p.push = null; p.pushGo = null; p.pushes = 0; p.over = 0; p.strain = 104; p.fireCd = 0; p.maxHp = 100; p.hp = 100; p.invuln = 60; for (const e of w.enemies) e.dead = true; w.projectiles.length = 0; w.testT = -60; });
    await sleep(120); await page.mouse.down(); await sleep(70); await page.mouse.up(); await sleep(700); await shot('strain-fainted');
    check(await world((w) => { const p = w.players[0]; return p.stunKind === 'faint' && p.stunT > 0 && p.hp === 100; }), 'With no pushes left the next push should make you faint, and cost no health');
    await world((w) => { const p = w.players[0]; p.stunT = 0; p.stunKind = null; p.strain = 104; p.fireCd = 0; w.testT = -60; });
    await sleep(120); await page.mouse.down(); await sleep(70); await page.mouse.up(); await sleep(700); await shot('strain-health');
    check(await world((w) => { const p = w.players[0]; return p.stunKind === 'health' && p.hp === 50; }), 'The push after a faint should take half your health');
    // the second scenario, PASSIVES: traits hold the bar up, spike it, and can be switched off on the pause screen
    await page.evaluate("window.__dst.testRoom('passives')"); await sleep(1500); await shot('passives-room');
    const split = "w.players[0].weapon.parts.flatMap((q) => q.traits).find((t) => t && t.id === 'split')";
    check(await world(`(w) => w.test === 'passives' && w.players[0].weapon.baseId === 'dart' && w.players[0].strain > 6 && !!${split}`), 'The passives scenario should start with the strain bar held up by its passives');
    await god();
    const held = await world((w) => w.players[0].strain);
    await page.mouse.move(640, 120); await page.mouse.down(); await sleep(2500); await shot('passives-shooting');
    check(await world(`(w) => w.players[0].strain > ${held} + 10`), 'Shooting with Split Shot and Double Shot on should fill the strain bar');
    await page.mouse.up();
    await key('Tab', 400); await shot('passives-pause');
    const spots = await page.evaluate('window.__dst.spots()');
    const spot = (what) => spots.find((q) => q.what.endsWith(':' + what));
    check(spot('split') && spot('double') && spot('beam') && spot('windstep'), 'The pause screen should offer every passive that can be switched: ' + JSON.stringify(spots));
    await click(spot('split').x, spot('split').y); await click(spot('windstep').x, spot('windstep').y); await shot('passives-switched');
    check(await world(`(w) => ${split}.off === true && w.players[0].boots.artOff === true`), 'A click on a passive marked [ON] should switch it off');
    await click(spot('windstep').x, spot('windstep').y);
    check(await world(`(w) => ${split}.off === true && !w.players[0].boots.artOff`), 'A second click should switch it back on');
    await key('Tab', 300);
    // the third scenario, ABILITIES ON PARTS: two abilities on C and X, a bow's ability on the dart, practice, and the SKILLS tab
    await page.evaluate("window.__dst.testRoom('skills')"); await sleep(1500);
    check(await world((w) => { const p = w.players[0]; return w.test === 'skills' && p.weapon.baseId === 'sword' && p.weapon.parts[0].skill.id === 'sword' && p.weapon.parts[1].skill.id === 'saber' && p.weapon.parts[2].skill === null && (p.prof.sword ?? 0) === 30 && p.weapon.aff === 50; }), 'The abilities scenario should start with a sword whose parts carry two abilities, and the bond 2 and proficiency 2 its borrowed one needs');
    await god(); await shot('skills-room');
    await key('x', 350); await shot('skills-second-skill');
    check(await world((w) => { const p = w.players[0]; return p.skillRest.saber > 0 && !p.skillRest.sword; }), 'X should use the second skill of the weapon in your hands, and only that one');
    await key('c', 500);
    check(await world((w) => w.players[0].skillRest.sword > 0), 'C should use its first skill');
    const dashes = await world((w) => w.players[0].practice.dash ?? 0);
    for (let i = 0; i < 3; i++) await key('Shift', 1100);
    check(await world(`(w) => (w.players[0].practice.dash ?? 0) > ${dashes} + 2`), 'Each dash should be practice');
    await key('Tab', 300); for (let i = 0; i < 4; i++) await key('c', 120);
    await page.mouse.move(600, 210); await sleep(200); await shot('pause-skills');
    check(await page.evaluate("window.__dst.pauseTab() === 'skills'"), 'The pause screen should have a SKILLS tab, the fifth');
    await key('Tab', 300);
    await key('q', 700); await world((w) => { w.players[0].strain = 0; }); await key('c', 300); await shot('skills-borrowed');
    check(await world((w) => { const p = w.players[0]; return p.weapon.baseId === 'dart' && p.skillRest.bow > 0 && !(p.skillRest.dart > 0); }), 'The dart whose part carries Arrow Rain should use it on C (and not the dart\'s own skill, which practice has not opened)');
    // the fourth scenario, BIND SETS: T swaps the two sets and their passives, and a key box on the SKILLS tab gives the sword's third skill a key
    await page.evaluate("window.__dst.testRoom('binds')"); await sleep(1500);
    const offs = "(() => { const p = window.__dst.world().players[0]; return [p.binds.set, p.weapon.parts.flatMap((q) => q.traits).filter((t) => t && t.off).length, !!p.boots.artOff]; })()";
    check(JSON.stringify(await page.evaluate(offs)) === '[0,0,false]', 'The binds scenario should start in set 1 with every passive on');
    await god(); await shot('binds-room');
    await key('t', 700); await shot('binds-set-2');
    check(JSON.stringify(await page.evaluate(offs)) === '[1,2,true]', 'T should go to set 2, which starts with Split Shot, Double Shot and Wind Step switched off: ' + JSON.stringify(await page.evaluate(offs)));
    await key('t', 700);
    check(JSON.stringify(await page.evaluate(offs)) === '[0,0,false]', 'T again should come back to set 1 with them on again');
    await key('q', 700);
    await key('v', 400);
    check(await world((w) => Object.keys(w.players[0].skillRest).length === 0), 'V should do nothing while nothing is bound to it that you have');
    await key('Tab', 300); for (let i = 0; i < 4; i++) await key('c', 120);
    await sleep(200); await shot('pause-binds');
    const boxes = await page.evaluate('window.__dst.spots()');
    const box = boxes.find((q) => q.what === 'bind:skill3:V');
    check(box && boxes.some((q) => q.what === 'set:1'), 'The SKILLS tab should offer a V box for the third skill, and a button for each set: ' + JSON.stringify(boxes.map((q) => q.what)));
    await click(box.x, box.y); await shot('pause-binds-third-on-v');
    check(await world((w) => w.players[0].binds.sets[0].slots[2] === 'skill3'), 'A click on the V box of the third skill should put it on V');
    await key('Tab', 300);
    await world((w) => { w.players[0].strain = 0; }); await key('v', 400); await shot('binds-third-skill');
    check(await world((w) => w.players[0].skillRest.spear > 0), 'V should now use the third skill of the sword');
    // the fifth scenario, THE TWO SUMS: a kick is the body's and takes a share of the weapon in hand; the SKILLS tab says where each row's power comes from
    await page.evaluate("window.__dst.testRoom('sums')"); await sleep(1500);
    const sums = "(() => { const d = window.__dst, p = d.world().players[0]; return [p.level, p.weapon.rarity, p.offhand.rarity]; })()";
    check(JSON.stringify(await page.evaluate(sums)) === '[10,0,7]', 'The sums scenario should give a level 10 body a Grey sword and a Dark Matter one: ' + JSON.stringify(await page.evaluate(sums)));
    await god(); await shot('sums-room');
    await key('Tab', 300); for (let i = 0; i < 4; i++) await key('c', 120);
    const rowsAt = await page.evaluate('window.__dst.spots()');
    const rowAt = (id) => rowsAt.find((q) => q.what === 'row:' + id);
    check(rowAt('kick') && rowAt('basic:sword') && rowAt('art:fire') && rowAt('skill:sword'), 'The SKILLS tab should list the swing, the sword\'s skill, Fire Blast and the kick: ' + JSON.stringify(rowsAt.map((q) => q.what)));
    await page.mouse.move(rowAt('kick').x, rowAt('kick').y); await sleep(250); await shot('pause-sums-kick');
    await page.mouse.move(rowAt('basic:sword').x, rowAt('basic:sword').y); await sleep(250); await shot('pause-sums-swing');
    await page.mouse.move(rowAt('art:fire').x, rowAt('art:fire').y); await sleep(250); await shot('pause-sums-art');
    // the other sword in hand: the kick's line now names the weapon's share
    await key('Tab', 300); await key('q', 500); await key('Tab', 300); for (let i = 0; i < 4; i++) await key('c', 120);
    await page.mouse.move(rowAt('kick').x, rowAt('kick').y); await sleep(250); await shot('pause-sums-kick-dark-matter');
    check(await page.evaluate('(() => { const p = window.__dst.world().players[0]; return p.weapon.rarity === 7; })()'), 'Q should put the Dark Matter sword in hand');
    await key('Tab', 300);
    // the sixth scenario, ELEMENTS: a water sword and a fire dart. What gets past a foe's resistance is added to the hit and leaves its effect behind
    await page.evaluate("window.__dst.testRoom('elements')"); await sleep(1500);
    const elems = "(() => { const w = window.__dst.world(), p = w.players[0]; return [p.weapon.parts.map((q) => Object.keys(q.els)).join(), p.offhand.parts.map((q) => Object.keys(q.els)).join(), w.enemies.length]; })()";
    check(JSON.stringify(await page.evaluate(elems)) === '["water,water,water","fire,fire,fire",5]', 'The elements scenario should give a water sword, a fire dart and five foes: ' + JSON.stringify(await page.evaluate(elems)));
    await god(); await shot('elements-room');
    // the golem (METAL) in front of you, the rest out of the way: a cut of the water sword chills it
    const lineUp = (type, dy) => page.evaluate(`(() => { const w = window.__dst.world(), p = w.players[0]; let put = false; for (const e of w.enemies) { if (e.dead) continue; e.cd = 99; e.cd2 = 99; if (e.type === '${type}' && !put) { put = true; e.x = p.x; e.y = p.y - ${dy}; e.kx = 0; e.ky = 0; e.elCd = {}; } else { e.x = p.x + 500; e.y = p.y + 300; } } p.strain = 0; p.fireCd = 0; })()`);
    await page.mouse.move(640, 120); await sleep(150);
    await lineUp('golem', 64);
    await page.mouse.down(); await sleep(90); await page.mouse.up(); await sleep(300); await shot('elements-water-chills');
    check(await world((w) => { const g = w.enemies.find((e) => e.type === 'golem'); return g.hp < g.maxHp && g.chillT > 0; }), 'A cut of the water sword should hurt the golem and chill it: ' + await world((w) => { const g = w.enemies.find((e) => e.type === 'golem'); return JSON.stringify([g.hp, g.maxHp, g.chillT, w.players[0].weapon.baseId]); }));
    // an imp (FIRE): water quenches it
    await sleep(500); await lineUp('imp', 60);
    const impHp = await world((w) => w.enemies.filter((e) => e.type === 'imp' && !e.dead).reduce((n, e) => n + e.hp, 0));
    await page.mouse.down(); await sleep(90); await page.mouse.up(); await sleep(250); await shot('elements-weak-to-water');
    check((await world((w) => w.enemies.filter((e) => e.type === 'imp' && !e.dead).reduce((n, e) => n + e.hp, 0))) < impHp, 'A cut of the water sword should hurt the imp');
    // the fire dart: it melts METAL, and sets the golem alight
    await key('q', 700); await lineUp('golem', 120);
    await page.mouse.down(); await sleep(700); await page.mouse.up(); await sleep(150); await shot('elements-fire-burns');
    check(await world((w) => { const g = w.enemies.find((e) => e.type === 'golem'); return g.dead || g.burnT > 0; }), 'Shots of the fire dart should set the golem alight');
    // the pause screen: each weapon's card gives its elemental number
    await key('Tab', 400); await shot('pause-elements-gear');
    // the SKILLS tab shows either weapon (owner, 2026-12-22: "the ability to select which weapon you are working on")
    for (let i = 0; i < 4; i++) await key('c', 120);
    const hands = await page.evaluate('window.__dst.spots()');
    const second = hands.find((q) => q.what === 'hand:1'), first = hands.find((q) => q.what === 'hand:0');
    check(first && second && hands.some((q) => q.what === 'row:basic:dart'), 'The SKILLS tab should show the weapon in your hands (the dart) and a button for each weapon: ' + JSON.stringify(hands.map((q) => q.what)));
    await click(second.x, second.y); await sleep(200); await shot('pause-skills-second-weapon');
    const hands2 = await page.evaluate('window.__dst.spots()');
    check(hands2.some((q) => q.what === 'row:basic:sword') && !hands2.some((q) => q.what === 'row:basic:dart'), 'A click on the second weapon should show its skills: ' + JSON.stringify(hands2.map((q) => q.what)));
    await click(first.x, first.y); await sleep(150);
    await key('Tab', 300);
    // the seventh scenario, HEAVY WEAPONS (owner, 2026-12-22): a weapon above you costs a lot of strain, part weariness and part sudden; the first dash is free; one swing of a Radiant sword at level 1 nearly fills the bar, and the next is a ring
    await page.evaluate("window.__dst.testRoom('heavy')"); await sleep(1500);
    const heavy = "(() => { const p = window.__dst.world().players[0]; return [p.level, p.weapon.rarity, p.offhand.rarity]; })()";
    check(JSON.stringify(await page.evaluate(heavy)) === '[1,4,5]', 'The heavy scenario should give a level 1 body a Gold sword and a Radiant one: ' + JSON.stringify(await page.evaluate(heavy)));
    await god(); await shot('heavy-room');
    await world((w) => { const p = w.players[0]; p.strain = 0; p.fireCd = 0; for (const e of w.enemies) { e.cd = 99; e.cd2 = 99; } });
    await page.mouse.move(640, 120); await sleep(100);
    await page.mouse.down(); await sleep(90); await page.mouse.up(); await sleep(200); await shot('heavy-one-swing');
    check(await world((w) => { const p = w.players[0]; return p.strain > 15 && p.linger > 1 && p.strain - p.linger > 5; }), 'One swing of a Gold sword at level 1 should cost a lot of strain, part of it weariness and part sudden: ' + await world((w) => JSON.stringify([w.players[0].strain, w.players[0].linger])));
    // high on strain: the first dash costs nothing
    await world((w) => { const p = w.players[0]; p.strain = 90; p.quiet = 0.5; p.dashWarm = 0; p.dashT = 0; p.dashCd = 0; p.dashN = Math.max(1, p.dashN); });
    await key('Shift', 150);
    check(await world((w) => { const p = w.players[0]; return p.dashWarm > 0 && p.strain <= 90.01; }), 'The first dash should cost no strain: ' + await world((w) => JSON.stringify([w.players[0].dashWarm, w.players[0].strain])));
    await key('Tab', 400); await shot('pause-heavy-gear'); await key('Tab', 300);
    // the Radiant sword: one swing nearly fills the bar, and the next press is a ring
    await key('q', 700);
    await world((w) => { const p = w.players[0]; p.strain = 0; p.linger = 0; p.fireCd = 0; p.stunT = 0; });
    await page.mouse.down(); await sleep(90); await page.mouse.up(); await sleep(150); await shot('heavy-one-swing-nearly-fills');
    check(await world((w) => { const p = w.players[0]; return p.strain > 55 && !p.push; }), 'One swing of a Radiant sword at level 1 should nearly fill the strain bar: ' + await world((w) => w.players[0].strain));
    await world((w) => { const p = w.players[0]; p.fireCd = 0; p.swingT = 0; });
    await sleep(350); await page.mouse.down(); await sleep(90); await page.mouse.up(); await sleep(120); await shot('heavy-next-swing-a-ring');
    check(await world((w) => !!w.players[0].push && w.players[0].push.row === 'basic:sword'), 'The swing after it should start a ring');
    await world((w) => { const p = w.players[0]; p.push = null; p.pushGo = null; });
    // the eighth scenario, NAMED PARTS (owner, 2026-12-22, archive N83, N86, N87): a weapon is made of its parts' materials, elements
    // that conflict wash out, a borrowed skill needs bond and proficiency, and the kind's own skill opens with practice
    await world((w) => { const p = w.players[0]; p.stunT = 0; p.stunKind = null; p.strain = 0; });
    await page.evaluate("window.__dst.testRoom('parts')"); await sleep(1500);
    const mats = "(() => { const p = window.__dst.world().players[0]; return [p.weapon.parts.map((q) => q.land).join(), p.offhand.parts.map((q) => q.land).join()]; })()";
    check(JSON.stringify(await page.evaluate(mats)) === '["demons,demons,swamp","spiders,spiders,spiders"]', 'The named parts scenario should give a sword of two Demon parts and a Mire part, and an all Silk dart: ' + JSON.stringify(await page.evaluate(mats)));
    await god(); await shot('parts-room');
    await world((w) => { const p = w.players[0]; p.strain = 0; p.fireCd = 0; for (const e of w.enemies) { e.cd = 99; e.cd2 = 99; } });
    // a beginner with this sword has no skill: its borrowed one needs bond 2 and proficiency 2, and the sword's own opens at proficiency 3
    await key('c', 250);
    check(await world((w) => Object.keys(w.players[0].skillRest).length === 0), 'C should do nothing with a weapon whose only skill you do not know it well enough for');
    await key('Tab'); await shot('pause-named-parts'); await key('Tab', 300);
    await world((w) => { const p = w.players[0]; p.prof.sword = 30; p.weapon.aff = 50; });
    await key('c', 250); await shot('parts-borrowed-skill');
    check(await world((w) => (w.players[0].skillRest.saber ?? 0) > 0), 'At bond 2 and proficiency 2, C should use the skill the sword borrowed from the saber');
    await world((w) => { const p = w.players[0]; p.prof.sword = 80; p.skillRest = {}; p.strain = 0; });
    await key('x', 250);
    check(await world((w) => (w.players[0].skillRest.sword ?? 0) > 0), "At proficiency 3 the sword's own skill should be yours, on the second skill key");
    await key('Tab'); await shot('pause-named-parts-known'); await key('Tab', 300);
    // a skill you have twice (owner, 2026-12-22, archive N100): a second charge, used while the first rests
    await page.evaluate("window.__dst.testRoom('charges')"); await sleep(1500);
    await god(); await shot('charges-room');
    await world((w) => { const p = w.players[0]; p.strain = 0; p.fireCd = 0; for (const e of w.enemies) { e.cd = 99; e.cd2 = 99; } });
    await key('c', 500);
    check(await world((w) => { const p = w.players[0]; return p.skillRest.sword > 0 && (p.skillUsed?.sword ?? 0) === 1; }), 'C should use the first of the two charges of the sword\'s skill');
    await shot('charges-one-left');
    await world((w) => { const p = w.players[0]; p.strain = 0; p.stunT = 0; });
    await key('c', 500);
    check(await world((w) => (w.players[0].skillUsed?.sword ?? 0) === 2), 'C again, while the first charge rests, should use the second');
    await shot('charges-none-left');
    await world((w) => { const p = w.players[0]; p.strain = 0; p.stunT = 0; });
    await key('c', 400);
    check(await world((w) => (w.players[0].skillUsed?.sword ?? 0) === 2), 'With both charges resting, C should do nothing');
    await key('Tab'); await shot('pause-charges'); await key('Tab', 300);
    // out through the pause screen: the title, and the journey as it was left
    await world((w) => { const p = w.players[0]; p.stunT = 0; p.stunKind = null; p.strain = 0; });
    await key('Tab'); await shot('test-room-pause');
    check((await saved()) === before, 'Nothing in the test room should be saved');
    await click(800, 618); await sleep(900);
    check((await scene()) === 'title', 'Leaving the test room should go to the title screen');
    check((await saved()) === before, 'Leaving the test room should not touch the journey');
    await key('Enter', 1800); await shot('after-test-room');
    check((await scene()) === 'game' && await world((w) => !w.test && w.players[0].gems === 4321), 'CONTINUE after the test room should bring back the journey as it was');
  } // (end of "strain")

  if (part('rooms')) { // ====================================== part "rooms" (DST_ONLY=rooms): Phase 4, piece 2, rooms and people you can see
    const talkUp = () => page.evaluate("window.__dst.domScreens().includes('talk')");
    const bodies = () => page.evaluate('window.__dst.bodies()');
    const stand = (x, y) => world(`(w) => { const p = w.players[0]; p.menu = null; p.x = ${x}; p.y = ${y}; }`);
    const loc = () => world((w) => w.loc);
    // a city that has an inn, a Town Hall and a school's court
    const city = await world((w) => { for (const q of w.players) q.menu = null; const o = w.overworld; const s = o.settlements.filter((x) => !x.home && x.hall && window.__dst.rooms(x.node).length === 3).sort((a, b) => b.people - a.people)[0]; return s ? { node: s.node, name: s.name } : null; });
    check(city, 'A world should have a city with an inn, a Town Hall and a school');
    await page.evaluate('window.__dst.enterPlace(' + city.node + ')'); await sleep(1500);
    let all = await bodies();
    check(all.length >= 6 && all.length <= 24 && all.every((b) => b.peace), 'The streets of ' + city.name + ' should hold its people, at peace, no more than 24: ' + all.length);
    await shot('rooms-streets');
    // a first glance at somebody in the street: a named person if one walks there
    // (stood beside whoever has no thing of the place within E's reach: a thing is always E's first)
    let spoke = null;
    for (const b of [...all.filter((x) => x.named), ...all.filter((x) => !x.named)]) {
      await stand(b.x - 44, b.y + 30); await sleep(250);
      await key('e', 400);
      if (await talkUp()) { spoke = b; break; }
      await world((w) => { w.players[0].menu = null; }); await sleep(150);
    }
    check(spoke, 'E beside one of the people of the street should open a first glance');
    check(await world((w) => w.players[0].menu?.kind === 'talk'), 'Speaking with someone is a screen of the rules');
    await shot('rooms-glance-in-the-street');
    await key('e', 400);
    check(!(await talkUp()), 'E should step back from the one you speak with');
    // in at the inn's door
    const door = await world((w) => { const q = H(w).props.find((x) => x.kind === 'entry' && x.look === 'inn'); return q ? { x: q.x, y: q.y } : null; });
    check(door, 'The inn of ' + city.name + ' should have a door');
    await stand(door.x, door.y + 48); await sleep(400);
    await shot('rooms-the-inn-door');
    await key('e', 1500);
    check((await loc()).kind === 'room' && (await loc()).room === 'inn', 'E at the door of the inn should lead inside: ' + JSON.stringify(await loc()));
    all = await bodies();
    check(all.length >= 1 && all.length <= 24, 'The inn should have people in it: ' + all.length);
    await shot('rooms-inside-the-inn');
    const keeper = all.find((b) => b.what === 'the innkeeper') ?? all.find((b) => b.named) ?? all[0];
    await stand(keeper.x, keeper.y + 96); await sleep(300); // (before the counter he stands behind)
    await stand(keeper.x + 40, keeper.y + 6); await sleep(250);
    await key('e', 400);
    if (!(await talkUp())) { await world((w) => { w.players[0].menu = null; }); const other = all.find((b) => b !== keeper && b.named) ?? all.find((b) => b !== keeper); await stand(other.x - 44, other.y + 30); await sleep(250); await key('e', 400); }
    check(await talkUp(), 'E beside someone in the inn should open a first glance');
    await shot('rooms-glance-in-the-inn');
    await key('e', 400);
    const counter = await world((w) => { const q = w.floor.props.find((x) => x.use === 'inn'); return { x: q.x, y: q.y }; });
    await stand(counter.x, counter.y + 48); await sleep(300);
    await shot('rooms-the-counter-prompt');
    await key('e', 500);
    check(await world((w) => w.players[0].menu?.kind === 'inn'), "E at the inn's counter should open the inn's screen");
    await shot('rooms-the-counter');
    await key('e', 400);
    // out by the door, to the street before it
    const out = await world((w) => { const q = w.floor.props.find((x) => x.kind === 'door'); return { x: q.x, y: q.y }; });
    await stand(out.x, out.y - 48); await sleep(300);
    await key('e', 1500);
    check((await loc()).kind === 'overworld' && (await loc()).nodeId === city.node, 'E at the door inside should lead back to the street');
    // the Town Hall and its desk
    check(await page.evaluate("window.__dst.enterRoom('hall')"), 'The Town Hall should be walked into'); await sleep(1200);
    await shot('rooms-inside-the-hall');
    const desk = await world((w) => { const q = w.floor.props.find((x) => x.use === 'hall'); return { x: q.x, y: q.y }; });
    await stand(desk.x, desk.y + 48); await sleep(300);
    await key('e', 600);
    check(await world((w) => w.players[0].menu?.kind === 'hall'), "E at the Hall's desk should open its ledger");
    await key('e', 400);
    await world((w) => { w.players[0].menu = null; });
    // a school's court
    await page.evaluate('window.__dst.enterPlace(' + city.node + ')'); await sleep(1200);
    check(await page.evaluate("window.__dst.enterRoom('school')"), "The school's court should be walked into"); await sleep(1200);
    await shot('rooms-inside-the-school');
    all = await bodies();
    if (all.length) { const m = all.find((b) => b.what === 'the master') ?? all[0]; await stand(m.x - 44, m.y + 30); await sleep(250); await key('e', 400); if (await talkUp()) { await shot('rooms-glance-in-the-school'); await key('e', 400); } }
    // a blow that is seen, in the street
    await page.evaluate('window.__dst.enterPlace(' + city.node + ')'); await sleep(1500);
    all = await bodies();
    const soft = all.find((b) => !b.named && b.type !== 'guard') ?? all[0];
    await world(`(w) => { const e = w.enemies.filter((x) => x.who && x.who !== '${soft.who}' && !x.dead).slice(0, 3); e.forEach((x, i) => { x.x = ${soft.x} + 60 + i * 40; x.y = ${soft.y} + 20; }); }`);
    await stand(soft.x - 50, soft.y); await sleep(200);
    check(await page.evaluate("window.__dst.strikeWho('" + soft.who + "', false)"), 'A blow should land on ' + JSON.stringify(soft) + ' of ' + JSON.stringify((await bodies()).map((b) => b.who)) + ' at ' + JSON.stringify(await loc())); await sleep(900);
    const after = await world((w) => ({ price: (w.overworld.wanted ?? []).reduce((n, x) => n + x.gems, 0), roused: w.enemies.filter((e) => e.who && !e.peace).length }));
    check(after.price > 0 && after.roused >= 2, 'A blow that is seen should put a price on your head and rouse those who saw: ' + JSON.stringify(after));
    await shot('rooms-a-blow-that-was-seen');
    // (the world is left as it was found: no price, and the party at home)
    const home = await world((w) => { w.overworld.wanted = []; for (const q of w.players) q.menu = null; return w.overworld.home; });
    await page.evaluate('window.__dst.enterPlace(' + home + ')'); await sleep(1200);
  } // (end of part "rooms")

  if (part('hands')) { // ====================================== part "hands" (DST_ONLY=hands): Reset Pass 1, piece 1A, hands and eyes
    const talkUp = () => page.evaluate("window.__dst.domScreens().includes('talk')");
    const bodies = () => page.evaluate('window.__dst.bodies()');
    const stand = (x, y) => world(`(w) => { const p = w.players[0]; p.menu = null; p.x = ${x}; p.y = ${y}; }`);
    const me = () => world((w) => { const p = w.players[0]; return { x: p.x, y: p.y, sheathed: !!p.sheathed, menu: p.menu?.kind ?? null, strain: p.strain }; });
    const at = (x, y) => page.evaluate(`window.__dst.screenOf(${x}, ${y})`);
    const unhurt = () => world((w) => ({ shots: w.projectiles.filter((q) => q.fromPlayer).length, hurt: w.enemies.filter((e) => !e.dead && e.hp < e.maxHp).length, roused: w.enemies.filter((e) => e.who && !e.peace).length, price: (w.overworld.wanted ?? []).reduce((n, x) => n + x.gems, 0) }));
    const SAFE = { top: 160, bottom: 176, side: 24, talk: 336 }; // (HUD_SAFE of src/game/safe.ts)
    await world((w) => { for (const q of w.players) q.menu = null; });
    // AT HOME THE WEAPON IS PUT UP, and the foot of the screen says so
    const home = await world((w) => w.overworld.home);
    await page.evaluate('window.__dst.enterPlace(' + home + ')'); await sleep(1200);
    check((await me()).sheathed, 'In a settlement the weapon should be put up');
    await page.mouse.move(900, 200); await sleep(200);
    await shot('hands-sheathed-at-home');
    // a click on a thing uses it: the healer, pointed at
    await goTo('healer'); await sleep(300);
    const heal = await world((w) => { const q = H(w).props.find((x) => x.kind === 'healer'); return { x: q.x, y: q.y }; });
    // (outdoors the view leans toward the pointer: where a spot is on the screen is asked again with the pointer near it)
    const point = async (x, y) => { let q = await at(x, y); for (let i = 0; i < 3; i++) { await page.mouse.move(q.x, q.y); await sleep(350); q = await at(x, y); } await page.mouse.move(q.x, q.y); await sleep(150); return q; };
    let s = await point(heal.x, heal.y);
    check((await page.evaluate('window.__dst.uses()')).click, 'Pointing at the healer beside you, a click should have something to use: ' + JSON.stringify({ me: await me(), heal, s }));
    await shot('hands-a-click-would-use');
    await click(s.x, s.y);
    check((await me()).menu === 'healer', 'A click on the healer should open the healer: ' + JSON.stringify(await me()));
    await world((w) => { w.players[0].menu = null; });
    // a city: the mouse held and swept across a street strikes nobody
    const city = await world((w) => { const o = w.overworld; const s = o.settlements.filter((x) => !x.home && x.hall && window.__dst.rooms(x.node).length === 3).sort((a, b) => b.people - a.people)[0]; return s ? { node: s.node, name: s.name } : null; });
    check(city, 'A world should have a city with an inn, a Town Hall and a school');
    await page.evaluate('window.__dst.enterPlace(' + city.node + ')'); await sleep(1500);
    check((await me()).sheathed, 'In a city the weapon should be put up');
    await page.mouse.move(300, 250); await page.mouse.down(); await page.mouse.move(1000, 480, { steps: 30 }); await sleep(900);
    await shot('hands-the-mouse-held-in-a-street');
    await page.mouse.up(); await sleep(200);
    await world((w) => { w.players[0].menu = null; });
    for (let i = 0; i < 12; i++) await click(200 + i * 80, 200 + (i % 4) * 90);
    await world((w) => { w.players[0].menu = null; });
    let u = await unhurt();
    check(u.shots === 0 && u.hurt === 0 && u.roused === 0 && u.price === 0, 'Clicks across a street should strike nobody: ' + JSON.stringify(u));
    // a click on a person speaks to THAT person
    let spoke = null;
    for (const b of (await bodies()).slice(0, 10)) {
      await stand(b.x - 44, b.y + 30); await sleep(350);
      const now = (await bodies()).find((x) => x.who === b.who);
      if (!now) continue;
      await world(`(w) => { const e = w.enemies.find((x) => x.who === '${b.who}'); if (e) delete e.walk; }`);
      s = await point(now.x, now.y);
      if (!spoke) await shot('hands-the-one-a-click-would-speak-to');
      await click(s.x, s.y);
      if (await talkUp()) { spoke = b; check(await world(`(w) => w.players[0].menu?.who === '${b.who}'`), 'The click should speak to the one under the pointer'); break; }
      await world((w) => { w.players[0].menu = null; });
    }
    check(spoke, 'A click on one of the people of the street should open a first glance');
    await shot('hands-a-click-speaks');
    await key('e', 400);
    await world((w) => { w.players[0].menu = null; });
    // H draws the weapon, and puts it up again
    await page.mouse.move(900, 150); await sleep(150);
    await key('h', 300);
    check(!(await me()).sheathed, 'H should draw the weapon');
    await shot('hands-weapon-drawn');
    await key('h', 300);
    check((await me()).sheathed, 'H should put the weapon up again');
    u = await unhurt();
    check(u.shots === 0 && u.hurt === 0 && u.price === 0, 'Nobody should have been struck: ' + JSON.stringify(u));
    // IN EVERY ROOM, IN EVERY CORNER, YOU STAND CLEAR OF THE HUD; and the small map is put away indoors
    for (const room of await page.evaluate('window.__dst.rooms(' + city.node + ')')) {
      await page.evaluate('window.__dst.enterPlace(' + city.node + ')'); await sleep(900);
      check(await page.evaluate("window.__dst.enterRoom('" + room + "')"), 'The ' + room + ' should be walked into'); await sleep(1000);
      const f = await world((w) => ({ w: w.floor.w, h: w.floor.h }));
      check(!(await page.evaluate('window.__dst.mapShown()')), 'The small map should be put away inside the ' + room);
      const corners = [['top-left', 1.5, 1.5], ['top-right', f.w - 1.5, 1.5], ['bottom-left', 1.5, f.h - 1.5], ['bottom-right', f.w - 1.5, f.h - 1.5], ['middle', f.w / 2, f.h / 2]];
      for (const [name, tx, ty] of corners) {
        await stand(tx * 48, ty * 48); await sleep(900);
        const p = await me(); s = await at(p.x, p.y);
        check(s.x >= SAFE.side - 1 && s.x <= 1280 - SAFE.side + 1 && s.y >= SAFE.top - 1 && s.y <= 720 - SAFE.bottom + 1, `In the ${room}, in its ${name} corner, you should stand clear of the HUD: ${JSON.stringify(s)}`);
        if (room === 'inn' || name === 'bottom-right' || name === 'top-left') await shot(`hands-${room}-${name}`);
      }
      // SPEAKING WITH SOMEBODY AT THE FOOT OF THE ROOM: the view lifts, so neither of you stands behind the panel
      if (room === 'inn') {
        const b = (await bodies())[0];
        if (b) {
          await world(`(w) => { const e = w.enemies.find((x) => x.who === '${b.who}'); e.x = ${(f.w - 2.5) * 48}; e.y = ${(f.h - 1.5) * 48}; delete e.walk; }`);
          await stand((f.w - 1.5) * 48, (f.h - 1.5) * 48); await sleep(500);
          s = await at((f.w - 2.5) * 48, (f.h - 1.5) * 48);
          await page.mouse.move(s.x, s.y); await sleep(250);
          await click(s.x, s.y); await sleep(900);
          check(await talkUp(), 'A click on somebody beside you in a room should speak to him');
          const p = await me(); s = await at(p.x, p.y);
          check(s.y <= 720 - SAFE.talk + 1 && s.y >= SAFE.top - 1, 'Speaking with somebody at the foot of a room, you should stand above the panel: ' + JSON.stringify(s));
          await shot('hands-speaking-at-the-foot-of-a-room');
          await key('e', 400);
          await world((w) => { w.players[0].menu = null; });
        }
      }
    }
    // A LANDMARK HAS A PAGE; at a sacred peak you may sit (the owner, archive N153 and N154)
    await page.evaluate('window.__dst.enterPlace(' + city.node + ')'); await sleep(600);
    const marks = await world((w) => w.overworld.nodes.map((n, i) => ({ i, kind: n.mark?.kind })).filter((x) => x.kind));
    const toMark = async (m) => {
      await page.evaluate('window.__dst.enterPlace(' + m.i + ')'); await sleep(1300);
      const q = await world(`(w) => { const p = w.players[0]; const l = w.floor.props.filter((x) => x.look === 'mark_${m.kind}').sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; return l ? { x: l.x, y: l.y } : null; }`);
      if (!q) return false;
      await stand(q.x, q.y + 48); await sleep(500);
      return true;
    };
    const peak = marks.find((x) => x.kind === 'peak');
    if (peak && (await toMark(peak))) {
      await world((w) => { const p = w.players[0]; p.strain = Math.min(40, p.maxStrain ?? 40); w.run.broken = { until: w.overworld.day + 2 }; });
      await sleep(300); await shot('hands-the-peak-prompt');
      await key('e', 500);
      check((await me()).menu === 'mark', 'E at a sacred peak should open its page: ' + JSON.stringify(await me()));
      await shot('hands-the-peak-page');
      const left = await world((w) => w.run.broken.until - w.overworld.day);
      await key('1', 500);
      const sat = await world((w) => ({ strain: w.players[0].strain, left: w.run.broken.until - w.overworld.day, sat: w.run.sat }));
      check(sat.strain === 0 && Math.abs(sat.left - left / 2) < 0.02 && sat.sat !== undefined, 'Sitting at the peak should clear strain and halve what is left of being Broken: ' + JSON.stringify(sat) + ' of ' + left);
      await shot('hands-the-peak-sat');
      await key('e', 300);
      await world((w) => { w.players[0].menu = null; delete w.run.broken; delete w.run.sat; });
    } else console.log('(this world has no sacred peak that can be stood at: its page was not looked at)');
    const other = marks.find((x) => x.kind !== 'peak');
    if (other && (await toMark(other))) {
      await key('e', 500);
      if ((await me()).menu === 'mark') await shot('hands-a-landmark-page');
      await world((w) => { w.players[0].menu = null; });
    }
    // (the party at home again)
    await page.evaluate('window.__dst.enterPlace(' + home + ')'); await sleep(1200);
  } // (end of part "hands")

  if (part('voice')) { // ====================================== part "voice" (DST_ONLY=voice): Phase 4, piece 3, speaking with people
    const talkUp = () => page.evaluate("window.__dst.domScreens().includes('talk')");
    const stand = (x, y) => world(`(w) => { const p = w.players[0]; p.menu = null; p.x = ${x}; p.y = ${y}; }`);
    const talk = () => world((w) => { const m = w.players[0].menu; return m && m.kind === 'talk' ? { who: m.who, n: m.talk?.n ?? 0, ask: m.talk?.ask ?? null, last: m.talk?.log[m.talk.log.length - 1] ?? null } : null; });
    const city = await world((w) => { for (const q of w.players) q.menu = null; const o = w.overworld; const s = o.settlements.filter((x) => !x.home && x.hall && window.__dst.rooms(x.node).includes('inn')).sort((a, b) => b.people - a.people)[0]; w.players[0].gems = Math.max(w.players[0].gems, 200); return s ? { node: s.node, name: s.name } : null; });
    check(city, 'A world should have a city with an inn');
    await page.evaluate('window.__dst.enterPlace(' + city.node + ')'); await sleep(1200);
    check(await page.evaluate("window.__dst.enterRoom('inn')"), 'The inn should be walked into'); await sleep(1200);
    const all = await page.evaluate('window.__dst.bodies()');
    // (somebody with a name, the innkeeper first: he is spoken to from beside him, clear of his counter)
    let spoke = null;
    for (const b of [...all.filter((x) => x.what === 'the innkeeper'), ...all.filter((x) => x.named), ...all]) {
      for (const [dx, dy] of [[-44, 30], [44, 30], [0, 40], [-40, -6], [40, -6]]) {
        await stand(b.x + dx, b.y + dy); await sleep(200);
        await key('e', 400);
        if (await talkUp() && (await talk())?.who === b.who) { spoke = b; break; }
        await world((w) => { w.players[0].menu = null; }); await sleep(150);
      }
      if (spoke) break;
    }
    check(spoke, 'E beside someone in the inn should open the panel');
    await shot('voice-first-glance');
    await key('1', 500);
    let t = await talk();
    check(t && t.n === 1 && t.last && t.last.says.length > 10 && !/undefined|NaN/.test(t.last.says + t.last.narr), 'Asking about the place should be answered in words: ' + JSON.stringify(t));
    await shot('voice-of-the-place');
    await key('2', 500); await key('3', 500);
    t = await talk();
    check(t && t.n === 3, 'Asking about the roads and the news should be answered: ' + JSON.stringify(t));
    await shot('voice-the-news');
    // (their family is a touchy thing to ask a stranger: "why do you want to know?")
    await world((w) => { const c = w.overworld.cast, who = w.players[0].menu.who; if (who[0] === 'p') { const p = c.people.find((x) => 'p' + x.id === who); if (p.mind) { p.mind.trust = Math.min(p.mind.trust, 0); p.mind.aff = Math.min(p.mind.aff, 0); } } });
    await key('7', 500);
    t = await talk();
    if (t.ask) {
      await shot('voice-why-do-you-want-to-know');
      await key('1', 500);
      t = await talk();
      check(t && !t.ask, 'A plain answer to "why" should be heard: ' + JSON.stringify(t));
    }
    await shot('voice-after-why');
    const gems = await world((w) => w.players[0].gems);
    await key('g', 500);
    t = await talk();
    check(t && t.last && (await world((w) => w.players[0].gems)) <= gems, 'A gift should be answered: ' + JSON.stringify(t));
    await shot('voice-a-gift');
    await key('i', 500); // (hiring is the next piece's: he says so)
    await shot('voice-hire');
    if (spoke.what === 'the innkeeper') {
      await key('r', 600);
      check(await world((w) => w.players[0].menu?.kind === 'inn'), "Asking the innkeeper for his service should open the inn's screen");
      await key('e', 400);
    }
    await world((w) => { w.players[0].menu = null; }); await sleep(300);
    check(!(await talkUp()), 'The panel should close with the conversation');
    // PEOPLE, on the pause screen
    const met = await page.evaluate('window.__dst.met()');
    check(met.rows.length >= 1 && met.pillars.per >= 2 && met.pillars.pre >= 2, 'The one you spoke with should be among the people you have met: ' + JSON.stringify(met).slice(0, 300));
    await key('Tab'); await sleep(300);
    await shot('voice-pause-screen');
    await click(309, 68); await sleep(500);
    check(await page.evaluate("window.__dst.domScreens().includes('met')"), 'PEOPLE on the pause screen should open the people you have met');
    await shot('voice-people');
    await key('Escape', 400);
    check(!(await page.evaluate("window.__dst.domScreens().includes('met')")), 'Esc should close PEOPLE');
    await key('Tab'); await sleep(300);
    const home = await world((w) => { for (const q of w.players) q.menu = null; return w.overworld.home; });
    await page.evaluate('window.__dst.enterPlace(' + home + ')'); await sleep(1200);
  } // (end of part "voice")

  if (part('hire')) { // ======================================= part "hire" (DST_ONLY=hire): Phase 4, piece 4, hands for hire
    const talkUp = () => page.evaluate("window.__dst.domScreens().includes('talk')");
    const stand = (x, y) => world(`(w) => { const p = w.players[0]; p.menu = null; p.x = ${x}; p.y = ${y}; }`);
    const talk = () => world((w) => { const m = w.players[0].menu; return m && m.kind === 'talk' ? { who: m.who, offer: !!m.talk?.offer, last: m.talk?.log[m.talk.log.length - 1] ?? null } : null; });
    const hands = () => page.evaluate('window.__dst.hands()');
    const home = await world((w) => { for (const q of w.players) q.menu = null; w.players[0].gems = Math.max(w.players[0].gems, 5000); return w.overworld.home; });
    // (somebody of the streets who would work for you: spoken to, asked, hired, by the keys. Your home first, then the biggest places)
    const places = [home, ...(await world((w) => w.overworld.settlements.filter((x) => !x.home && x.hall).sort((a, b) => b.people - a.people).slice(0, 5).map((x) => x.node)))];
    let spoke = null;
    for (const place of places) { if (spoke) break;
    await page.evaluate('window.__dst.enterPlace(' + place + ')'); await sleep(1200);
    for (const b of (await page.evaluate('window.__dst.bodies()')).filter((x) => !x.named)) {
      const offers = await page.evaluate('window.__dst.offers(' + JSON.stringify(b.who) + ')');
      if (!offers.some((x) => !x.block)) continue;
      for (const [dx, dy] of [[-44, 30], [44, 30], [0, 40], [-40, -6], [40, -6]]) {
        await stand(b.x + dx, b.y + dy); await sleep(200);
        await key('e', 400);
        if (await talkUp() && (await talk())?.who === b.who) { spoke = b; break; }
        await world((w) => { w.players[0].menu = null; }); await sleep(150);
      }
      if (spoke) break;
    } }
    check(spoke, 'Somebody of your home or of a city should be willing to work for you, and be spoken to');
    const gems = await world((w) => w.players[0].gems);
    await key('i', 500);
    let t = await talk();
    check(t && t.offer && /gems a season/.test(t.last.says), 'HIRE should be answered with the work and the wage: ' + JSON.stringify(t));
    await shot('hire-the-offer');
    await key('1', 600);
    let hs = await hands();
    check(hs.length === 1 && (await world((w) => w.players[0].gems)) === gems - hs[0].wage, 'Picking the work should hire him, the first season paid: ' + JSON.stringify(hs));
    t = await talk();
    check(hs[0].follows ? !t : t && !t.offer && !/undefined|NaN|\{/.test(t.last.says + t.last.narr + t.last.you), 'He should answer as your hand (a fighter falls in beside you, and the words end): ' + JSON.stringify(t) + ' ' + JSON.stringify(hs[0]));
    await shot('hire-hired');
    await world((w) => { w.players[0].menu = null; }); await sleep(300);
    // (a full household to look at: a steward, a keeper and a sword for hire, wherever the world has them; and a strongroom with things in it)
    await world((w) => { const o = w.overworld, c = o.cast; w.players[0].gems = 50000;
      for (const job of ['steward', 'fighter', 'farmhand', 'keeper', 'fighter']) { let done = false;
        for (const s of [o.settlements.find((x) => x.node === o.home), ...o.settlements]) { if (done) break; const rows = c.folk[s.id] || [];
          for (let i = 0; i < rows.length; i++) { const k = 'f' + s.id + ':' + i; const off = window.__dst.offers(k).find((x) => x.job === job); if (off && !off.block) { window.__dst.hireAs(k, job); done = true; break; } } } }
      const hs = c.hands || []; const st = hs.find((h) => h.job === 'steward'); if (st) { st.told = 'Gathered 14 food, 6 wood, 122 gems. Wages paid: 310 gems. The strongroom holds 14 food, 6 wood, 9 wheat, 40 gems.'; st.word = 'refuse'; }
      if (hs[0]) { hs[0].owed = 2; hs[0].loy = 12; }
      const hm = o.settlements.find((x) => x.node === o.home); (c.stores = c.stores || {})[hm.id] = { g: [14, 6, 3, 2], gems: 40, pack: { wheat: 9, greens: 4, tea: 2 } }; });
    hs = await hands();
    check(hs.length >= 3 && hs.every((h) => h.name && !/undefined/.test(h.name + h.place + h.loyalty)), 'A household should be hired: ' + JSON.stringify(hs).slice(0, 400));
    await sleep(600);
    if (hs.some((h) => h.follows)) { check(await world((w) => w.allies.some((a) => a.hand !== undefined && a.name)), 'A hired fighter should stand beside you'); await shot('hire-a-fighter-follows'); }
    // YOUR HOUSEHOLD, on the pause screen
    await key('Tab'); await sleep(300);
    await shot('hire-pause-screen');
    await click(309, 96); await sleep(500);
    check(await page.evaluate("window.__dst.domScreens().includes('roster')"), 'HOUSEHOLD on the pause screen should open the roster');
    await shot('hire-household');
    for (const job of ['steward', 'fighter']) {
      const h = hs.find((x) => x.job === job);
      if (!h) continue;
      await page.evaluate("document.querySelector('[data-id=\"roster:" + h.id + "\"]')?.click()"); await sleep(400);
      await shot('hire-household-' + job);
    }
    for (const x of await page.evaluate('[...window.__dst.textFaults(), ...(window.__dst.buttonFaults ? window.__dst.buttonFaults() : [])]')) faults.push('the household: ' + x);
    await key('Escape', 400);
    check(!(await page.evaluate("window.__dst.domScreens().includes('roster')")), 'Esc should close the roster');
    await key('Tab'); await sleep(300);
    // the Hall's ledger: your household, and TAKE
    await page.evaluate('window.__dst.enterPlace(' + home + ')'); await sleep(1200);
    await world((w) => { const q = H(w).props.find((x) => x.kind === 'building' && (x.look === 'hall' || x.look === 'hallRuin')); const p = w.players[0]; p.menu = null; if (q) { p.x = q.x; p.y = q.y + 48; } });
    await sleep(400); await key('e', 600);
    if (await world((w) => w.players[0].menu?.kind === 'hall')) {
      await shot('hire-hall-ledger');
      // (the clock runs while the check plays: a season may have turned, and wages been paid out of the strongroom. What is there now is what TAKE gives)
      const [before, kept] = await world((w) => { const s = w.overworld.settlements.find((x) => x.home); return [w.players[0].gems, Math.floor(w.overworld.cast.stores?.[s.id]?.gems ?? 0)]; });
      await page.evaluate("document.querySelector('[data-id=\"hall:kept\"]')?.click()"); await sleep(500);
      const got = (await world((w) => w.players[0].gems)) - before;
      check(got === kept || got === 40, `TAKE at the Hall should hand over the strongroom (${got} gems of ${kept})`);
      await shot('hire-hall-taken');
      await key('e', 400);
    }
    // (the household is let go again: the parts after this one find the world as it was)
    await world((w) => { const c = w.overworld.cast; for (const h of [...(c.hands || [])]) window.__dst.dismiss(h.id); delete c.stores; for (const q of w.players) q.menu = null; });
    check((await hands()).length === 0, 'Dismissed, the household should be empty');
  } // (end of part "hire")

  if (part('school')) { // ===================================== part "school" (DST_ONLY=school): Phase 4, piece 5, a school's trial
    const talkUp = () => page.evaluate("window.__dst.domScreens().includes('talk')");
    const stand = (x, y) => world(`(w) => { const p = w.players[0]; p.menu = null; p.x = ${x}; p.y = ${y}; }`);
    const talk = () => world((w) => { const m = w.players[0].menu; return m && m.kind === 'talk' ? { who: m.who, bout: m.talk?.bout ?? null, last: m.talk?.log[m.talk.log.length - 1] ?? null } : null; });
    const place = await world((w) => { for (const q of w.players) q.menu = null; const o = w.overworld; delete o.cast.member; delete o.cast.tried; const s = o.settlements.filter((x) => window.__dst.rooms(x.node).includes('school')).sort((a, b) => b.people - a.people)[0]; return s ? { node: s.node, name: s.name } : null; });
    check(place, 'A world should have a place with a school court');
    await page.evaluate('window.__dst.enterPlace(' + place.node + ')'); await sleep(1200);
    check(await page.evaluate("window.__dst.enterRoom('school')"), "The school's court should be walked into"); await sleep(1200);
    const snap = () => world((w) => { const p = w.players[0]; return { t: Math.round(w.time * 10) / 10, angry: w.enemies.filter((e) => e.who && e.angry).map((e) => e.who + ':' + Math.round(e.hp) + '/' + Math.round(e.maxHp)), allies: (w.allies || []).map((a) => a.kind + ':' + (a.hand ?? '')), machines: (p.machines || []).length, robe: p.robe?.art ?? null, boots: p.boots?.art ?? null, price: (w.overworld.wanted ?? []).map((x) => x.gems), shots: w.projectiles.map((s) => JSON.stringify(s).slice(0, 300)), gear: [p.weapon?.baseId, p.weapon?.skill ?? p.weapon?.ability ?? null, p.offhand?.baseId, p.form, JSON.stringify(p.binds).slice(0, 200), p.fireHeld, p.drawing, p.burstLeft, p.charge], input: JSON.stringify(window.__dst.lastInput?.() ?? null).slice(0, 300), zones: w.zones.length, waves: w.shockwaves.length, parley: !!w.parley, menu: p.menu?.kind ?? null, notices: window.__dst.notices().slice(-5).map((n) => n.text) }; });
    const snaps = [await snap()];
    // (a season's turn lays a room's people anew: the check waits for them, a few seconds at most)
    let all = await page.evaluate('window.__dst.bodies()');
    for (let n = 0; n < 10 && !all.some((x) => /first disciple/.test(x.what || '')); n++) { await sleep(500); all = await page.evaluate('window.__dst.bodies()'); }
    const first = all.find((x) => /first disciple/.test(x.what || ''));
    check(first, 'The first disciple should stand in the court (part school): ' + JSON.stringify(all.map((x) => x.what)) + ' ' + JSON.stringify(await world((w) => ({ test: w.test || null, status: w.status, loc: w.loc, day: w.overworld.day, battle: !!w.battle, held: !!w.overworld.cast.held, enemies: w.enemies.length, people: w.overworld.cast.people.filter((q) => q.node === w.loc.node).length }))));
    snaps.push(await snap());
    let spoke = false;
    for (const [dx, dy] of [[-44, 30], [44, 30], [0, 40], [-40, -6], [40, -6], [-44, 30], [44, 30]]) {
      if (snaps.length < 6) snaps.push(await snap());
      // (where he stands NOW: a season's turn may have laid the room's people anew since he was first seen)
      const now = (await page.evaluate('window.__dst.bodies()')).find((x) => x.who === first.who) ?? first;
      await stand(now.x + dx, now.y + dy); await sleep(200);
      await key('e', 400);
      if (await talkUp() && (await talk())?.who === first.who) { spoke = true; break; }
      await world((w) => { w.players[0].menu = null; }); await sleep(150);
    }
    check(spoke, 'E beside the first disciple should open the panel: ' + JSON.stringify(snaps) + ' ' + JSON.stringify(await world((w) => { const p = w.players[0], e = w.enemies.find((x) => x.who && x.who[0] === 'p'); return { menu: p.menu?.kind ?? null, me: [Math.round(p.x), Math.round(p.y)], him: e ? { x: Math.round(e.x), y: Math.round(e.y), peace: !!e.peace, angry: !!e.angry, dead: !!e.dead } : null, spar: !!w.spar, parley: !!w.parley, held: !!w.overworld.cast.held, hands: (w.overworld.cast.hands || []).length, bodies: w.enemies.filter((x) => x.who).length, angry: w.enemies.filter((x) => x.who && x.angry).length }; })));
    await key('p', 500);
    let t = await talk();
    check(t && t.bout === 'trial' && /touches of yours/.test(t.last.says), 'SPAR should be answered with the trial: ' + JSON.stringify(t));
    await shot('school-the-trial-named');
    await key('1', 600);
    let sp = await page.evaluate('window.__dst.spar()');
    // (THE TRIAL UNDER THE SPINE, Reset Pass 1: a life with no floor of the Tower cleared stands a rung below a first disciple: five touches of yours before two of his; level with him, the rank's own three and three)
    const under = await world((w) => (w.run.seals ?? 0) < 1);
    check(sp && sp.needYou === (under ? 5 : 3) && sp.needHim === (under ? 2 : 3) && !(await talkUp()), 'Standing to it should begin the bout: ' + JSON.stringify(sp));
    await sleep(900); await shot('school-the-drill');
    // (a real swing at him, and his at you: nobody is hurt)
    const hp = await world((w) => w.players[0].hp);
    const at = await world((w) => { const e = w.enemies.find((x) => x.id === w.spar.foe), p = w.players[0]; p.x = e.x - 40; p.y = e.y; return { x: e.x, y: e.y }; });
    await page.mouse.move(700, 360); await page.mouse.down(); await sleep(3000); await page.mouse.up();
    await shot('school-the-bout');
    sp = await page.evaluate('window.__dst.spar()');
    const hpNow = await world((w) => w.players[0].hp);
    check(hpNow >= hp, 'Nobody should be hurt in a bout: ' + hp + ' then ' + hpNow + ' ' + JSON.stringify(sp));
    // (the rest of the touches are given, so that the part does not hang on the dice of a fight)
    for (let n = 0; n < 6; n++) { const now = await page.evaluate('window.__dst.spar()'); if (!now || now.over !== undefined) break; await page.evaluate('window.__dst.sparTouch()'); await sleep(150); }
    await sleep(400);
    const m = await page.evaluate('window.__dst.member()');
    sp = await page.evaluate('window.__dst.spar()');
    check(m && m.r === 1 ? true : sp && sp.won === false, 'The bout should end with a rank, or be lost fairly: ' + JSON.stringify([m, sp]));
    await shot('school-the-bout-over');
    for (const x of await page.evaluate('[...window.__dst.textFaults(), ...(window.__dst.buttonFaults ? window.__dst.buttonFaults() : [])]')) faults.push('a bout: ' + x);
    await sleep(3000);
    check(!(await page.evaluate('window.__dst.spar()')), 'The bout should be cleared away');
    check((await page.evaluate('window.__dst.bodies()')).some((x) => x.who === first.who && x.peace), 'He should be at peace again');
    // (a student now: the same man offers practice, and names why the next trial is not his)
    if (m) {
      await world((w) => { w.overworld.cast.tried = {}; });
      const b = (await page.evaluate('window.__dst.bodies()')).find((x) => x.who === first.who);
      for (const [dx, dy] of [[-44, 30], [44, 30], [0, 40]]) { await stand(b.x + dx, b.y + dy); await sleep(200); await key('e', 400); if (await talkUp()) break; }
      await key('p', 500);
      t = await talk();
      check(t && t.bout === 'practice', 'A student should be offered a bout for practice: ' + JSON.stringify(t));
      await shot('school-practice-offered');
      await key('2', 400);
      await world((w) => { w.players[0].menu = null; }); await sleep(300);
      await key('Tab'); await sleep(300); await click(309, 68); await sleep(500);
      await shot('school-people-page');
      await key('Escape', 400); await key('Tab'); await sleep(300);
    }
    const home = await world((w) => { for (const q of w.players) q.menu = null; delete w.overworld.cast.member; return w.overworld.home; });
    await page.evaluate('window.__dst.enterPlace(' + home + ')'); await sleep(1200);
  } // (end of part "school")

  if (part('parley')) { // ===================================== part "parley" (DST_ONLY=parley): Phase 4, piece 6, words in a fight, and losing to people
    const menuKind = () => world((w) => w.players[0].menu?.kind ?? null);
    const parley = () => page.evaluate('window.__dst.parley()');
    const beside = () => world((w) => { const id = window.__dst.voiceTo(); const p = w.players[0]; const all = w.enemies.filter((e) => !e.dead && !e.cart && e.party !== undefined); const e = all.find((x) => x.id === id) ?? all.sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0))[0]; if (!e) return false; p.menu = null; p.x = e.x - 60; p.y = e.y + 10; return true; });
    const was = await world((w) => { const p = w.players[0], o = w.overworld; window.__parties = o.parties; o.parties = []; for (const q of w.players) q.menu = null; delete o.cast.taken; delete o.cast.held; return { gems: p.gems, pack: { ...p.pack }, camps: o.nodes.map((n) => n.camp) }; });
    await page.evaluate('window.__roadsOn = true');
    await world((w) => { w.cheats.roads = false; });
    await god();
    const band = await page.evaluate('window.__dst.roadBand()');
    check(band, 'There should be a wild place beside a settlement, to put a band on its road');
    await world('(w) => { const c = w.overworld.nodes[' + band.from + '].camp; if (c) c.chest = [0, 0, 0, 0, 300]; w.players[0].gems = 777; }');
    check(await page.evaluate('window.__dst.onRoad(' + band.to + ', ' + band.from + ', 0)'), 'The party should be set down on the band\'s road'); await sleep(1500);
    let m = (await page.evaluate('window.__dst.musters()')).find((x) => x.party === band.party);
    check(m && m.stood >= 4, 'The band should stand round the road as bodies: ' + JSON.stringify(m));
    check((await page.evaluate('window.__dst.voiceTo()')) === null, 'Nobody is spoken to with V while no steel is drawn');
    // steel is drawn (one of them is cut down), and you stand beside the one who speaks for them
    await page.evaluate('window.__dst.strike(' + band.party + ', "guards", ' + (m.stood - 1) + ')'); await sleep(250);
    await world((w) => { w.players[0].menu = null; });
    check(await beside(), 'One of the band should stand to be spoken to'); await sleep(400);
    check((await page.evaluate('window.__dst.voiceTo()')) !== null, 'With steel drawn, the one who speaks for them can be spoken to');
    await shot('parley-the-speak-mark');
    await key('v', 300);
    check((await menuKind()) !== 'parley', 'V is a bind and should not open the words (the owner, N152)');
    // LEFT ALT IS HEARD AS IT COMES UP, and never after the window was left with it held (Alt+Tab; the owner, archive N153)
    await page.keyboard.down('AltLeft'); await sleep(150);
    check((await menuKind()) !== 'parley', 'Left Alt should not speak before it is let go');
    await page.evaluate("window.__dst.game.events.emit('blur')"); await sleep(150);
    await page.keyboard.up('AltLeft'); await sleep(300);
    check((await menuKind()) !== 'parley', 'Left Alt let go after the window was left should say nothing');
    check(await page.evaluate('window.__dst.paused()'), 'Leaving the window should pause the game');
    await key('Tab', 300);
    check(!(await page.evaluate('window.__dst.paused()')), 'Tab should take the pause off again');
    await world((w) => { w.players[0].menu = null; });
    check(await beside(), 'One of the band should stand to be spoken to'); await sleep(400);
    // (the plan's line 10: a REAL Left Alt is kept from the browser, down and up, and the page keeps the keyboard)
    await page.evaluate("window.__alt = {}; for (const k of ['keydown', 'keyup']) window.addEventListener(k, (e) => { if (e.code === 'AltLeft') window.__alt[k] = e.defaultPrevented; })");
    await key('AltLeft', 500);
    const alt = await page.evaluate('({ ...window.__alt, focus: document.hasFocus() })');
    check(alt.keydown === true && alt.keyup === true && alt.focus === true, 'A real Left Alt should be kept from the browser, down and up, and the game keep the keyboard: ' + JSON.stringify(alt));
    let s = await parley();
    check(s && s.mode === 'you' && s.rows.length === 4 && (await menuKind()) === 'parley', 'Left Alt should open the strip with four things to say: ' + JSON.stringify(s));
    await shot('parley-the-strip');
    { const day = await world((w) => w.overworld.day); await sleep(700); check((await world((w) => w.overworld.day)) === day, 'The world should stand still while the strip is up'); }
    await key('2', 500);
    s = await parley();
    check(s && s.said, 'An answer should be told: ' + JSON.stringify(s));
    await shot('parley-what-came-of-it');
    await sleep(3200);
    check((await parley()) === null && (await menuKind()) === null, 'The strip should pass by itself');
    check((await page.evaluate('window.__dst.voiceTo()')) === null, 'A party is spoken to once');
    // half of them are down: their leader calls the halt
    m = (await page.evaluate('window.__dst.musters()')).find((x) => x.party === band.party);
    if (m && !m.peace) {
      await page.evaluate('window.__dst.strike(' + band.party + ', "guards", ' + Math.floor(m.stood / 2) + ')'); await sleep(200);
      await beside(); await sleep(600);
      s = await parley();
      check(s && s.mode === 'halt', 'With half of them down their leader should call a halt: ' + JSON.stringify(s));
      await shot('parley-the-halt');
      const gems = await world((w) => w.players[0].gems);
      await key('1', 500);
      await shot('parley-the-halt-answered');
      await sleep(3200);
      m = (await page.evaluate('window.__dst.musters()')).find((x) => x.party === band.party);
      const now = await world((w) => w.players[0].gems);
      check((await parley()) === null && (!s.rows.some((r) => r.id === 'accept') || (m && m.peace)), 'A halt accepted should end the fight: ' + JSON.stringify(m));
      check(now >= gems && now <= gems + 300, 'A purse thrown down is the chest\'s own gems: ' + gems + ' -> ' + now);
    }
    // ---- LOSING TO PEOPLE: worked in the band's camp
    await world((w) => { delete w.overworld.cast.taken; w.players[0].menu = null; w.players[0].gems = 400; });
    check(await page.evaluate('window.__dst.takenBy({ party: ' + band.party + ' }, "labour")'), 'A band should take you to its camp'); await sleep(1500);
    let h = await page.evaluate('window.__dst.held()');
    check(h && h.rows.length === 3 && (await page.evaluate("window.__dst.domScreens().includes('held')")), 'The held screen should be up with three ways out: ' + JSON.stringify(h));
    check((await world((w) => w.loc.kind)) === 'room', 'You should be in a room of their camp');
    await shot('held-worked-in-a-camp');
    await key('Escape', 400);
    check((await menuKind()) === 'held', 'A held party cannot close the screen and walk away');
    await key('1', 1500);
    check((await page.evaluate('window.__dst.held()')) === null && (await world((w) => w.loc.kind)) === 'overworld', 'Served, you should be let go at a place with people');
    await shot('held-let-go');
    // ---- the law's cell
    await world((w) => { delete w.overworld.cast.taken; w.players[0].menu = null; w.players[0].gems = 400; });
    check(await page.evaluate('window.__dst.takenBy({ who: "f0:0" }, "cell")'), 'The watch should take you to a cell'); await sleep(1500);
    h = await page.evaluate('window.__dst.held()');
    check(h && h.rows.map((r) => r.id).join() === 'serve,pay,break', 'The cell should have three ways out: ' + JSON.stringify(h));
    check((await world((w) => (w.loc.kind === 'room' ? w.loc.room : null))) === 'hall' && (await world((w) => w.players[0].gems)) === 0, 'You should be in the Town Hall with your purse taken');
    await shot('held-the-cell');
    { const day = await world((w) => w.overworld.day); await sleep(1500); check((await world((w) => w.overworld.day)) > day, 'The days should pass in a cell'); }
    await key('3', 900);
    check((await menuKind()) === null && (await world((w) => w.enemies.filter((e) => !e.dead && e.angry && !e.peace).length)) >= 2, 'Breaking out, the guards should draw steel');
    await shot('held-breaking-out');
    await world((w) => { for (const e of w.enemies) if (e.who) e.hp = 0, e.dead = true; });
    check(await page.evaluate('window.__dst.leaveRoom ? window.__dst.leaveRoom() : false') !== false, 'The door should be walked out of'); await sleep(1200);
    check((await page.evaluate('window.__dst.held()')) === null && (await world((w) => w.players[0].gems)) === 400, 'Out of the door you are free, with your purse');
    // (as it was)
    await world('(w) => { const o = w.overworld, p = w.players[0]; o.parties = window.__parties ?? o.parties; const camps = ' + JSON.stringify(was.camps) + '; o.nodes.forEach((n, i) => { n.camp = camps[i]; }); p.gems = ' + was.gems + '; p.pack = ' + JSON.stringify(was.pack) + '; p.menu = null; delete o.cast.taken; delete o.cast.held; delete o.cast.owed; delete o.wanted; w.cheats.roads = true; }');
    await page.evaluate('window.__roadsOn = false');
    const home = await world((w) => w.overworld.home);
    await page.evaluate('window.__dst.enterPlace(' + home + ')'); await sleep(1200);
  } // (end of part "parley")

  if (part('fate')) { // ======================================= part "fate" (DST_ONLY=fate): Phase 4, piece 7, the Fate Prelude and the test room's four scenes of people
    const menuKind = () => world((w) => w.players[0].menu?.kind ?? null);
    const prelude = () => page.evaluate('window.__dst.prelude()');
    const up = (id) => page.evaluate("window.__dst.domScreens().includes('" + id + "')");
    // ---- THE FATE PRELUDE, opened on this world as the game opens it on a new life
    const was = await world((w) => { const p = w.players[0], c = w.overworld.cast; for (const q of w.players) q.menu = null; delete c.fate; return { gems: p.gems, pillars: w.run.pillars ? { ...w.run.pillars } : null, minds: c.people.map((q) => (q.mind ? { ...q.mind } : null)), owed: c.owed ? [...c.owed] : null }; });
    check(await page.evaluate('window.__dst.openPrelude()'), 'The Fate Prelude should open on a world that has not been dealt it'); await sleep(700);
    let v = await prelude();
    check(v && v.n === 1 && v.of === 3 && v.rows.length === 2 && (await up('prelude')) && (await menuKind()) === 'prelude', 'Its first card should be up, with two answers: ' + JSON.stringify(v));
    check(v && !/[{}]|undefined/.test([v.title, v.text, ...v.rows.flatMap((r) => [r.label, r.hint])].join(' ')), 'A card should be filled with a real person and place: ' + JSON.stringify(v));
    await shot('fate-the-first-card');
    await key('Escape', 400);
    check((await menuKind()) === 'prelude', 'A card is answered or skipped, not closed');
    await key('1', 700);
    v = await prelude();
    check(v && v.n === 2 && v.told, 'An answer should be told, and the second card dealt: ' + JSON.stringify(v));
    await shot('fate-the-second-card');
    await key('3', 700);
    v = await prelude();
    check(v && v.n === 3 && !v.told, 'SKIP THIS CARD should deal the third: ' + JSON.stringify(v));
    await shot('fate-the-third-card');
    await key('2', 900);
    check((await prelude()) === null && (await menuKind()) === null && !(await up('prelude')), 'After the third card the life should begin');
    await shot('fate-the-life-begins');
    { const got = await world((w) => ({ picks: w.overworld.cast.fate.picks.length, p: w.run.pillars })); check(got.picks === 2, 'Two cards were answered: ' + JSON.stringify(got)); }
    check(!(await page.evaluate('window.__dst.openPrelude()')), 'A world is dealt its prelude once');
    // (as it was)
    await world('(w) => { const p = w.players[0], c = w.overworld.cast, was = ' + JSON.stringify(was) + '; p.gems = was.gems; if (was.pillars) w.run.pillars = was.pillars; else delete w.run.pillars; c.people.forEach((q, i) => { if (was.minds[i]) q.mind = was.minds[i]; else delete q.mind; }); if (was.owed) c.owed = was.owed; else delete c.owed; c.fate = { day: Math.floor(w.overworld.day), picks: [] }; }');

    // ---- THE TEST ROOM'S FOUR SCENES OF PEOPLE
    await page.evaluate("window.__dst.testRoom('stranger')"); await sleep(1800);
    check(await world((w) => w.test === 'stranger' && w.loc.kind === 'room' && w.loc.room === 'inn'), 'THE INN: A STRANGER should begin inside an inn');
    { const all = await page.evaluate('window.__dst.bodies()'); check(all.length >= 1, 'Its people should be in it: ' + JSON.stringify(all.map((x) => x.what))); 
      await shot('scene-the-inn');
      let spoke = false;
      // (one who stands at the counter is behind the counter's own screen: anybody of the room will do)
      for (const b of [...all].reverse().slice(0, 5)) for (const [dx, dy] of [[-44, 30], [44, 30], [0, 40]]) {
        if (spoke) break;
        await world('(w) => { const p = w.players[0]; p.menu = null; p.x = ' + (b.x + dx) + '; p.y = ' + (b.y + dy) + '; }'); await sleep(200);
        await key('e', 500);
        if (await up('talk')) { spoke = true; break; }
        await world((w) => { w.players[0].menu = null; }); await sleep(150);
      }
      check(spoke, 'E beside someone in the inn should come to speaking with them');
      await shot('scene-the-inn-speaking');
      await key('Escape', 400);
    }
    await page.evaluate("window.__dst.testRoom('trial')"); await sleep(1800);
    check(await world((w) => w.test === 'trial' && w.loc.kind === 'room' && w.loc.room === 'school'), "THE SCHOOL: A TRIAL should begin inside a school's court");
    { const all = await page.evaluate('window.__dst.bodies()'); check(all.some((x) => /first disciple/.test(x.what || '')), 'The first disciple should stand in the court: ' + JSON.stringify(all.map((x) => x.what))); }
    await shot('scene-the-school');
    await page.evaluate("window.__dst.testRoom('parley')"); await sleep(1800);
    check(await world((w) => w.test === 'parley' && w.loc.kind === 'land' && !w.players[0].menu), 'THE ROAD: A PARLEY should begin on a real road of the test world');
    { const m = (await page.evaluate('window.__dst.musters()'))[0]; check(m && m.stood >= 2, 'Its band should lie on the road: ' + JSON.stringify(m)); }
    await shot('scene-the-road');
    await page.evaluate("window.__dst.testRoom('cell')"); await sleep(1800);
    { const h = await page.evaluate('window.__dst.held()'); check(h && h.rows.length === 3 && (await up('held')) && await world((w) => w.test === 'cell' && w.loc.kind === 'room' && w.loc.room === 'hall' && w.players[0].gems === 0), 'THE HALL: A CELL should begin held in a Town Hall, the purse taken: ' + JSON.stringify(h)); }
    await shot('scene-the-cell');
    await key('2', 1500);
    check((await page.evaluate('window.__dst.held()')) === null && await world((w) => w.loc.kind === 'overworld' && w.players[0].gems > 0 && w.players[0].gems < 300), 'Paid, you should walk out with the rest of your purse');
    await shot('scene-the-cell-paid');
    await key('Tab'); await sleep(300);
    await click(800, 618); await sleep(900);
    check((await scene()) === 'title', 'Leaving the test room should go to the title screen');
    await key('Enter', 1800);
    check((await scene()) === 'game' && await world((w) => !w.test && w.loc.kind === 'overworld'), 'CONTINUE after the test room should bring back the journey');
  } // (end of part "fate")

  if (part('people')) { // ===================================== part "people" (DST_ONLY=people): Phase 4, piece 1, the inspector's THE PEOPLE
    const st = () => page.evaluate('window.__dst.peopleBox()');
    const up = () => page.evaluate("window.__dst.domScreens().includes('people')");
    const home = await world((w) => { for (const q of w.players) q.menu = null; return w.overworld.home; });
    await page.evaluate('window.__dst.enterPlace(' + home + ')'); await sleep(1500);
    const cast = await world((w) => { const c = w.overworld.cast; if (!c) return null; const most = [...c.people].sort((a, b) => (b.kin.length + b.ties.length) - (a.kin.length + a.ties.length))[0]; return { named: c.people.length, movers: c.people.filter((p) => p.mover).length, folk: Object.values(c.folk).reduce((n, l) => n + l.length, 0), ruler: c.people.find((p) => p.post && p.post.k === 'ruler').id, most: most.id, schools: c.schools.length }; });
    check(cast && cast.named >= 120 && cast.named <= 260 && cast.movers >= 18 && cast.folk >= 100 && cast.schools >= 5, 'A world should have its people: ' + JSON.stringify(cast));
    await key('Tab'); await click(128, 698); await sleep(300);
    check(await page.evaluate('window.__dst.inspect()'), 'WORLD INSPECTOR on the pause screen should open the inspector');
    await shot('people-inspector-buttons');
    await click(1091, 609); await sleep(500);
    check(await up() && await page.evaluate('window.__dst.domModal()'), 'THE PEOPLE in the inspector should open the box of the people');
    let s = await st();
    check(s.tier === 'EVERYONE' && s.rows === cast.named + cast.folk && s.card >= 6, 'THE PEOPLE should list everyone, with a card open: ' + JSON.stringify(s));
    await shot('people-everyone');
    await key('2', 300); s = await st();
    check(s.tier === 'MOVERS' && s.rows === cast.movers, '[2] should show the movers of the continent only: ' + JSON.stringify(s));
    await page.click('#dst-dom [data-id="people:p' + cast.ruler + '"]'); await sleep(300);
    check((await st()).picked === 'p' + cast.ruler, 'A click on a ruler should open his card');
    await shot('people-a-ruler');
    await key('3', 300); s = await st();
    check(s.tier === 'NOTABLES' && s.rows === cast.named - cast.movers, '[3] should show the notables of the places only: ' + JSON.stringify(s));
    await shot('people-notables');
    await key('4', 300); s = await st();
    check(s.tier === 'RESIDENTS' && s.rows === cast.folk && s.picked[0] === 'f' && s.card === 6, '[4] should show the residents only, one of them picked: ' + JSON.stringify(s));
    await shot('people-residents');
    // the fullest card there is: whoever has the most kin and ties
    await key('1', 300);
    await page.click('#dst-dom [data-id="people:p' + cast.most + '"]'); await sleep(300);
    await shot('people-most-ties');
    await key('Escape', 300);
    check(!(await up()) && await page.evaluate('window.__dst.inspect()'), 'ESC should close the box of the people and leave the inspector up');
    // a year on, the people are still there and the box still opens (the season's rules ran with them)
    await click(417, 609); await sleep(500);
    await click(1091, 609); await sleep(500);
    check(await up() && (await st()).rows > 250, 'THE PEOPLE should open again after a year has gone by');
    await shot('people-a-year-on');
    await key('Escape', 300);
    await click(1152, 609); await sleep(200); await key('Tab', 400);
    check(!(await page.evaluate('window.__dst.paused()')), 'The pause screen should close after the inspector');
  } // (end of part "people")

  if (part('spine')) { // ====================================== part "spine" (DST_ONLY=spine): Reset Pass 1, piece 1B, the spine, the alarm, the fall
    const faultsNow = async (what) => { for (const x of await page.evaluate('[...window.__dst.textFaults(), ...(window.__dst.buttonFaults ? window.__dst.buttonFaults() : [])]')) faults.push(what + ': ' + x); };
    const said = async () => (await page.evaluate('window.__dst.notices()')).map((x) => (typeof x === 'string' ? x : x.text ?? ''));
    const state = () => world((w) => { const p = w.players[0]; return { rung: w.run.seals ?? 0, alarm: w.alarm ? { up: !!w.alarm.up, militia: w.alarm.militia } : null, fallen: w.fallen ? w.fallen.lines : null, broken: w.run.broken ? w.run.broken.until - w.overworld.day : 0, hp: p.hp, max: p.maxHp, dead: p.dead, gems: p.gems, menu: p.menu?.kind ?? null, loc: w.loc.kind, drawn: w.enemies.filter((e) => e.rung !== undefined && !e.dead && !e.peace).length, ranked: w.enemies.filter((e) => e.rung !== undefined && !e.dead).length }; });
    await world((w) => { for (const q of w.players) q.menu = null; w.cheats.roads = true; w.cheats.god = true; delete w.run.seals; delete w.run.broken; });
    const home = await world((w) => w.overworld.home);
    await page.evaluate('window.__dst.enterPlace(' + home + ')'); await sleep(1500);
    let s = await state();
    check(s.rung === 0 && s.ranked >= 4, 'A village should have its watch and its people on the ladder: ' + JSON.stringify(s));
    // A BLOW THAT IS SEEN: stood by one of the village's people who has somebody in sight, and struck
    const mark = await world((w) => { const p = w.players[0]; const all = w.enemies.filter((e) => e.who && !e.dead && e.peace); const e = all.find((x) => all.some((y) => y !== x && Math.hypot(x.x - y.x, x.y - y.y) < 360)) ?? all[0]; if (!e) return null; p.x = e.x + 46; p.y = e.y + 8; return { id: e.id, who: e.who }; });
    check(mark, 'A village should have somebody to strike');
    await sleep(400);
    await key('h', 300);
    check(await page.evaluate('window.__dst.hit(' + mark.id + ', 1)'), 'The check should be able to strike one of the village');
    // (a blow on one of its people is a price on your head: the first of the watch to draw challenges you, and the world waits for the answer)
    let asked = null;
    for (let i = 0; i < 12 && !asked; i++) { await sleep(300); asked = await world((w) => (w.parley ? { mode: w.parley.mode, price: w.parley.price ?? 0 } : null)); }
    if (asked) {
      check(asked.mode === 'challenge' && asked.price > 0, 'The watch should challenge one with a price on his head: ' + JSON.stringify(asked));
      await sleep(500);
      await shot('spine-the-watch-challenges'); await faultsNow('the challenge of the watch');
      await key('3', 500); // STRIKE: words are done
      check(await world((w) => !w.parley || !!w.parley.said), 'STRIKE should answer the challenge');
    }
    await sleep(3200);
    s = await state();
    check(s.alarm && s.alarm.up, 'A blow that was seen should raise the alarm within three seconds: ' + JSON.stringify(s));
    check(s.drawn >= 2, 'The watch should have drawn: ' + JSON.stringify(s));
    await shot('spine-the-alarm-is-raised'); await faultsNow('the alarm raised');
    // THE WATCH COMES AT A RUN: within twelve seconds every guard stands near
    await sleep(7000);
    const near = await world((w) => { const p = w.players[0]; return w.enemies.filter((e) => e.rung !== undefined && !e.dead && !e.peace && Math.hypot(e.x - p.x, e.y - p.y) < 520).length; });
    check(near >= 2, 'The watch should have come to the alarm: ' + near);
    await shot('spine-the-watch-has-come'); await faultsNow('the watch come');
    // one who stands above you: his level in red, and the first blow says what it is worth
    const guard = await world((w) => { const p = w.players[0]; const g = w.enemies.filter((e) => e.rung > 0 && !e.dead && !e.peace).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; return g ? { id: g.id, rung: g.rung } : null; });
    check(guard, 'One of the watch should stand above a fresh life');
    await page.evaluate('window.__dst.hit(' + guard.id + ', 5)'); await sleep(500);
    check((await said()).some((x) => /of the Tower above you/.test(x)) && (await said()).some((x) => /Your blows are worth 40 in 100 on him/.test(x)), 'The first blow on one above you should say what it is worth: ' + JSON.stringify(await said()));
    for (let i = 0; i < 40 && !(await said()).slice(0, 2).some((x) => /Your blows are worth/.test(x)); i++) await sleep(250);
    await sleep(350);
    await shot('spine-one-who-stands-above-you');
    // THE FALL: the watch fells a fresh life, and the dark screen tells it
    await world((w) => { const p = w.players[0]; w.cheats.god = false; p.hp = 1; p.invuln = 0; });
    for (let i = 0; i < 40 && !(await state()).fallen; i++) { await sleep(500); if (i === 24) await page.evaluate('window.__dst.killMe()'); }
    s = await state();
    check(s.fallen && s.fallen.some((x) => /YOU ARE BROKEN for 2 days/.test(x)) && s.fallen.some((x) => /6 hours pass/.test(x)), 'A fall on the land should be told on the dark screen: ' + JSON.stringify(s));
    check((await page.evaluate('window.__dst.domScreens()')).includes('fallen'), 'The dark screen should be up');
    await sleep(600);
    await shot('spine-fallen'); await faultsNow('the fall told');
    await key('1', 900);
    s = await state();
    check(!s.fallen && !s.dead && s.broken > 1.9 && !s.alarm, 'Up again, the party should be Broken for two days, and the alarm over: ' + JSON.stringify(s));
    if (s.menu === 'held') {
      // (the watch took it to the cell: held and Broken at once. It serves its days, and falls once more, to nobody)
      await sleep(500);
      await shot('spine-held-and-broken'); await faultsNow('held, and Broken');
      await key('1', 1800);
      check((await page.evaluate('window.__dst.held()')) === null, 'Served, the party should be let go');
      await page.evaluate('window.__dst.enterPlace(' + home + ')'); await sleep(1200);
      await world((w) => { w.cheats.god = false; delete w.run.broken; });
      await page.evaluate('window.__dst.killMe()');
      for (let i = 0; i < 24 && !(await state()).fallen; i++) await sleep(500);
      s = await state();
      check(s.fallen && s.fallen.some((x) => /You come to in /.test(x)), 'Fallen to nobody, the party should come to in the place it fell in: ' + JSON.stringify(s));
      await sleep(500);
      await shot('spine-fallen-to-nobody'); await faultsNow('the fall to nobody told');
      await key('1', 900);
      s = await state();
    }
    check(!s.fallen && !s.dead && s.broken > 1.9 && s.loc === 'overworld', 'Up again, the party should be Broken for two days, in the place it fell in: ' + JSON.stringify(s));
    await world((w) => { w.cheats.god = true; });
    await sleep(600);
    await shot('spine-broken-on-the-hud'); await faultsNow('Broken on the HUD');
    // THE HEALER MENDS IT, for gems by the day left
    await world((w) => { w.players[0].gems = Math.max(w.players[0].gems, 600); });
    await goTo('healer'); await sleep(300); await key('e', 600);
    s = await state();
    check(s.menu === 'healer', 'E at the healer should open the healer: ' + JSON.stringify(s));
    await shot('spine-the-healer-mends'); await faultsNow('the healer, Broken');
    const before = s.gems;
    await key('2', 600);
    s = await state();
    check(s.broken === 0 && s.gems < before, 'The healer should mend what is broken, for gems: ' + JSON.stringify(s));
    await world((w) => { w.players[0].menu = null; });
    // WHAT CANNOT BE PARRIED: a guardian in its second half, its ring or its walls in crimson and gold
    await page.evaluate('window.__dst.enterTower(0, 0)'); await sleep(1200);
    const boss = await world((w) => { const p = w.players[0], br = w.floor.bossRoom, e = w.enemies.find((x) => x.bossRoom && !x.dead && x.maxHp > 500); if (!e) return null; p.x = (br.tx + br.tw / 2) * 48; p.y = (br.ty + br.th - 3) * 48; e.hp = Math.min(e.hp, e.maxHp * 0.3); return { id: e.id, type: e.type }; });
    check(boss, 'The first floor should have a guardian');
    let ring = 0;
    for (let i = 0; i < 240 && !ring; i++) { await sleep(250); ring = await world((w) => w.projectiles.filter((q) => !q.fromPlayer && q.unblockable).length); }
    check(ring > 0, 'A guardian in its second half should loose something that cannot be parried (' + (boss && boss.type) + ')');
    await sleep(250);
    await shot('spine-what-cannot-be-parried');
    // ITS FALL IS A RUNG: the gold line, and the village's watch is level with you
    // (a guardian with a warband: the floor is cleared when the last of its room has fallen)
    for (const id of await world((w) => w.enemies.filter((x) => x.bossRoom && !x.dead).sort((a, b) => a.maxHp - b.maxHp).map((x) => x.id))) await page.evaluate('window.__dst.hit(' + id + ', 1e9)');
    await sleep(900);
    s = await state();
    check(s.rung === 1, 'A guardian\'s fall should put the life on rung 1: ' + JSON.stringify(s));
    check((await said()).some((x) => /You stand on rung 1 of the Tower/.test(x)), 'The rung should be told: ' + JSON.stringify(await said()));
    // (the lane shows two lines at a time: the picture waits for this one's turn)
    for (let i = 0; i < 40 && !(await said()).slice(0, 2).some((x) => /You stand on rung 1 of the Tower/.test(x)); i++) await sleep(250);
    await sleep(350);
    await shot('spine-rung-one');
    await page.evaluate('window.__dst.enterPlace(' + home + ')'); await sleep(1500);
    const again = await world((w) => { const p = w.players[0]; const g = w.enemies.filter((e) => e.rung === 1 && !e.dead && !e.who)[0] ?? w.enemies.filter((e) => e.rung === 1 && !e.dead)[0]; if (!g) return null; p.x = g.x + 60; p.y = g.y + 10; return { id: g.id }; });
    check(again, 'The village should have one of the watch on rung 1');
    await sleep(300);
    await page.evaluate('window.__dst.hit(' + again.id + ', 5)');
    // (a new visit: the watch challenges again, and is answered again)
    for (let i = 0; i < 10 && !(await world((w) => !!w.parley)); i++) await sleep(300);
    if (await world((w) => !!w.parley)) await key('3', 500);
    await sleep(2500);
    check(!(await said()).slice(-3).some((x) => /of the Tower above you/.test(x)), 'On his rung, nothing should be said of standing above');
    await shot('spine-level-with-the-watch'); await faultsNow('level with the watch');
    // (the world is left as it was found: nobody wanted, nothing broken, no rung)
    await world((w) => { const o = w.overworld; delete w.run.seals; delete w.run.broken; delete w.alarm; if (o.wanted) o.wanted.length = 0; w.cheats.god = false; for (const q of w.players) { q.menu = null; q.hp = q.maxHp; } });
    await page.evaluate('window.__dst.passTime(1)'); await sleep(300);
    await page.evaluate('window.__dst.enterPlace(' + home + ')'); await sleep(1200);
  } // (end of part "spine")

  if (part('dom')) { // ======================================== part "dom" (DST_ONLY=dom): Phase 4, piece 0, the web-page layer and the save as a file
    const screens = () => page.evaluate('window.__dst.domScreens()');
    const has = (id) => page.evaluate(`!!document.querySelector('#dst-dom [data-id="${id}"]')`);
    const noteOf = () => page.evaluate(`(document.querySelector('#dst-dom [data-id="save:note"]') || {}).textContent || ''`);
    const mineN = () => page.evaluate(`document.querySelectorAll('#dst-dom [data-id^="save:mine:"]').length`);
    const give = async (name, text) => { await page.setInputFiles('#dst-dom [data-id="save:file"]', { name, mimeType: 'application/octet-stream', buffer: Buffer.from(text, 'utf8') }); await sleep(500); };
    check((await page.evaluate('window.__dst.storageMode()')) === 'deep', 'The save should be kept in the large store (IndexedDB)');
    // ---- the pause screen: YOUR SAVE writes a file, and brings none in
    await world((w) => { w.players[0].menu = null; });
    await key('Tab'); await click(128, 68); await sleep(300);
    check((await screens()).includes('save') && await page.evaluate('window.__dst.domModal()'), 'YOUR SAVE on the pause screen should open the save box');
    check(!(await has('save:import')), 'On the pause screen the save box should bring no file in');
    await shot('dom-save-pause');
    await key('1', 400);
    const out = await page.evaluate('window.__dst.lastExport()');
    check(out && /^daotower-\d{4}-\d\d-\d\d\.daotower$/.test(out.name), 'EXPORT SAVE should write daotower-<date>.daotower: ' + JSON.stringify(out && out.name));
    const file = JSON.parse(out.text);
    check(file.file === 'DAO SPIRIT TOWER SAVE' && JSON.stringify(file.save) === await page.evaluate('window.__dst.saveText()'), 'The file should hold the whole save, as it is kept');
    await shot('dom-save-exported');
    // (a key of the game does nothing under a box: the pause screen is still up when it closes)
    await key('c', 150); await key('Escape', 300);
    check((await screens()).length === 0 && await page.evaluate('window.__dst.paused()'), 'Esc should close the save box and leave the pause screen as it was');
    // ---- the feedback box (shown here whether or not the owner's form is set up)
    await page.evaluate('window.__dst.feedbackShow()'); await sleep(300);
    await page.keyboard.type('The ledger reads well now. 1 2 3 e w s', { delay: 5 });
    await shot('dom-feedback');
    check(await page.evaluate('window.__dst.paused()') && (await screens()).includes('feedback'), 'Typing in the feedback box should not reach the game');
    await key('Escape', 300);
    check((await screens()).length === 0, 'Esc should close the feedback box');
    // ---- the wiki, by the keys, and a card on pointing
    for (let i = 0; i < 5; i++) await key('c', 120);
    check(await page.evaluate("window.__dst.pauseTab() === 'wiki'") && (await screens()).includes('wiki') && !(await page.evaluate('window.__dst.domModal()')), 'The wiki should be a web-page screen that leaves the pause screen its keys');
    await page.evaluate("document.querySelector('#dst-dom [data-id=\"wiki:all\"]').click()"); await sleep(250);
    const w0 = await page.evaluate('window.__dst.wiki()');
    await key('ArrowRight', 200); await key('ArrowDown', 200); await key('ArrowDown', 200);
    const w1 = await page.evaluate('window.__dst.wiki()');
    check(w1.section !== w0.section && w1.open && w1.open !== w0.open, 'The arrows should walk the wiki: ' + JSON.stringify([w0, w1]));
    await key('ArrowLeft', 200);
    check((await page.evaluate('window.__dst.wiki()')).section === w0.section, 'The left arrow should turn back to the section before');
    await shot('dom-wiki-keys');
    const link = await page.evaluate('window.__dst.spots().find((q) => q.what.startsWith("wiki:link:"))');
    if (link) { await page.mouse.move(link.x, link.y); await sleep(300); check(await page.evaluate("!!document.querySelector('#dst-dom [data-card]')"), 'Pointing at a line that leads to a page should open its card'); await shot('dom-wiki-card'); await page.mouse.move(640, 700); await sleep(200); }
    check(!(await page.evaluate("!!document.querySelector('#dst-dom [data-card]')")), 'A card should close when the pointer leaves');
    await page.evaluate("document.querySelector('#dst-dom [data-id=\"wiki:all\"]').click()"); await sleep(200);
    await key('c', 120); await key('Tab', 300);
    check((await screens()).length === 0, 'Leaving the pause screen should take the wiki down');
    // ---- the title: a file brought in. First the game is left as it was saved
    const before = await page.evaluate('window.__dst.saveText()');
    await key('Tab'); await click(800, 618); await sleep(900);
    check((await scene()) === 'title', 'RETURN TO THE TITLE should go to the title');
    const mine = await page.evaluate('window.__dst.saveText()'), mineFile = JSON.stringify({ file: 'DAO SPIRIT TOWER SAVE', format: 1, build: 'check', channel: 'check', when: '2026-12-27', save: JSON.parse(mine) });
    await key('f', 400);
    check((await screens()).includes('save') && await has('save:import'), 'F on the title should open the save box, with IMPORT');
    await shot('dom-save-title');
    await key('Enter', 300); // (the keys alone: the first button has them, and it is EXPORT SAVE)
    check(/Written: daotower-/.test(await noteOf()), 'Enter on the first button should export: ' + await noteOf());
    // a broken file, a file of something else, and a file of a newer build: refused in words, nothing changed
    await give('broken.daotower', mineFile.slice(0, 300));
    check(/cannot be read/.test(await noteOf()), 'A broken file should be refused in words: ' + await noteOf());
    await shot('dom-save-refused');
    await give('notes.json', '{"hello":"world"}');
    check(/not a save of this game/.test(await noteOf()), 'A file of something else should be refused: ' + await noteOf());
    await give('newer.daotower', JSON.stringify({ file: 'DAO SPIRIT TOWER SAVE', format: 1, save: { ...JSON.parse(mine), version: 999 } }));
    check(/newer build/.test(await noteOf()), 'A file of a newer build should be refused: ' + await noteOf());
    check((await page.evaluate('window.__dst.saveText()')) === mine, 'A refused file should change nothing');
    // a file with another world in it: what it holds is shown first; TAKE ONE WORLD takes that world and nothing else
    const other = JSON.parse(mine); other.worlds[0].seed += 1; other.run = null;
    const n0 = await mineN();
    await give('a-friend.daotower', JSON.stringify({ file: 'DAO SPIRIT TOWER SAVE', format: 1, build: 'a-friend-build', when: '2026-12-25', save: other }));
    check(await has('save:replace') && await has('save:take:' + other.worlds[0].seed), 'A file that reads should show what it holds, with REPLACE MY SAVE and TAKE THIS WORLD');
    check((await page.evaluate('window.__dst.saveText()')) === mine, 'Showing what a file holds should change nothing');
    await shot('dom-save-file-holds');
    await page.click('#dst-dom [data-id="save:take:' + other.worlds[0].seed + '"]'); await sleep(500);
    check((await mineN()) === n0 + 1 && /on your shelf/.test(await noteOf()), 'TAKE THIS WORLD should put the world on your shelf: ' + await noteOf());
    check(JSON.stringify(JSON.parse(await page.evaluate('window.__dst.saveText()')).run) === JSON.stringify(JSON.parse(mine).run), 'TAKE ONE WORLD should not touch your life');
    await shot('dom-save-world-taken');
    // UNDO, by the keys
    check(await has('save:undo'), 'After an import there should be one UNDO');
    await key('3', 300); await shot('dom-save-undo-ask'); await key('1', 500);
    check((await page.evaluate('window.__dst.saveText()')) === mine && (await mineN()) === n0 && !(await has('save:undo')), 'UNDO should bring back the save as it was, once');
    // REPLACE MY SAVE, asked twice, and undone
    await give('a-friend.daotower', JSON.stringify({ file: 'DAO SPIRIT TOWER SAVE', format: 1, build: 'a-friend-build', when: '2026-12-25', save: other }));
    await key('1', 300); await shot('dom-save-replace-ask');
    await key('2', 300); check(await has('save:replace') && (await page.evaluate('window.__dst.saveText()')) === mine, 'NO should go back with nothing changed');
    await key('1', 300); await key('1', 600);
    check(JSON.parse(await page.evaluate('window.__dst.saveText()')).run === null && (await scene()) === 'title', 'REPLACE MY SAVE should make the save the file\'s');
    await shot('dom-save-replaced');
    // (it is kept across a closed browser: the save, and the one UNDO)
    for (let i = 0; i < 40 && await page.evaluate('window.__dst.savePending()'); i++) await sleep(100);
    await reload();
    check(JSON.parse(await page.evaluate('window.__dst.saveText()')).run === null, 'A save brought in should still be there after the browser is closed');
    await key('f', 400); check(await has('save:undo'), 'The one UNDO should be kept across a closed browser');
    await key('3', 300); await key('1', 600);
    check((await page.evaluate('window.__dst.saveText()')) === mine, 'UNDO should bring your own save back whole');
    await key('Escape', 400);
    check((await screens()).length === 0 && (await scene()) === 'title', 'Esc should close the save box on the title');
    await shot('dom-title-after');
    await key('Enter', 1800);
    check((await scene()) === 'game' && (await page.evaluate('window.__dst.saveText()')).length > 0 && before.length > 0, 'CONTINUE should bring back the journey after all of it');
  } // (end of "dom")

  // ---------------------------------------------------------------- 10. no casino words on any menu the player can open (spot check of the data shown)
  const words = await page.evaluate('document.title');
  check(!/loot|spinn/i.test(words), 'The page title still has the old name');
} catch (e) { errors.push('SCRIPT: ' + e); } finally {
  await browser?.close();
  server.kill();
}
if (faults.length) console.error(`UNREADABLE TEXT, ${faults.length} place${faults.length > 1 ? 's' : ''} (text over text, or off the screen; the picture named is in scripts/shots):\n` + faults.join('\n'));
if (faults.length && !errors.length) errors.push('unreadable text: see the list above');
if (errors.length) { console.error('BROWSER ERRORS:\n' + errors.join('\n') + `\n(world seed ${typedSeed}: ${ALONE ? `DST_ONLY=${ONLY} ` : ''}DST_SEED=${typedSeed} npm run check:browser plays it again)`); if (ALONE) console.error(`(That was one part only: "${ONLY}".)`); process.exit(1); }
if (ALONE) console.log(`Part "${ONLY}" passed, with no console errors. Screenshots are in scripts/shots. THAT WAS ONE PART ONLY: enough for a push to the alpha; before the alpha moves to the beta, run the whole check (npm run check:browser).`);
else console.log('Browser check passed: everything in V1 and V2 worked and there were no console errors. Screenshots are in scripts/shots');
