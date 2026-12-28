// Shows the simulation on screen and feeds it the local player's input.
// All game RULES live in src/sim — this file only draws and listens. The HUD is drawn in hud.ts, the view is moved in camera.ts.

import Phaser from 'phaser';
import { heroLook, HERO_SCALE } from '../assets/hero';
import { assetImage, createAssets, heroTextures, playSound, toggleMute } from '../assets/loader';
import { ARMOR_TUNING, ARTS } from '../data/armor';
import { DIFFICULTIES, PARRY, SPARES, TILE, type DifficultyId } from '../data/balance';
import { CLOCK } from '../data/overworld';
import { CHAMPION, ENEMIES } from '../data/enemies';
import { THEMES, TILESETS } from '../data/floors';
import { FURNITURE, FURNITURE_IDS } from '../data/house';
import { FIT_SOLID, type FitLook } from '../data/rooms';
import { bodies, bodyOf, heldView, leaveRoom, openPrelude, preludeView, memberOf, parleyRows, takenBy, voiceTo, dismissHand, enterRoom, handView, handsOf, hire, hireOffers, metRows, pillarsNow, readsFrom, roomsAt, seenOf } from '../sim/sim';
import { LOOK_SIZES } from '../data/looks';
import { RARITIES } from '../data/rarities';
import { WEAPON_BASES } from '../data/weapons';
import { MASTERY, SKILLS } from '../data/mastery';
import { damagePlayer, gemIdxForValue, hurtEnemy, killEnemy, realmName } from '../sim/core';
import { armorName, effectiveStats, gearName, itemName, makeArmor, makeGear, partsOf } from '../sim/gear';
import { T_PATH } from '../sim/map';
import { fromSave } from '../sim/save';
import { shade } from '../assets/draw';
import { boardOf, counterAt, hasCounter, hasMarket, purseLeft, repairPrice, serviceAt, serviceMult, shelfOpen, buildingName, headlineOf, placeTitle, placeWords, ridesFrom, tripTo, daysWords, shopStock, enterPlace, createTestWorld, formTimeOf, allSegmentsCleared, areaHint, canGoDown, createWorld, deathRule, enterTower, floorLevel, keeperName, questAreas, segmentAt, setCheat, step, STEP, toHeaven, totalFloors, trialOf, spendPresses } from '../sim/sim';
import { CHIME_COLORS } from '../data/trials';
import { TEST_HOOKS } from './env';
import { T_ALT, T_BOSS, T_LOW, T_POOL, T_WALL, type Action, type Ally, type Enemy, type Gear, type InputCmd, type Player, type PlayerLook, type Prop, type SimEvent, type World } from '../sim/types';
import type { EndData } from './EndScene';
import { closeAllScreens, sweepScreens } from './dom';
import { setFeedbackInfo } from './feedback';
import { RES } from './main';
import { loadLook, loadSave, saveLook, writeSave } from './storage';
import { css, fitCamera, FONT, Ui } from './ui';
import { filterCameras, updateAwareness, updateCamera } from './camera';
import { drawHud, NOTICES } from './hud';
import { machineKey, machineSpun, machineState, resetMachine } from './menus/machineMenu';
import { resetSmith, smithEvent, smithKey, smithState } from './menus/smithMenu';
import { furnitureKey, plotKeyAction } from './menus/householdMenus';
import { KITCHEN } from '../data/farming';
import { DISHES } from '../sim/farming';
import { passTime } from '../sim/calendar';
import { hallKey, hallState, resetHall, setHallTab } from './menus/hallMenu';
import { campKey, resetCamp } from './menus/campMenu';
import { foundKey, foundState, foundType, foundTyping, resetFound, setFoundName, stopFoundTyping } from './menus/foundMenu';
import { abandon, chartersNear, claimAlert, hostAlert, hostLine, settleSiege, stepWorld, lawOf, setPrice, settlementAt, siteBlock, siteDangers, stageBand, stageComing, stageHostOnRoad, stageParty, stewardOf } from '../sim/sim';
import { marketKey, marketState, resetMarket, setMarketTab } from './menus/marketMenu';
import { meetKey, roadGateKey } from './menus/travelMenus';
import { parleyKey } from './menus/parleyMenu';
import { testListScroll } from './menus/pauseMenu';
import { H, rarCol, S, W, type Img } from './menus/host';
import { PAUSE_TABS } from './menus/pauseMenu';
import { resetWiki, wikiState } from './menus/wikiMenu';
import { resetWorldMap, worldMapState } from './menus/worldMapMenu';
import { inspectorState, resetInspector } from './menus/inspectorMenu';
import { peopleBoxState } from './menus/peopleBox';
import { BINDS, PRACTICE, SKILL_TABLE } from '../data/skilltable';
import { restOf } from '../sim/practice';
import { LAND_FRUIT } from '../data/resources';
import { BELT, BUFFS, THINGS, USES } from '../data/recipes';
import { BLOOD, FORMS, FORM_POWER } from '../data/blood';
import { STRAIN } from '../data/skilltable';
import { EFFECTS, ELEMENTS } from '../data/elements';
import { enemyElements } from '../sim/elements';
import { LandView } from './landView';
import { planOf, roadLine } from '../sim/continent';
import { paintLandMap } from './landMap';
import { landOf } from '../sim/chunks';
import { hereFloor, placeFloor } from '../sim/here';
import { battleLine } from '../sim/siege';
import { meetLine, musterOf, mustersOf, partyOf, standing } from '../sim/roads';
import { partyWords } from '../sim/roadwords';
import { ambushAt, shortOf } from '../sim/muster';
import { loadFloor } from '../sim/world';

interface View { spr: Img; shadow?: Img; glow?: Img; gun?: Img; extra?: Img }
/** How fast somebody strolls along a settlement's street, in pixels a millisecond (a picture's pace: no rule reads it). */
const FOLK_SPEED = 0.042;
/** How far over a road's gate its words stand (TO <PLACE>), in pixels from the gate's tile: just clear of the top of a plain gate, a wall's gatehouse, a heavy wall's (its turrets and banners are taller). */
const GATE_LABEL = [80, 88, 116];
/** A word over the land (a load picked up, a lock broken): how long it is shown in milliseconds, how far it rises, a line's height, how near two must be side by side to count as at one spot, and how far over a new word the older ones are still its list. */
const LAND_WORDS = { ms: 1900, rise: 46, line: 26, wide: 300, reach: 260 };
/** What a cart's picture hides of the ground behind it, in pixels: so far to each side of it, and so far up from its wheels. */
/** The HUD's corners on the land (screen pixels, a word's own half width allowed for): the life and gems, the date and the hint, the small map. */
const HUD_CORNERS = [{ x0: 0, y0: 0, x1: 400, y1: 124 }, { x0: 600, y0: 0, x1: 1280, y1: 82 }, { x0: 990, y0: 0, x1: 1280, y1: 286 }];
const CART_HIDES = { w: 112, h: 126 };
type Edges = { dash: boolean; parry: boolean; switchWeapon: boolean; reload: boolean; interact: boolean; art: boolean; belt: number; form: boolean; skill: number; slot: number; swapSet: boolean; map: boolean };
const noEdges = (): Edges => ({ dash: false, parry: false, switchWeapon: false, reload: false, interact: false, art: false, belt: 0, form: false, skill: 0, slot: 0, swapSet: false, map: false });

export interface StartData { mode?: 'new' | 'continue' | 'test'; difficulty?: DifficultyId; look?: PlayerLook; seed?: number; scenario?: string } // test + scenario: the test room // seed: a world chosen on the title screen

export class GameScene extends Phaser.Scene {
  /** The body that can be spoken to with V this frame (src/sim/parley.ts), or -1. */
  private speakId = -1;
  world!: World;
  private localId = 0;
  private acc = 0;
  keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private edges = noEdges();
  paused = false;
  private hitstop = 0;
  private floorG!: Phaser.GameObjects.Graphics;
  actions: Action[] = [];
  private wasDown = false;
  private wheelTurned = 0; // mouse wheel notches since the last frame
  private enemyV = new Map<number, View>();
  private playerV = new Map<number, View>();
  private projV = new Map<number, View>();
  private pickV = new Map<number, View>();
  private propV = new Map<number, View>();
  private allyV = new Map<number, View>();
  pauseTab: 'gear' | 'pack' | 'spares' | 'controls' | 'skills' | 'wiki' = 'gear';
  testList = false;
  inspect = false;
  spots: { x: number; y: number; what: string }[] = [];
  echoPick = -1; // which of the true form's things to bring into a new life
  private floorImg?: Img;
  /** the land's pictures, chunk by chunk (the continuous world: src/game/landView.ts) */
  land!: LandView;
  /** the party has just been set down somewhere: everything in sight is painted in that frame */
  private landFresh = false;
  /** on the land: some things on the map have no picture yet */
  private propsOwed = false;
  /** the rules laid the map again in this frame */
  private landLaid = false;
  /** the most enemies and allies ever on the map at once in this journey (the browser check's part `walk`) */
  private bodiesMost = 0;
  /** spots the browser check has asked to be walked to, in turn (test builds only) */
  private autoWalk: { x: number; y: number }[] = [];
  /** what each of the last frames cost, in milliseconds (the browser check's part `walk`) */
  private frameMs: number[] = [];
  /** and how long after the frame before it each came */
  private gapMs: number[] = [];
  /** which place's name was last said in the big words, and when */
  private saidPlace = { node: -1, at: -1e9 };
  hud!: Ui;
  private wui!: Ui;
  banner: { text: string; sub: string; t: number; color: string; news?: string; alert?: string } = { text: '', sub: '', t: 0, color: '#ffffff' };
  private skillTags: Record<number, { text: string; at: number }> = {}; // a weapon skill's name, rising over whoever used it
  hidden: { text: string; color: string }[] = []; // what this floor hides, told under the map
  hudCam?: Phaser.Cameras.Scene2D.Camera; // draws the HUD, the map and the menus (the main camera draws the world)
  aware = 1; // awareness: how much more of the world the view shows (1 = as normal)
  snapCamera = true;
  tickT = 0;
  ended = false;
  savedT = 0; // shows "saved" for a moment
  saveFailed = false;
  // minimap: fills in as the local player explores
  miniTex?: Phaser.Textures.CanvasTexture;
  miniImg?: Img;
  miniK = 2; // screen pixels per tile on the minimap
  miniG!: Phaser.GameObjects.Graphics;
  explored = new Uint8Array(0);
  keyNote = 0; // seconds left of the 'you have the vault key' note
  notices: { text: string; color: string; t: number }[] = []; // short lines waiting for, or standing in, the HUD's notice lane (src/game/hud.ts)
  bossFound = false;
  private chimeLit = new Map<number, number>(); // a puzzle's chimes: which are ringing, and until when
  exploreT = 0;
  private startData: StartData = {};

  constructor() { super('Game'); }

  init(data: StartData) { this.startData = data ?? {}; }

