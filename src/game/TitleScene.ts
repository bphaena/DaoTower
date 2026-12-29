import { TEST_HOOKS } from './env';
import Phaser from 'phaser';
import { heroLook } from '../assets/hero';
import { createAssets, heroTextures, playSound, preloadAssets, unlockAudio } from '../assets/loader';
import { DIFFICULTIES, GEM_DENOMS, type DifficultyId } from '../data/balance';
import { SEGMENTS } from '../data/floors';
import { BAND_COLORS, HAIR_COLORS, HAIR_STYLES, LOOK_SIZES, OUTFIT_COLORS, SKIN_TONES } from '../data/looks';
import type { PlayerLook } from '../sim/types';
import { realmName } from '../sim/core';
import { addFeedbackButton, setFeedbackInfo } from './feedback';
import { RES } from './main';
import { closeAllScreens, domModal } from './dom';
import { openSaveBox } from './menus/saveMenu';
import { BUILT, CHANNEL, loadLook, loadSave, saveLook, storageLine } from './storage';
import { fitCamera, FONT } from './ui';

export const CONTROLS: [string, string][] = [
  ['W A S D', 'move'], ['Mouse', 'aim'], ['Left click', 'attack (hold: charge Sword Intent)'], ['Right click / F', 'kick'], ['R', 'recharge qi'],
  ['Shift', 'dash: you cannot be hurt mid-dash'], ['Space', 'parry: press just as a hit lands'], ['Q', 'switch weapon (empty slot = fists)'], ['1  2  3', 'eat or drink from your belt'], ['V', 'transform, once you are a true monster'], ['C', "your weapon's skill, if its parts carry one"], ['X', 'its second skill, if they carry two'],
  ['E', 'use / talk / pick up'], ['E, hands full', 'tap: into your pack  ·  hold: swap it in'], ['H', 'draw your weapon, or put it up'], ['Click, sheathed', 'use, or speak to, what you point at'], ['Left Alt', 'speak to one who fights you'], ['G', "use your robe's art, if it has one"], ['Esc / P / Tab', 'pause, and see all you carry and wear'], ['M', 'the map of the world'], ['N', 'sound on / off'],
  ['Z (hold)', 'awareness: stand still to see further'],
  ['T', 'swap between your two sets of X, C, V and G'], ['X  C  V  G', 'yours to change: pause, then SKILLS'],
  ['At your strain limit', 'press again as the ring closes'],
];

const IMPACT = 'Impact, "Arial Black", sans-serif';

export class TitleScene extends Phaser.Scene {
  constructor() { super('Title'); }
  preload() { preloadAssets(this); }

