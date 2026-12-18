// Shows the simulation on screen and feeds it the local player's input.
// All game RULES live in src/sim — this file only draws and listens.

import Phaser from 'phaser';
import { heroLook, HERO_SCALE } from '../assets/hero';
import { assetImage, createAssets, heroTextures, playSound, toggleMute } from '../assets/loader';
import { ARMOR_BASES, ARMOR_TUNING, ARTS, ROBE_STATS } from '../data/armor';
import { CULTIVATION, DASH, DIFFICULTIES, KILL_REWARD, PARRY, TILE, TOWN, UNARMED, type DifficultyId } from '../data/balance';
import { CHAMPION, ENEMIES } from '../data/enemies';
import { THEMES, TILESETS } from '../data/floors';
import { FURNITURE, FURNITURE_IDS, HOUSE } from '../data/house';
import { BAND_COLORS, HAIR_COLORS, HAIR_STYLES, LOOK_SIZES, OUTFIT_COLORS, SKIN_TONES } from '../data/looks';
import { TRUE_FORM } from '../data/trueform';
import { RARITIES } from '../data/rarities';
import { GEAR_TUNING, STAT_LINES, TRAITS, WEAPON_BASES } from '../data/weapons';
import { damagePlayer, gemIdxForValue, killEnemy, realmName, unarmedMult, xpToNext } from '../sim/core';
import { armorName, armorStats, breakthroughChance, echoOf, effectiveStats, gearName, isArmor, itemName, makeArmor, refineCost, sealCount, traitPool, wornStats } from '../sim/gear';
import { T_PATH } from '../sim/map';
import { fromSave } from '../sim/save';
import { allSegmentsCleared, createWorld, deathRule, enterTower, floorLevel, healCost, interactTarget, repairCost, segmentAt, setCheat, step, STEP, toHeaven, totalFloors } from '../sim/sim';
import { TEST_HOOKS } from './env';
import { trueForm } from '../sim/trueform';
import { T_BOSS, T_LOW, T_POOL, T_SOLID, T_WALL, type Action, type Ally, type Armor, type Enemy, type Gear, type InputCmd, type Item, type Player, type PlayerLook, type Prop, type SimEvent, type World } from '../sim/types';
import type { EndData } from './EndScene';
import { feedbackOpen, feedbackReady, openFeedback, setFeedbackInfo } from './feedback';
import { RES } from './main';
import { loadLook, loadSave, saveLook, writeSave } from './storage';
import { CONTROLS } from './TitleScene';
import { css, fitCamera, FONT, Ui } from './ui';

const S = 3; // every art pixel is drawn 3x3 on screen
const W = 1280, H = 720;
type Img = Phaser.GameObjects.Image;
interface View { spr: Img; shadow?: Img; glow?: Img; gun?: Img }
type Edges = { dash: boolean; parry: boolean; switchWeapon: boolean; reload: boolean; interact: boolean; art: boolean };
const noEdges = (): Edges => ({ dash: false, parry: false, switchWeapon: false, reload: false, interact: false, art: false });
const rarCol = (rarity: number) => { const r = RARITIES[rarity]; return r.color === 0x1a1022 ? 0x8a4dff : r.color; };

export interface StartData { mode?: 'new' | 'continue'; difficulty?: DifficultyId; look?: PlayerLook }

export class GameScene extends Phaser.Scene {
  world!: World;
  private localId = 0;
  private acc = 0;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private edges = noEdges();
  private paused = false;
  private hitstop = 0;
  private floorG!: Phaser.GameObjects.Graphics;
  private actions: Action[] = [];
  private wasDown = false;
  private enemyV = new Map<number, View>();
  private playerV = new Map<number, View>();
  private projV = new Map<number, View>();
  private pickV = new Map<number, View>();
  private propV = new Map<number, View>();
  private allyV = new Map<number, View>();
  private pauseTab: 'gear' | 'controls' = 'gear';
  private echoPick = -1; // which of the true form's things to bring into a new life
  private floorImg?: Img;
  private hud!: Ui;
  private wui!: Ui;
  private banner = { text: '', sub: '', t: 0, color: '#ffffff' };
  private snapCamera = true;
  private tickT = 0;
  private ended = false;
  private savedT = 0; // shows "saved" for a moment
  private saveFailed = false;
  // minimap: fills in as the local player explores
  private miniTex?: Phaser.Textures.CanvasTexture;
  private miniImg?: Img;
  private miniK = 2; // screen pixels per tile on the minimap
  private miniG!: Phaser.GameObjects.Graphics;
  private explored = new Uint8Array(0);
  private bossFound = false;
  private exploreT = 0;
  private startData: StartData = {};

  constructor() { super('Game'); }

  init(data: StartData) { this.startData = data ?? {}; }