  create() {
    createAssets(this);
    this.events.once('shutdown', closeAllScreens); // (no web-page screen outlives the game it was opened in)
    this.enemyV = new Map(); this.playerV = new Map(); this.projV = new Map(); this.pickV = new Map(); this.propV = new Map(); this.allyV = new Map();
    this.pauseTab = 'gear'; this.testList = false; this.inspect = false; this.echoPick = -1; resetMachine(); resetSmith(); resetMarket(); resetHall(); resetCamp(); resetFound(); resetWiki(); resetWorldMap(); resetInspector();
    this.floorImg = undefined; this.acc = 0; this.ended = false; this.actions = []; this.snapCamera = true; this.paused = false; this.hitstop = 0;
    this.edges = noEdges(); this.savedT = 0; this.saveFailed = false; this.banner.t = 0; this.notices = []; this.words = [];
    this.floorG = this.add.graphics().setDepth(0.8);
    this.land = new LandView(this);
    this.autoWalk = []; this.frameMs = []; this.gapMs = []; this.propsOwed = false; this.bodiesMost = 0; this.saidPlace = { node: -1, at: -1e9 };
    fitCamera(this, RES);
    // The HUD, the map and the menus get a camera of their own, so the world's camera can pull out for awareness while
    // all of that stays the size it is (handoff task 12, 2026-12-20). Each object is shown by one camera or the other:
    // anything that does not scroll with the world is the HUD's (filterCameras). So that the whole screen still shakes,
    // flashes and fades as one, as it did with a single camera (Fable's review, 2026-12-20):
    //   - a flash or a fade asked of the world's camera is done by the HUD's camera alone. It is drawn last and covers
    //     the whole screen, so that is one wash over everything. (Done by both, the world was washed twice: brighter
    //     flashes and slower fade-ins than before.)
    //   - a shake is started on both, and filterCameras gives the HUD's camera the world camera's jolt every frame
    //     (each camera rolls its own dice, so left alone the HUD and the world shook against each other).
    const main = this.cameras.main, hudCam = this.cameras.add(0, 0, undefined, undefined, false, 'hud').setOrigin(0, 0).setZoom(RES);
    this.hudCam = hudCam;
    const fx = main as unknown as Record<string, (...a: unknown[]) => unknown>, hudFx = hudCam as unknown as Record<string, (...a: unknown[]) => unknown>;
    for (const name of ['flash', 'fadeIn', 'fadeOut', 'fade']) fx[name] = (...a: unknown[]) => { hudFx[name](...a); return main; };
    const shake = main.shake.bind(main) as (...a: unknown[]) => unknown;
    // (only the plain numbers are passed on: a callback given to the world camera's shake must not run twice)
    fx.shake = (...a: unknown[]) => { hudFx.shake(...a.slice(0, 3)); return shake(...a); };
    // a new object is the world's until the next frame's sorting says otherwise (the HUD is drawn in update, and sorted there)
    const asWorld = (o: Phaser.GameObjects.GameObject) => { o.cameraFilter = hudCam.id; };
    this.events.on(Phaser.Scenes.Events.ADDED_TO_SCENE, asWorld);
    // (a scene's own listeners outlive it: without this every new journey left one more behind, holding a dead camera)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.ADDED_TO_SCENE, asWorld));
    // D5: carry on from the save, or start a new journey (which keeps the record of finished lives)
    const save = loadSave();
    const fightSeed = (Math.random() * 2 ** 31) | 0;
    const loaded = this.startData.mode === 'continue' ? fromSave(save, fightSeed) : null;
    // (the test room is a world of its own: the save is neither read into it nor written from it)
    this.world = this.startData.mode === 'test' ? createTestWorld(fightSeed, this.startData.scenario ?? '', this.startData.look ?? loadLook()) : loaded ?? createWorld(this.startData.seed ?? fightSeed, this.startData.difficulty ?? 'normal', { records: save.records, vault: save.vault, kept: save.kept, worlds: save.worlds, look: this.startData.look ?? loadLook() });
    // (THE FATE PRELUDE, before a world's first life: src/sim/prelude.ts. The automated check plays without it unless it asks.)
    if (this.startData.mode !== 'test' && !loaded && !(window as { __noPrelude?: boolean }).__noPrelude) openPrelude(this.world);
    this.hud = new Ui(this, 100000, 0);
    this.wui = new Ui(this, 90000, 1);
    this.miniImg = undefined; this.miniTex = undefined;
    this.miniG = this.add.graphics().setDepth(100000.7).setScrollFactor(0);
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,F,Z,E') as Record<string, Phaser.Input.Keyboard.Key>;
    this.input.keyboard!.addCapture('TAB,SPACE');
    this.input.mouse?.disableContextMenu();
    // one-shot key presses (listening to the key event itself means even a very quick tap is never missed)
    const press = (key: string, fn: () => void) => this.input.keyboard!.on(`keydown-${key}`, (ev: KeyboardEvent) => { if (!ev.repeat && !foundTyping()) fn(); });
    // (a settlement's name being typed at the founding screen: every key goes to the name, and none to the game. src/game/menus/foundMenu.ts)
    this.input.keyboard!.on('keydown', (ev: KeyboardEvent) => { if (foundTyping()) foundType(ev); });
    press('SPACE', () => { this.edges.parry = true; });
    press('SHIFT', () => { this.edges.dash = true; });
    press('R', () => { this.edges.reload = true; });
    press('E', () => { this.edges.interact = true; });
    press('Q', () => { this.edges.switchWeapon = true; });
    // X, C, V and G are the four bind slots (BINDS.keys, in that order): what each does is up to the player's set (src/sim/binds.ts)
    // (V speaks when there is one to speak to in a fight, and is your third bind at every other moment: src/sim/parley.ts. THE OWNER'S TO SETTLE: docs/DECISIONS.md, "Phase 4, piece 6")
    press('V', () => { if (!this.paused) this.edges.slot = 3; });
    // parley is LEFT ALT (the owner, N152): V is a bind and nothing else. The browser is kept from taking Alt for its own menu
    this.input.keyboard!.on('keydown-ALT', (ev: KeyboardEvent) => {
      if (ev.location !== 1) return;
      if (!ev.repeat && !foundTyping() && !this.paused && !this.me.menu && voiceTo(this.world, this.me)) this.actions.push({ type: 'voice' });
    });
    // (Phaser hands a key on a frame late, too late to stop the browser: that is done on the window itself)
    const noMenu = (ev: KeyboardEvent) => { if (ev.code === 'AltLeft') ev.preventDefault(); };
    window.addEventListener('keydown', noMenu); window.addEventListener('keyup', noMenu);
    this.events.once('shutdown', () => { window.removeEventListener('keydown', noMenu); window.removeEventListener('keyup', noMenu); });
    press('G', () => {
      if (this.paused) { setCheat(this.world, 'god', !this.world.cheats.god); return; }
      this.edges.slot = 4;
    });
    press('K', () => { if (this.paused) setCheat(this.world, 'kill', !this.world.cheats.kill); });
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => { this.wheelTurned += Math.sign(dy); });
    press('C', () => { if (this.paused) this.pauseTab = PAUSE_TABS[(PAUSE_TABS.indexOf(this.pauseTab) + 1) % PAUSE_TABS.length]; else this.edges.slot = 2; });
    press('X', () => { if (!this.paused) this.edges.slot = 1; });
    // number keys and F do different things depending on which menu is open
    const num = (n: number) => () => { const a = this.menuKey(n); if (a) this.actions.push(a); else if (!this.me.menu && !this.paused && n >= 1 && n <= BELT.slots) this.edges.belt = n; };
    ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'ZERO'].forEach((k, i) => press(k, num(i + 1)));
    press('F', num(0));
    // at the furnace: T puts the next thing in (weapon, robe, boots)
    press('T', () => { const mn = this.me.menu; if (mn?.kind === 'furnace' && !this.paused) this.actions.push({ type: 'furnaceItem', item: (['robe', 'boots', 'weapon'] as const)[['weapon', 'robe', 'boots'].indexOf(mn.item ?? 'weapon')] }); else if (!mn && !this.paused) this.edges.swapSet = true; }); // ...and anywhere else: your other set of binds
    const togglePause = () => { if (this.world.status !== 'playing') return; this.paused = !this.paused; this.pauseTab = 'gear'; this.testList = false; this.inspect = false; playSound(this, 'pause'); };
    // Esc closes a menu if one is open, otherwise pauses
    press('ESC', () => { if (this.me.menu && !this.paused) this.actions.push({ type: 'closeMenu' }); else togglePause(); });
    press('P', togglePause);
    press('TAB', togglePause);
    // pause when the window loses focus. The listener belongs to the whole game, so it is taken off again when this scene stops.
    const onBlur = () => { if (this.world?.status === 'playing' && !this.ended) this.paused = true; };
    this.game.events.on(Phaser.Core.Events.BLUR, onBlur);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(Phaser.Core.Events.BLUR, onBlur));
    // M is the map of the world (Phase 1 of the overworld, piece 3; the plan's first guess for the key). Sound on and off moved from M to N.
    press('M', () => { if (!this.paused) this.edges.map = true; });
    press('N', () => this.say(toggleMute() ? 'SOUND OFF' : 'SOUND ON', '', '#ffffff', 1));
    setFeedbackInfo(() => `${DIFFICULTIES[this.world.run.difficulty].name}, ${this.world.floor.def.title}, level ${this.me.level}, year ${this.world.run.year}, ${Math.floor(this.world.run.seconds)}s in`);
    // for the automated browser check
    const hook = (window as unknown as { __dst: Record<string, unknown> }).__dst;
    hook.scene = () => 'game';
    hook.world = () => this.world;
    hook.paused = () => this.paused;
    hook.testList = () => this.testList; // the pause screen is showing the test room's scenarios
    hook.inspect = () => this.inspect; // the pause screen is showing the World Sim Inspector
    hook.inspector = () => inspectorState(); // what the inspector shows: the place picked, the ticker
    hook.worldMap = () => worldMapState(); // the world map: the place picked
    hook.pauseTab = () => this.pauseTab; // which tab of the pause screen is up
    hook.testScroll = () => testListScroll(); // how far the test room's list is scrolled
    hook.buttonFaults = () => (this.scene.isActive() ? this.hud.buttonFaults() : []); // words lying on a button that is not theirs
    hook.peopleBox = () => peopleBoxState(); // the inspector's THE PEOPLE: the tier shown, how many it lists, whose card is open
    hook.wiki = () => wikiState(); // the wiki tab: which section is up and which page is open
    hook.spots = () => this.spots; // where the pause screen drew each passive that a click switches
    hook.aware = () => this.aware; // how far awareness has pulled the view out (1 = not at all)
    hook.mapShown = () => !!this.miniImg?.visible || this.miniG.commandBuffer.length > 0; // is the map on the screen: its picture, or any of the marks drawn over it
    hook.painted = (key: string) => this.textures.exists(key); // has this picture been painted
    hook.smith = () => smithState(); // the blacksmith's screen: its tab, what is picked
    // the market where the party stands (read only): its board, its purse, what the smith asks here; and every market's shelf of ore
    hook.market = () => { const w = this.world, s = counterAt(w); return s ? { name: s.name, node: s.node, purse: purseLeft(w.overworld, s), rows: boardOf(w.overworld, s), smith: serviceMult(w, 'smith'), repair: repairPrice(w, this.me) } : null; };
    hook.foundState = () => foundState(); // the founding screen: the name chosen or typed
    hook.foundName = (name: string) => { setFoundName(String(name)); return foundState().typed; };
    hook.hallTab = (i?: number) => { if (typeof i === 'number') setHallTab(i); return hallState().tab; }; // the Town Hall's ledger: its tab
    hook.marketTab = (i?: number) => { if (typeof i === 'number') setMarketTab(i); return marketState().tab; }; // the board's tab: read it, or turn to one
    hook.markets = () => this.world.overworld.settlements.filter(hasCounter).map((s) => ({ node: s.node, tier: s.tier, home: !!s.home, market: hasMarket(s), ore: shelfOpen(this.world.overworld, s, 'ore'), smith: serviceAt(this.world.overworld, s, 'smith') }));
    hook.machine = () => machineState(); // the slot machine's screen: which reels are locked, for each weapon, and whether it is spinning
    // what the two cameras are doing (read only): [world, HUD] for each
    hook.cams = () => {
      const m = this.cameras.main, h = this.hudCam!, j = (c: Phaser.Cameras.Scene2D.Camera) => c.shakeEffect as unknown as { isRunning: boolean; _offsetX: number; _offsetY: number };
      return { shaking: [j(m).isRunning, j(h).isRunning], jolt: [[j(m)._offsetX * m.zoom, j(m)._offsetY * m.zoom], [j(h)._offsetX * h.zoom, j(h)._offsetY * h.zoom]], flashing: [m.flashEffect.isRunning, h.flashEffect.isRunning], fading: [m.fadeEffect.isRunning, h.fadeEffect.isRunning] };
    };
    // these change the game, so only a development or check build has them
    if (TEST_HOOKS) {
      hook.act = (a: Action) => { this.actions.push(a); };
      hook.jolt = () => { this.cameras.main.shake(600, 0.01); this.cameras.main.flash(600, 255, 255, 255); }; // a shake and a flash, as a hit gives
      hook.enterTower = (segment: number, floor: number) => enterTower(this.world, segment, floor);
      hook.findTrial = (kind: string) => {
        // go to the first floor of this world whose puzzle room has this puzzle
        const w = this.world;
        for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length - 1; fl++) {
          w.run.reach = null; // (as a first visit: on a floor walked back down to, the room already stands open)
          enterTower(w, s, fl);
          if (trialOf(w.floor)?.trial?.kind === kind) return true;
        }
        return false;
      };
      hook.clearRoom = () => { for (const e of this.world.enemies.filter((q) => q.bossRoom)) killEnemy(this.world, e, this.me); };
      hook.giveArmor = (baseId: string, rarity: number, art: string | null) => {
        const a = makeArmor(this.world.nextId++, baseId, rarity); a.art = art;
        this.me[a.slot] = a;
      };
      // a spare weapon into the pack, and a loose part into the bag (the market's SELL GEAR tab)
      hook.giveSpare = (baseId: string, rarity: number) => { this.me.spares.push(makeGear(this.world.nextId++, baseId, rarity)); };
      hook.giveLoose = (baseId: string, rarity: number) => { const g = makeGear(this.world.nextId++, baseId, rarity); this.me.parts.push({ part: partsOf(g)[0], rolls: {}, baseId }); };
      hook.goHeaven = () => toHeaven(this.world);
      hook.banner = () => this.banner; // the big words in the middle of the screen, with a place's line of news
      hook.notices = () => this.notices; // the short lines in the notice lane (a new page in the wiki, a place put on your map)
      hook.headline = (id: number) => headlineOf(this.world, id);
      hook.rides = () => ridesFrom(this.world); // what the carriage post where you stand offers
      hook.passTime = (days: number) => passTime(this.world, days); // let days go by, lived by the world (the part "farm": a crop ripens by the days)
      // wild ground a settlement can be founded on, with what threatens it and who grants a charter for it (the part "found")
      hook.sites = () => this.world.overworld.nodes.filter((n) => !siteBlock(this.world.overworld, n.id)).map((n) => ({ id: n.id, dangers: siteDangers(this.world.overworld, n.id).length, charters: chartersNear(this.world.overworld, n.id).map((s) => ({ id: s.id, node: s.node, people: s.people })) }));
      hook.abandonOwn = () => { const o = this.world.overworld, s = stewardOf(o); if (s) abandon(o, s, { k: 'dwindled' }); delete o.founder; delete o.charter; return !stewardOf(o); }; // (the part "found" puts the world back)
      // the browser check's walk (the part `walk`): a road's line, in pixels of the land; spots to walk to in turn; what the frames cost
      hook.roadLine = (a: number, b: number) => { const r = roadLine(planOf(this.world.overworld), a, b); if (!r) return null; const pts = Array.from(r.x, (x, i) => ({ x: x * TILE + TILE / 2, y: r.y[i] * TILE + TILE / 2 })); return r.a === a ? pts : pts.reverse(); };
      hook.walk = (pts: { x: number; y: number }[]) => { this.autoWalk = pts.slice(); return this.autoWalk.length; };
      hook.walking = () => this.autoWalk.length;
      // (and in through the gate of the place `node` that leads back to `from`, a tile or two onto its ground: which is arriving there)
      hook.walkIn = (node: number, from: number) => {
        const f = placeFloor(this.world, node), g = f?.props.find((q) => q.kind === 'roadGate' && q.to === from);
        if (!f || !g) return 0;
        const tx = Math.max(f.ox + 2, Math.min(f.ox + f.w - 3, Math.floor(g.x / TILE))), ty = Math.max(f.oy + 2, Math.min(f.oy + f.h - 3, Math.floor(g.y / TILE)));
        this.autoWalk = [{ x: g.x, y: g.y }, { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE }];
        return 2;
      };
      hook.frames = (clear?: boolean) => { const f = { work: this.frameMs.slice(), gap: this.gapMs.slice() }; if (clear) { this.frameMs = []; this.gapMs = []; } return f; };
      hook.land = () => ({ pictures: this.land.count, most: this.land.most, painted: this.land.painted, mostInFrame: this.land.mostInFrame, trees: this.land.trees, paintMs: this.land.paintMs.slice(-400), chunks: landOf(planOf(this.world.overworld)).chunks.size, made: landOf(planOf(this.world.overworld)).made, onMap: this.world.floor.land?.chunks.length ?? 0, bodies: this.world.enemies.length + this.world.allies.length, things: this.world.floor.props.length, views: this.propV.size }); // the land's pictures and what is kept of it (the part `walk`)
      hook.bodiesMost = () => this.bodiesMost; // the most enemies and allies that were ever on the map at once
      hook.here = () => hereFloor(this.world); // the map of the place the party stands in (on the land, the map under its feet holds more than that place)
      hook.enterPlace = (id: number) => enterPlace(this.world, id); // stand in any place of the world (the roads are walked in the part "overworld")
      // (Phase 4, piece 2: the rooms of a place and the people seen in it)
      hook.rooms = (node: number) => roomsAt(this.world.overworld, node);
      hook.enterRoom = (room: string) => enterRoom(this.world, room);
      hook.leaveRoom = () => { leaveRoom(this.world); return true; };
      hook.bodies = () => bodies(this.world).map((e) => ({ who: e.who, x: e.x, y: e.y, peace: !!e.peace, type: e.type, named: e.who![0] === 'p', what: seenOf(this.world.overworld, e.who!)?.what }));
      hook.met = () => ({ rows: metRows(this.world.overworld), pillars: pillarsNow(this.world.run) });
      hook.parley = () => (this.world.parley ? { ...this.world.parley, rows: parleyRows(this.world, this.me) } : null);
      hook.voiceTo = () => voiceTo(this.world, this.me)?.id ?? null;
      hook.held = () => heldView(this.world);
      hook.prelude = () => preludeView(this.world);
      hook.openPrelude = () => openPrelude(this.world);
      hook.takenBy = (win: { party?: number; who?: string }, force?: string) => takenBy(this.world, win, force as never);
      hook.spar = () => (this.world.spar ? { ...this.world.spar } : null);
      hook.sparTouch = () => { const e = this.world.enemies.find((x) => x.id === this.world.spar?.foe); if (e && this.world.spar) { this.world.spar.gap = 0; hurtEnemy(this.world, e, 1, this.me); } };
      hook.member = () => { const m = memberOf(this.world.overworld); return m ? { school: m.sc.name, r: m.r, rank: m.rank } : null; };
      hook.hands = () => handsOf(this.world.overworld).map((h) => handView(this.world, h));
      hook.hireAs = (key: string, job: string) => { const h = hire(this.world, this.me, key, job); return typeof h === 'string' ? h : h.id; };
      hook.dismiss = (id: number) => dismissHand(this.world, id);
      hook.offers = (key: string) => hireOffers(this.world, this.me, key).offers;
      hook.strikeWho = (who: string, dead: boolean) => { const e = bodyOf(this.world, who); if (e) hurtEnemy(this.world, e, dead ? 1e7 : 1, this.me); return !!e; };
      // the ground painted under the place you stand in, whole (a tile to 16 pixels); on the land, the land round you as the small map has it (a tile to a pixel)
      hook.ground = () => (this.world.floor.land && this.miniTex ? this.miniTex.canvas : this.textures.get('floor_bg').getSourceImage() as HTMLCanvasElement).toDataURL();
      // the roads (Phase 3, piece 2): somebody put on a road to be met, a price on your head where you stand
      hook.roadBand = () => { const b = stageBand(this.world.overworld, 12); return b ? { from: b.from, to: b.to, party: b.party.id } : null; };
      hook.roadParty = (kind: string, to: number, inDays: number, guards: number) => { const o = this.world.overworld, here = this.world.loc.kind === 'overworld' ? this.world.loc.nodeId : -1; return stageParty(o, kind, here, to, o.day + inDays, guards, kind === 'caravan' ? [20, 30, 25, 6] : undefined)?.id ?? -1; };
      hook.price = (gems: number) => { const o = this.world.overworld, s = this.world.loc.kind === 'overworld' ? settlementAt(o, this.world.loc.nodeId) : undefined; return s ? setPrice(o, lawOf(o, s), gems) : 0; };
      // the people of the roads, live (the continuous world, piece 3): who is bodies now and how their meeting stands; somebody staged
      // under way on a road; the party set down on a road (at its ambush place, or so many tiles short of it); a blow struck for the check
      hook.musters = () => mustersOf(this.world).map((m) => { const mine = this.world.enemies.filter((e) => e.party === m.party && !e.dead); return { party: m.party, peace: m.peace, out: !!m.out, asked: !!m.asked, paid: !!m.paid, stood: m.stood, fell: m.fell, took: m.took, halt: m.halt, broke: !!m.broke, runner: m.runner !== undefined, fled: m.fled ?? 0, host: m.host ? { total: m.host.total, full: m.host.full } : null, up: standing(this.world, m), carts: mine.filter((e) => e.cart).length, moving: mine.filter((e) => e.moving).length, x: mine[0]?.x ?? 0, y: mine[0]?.y ?? 0 }; });
      hook.meetLine = () => meetLine(this.world)?.text ?? null;
      const roadSpot = (a: number, b: number, short: number): { x: number; y: number } | null => { const o = this.world.overworld, amb = ambushAt(o, a, b), at = amb && short ? shortOf(o, a, b, amb, short) ?? amb : amb; return at ? { x: at.x, y: at.y } : null; };
      hook.roadSpot = roadSpot;
      hook.onRoad = (a: number, b: number, short: number) => { const at = roadSpot(a, b, short); if (at) loadFloor(this.world, { kind: 'land', near: a }, [], at); return at; };
      hook.coming = (kind: string, a: number, b: number, ahead: number, guards: number, cargo?: number[]) => stageComing(this.world.overworld, kind, a, b, ahead, guards, cargo)?.id ?? -1;
      // (the automated check's steps of the world: a host that reached a gate in sight stopped the clock, as the rule is. The
      // siege is settled by the world's own weights, as if the party had walked away, and the days are stepped on to `until`)
      hook.liftSieges = (until: number) => { const o = this.world.overworld, held = o.settlements.filter((s) => s.siege); if (!held.length || this.world.battle) return false; for (const s of held) settleSiege(o, s); if (until > o.day) stepWorld(this.world, until - o.day); return true; };
      hook.hostOnRoad = (ahead?: number) => { const h = stageHostOnRoad(this.world, ahead); return h ? { party: h.party.id, by: h.by, day: h.day, from: h.from } : null; };
      // (what: 'touch' a light blow on a cart's lock; 'carts' every lock broken; 'guards' everybody who stands, but the first `spare`; 'soldiers' the same but never a captain; 'runner' whoever runs)
      hook.strike = (party: number, what: string, spare = 0) => {
        const w = this.world, mine = musterOf(w, party) ? w.enemies.filter((e) => e.party === party && !e.dead) : [];
        const list = what === 'touch' ? mine.filter((e) => e.cart).slice(0, 1) : what === 'carts' ? mine.filter((e) => e.cart && e.hp > 0) : what === 'runner' ? mine.filter((e) => e.runs)
          : mine.filter((e) => !e.cart && !e.runs && (what !== 'soldiers' || !e.champion)).sort((x, y) => (x.slot ?? 0) - (y.slot ?? 0)).slice(spare);
        for (const e of list) hurtEnemy(w, e, what === 'touch' ? 3 : 1e7, this.me);
        return list.length;
      };
      hook.testRoom = (scenario: string) => { this.ended = true; this.scene.start('Game', { mode: 'test', scenario }); };
      hook.killMe = () => { const p = this.me; p.invuln = 0; p.dashT = 0; p.hp = 1; damagePlayer(this.world, p, 999); };
    }
    // the world already has things to say (the first floor, the first save)
    for (const ev of this.world.events) this.onEvent(ev);
    this.world.events.length = 0;
  }

  get me(): Player { return this.world.players[this.localId]; }

  /** What a number key (1-9, 10 = the 0 key) or F (0) means in the menu that is open. */
  private menuKey(n: number): Action | null {
    const p = this.me, kind = p.menu?.kind;
    if (!kind || this.paused) return null;
    switch (kind) {
      case 'furnace': return machineKey(this, n); // (whatever lies in it: a weapon, a robe or boots)
      case 'healer': return n <= 1 ? { type: 'heal' } : null;
      case 'smith': return smithKey(n);
      case 'shop': return n === 0 ? { type: 'buyQi' } : n <= shopStock(this.world).length ? { type: 'buy', index: n - 1 } : null;
      case 'inn': { // (1: the bed; then the kitchen's dishes; then what it cooks of your own)
        const sold = Object.keys(KITCHEN.dish);
        return n === 1 ? { type: 'sleep' } : sold[n - 2] ? { type: 'buyDish', id: sold[n - 2] } : DISHES[n - 2 - sold.length] ? { type: 'craft', id: DISHES[n - 2 - sold.length].id } : null;
      }
      case 'plot': return plotKeyAction(this.world, p, n, 1);
      case 'market': return marketKey(this, n);
      case 'hall': return hallKey(this, n);
      case 'camp': return campKey(this, n);
      case 'found': return foundKey(this, n);
      case 'carriage': { const r = ridesFrom(this.world)[n - 1]; return r ? { type: 'ride', to: r.to } : null; }
      case 'merchant': return n === 0 ? { type: 'buyQi' } : n <= this.world.floor.stock.length ? { type: 'buy', index: n - 1 } : null;
      case 'storage': return n >= 1 && n <= 4 ? { type: 'store', slot: (['weapon', 'offhand', 'robe', 'boots'] as const)[n - 1] } : null;
      case 'tower':
        if (!this.world.run.ascended) return n <= 1 ? { type: 'enterTower' } : null;
        return n === 0 ? { type: 'toHeaven' } : n <= this.world.run.order.length ? { type: 'enterTower', segment: n - 1 } : null;
      case 'ascend': return n === 1 ? { type: 'ascend' } : n === 2 ? { type: 'returnTown' } : null;
      case 'waystone': return n === 1 ? { type: 'waystone' } : null;
      case 'road': return roadGateKey(this, n);
      case 'meet': return meetKey(n);
      case 'parley': return parleyKey({ world: this.world, me: this.me }, n);
      case 'worldMap': return n === 1 && tripTo(this.world, worldMapState().sel) ? { type: 'travel', to: worldMapState().sel } : null;
      case 'way': return n === 1 ? { type: 'leave', to: 'down' } : n === 2 ? { type: 'leave', to: 'town' } : null;
      case 'rebirth':
        if (n >= 1 && n <= 3) return { type: 'rebirth', difficulty: (['normal', 'hard', 'hardcore'] as const)[n - 1], echo: this.echoPick };
        if (n === 4) return { type: 'revisit' };
        if (n === 5) { this.echoPick = this.echoPick + 1 >= this.world.vault.length ? -1 : this.echoPick + 1; playSound(this, 'switch'); }
        return null;
      case 'decorate': return n >= 1 && n <= FURNITURE_IDS.length ? { type: 'place', id: FURNITURE_IDS[n - 1] } : null;
      case 'furniture': return furnitureKey(this.world, p, n);
      case 'mirror': return n >= 1 && n <= 5 ? this.lookStep((['hair', 'hairColor', 'band', 'skin', 'robe'] as const)[n - 1], 1) : null;
      case 'altar': return n >= 1 && n <= 4 ? { type: 'imprint', from: (['weapon', 'offhand', 'robe', 'boots'] as const)[n - 1], index: 0 } : null;
      default: return null;
    }
  }

  /** The action that moves one part of your look on by one (the mirror). */
  lookStep(part: keyof PlayerLook, by: number): Action {
    const look = { ...this.me.look }, n = LOOK_SIZES[part];
    look[part] = (look[part] + by + n) % n;
    saveLook(look);
    return { type: 'setLook', look };
  }

  // ------------------------------------------------------------------ frame

  update(time: number, deltaMs: number) {
    if (this.ended) return;
    const w = this.world, frame0 = performance.now();
    if (TEST_HOOKS) this.bodiesMost = Math.max(this.bodiesMost, w.enemies.length + w.allies.length);
    if (TEST_HOOKS && this.frameMs.length < 100000) { this.gapMs.push(deltaMs); this.events.once(Phaser.Scenes.Events.POST_UPDATE, () => this.frameMs.push(performance.now() - frame0)); }
    const dt = Math.min(0.1, deltaMs / 1000);
    const cmd = this.readInput();
    if (this.hitstop > 0) this.hitstop -= dt;
    else if (!this.paused) this.acc += dt;
    let stepped = false;
    while (this.acc >= STEP) {
      stepped = true;
      step(w, { [this.localId]: cmd });
      // one-shot presses are used up by the first step that sees them
      spendPresses(cmd);
      this.acc -= STEP;
      for (const ev of w.events) this.onEvent(ev);
      w.events.length = 0;
    }
    // a key press waits for the next step that can use it (but is dropped while paused)
    if (stepped || this.paused) { this.edges = noEdges(); this.actions = []; }
    // what the rules told while the game stood still (the inspector's step: a season has come, save the world) is heard at once
    if (this.paused && w.events.length) { for (const ev of w.events) this.onEvent(ev); w.events.length = 0; }

    this.wui.begin();
    // (while the battle strip is up, no word of the world is drawn under it: a building's name, a militiaman's, anybody's)
    { const cam = this.cameras.main, z = this.aware, on = !this.me.menu && !this.paused && !!(battleLine(w) ?? meetLine(w));
      this.wui.keep = on ? { x0: cam.scrollX + (640 - 400) * z, y0: cam.scrollY + 76 * z, x1: cam.scrollX + (640 + 400) * z, y1: cam.scrollY + 136 * z } : null;
      // (ON THE LAND the roads' people walk under the corners of the HUD, as nobody of a Tower floor's room does: a
      // caravan's name and its carts' LOCKED lay on the date and on the small map. No word of the world is drawn there.)
      this.wui.keeps = w.floor.land && !this.me.menu ? HUD_CORNERS.map((q) => ({ x0: cam.scrollX + q.x0 * z, y0: cam.scrollY + q.y0 * z, x1: cam.scrollX + q.x1 * z, y1: cam.scrollY + q.y1 * z })) : []; }
    this.syncPlayers(time);
    this.syncEnemies(time);
    this.syncAllies(time);
    this.syncProjectiles(time);
    this.syncPickups(time);
    this.stepWords();
    this.syncProps(time);
    this.drawHazards(time);
    for (const s of w.shockwaves) {
      const a = 1 - s.r / s.maxR;
      this.wui.g.lineStyle(10, s.color, 0.35 * a + 0.2).strokeCircle(s.x, s.y, s.r);
      this.wui.g.lineStyle(4, 0xffffff, 0.6 * a + 0.4).strokeCircle(s.x, s.y, s.r);
    }
    this.wui.end();
    updateAwareness(this, cmd, dt);
    updateCamera(this, dt);
    // (the land's pictures for what the camera shows now, and a little beyond: one new one in a frame)
    this.cameras.main.preRender();
    // (and none in a frame in which the rules laid the map again: never both in one frame, the plan's section 7)
    this.land.sync(w.floor, this.cameras.main.worldView, this.landFresh, this.landLaid ? 0 : 1);
    if (this.propsOwed && !this.landLaid) this.owedProps();
    this.landFresh = false; this.landLaid = false;
    drawHud(this, time, dt);
    sweepScreens(); // (a web-page screen nobody drew this frame comes down: src/game/dom.ts)
    filterCameras(this);

    if (w.status === 'lost' && w.endT <= 0) {
      // a Hardcore death: the journey is over
      this.ended = true;
      const data: EndData = { record: w.records[w.records.length - 1], saved: writeSave(w) };
      this.scene.start('End', data);
    }
  }

  private readInput(): InputCmd {
    const k = this.keys, ptr = this.input.activePointer, cam = this.cameras.main;
    const down = ptr.leftButtonDown();
    this.hud.click = down && !this.wasDown;
    this.wasDown = down;
    this.hud.mx = ptr.x / RES; this.hud.my = ptr.y / RES;
    this.hud.wheel = this.wheelTurned; this.wheelTurned = 0;
    const wp = cam.getWorldPoint(ptr.x, ptr.y);
    const menu = !!this.me.menu;
    if (this.me.menu?.kind !== 'found') stopFoundTyping();
    const still = foundTyping(); // (W, A, S and D are letters of a name while one is typed)
    // (the browser check's walk: the keys are held for it toward each spot in turn, so what it measures is a real walk)
    let ax = 0, ay = 0;
    while (this.autoWalk.length && Math.hypot(this.autoWalk[0].x - this.me.x, this.autoWalk[0].y - this.me.y) < 16) this.autoWalk.shift();
    if (this.autoWalk.length && !menu && !this.paused) { const t = this.autoWalk[0]; ax = Math.abs(t.x - this.me.x) > 6 ? Math.sign(t.x - this.me.x) : 0; ay = Math.abs(t.y - this.me.y) > 6 ? Math.sign(t.y - this.me.y) : 0; }
    return {
      moveX: still ? 0 : ax || (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0),
      moveY: still ? 0 : ay || (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0),
      aimX: wp.x, aimY: wp.y + 16,
      fire: down && !menu,
      kick: !menu && (ptr.rightButtonDown() || k.F.isDown),
      ...this.edges, interactHeld: !menu && k.E.isDown, actions: this.actions,
    };
  }

  // ------------------------------------------------------------------ events from the simulation

  private onEvent(ev: SimEvent) {
    const cam = this.cameras.main, w = this.world;
    switch (ev.type) {
      case 'floor': {
        this.buildFloor();
        if (ev.same) break; // (the place you stand in was drawn again, with what you built in it: no arrival)
        if (w.loc.kind === 'overworld') this.saidPlace = { node: w.loc.nodeId, at: this.time.now };
        this.sayPlace();
        cam.fadeIn(400, 11, 7, 16);
        playSound(this, 'portal');
        break;
      }
      case 'land': {
        // on the land the map under the party's feet was laid again round it: pictures for the things that came onto it, none for those that left
        const on = new Set(w.floor.props.map((p) => p.id));
        for (const [id, v] of this.propV) if (!on.has(id)) { this.kill(v); this.propV.delete(id); }
        // (what came onto it is far from the party, a town's hundreds of things among it: their pictures are made a few a frame, the nearest at once)
        this.owedProps(true);
        this.landLaid = true;
        if (this.miniTex) paintLandMap(this.miniTex, w.floor);
        break;
      }
      case 'arrive': {
        // on the land the party walked onto a place's ground: its name, whose it is and its line of news, as on any arrival, with no fade.
        // (Walking in and out of a gate does not say it over and over.)
        if (ev.node === undefined || (this.saidPlace.node === ev.node && this.time.now - this.saidPlace.at < 30000)) break;
        this.saidPlace = { node: ev.node, at: this.time.now };
        this.sayPlace();
        playSound(this, 'menu');
        break;
      }
      case 'save':
        if (w.test) break; // nothing in the test room is saved
        if (writeSave(w)) this.savedT = 2;
        else if (!this.saveFailed) { this.saveFailed = true; }
        break;
      case 'arrow': {
        // a defender's arrow: a quick pale line from the archer to whom it struck
        const line = this.add.line(0, 0, ev.x, ev.y, ev.tx, ev.ty, 0xf4f0d0, 0.9).setOrigin(0, 0).setLineWidth(2).setDepth(ev.ty + 2);
        this.tweens.add({ targets: line, alpha: 0, duration: 160, onComplete: () => line.destroy() });
        playSound(this, 'shot');
        break;
      }
      case 'shot':
        playSound(this, ev.weapon === 'seal' || ev.weapon === 'breath' || ev.weapon === 'lotus' || ev.weapon === 'intent' ? 'shot_heavy' : 'shot');
        this.burst(ev.x, ev.y - 14, 0xc8f4ff, 3, 60);
        break;
      case 'swing': {
        playSound(this, ev.kind === 'weapon' ? 'swing' : ev.kind);
        // a quick fading arc where the blow lands
        const g = this.add.graphics().setDepth(93000);
        const col = ev.kind === 'kick' ? 0xffb42e : ev.kind === 'punch' ? 0xffffff : 0xc8f4ff;
        g.fillStyle(col, 0.28).slice(ev.x, ev.y - 12, ev.range, ev.aim - ev.arc / 2, ev.aim + ev.arc / 2).fillPath();
        g.lineStyle(4, col, 0.9).beginPath().arc(ev.x, ev.y - 12, ev.range, ev.aim - ev.arc / 2, ev.aim + ev.arc / 2).strokePath();
        this.tweens.add({ targets: g, alpha: 0, duration: 160, onComplete: () => g.destroy() });
        break;
      }
      case 'damage':
        if (ev.toPlayer) {
          // (what you wear moved it: an arrow down for a hit it resisted, up for one it is weak to, and now and then in words)
          this.float(ev.x, ev.y - 40, `-${ev.amount}${ev.match === 1 ? ' ▲' : ev.match === -1 ? ' ▼' : ''}`, '#ff5a5a', 22);
          if (ev.match && ev.el && this.time.now > this.wornSaidAt + 2500) {
            this.wornSaidAt = this.time.now;
            this.float(ev.x, ev.y - 66, ev.match > 0 ? `WEAK TO ${ELEMENTS[ev.el].name}` : `RESISTED ${ELEMENTS[ev.el].name}`, css(ELEMENTS[ev.el].color), 13, 1000);
          }
          playSound(this, 'hurt'); cam.shake(160, 0.008); cam.flash(120, 255, 40, 40);
        } else {
          // a hit that carries an element is its colour; an arrow says the matchup moved it up or down
          const elc = ev.el ? css(ELEMENTS[ev.el].color) : '#ffffff';
          this.float(ev.x, ev.y, `${ev.amount}${ev.crit ? '!' : ''}${ev.match === 1 ? ' ▲' : ev.match === -1 ? ' ▼' : ''}`, ev.crit ? '#ffe14a' : elc, ev.crit ? 22 : 16);
          // ...and now and then it is said in words (not on every hit: a fast weapon would bury the screen)
          if (ev.match && ev.el && this.time.now > this.matchSaidAt + 1500) {
            this.matchSaidAt = this.time.now;
            this.float(ev.x, ev.y - 24, ev.match > 0 ? `WEAK TO ${ELEMENTS[ev.el].name}` : `RESISTS ${ELEMENTS[ev.el].name}`, elc, 13, 1000);
          }
          playSound(this, 'hit');
        }
        break;
      case 'kill':
        playSound(this, 'kill');
        this.burst(ev.x, ev.y - 20, ENEMIES[ev.enemy].color, 10, 200); this.burst(ev.x, ev.y - 20, 0xffffff, 6, 140);
        if (ENEMIES[ev.enemy].boss) { cam.shake(900, 0.02); cam.flash(600, 255, 255, 255); }
        break;
      case 'pickup':
        playSound(this, ev.kind === 'gems' ? 'gem' : 'pickup');
        if (ev.kind === 'gear') this.say(gearName(this.me.weapon), 'in your hands', css(rarCol(ev.value)), 2);
        if (ev.kind === 'spare') { const g = this.me.spares[this.me.spares.length - 1]; if (g) this.say(gearName(g), `in your pack  ·  spare weapon ${this.me.spares.length} of ${SPARES.max}`, css(rarCol(ev.value)), 2); }
        if (ev.kind === 'robe' || ev.kind === 'boots') { const a = this.me[ev.kind]; if (a) this.say(armorName(a), a.art ? `you put it on  ·  it carries ${ARTS[a.art].name}${a.slot === 'robe' ? ': press G' : ''}` : 'you put it on', css(rarCol(ev.value)), 2.5); }
        break;
      case 'trueMonster': { const d = FORMS[ev.theme]; playSound(this, 'ascend'); if (ev.tier === 2) { this.say(`ELDER ${d.name.toUpperCase()}`, `Every drop of its elder blood is yours: your ${d.form} is at its strongest`, css(d.color), 6); break; } this.say(`YOU ARE A ${d.name.toUpperCase()}`, `${d.stats}  ·  ${d.drawback}  ·  press V for ${d.form}`, css(d.color), 6); break; }
      case 'form': { const d = FORMS[ev.theme]; playSound(this, 'shockwave'); this.burst(ev.x, ev.y - 20, d.color, 26, 320); this.cameras.main.flash(260, (d.color >> 16) & 255, (d.color >> 8) & 255, d.color & 255); this.say(d.form, `For ${Math.round(formTimeOf(this.world.players.find((q) => q.id === ev.playerId) ?? this.world.players[0]))} seconds: ${d.power}`, css(d.color), 3.5); break; }
      case 'bloodAsk': { const d = THINGS[ev.id], old = ev.lost.map((t) => FORMS[t].blood).join(' and '); playSound(this, 'deny'); this.say(`GIVE UP YOUR ${old.toUpperCase()}?`, `${d?.name ?? 'This'} ends all of it. Press the same key again to drink.`, '#ff8a8a', BLOOD.askTime); break; }
      case 'bloodLost': this.float(ev.x, ev.y - 84, `${ev.lost.map((t) => FORMS[t].blood).join(' and ')} leaves you`, '#ff8a8a', 18, 2200); break;
      case 'mastery': { const b = WEAPON_BASES[ev.baseId], s = SKILLS[ev.baseId]; if (ev.playerId !== this.me.id) break; playSound(this, 'levelUp');
        if (ev.what === 'aff') { this.float(this.me.x, this.me.y - 96, `${b.name}: bond ${ev.level}`, '#ffd23e', 18, 2200); break; }
        const sub = ev.level === MASTERY.mightAt && s ? `${s.name} hits half again as hard` : `+${Math.round(MASTERY.profDamage * 100 * (ev.level - 1))}% damage with every ${b.name}`;
        this.say(`${b.name.toUpperCase()} PROFICIENCY ${ev.level}`, sub, '#ffd23e', 3.5); break; }
      case 'bindSet': { if (ev.playerId !== this.me.id) break; playSound(this, 'menu');
        this.say(BINDS.sets[ev.set] ?? 'SET', ev.on + ev.off ? `passives you can switch: ${ev.on} on, ${ev.off} off` : 'your other set of keys  ·  change them on the pause screen, SKILLS', ev.set ? '#8ad8ff' : '#ffb060', 1.6); break; }
      case 'practice': { const row = SKILL_TABLE[ev.row]; if (ev.playerId !== this.me.id || !row) break; playSound(this, 'levelUp');
        const rest = restOf(this.me, ev.row), top = ev.level >= PRACTICE.levels.length;
        this.say(`${row.name.toUpperCase()}: PRACTICE ${ev.level}`, top ? 'It needs no rest now: only your strain holds it back' : `It rests ${rest.toFixed(1)} s now, down from ${row.rest.toFixed(1)}`, '#7fe0a0', 3); break; }
      case 'skill': { const s = SKILLS[ev.skill]; playSound(this, 'shockwave'); this.skillTags[ev.playerId] = { text: s.name, at: this.game.loop.time }; /* drawn by the player each frame, so it follows a lunge */ this.burst(ev.x, ev.y - 20, 0xffd23e, 14, 260); break; }
      case 'eat': { const d = THINGS[ev.id], use = USES[ev.id]; playSound(this, 'heal'); if (d) this.float(ev.x, ev.y - 50, use?.buff ? `${d.name}: ${BUFFS[use.buff].name}` : d.name, css(d.color), 18, 1300); this.burst(ev.x, ev.y - 20, d?.color ?? 0x7fe0a0, 8, 160); break; }
      case 'gather': { const d = THINGS[ev.id]; playSound(this, 'pickup'); if (d) this.float(ev.x, ev.y - 40, `+${ev.n} ${d.name}`, css(d.color), 18, 1300); break; }
      case 'shake': this.burst(ev.x, ev.y - 50, 0x8ad86a, 6, 140); break;
      case 'puzzle': {
        // a puzzle room's puzzle
        const room = trialOf(w.floor);
        if (ev.what === 'brazier') {
          playSound(this, 'ignite'); this.burst(ev.x, ev.y - 40, 0xff9a2e, 14, 220);
          this.float(ev.x, ev.y - 70, `${ev.n} of ${ev.of} braziers lit`, '#ffb42e', 18, 1600);
          if (room && room.state === 'untouched' && (ev.n ?? 0) < (ev.of ?? 0)) this.say('A BRAZIER BURNS', `Somewhere on this floor a seal weakens. ${ev.n} of ${ev.of} lit`, '#ffb42e', 3.5);
        } else if (ev.what === 'chime') {
          playSound(this, `chime${ev.n ?? 0}`); this.chimeLit.set(ev.n ?? 0, this.time.now + 420);
          this.burst(ev.x, ev.y - 50, CHIME_COLORS[ev.n ?? 0] ?? 0xffffff, 6, 120);
        } else if (ev.what === 'wrong') { playSound(this, 'deny'); this.float(ev.x, ev.y - 70, 'Wrong. Listen again', '#ff5a5a', 18, 1400); }
        else if (ev.what === 'rune') playSound(this, 'switch');
        else if (ev.what === 'stone') playSound(this, 'slide');
        else if (ev.what === 'thud') { playSound(this, 'thud'); cam.shake(90, 0.004); }
        else if (ev.what === 'solved' && room) {
          this.say('THE SEAL BREAKS', `The ${room.name} stands open, and it is on your map. Its warden is awake`, '#b48cff', 4.5);
          playSound(this, 'portal'); cam.shake(350, 0.008); cam.flash(300, 180, 140, 255);
        }
        break;
      }
      case 'feed': if (ev.playerId === this.me.id) playSound(this, 'levelUp'); break; // a spare weapon went into the slot machine
      case 'smith': if (ev.playerId !== this.me.id) break; smithEvent(this, ev); playSound(this, 'levelUp');
        if (ev.what === 'level') this.say(`BLACKSMITHING LEVEL ${ev.level}`, 'your own work taught you', '#9af0a0', 3);
        break;
      case 'forged': if (ev.playerId === this.me.id) { smithEvent(this, ev); playSound(this, ev.tier >= 4 ? 'levelUp' : 'refineEnd'); } break;
      case 'extract': if (ev.playerId === this.me.id) { smithEvent(this, ev); playSound(this, ev.ok ? 'levelUp' : 'deny'); if (!ev.ok) this.cameras.main.shake(180, 0.006); } break;
      case 'fitted': if (ev.playerId === this.me.id) smithEvent(this, ev); break;
      case 'took': if (ev.playerId === this.me.id) playSound(this, ev.taken ? 'levelUp' : 'menu'); break; // a pull's offer was answered
      case 'spin': if (ev.playerId === this.me.id) machineSpun(ev); break; // the slot machine's screen turns its reels
      case 'counterStance': playSound(this, 'counterStance'); break;
      case 'counter':
        playSound(this, 'counter'); this.float(ev.x, ev.y - 120, 'COUNTER!', '#ffd23e', 30); cam.shake(120, 0.006);
        this.burst(ev.x, ev.y - 40, 0xffd23e, 12, 260);
        break;
      case 'riposte': playSound(this, 'parry'); this.burst(ev.x, ev.y - 10, 0xffe14a, 12, 260); this.float(ev.x, ev.y - 50, 'RIPOSTE!', '#ffe14a', 20, 900); cam.shake(120, 0.006); break;
      case 'cut': playSound(this, 'parry'); this.burst(ev.x, ev.y, 0xffffff, 5, 160); break;
      case 'element': this.float(ev.x, ev.y - 54, EFFECTS[ev.effect].name, css(ELEMENTS[ev.el].color), 15, 1100); break; // an element's effect took hold
      case 'text': if (this.onLand()) this.landWord(ev.x, ev.y, ev.text, css(ev.color), 20); else this.float(ev.x, ev.y, ev.text, css(ev.color), 20, 1400); break;
      case 'notice': if (this.notices.length < NOTICES.most) this.notices.push({ text: ev.text, color: css(ev.color), t: NOTICES.show }); break;
      // the clock has passed into a new season: a quiet word over your head (a new year: a louder one)
      case 'camp':
        // (Phase 3, piece 5: a beaten camp waits for its answer at the fire; a camp kept is the party's own)
        if (ev.beaten) { this.say(ev.name ? `${ev.name.toUpperCase()} IS BEATEN` : 'THE CAMP IS BEATEN', 'At its fire [E]: break it, or keep it', '#ffb060', 6); playSound(this, 'chest'); break; }
        if (ev.kept) { this.say(ev.name ? `${ev.name.toUpperCase()} IS YOURS` : 'THE CAMP IS YOURS', 'Its band follows you. Your share of what it takes waits at the fire', '#ffb060', 5.5); playSound(this, 'chest'); cam.shake(200, 0.006); break; }
        this.say(ev.name ? `${ev.name.toUpperCase()} HAS FALLEN` : 'THE BANDIT CAMP IS BROKEN', 'Its band is gone from the world, and its loot is yours. The chronicle will say who did it', '#ffd23e', 5.5); playSound(this, 'chest'); cam.shake(260, 0.008); break;
      case 'travel': this.float(this.me.x, this.me.y - 120, ev.by === 'carriage' ? `${daysWords(ev.days)} by carriage.` : `${daysWords(ev.days)} on the road.`, '#e8d09a', 18, 2600); break;
      case 'calendar': this.float(this.me.x, this.me.y - 90, ev.newYear ? `Year ${ev.year} begins.` : `${CLOCK.seasons[ev.season]} has come.`, '#ffd23e', ev.newYear ? 22 : 16, 2200); break;
      // a battle at a gate has begun, or is over (src/sim/siege.ts): the screen's biggest words, in place of whatever the banner said
      case 'siege': this.say(ev.title, ev.sub, ev.what === 'held' ? '#8affc8' : '#ff5a4a', 6); playSound(this, ev.what === 'held' ? 'chest' : 'bossRoom'); if (ev.what !== 'held') cam.shake(300, 0.008); break;
      case 'sound': playSound(this, ev.name); break;
      case 'shockwave': playSound(this, 'shockwave'); cam.shake(250, 0.012); break;
      case 'dash': playSound(this, 'dash'); this.burst(ev.x, ev.y - 10, 0x5af0ff, 6, 120); break;
      case 'parry':
        playSound(this, 'parry'); this.hitstop = 0.07;
        this.float(ev.x, ev.y - 50, `${ev.melee ? 'PARRY! STUNNED' : 'PARRY!'}${this.me.parryNext > PARRY.chainStart ? `  chain x${this.me.parryNext.toFixed(1)}` : ''}`, '#5af0ff', 26, 900);
        cam.shake(110, 0.006); cam.flash(90, 140, 240, 255);
        this.burst(ev.x, ev.y - 14, 0x5af0ff, 10, 260); this.burst(ev.x, ev.y - 14, 0xffffff, 6, 180);
        break;
      case 'explosion': {
        playSound(this, 'explosion'); cam.shake(100, 0.002);
        this.burst(ev.x, ev.y, 0xff8ac8, 12, 300); this.burst(ev.x, ev.y, 0xffe14a, 8, 220);
        const ring = this.add.image(ev.x, ev.y, 'fx_glow').setTint(0xffb4dc).setBlendMode(Phaser.BlendModes.ADD).setDepth(94000).setScale(ev.r / 40);
        this.tweens.add({ targets: ring, alpha: 0, scale: ev.r / 22, duration: 260, onComplete: () => ring.destroy() });
        break;
      }
      case 'zone': playSound(this, ev.look === 'blast' ? 'explosion' : 'splash'); this.burst(ev.x, ev.y, ev.color, 10, 240); break;
      case 'levelUp':
        playSound(this, 'levelUp');
        this.float(ev.x, ev.y - 60, `CULTIVATION RISES: ${realmName(ev.level)}`, '#ffe89a', 20, 1800);
        this.burst(ev.x, ev.y - 20, 0xffe89a, 14, 260);
        break;
      case 'death': playSound(this, 'death'); cam.shake(400, 0.012); break;
      case 'strain': {
        const who = w.players.find((q) => q.id === ev.playerId);
        if (ev.what === 'ring') playSound(this, 'pushRing');
        else if (ev.what === 'pass') { playSound(this, 'pushPass'); if (who) this.burst(who.x, who.y - 12, 0xffd23e, 14, 220); cam.flash(120, 255, 210, 62, false); }
        else if (ev.what === 'miss') { playSound(this, 'pushMiss'); cam.shake(160, 0.006); }
        else if (ev.what !== 'rested') { playSound(this, 'faint'); cam.shake(300, 0.01); }
        break;
      }
      case 'respawn':
        playSound(this, 'respawn'); this.snapCamera = true; cam.fadeIn(500, 11, 7, 16);
        if (ev.at !== undefined) {
          // a death anywhere in the world: you wake in the last bed you slept in, a day later (src/sim/rest.ts)
          const where = ev.at === w.overworld.home ? 'YOU WAKE IN YOUR BED AT HOME' : 'YOU WAKE IN YOUR BED AT THE INN';
          if (ev.mode === 'drop') this.say(where, 'A day has passed. Your gear lies where you fell, damaged.', '#ffa23e', 6);
          else this.say(where, `A day has passed. Your gear lost ${deathRule(w).durabilityLoss} durability.`, '#35d455', 6);
        } else if (ev.mode === 'kept') this.say('YOU WAKE AT THE START OF THE FLOOR', 'Testing: nothing was lost.', '#ff5ad8', 4);
        else if (ev.mode === 'drop') this.say('YOU WAKE WITH EMPTY HANDS', 'Your gear lies where you fell, damaged. Go and get it.', '#ffa23e', 5);
        else this.say('YOU WAKE AT THE START OF THE FLOOR', `Everything you carry lost ${deathRule(w).durabilityLoss} durability.`, '#35d455', 5);
        break;
      case 'bossRoomEntered': {
        playSound(this, 'bossRoom'); cam.shake(300, 0.008);
        const def = ENEMIES[ev.boss];
        if (def) this.say(def.name.toUpperCase(), def.hint ?? 'The chamber is sealed. Clear it!', css(def.color), 4);
        break;
      }
      case 'area': {
        const a = w.floor.areas[ev.id];
        if (!a) break;
        const col = css(THEMES[w.floor.def.theme].color), name = a.name.toUpperCase();
        if (ev.what === 'warden') { this.float(a.x, a.y - 60, 'THE WARDEN WAKES', '#ff5a5a', 22, 1800); playSound(this, 'bossRoom'); }
        else if (ev.what === 'entered' && a.activity === 'trial') { this.say(`${name} FOUND`, areaHint(w, a), '#b48cff', 5.5); playSound(this, 'menu'); }
        else if (ev.what === 'entered' && a.activity === 'haven') { this.say(`${name} FOUND`, 'A smith and a merchant are hiding here. It is on your map now', '#ffd23e', 4); playSound(this, 'chest'); }
        else if (ev.what === 'entered') { if (a.activity !== 'ambush') { this.say(name, areaHint(w, a), col, 3); playSound(this, 'menu'); } }
        else if (ev.what === 'ambush') { this.say('AMBUSH!', `The ${a.name} was not empty. Three waves. Hold on!`, '#ff5a5a', 3); playSound(this, 'bossRoom'); cam.shake(300, 0.01); }
        else if (ev.what === 'cleared') {
          const got = a.activity === 'trial' ? 'The warden has fallen. The chest behind it is open, and it is better than this floor should hold' : a.activity === 'seal' ? 'The seal is broken. The shrine restores you, and its chest is open' : a.activity === 'vault' ? 'The vault is emptied' : a.chests.length ? 'Its chest is open' : 'Well fought';
          this.say(`${name} CLEARED`, `${got}  ·  ${questAreas(w.floor).filter((q) => q.state === 'cleared').length} of ${questAreas(w.floor).length} areas on this floor`, '#35d455', 3.5);
          playSound(this, 'chest');
        } else if (ev.what === 'key') { this.float(a.x, a.y - 60, 'THE VAULT KEY!', '#ffffff', 22, 1800); this.keyNote = 6; }
        else if (ev.what === 'vault') { this.say('THE VAULT OPENS', 'Everything in a vault is better than what lies outside it', '#ffffff', 3.5); playSound(this, 'portal'); cam.shake(250, 0.006); }
        break;
      }
      case 'bossRoomCleared':
        if (!w.floor.def.final) this.say('CHAMBER CLEARED', 'The way up is open, at the far wall of this chamber', '#35d455', 4);
        break;
      case 'segmentCleared':
        playSound(this, 'segment');
        this.say(`${segmentAt(w.run, ev.segment).name.toUpperCase()} — CONQUERED`, w.run.ascended ? 'The portal at the far wall leads home.' : allSegmentsCleared(w) ? 'The tower is beaten. The light at the far wall leads beyond this world.' : 'The portal at the far wall leads home.', '#ffd23e', 6);
        break;
      case 'ascended':
        playSound(this, 'ascend'); cam.flash(1200, 255, 244, 200);
        this.say('ASCENSION', 'This life is written on the Stele of Incarnations', '#ffe89a', 6);
        break;
      case 'art': {
        const art = ARTS[ev.art];
        playSound(this, ev.art === 'frost' ? 'frost' : ev.art === 'fire' ? 'explosion' : 'summon');
        this.float(ev.x, ev.y - 70, art.name.toUpperCase() + '!', css(art.color), 24, 1100);
        this.burst(ev.x, ev.y - 10, art.color, 18, 420); this.burst(ev.x, ev.y - 10, 0xffffff, 8, 260);
        if (ev.r > 0) {
          const ring = this.add.image(ev.x, ev.y, 'fx_glow').setTint(art.color).setBlendMode(Phaser.BlendModes.ADD).setDepth(94000).setScale(ev.r / 60);
          this.tweens.add({ targets: ring, alpha: 0, scale: ev.r / 26, duration: 420, onComplete: () => ring.destroy() });
          const g = this.add.graphics().setDepth(93000);
          g.lineStyle(6, art.color, 0.9).strokeCircle(ev.x, ev.y, ev.r); g.fillStyle(art.color, 0.18).fillCircle(ev.x, ev.y, ev.r);
          this.tweens.add({ targets: g, alpha: 0, duration: 500, onComplete: () => g.destroy() });
        }
        if (ev.art === 'fire') cam.shake(160, 0.008);
        break;
      }
      case 'chest': playSound(this, 'chest'); this.burst(ev.x, ev.y - 20, 0xffd23e, 16, 300); this.float(ev.x, ev.y - 50, 'TREASURE!', '#ffd23e', 20, 1000); break;
      case 'imprint':
        playSound(this, 'imprint'); cam.flash(800, 255, 244, 200);
        this.say('YOUR TRUE FORM REMEMBERS', `${ev.name} is now part of you, in every life to come`, '#ffe89a', 6);
        break;
      case 'props':
        // the furniture changed: draw the room's things afresh
        for (const v of this.propV.values()) this.kill(v);
        this.propV.clear();
        for (const q of w.floor.props) this.propV.set(q.id, this.makeProp(q));
        break;
    }
  }

  /** A big message across the screen for a few seconds, and a line under it. */
  /** The big words in the middle of the screen. `news`: one more line under them, for a place's headline (src/sim/headline.ts). */
  say(text: string, sub: string, color: string, seconds: number, news?: string) { this.banner = { text, sub, t: seconds, color, news }; }
  /** The big words of an arrival: where the party is, a settlement's line of news, and in red a claim or a host that waits. */
  private sayPlace() {
    const w = this.world;
    const theme = THEMES[w.floor.def.theme];
    const seg = w.loc.kind === 'tower' ? segmentAt(w.run, w.loc.segment) : null;
    const sub = w.loc.kind === 'tower' ? `${seg!.name}  ·  floor ${w.loc.floor + 1} of ${seg!.floors.length}  ·  ${floorLevel(w.run, w.loc.segment, w.loc.floor)} of ${totalFloors(w.run)} in all` : w.loc.kind === 'overworld' ? placeWords(w.overworld, w.loc.nodeId) : w.loc.kind === 'land' ? `the open land, near ${placeTitle(w.overworld, w.loc.near)}` : w.loc.kind === 'room' ? `indoors, in ${placeTitle(w.overworld, w.loc.node)}` : w.loc.kind === 'house' ? 'Press E on an empty spot to put furniture there' : w.loc.kind === 'test' ? 'Nothing here is saved. What to try is on the left' : 'You have ascended';
    // a settlement's one line of news, under its name as you walk in (owner, archive N127: "A"); a little longer on screen, to be read
    // (not where a host marches on this very place: the red line below says exactly that)
    const marched = !w.test && !w.battle && w.loc.kind === 'overworld' && hostAlert(w.overworld)?.node === w.loc.nodeId && !claimAlert(w.overworld);
    const news = w.loc.kind === 'overworld' && !marched ? headlineOf(w, w.loc.nodeId) ?? undefined : undefined;
    this.say(w.floor.def.title, sub, css(theme.color), news ? 6 : 4, news);
    // a claim that waits on your own settlement: said in red on every arrival, anywhere, until it is answered
    const claim = w.test ? null : claimAlert(w.overworld), host = w.test || w.battle ? null : hostLine(w.overworld);
    if (claim) { const d = Math.ceil(claim.days); this.banner.alert = `A CLAIM ON ${claim.s.name.toUpperCase()} WAITS FOR YOUR ANSWER: ${d} DAY${d === 1 ? '' : 'S'} LEFT`; this.banner.t = Math.max(this.banner.t, 7); }
    // (and a host on its way to your home or your settlement, the same way: Phase 3)
    else if (host) { this.banner.alert = host; this.banner.t = Math.max(this.banner.t, 7); }
  }

  private matchSaidAt = 0; // when a matchup was last said in words over a hit
  private wornSaidAt = 0; // when it was last said in words that what you wear resisted a hit, or was weak to it
  /**
   * A WORD OVER THE LAND (the continuous world, piece 3: a lock broken, a cart's load picked up piece after piece, each
   * saying what it was: the owner, N144, "ground loot text"). It is read whole for the first six tenths of its time,
   * rising, and then fades. A new word never lies on one that can still be read: whatever is at its spot or over it
   * is moved up a line, and what is over that, so a load gathered reads as a list with the newest lowest. The Tower's
   * words are where they always were, and fade as they always did (`float`).
   */
  private words: { t: Phaser.GameObjects.Text; x: number; y0: number; born: number }[] = [];
  private onLand(): boolean { const k = this.world.loc.kind; return (k === 'land' || k === 'overworld') && !!this.world.floor.land; }
  private wordY(w: { y0: number; born: number }, now: number): number { const p = Math.min(1, (now - w.born) / LAND_WORDS.ms), q = 1 - p; return w.y0 - LAND_WORDS.rise * (1 - q * q * q); }
  private landWord(x: number, y: number, text: string, color: string, size: number): void {
    const now = this.time.now, L = LAND_WORDS;
    // (those at its spot or over it, the lowest first: each must be a line over the one under it both now and where
    // it ends. An older word has done most of its rising and a newer one has not, so both are asked: between the two
    // moments the gap only shrinks or only grows)
    let nowLimit = y - L.line, endLimit = y - L.rise - L.line;
    for (const w of this.words.filter((w) => Math.abs(w.x - x) < L.wide && this.wordY(w, now) < y + L.line && this.wordY(w, now) > y - L.reach).sort((a, b) => this.wordY(b, now) - this.wordY(a, now))) {
      const at = this.wordY(w, now), end = w.y0 - L.rise, up = Math.max(0, at - nowLimit, end - endLimit);
      w.y0 -= up;
      nowLimit = at - up - L.line; endLimit = end - up - L.line;
    }
    const t = this.add.text(x, y, text, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#0b0710', strokeThickness: 4 }).setOrigin(0.5).setDepth(95000);
    this.words.push({ t, x, y0: y, born: now });
  }
  private stepWords(): void {
    const now = this.time.now, L = LAND_WORDS;
    this.words = this.words.filter((w) => {
      const p = (now - w.born) / L.ms;
      if (p >= 1) { w.t.destroy(); return false; }
      const y = this.wordY(w, now);
      w.t.setY(y).setAlpha(p < 0.6 ? 1 : 1 - (p - 0.6) / 0.4).setVisible(!this.wui.hidden(w.x, y)); // (never under the battle strip)
      return true;
    });
  }

  private float(x: number, y: number, text: string, color: string, size: number, ms = 700) {
    const t = this.add.text(x + Phaser.Math.Between(-8, 8), y, text, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#0b0710', strokeThickness: 4 }).setOrigin(0.5).setDepth(95000);
    this.tweens.add({ targets: t, y: y - 46, alpha: 0, duration: ms, ease: 'Cubic.out', onComplete: () => t.destroy() });
  }

  private burst(x: number, y: number, color: number, n: number, speed: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = (0.3 + Math.random() * 0.7) * speed * 0.35;
      const im = this.add.image(x, y, 'fx_pixel').setTint(color).setScale(S).setDepth(94000);
      this.tweens.add({ targets: im, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, alpha: 0, scale: 1, duration: 300 + Math.random() * 250, ease: 'Cubic.out', onComplete: () => im.destroy() });
    }
  }

  // ------------------------------------------------------------------ floor

  private buildFloor() {
    this.hidden = [];
    const f = this.world.floor, ts = TILESETS[f.def.tileset];
    for (const m of [this.enemyV, this.projV, this.pickV, this.propV, this.allyV]) { for (const v of m.values()) this.kill(v); m.clear(); }
    this.floorImg?.destroy(); this.floorImg = undefined;
    if (this.textures.exists('floor_bg')) this.textures.remove('floor_bg');
    this.cameras.main.setBackgroundColor(css(ts.wall.dark));
    this.land.reset();
    if (f.land) {
      // ON THE LAND there is no one picture: the land is painted a chunk at a time as the party walks (src/game/landView.ts)
      for (const p of f.props) this.propV.set(p.id, this.makeProp(p));
      this.snapCamera = true; this.landFresh = true;
      this.miniImg?.destroy(); this.miniImg = undefined; this.miniTex = undefined;
      if (this.textures.exists('minimap')) this.textures.remove('minimap');
      this.explored = new Uint8Array(0);
      this.bossFound = false; this.exploreT = 0; this.keyNote = 0;
      // the small map in the corner: the land the rules hold round the party, a pixel a tile (src/game/landMap.ts)
      const mc = document.createElement('canvas');
      mc.width = f.w; mc.height = f.h;
      this.miniTex = this.textures.addCanvas('minimap', mc)!;
      this.miniK = 1;
      this.miniImg = this.add.image(W - 24 - f.w, 92, 'minimap').setOrigin(0).setScrollFactor(0).setDepth(100000.5).setAlpha(0.92);
      paintLandMap(this.miniTex, f);
      return;
    }
    const canvas = document.createElement('canvas');
    // painted at art size (16 pixels a tile) and shown at 3x, so even huge floors are one small picture
    const A = TILE / S;
    canvas.width = f.w * A; canvas.height = f.h * A;
    const c = canvas.getContext('2d')!;
    c.imageSmoothingEnabled = false;
    const put = (key: string, tx: number, ty: number) => c.drawImage(assetImage(this, key), tx * A, ty * A, A, A);
    const br = f.bossRoom;
    const inRoom = (tx: number, ty: number) => !!br && tx >= br.tx && tx < br.tx + br.tw && ty >= br.ty && ty < br.ty + br.th;
    // solid rock with nothing but rock around it is painted near-black, so only the rim of a wall looks like a wall
    // and a mass of rock can never be taken for a floor (owner, 2026-12-18)
    const rock = shade(ts.wall.dark, 0.38);
    const deep = (tx: number, ty: number) => {
      if (f.def.kind !== 'fight') return false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x = tx + dx, y = ty + dy;
        if (x >= 0 && y >= 0 && x < f.w && y < f.h && f.tiles[y * f.w + x] !== T_WALL) return false;
      }
      return true;
    };
    for (let ty = 0; ty < f.h; ty++) for (let tx = 0; tx < f.w; tx++) {
      const t = f.tiles[ty * f.w + tx];
      if (t === T_WALL && deep(tx, ty)) { c.fillStyle = rock; c.fillRect(tx * A, ty * A, A, A); }
      else if (t === T_WALL) {
        const below = ty + 1 < f.h ? f.tiles[(ty + 1) * f.w + tx] : T_WALL;
        // a settlement that built a wall has it round its edge, in stone; anything else is the ground's own (a hedge, a cliff)
        const rim = !!f.def.walls && (tx === 0 || ty === 0 || tx === f.w - 1 || ty === f.h - 1);
        put(`tile_${rim ? `rampart${f.def.walls}` : ts.id}_${below === T_WALL ? 'wall' : 'face'}`, tx, ty);
      } else if (t === T_PATH) {
        // a road with water beside it is a bridge
        const wet = f.def.kind === 'place' && ((tx > 0 && f.tiles[ty * f.w + tx - 1] === T_POOL) || (tx + 1 < f.w && f.tiles[ty * f.w + tx + 1] === T_POOL));
        put(wet ? 'tile_bridge' : f.def.kind === 'fight' ? `tile_${ts.id}_road` : 'tile_path', tx, ty);
      } else if (t === T_ALT) put(ts.alt ? `tile_${ts.id}_alt` : `tile_${ts.id}_floor`, tx, ty);
      else if (t === T_POOL) {
        // water, lava or bog; with a dark lip where the bank is
        if (ts.pool) put(`tile_${ts.id}_pool`, tx, ty); else { put(`tile_${ts.id}_floor`, tx, ty); put(`tile_${ts.id}_low`, tx, ty); }
        const at = (x: number, y: number) => (x < 0 || y < 0 || x >= f.w || y >= f.h ? T_WALL : f.tiles[y * f.w + x]);
        c.fillStyle = 'rgba(0,0,0,0.42)';
        if (at(tx, ty - 1) !== T_POOL) c.fillRect(tx * A, ty * A, A, 3);
        c.fillStyle = 'rgba(0,0,0,0.25)';
        if (at(tx - 1, ty) !== T_POOL) c.fillRect(tx * A, ty * A, 1, A);
        if (at(tx + 1, ty) !== T_POOL) c.fillRect(tx * A + A - 1, ty * A, 1, A);
        c.fillStyle = 'rgba(255,255,255,0.16)';
        if (at(tx, ty + 1) !== T_POOL) c.fillRect(tx * A, ty * A + A - 1, A, 1);
      } else {
        put(`tile_${ts.id}_${t === T_BOSS || inRoom(tx, ty) ? 'boss' : 'floor'}`, tx, ty);
        if (t === T_LOW) put(`tile_${ts.id}_low`, tx, ty);
      }
    }
    this.textures.addCanvas('floor_bg', canvas);
    this.floorImg = this.add.image(0, 0, 'floor_bg').setOrigin(0).setScale(S).setDepth(0);
    for (const p of f.props) this.propV.set(p.id, this.makeProp(p));
    this.snapCamera = true;

    // minimap (tower floors only): one pixel per tile, revealed as you explore
    this.miniImg?.destroy(); this.miniImg = undefined; this.miniTex = undefined;
    if (this.textures.exists('minimap')) this.textures.remove('minimap');
    this.explored = new Uint8Array(f.w * f.h);
    this.bossFound = false; this.exploreT = 0; this.keyNote = 0;
    if (f.def.kind === 'fight') {
      const mc = document.createElement('canvas');
      mc.width = f.w; mc.height = f.h;
      this.miniTex = this.textures.addCanvas('minimap', mc)!;
      this.miniK = Math.min(2, 250 / f.w);
      this.miniImg = this.add.image(W - 24 - f.w * this.miniK, 92, 'minimap').setOrigin(0).setScale(this.miniK).setScrollFactor(0).setDepth(100000.5).setAlpha(0.92);
    }
  }

  private makeProp(p: Prop): View {
    const f = this.world.floor, theme = f.def.theme, base = p.y + TILE / 2;
    const standing = (key: string, depth = base - 2): Img => this.add.image(p.x, base, key).setOrigin(0.5, 1).setScale(S).setDepth(depth);
    switch (p.kind) {
      case 'arrival': return { spr: this.add.image(p.x, p.y, 'prop_arrival').setScale(S).setDepth(0.5) };
      case 'sealSign': return { spr: this.add.image(p.x, p.y, `prop_seal_${theme}`).setScale(S).setDepth(2) };
      case 'portal': return { spr: standing(`prop_portal_${theme}_closed`, 2), glow: this.add.image(p.x, p.y, 'fx_glow').setScale(2.4).setTint(THEMES[theme].color).setBlendMode(Phaser.BlendModes.ADD).setDepth(2.5).setVisible(false) };
      case 'towerGate': case 'worldGate': return { spr: standing(`prop_${p.kind}`, 2), glow: this.add.image(p.x, p.y - 10, 'fx_glow').setScale(2.6).setTint(p.kind === 'towerGate' ? 0x7d6cff : 0xffe89a).setBlendMode(Phaser.BlendModes.ADD).setDepth(2.5) };
      case 'decor': {
        // fruit on it, if it holds some (it is hidden once a kick knocks it down)
        const fruit = LAND_FRUIT[theme], kind = TILESETS[f.def.tileset]?.decor.kind, key = `prop_fruit_${kind}_${fruit}`;
        return { spr: standing(`prop_${p.look ?? f.def.tileset}_decor`), extra: p.fruit && this.textures.exists(key) ? standing(key, base - 1.5) : undefined }; // (on the land a tree says which ground's tree it is)
      }
      case 'house': return { spr: standing(`prop_house_${p.id % 2}`) };
      case 'building': return { spr: standing(`prop_building_${p.look}`) };
      case 'roadGate': { const walls = this.wallsAt(p); return { spr: standing(walls ? `prop_gatehouse${walls}` : 'prop_roadgate') }; }
      case 'rampart': return { spr: standing('prop_rampart') };
      case 'folk': {
        // (in a world with people of its own a spot of the streets is only where one of them stands: src/sim/presence.ts)
        if (this.world.overworld.cast) return { spr: standing(`char_${p.look ?? 'villager'}_0`, base).setVisible(false) };
        return { spr: standing(`char_${p.look ?? 'villager'}_0`, base), shadow: this.add.image(p.x, base - 1, 'fx_shadow').setDepth(1).setScale(S) };
      }
      case 'entry': return { spr: standing('prop_entry', base + 2), glow: this.add.image(p.x, p.y - 70, 'fx_glow').setScale(1.2).setTint(0xffd23e).setBlendMode(Phaser.BlendModes.ADD).setDepth(base + 3) };
      case 'fitting': return FIT_SOLID[p.look as FitLook] ? { spr: standing(`prop_fit_${p.look}`) } : { spr: this.add.image(p.x, p.y, `prop_fit_${p.look}`).setScale(S).setDepth(0.6) };
      case 'inn': return { spr: standing('prop_inn') };
      case 'board': return { spr: standing('prop_board') };
      case 'stake': return { spr: standing('prop_stake') };
      case 'plot': return { spr: this.add.image(p.x, p.y, `prop_plot_${p.look ?? 'empty'}`).setScale(S).setDepth(0.5) }; // (tilled earth, flat on the ground: what grows in it is the world's)
      case 'signpost': return { spr: standing('prop_signpost') };
      case 'waystone': return { spr: standing('prop_waystone'), glow: this.add.image(p.x, p.y - 30, 'fx_glow').setScale(2.2).setTint(0x7ad8ff).setBlendMode(Phaser.BlendModes.ADD).setDepth(base - 3) };
      case 'npc': return { spr: standing(`char_${p.look ?? 'villager'}_0`, base), shadow: this.add.image(p.x, base - 1, 'fx_shadow').setDepth(1).setScale(S) };
      case 'furnace': return { spr: standing('prop_furnace'), glow: this.add.image(p.x, p.y - 12, 'fx_glow').setScale(2.2).setTint(0xff7a2e).setBlendMode(Phaser.BlendModes.ADD).setDepth(base - 3) };
      case 'node': return { spr: standing(`prop_node_${p.look}`) };
      case 'workbench': return { spr: standing('prop_workbench') };
      case 'brazier': return { spr: standing(p.open ? 'prop_brazier_on' : 'prop_brazier_off'), glow: this.add.image(p.x, p.y - 34, 'fx_glow').setScale(2.4).setTint(0xff9a2e).setBlendMode(Phaser.BlendModes.ADD).setDepth(base - 3).setVisible(false) };
      case 'chime': return { spr: standing(`prop_chime_${p.look}`), glow: this.add.image(p.x, p.y - 30, 'fx_glow').setScale(2.6).setTint(CHIME_COLORS[Number(p.look)] ?? 0xffffff).setBlendMode(Phaser.BlendModes.ADD).setDepth(base - 3).setAlpha(0.15) };
      case 'rune': return { spr: this.add.image(p.x, p.y, p.open ? 'prop_rune_on' : 'prop_rune_off').setScale(S).setDepth(0.5) };
      case 'plate': return { spr: this.add.image(p.x, p.y, 'prop_plate').setScale(S).setDepth(0.5) };
      case 'stone': return { spr: standing('prop_stone') };
      case 'towerSmith': case 'towerShop': return { spr: standing(`prop_${p.kind}_${theme}`), glow: this.add.image(p.x, p.y - 20, 'fx_glow').setScale(2).setTint(p.kind === 'towerSmith' ? 0xff7a2e : 0xffd23e).setBlendMode(Phaser.BlendModes.ADD).setDepth(base - 3) };
      case 'shrine': return { spr: standing(p.open ? 'prop_shrine_free' : 'prop_shrine_sealed'), glow: this.add.image(p.x, p.y - 30, 'fx_glow').setScale(2).setTint(p.open ? 0x7affc8 : 0xff3b3b).setBlendMode(Phaser.BlendModes.ADD).setDepth(base - 3) };
      case 'chest': return { spr: standing(p.open ? 'prop_chest_open' : p.locked ? 'prop_chest_sealed' : 'prop_chest_closed'), glow: this.add.image(p.x, p.y, 'fx_glow').setScale(1.6).setTint(0xffd23e).setBlendMode(Phaser.BlendModes.ADD).setDepth(base - 3) };
      case 'altar': return { spr: standing('prop_altar'), glow: this.add.image(p.x, p.y - 40, 'fx_glow').setScale(2.4).setTint(0xffe89a).setBlendMode(Phaser.BlendModes.ADD).setDepth(base - 3) };
      case 'furniture': {
        const key = `furn_${p.look}`;
        // rugs and cushions lie on the floor (you walk over them); everything else stands
        return FURNITURE[p.look ?? '']?.solid ? { spr: standing(key) } : { spr: this.add.image(p.x, p.y, key).setScale(S).setDepth(0.6) };
      }
      default: return { spr: standing(`prop_${p.kind}`) }; // healer, shop, smith, storage, stele, home, door, mirror
    }
  }

  /** How heavy a wall stands round the place a thing stands in (on the land the map may hold several places). */
  /** On the land: make the pictures still owed to the things on the map, a few a frame (`now`: and at once every one near enough to be seen soon). */
  private owedProps(now = false) {
    const NEAR = 30 * TILE;
    let left = now ? 0 : 24;
    this.propsOwed = false;
    for (const p of this.world.floor.props) {
      if (this.propV.has(p.id)) continue;
      if (now ? Math.abs(p.x - this.me.x) < NEAR && Math.abs(p.y - this.me.y) < NEAR : left-- > 0) this.propV.set(p.id, this.makeProp(p));
      else this.propsOwed = true;
    }
  }

  private wallsAt(p: Prop): number {
    const w = this.world;
    return (p.node !== undefined ? placeFloor(w, p.node)?.def.walls : w.floor.def.walls) ?? 0;
  }

  private kill(v: View) { v.spr.destroy(); v.shadow?.destroy(); v.glow?.destroy(); v.gun?.destroy(); v.extra?.destroy(); }

  private sync<T extends { id: number }>(map: Map<number, View>, items: T[], make: (t: T) => View, update: (t: T, v: View) => void) {
    const seen = new Set<number>();
    for (const it of items) {
      seen.add(it.id);
      let v = map.get(it.id);
      if (!v) { v = make(it); map.set(it.id, v); }
      update(it, v);
    }
    for (const [id, v] of map) if (!seen.has(id)) { this.kill(v); map.delete(id); }
  }

  private flash(spr: Img, on: boolean, otherwise = 0xffffff) {
    if (on) spr.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else spr.setTint(otherwise).setTintMode(Phaser.TintModes.MULTIPLY);
  }

  gearLook(g: Gear | null): { key: string; tint: number; glow: number | null; soft: number } {
    if (!g) return { key: 'wpn_fists', tint: 0xf0c8a0, glow: null, soft: 1 };
    const r = RARITIES[g.rarity];
    return { key: `wpn_${g.baseId}`, tint: r.color === 0x1a1022 ? 0x3a2a4a : r.color, glow: r.glow ? (r.color2 ?? r.color) : null, soft: r.glowStrength ?? 1 };
  }

  // ------------------------------------------------------------------ drawing the world

  private syncPlayers(time: number) {
    this.sync(this.playerV, this.world.players, () => ({
      shadow: this.add.image(0, 0, 'fx_shadow').setDepth(1),
      spr: this.add.image(0, 0, 'fx_pixel').setOrigin(0.5, 1).setScale(HERO_SCALE),
      gun: this.add.image(0, 0, 'wpn_dart').setScale(S),
      glow: this.add.image(0, 0, 'fx_glow').setBlendMode(Phaser.BlendModes.ADD),
    }), (p, v) => {
      const frame = p.dashT > 0 ? 1 : p.moving ? 1 + (Math.floor(time / 120) % 2) : 0;
      const left = Math.cos(p.aim) < 0;
      const blink = p.invuln > 0 && p.dashT <= 0 && Math.floor(time / 70) % 2 === 0;
      const hero = heroTextures(this, heroLook(p));
      v.spr.setTexture(`${hero}_${frame}`).setPosition(p.x, p.y + 8).setDepth(p.y).setFlipX(left).setVisible(!p.dead).setAlpha(blink ? 0.45 : 1);
      if (p === this.me) {
        // webs on the ground, and enemies that are alight
        for (const web of this.world.floor.webs) this.wui.image(web.x, web.y, 'fx_glow', 2.6, 0xe8e0ff).setAlpha(Math.min(0.4, web.life * 0.4));
        for (const e of this.world.enemies) if (!e.dead && (e.burnT ?? 0) > 0) this.wui.image(e.x, e.y - 14, 'fx_glow', 1.6 + Math.sin(time / 60 + e.id) * 0.3, 0xff7a2e).setAlpha(0.7);
      }
      // transformed: the land's colour, and the orc form is bigger
      const formed = p.form && p.formT > 0 ? FORMS[p.form] : null;
      v.spr.setScale(HERO_SCALE * (formed?.theme === 'swamp' ? FORM_POWER.scale : 1));
      if (formed && !p.dead) {
        // obvious while it lasts: a pulsing ring of the form's colour at your feet, its name and seconds over your head
        const pulse = 0.5 + 0.5 * Math.sin(time / 110);
        this.wui.image(p.x, p.y - 6, 'fx_glow', 3.2 + pulse * 0.8, formed.color).setAlpha(0.45 + pulse * 0.25);
        this.wui.g.lineStyle(4, formed.color, 0.5 + pulse * 0.4).strokeEllipse(p.x, p.y + 6, 74 + pulse * 10, 30 + pulse * 4);
        this.wui.text(p.x, p.y - 108, `${formed.form}  ${Math.ceil(p.formT)}s`, 14, css(formed.color), 0.5, 1);
      }
      // a weapon skill's name: it moves with the player (a lunge would otherwise carry them into it), sinking from just
      // under their feet. (Above the head it met the form label, and higher still the banner a transformation puts up.)
      const tag = this.skillTags[p.id], age = tag ? (time - tag.at) / 1100 : 1;
      if (tag && age < 1 && !p.dead) this.wui.text(p.x, p.y + 26 + age * 30, tag.text, 20, '#ffd23e', 0.5, 0, 1 - age * age);
      this.flash(v.spr, p.hurtT > 0.12, formed ? formed.color : p.slowT > 0 ? 0x9ab4ff : p.weakT > 0 ? 0xd0a0ff : 0xffffff);
      v.spr.setRotation(p.dashT > 0 ? (p.dashX >= 0 ? 0.35 : -0.35) : p.stunT > 0 && (p.stunKind === 'faint' || p.stunKind === 'health') ? (left ? -1.2 : 1.2) : 0); // (a faint lays you down)
      if (p.dashT > 0 && !p.dead) {
        // a fading trail behind the dash
        const ghost = this.add.image(p.x, p.y + 8, `${hero}_1`).setOrigin(0.5, 1).setScale(HERO_SCALE).setFlipX(left).setDepth(p.y - 1).setTint(0x5af0ff).setAlpha(0.5);
        this.tweens.add({ targets: ghost, alpha: 0, duration: 220, onComplete: () => ghost.destroy() });
      }
      v.shadow!.setPosition(p.x, p.y + 7).setScale(S).setVisible(!p.dead);
      const look = this.gearLook(p.weapon);
      const st = p.weapon ? effectiveStats(p.weapon) : null;
      // a melee weapon sweeps across its arc as it swings; fists jab forward
      const swing = p.swingT > 0 ? p.swingT / 0.14 : 0;
      const reachOut = 17 + (!p.weapon && swing > 0 ? 12 * swing : 0);
      const sweep = st?.melee && swing > 0 ? (swing - 0.5) * st.arc * (left ? -1 : 1) : 0;
      const gx = p.x + Math.cos(p.aim + sweep) * reachOut, gy = p.y - 16 + Math.sin(p.aim + sweep) * (reachOut * 0.6);
      const spin = st && !st.melee && p.reloadT > 0 && !p.drawing ? (p.reloadT / st.reloadTime) * Math.PI * 2 * (left ? 1 : -1) : 0;
      v.gun!.setTexture(look.key).setTint(look.tint).setPosition(gx, gy).setRotation(p.aim + sweep + spin).setFlipY(left).setDepth(p.y + (Math.sin(p.aim) > 0 ? 1 : -1)).setVisible(!p.dead).setScale(p.weapon ? S : 2);
      v.glow!.setPosition(gx, gy).setDepth(p.y - 2).setVisible(!p.dead && look.glow !== null).setTint(look.glow ?? 0xffffff).setScale(1 + Math.sin(time / 200) * 0.15).setAlpha(0.8 * look.soft);
      if (p.dead) return;
      const g = this.wui.g;
      if (p.push) {
        // PUSH BEYOND: a ring closes on a mark around you. Press as they meet (the mark turns white while a press would pass)
        const left = Math.max(0, STRAIN.pushTime - p.push.t), hot = Math.abs(p.push.t - STRAIN.pushTime) <= STRAIN.pushWindow;
        g.lineStyle(hot ? 7 : 4, hot ? 0xffffff : 0xffd23e, 0.95).strokeCircle(p.x, p.y - 12, 44);
        if (left > 0) g.lineStyle(5, 0xffd23e, 0.5 + 0.5 * (1 - left / STRAIN.pushTime)).strokeCircle(p.x, p.y - 12, 44 + left * 330);
      } else if (p.stunT > 0) {
        // fainted or stunned: stars turn over your head
        for (let i = 0; i < 3; i++) { const a = time / 160 + i * 2.094; this.wui.text(p.x + Math.cos(a) * 22, p.y - 76 + Math.sin(a) * 7, '✦', 16, '#ffd23e', 0.5, 0.5); }
      }
      if (p.parryT > 0) {
        // the parry is "up": a bright ring
        g.lineStyle(5, 0xffffff, 0.95).strokeCircle(p.x, p.y - 12, PARRY.radius - 8);
        g.lineStyle(3, 0x5af0ff, 0.8).strokeCircle(p.x, p.y - 12, PARRY.radius - 2);
      } else if (p.parryFlash > 0) g.lineStyle(6, 0x5af0ff, p.parryFlash * 3).strokeCircle(p.x, p.y - 12, PARRY.radius + (0.3 - p.parryFlash) * 160);
      if (p.slowT > 0) this.wui.text(p.x, p.y - 80, 'SLOWED', 12, '#9ab4ff', 0.5, 1);
      if (p.weakT > 0) this.wui.text(p.x, p.y - (p.slowT > 0 ? 94 : 80), 'WEAKENED', 12, '#d0a0ff', 0.5, 1);
      const charge = p.weapon ? WEAPON_BASES[p.weapon.baseId].charge : undefined;
      if (p.charge > 0 && charge) {
        const f = Math.min(1, p.charge / charge.time), full = f >= 1;
        g.lineStyle(4, full ? 0xffffff : 0xa8c8ff, 0.9).beginPath();
        g.arc(p.x, p.y - 14, 26, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2).strokePath();
        g.lineStyle(full ? 3 : 1, 0xa8c8ff, full ? 0.6 + Math.sin(time / 40) * 0.3 : 0.35).lineBetween(gx, gy, gx + Math.cos(p.aim) * 700, gy + Math.sin(p.aim) * 700);
      }
    });
  }

  private syncEnemies(time: number) {
    // (a party of the roads at peace is named once, over its first body: the names of a column's people would lie on each other)
    const heads = new Map<number, number>();
    for (const e of this.world.enemies) if (e.party !== undefined && e.peace && !e.cart && !e.dead && !heads.has(e.party)) heads.set(e.party, e.id);
    this.sync(this.enemyV, this.world.enemies, (e: Enemy) => ({
      shadow: this.add.image(0, 0, 'fx_shadow').setDepth(1).setScale(S * ENEMIES[e.type].scale),
      spr: this.add.image(0, 0, `char_${e.type}_0`).setOrigin(0.5, 1).setScale(S * ENEMIES[e.type].scale),
      glow: e.champion ? this.add.image(0, 0, 'fx_glow').setTint(0xffd23e).setBlendMode(Phaser.BlendModes.ADD).setDepth(1.5) : undefined,
    }), (e, v) => {
      const def = ENEMIES[e.type];
      const winding = e.stunT <= 0 && (e.state === 'windup' || e.state.endsWith('Wind'));
      const cantParry = e.state === 'chargeWind' || e.state === 'charge';
      const frame = e.moving && e.frozenT <= 0 ? 1 + (Math.floor(time / 140 + e.id) % 2) : 0;
      const shake = winding || e.state === 'morph' ? Math.sin(time / 18) * 2 : 0;
      const giant = def.behavior === 'sorcerer' ? (e.phase === 2 ? def.ai.giantScale : e.state === 'morph' ? 1 + (def.ai.giantScale - 1) * Math.min(1, e.stateT / def.ai.morphTime) : 1) : 1;
      const sc = S * def.scale * giant * (e.champion ? CHAMPION.scale : 1);
      const frozen = e.frozenT > 0;
      v.glow?.setPosition(e.x, e.y).setScale(2 + Math.sin(time / 200 + e.id) * 0.3).setAlpha(0.55);
      v.spr.setTexture(`char_${e.type}_${frame}`).setPosition(e.x + shake, e.y + 8).setDepth(e.y).setFlipX(e.facing < 0).setScale(sc);
      v.spr.setRotation(e.state === 'dazed' || e.stunT > 0 ? Math.sin(time / 120) * 0.25 : e.state === 'lunge' || e.state === 'charge' || e.state === 'slash' || e.state === 'dart' ? e.facing * 0.3 : e.state === 'spin' ? time / 60 : 0);
      const counter = e.state === 'counter';
      if (counter) v.spr.setTint(0xffe14a).setTintMode(Phaser.TintModes.FILL).setAlpha(0.75 + Math.sin(time / 40) * 0.25);
      else {
        v.spr.setAlpha(e.state === 'blink' ? 0.15 + Math.abs(Math.sin(time / 30)) * 0.3 : e.bossRoom && !this.world.floor.bossAwake ? 0.85 : 1);
        this.flash(v.spr, e.hurtT > 0 || (e.state === 'morph' && Math.floor(time / 60) % 2 === 0),
          frozen ? 0x6ac8ff : e.stunT > 0 ? 0x8ad8ff : cantParry ? 0xd08aff : winding ? 0xffb0b0 : (e.rootT ?? 0) > 0 ? 0x8ae86a : (e.chillT ?? 0) > 0 ? 0x8ac8ff : (e.dazeT ?? 0) > 0 ? 0xe0b870 : (e.sunderT ?? 0) > 0 ? 0xb8b8c8 : e.state === 'dazed' ? 0x9a9aff : e.buffT > 0 && def.behavior === 'swarmer' ? 0xffe0a0 : 0xffffff);
      }
      v.shadow!.setPosition(e.x, e.y + 7).setScale(sc);
      if ((e.state === 'dart' || e.state === 'slash') && Math.floor(time / 16) % 2 === 0) {
        const ghost = this.add.image(e.x, e.y + 8, `char_${e.type}_1`).setOrigin(0.5, 1).setScale(sc).setFlipX(e.facing < 0).setDepth(e.y - 1).setTint(def.color).setAlpha(0.45);
        this.tweens.add({ targets: ghost, alpha: 0, duration: 200, onComplete: () => ghost.destroy() });
      }
      // labels only for enemies on (or just off) the screen
      const cam = this.cameras.main, z = this.aware;
      if (e.x < cam.scrollX - 80 || e.x > cam.scrollX + W * z + 80 || e.y < cam.scrollY - 80 || e.y > cam.scrollY + H * z + 160) return;
      const top = e.y + 8 - v.spr.displayHeight;
      if (counter) {
        this.wui.g.lineStyle(5, 0xffd23e, 0.9).strokeCircle(e.x, e.y - 40, 62 + Math.sin(time / 50) * 5);
        this.wui.text(e.x, top - 8, 'COUNTER STANCE — DO NOT HIT', 16, '#ffd23e', 0.5, 1);
      } else if (frozen) this.wui.text(e.x, top + 2, `❄ FROZEN ${e.frozenT.toFixed(1)} ❄`, 14, '#8ad8ff', 0.5, 1);
      else if (e.stunT > 0) this.wui.text(e.x, top + 2, '★ STUNNED ★', 14, '#8ad8ff', 0.5, 1);
      else if (cantParry) this.wui.text(e.x, top + 4, "!! CAN'T PARRY — DASH !!", 16, '#d08aff', 0.5, 1);
      else if (winding) this.wui.text(e.x, top + 4, '!', 30, '#ff3b3b', 0.5, 1);
      else if (e.state === 'dazed') this.wui.text(e.x, top + 2, '@_@', 14, '#9a9aff', 0.5, 1);
      if (e.cart) {
        // a cart of the roads: its lock, or that it stands open (src/sim/carts.ts)
        const open = e.hp <= 0;
        if (open) v.spr.setTint(0xb0b0b8); else if (e.hurtT <= 0) v.spr.clearTint();
        this.wui.text(e.x, top - 2, open ? 'OPEN' : 'LOCKED', 11, open ? '#a8a0b8' : '#ffd23e', 0.5, 1);
        if (!open) this.wui.bar(e.x - 24, e.y + 14, 48, 5, e.hp / e.maxHp, 0xffd23e);
      } else if (e.who !== undefined) {
        // one of the place's own people: what he is seen to be (his name is his to give: E)
        const s = seenOf(this.world.overworld, e.who);
        // (at peace he is named as you come near: a street of labels would lie on each other)
        if (s && (!e.peace || Math.hypot(e.x - this.me.x, e.y - this.me.y) < 150)) this.wui.text(e.x, top - 2, e.peace ? s.what.replace(/^(a|the) /, '').toUpperCase() : `${s.what.replace(/^(a|the) /, '').toUpperCase()} Lv${e.level}`, 11, e.peace ? '#e8dcc0' : '#ff8a7a', 0.5, 1);
        if (e.id === this.speakId) this.wui.text(e.x, top - 18, '[L-ALT] SPEAK', 15, '#ffe890', 0.5, 1);
        if (!e.peace && e.hp < e.maxHp) this.wui.bar(e.x - 20, e.y + 8, 40, 4, e.hp / e.maxHp, 0xff5a5a);
      } else if (e.party !== undefined && e.peace) {
        const o = this.world.overworld, p = heads.get(e.party) === e.id ? partyOf(o, e.party) : undefined;
        // (PERCEPTION: what a party is, is read from so far off: src/sim/pillars.ts)
        if (p && Math.hypot(e.x - this.me.x, e.y - this.me.y) <= readsFrom(this.world)) { const words = partyWords(o, p); this.wui.text(e.x, top - 2, words[0].toUpperCase() + words.slice(1), 11, '#e8d09a', 0.5, 1); }
      } else if (!def.boss) {
        const label = e.champion ? `★ CHAMPION ${def.name} Lv${e.level} ★` : `${def.name} Lv${e.level}`, size = e.champion ? 13 : 11, ly = top - (winding || e.stunT > 0 || frozen ? 24 : 2);
        this.wui.text(e.x, ly, label, size, e.champion ? '#ffd23e' : '#d8c8f0', 0.5, 1);
        // (the one who can be spoken to in this fight: the mark sits on top of his own name, never under another's)
        if (e.id === this.speakId) this.wui.text(e.x, ly - size - 5, '[L-ALT] SPEAK', 15, '#ffe890', 0.5, 1);
        // what it is made of: a square for the element it leans to, and a smaller one for its other, just left of its name
        if (!this.wui.hidden(e.x, ly)) enemyElements(e.type).forEach((el, i) => {
          const sq = i ? 6 : 9, dx = e.x - label.length * size * 0.3 - 16 - i * 12, dy = ly - size - 1 + (9 - sq);
          this.wui.rect(dx - 2, dy - 2, sq + 4, sq + 4, 0x0b0710); this.wui.rect(dx, dy, sq, sq, ELEMENTS[el].color);
        });
        if (e.champion) this.wui.bar(e.x - 36, e.y + 14, 72, 6, e.hp / e.maxHp, 0xffd23e);
        else if (e.hp < e.maxHp) this.wui.bar(e.x - 20, e.y + 14, 40, 4, e.hp / e.maxHp, 0xff3b3b);
      }
    });
  }

  /** Friends called up by an art: pale blue, and they fade as their time runs out. */
  private syncAllies(time: number) {
    this.sync(this.allyV, this.world.allies, (a: Ally) => ({
      shadow: this.add.image(0, 0, 'fx_shadow').setDepth(1).setScale(S),
      spr: this.add.image(a.x, a.y, `char_ally_${a.kind}_0`).setOrigin(0.5, 1).setScale(S),
      glow: this.add.image(a.x, a.y, 'fx_glow').setTint(0x5ac8ff).setBlendMode(Phaser.BlendModes.ADD).setScale(1.4).setAlpha(a.post ? 0 : 0.5),
    }), (a, v) => {
      const frame = a.moving ? 1 + (Math.floor(time / 130 + a.id) % 2) : 0;
      const fade = a.life < 2 ? 0.35 + (Math.floor(time / 90) % 2) * 0.4 : 1;
      v.spr.setTexture(`char_ally_${a.kind}_${frame}`).setPosition(a.x, a.y + 8).setDepth(a.y).setFlipX(a.facing < 0).setAlpha(fade);
      v.spr.setRotation(a.cd > ARMOR_TUNING.allyHitEvery - 0.15 ? a.facing * 0.35 : 0);
      v.shadow!.setPosition(a.x, a.y + 7);
      v.glow!.setPosition(a.x, a.y - 20).setDepth(a.y - 1);
      // (a defender of the place, in a battle at its gate: his own name, and his health as it falls)
      if (a.post) this.wui.text(a.x, a.y - 84, a.range ? 'wall archer' : `${a.kind === 'outlaw' ? 'your band' : 'militia'}${a.maxHp && (a.hp ?? 0) < a.maxHp ? ` ${Math.max(1, Math.round(((a.hp ?? 0) / a.maxHp) * 100))}%` : ''}`, 10, '#c8f0a8', 0.5, 1);
      else if (a.name) this.wui.fit(a.x, a.y - 84, `${a.name}${a.maxHp && (a.hp ?? 0) < a.maxHp ? ` ${Math.max(1, Math.round(((a.hp ?? 0) / a.maxHp) * 100))}%` : ''}`, 10, '#8ad8ff', 150, 0.5, 1); // (a sword for hire who walks with you: his own name)
      else this.wui.text(a.x, a.y - 84, 'ally', 10, '#8ad8ff', 0.5, 1);
    });
  }

  /** Warning circles, pools, clouds, beams and the sealed chamber door. */
  private drawHazards(time: number) {
    const g = this.floorG, w = this.world, f = w.floor;
    g.clear();
    for (const z of w.zones) {
      if (z.delay > 0) {
        const k = Math.max(0, 1 - z.delay / 0.9);
        g.fillStyle(z.color, 0.12 + k * 0.2).fillCircle(z.x, z.y, z.r);
        g.fillStyle(z.color, 0.3).fillCircle(z.x, z.y, z.r * k);
        g.lineStyle(3, 0xffffff, 0.5 + Math.sin(time / 50) * 0.3).strokeCircle(z.x, z.y, z.r);
      } else {
        const a = Math.min(1, z.life) * (0.3 + Math.sin(time / 180 + z.id) * 0.06);
        g.fillStyle(z.color, a).fillCircle(z.x, z.y, z.r);
        g.fillStyle(z.color, a * 0.8).fillCircle(z.x + Math.sin(time / 300 + z.id) * 10, z.y + Math.cos(time / 260 + z.id) * 8, z.r * 0.7);
        g.lineStyle(2, z.color, a + 0.2).strokeCircle(z.x, z.y, z.r);
      }
    }
    // the polished floor a puzzle's stone slides over
    for (const a of f.areas) if (a.trial?.ice.length) for (const i of a.trial.ice) {
      const x = (i % f.w) * TILE, y = Math.floor(i / f.w) * TILE;
      g.fillStyle(0xbfe8ff, 0.16).fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
      g.fillStyle(0xffffff, 0.12).fillRect(x + 6, y + 8, 14, 3).fillRect(x + 24, y + 30, 16, 3);
    }
    // a vault's door, shut until its key comes
    for (const a of f.areas) if (a.door.length && !a.doorOpen) for (const i of a.door) {
      const x = (i % f.w) * TILE, y = Math.floor(i / f.w) * TILE;
      g.fillStyle(0x0c0810, 1).fillRect(x, y, TILE, TILE);
      for (let k = 0; k < 4; k++) g.fillStyle(0xffd23e, 0.6 + Math.sin(time / 160 + k) * 0.2).fillRect(x + 4 + k * 11, y, 7, TILE);
      g.fillStyle(0x3a3440, 1).fillRect(x, y + 8, TILE, 5).fillRect(x, y + TILE - 14, TILE, 5);
    }
    if (f.gateClosed) {
      const col = THEMES[f.def.theme].color;
      for (const i of f.gate) {
        const x = (i % f.w) * TILE, y = Math.floor(i / f.w) * TILE;
        g.fillStyle(0x0c0810, 1).fillRect(x, y, TILE, TILE);
        for (let k = 0; k < 4; k++) g.fillStyle(col, 0.55 + Math.sin(time / 120 + k) * 0.25).fillRect(x + 4 + k * 11, y, 7, TILE);
        g.fillStyle(0x3a3440, 1).fillRect(x, y + 8, TILE, 5).fillRect(x, y + TILE - 14, TILE, 5);
      }
    }
    const wg = this.wui.g;
    for (const b of w.beams) {
      const o = w.enemies.find((e) => e.id === b.ownerId);
      if (!o) continue;
      const ox = o.x, oy = o.y, ex = ox + Math.cos(b.angle) * b.reach, ey = oy + Math.sin(b.angle) * b.reach;
      if (b.delay > 0) wg.lineStyle(2, b.color, 0.35 + Math.abs(Math.sin(time / 60)) * 0.4).lineBetween(ox, oy, ex, ey);
      else {
        wg.lineStyle(b.width + 10, b.color, 0.35).lineBetween(ox, oy, ex, ey);
        wg.lineStyle(b.width, b.color, 0.85).lineBetween(ox, oy, ex, ey);
        wg.lineStyle(b.width * 0.35, 0xffffff, 0.95).lineBetween(ox, oy, ex, ey);
        wg.fillStyle(0xffffff, 0.9).fillCircle(ex, ey, b.width * 0.6 + Math.sin(time / 30) * 3);
      }
    }
  }

  private syncProjectiles(time: number) {
    const themeCol = THEMES[this.world.floor.def.theme].color;
    this.sync(this.projV, this.world.projectiles, (p) => {
      const key = this.textures.exists(`proj_${p.look}`) ? `proj_${p.look}` : 'proj_fireball';
      const v: View = { spr: this.add.image(p.x, p.y, key).setScale(p.charged ? S * 1.6 : S) };
      const glow = p.look === 'reflect' ? 0xffd23e : p.look === 'curse' ? 0xb04dff : p.look === 'intent' ? 0xa8c8ff : p.look === 'lotus' ? 0xff8ac8 : p.unblockable ? 0xd08aff : !p.fromPlayer ? themeCol : null;
      if (glow !== null) v.glow = this.add.image(p.x, p.y, 'fx_glow').setTint(glow).setBlendMode(Phaser.BlendModes.ADD).setScale(p.fromPlayer ? 0.9 : 0.6).setAlpha(p.fromPlayer ? 1 : 0.7);
      return v;
    }, (p, v) => {
      v.spr.setPosition(p.x, p.y - 18).setDepth(p.y + 2);
      v.spr.setRotation(p.spin ? time / 60 : Math.atan2(p.vy, p.vx));
      if (p.parried) {
        // a shot the player sent back
        v.spr.setTint(0x5af0ff);
        if (!v.glow) v.glow = this.add.image(p.x, p.y, 'fx_glow').setBlendMode(Phaser.BlendModes.ADD).setScale(1);
        v.glow.setTint(0x5af0ff).setAlpha(1);
      }
      v.glow?.setPosition(p.x, p.y - 18).setDepth(p.y + 1);
    });
  }

  private syncPickups(time: number) {
    const me = this.me;
    this.sync(this.pickV, this.world.pickups, (k) => {
      if (k.kind === 'armor') {
        const col = rarCol(k.armor!.rarity), rr = RARITIES[k.armor!.rarity];
        return {
          glow: this.add.image(k.x, k.y, 'fx_glow').setTint(rr.glow ? (rr.color2 ?? col) : col).setBlendMode(Phaser.BlendModes.ADD).setScale(rr.glow ? 1.6 : 1).setAlpha(rr.glow ? 0.9 : 0.5),
          spr: this.add.image(k.x, k.y, `arm_${k.armor!.baseId}`).setTint(col).setScale(S),
        };
      }
      if (k.kind === 'gear') {
        const look = this.gearLook(k.gear!);
        return {
          glow: this.add.image(k.x, k.y, 'fx_glow').setTint(look.glow ?? look.tint).setBlendMode(Phaser.BlendModes.ADD).setScale(look.glow ? 1.6 : 1).setAlpha(look.glow ? 0.9 * look.soft : 0.5),
          spr: this.add.image(k.x, k.y, look.key).setTint(look.tint).setScale(S),
        };
      }
      // (a piece of a cart's load, fallen on the road: a sack, a crate, a bundle or a casket; a strongbox's gems as gems. src/sim/carts.ts)
      const key = k.kind === 'gems' || (k.kind === 'load' && k.good === 4) ? `gem_${gemIdxForValue(k.value)}` : k.kind === 'load' ? `load_${k.good ?? 0}` : k.kind === 'res' ? `res_${k.res}` : `pick_${k.kind}`;
      return { shadow: this.add.image(k.x, k.y, 'fx_shadow').setDepth(1).setScale(1.5), spr: this.add.image(k.x, k.y, key).setScale(k.kind === 'gems' ? 2 : S) };
    }, (k, v) => {
      const bob = Math.abs(Math.sin(time / 260 + k.id)) * 6;
      // (a piece of a load that lies behind a cart is drawn just in front of it: what you won is never hidden. Rule D: a payoff you see)
      let depth = k.y;
      if (k.kind === 'load') for (const e of this.world.enemies) if (e.cart && !e.dead && Math.abs(e.x - k.x) < CART_HIDES.w && k.y < e.y && k.y > e.y - CART_HIDES.h) depth = Math.max(depth, e.y + 1);
      v.spr.setPosition(k.x, k.y - 6 - bob).setDepth(depth);
      v.shadow?.setPosition(k.x, k.y + 4);
      const it = k.armor ?? k.gear;
      if (!it && k.kind !== 'load' && k.age > 34) v.spr.setAlpha(Math.floor(time / 100) % 2 ? 1 : 0.3);
      if (it) {
        v.glow!.setPosition(k.x, k.y - 6 - bob).setDepth(k.y - 1).setScale((RARITIES[it.rarity].glow ? 1.6 : 1) * (1 + Math.sin(time / 180) * 0.12));
        if (k.keep || Math.hypot(me.x - k.x, me.y - k.y) < 160) this.wui.text(k.x, k.y - 34 - bob, (k.keep ? 'YOURS: ' : '') + itemName(it), 14, css(rarCol(it.rarity)), 0.5, 1);
      }
    });
  }

  private syncProps(time: number) {
    const w = this.world, f = w.floor, theme = f.def.theme;
    const pulse = 0.7 + Math.sin(time / 150) * 0.3;
    // (the one who can be spoken to in this fight carries a speech mark: src/sim/parley.ts)
    { const sp = !this.me.menu && !this.paused ? voiceTo(w, this.me) : null; this.speakId = sp ? sp.id : -1; }
    for (const p of f.props) {
      const v = this.propV.get(p.id);
      if (!v) continue;
      switch (p.kind) {
        case 'portal':
          v.spr.setTexture(`prop_portal_${theme}_${p.open ? 'open' : 'closed'}`);
          v.glow?.setVisible(!!p.open).setAlpha(0.5 + Math.sin(time / 200) * 0.2);
          this.wui.text(p.x, p.y + 30, !p.open ? 'SEALED' : !f.def.final ? '▲ THE WAY UP ▲' : allSegmentsCleared(w) && !w.run.ascended ? '✦ ASCEND ✦' : '▼ THE WAY HOME ▼', 14, p.open ? '#35d455' : '#ff5a5a', 0.5, 0, p.open ? pulse : 0.8);
          break;
        case 'furnace': {
          const busy = machineState().busy && this.me.menu?.propId === p.id; // its reels are turning
          v.glow!.setAlpha(busy ? 0.95 : 0.35 + Math.sin(time / 300 + p.id) * 0.15).setTint(busy ? [0xff7a2e, 0xffd23e, 0x2ee6d6][Math.floor(time / 90) % 3] : 0xff7a2e);
          this.wui.text(p.x, p.y - 84, 'REFINING FURNACE', 12, '#ffb42e', 0.5, 1);
          break;
        }
        case 'towerGate': {
          const asc = allSegmentsCleared(w) && !w.run.ascended;
          v.glow!.setAlpha(0.45 + Math.sin(time / 260) * 0.2);
          this.wui.text(p.x, p.y + 30, asc ? '✦ ASCEND ✦' : '▲ THE TOWER ▲', 15, asc ? '#ffe89a' : '#c0b4ff', 0.5, 0, pulse);
          break;
        }
        case 'chest':
          v.spr.setTexture(p.open ? 'prop_chest_open' : p.locked ? 'prop_chest_sealed' : 'prop_chest_closed');
          v.glow!.setVisible(!p.open).setTint(p.locked ? 0xff5a5a : p.rich ? 0xffffff : 0xffd23e).setAlpha((p.locked ? 0.18 : 0.35) + Math.sin(time / 220 + p.id) * 0.2);
          break;
        case 'shrine':
          v.spr.setTexture(p.open ? 'prop_shrine_free' : 'prop_shrine_sealed');
          v.glow!.setTint(p.open ? 0x7affc8 : 0xff3b3b).setAlpha(0.4 + Math.sin(time / 260 + p.id) * 0.2);
          this.wui.text(p.x, p.y - 108, p.open ? 'SEAL BROKEN' : 'SEALED SHRINE', 12, p.open ? '#7affc8' : '#ff8a8a', 0.5, 1);
          break;
        case 'home': this.wui.text(p.x, p.y - 172, 'YOUR HOUSE', 14, '#7fe0a0', 0.5, 1); break;
        case 'waystone': v.glow!.setAlpha(0.45 + Math.sin(time / 240 + p.id) * 0.2); this.wui.text(p.x, p.y - 104, 'WAYSTONE', 12, '#7ad8ff', 0.5, 1); break;
        case 'folk': {
          // somebody in the street: there and back along their stroll, with a rest at each end (a picture only: the rules know where they started)
          if (!p.walk) break;
          const len = Math.hypot(p.walk.x - p.x, p.walk.y - p.y), go = len / FOLK_SPEED, rest = 1600 + (p.id % 5) * 500, lap = 2 * (go + rest);
          const at = (time + p.id * 977) % lap, back = at >= go + rest, u = Math.min(1, (back ? at - go - rest : at) / go), k = back ? 1 - u : u;
          const x = p.x + (p.walk.x - p.x) * k, y = p.y + (p.walk.y - p.y) * k, by = y + TILE / 2;
          v.spr.setPosition(x, by).setDepth(by).setTexture(`char_${p.look ?? 'villager'}_${u < 1 ? 1 + (Math.floor(time / 180) % 2) : 0}`);
          if (p.walk.x !== p.x) v.spr.setFlipX((p.walk.x < p.x) !== back);
          v.shadow?.setPosition(x, by - 1);
          break;
        }
        // (not while the big words of an arrival stand: at a north gate they are just where these would be)
        case 'roadGate': {
          if (p.to === undefined || this.banner.t > 0) break;
          // (a gate in the west or east edge of its place has its words beside it, not across it)
          const pf = p.node !== undefined ? placeFloor(w, p.node) ?? f : f, X = pf.ox * TILE;
          this.wui.text(p.x, p.y - GATE_LABEL[Math.min(2, this.wallsAt(p))], `TO ${placeTitle(w.overworld, p.to).toUpperCase()}`, 11, '#e8d09a', p.x < X + TILE ? 0 : p.x > X + (pf.w - 1) * TILE ? 1 : 0.5, 1);
          break;
        }
        case 'building':
          if (v.spr.texture.key !== `prop_building_${p.look}`) v.spr.setTexture(`prop_building_${p.look}`); // (a camp broken while you stand there lies in ruins)
          this.wui.text(p.x, p.y - 172, (p.name ?? buildingName(p.look)).toUpperCase(), 12, p.look === 'hallRuin' || p.look === 'ruin' ? '#c89a8a' : p.look === 'camp' ? '#ff8a7a' : p.look?.startsWith('mark_') ? '#c0a0ff' : '#e8dcc0', 0.5, 1); break;
        case 'inn': this.wui.text(p.x, p.y - 172, 'INN', 14, '#e0b0ff', 0.5, 1); break;
        case 'plot': if (v.spr.texture.key !== `prop_plot_${p.look ?? 'empty'}`) v.spr.setTexture(`prop_plot_${p.look ?? 'empty'}`); break; // (a crop comes up, ripens, is cut)
        case 'carriage': this.wui.text(p.x, p.y - 118, 'CARRIAGES', 14, '#e8d09a', 0.5, 1); break;
        case 'board': this.wui.text(p.x, p.y - 96, hasMarket(counterAt(this.world)) ? 'MARKET' : 'TRADE BOARD', 14, '#ffd27a', 0.5, 1); break;
        case 'stake': this.wui.text(p.x, p.y - 88, 'OPEN GROUND', 12, '#7fe0a0', 0.5, 1); break;
        case 'door': this.wui.text(p.x, p.y - 62, '▼ OUTSIDE ▼', 12, '#ffd23e', 0.5, 1, pulse); break;
        case 'mirror': this.wui.text(p.x, p.y - 80, 'MIRROR', 12, '#a8d8f0', 0.5, 1); break;
        case 'altar':
          v.glow!.setAlpha(0.5 + Math.sin(time / 240) * 0.25);
          this.wui.text(p.x, p.y - 96, 'ALTAR OF THE TRUE FORM', 12, '#8a6a1c', 0.5, 1);
          break;
        case 'worldGate':
          v.glow!.setAlpha(0.5 + Math.sin(time / 260) * 0.2);
          this.wui.text(p.x, p.y + 30, '◆ THE WORLD GATE ◆', 15, '#3a5a9a', 0.5, 0, pulse);
          break;
        case 'healer': this.wui.text(p.x, p.y - 118, 'HEALER', 14, '#7fe0a0', 0.5, 1); break;
        case 'shop': this.wui.text(p.x, p.y - 118, 'SHOP', 14, '#ffb48a', 0.5, 1); break;
        case 'smith': this.wui.text(p.x, p.y - 118, 'BLACKSMITH', 14, '#c8c8d8', 0.5, 1); break;
        case 'storage': this.wui.text(p.x, p.y - 118, 'STORAGE', 14, '#e8c890', 0.5, 1); break;
        case 'node': v.spr.setAlpha(p.open ? 0.25 : 1); break;
        case 'decor': v.extra?.setVisible(!!p.fruit); break;
        case 'brazier':
          v.spr.setTexture(p.open ? 'prop_brazier_on' : 'prop_brazier_off');
          v.glow!.setVisible(!!p.open).setAlpha(0.55 + Math.sin(time / 110 + p.id) * 0.2);
          if (!p.open) this.wui.text(p.x, p.y - 84, 'UNLIT BRAZIER', 12, '#ffb42e', 0.5, 1);
          break;
        case 'chime': v.glow!.setAlpha((this.chimeLit.get(Number(p.look)) ?? 0) > this.time.now ? 1 : 0.15); v.spr.setTint((this.chimeLit.get(Number(p.look)) ?? 0) > this.time.now ? 0xffffff : 0xb8b8c8); break;
        case 'rune': v.spr.setTexture(p.open ? 'prop_rune_on' : 'prop_rune_off'); break;
        case 'plate': v.spr.setAlpha(0.75 + Math.sin(time / 200) * 0.25); break;
        case 'stone': v.spr.setPosition(p.x, p.y + TILE / 2).setDepth(p.y + TILE / 2 - 2); break;
        case 'arrival': if (w.loc.kind === 'tower' && p.open) this.wui.text(p.x, p.y + 26, '▼ THE WAY BACK ▼', 12, '#c8b8e0', 0.5, 0, pulse); break;
        case 'workbench': this.wui.text(p.x, p.y - 70, 'WORKBENCH', 14, '#e8c890', 0.5, 1); break;
        case 'towerSmith': this.wui.text(p.x, p.y - 100, keeperName(w, 'smith').toUpperCase(), 12, '#c8c8d8', 0.5, 1); break;
        case 'towerShop': this.wui.text(p.x, p.y - 100, keeperName(w, 'merchant').toUpperCase(), 12, '#ffd23e', 0.5, 1); break;
        case 'stele': this.wui.text(p.x, p.y - 86, 'STELE OF INCARNATIONS', 12, '#8a6a1c', 0.5, 1); break;
        case 'npc': v.spr.setFlipX(this.me.x < p.x); break;
      }
    }
  }
}