  create() {
    createAssets(this);
    fitCamera(this, RES);
    const cx = 640;
    this.cameras.main.setBackgroundColor('#0b0710');
    setFeedbackInfo(() => 'title screen');
    addFeedbackButton(this, 16, 14);
    // the beta and alpha links say so, so nobody mistakes them for the main game
    if (CHANNEL === 'beta') this.add.text(1264, 14, `BETA  test build\n${BUILT}`, { fontFamily: FONT, fontSize: '15px', color: '#ff5ad1', align: 'right' }).setOrigin(1, 0).setDepth(1000);
    if (CHANNEL === 'alpha') this.add.text(1264, 14, `ALPHA  unfinished work\n${BUILT}`, { fontFamily: FONT, fontSize: '15px', color: '#ff8a3d', align: 'right' }).setOrigin(1, 0).setDepth(1000);
    // gems drifting up, like sparks
    for (let i = 0; i < 36; i++) {
      const im = this.add.image(Phaser.Math.Between(0, 1280), Phaser.Math.Between(720, 1440), `gem_${i % GEM_DENOMS.length}`).setScale(Phaser.Math.Between(2, 5)).setAlpha(0.28);
      this.tweens.add({ targets: im, y: -40, angle: 180, duration: Phaser.Math.Between(6000, 12000), repeat: -1, delay: Phaser.Math.Between(0, 5000) });
    }
    // D6 — the name, as three stacked words
    const words = ['DAO!', 'SPIRIT!', 'TOWER!'];
    const colors = ['#ffd23e', '#ff3b1e', '#3aff7a'];
    words.forEach((wd, i) => {
      const t = this.add.text(cx, 70 + i * 92, wd, { fontFamily: IMPACT, fontSize: '96px', color: colors[i], stroke: '#0b0710', strokeThickness: 12 }).setOrigin(0.5);
      t.setShadow(6, 6, '#3a0a1c', 0, true, true);
      this.tweens.add({ targets: t, scale: 1.05, duration: 700, yoyo: true, repeat: -1, delay: i * 150, ease: 'Sine.inOut' });
    });
    const look: PlayerLook = loadLook();
    const heroKey = () => `${heroTextures(this, heroLook({ look, robe: null, boots: null }))}_0`;
    const titleHero = this.add.image(cx - 330, 190, heroKey()).setScale(6);
    this.add.image(cx + 330, 150, 'char_demonking_0').setScale(7).setFlipX(true);
    this.add.image(cx + 430, 230, 'char_lichking_0').setScale(6).setFlipX(true);

    const save = loadSave();
    const run = save.run;
    const menu = this.add.container(0, 0), pick = this.add.container(0, 0).setVisible(false), dress = this.add.container(0, 0).setVisible(false);
    let started = false;
    const start = (data: object) => { if (started || domModal()) return; closeAllScreens(); started = true; unlockAudio(); playSound(this, 'buy'); this.scene.start('Game', data); };
    const button = (into: Phaser.GameObjects.Container, x: number, y: number, w: number, h: number, label: string, color: number, fn: () => void, size = 30) => {
      const box = this.add.rectangle(x, y, w, h, 0x1c1228, 0.96).setStrokeStyle(3, color).setInteractive({ useHandCursor: true });
      const t = this.add.text(x, y, label, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
      box.on('pointerover', () => box.setFillStyle(0x3a2a52, 0.98));
      box.on('pointerout', () => box.setFillStyle(0x1c1228, 0.96));
      box.on('pointerdown', fn);
      into.add([box, t]);
      return box;
    };

    // --- first screen: continue / new game
    const showPick = () => { unlockAudio(); playSound(this, 'menu'); menu.setVisible(false); pick.setVisible(true); };
    let y = 372;
    if (run) {
      const p = run.players[0];
      const where = run.loc.kind === 'tower' ? SEGMENTS[run.run.order[run.loc.segment]].floors[run.loc.floor].title : run.loc.kind === 'heaven' ? 'The Heavenly Realm' : run.loc.kind === 'house' ? 'Your house' : 'The Overworld';
      button(menu, cx, y, 520, 64, '[ENTER]  CONTINUE', 0x35d455, () => start({ mode: 'continue' }));
      menu.add(this.add.text(cx, y + 48, `${DIFFICULTIES[run.run.difficulty].name}  ·  ${realmName(p.level)} (level ${p.level})  ·  ${where}  ·  year ${run.run.year}`, { fontFamily: FONT, fontSize: '14px', color: '#c8b8e0' }).setOrigin(0.5));
      this.input.keyboard?.on('keydown-ENTER', () => { if (menu.visible) start({ mode: 'continue' }); });
      y += 104;
    }
    button(menu, cx, y, 520, 64, run ? '[N]  NEW GAME' : '[ENTER]  NEW GAME', 0xffd23e, showPick);
    if (run) menu.add(this.add.text(cx, y + 48, 'Starting a new game replaces the journey above. Your finished lives and your true form are kept.', { fontFamily: FONT, fontSize: '13px', color: '#ff8a8a' }).setOrigin(0.5));
    else this.input.keyboard?.on('keydown-ENTER', () => { if (menu.visible) showPick(); });
    this.input.keyboard?.on('keydown-N', () => { if (menu.visible) showPick(); });
    // THE RUNE DOJO (the `rune-tower` branch; the owner, N156): one click from here, and no save is touched by it
    button(menu, cx, 556, 520, 40, '[R]  RUNE DOJO', 0xb48cff, () => start({ mode: 'dojo' }), 20);
    this.input.keyboard?.on('keydown-R', () => { if (menu.visible) start({ mode: 'dojo' }); });
    const asc = save.records.filter((r) => r.outcome === 'ascended').length, fallen = save.records.length - asc;
    if (save.records.length) menu.add(this.add.text(cx, 590, `Finished lives on this save:  ${asc} ascended,  ${fallen} fallen`, { fontFamily: FONT, fontSize: '15px', color: '#ffe89a' }).setOrigin(0.5));
    menu.add(this.add.text(cx, 640, CONTROLS.slice(0, 9).map(([k, v]) => `${k} ${v.split(':')[0].split('(')[0].trim()}`).join('    '), { fontFamily: FONT, fontSize: '12px', color: '#8878a0', align: 'center', wordWrap: { width: 1220 } }).setOrigin(0.5));
    // where the save is kept, said only when it is not where it should be (a private window)
    const kept = storageLine();
    menu.add(this.add.text(cx, 696, kept || 'Your game is saved in this browser as you play.  [F] makes a file of it.', { fontFamily: FONT, fontSize: '13px', color: kept ? '#ff8a8a' : '#8878a0' }).setOrigin(0.5));
    // YOUR SAVE: a file of it written out, or one brought in (src/game/menus/saveMenu.ts). What it changes is read again by starting this screen afresh.
    const saveBox = () => { if (!menu.visible || started) return; unlockAudio(); playSound(this, 'menu'); openSaveBox(this.game, { canImport: true, onChanged: () => this.scene.restart() }); };
    const sb = button(menu, 141, 73, 250, 34, '[F]  YOUR SAVE', 0xc9a23a, () => undefined, 16);
    sb.off('pointerdown'); sb.on('pointerup', saveBox); // (opened when the click is let go, so the box never sees half a click)
    this.input.keyboard?.on('keydown-F', saveBox);

    // --- second screen: the difficulty box (D41)
    pick.add(this.add.text(cx, 352, 'CHOOSE WHAT DEATH COSTS', { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5));
    pick.add(this.add.text(cx, 378, 'This is set for the whole journey and cannot be changed later.', { fontFamily: FONT, fontSize: '13px', color: '#c8b8e0' }).setOrigin(0.5));
    const ids: DifficultyId[] = ['normal', 'hard', 'hardcore'];
    const cardW = 372, gap = 18, x0 = cx - (ids.length * cardW + (ids.length - 1) * gap) / 2;
    // the world's seed (owner, 2026-12-18: "Seed picker for seeded runs"): leave it alone for a new world, or type one to play a world again
    let seedText = '', typing = false, typedAt = -1000;
    const seedLine = this.add.text(cx, 636, '', { fontFamily: FONT, fontSize: '15px', color: '#c8b8e0' }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    const showSeed = () => seedLine.setText(typing ? `World seed:  ${seedText}_     (type or paste numbers, then ENTER)` : seedText ? `World seed:  ${seedText}     [S] change` : 'World seed:  a new random world     [S] type a seed to play a world again').setColor(typing ? '#ffd23e' : '#c8b8e0');
    const setTyping = (on: boolean) => { typing = on; typedAt = this.time.now; showSeed(); };
    seedLine.on('pointerdown', () => { if (pick.visible) setTyping(!typing); });
    // (every seed the game itself gives a world can be typed: they run to ten digits. Before 2026-12-23 only nine could be, so a world's own seed,
    // read off the pause screen or copied with COPY SEED, could not always be played again)
    const SEED_MOST = 2147483646;
    const takeDigits = (s: string) => { for (const ch of s) if (ch >= '0' && ch <= '9') { const n = Number(seedText + ch); if (n <= SEED_MOST) seedText = String(n || ''); } showSeed(); };
    // a seed copied with COPY SEED is pasted here (Ctrl+V), in place of whatever was typed
    const onPaste = (ev: ClipboardEvent) => {
      const s = ev.clipboardData?.getData('text') ?? '';
      if (!pick.visible || !/[0-9]/.test(s)) return;
      if (!typing) setTyping(true);
      seedText = ''; takeDigits(s);
    };
    window.addEventListener('paste', onPaste);
    this.events.once('shutdown', () => window.removeEventListener('paste', onPaste));
    this.input.keyboard?.on('keydown', (ev: KeyboardEvent) => {
      if (!pick.visible) return;
      if (!typing) { if (ev.key === 's' || ev.key === 'S') setTyping(true); return; }
      if (ev.key >= '0' && ev.key <= '9') takeDigits(ev.key);
      else if (ev.key === 'Backspace') { seedText = seedText.slice(0, -1); showSeed(); }
      else if (ev.key === 'Enter' || ev.key === 'Escape' || ev.key === 's' || ev.key === 'S') setTyping(false);
    });
    showSeed();
    pick.add(seedLine);
    // --- third screen: how you look
    let chosen: DifficultyId = 'normal';
    let dressReady = false; // so the key press that chose the difficulty is not also read by this screen
    const go = (d: DifficultyId) => { if (!pick.visible || typing) return; chosen = d; playSound(this, 'menu'); pick.setVisible(false); dress.setVisible(true); dressReady = false; this.time.delayedCall(80, () => { dressReady = true; }); };
    const begin = () => { if (!dress.visible || !dressReady) return; saveLook(look); start({ mode: 'new', difficulty: chosen, look: { ...look }, seed: seedText ? Math.max(1, Math.min(2147483646, Number(seedText))) : undefined }); };
    dress.add(this.add.text(cx, 352, 'CHOOSE HOW YOU LOOK', { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5));
    dress.add(this.add.text(cx, 378, 'You can change this any time at the mirror in your house.', { fontFamily: FONT, fontSize: '13px', color: '#c8b8e0' }).setOrigin(0.5));
    dress.add(this.add.rectangle(cx + 250, 520, 220, 230, 0x140e20, 0.96).setStrokeStyle(3, 0x4a3a6a));
    const preview = this.add.image(cx + 250, 520, heroKey()).setScale(5);
    dress.add(preview);
    const parts: [keyof PlayerLook, string, (v: number) => string][] = [
      ['hair', 'Hair', (v) => HAIR_STYLES[v]], ['hairColor', 'Hair colour', (v) => HAIR_COLORS[v].name], ['band', 'Headband', (v) => BAND_COLORS[v].name],
      ['skin', 'Skin', (v) => SKIN_TONES[v].name], ['robe', 'Clothes', (v) => OUTFIT_COLORS[v].name],
    ];
    parts.forEach(([part, label, name], i) => {
      const yy = 420 + i * 46;
      const value = this.add.text(cx - 80, yy, name(look[part]), { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
      const turn = (by: number) => {
        if (!dress.visible || !dressReady) return;
        look[part] = (look[part] + by + LOOK_SIZES[part]) % LOOK_SIZES[part];
        value.setText(name(look[part])); preview.setTexture(heroKey()); titleHero.setTexture(heroKey()); playSound(this, 'switch');
      };
      dress.add([this.add.text(cx - 400, yy, `[${i + 1}] ${label}`, { fontFamily: FONT, fontSize: '16px', color: '#c8b8e0' }).setOrigin(0, 0.5), value]);
      button(dress, cx - 190, yy, 40, 36, '◄', 0xa8d8f0, () => turn(-1), 18);
      button(dress, cx + 30, yy, 40, 36, '►', 0xa8d8f0, () => turn(1), 18);
      this.input.keyboard?.on(`keydown-${['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'][i]}`, () => turn(1));
    });
    button(dress, cx, 668, 420, 50, '[ENTER]  BEGIN', 0x35d455, begin, 24);
    this.input.keyboard?.on('keydown-ENTER', begin);
    ids.forEach((id, i) => {
      const d = DIFFICULTIES[id], x = x0 + i * (cardW + gap), yy = 400, hex = '#' + d.color.toString(16).padStart(6, '0');
      const box = this.add.rectangle(x, yy, cardW, 220, 0x140e20, 0.96).setOrigin(0).setStrokeStyle(3, 0x4a3a6a).setInteractive({ useHandCursor: true });
      box.on('pointerover', () => box.setStrokeStyle(4, d.color).setFillStyle(0x221634, 0.98));
      box.on('pointerout', () => box.setStrokeStyle(3, 0x4a3a6a).setFillStyle(0x140e20, 0.96));
      box.on('pointerdown', () => go(id));
      pick.add([box,
        this.add.text(x + cardW / 2, yy + 34, `[${i + 1}] ${d.name}`, { fontFamily: IMPACT, fontSize: '40px', color: hex, stroke: '#0b0710', strokeThickness: 6 }).setOrigin(0.5),
        this.add.text(x + cardW / 2, yy + 78, d.blurb, { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5),
        this.add.text(x + cardW / 2, yy + 150, d.detail.join('\n'), { fontFamily: FONT, fontSize: '14px', color: '#c8b8e0', align: 'center', lineSpacing: 5 }).setOrigin(0.5),
      ]);
      this.input.keyboard?.on(`keydown-${['ONE', 'TWO', 'THREE'][i]}`, () => { if (pick.visible) go(id); });
    });
    const back = this.add.text(cx, 676, '[ESC]  back', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#2ee6d6' }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    const goBack = () => { pick.setVisible(false); menu.setVisible(true); };
    back.on('pointerdown', goBack);
    this.input.keyboard?.on('keydown-ESC', () => { if (typing || this.time.now - typedAt < 80) return; if (dress.visible) { dress.setVisible(false); pick.setVisible(true); } else if (pick.visible) goBack(); });
    pick.add(back);

    // for the automated browser check
    const hook = (window as unknown as { __dst: Record<string, unknown> }).__dst;
    hook.scene = () => 'title';
    if (TEST_HOOKS) hook.start = (mode: 'new' | 'continue', difficulty: DifficultyId = 'normal', startLook?: PlayerLook) => { const m = this.game.scene; m.stop('End'); m.stop('Title'); m.start('Game', { mode, difficulty, look: startLook }); };
  }
}