  create() {
    createAssets(this);
    this.enemyV = new Map(); this.playerV = new Map(); this.projV = new Map(); this.pickV = new Map(); this.propV = new Map(); this.allyV = new Map();
    this.pauseTab = 'gear'; this.echoPick = -1;
    this.floorImg = undefined; this.acc = 0; this.ended = false; this.actions = []; this.snapCamera = true; this.paused = false; this.hitstop = 0;
    this.edges = noEdges(); this.savedT = 0; this.saveFailed = false; this.banner.t = 0;
    this.floorG = this.add.graphics().setDepth(0.8);
    fitCamera(this, RES);
    // D5: carry on from the save, or start a new journey (which keeps the record of finished lives)
    const save = loadSave();
    const fightSeed = (Math.random() * 2 ** 31) | 0;
    const loaded = this.startData.mode === 'continue' ? fromSave(save, fightSeed) : null;
    this.world = loaded ?? createWorld(fightSeed, this.startData.difficulty ?? 'normal', { records: save.records, vault: save.vault, look: this.startData.look ?? loadLook() });
    this.hud = new Ui(this, 100000, 0);
    this.wui = new Ui(this, 90000, 1);
    this.miniImg = undefined; this.miniTex = undefined;
    this.miniG = this.add.graphics().setDepth(100000.7).setScrollFactor(0);
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,F') as Record<string, Phaser.Input.Keyboard.Key>;
    this.input.keyboard!.addCapture('TAB,SPACE');
    this.input.mouse?.disableContextMenu();
    // one-shot key presses (listening to the key event itself means even a very quick tap is never missed)
    const press = (key: string, fn: () => void) => this.input.keyboard!.on(`keydown-${key}`, (ev: KeyboardEvent) => { if (!ev.repeat) fn(); });
    press('SPACE', () => { this.edges.parry = true; });
    press('SHIFT', () => { this.edges.dash = true; });
    press('R', () => { this.edges.reload = true; });
    press('E', () => { this.edges.interact = true; });
    press('Q', () => { this.edges.switchWeapon = true; });
    press('G', () => { if (this.paused) setCheat(this.world, 'god', !this.world.cheats.god); else this.edges.art = true; });
    press('K', () => { if (this.paused) setCheat(this.world, 'kill', !this.world.cheats.kill); });
    press('C', () => { if (this.paused) this.pauseTab = this.pauseTab === 'gear' ? 'controls' : 'gear'; });
    // number keys and F do different things depending on which menu is open
    const num = (n: number) => () => { const a = this.menuKey(n); if (a) this.actions.push(a); };
    ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'ZERO'].forEach((k, i) => press(k, num(i + 1)));
    press('F', num(0));
    const togglePause = () => { if (this.world.status !== 'playing') return; this.paused = !this.paused; this.pauseTab = 'gear'; playSound(this, 'pause'); };
    // Esc closes a menu if one is open, otherwise pauses
    press('ESC', () => { if (this.me.menu && !this.paused) this.actions.push({ type: 'closeMenu' }); else togglePause(); });
    press('P', togglePause);
    press('TAB', togglePause);
    // pause when the window loses focus. The listener belongs to the whole game, so it is taken off again when this scene stops.
    const onBlur = () => { if (this.world?.status === 'playing' && !this.ended) this.paused = true; };
    this.game.events.on(Phaser.Core.Events.BLUR, onBlur);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(Phaser.Core.Events.BLUR, onBlur));
    press('M', () => this.say(toggleMute() ? 'SOUND OFF' : 'SOUND ON', '', '#ffffff', 1));
    setFeedbackInfo(() => `${DIFFICULTIES[this.world.run.difficulty].name}, ${this.world.floor.def.title}, level ${this.me.level}, year ${this.world.run.year}, ${Math.floor(this.world.run.seconds)}s in`);
    // for the automated browser check
    const hook = (window as unknown as { __dst: Record<string, unknown> }).__dst;
    hook.scene = () => 'game';
    hook.world = () => this.world;
    hook.paused = () => this.paused;
    // these change the game, so only a development or check build has them
    if (TEST_HOOKS) {
      hook.act = (a: Action) => { this.actions.push(a); };
      hook.enterTower = (segment: number, floor: number) => enterTower(this.world, segment, floor);
      hook.clearRoom = () => { for (const e of this.world.enemies.filter((q) => q.bossRoom)) killEnemy(this.world, e, this.me); };
      hook.giveArmor = (baseId: string, rarity: number, art: string | null) => {
        const a = makeArmor(this.world.nextId++, baseId, rarity); a.art = art;
        this.me[a.slot] = a;
      };
      hook.goHeaven = () => toHeaven(this.world);
      hook.killMe = () => { const p = this.me; p.invuln = 0; p.dashT = 0; p.hp = 1; damagePlayer(this.world, p, 999); };
    }
    // the world already has things to say (the first floor, the first save)
    for (const ev of this.world.events) this.onEvent(ev);
    this.world.events.length = 0;
  }

  private get me(): Player { return this.world.players[this.localId]; }

  /** What a number key (1-9, 10 = the 0 key) or F (0) means in the menu that is open. */
  private menuKey(n: number): Action | null {
    const p = this.me, kind = p.menu?.kind;
    if (!kind || this.paused) return null;
    switch (kind) {
      case 'furnace': return n === 0 ? { type: 'refine' } : n <= 6 ? { type: 'seal', what: 'slot', index: n - 1 } : { type: 'seal', what: 'line', index: n - 7 };
      case 'healer': return n <= 1 ? { type: 'heal' } : null;
      case 'smith': return n <= 1 ? { type: 'repair' } : null;
      case 'shop': return n === 0 ? { type: 'buyQi' } : n <= this.world.run.shop.length ? { type: 'buy', index: n - 1 } : null;
      case 'storage': return n >= 1 && n <= 4 ? { type: 'store', slot: (['weapon', 'offhand', 'robe', 'boots'] as const)[n - 1] } : null;
      case 'tower':
        if (!this.world.run.ascended) return n <= 1 ? { type: 'enterTower' } : null;
        return n === 0 ? { type: 'toHeaven' } : n <= this.world.run.order.length ? { type: 'enterTower', segment: n - 1 } : null;
      case 'ascend': return n === 1 ? { type: 'ascend' } : n === 2 ? { type: 'returnTown' } : null;
      case 'rebirth':
        if (n >= 1 && n <= 3) return { type: 'rebirth', difficulty: (['normal', 'hard', 'hardcore'] as const)[n - 1], echo: this.echoPick };
        if (n === 4) return { type: 'revisit' };
        if (n === 5) { this.echoPick = this.echoPick + 1 >= this.world.vault.length ? -1 : this.echoPick + 1; playSound(this, 'switch'); }
        return null;
      case 'decorate': return n >= 1 && n <= FURNITURE_IDS.length ? { type: 'place', id: FURNITURE_IDS[n - 1] } : null;
      case 'furniture': return n === 1 ? { type: 'removeFurniture' } : n === 2 ? { type: 'rest' } : null;
      case 'mirror': return n >= 1 && n <= 5 ? this.lookStep((['hair', 'hairColor', 'band', 'skin', 'robe'] as const)[n - 1], 1) : null;
      case 'altar': return n >= 1 && n <= 4 ? { type: 'imprint', from: (['weapon', 'offhand', 'robe', 'boots'] as const)[n - 1], index: 0 } : null;
      default: return null;
    }
  }

  /** The action that moves one part of your look on by one (the mirror). */
  private lookStep(part: keyof PlayerLook, by: number): Action {
    const look = { ...this.me.look }, n = LOOK_SIZES[part];
    look[part] = (look[part] + by + n) % n;
    saveLook(look);
    return { type: 'setLook', look };
  }

  // ------------------------------------------------------------------ frame

  update(time: number, deltaMs: number) {
    if (this.ended) return;
    const w = this.world;
    const dt = Math.min(0.1, deltaMs / 1000);
    const cmd = this.readInput();
    if (this.hitstop > 0) this.hitstop -= dt;
    else if (!this.paused) this.acc += dt;
    let stepped = false;
    while (this.acc >= STEP) {
      stepped = true;
      step(w, { [this.localId]: cmd });
      // one-shot presses are used up by the first step that sees them
      cmd.dash = cmd.parry = cmd.switchWeapon = cmd.reload = cmd.interact = cmd.art = false;
      cmd.actions = [];
      this.acc -= STEP;
      for (const ev of w.events) this.onEvent(ev);
      w.events.length = 0;
    }
    // a key press waits for the next step that can use it (but is dropped while paused)
    if (stepped || this.paused) { this.edges = noEdges(); this.actions = []; }

    this.wui.begin();
    this.syncPlayers(time);
    this.syncEnemies(time);
    this.syncAllies(time);
    this.syncProjectiles(time);
    this.syncPickups(time);
    this.syncProps(time);
    this.drawHazards(time);
    for (const s of w.shockwaves) {
      const a = 1 - s.r / s.maxR;
      this.wui.g.lineStyle(10, s.color, 0.35 * a + 0.2).strokeCircle(s.x, s.y, s.r);
      this.wui.g.lineStyle(4, 0xffffff, 0.6 * a + 0.4).strokeCircle(s.x, s.y, s.r);
    }
    this.wui.end();
    this.updateCamera(dt);
    this.drawHud(time, dt);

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
    const wp = cam.getWorldPoint(ptr.x, ptr.y);
    const menu = !!this.me.menu;
    return {
      moveX: (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0),
      moveY: (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0),
      aimX: wp.x, aimY: wp.y + 16,
      fire: down && !menu,
      kick: !menu && (ptr.rightButtonDown() || k.F.isDown),
      ...this.edges, actions: this.actions,
    };
  }

  private updateCamera(dt: number) {
    const cam = this.cameras.main, p = this.me, ptr = this.input.activePointer;
    const tx = p.x + (ptr.x / RES - W / 2) * 0.18 - W / 2, ty = p.y - 20 + (ptr.y / RES - H / 2) * 0.18 - H / 2;
    const k = this.snapCamera ? 1 : 1 - Math.pow(0.0005, dt);
    this.snapCamera = false;
    cam.scrollX += (tx - cam.scrollX) * k;
    cam.scrollY += (ty - cam.scrollY) * k;
  }

  // ------------------------------------------------------------------ events from the simulation

  private onEvent(ev: SimEvent) {
    const cam = this.cameras.main, w = this.world;
    switch (ev.type) {
      case 'floor': {
        this.buildFloor();
        const theme = THEMES[w.floor.def.theme];
        const seg = w.loc.kind === 'tower' ? segmentAt(w.run, w.loc.segment) : null;
        const sub = w.loc.kind === 'tower' ? `${seg!.name}  ·  floor ${w.loc.floor + 1} of ${seg!.floors.length}  ·  ${floorLevel(w.run, w.loc.segment, w.loc.floor)} of ${totalFloors(w.run)} in all` : w.loc.kind === 'town' ? `Year ${w.run.year}` : w.loc.kind === 'house' ? 'Press E on an empty spot to put furniture there' : 'You have ascended';
        this.say(w.floor.def.title, sub, css(theme.color), 4);
        cam.fadeIn(400, 11, 7, 16);
        playSound(this, 'portal');
        break;
      }
      case 'save':
        if (writeSave(w)) this.savedT = 2;
        else if (!this.saveFailed) { this.saveFailed = true; }
        break;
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
          this.float(ev.x, ev.y - 40, `-${ev.amount}`, '#ff5a5a', 22);
          playSound(this, 'hurt'); cam.shake(160, 0.008); cam.flash(120, 255, 40, 40);
        } else {
          this.float(ev.x, ev.y, ev.crit ? `${ev.amount}!` : `${ev.amount}`, ev.crit ? '#ffe14a' : '#ffffff', ev.crit ? 22 : 16);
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
        if (ev.kind === 'robe' || ev.kind === 'boots') { const a = this.me[ev.kind]; if (a) this.say(armorName(a), a.art ? `you put it on  ·  it carries ${ARTS[a.art].name}${a.slot === 'robe' ? ': press G' : ''}` : 'you put it on', css(rarCol(ev.value)), 2.5); }
        break;
      case 'refineStart': playSound(this, 'menu'); break;
      case 'refineEnd':
        playSound(this, ev.breakthrough ? 'breakthrough' : 'refineEnd');
        if (ev.breakthrough) { this.say('BREAKTHROUGH!', '+1 inscription slot, better lines, higher rarity, fully restored', '#2ee6d6', 3.5); cam.flash(400, 46, 230, 214); }
        break;
      case 'counterStance': playSound(this, 'counterStance'); break;
      case 'counter':
        playSound(this, 'counter'); this.float(ev.x, ev.y - 120, 'COUNTER!', '#ffd23e', 30); cam.shake(120, 0.006);
        this.burst(ev.x, ev.y - 40, 0xffd23e, 12, 260);
        break;
      case 'text': this.float(ev.x, ev.y, ev.text, css(ev.color), 20, 1400); break;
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
      case 'respawn':
        playSound(this, 'respawn'); this.snapCamera = true; cam.fadeIn(500, 11, 7, 16);
        if (ev.mode === 'drop') this.say('YOU WAKE WITH EMPTY HANDS', 'Your gear lies where you fell, damaged. Go and get it.', '#ffa23e', 5);
        else this.say('YOU WAKE AT THE START OF THE FLOOR', `Everything you carry lost ${deathRule(w).durabilityLoss} durability.`, '#35d455', 5);
        break;
      case 'bossRoomEntered': {
        playSound(this, 'bossRoom'); cam.shake(300, 0.008);
        const def = ENEMIES[ev.boss];
        if (def) this.say(def.name.toUpperCase(), def.hint ?? 'The chamber is sealed. Clear it!', css(def.color), 4);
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

  private say(text: string, sub: string, color: string, seconds: number) { this.banner = { text, sub, t: seconds, color }; }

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
    const f = this.world.floor, ts = TILESETS[f.def.tileset];
    for (const m of [this.enemyV, this.projV, this.pickV, this.propV, this.allyV]) { for (const v of m.values()) this.kill(v); m.clear(); }
    this.floorImg?.destroy();
    if (this.textures.exists('floor_bg')) this.textures.remove('floor_bg');
    this.cameras.main.setBackgroundColor(css(ts.wall.dark));
    const canvas = document.createElement('canvas');
    // painted at art size (16 pixels a tile) and shown at 3x, so even huge floors are one small picture
    const A = TILE / S;
    canvas.width = f.w * A; canvas.height = f.h * A;
    const c = canvas.getContext('2d')!;
    c.imageSmoothingEnabled = false;
    const put = (key: string, tx: number, ty: number) => c.drawImage(assetImage(this, key), tx * A, ty * A, A, A);
    const br = f.bossRoom;
    const inRoom = (tx: number, ty: number) => !!br && tx >= br.tx && tx < br.tx + br.tw && ty >= br.ty && ty < br.ty + br.th;
    for (let ty = 0; ty < f.h; ty++) for (let tx = 0; tx < f.w; tx++) {
      const t = f.tiles[ty * f.w + tx];
      if (t === T_WALL) {
        const below = ty + 1 < f.h ? f.tiles[(ty + 1) * f.w + tx] : T_WALL;
        put(`tile_${ts.id}_${below === T_WALL ? 'wall' : 'face'}`, tx, ty);
      } else if (t === T_PATH) put('tile_path', tx, ty);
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
    this.bossFound = false; this.exploreT = 0;
    if (f.def.kind === 'fight') {
      const mc = document.createElement('canvas');
      mc.width = f.w; mc.height = f.h;
      this.miniTex = this.textures.addCanvas('minimap', mc)!;
      this.miniK = Math.min(2, 250 / f.w);
      this.miniImg = this.add.image(W - 24 - f.w * this.miniK, 92, 'minimap').setOrigin(0).setScale(this.miniK).setScrollFactor(0).setDepth(100000.5).setAlpha(0.92);
    }
  }

  /** Mark the tiles around the local player as seen and paint them onto the minimap. */
  private explore() {
    const f = this.world.floor, p = this.me, tex = this.miniTex;
    if (!tex) return;
    const ts = TILESETS[f.def.tileset], mm = ts.minimap;
    const poolCol = ts.pool ? css(ts.pool.a) : mm.low;
    const c = tex.getContext();
    const px = Math.floor(p.x / TILE), py = Math.floor(p.y / TILE), R = 15;
    let changed = false;
    for (let ty = Math.max(0, py - R); ty <= Math.min(f.h - 1, py + R); ty++) for (let tx = Math.max(0, px - R); tx <= Math.min(f.w - 1, px + R); tx++) {
      const i = ty * f.w + tx;
      if (this.explored[i] || (tx - px) * (tx - px) + (ty - py) * (ty - py) > R * R) continue;
      this.explored[i] = 1; changed = true;
      const t = f.tiles[i];
      if (t === T_BOSS && !this.bossFound && !f.def.final) { this.bossFound = true; this.say('SEALED CHAMBER FOUND', 'It is marked on your map', css(THEMES[f.def.theme].color), 3); playSound(this, 'menu'); }
      c.fillStyle = t === T_WALL ? mm.wall : t === T_BOSS ? mm.boss : t === T_POOL ? poolCol : t === T_LOW || t === T_SOLID ? mm.low : mm.floor;
      c.globalAlpha = t === T_BOSS ? 0.55 : 1;
      c.fillRect(tx, ty, 1, 1);
    }
    c.globalAlpha = 1;
    if (changed) tex.refresh();
  }

  private makeProp(p: Prop): View {
    const f = this.world.floor, theme = f.def.theme, base = p.y + TILE / 2;
    const standing = (key: string, depth = base - 2): Img => this.add.image(p.x, base, key).setOrigin(0.5, 1).setScale(S).setDepth(depth);
    switch (p.kind) {
      case 'arrival': return { spr: this.add.image(p.x, p.y, 'prop_arrival').setScale(S).setDepth(0.5) };
      case 'sealSign': return { spr: this.add.image(p.x, p.y, `prop_seal_${theme}`).setScale(S).setDepth(2) };
      case 'portal': return { spr: standing(`prop_portal_${theme}_closed`, 2), glow: this.add.image(p.x, p.y, 'fx_glow').setScale(2.4).setTint(THEMES[theme].color).setBlendMode(Phaser.BlendModes.ADD).setDepth(2.5).setVisible(false) };
      case 'towerGate': case 'worldGate': return { spr: standing(`prop_${p.kind}`, 2), glow: this.add.image(p.x, p.y - 10, 'fx_glow').setScale(2.6).setTint(p.kind === 'towerGate' ? 0x7d6cff : 0xffe89a).setBlendMode(Phaser.BlendModes.ADD).setDepth(2.5) };
      case 'decor': return { spr: standing(`prop_${f.def.tileset}_decor`) };
      case 'house': return { spr: standing(`prop_house_${p.id % 2}`) };
      case 'npc': return { spr: standing(`char_${p.look ?? 'villager'}_0`, base), shadow: this.add.image(p.x, base - 1, 'fx_shadow').setDepth(1).setScale(S) };
      case 'furnace': return { spr: standing('prop_furnace'), glow: this.add.image(p.x, p.y - 12, 'fx_glow').setScale(2.2).setTint(0xff7a2e).setBlendMode(Phaser.BlendModes.ADD).setDepth(base - 3) };
      case 'chest': return { spr: standing(p.open ? 'prop_chest_open' : 'prop_chest_closed'), glow: this.add.image(p.x, p.y, 'fx_glow').setScale(1.6).setTint(0xffd23e).setBlendMode(Phaser.BlendModes.ADD).setDepth(base - 3) };
      case 'altar': return { spr: standing('prop_altar'), glow: this.add.image(p.x, p.y - 40, 'fx_glow').setScale(2.4).setTint(0xffe89a).setBlendMode(Phaser.BlendModes.ADD).setDepth(base - 3) };
      case 'furniture': {
        const key = `furn_${p.look}`;
        // rugs and cushions lie on the floor (you walk over them); everything else stands
        return FURNITURE[p.look ?? '']?.solid ? { spr: standing(key) } : { spr: this.add.image(p.x, p.y, key).setScale(S).setDepth(0.6) };
      }
      default: return { spr: standing(`prop_${p.kind}`) }; // healer, shop, smith, storage, stele, home, door, mirror
    }
  }

  private kill(v: View) { v.spr.destroy(); v.shadow?.destroy(); v.glow?.destroy(); v.gun?.destroy(); }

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

  private gearLook(g: Gear | null): { key: string; tint: number; glow: number | null; soft: number } {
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
      this.flash(v.spr, p.hurtT > 0.12, p.slowT > 0 ? 0x9ab4ff : p.weakT > 0 ? 0xd0a0ff : 0xffffff);
      v.spr.setRotation(p.dashT > 0 ? (p.dashX >= 0 ? 0.35 : -0.35) : 0);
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
          frozen ? 0x6ac8ff : e.stunT > 0 ? 0x8ad8ff : cantParry ? 0xd08aff : winding ? 0xffb0b0 : e.state === 'dazed' ? 0x9a9aff : e.buffT > 0 && def.behavior === 'swarmer' ? 0xffe0a0 : 0xffffff);
      }
      v.shadow!.setPosition(e.x, e.y + 7).setScale(sc);
      if ((e.state === 'dart' || e.state === 'slash') && Math.floor(time / 16) % 2 === 0) {
        const ghost = this.add.image(e.x, e.y + 8, `char_${e.type}_1`).setOrigin(0.5, 1).setScale(sc).setFlipX(e.facing < 0).setDepth(e.y - 1).setTint(def.color).setAlpha(0.45);
        this.tweens.add({ targets: ghost, alpha: 0, duration: 200, onComplete: () => ghost.destroy() });
      }
      // labels only for enemies on (or just off) the screen
      const cam = this.cameras.main;
      if (e.x < cam.scrollX - 80 || e.x > cam.scrollX + W + 80 || e.y < cam.scrollY - 80 || e.y > cam.scrollY + H + 160) return;
      const top = e.y + 8 - v.spr.displayHeight;
      if (counter) {
        this.wui.g.lineStyle(5, 0xffd23e, 0.9).strokeCircle(e.x, e.y - 40, 62 + Math.sin(time / 50) * 5);
        this.wui.text(e.x, top - 8, 'COUNTER STANCE — DO NOT HIT', 16, '#ffd23e', 0.5, 1);
      } else if (frozen) this.wui.text(e.x, top + 2, `❄ FROZEN ${e.frozenT.toFixed(1)} ❄`, 14, '#8ad8ff', 0.5, 1);
      else if (e.stunT > 0) this.wui.text(e.x, top + 2, '★ STUNNED ★', 14, '#8ad8ff', 0.5, 1);
      else if (cantParry) this.wui.text(e.x, top + 4, "!! CAN'T PARRY — DASH !!", 16, '#d08aff', 0.5, 1);
      else if (winding) this.wui.text(e.x, top + 4, '!', 30, '#ff3b3b', 0.5, 1);
      else if (e.state === 'dazed') this.wui.text(e.x, top + 2, '@_@', 14, '#9a9aff', 0.5, 1);
      if (!def.boss) {
        this.wui.text(e.x, top - (winding || e.stunT > 0 || frozen ? 24 : 2), e.champion ? `★ CHAMPION ${def.name} Lv${e.level} ★` : `${def.name} Lv${e.level}`, e.champion ? 13 : 11, e.champion ? '#ffd23e' : '#d8c8f0', 0.5, 1);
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
      glow: this.add.image(a.x, a.y, 'fx_glow').setTint(0x5ac8ff).setBlendMode(Phaser.BlendModes.ADD).setScale(1.4).setAlpha(0.5),
    }), (a, v) => {
      const frame = a.moving ? 1 + (Math.floor(time / 130 + a.id) % 2) : 0;
      const fade = a.life < 2 ? 0.35 + (Math.floor(time / 90) % 2) * 0.4 : 1;
      v.spr.setTexture(`char_ally_${a.kind}_${frame}`).setPosition(a.x, a.y + 8).setDepth(a.y).setFlipX(a.facing < 0).setAlpha(fade);
      v.spr.setRotation(a.cd > ARMOR_TUNING.allyHitEvery - 0.15 ? a.facing * 0.35 : 0);
      v.shadow!.setPosition(a.x, a.y + 7);
      v.glow!.setPosition(a.x, a.y - 20).setDepth(a.y - 1);
      this.wui.text(a.x, a.y - 84, 'ally', 10, '#8ad8ff', 0.5, 1);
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
      const key = k.kind === 'gems' ? `gem_${gemIdxForValue(k.value)}` : `pick_${k.kind}`;
      return { shadow: this.add.image(k.x, k.y, 'fx_shadow').setDepth(1).setScale(1.5), spr: this.add.image(k.x, k.y, key).setScale(k.kind === 'gems' ? 2 : S) };
    }, (k, v) => {
      const bob = Math.abs(Math.sin(time / 260 + k.id)) * 6;
      v.spr.setPosition(k.x, k.y - 6 - bob).setDepth(k.y);
      v.shadow?.setPosition(k.x, k.y + 4);
      const it = k.armor ?? k.gear;
      if (!it && k.age > 34) v.spr.setAlpha(Math.floor(time / 100) % 2 ? 1 : 0.3);
      if (it) {
        v.glow!.setPosition(k.x, k.y - 6 - bob).setDepth(k.y - 1).setScale((RARITIES[it.rarity].glow ? 1.6 : 1) * (1 + Math.sin(time / 180) * 0.12));
        if (k.keep || Math.hypot(me.x - k.x, me.y - k.y) < 160) this.wui.text(k.x, k.y - 34 - bob, (k.keep ? 'YOURS: ' : '') + itemName(it), 14, css(rarCol(it.rarity)), 0.5, 1);
      }
    });
  }

  private syncProps(time: number) {
    const w = this.world, f = w.floor, theme = f.def.theme;
    const pulse = 0.7 + Math.sin(time / 150) * 0.3;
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
          const busy = (p.refineT ?? 0) > 0;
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
          v.spr.setTexture(p.open ? 'prop_chest_open' : 'prop_chest_closed');
          v.glow!.setVisible(!p.open).setAlpha(0.35 + Math.sin(time / 220 + p.id) * 0.2);
          break;
        case 'home': this.wui.text(p.x, p.y - 172, 'YOUR HOUSE', 14, '#7fe0a0', 0.5, 1); break;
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
        case 'stele': this.wui.text(p.x, p.y - 86, 'STELE OF INCARNATIONS', 12, '#8a6a1c', 0.5, 1); break;
        case 'npc': v.spr.setFlipX(this.me.x < p.x); break;
      }
    }
  }

  // ------------------------------------------------------------------ HUD + menus

  private drawHud(time: number, dt: number) {
    const u = this.hud, w = this.world, p = this.me, f = w.floor;
    const st = p.weapon ? effectiveStats(p.weapon) : null;
    const light = f.def.kind === 'heaven'; // pale background: use darker words
    const dim = light ? '#4a4a6a' : '#c8b8e0';
    u.begin();
    if (this.paused) { this.drawMinimap(time, dt); this.drawPause(); u.end(); return; }

    if (p.hp < 30 && !p.dead) u.frame(4, 4, W - 8, H - 8, 0xff3b3b, 8, 0.25 + Math.sin(time / 150) * 0.2);

    // health, cultivation, gems, momentum
    u.bar(24, 24, 280, 22, p.hp / p.maxHp, p.hp < 30 ? 0xff3b3b : 0x35d455);
    u.text(164, 35, `HP ${Math.ceil(p.hp)} / ${p.maxHp}`, 16, '#ffffff', 0.5, 0.5);
    u.bar(24, 54, 280, 8, p.xp / xpToNext(p.level), 0xffe89a);
    u.text(24, 68, `${realmName(p.level)}  ·  level ${p.level}`, 14, '#ffe89a');
    u.image(36, 106, 'gem_3', 3);
    u.text(56, 106, `${p.gems}`, 26, '#ffd23e', 0, 0.5);
    u.text(56 + String(p.gems).length * 16 + 10, 108, 'gems', 14, dim, 0, 0.5);
    let ly = 130;
    // what you are wearing
    const worn = wornStats(p);
    if (p.robe || p.boots) {
      let wx = 24;
      for (const a of [p.robe, p.boots]) {
        if (!a) continue;
        u.image(wx + 12, ly + 10, `arm_${a.baseId}`, 1.5, rarCol(a.rarity));
        const name = ARMOR_BASES[a.baseId].name + (a.durability <= 0 ? ' (BROKEN)' : '');
        u.text(wx + 30, ly + 3, name, 12, a.durability <= 0 ? '#ff5a5a' : css(rarCol(a.rarity)));
        wx += 40 + name.length * 7.3;
      }
      u.text(wx, ly + 3, `armour ${Math.round(worn.armor)}`, 12, dim);
      ly += 26;
    }
    if (p.boon > 0) { u.text(24, ly, `True form: +${Math.round(p.boon * 100)}% health and damage`, 12, '#ffe89a'); ly += 20; }
    if (p.boostStacks > 0) {
      u.text(24, ly, `BATTLE MOMENTUM x${p.boostStacks}  +speed +attack rate`, 14, '#5af0ff');
      u.bar(24, ly + 22, 200, 4, p.boostT / KILL_REWARD.boostTime, 0x5af0ff);
      ly += 44;
    }
    if (p.parryMult > PARRY.chainStart) {
      u.text(24, ly, `PARRY CHAIN x${p.parryMult.toFixed(1)}  your parries hit back harder`, 14, '#ffffff');
      u.bar(24, ly + 22, 200, 4, p.parryChainT / PARRY.chainTime, 0xffffff);
      ly += 44;
    }
    if (w.cheats.god || w.cheats.kill) { u.text(24, ly, `TESTING: ${[w.cheats.god ? 'god mode' : '', w.cheats.kill ? 'instakill' : ''].filter(Boolean).join(' + ')}`, 12, '#ff5ad8'); ly += 20; }
    if (p.slowT > 0) { u.text(24, ly, `SLOWED ${p.slowT.toFixed(1)}s`, 14, '#9ab4ff'); ly += 20; }
    if (p.weakT > 0) { u.text(24, ly, `WEAKENED ${p.weakT.toFixed(1)}s — your hits do less`, 14, '#d0a0ff'); ly += 20; }
    if (this.saveFailed) u.text(24, ly, 'This browser will not let the game save (private window?)', 12, '#ff8a8a');

    // where you are, and what to do
    const diff = DIFFICULTIES[w.run.difficulty];
    u.text(W - 24, 16, f.def.title, 16, light ? '#3a3a5a' : '#ffffff', 1, 0);
    u.text(W - 24, 38, `Year ${w.run.year}  ·  ${diff.name}`, 12, css(diff.color), 1, 0);
    const isFight = f.def.kind === 'fight';
    const done = f.objectiveDone && isFight;
    const roomLeft = w.enemies.filter((e) => e.bossRoom).length;
    const goal = !isFight ? f.def.objective
      : done ? (f.def.final ? (allSegmentsCleared(w) ? 'The tower is conquered. Step into the light at the far wall' : 'The ruler has fallen. The way home is at the far wall') : 'Chamber cleared! The way up is at its far wall ▲')
      : f.bossAwake ? `Clear the SEALED CHAMBER — ${roomLeft} left in there`
      : f.def.final ? f.def.objective
      : this.bossFound ? 'Clear the SEALED CHAMBER (marked on the map) to open the way up'
      : f.def.objective;
    u.text(W - 24, 56, goal, 13, done ? '#35d455' : light ? '#6a5a1c' : '#ffd23e', 1, 0);
    if (this.savedT > 0) { this.savedT -= dt; u.text(W - 24, H - 20, 'saved', 12, '#35d455', 1, 0.5, Math.min(1, this.savedT)); }
    this.drawMinimap(time, dt);

    // weapons: the one in your hands, and the one in your other slot
    const look = this.gearLook(p.weapon);
    const charge = p.weapon ? WEAPON_BASES[p.weapon.baseId].charge : undefined;
    u.image(60, H - 92, look.key, p.weapon ? 5 : 3, look.tint);
    u.text(110, H - 122, gearName(p.weapon), 18, p.weapon ? css(rarCol(p.weapon.rarity)) : '#f0c8a0');
    if (!p.weapon) u.text(110, H - 98, `bare hands  ·  ${Math.round(UNARMED.fists.damage * unarmedMult(p))} a punch`, 16, '#ffffff');
    else if (st!.melee) u.text(110, H - 98, 'no qi needed', 16, '#ffffff');
    else u.text(110, H - 98, p.reloadT > 0 ? (p.drawing ? 'DRAWING QI FROM THE AIR...' : 'RECHARGING...') : `${p.weapon.mag} / ${p.weapon.reserve} qi`, p.reloadT > 0 ? 18 : 26, p.weapon.mag === 0 ? '#ff5a5a' : '#ffffff');
    if (charge && p.reloadT <= 0) u.text(270, H - 92, p.charge > 0 ? (p.charge >= charge.time ? 'FULL — RELEASE!' : 'CHARGING...') : 'hold to charge', 12, p.charge >= charge.time ? '#ffffff' : '#a8c8ff');
    if (p.weapon) {
      u.text(24, H - 62, st!.broken ? 'BROKEN! half damage' : 'DURABILITY', 12, st!.broken ? '#ff5a5a' : dim);
      u.bar(170, H - 58, 150, 6, p.weapon.durability / GEAR_TUNING.maxDurability, p.weapon.durability < 25 ? 0xff3b3b : 0xc8c8d0);
    }
    if (p.offhand) {
      const sl = this.gearLook(p.offhand);
      u.image(42, H - 28, sl.key, 3, sl.tint);
      u.text(74, H - 36, `[Q] ${gearName(p.offhand)}${effectiveStats(p.offhand).melee ? '' : `  ${p.offhand.mag}/${p.offhand.reserve}`}`, 13, css(rarCol(p.offhand.rarity)));
    } else u.text(24, H - 36, p.weapon ? '[Q] second slot: empty (your fists)' : '[Q] second slot: empty', 12, light ? '#6a6a8a' : '#9a8ab0');

    // dash, parry, kick
    const pip = (x: number, label: string, cd: number, max: number, color: number) => {
      const readyNow = cd <= 0;
      u.bar(x, H - 30, 110, 8, readyNow ? 1 : 1 - cd / max, readyNow ? color : 0x6a6a7a);
      u.text(x + 55, H - 46, label, 12, readyNow ? css(color) : '#7a6a90', 0.5, 0.5);
    };
    const twoDash = worn.bootsArt === 'windstep';
    pip(450, twoDash ? `SHIFT  dash x${p.dashN}` : 'SHIFT  dash', p.dashN > 0 ? 0 : p.dashCd, DASH.cooldown * (twoDash ? ARMOR_TUNING.windstepRecharge : 1), 0x5af0ff);
    if (worn.robeArt) { const art = ARTS[worn.robeArt]; pip(855, `G  ${art.name}`, p.artCd, art.cooldown ?? 10, art.color); }
    pip(585, 'SPACE  parry', p.parryCd, PARRY.window + PARRY.cooldown, 0xffffff);
    pip(720, 'RIGHT CLICK  kick', p.kickCd, UNARMED.kick.cooldown, 0xffb42e);

    // guardian health
    const boss = f.bossAwake ? w.enemies.find((e) => e.bossRoom && ENEMIES[e.type].boss) : undefined;
    if (boss) {
      const def = ENEMIES[boss.type];
      u.bar(340, 84, 600, 14, boss.hp / boss.maxHp, def.color);
      u.text(640, 102, def.name + (boss.stunT > 0 ? '  — STUNNED' : boss.phase === 2 ? '  — ENRAGED' : ''), 16, boss.stunT > 0 ? '#8ad8ff' : '#ffffff', 0.5, 0);
    }

    // pointers to things off screen
    if (!p.menu) this.drawArrows();

    // prompt / menus
    switch (p.menu?.kind) {
      case 'furnace': this.drawFurnaceMenu(time, dt); break;
      case 'healer': this.drawHealerMenu(); break;
      case 'shop': this.drawShopMenu(); break;
      case 'smith': this.drawSmithMenu(); break;
      case 'storage': this.drawStorageMenu(); break;
      case 'tower': this.drawTowerMenu(); break;
      case 'ascend': this.drawAscendMenu(); break;
      case 'stele': this.drawSteleMenu(); break;
      case 'rebirth': this.drawRebirthMenu(); break;
      case 'decorate': this.drawDecorateMenu(); break;
      case 'furniture': this.drawFurnitureMenu(); break;
      case 'mirror': this.drawMirrorMenu(); break;
      case 'altar': this.drawAltarMenu(); break;
      default:
        if (!p.dead) {
          const t = interactTarget(w, p);
          if (t) u.text(640, H - 150, `[E] ${t.label}`, t.pickupId !== undefined ? 16 : 22, '#ffffff', 0.5, 0.5);
          // standing on a weapon, a robe or boots: show what it is, so you can compare before swapping
          const pk = t?.pickupId !== undefined ? w.pickups.find((k) => k.id === t.pickupId) : undefined;
          const found = pk?.armor ?? pk?.gear;
          if (found && !this.paused) this.itemCard(W - 364, 250, 340, found, 'ON THE GROUND');
        }
    }

    if (this.banner.t > 0) {
      this.banner.t -= dt;
      const a = p.menu || this.paused ? 0 : Math.min(1, this.banner.t * 2);
      u.text(640, 190, this.banner.text, this.banner.text.length > 26 ? 38 : 54, this.banner.color, 0.5, 0.5, a);
      if (this.banner.sub) u.text(640, 236, this.banner.sub, 20, '#ffffff', 0.5, 0.5, a);
    }
    if (p.dead) {
      u.text(640, 310, 'YOU HAVE FALLEN', 72, '#ff3b3b', 0.5, 0.5);
      const rule = deathRule(w).onDeath;
      u.text(640, 370, rule === 'permadeath' ? 'Hardcore: this journey is over.' : rule === 'drop' ? 'Hard: your gear stays where you fell.' : w.run.ascended ? 'This life is already won: your gear is only worn.' : 'Normal: your gear is badly worn.', 20, '#ffffff', 0.5, 0.5);
    }
    u.end();
  }

  /** Pointers at the edge of the screen to important things that are off it. */
  private drawArrows() {
    const w = this.world, f = w.floor, p = this.me;
    const br = f.bossRoom;
    if (br && (this.bossFound || f.def.final) && !f.objectiveDone && !f.bossAwake) this.edgeArrow(br.doorX, br.doorY, f.def.final ? 'THRONE ROOM' : 'SEALED CHAMBER', THEMES[f.def.theme].color);
    const portal = f.props.find((q) => q.kind === 'portal');
    if (portal?.open) this.edgeArrow(portal.x, portal.y, f.def.final ? 'PORTAL' : 'WAY UP', 0x35d455);
    if (f.def.kind === 'town') { const gate = f.props.find((q) => q.kind === 'towerGate'); if (gate) this.edgeArrow(gate.x, gate.y, 'TOWER', 0xc0b4ff); }
    for (const k of w.pickups) if (k.keep && !p.weapon) this.edgeArrow(k.x, k.y, 'YOUR GEAR', 0xffa23e);
    if (f.def.kind === 'heaven') { const gate = f.props.find((q) => q.kind === 'worldGate'); if (gate) this.edgeArrow(gate.x, gate.y, 'WORLD GATE', 0x6ab0ff); }
  }

  /** A card listing everything about one weapon: how it plays, its numbers and its inscriptions. */
  private gearCard(x: number, y: number, wd: number, g: Gear, title: string) {
    const u = this.hud, st = effectiveStats(g), base = WEAPON_BASES[g.baseId];
    const col = rarCol(g.rarity);
    const traits = g.slots.filter((t): t is string => t !== null);
    const empty = g.slots.length - traits.length;
    const h = 236 + (traits.length + (empty ? 1 : 0)) * 18;
    u.panel(x, y, wd, h, col);
    u.text(x + 14, y + 10, title, 12, '#c8b8e0');
    const look = this.gearLook(g);
    u.image(x + wd - 50, y + 34, look.key, 4, look.tint);
    u.text(x + 14, y + 28, gearName(g), 18, css(col));
    // the blurb, wrapped by hand
    const words = base.blurb.split(' '); let line = '', ty = y + 56;
    for (const wd2 of words) { if ((line + ' ' + wd2).length > Math.floor((wd - 28) / 7.3)) { u.text(x + 14, ty, line, 12, '#ffffff'); ty += 15; line = wd2; } else line = line ? line + ' ' + wd2 : wd2; }
    u.text(x + 14, ty, line, 12, '#ffffff');
    const rows: [string, string][] = st.melee ? [
      ['Damage', st.damage.toFixed(1)],
      ['Speed', `${st.fireRate.toFixed(1)} swings / s`],
      ['Reach', `${Math.round(st.reach)}`],
      ['Force', `${Math.round(st.knockback)}`],
      ['Qi', 'none needed'],
      ['Durability', `${Math.round(g.durability)}%`],
      ['Breakthroughs', `${g.breakthroughs}`],
    ] : [
      ['Damage', `${st.damage.toFixed(1)}${st.pellets > 1 ? ' x' + st.pellets : ''}${base.burst ? ' x' + base.burst.count + ' volley' : ''}`],
      ['Speed', `${st.fireRate.toFixed(1)} / s`],
      ['Qi charge', `${st.magSize}   (spare ${g.reserve})`],
      ['Recharge', `${st.reloadTime.toFixed(2)} s`],
      ['Range', `${Math.round(st.bulletSpeed * st.range)}`],
      ['Durability', `${Math.round(g.durability)}%`],
      ['Breakthroughs', `${g.breakthroughs}`],
    ];
    let ry = y + 106;
    for (const [k, val] of rows) { u.text(x + 14, ry, k, 13, '#c8b8e0'); u.text(x + 136, ry, val, 13, '#ffffff'); ry += 17; }
    ry += 4;
    for (const t of traits) { const d = TRAITS[t]; u.text(x + 14, ry, `${d.name}: ${d.desc}`, 12, css(d.color === 0xffffff ? 0xe8e8f0 : d.color)); ry += 18; }
    if (empty) u.text(x + 14, ry, `${empty} empty inscription slot${empty > 1 ? 's' : ''}`, 12, '#7a6a90');
  }

  /** Words wrapped to a width. Returns the y under the last line. */
  private wrap(x: number, y: number, wd: number, text: string, color = '#ffffff', size = 12): number {
    const max = Math.floor(wd / (size * 0.61));
    let line = '';
    for (const word of text.split(' ')) {
      if ((line + ' ' + word).length > max && line) { this.hud.text(x, y, line, size, color); y += size + 3; line = word; } else line = line ? line + ' ' + word : word;
    }
    if (line) { this.hud.text(x, y, line, size, color); y += size + 3; }
    return y;
  }

  /** A card for a robe or a pair of boots. */
  private armorCard(x: number, y: number, wd: number, a: Armor, title: string) {
    const u = this.hud, st = armorStats(a), base = ARMOR_BASES[a.baseId], col = rarCol(a.rarity);
    const art = a.art ? ARTS[a.art] : null;
    u.panel(x, y, wd, art ? 218 : 166, col);
    u.text(x + 14, y + 10, title, 12, '#c8b8e0');
    u.image(x + wd - 36, y + 34, `arm_${a.baseId}`, 3, col);
    u.text(x + 14, y + 28, armorName(a), 18, css(col));
    let ry = this.wrap(x + 14, y + 56, wd - 80, base.blurb) + 6;
    const rows: [string, string][] = [['Armour', `${st.armor.toFixed(1)}  (hits hurt ${Math.round(st.armor)}% less)`]];
    if (st.speed > 0) rows.push(['Speed', `+${(st.speed * 100).toFixed(1)}%`]);
    if (st.stat) rows.push([ROBE_STATS[st.stat.id].name, ROBE_STATS[st.stat.id].desc(st.stat.value)]);
    rows.push(['Durability', `${Math.round(a.durability)}%${st.broken ? '  BROKEN: half as good' : ''}`]);
    for (const [k, val] of rows) { u.text(x + 14, ry, k, 13, '#c8b8e0'); u.text(x + 110, ry, val, 13, st.broken && k === 'Durability' ? '#ff5a5a' : '#ffffff'); ry += 17; }
    if (art) {
      ry += 4;
      u.text(x + 14, ry, `ART: ${art.name}${a.slot === 'robe' ? `  ·  [G], every ${art.cooldown} s` : '  ·  always on'}`, 13, css(art.color));
      this.wrap(x + 14, ry + 18, wd - 28, art.desc.charAt(0).toUpperCase() + art.desc.slice(1) + '.', st.broken ? '#7a6a90' : '#ffffff');
    }
  }

  private itemCard(x: number, y: number, wd: number, it: Item, title: string) {
    if (isArmor(it)) this.armorCard(x, y, wd, it, title); else this.gearCard(x, y, wd, it, title);
  }
  private itemIcon(x: number, y: number, it: Item, scale: number) {
    if (isArmor(it)) this.hud.image(x, y, `arm_${it.baseId}`, scale * 0.9, rarCol(it.rarity));
    else { const look = this.gearLook(it); this.hud.image(x, y, look.key, scale, look.tint); }
  }

  private fistsCard(x: number, y: number, wd: number, title: string) {
    const u = this.hud, p = this.me, m = unarmedMult(p);
    u.panel(x, y, wd, 150, 0xf0c8a0);
    u.text(x + 14, y + 10, title, 12, '#c8b8e0');
    u.text(x + 14, y + 28, 'Fists', 18, '#f0c8a0');
    u.text(x + 14, y + 56, 'Your own two hands. Fast, short, and they\nnever break. Stronger with every level.', 12, '#ffffff');
    u.text(x + 14, y + 96, `Punch ${Math.round(UNARMED.fists.damage * m)}  ·  ${UNARMED.fists.rate} a second`, 13, '#ffffff');
    u.text(x + 14, y + 116, `Kick ${Math.round(UNARMED.kick.damage * m)}  ·  shoves and stuns`, 13, '#ffb42e');
  }

  /** The pause screen: everything you carry and wear, in full. [C] shows the controls instead. */
  private drawPause() {
    const u = this.hud, p = this.me, w = this.world;
    u.rect(0, 0, W, H, 0x05030a, 0.86);
    u.text(640, 40, 'PAUSED', 44, '#ffd23e', 0.5, 0.5);
    u.text(640, 78, 'Esc, P or Tab to carry on', 14, '#c8b8e0', 0.5, 0.5);
    if (u.button(1040, 24, 210, 40, this.pauseTab === 'gear' ? '[C] CONTROLS' : '[C] YOUR GEAR', true, 0x5af0ff)) this.pauseTab = this.pauseTab === 'gear' ? 'controls' : 'gear';
    if (this.pauseTab === 'controls') {
      const cx = 380;
      u.panel(cx, 104, 520, 420, 0x5af0ff);
      u.text(cx + 14, 114, 'CONTROLS', 12, '#c8b8e0');
      CONTROLS.forEach(([k, v], i) => { u.text(cx + 24, 140 + i * 25, k, 13, '#5af0ff'); u.text(cx + 180, 140 + i * 25, v, 12, '#ffffff'); });
      u.text(cx + 24, 462, 'PARRY sends shots back much harder and stuns anyone who\nswings at you. Purple attacks cannot be parried: dash instead.', 12, '#ffd23e');
    } else {
      if (p.weapon) this.gearCard(30, 104, 350, p.weapon, 'IN YOUR HANDS'); else this.fistsCard(30, 104, 350, 'IN YOUR HANDS');
      if (p.offhand) this.gearCard(390, 104, 350, p.offhand, 'SECOND SLOT — press Q to switch');
      else if (p.weapon) this.fistsCard(390, 104, 350, 'SECOND SLOT: EMPTY — press Q for fists');
      else { u.panel(390, 104, 350, 90, 0x4a4a5a); u.text(565, 149, 'SECOND SLOT: EMPTY\nThe next weapon you pick up goes in your hands.', 12, '#9a8ab0', 0.5, 0.5); }
      // what you wear
      const none = (y: number, what: string) => { u.panel(750, y, 500, 90, 0x4a4a5a); u.text(1000, y + 45, `${what}: NONE\nLook in chests, on champions and rulers, and in the shop.`, 12, '#9a8ab0', 0.5, 0.5); };
      if (p.robe) this.armorCard(750, 104, 500, p.robe, 'ROBE'); else none(104, 'ROBE');
      const by = 104 + (p.robe ? (p.robe.art ? 226 : 174) : 98);
      if (p.boots) this.armorCard(750, by, 500, p.boots, 'BOOTS'); else none(by, 'BOOTS');
      const worn = wornStats(p);
      u.text(750, 90, `WHAT YOU WEAR   ·   armour ${Math.round(worn.armor)} (at most ${ARMOR_TUNING.cap}): every hit hurts ${Math.round(worn.armor)}% less`, 12, '#c8b8e0', 0, 0.5);
    }
    const d = DIFFICULTIES[w.run.difficulty];
    u.text(640, 572, `${d.name}: ${d.blurb}   ·   ${realmName(p.level)}, level ${p.level} (+${Math.round((p.level - 1) * CULTIVATION.damagePerLevel * 100)}% weapon damage)   ·   Year ${w.run.year}   ·   ${w.run.kills} kills, ${w.run.deaths} deaths`, 13, '#ffffff', 0.5, 0.5);
    // test switches: off again every time the game is loaded. (The world stands still while paused, so the rules are asked directly instead of through an action.)
    const ch = w.cheats;
    u.text(30, 566, 'TESTING', 12, '#c8b8e0');
    if (u.button(30, 584, 210, 30, `[G] GOD MODE: ${ch.god ? 'ON' : 'off'}`, true, ch.god ? 0xff5ad8 : 0x6a5a8a)) setCheat(w, 'god', !ch.god);
    if (u.button(30, 620, 210, 30, `[K] INSTAKILL: ${ch.kill ? 'ON' : 'off'}`, true, ch.kill ? 0xff5ad8 : 0x6a5a8a)) setCheat(w, 'kill', !ch.kill);
    if (u.button(330, 596, 300, 44, 'RESUME', true, 0x35d455)) { this.paused = false; playSound(this, 'pause'); }
    if (u.button(650, 596, 300, 44, 'RETURN TO THE TITLE', true, 0xffd23e)) {
      // in the overworld and in heaven everything is already saved; in the tower you carry on from the start of the floor
      this.ended = true;
      this.scene.start('Title');
    }
    if (feedbackReady() && !feedbackOpen() && u.button(650, 596, 300, 44, 'SEND FEEDBACK', true, 0x2ee6d6)) openFeedback(this.game);
    u.text(640, 662, w.loc.kind === 'tower' ? 'Your journey was saved when you entered this floor. If you leave now, you carry on from the start of this floor.' : 'Your journey is saved.', 12, '#c8b8e0', 0.5, 0.5);
  }

  private edgeArrow(wx: number, wy: number, label: string, color: number) {
    const cam = this.cameras.main, u = this.hud;
    const sx = wx - cam.scrollX, sy = wy - cam.scrollY;
    if (sx > 40 && sx < W - 40 && sy > 40 && sy < H - 40) return;
    const a = Math.atan2(sy - H / 2, sx - W / 2);
    const k = Math.min((W / 2 - 70) / Math.abs(Math.cos(a) || 1e-6), (H / 2 - 130) / Math.abs(Math.sin(a) || 1e-6));
    const x = W / 2 + Math.cos(a) * k, y = H / 2 + Math.sin(a) * k;
    u.g.fillStyle(color, 0.95).fillTriangle(
      x + Math.cos(a) * 16, y + Math.sin(a) * 16,
      x + Math.cos(a + 2.5) * 12, y + Math.sin(a + 2.5) * 12,
      x + Math.cos(a - 2.5) * 12, y + Math.sin(a - 2.5) * 12);
    u.text(x - Math.cos(a) * 14, y - Math.sin(a) * 14 - 16, label, 12, css(color), 0.5, 0.5);
  }

  /** Q4 — the refining furnace: pay gems to re-roll the weapon in your hands. */
  private drawFurnaceMenu(time: number, dt: number) {
    const u = this.hud, p = this.me;
    const prop = this.world.floor.props.find((q) => q.id === p.menu!.propId)!;
    const X = 320, Y = 84, PW = 640, PH = 540;
    const g = p.weapon;
    if (!g) {
      u.panel(X, Y + 150, PW, 200, 0xffb42e);
      u.text(640, Y + 190, '♨  REFINING FURNACE  ♨', 26, '#ffb42e', 0.5, 0.5);
      u.text(640, Y + 250, 'The furnace refines the weapon in your hands.\nFists cannot be refined: they grow with your cultivation.', 16, '#ffffff', 0.5, 0.5);
      u.text(640, Y + 322, '[Q] switch weapon     [E] close', 12, '#c8b8e0', 0.5, 0.5);
      return;
    }
    const rar = RARITIES[g.rarity], st = effectiveStats(g), base = WEAPON_BASES[g.baseId];
    const col = rarCol(g.rarity);
    const busy = (prop.refineT ?? 0) > 0;
    const elapsed = GEAR_TUNING.refineTime - (prop.refineT ?? 0);
    const toggle = (what: 'slot' | 'line', index: number) => { if (!busy) this.actions.push({ type: 'seal', what, index }); };
    const over = (x: number, y: number, w2: number, h2: number) => u.mx >= x && u.mx <= x + w2 && u.my >= y && u.my <= y + h2;
    u.panel(X, Y, PW, PH, busy ? [0xff7a2e, 0xffd23e, 0x2ee6d6][Math.floor(time / 90) % 3] : 0xffb42e);
    u.text(640, Y + 26, '♨  REFINING FURNACE  ♨', 26, '#ffb42e', 0.5, 0.5);

    const look = this.gearLook(g);
    u.rect(X + 24, Y + 52, 150, 84, 0x05030a);
    u.frame(X + 24, Y + 52, 150, 84, col, 2);
    u.image(X + 99, Y + 94, look.key, 6, look.tint);
    u.text(X + 190, Y + 54, gearName(g), 24, css(col));
    u.text(X + 190, Y + 86, `Worth ${rar.gemValue} gems    Breakthroughs: ${g.breakthroughs}`, 14, '#c8b8e0');
    u.text(X + 190, Y + 108, `Durability ${Math.round(g.durability)}%`, 14, g.durability < 25 ? '#ff5a5a' : '#c8b8e0');

    // inscriptions: one tablet per slot
    u.text(X + 24, Y + 150, 'INSCRIPTIONS', 14, '#ffffff');
    const pool = traitPool(g.baseId);
    let hint = '';
    const n = g.slots.length, rw = 92, gap = 8, x0 = 640 - (n * rw + (n - 1) * gap) / 2;
    for (let i = 0; i < n; i++) {
      const rx = x0 + i * (rw + gap), ry = Y + 174;
      const settled = !busy || !!g.lockSlots[i] || elapsed > GEAR_TUNING.refineTime * (0.35 + (0.55 * (i + 1)) / n);
      const id = !settled ? pool[Math.floor(time / 55 + i * 7) % pool.length] : busy && prop.pending ? prop.pending.slots[i] : g.slots[i];
      const sealed = !!g.lockSlots[i], hot = over(rx, ry, rw, 110);
      u.rect(rx, ry, rw, 86, sealed ? 0xd8e8f0 : 0xe8d8a8);
      u.frame(rx, ry, rw, 86, sealed ? 0x2e8ae6 : settled ? 0xb8302a : 0x8a6a1c, sealed ? 5 : 3);
      u.text(rx + rw / 2, ry + 98, sealed ? `[${i + 1}] SEALED` : `[${i + 1}] seal`, 12, sealed ? '#5ab4ff' : hot ? '#ffffff' : '#9a8aa8', 0.5, 0.5);
      if (hot && u.click) toggle('slot', i);
      if (id) {
        const t = TRAITS[id];
        u.text(rx + rw / 2, ry + 30 + (settled ? 0 : ((time / 3) % 30) - 15), t.symbol, 28, css(t.color === 0xffffff ? 0x444455 : t.color), 0.5, 0.5);
        if (settled) { u.rect(rx + 3, ry + 58, rw - 6, 22, 0x1a1024); u.text(rx + rw / 2, ry + 69, t.name, t.name.length > 9 ? 10 : 13, '#ffffff', 0.5, 0.5); }
        if (settled && hot) hint = `${t.name}: ${t.desc}`;
      } else u.text(rx + rw / 2, ry + 43, 'blank', 14, '#7a6a58', 0.5, 0.5);
    }

    // lines: one per stat
    u.text(X + 24, Y + 292, 'LINES', 14, '#ffffff');
    const labels = st.melee ? { damage: 'DAMAGE', fireRate: 'SPEED', magSize: 'REACH', reloadTime: 'FORCE' } : { damage: 'DAMAGE', fireRate: 'SPEED', magSize: 'QI CHARGE', reloadTime: 'RECHARGE' };
    const values = st.melee
      ? { damage: st.damage.toFixed(1), fireRate: `${st.fireRate.toFixed(1)}/s`, magSize: `${Math.round(st.reach)}`, reloadTime: `${Math.round(st.knockback)}` }
      : { damage: `${st.damage.toFixed(1)}${base.pellets > 1 ? ' x' + base.pellets : ''}`, fireRate: `${st.fireRate.toFixed(1)}/s`, magSize: `${st.magSize}`, reloadTime: `${st.reloadTime.toFixed(2)}s` };
    STAT_LINES.forEach((s, i) => {
      const ly = Y + 316 + i * 28;
      const sealed = g.lockLines.includes(s), live = busy && !sealed;
      const frac = live ? (Math.sin(time / 40 + i * 2) + 1) / 2 : (g.rolls[s] - GEAR_TUNING.rollMin) / (GEAR_TUNING.rollMax - GEAR_TUNING.rollMin);
      u.text(X + 24, ly, labels[s], 14, sealed ? '#5ab4ff' : '#c8b8e0');
      u.bar(X + 150, ly + 4, 250, 10, frac, sealed ? 0x2e8ae6 : live ? 0xff7a2e : frac > 0.66 ? 0x35d455 : frac > 0.33 ? 0xffd23e : 0xff5a5a);
      u.text(X + 416, ly, live ? '? ? ?' : values[s], 14, '#ffffff');
      const key = ['7', '8', '9', '0'][i], hot = over(X + 500, ly - 4, 120, 24);
      u.rect(X + 500, ly - 3, 116, 22, sealed ? 0x16364f : hot ? 0x4a2f66 : 0x2b1d3a);
      u.frame(X + 500, ly - 3, 116, 22, sealed ? 0x2e8ae6 : 0x6a5a80, 2);
      u.text(X + 558, ly + 8, sealed ? `[${key}] SEALED` : `[${key}] seal`, 12, sealed ? '#5ab4ff' : '#ffffff', 0.5, 0.5);
      if (hot && u.click) toggle('line', i);
    });

    const cost = refineCost(g), seals = sealCount(g);
    u.text(640, Y + 436, hint ? hint : seals ? `${seals} sealed: price x${Math.pow(GEAR_TUNING.sealCostMult, seals).toFixed(2)}.  Sealed inscriptions and lines stay as they are.` : `Click an inscription or a line (or press its number) to SEAL it. Each seal makes refining cost x${GEAR_TUNING.sealCostMult}.`, 12, seals ? '#5ab4ff' : '#c8b8e0', 0.5, 0.5);
    if (u.button(X + 170, Y + 452, 300, 46, busy ? 'REFINING...' : `[F] REFINE — ${cost} gems`, !busy && p.gems >= cost, 0xffb42e)) this.actions.push({ type: 'refine' });
    u.text(640, Y + 516, !busy && prop.lastBreakthrough ? '★ BREAKTHROUGH! +1 slot, better lines, higher rarity ★' : `You have ${p.gems} gems.   BREAKTHROUGH chance ${(breakthroughChance(g) * 100).toFixed(1)}%: +1 slot, +lines, +rarity.   [E] close`, 12, !busy && prop.lastBreakthrough ? '#2ee6d6' : '#c8b8e0', 0.5, 0.5);

    if (busy) { this.tickT -= dt; if (this.tickT <= 0) { this.tickT = 0.07; playSound(this, 'refineTick'); } }
  }

  /** The frame every small menu shares. Returns the top-left corner. */
  private menuPanel(title: string, color: number, PW: number, PH: number, sub = '', cx = 640): { X: number; Y: number } {
    const u = this.hud, X = cx - PW / 2, Y = 360 - PH / 2;
    u.panel(X, Y, PW, PH, color);
    u.text(cx, Y + 28, title, 24, css(color), 0.5, 0.5);
    if (sub) u.text(cx, Y + 58, sub, 13, '#c8b8e0', 0.5, 0.5);
    u.text(cx, Y + PH - 18, '[E] close', 12, '#c8b8e0', 0.5, 0.5);
    return { X, Y };
  }

  private drawHealerMenu() {
    const u = this.hud, p = this.me;
    const { X, Y } = this.menuPanel('HEALER', 0x7fe0a0, 520, 250, `You have ${p.gems} gems`);
    const missing = p.maxHp - p.hp, cost = healCost(p);
    u.text(640, Y + 92, `HP ${Math.ceil(p.hp)} / ${p.maxHp}`, 20, '#ffffff', 0.5, 0.5);
    const label = missing <= 0 ? 'You are in perfect health' : p.gems >= cost ? `[1] Heal fully — ${cost} gems` : `[1] Heal what you can afford — ${p.gems} gems`;
    if (u.button(X + 40, Y + 120, 440, 48, label, missing > 0 && p.gems >= TOWN.healPricePerHp, 0x7fe0a0)) this.actions.push({ type: 'heal' });
    u.text(640, Y + 192, '"Sit. Breathe. The tower will still be there."', 13, '#c8b8e0', 0.5, 0.5);
  }

  private drawSmithMenu() {
    const u = this.hud, p = this.me;
    const { X, Y } = this.menuPanel('BLACKSMITH', 0xc8c8d8, 560, 350, `You have ${p.gems} gems`);
    const cost = repairCost(p);
    ([[p.weapon, 'In your hands', 'fists (never break)'], [p.offhand, 'Second slot', 'empty'], [p.robe, 'Robe', 'none'], [p.boots, 'Boots', 'none']] as [Item | null, string, string][]).forEach(([g, label, none], i) => {
      const y = Y + 86 + i * 30;
      u.text(X + 40, y, label, 13, '#c8b8e0');
      if (g) { u.text(X + 180, y, itemName(g), 13, css(rarCol(g.rarity))); u.bar(X + 400, y + 4, 90, 8, g.durability / GEAR_TUNING.maxDurability, g.durability < 25 ? 0xff3b3b : 0xc8c8d0); u.text(X + 500, y, `${Math.round(g.durability)}%`, 12, '#ffffff'); }
      else u.text(X + 180, y, none, 13, '#7a6a90');
    });
    if (u.button(X + 40, Y + 220, 480, 48, cost <= 0 ? 'Nothing needs repair' : `[1] Repair everything — ${cost} gems`, cost > 0 && p.gems >= cost, 0xc8c8d8)) this.actions.push({ type: 'repair' });
    u.text(640, Y + 294, 'A broken weapon does half damage; a broken robe or boots protect half as well.\nRarer things cost more to mend.', 12, '#c8b8e0', 0.5, 0.5);
  }

  private drawShopMenu() {
    const u = this.hud, p = this.me, run = this.world.run;
    const rows = run.shop.length, CX = 420, PW = 760;
    const { X, Y } = this.menuPanel('SHOP', 0xffb48a, PW, 230 + Math.max(1, rows) * 50, `You have ${p.gems} gems`, CX);
    let hover: Item | null = null;
    if (!rows) u.text(CX, Y + 100, 'Sold out. New stock arrives when the years turn.', 14, '#c8b8e0', 0.5, 0.5);
    run.shop.forEach((entry, i) => {
      const y = Y + 80 + i * 50, g = entry.item;
      if (u.button(X + 30, y, 300, 42, '', p.gems >= entry.price, rarCol(g.rarity))) this.actions.push({ type: 'buy', index: i });
      this.itemIcon(X + 62, y + 21, g, 2);
      u.text(X + 96, y + 21, `[${i + 1}] ${itemName(g)}`, 13, css(rarCol(g.rarity)), 0, 0.5);
      let about: string;
      if (isArmor(g)) {
        const st = armorStats(g);
        about = `${Math.round(st.armor)} armour` + (st.stat ? `  ·  ${ROBE_STATS[st.stat.id].desc(st.stat.value)}` : st.speed ? `  ·  +${Math.round(st.speed * 100)}% speed` : '') + (g.art ? `  ·  ${ARTS[g.art].name}` : '');
      } else {
        const st = effectiveStats(g);
        about = `${st.melee ? 'melee ' : 'ranged'}  ${st.damage.toFixed(0)} dmg${st.pellets > 1 ? ' x' + st.pellets : ''}  ·  ${g.slots.filter(Boolean).length}/${g.slots.length} inscribed`;
      }
      u.text(X + 346, y + 21, about, 12, '#c8b8e0', 0, 0.5);
      u.text(X + PW - 30, y + 21, `${entry.price} gems`, 15, p.gems >= entry.price ? '#ffd23e' : '#ff5a5a', 1, 0.5);
      if (u.mx >= X + 30 && u.mx <= X + PW - 30 && u.my >= y && u.my <= y + 42) hover = g;
    });
    const qy = Y + 92 + Math.max(1, rows) * 50;
    const ranged = [p.weapon, p.offhand].some((g) => g && !effectiveStats(g).melee);
    if (u.button(X + 30, qy, 300, 42, `[F] Spare qi — ${TOWN.qiPrice} gems`, ranged && p.gems >= TOWN.qiPrice, 0x4ad8ff)) this.actions.push({ type: 'buyQi' });
    u.text(X + 346, qy + 21, `${TOWN.qiCharges} full charges for each ranged weapon you carry`, 12, '#c8b8e0', 0, 0.5);
    u.text(CX, qy + 68, 'A weapon goes into a free slot, or to storage if both are full. A robe or boots are put on,\nand what you were wearing goes to storage. Point at anything to see all about it.', 12, '#c8b8e0', 0.5, 0.5);
    if (hover) this.itemCard(W - 360, 130, 340, hover, 'FOR SALE');
  }

  private drawStorageMenu() {
    const u = this.hud, p = this.me, run = this.world.run;
    const CX = 420;
    const { X, Y } = this.menuPanel('STORAGE', 0xe8c890, 760, 530, `${run.storage.length} / ${TOWN.storageSlots} stored. Things kept here are safe whatever happens in the tower.`, CX);
    const full = run.storage.length >= TOWN.storageSlots;
    const slots: ['weapon' | 'offhand' | 'robe' | 'boots', string][] = [['weapon', 'hands: fists'], ['offhand', 'second slot: empty'], ['robe', 'robe: none'], ['boots', 'boots: none']];
    slots.forEach(([slot, none], i) => {
      const it = p[slot];
      if (u.button(X + 40 + (i % 2) * 350, Y + 78 + Math.floor(i / 2) * 44, 330, 38, it ? `[${i + 1}] Store ${itemName(it)}` : `[${i + 1}] ${none}`, !!it && !full, 0xe8c890)) this.actions.push({ type: 'store', slot });
    });
    let hover: Item | null = null;
    for (let i = 0; i < TOWN.storageSlots; i++) {
      const x = X + 40 + (i % 2) * 350, y = Y + 184 + Math.floor(i / 2) * 46, g = run.storage[i];
      if (!g) { u.frame(x, y, 330, 38, 0x3a2a4a, 2); u.text(x + 165, y + 19, 'empty', 12, '#5a4a6a', 0.5, 0.5); continue; }
      if (u.button(x, y, 330, 38, `     ${itemName(g)}  (${Math.round(g.durability)}%)`, true, rarCol(g.rarity))) this.actions.push({ type: 'take', index: i });
      this.itemIcon(x + 30, y + 19, g, 2);
      if (u.mx >= x && u.mx <= x + 330 && u.my >= y && u.my <= y + 38) hover = g;
    }
    u.text(CX, Y + 476, 'Click a stored thing to take it. A weapon swaps with the one in your hands if both slots are full;\na robe or boots swap with what you are wearing.', 12, '#c8b8e0', 0.5, 0.5);
    if (hover) this.itemCard(W - 360, 130, 340, hover, 'IN STORAGE');
  }

  private drawTowerMenu() {
    const u = this.hud, w = this.world, run = w.run, n = run.order.length;
    if (run.ascended) {
      // D48: a world you have ascended from. Climb any of its lands again, or go back up.
      const { X, Y } = this.menuPanel('THE TOWER', 0xc0b4ff, 640, 190 + n * 50, 'You have conquered this world. Its lands can be climbed again.');
      for (let i = 0; i < n; i++) {
        const seg = segmentAt(run, i);
        if (u.button(X + 60, Y + 80 + i * 50, 520, 42, `[${i + 1}] ${seg.name}`, true, THEMES[seg.theme].color)) this.actions.push({ type: 'enterTower', segment: i });
      }
      if (u.button(X + 60, Y + 88 + n * 50, 520, 42, '[F] Return to the Heavenly Realm', true, 0xffe89a)) this.actions.push({ type: 'toHeaven' });
      u.text(640, Y + 148 + n * 50, 'Dying here only wears your gear. Nothing more is written on the stele.', 12, '#c8b8e0', 0.5, 0.5);
      return;
    }
    const seg = segmentAt(run, run.segmentsCleared);
    const col = THEMES[seg.theme].color;
    const { X, Y } = this.menuPanel('THE TOWER', 0xc0b4ff, 760, 340, `Lands conquered: ${run.segmentsCleared} of ${n}`);
    // the climb so far: the lands behind you, the one ahead, and the unknown beyond
    for (let i = 0; i < n; i++) {
      const s2 = segmentAt(run, i), done = i < run.segmentsCleared, next = i === run.segmentsCleared;
      const bw = 136, bx = 640 - (n * (bw + 6) - 6) / 2 + i * (bw + 6);
      u.rect(bx, Y + 76, bw, 26, done ? 0x16301c : next ? 0x2b1d3a : 0x1c1420);
      u.frame(bx, Y + 76, bw, 26, done ? 0x35d455 : next ? THEMES[s2.theme].color : 0x4a4a5a, 2);
      u.text(bx + bw / 2, Y + 89, done ? `✓ ${s2.name}` : next ? s2.name : '? ? ?', 10, done ? '#35d455' : next ? '#ffffff' : '#6a6a7a', 0.5, 0.5);
    }
    u.text(640, Y + 136, seg.name.toUpperCase(), 28, css(col), 0.5, 0.5);
    u.text(640, Y + 168, seg.blurb, 14, '#ffffff', 0.5, 0.5);
    if (u.button(X + 120, Y + 196, 520, 50, '[1] ENTER THE TOWER', true, col)) this.actions.push({ type: 'enterTower' });
    u.text(640, Y + 272, 'There is no way back until its ruler has fallen.\nHeal, repair and stock up on qi first.', 13, '#ff8a8a', 0.5, 0.5);
  }

  private drawAscendMenu() {
    const u = this.hud, w = this.world;
    const inTower = w.loc.kind === 'tower';
    const { X, Y } = this.menuPanel('✦ ASCENSION ✦', 0xffe89a, 640, inTower ? 320 : 260, 'Every land in the tower has fallen. The heavens are open to you.');
    if (u.button(X + 60, Y + 88, 520, 54, '[1] ASCEND to the Heavenly Realm', true, 0xffe89a)) this.actions.push({ type: 'ascend' });
    u.text(640, Y + 164, 'This life is written on the Stele of Incarnations and added to your true form.\nFrom the Heavenly Realm you can come back to this world, or be born into a new one.', 13, '#c8b8e0', 0.5, 0.5);
    if (inTower && u.button(X + 60, Y + 204, 520, 46, '[2] Not yet — return to the overworld first', true, 0x35d455)) this.actions.push({ type: 'returnTown' });
  }

  /** D47, D52-D56 — the record of every finished life on this save, and the true form they add up to. */
  private drawSteleMenu() {
    const u = this.hud, recs = this.world.records, tf = trueForm(recs);
    const shown = recs.slice(-10).reverse();
    const { X, Y } = this.menuPanel('STELE OF INCARNATIONS', 0xffd23e, 1040, 260 + Math.max(1, shown.length) * 28, `${recs.filter((r) => r.outcome === 'ascended').length} ascended  ·  ${recs.filter((r) => r.outcome === 'fallen').length} fallen`);
    u.text(640, Y + 86, tf.lives ? `YOUR TRUE FORM   level ${tf.level}   ·   power ${tf.power}` : 'YOUR TRUE FORM has not yet taken shape', 18, '#ffe89a', 0.5, 0.5);
    u.text(640, Y + 110, tf.lives ? `Your next life begins with +${Math.round(tf.boon * 100)}% health and damage${tf.startGems ? ` and ${tf.startGems} extra gems` : ''}.` : 'Ascend once and it begins.', 13, '#ffffff', 0.5, 0.5);
    u.text(X + 30, Y + 140, '#    Fate       Difficulty  Cultivation               Kills  Deaths  Time    Worth  Counts  Weapon', 12, '#c8b8e0');
    shown.forEach((r, i) => {
      const y = Y + 162 + i * 28, idx = recs.length - 1 - i;
      const mins = Math.floor(r.seconds / 60), secs = String(r.seconds % 60).padStart(2, '0');
      const rank = tf.ranked.find((x) => x.index === idx);
      const counts = rank ? `${Math.round(rank.weight * 100)}%` : '-';
      const line = `${String(idx + 1).padEnd(4)} ${(r.outcome === 'ascended' ? 'ASCENDED' : 'fell').padEnd(10)} ${DIFFICULTIES[r.difficulty].name.padEnd(11)} ${(realmName(r.level) + ' (lv ' + r.level + ')').padEnd(25)} ${String(r.kills).padEnd(6)} ${String(r.deaths).padEnd(7)} ${(mins + ':' + secs).padEnd(7)} ${String(r.value || '-').padEnd(6)} ${counts.padEnd(7)} ${r.weapon}`;
      u.text(X + 30, y, line, 12, r.outcome === 'ascended' ? '#ffe89a' : '#ff8a8a');
    });
    if (!shown.length) u.text(640, Y + 166, 'Nothing is written here yet.', 14, '#c8b8e0', 0.5, 0.5);
    const by = Y + 176 + Math.max(1, shown.length) * 28;
    u.text(640, by, `A life is worth what you DID in it, not how long it took: ascending, your level, champions slain, chests opened, breakthroughs.\nHard is worth x${TRUE_FORM.difficulty.hard}, Hardcore x${TRUE_FORM.difficulty.hardcore}. Deaths make it worth less. Only lives that ascended count.\nYour best life counts in full; each one after it counts ${Math.round(TRUE_FORM.rankDecay * 100)}% of the one before. Your first ascension never counts less than ${Math.round(TRUE_FORM.baseFloor * 100)}%.`, 12, '#c8b8e0', 0.5, 0);
  }

  /** D48, D50 — the World Gate: go back to the world you left, or be born into a new one. */
  private drawRebirthMenu() {
    const u = this.hud, w = this.world, tf = trueForm(w.records), vault = w.vault;
    if (this.echoPick >= vault.length) this.echoPick = -1;
    const { X, Y } = this.menuPanel('THE WORLD GATE', 0x6ab0ff, 860, 520, 'There is no hurry. You may stay here as long as you like.');
    if (u.button(X + 40, Y + 78, 780, 46, '[4] RETURN to the world you left', true, 0x35d455)) this.actions.push({ type: 'revisit' });
    u.text(640, Y + 140, 'Everything is as you left it: your house, your storage, the tower (climb any land again).', 12, '#c8b8e0', 0.5, 0.5);
    u.rect(X + 40, Y + 162, 780, 2, 0x6ab0ff, 0.5);
    u.text(640, Y + 184, 'OR BE BORN INTO A NEW WORLD', 20, '#6ab0ff', 0.5, 0.5);
    u.text(640, Y + 222, `The same five lands, in a new order. You begin again as a mortal: level 1, a Grey Spirit Dart, nothing else.\nBut your true form (level ${tf.level}) goes with you: +${Math.round(tf.boon * 100)}% health and damage${tf.startGems ? `, ${tf.startGems} extra gems` : ''}. You must ascend again.`, 13, '#ffffff', 0.5, 0.5);
    // the echo
    u.text(X + 40, Y + 262, vault.length ? `Bring an ECHO of one thing your true form holds (${ARMOR_TUNING.echoTiers} rarity tiers weaker).  [5] next` : 'Your true form holds nothing yet. Kneel at the altar here to give it one thing from the life you just lived.', 12, '#ffe89a');
    if (vault.length) {
      const pickBtn = (i: number, label: string, col: number, bx: number, by: number) => {
        const on = this.echoPick === i;
        if (u.button(bx, by, 250, 32, (on ? '► ' : '') + label, true, on ? 0xffffff : col)) { this.echoPick = i; playSound(this, 'switch'); }
      };
      pickBtn(-1, 'nothing', 0x6a6a7a, X + 40, Y + 284);
      vault.slice(0, 5).forEach((it, i) => pickBtn(i, itemName(echoOf(it, 0)), rarCol(echoOf(it, 0).rarity), X + 40 + ((i + 1) % 3) * 265, Y + 284 + Math.floor((i + 1) / 3) * 38));
    }
    (['normal', 'hard', 'hardcore'] as const).forEach((id, i) => {
      const d = DIFFICULTIES[id];
      if (u.button(X + 40 + i * 265, Y + 372, 250, 60, `[${i + 1}] ${d.name}`, true, d.color)) this.actions.push({ type: 'rebirth', difficulty: id, echo: this.echoPick });
      u.text(X + 165 + i * 265, Y + 446, `${d.blurb}`, 11, css(d.color), 0.5, 0.5);
      u.text(X + 165 + i * 265, Y + 464, `a life worth x${TRUE_FORM.difficulty[id]}`, 11, '#ffe89a', 0.5, 0.5);
    });
  }

  /** D51 — the altar: give one thing from this life to your true form. */
  private drawAltarMenu() {
    const u = this.hud, w = this.world, p = this.me, run = w.run;
    const CX = 420;
    const { X, Y } = this.menuPanel('ALTAR OF THE TRUE FORM', 0xffe89a, 760, 540, 'Each life that ascends may leave ONE thing with your true form, forever.', CX);
    let hover: Item | null = null;
    if (run.imprinted) {
      const rec = [...w.records].reverse().find((r) => r.seed === run.seed && r.outcome === 'ascended');
      u.text(CX, Y + 110, 'This life has given its gift:', 14, '#c8b8e0', 0.5, 0.5);
      u.text(CX, Y + 140, rec?.imprint ?? 'a treasure', 22, '#ffe89a', 0.5, 0.5);
    } else {
      u.text(CX, Y + 86, 'Choose carefully: it cannot be undone. You keep the thing itself; the true form keeps a perfect copy.', 12, '#ffffff', 0.5, 0.5);
      const slots: ['weapon' | 'offhand' | 'robe' | 'boots', string][] = [['weapon', 'hands'], ['offhand', 'second slot'], ['robe', 'robe'], ['boots', 'boots']];
      slots.forEach(([slot, label], i) => {
        const it = p[slot], x = X + 40 + (i % 2) * 350, y = Y + 106 + Math.floor(i / 2) * 44;
        if (u.button(x, y, 330, 38, it ? `[${i + 1}] ${itemName(it)}` : `[${i + 1}] ${label}: nothing`, !!it, it ? rarCol(it.rarity) : 0x4a4a5a)) this.actions.push({ type: 'imprint', from: slot, index: 0 });
        if (it && u.mx >= x && u.mx <= x + 330 && u.my >= y && u.my <= y + 38) hover = it;
      });
      u.text(X + 40, Y + 200, 'From your storage:', 12, '#c8b8e0');
      run.storage.slice(0, 8).forEach((it, i) => {
        const x = X + 40 + (i % 2) * 350, y = Y + 220 + Math.floor(i / 2) * 42;
        if (u.button(x, y, 330, 36, `     ${itemName(it)}`, true, rarCol(it.rarity))) this.actions.push({ type: 'imprint', from: 'storage', index: i });
        this.itemIcon(x + 30, y + 18, it, 2);
        if (u.mx >= x && u.mx <= x + 330 && u.my >= y && u.my <= y + 36) hover = it;
      });
      if (!run.storage.length) u.text(X + 60, Y + 226, '(empty)', 12, '#5a4a6a');
    }
    u.text(X + 40, Y + 400, `HELD BY YOUR TRUE FORM (${w.vault.length}):`, 12, '#ffe89a');
    if (!w.vault.length) u.text(X + 40, Y + 420, 'Nothing yet.', 12, '#7a6a90');
    w.vault.slice(-8).forEach((it, i) => {
      const x = X + 40 + (i % 2) * 350, y = Y + 420 + Math.floor(i / 2) * 18;
      u.text(x, y, itemName(it), 12, css(rarCol(it.rarity)));
      if (u.mx >= x && u.mx <= x + 330 && u.my >= y && u.my <= y + 18) hover = it;
    });
    u.text(CX, Y + 500, 'A new life may carry an echo of one of these (weaker, but yours from the first step).', 12, '#c8b8e0', 0.5, 0.5);
    if (hover) this.itemCard(W - 360, 130, 340, hover, 'A TREASURE');
  }

  /** How you look. Changes nothing about how you fight. */
  private drawMirrorMenu() {
    const u = this.hud, p = this.me, CX = 420;
    const { X, Y } = this.menuPanel('MIRROR', 0xa8d8f0, 600, 400, 'Change how you look. It costs nothing, and you can come back any time.', CX);
    const rows: [keyof PlayerLook, string, string][] = [
      ['hair', 'Hair', HAIR_STYLES[p.look.hair]], ['hairColor', 'Hair colour', HAIR_COLORS[p.look.hairColor].name], ['band', 'Headband', BAND_COLORS[p.look.band].name],
      ['skin', 'Skin', SKIN_TONES[p.look.skin].name], ['robe', 'Clothes', OUTFIT_COLORS[p.look.robe].name],
    ];
    rows.forEach(([part, label, value], i) => {
      const y = Y + 90 + i * 50;
      u.text(X + 40, y + 20, `[${i + 1}] ${label}`, 15, '#c8b8e0', 0, 0.5);
      if (u.button(X + 230, y, 44, 40, '◄', true, 0xa8d8f0)) this.actions.push(this.lookStep(part, -1));
      u.text(X + 400, y + 20, value, 16, '#ffffff', 0.5, 0.5);
      if (u.button(X + 526, y, 44, 40, '►', true, 0xa8d8f0)) this.actions.push(this.lookStep(part, 1));
    });
    if (p.robe) u.text(CX, Y + 350, 'The robe you are wearing covers your clothes.', 12, '#c8b8e0', 0.5, 0.5);
    u.panel(840, 200, 300, 320, 0xa8d8f0);
    u.image(990, 360, `${heroTextures(this, heroLook(p))}_0`, 6);
  }

  /** D10 — choose a piece of furniture for the spot in front of you. */
  private drawDecorateMenu() {
    const u = this.hud, p = this.me, n = FURNITURE_IDS.length;
    const full = this.world.run.house.length >= HOUSE.maxPieces;
    const { X, Y } = this.menuPanel('FURNISH YOUR HOUSE', 0x7fe0a0, 560, 150 + n * 40, full ? 'Your house is full. Take something away first.' : `You have ${p.gems} gems. Taking a piece away later gives back half.`);
    FURNITURE_IDS.forEach((id, i) => {
      const def = FURNITURE[id], y = Y + 80 + i * 40;
      if (u.button(X + 40, y, 480, 34, `[${(i + 1) % 10}] ${def.name}${def.rest ? ' (sleep in it to heal)' : ''}  —  ${def.price} gems`, !full && p.gems >= def.price, 0x7fe0a0)) this.actions.push({ type: 'place', id });
      u.image(X + 64, y + 17, `furn_${id}`, 1.1);
    });
  }

  private drawFurnitureMenu() {
    const u = this.hud, p = this.me;
    const prop = this.world.floor.props.find((q) => q.id === p.menu!.propId);
    const def = FURNITURE[prop?.look ?? ''];
    if (!def) return;
    const { X, Y } = this.menuPanel(def.name.toUpperCase(), 0x7fe0a0, 520, def.rest ? 250 : 190);
    if (u.button(X + 40, Y + 70, 440, 46, `[1] Take it away (+${Math.floor(def.price * HOUSE.refund)} gems)`, true, 0xe8c890)) this.actions.push({ type: 'removeFurniture' });
    if (def.rest && u.button(X + 40, Y + 130, 440, 46, p.hp < p.maxHp ? '[2] Sleep: wake fully healed' : '[2] Sleep (you are in perfect health)', true, 0x7fe0a0)) this.actions.push({ type: 'rest' });
  }

  private drawMinimap(time: number, dt: number) {
    const g = this.miniG, w = this.world, f = w.floor, p = this.me, u = this.hud;
    g.clear();
    this.miniImg?.setVisible(!this.paused);
    if (!this.miniImg || this.paused) return;
    this.exploreT -= dt;
    if (this.exploreT <= 0) { this.exploreT = 0.15; this.explore(); }
    const x0 = this.miniImg.x, y0 = this.miniImg.y, mk = this.miniK, k = mk / TILE;
    u.rect(x0 - 3, y0 - 3, f.w * mk + 6, f.h * mk + 6, 0x05030a, 0.7);
    u.frame(x0 - 3, y0 - 3, f.w * mk + 6, f.h * mk + 6, 0x4a2f66, 2);
    const seen = (x: number, y: number) => this.explored[Math.floor(y / TILE) * f.w + Math.floor(x / TILE)] === 1;
    const dot = (x: number, y: number, size: number, color: number) => g.fillStyle(color, 1).fillRect(x0 + x * k - size / 2, y0 + y * k - size / 2, size, size);
    for (const q of f.props) {
      if (q.kind === 'furnace' && seen(q.x, q.y)) dot(q.x, q.y, 4, 0xffb42e);
      else if (q.kind === 'chest' && !q.open && seen(q.x, q.y)) dot(q.x, q.y, 4, 0xffd23e);
      else if (q.kind === 'portal' && (q.open || seen(q.x, q.y + TILE))) dot(q.x, q.y + 30, 6, q.open ? 0x35d455 : 0x8a8a9a);
    }
    for (const kp of w.pickups) if (kp.keep) dot(kp.x, kp.y, 5, 0xffa23e);
    for (const e of w.enemies) if (seen(e.x, e.y)) dot(e.x, e.y, (e.bossRoom && ENEMIES[e.type].boss) || e.champion ? 6 : 3, e.champion ? 0xff9a2e : 0xff3b3b);
    if (Math.floor(time / 250) % 2) dot(p.x, p.y, 5, 0xffffff); else dot(p.x, p.y, 5, 0x5af0ff);
    const left = w.enemies.length;
    u.text(x0 + (f.w * mk) / 2, y0 + f.h * mk + 8, `Enemies left on this floor: ${left}`, 12, left ? '#ff8a8a' : '#35d455', 0.5, 0);
  }
}

