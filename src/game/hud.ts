// THE HUD: what is drawn over the world. The bars, the weapons in the corner, the map and the lines under it, the
// banner, the prompt, the pointers at the screen's edge, and whichever menu is open. It is given the scene as a HudHost
// (as the menus are given a MenuHost) and only draws. Moved out of GameScene.ts as it was (handoff task 29, 2026-12-21).

import type Phaser from 'phaser';
import { playSound } from '../assets/loader';
import { ARMOR_BASES, ARMOR_TUNING, ARTS } from '../data/armor';
import { DASH, DIFFICULTIES, KILL_REWARD, PARRY, SPARES, TILE, UNARMED } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { THEMES, TILESETS } from '../data/floors';
import { GEAR_TUNING, WEAPON_BASES } from '../data/weapons';
import { HIDEOUT } from '../data/areas';
import { MASTERY, SKILLS } from '../data/mastery';
import { realmName, unarmedMult, xpToNext } from '../sim/core';
import { effectiveStats, gearName, wornStats } from '../sim/gear';
import { T_PATH } from '../sim/map';
import { shade } from '../assets/draw';
import { brokenWords, battleLine, sparLine, meetLine, dateWords, affinityLevel, chargesLeft, skillCharges, profAlong, profLevel, keyOf, restOf, skillsOf, heldFor, allSegmentsCleared, areaAt, areaHint, deathRule, hideoutOf, peaceGround, questAreas, braziersLit, trialOf, formCooldownOf, cheatsOn } from '../sim/sim';
import { T_BOSS, T_LOW, T_POOL, T_SOLID, T_WALL, type Bind, type Player } from '../sim/types';
import { css, wrapText } from './ui';
import { drawRuneHud } from './runeHud';
import { drawLandMap } from './landMap';
import { drawFurnaceMenu } from './menus/furnaceMenu';
import { drawWayMenu } from './menus/wayMenu';
import { drawMarkMenu } from './menus/markMenu';
import { sameTarget } from './hands';
import { drawCarriageMenu, drawInnMenu, drawMeetMenu, drawRoadMenu, drawWaystoneMenu } from './menus/travelMenus';
import { inFurnace as inFurnaceOf } from '../sim/interact';
import { drawAltarMenu, drawAscendMenu, drawRebirthMenu, drawSteleMenu } from './menus/heavenMenus';
import { H, rarCol, W, type Img, type MenuHost } from './menus/host';
import { drawMirrorMenu } from './menus/houseMenus';
import { drawDecorateMenu, drawFurnitureMenu, drawPlotMenu } from './menus/householdMenus';
import { cardHeight, itemCard, partPips } from './menus/itemCard';
import { drawPause } from './menus/pauseMenu';
import { RESOURCES } from '../data/resources';
import { BUFFS, THINGS, type BuffKind } from '../data/recipes';
import { drawCraftMenu } from './menus/craftMenu';
import { FORMS } from '../data/blood';
import { BINDS, SKILL_TABLE, STRAIN } from '../data/skilltable';
import { baseStrain, nextPush, strainWarning, tolerance } from '../sim/strain';
import { scenarioOf } from '../sim/testroom';
import { enemyElementWords, landElementLine } from '../sim/elements';
import { drawSmithMenu } from './menus/smithMenu';
import { drawWorldMap } from './menus/worldMapMenu';
import { drawHealerMenu, drawShopMenu, drawStorageMenu, drawTowerMenu } from './menus/townMenus';
import { drawCampMenu } from './menus/campMenu';
import { drawHallMenu } from './menus/hallMenu';
import { drawTalkMenu } from './menus/talkBox';
import { drawHeldMenu, drawParleyMenu } from './menus/parleyMenu';
import { drawFallen } from './menus/brokenBox';
import { drawPreludeMenu } from './menus/preludeMenu';
import { drawFoundMenu } from './menus/foundMenu';
import { drawMarketMenu } from './menus/marketMenu';

/** What the HUD needs from the scene, besides what every menu needs. */
export type HudHost = MenuHost & {
  /** what E, and a click with the weapon put up, would use this frame (src/game/hands.ts) */
  readonly hands: import('./hands').Hands;
  /** the message across the middle of the screen, and the seconds it has left */
  banner: { text: string; sub: string; t: number; color: string; news?: string; alert?: string };
  say(text: string, sub: string, color: string, seconds: number): void;
  /** what this floor hides, told under the map */
  hidden: { text: string; color: string }[];
  /** how much more of the world the view shows (1 = as normal) */
  readonly aware: number;
  /** shows "saved" for a moment */
  savedT: number;
  readonly saveFailed: boolean;
  /** seconds left of the 'you have the vault key' note */
  keyNote: number;
  /** short lines for the notice lane, the oldest first, each with the seconds it has left once it is shown */
  notices: { text: string; color: string; t: number }[];
  bossFound: boolean;
  // the map: its picture, how big a tile is on it, what is drawn over it, and which tiles have been seen
  readonly miniTex?: Phaser.Textures.CanvasTexture;
  readonly miniImg?: Img;
  readonly miniK: number;
  readonly miniG: Phaser.GameObjects.Graphics;
  readonly explored: Uint8Array;
  exploreT: number;
};

/**
 * THE NOTICE LANE: short lines that belong to no spot in the world (a new page in the wiki, a place put on your map).
 * They stand just over the prompt at the bottom of the screen, each on a dark plate of its own, `rows` at a time, the
 * newer over the older; the rest wait their turn. Until the review of piece 5 such a line rose from the player's head,
 * straight into the banner's big words and over the names of buildings. The lane keeps clear of every other word of
 * the HUD (the banner ends at y 276, the words of a death at 380, "AT YOUR LIMIT" at 455; the prompt begins at 559;
 * the card of a thing on the ground ends at x 364) and of the player, who is never this low on the screen; and the
 * plate keeps a line readable over whatever of the world lies under it.
 */
export const NOTICES = { y: 534, step: 20, rows: 2, show: 2.6, hurry: 1.6, most: 8, size: 13, width: 500 };

/** The longest line under a banner, in letters, before it is split in two (about 12 px a letter at 20 px: 58 fit between x 290 and 990). */
const BANNER_LINE = 58;

/** What the screen calls the key of each kind of press. */
const KEY_NAMES: Record<string, string> = { fire: 'ATTACK', kick: 'KICK', dash: 'SHIFT', parry: 'SPACE', skill: 'C', art: 'G' };
/** The key a weapon's nth skill is on in the set that is up ('-' if on none). */
export const skillKeyOf = (p: Player, n: number): string => keyOf(p, `skill${n + 1}` as Bind) ?? '-';

/** Whichever menu is open. */
function drawMenu(m: HudHost, time: number, dt: number) {
  switch (m.me.menu?.kind) {
    case 'furnace': drawFurnaceMenu(m, time, dt); break;
    case 'healer': drawHealerMenu(m); break;
    case 'shop': case 'merchant': drawShopMenu(m); break;
    case 'smith': drawSmithMenu(m); break;
    case 'craft': drawCraftMenu(m); break;
    case 'storage': drawStorageMenu(m); break;
    case 'tower': drawTowerMenu(m); break;
    case 'ascend': drawAscendMenu(m); break;
    case 'way': drawWayMenu(m); break;
    case 'mark': drawMarkMenu(m); break;
    case 'waystone': drawWaystoneMenu(m); break;
    case 'road': drawRoadMenu(m); break;
    case 'meet': drawMeetMenu(m); break;
    case 'inn': drawInnMenu(m); break;
    case 'market': drawMarketMenu(m); break;
    case 'hall': drawHallMenu(m); break;
    case 'talk': drawTalkMenu(m); break;
    case 'parley': drawParleyMenu(m); break;
    case 'held': drawHeldMenu(m); break;
    case 'prelude': drawPreludeMenu(m); break;
    case 'camp': drawCampMenu(m); break;
    case 'found': drawFoundMenu(m); break;
    case 'carriage': drawCarriageMenu(m); break;
    case 'stele': drawSteleMenu(m); break;
    case 'rebirth': drawRebirthMenu(m); break;
    case 'decorate': drawDecorateMenu(m); break;
    case 'furniture': drawFurnitureMenu(m); break;
    case 'plot': drawPlotMenu(m); break;
    case 'mirror': drawMirrorMenu(m); break;
    case 'altar': drawAltarMenu(m); break;
    case 'worldMap': drawWorldMap(m); break;
  }
}

export function drawHud(m: HudHost, time: number, dt: number) {
  const u = m.hud, w = m.world, p = m.me, f = w.floor;
  const st = p.weapon ? effectiveStats(p.weapon) : null;
  const light = f.def.kind === 'heaven'; // pale background: use darker words
  const dim = light ? '#4a4a6a' : '#c8b8e0';
  u.begin();
  if (m.paused) { drawMinimap(m, time, dt); drawPause(m); u.end(); return; }
  // the slot machine takes the whole screen: nothing of the HUD shows through it (the map is a picture of its own with
  // its marks drawn over it, both shown and hidden by drawMinimap; it is not called here, so they are hidden here. Owner, 2026-12-22:
  // "The map isn't disappearing when I open the furnace")
  if (p.menu?.kind === 'furnace' && inFurnaceOf(p)) { m.miniG.clear(); m.miniImg?.setVisible(false); drawFurnaceMenu(m, time, dt); u.end(); return; }

  if (p.hp < 30 && !p.dead) u.frame(4, 4, W - 8, H - 8, 0xff3b3b, 8, 0.25 + Math.sin(time / 150) * 0.2);

  // a menu is open: it has the screen to itself. The HUD's words are drawn over every shape, so they showed through a
  // menu's panel and lay over its own words (owner, 2026-12-22: "text sometimes overlap making them unreadable"). The
  // red frame of low health above still shows, and the clocks of what is hidden run on.
  // (fallen on the land: the dark screen that tells it has the screen to itself. src/sim/fall.ts)
  if (w.fallen) { m.miniG.clear(); m.miniImg?.setVisible(false); drawFallen(m); u.end(); return; }
  if (p.menu) {
    m.miniG.clear(); m.miniImg?.setVisible(false);
    if (m.banner.t > 0) m.banner.t -= dt;
    if (m.savedT > 0) m.savedT -= dt;
    drawMenu(m, time, dt);
    u.end();
    return;
  }

  // (a rune world has a HUD of its own: src/game/runeHud.ts. The Tower's map is still drawn; the dojo has none)
  if (w.rune) { if (w.loc.kind === 'test') { m.miniG.clear(); m.miniImg?.setVisible(false); } else drawMinimap(m, time, dt); drawRuneHud(m, time, dt); u.end(); return; }

  // health, cultivation, gems, momentum
  u.bar(24, 24, 280, 22, p.hp / p.maxHp, p.hp < 30 ? 0xff3b3b : 0x35d455);
  u.text(164, 35, `HP ${Math.ceil(p.hp)} / ${p.maxHp}`, 16, '#ffffff', 0.5, 0.5);
  u.bar(24, 54, 280, 8, p.xp / xpToNext(p.level), 0xffe89a);
  if (!w.cheats.calm) {
    // strain: everything you do fills it, it empties by itself, and the two pips are your pushes past its end
    const tol = tolerance(p), over = p.strain > tol + 1e-6, near = p.strain > tol * 0.75;
    u.bar(320, 24, 200, 14, Math.min(1, p.strain / tol), over ? 0xff3b3b : near ? 0xffa23e : 0x9a7aff);
    // the slow kind, weariness, sits at the bottom of the bar in a deeper shade; what stands above it is the sudden kind
    if (p.linger > 0.5) u.rect(320, 24, Math.min(200, (200 * Math.min(p.linger, p.strain)) / tol), 14, over ? 0x9a2a2a : near ? 0xb06a1e : 0x5a3ab8);
    // the part of the bar your passives hold: it never empties below this
    const held = baseStrain(p);
    if (held > 0) { u.rect(320, 24, Math.min(200, (200 * held) / tol), 14, 0x3a2a5a, 0.85); u.rect(320 + Math.min(199, (200 * held) / tol), 24, 1, 14, 0xffffff, 0.7); }
    u.text(420, 31, `STRAIN ${Math.round(p.strain)} / ${tol}`, 11, '#ffffff', 0.5, 0.5);
    for (let i = 0; i < STRAIN.pushes; i++) u.rect(528 + i * 14, 24, 10, 14, i < p.pushes ? 0xffd23e : 0x3a2a4a);
    // which set of binds is up (T swaps: the second is the low strain set)
    u.text(564, 31, `[${BINDS.swapKey}] ${BINDS.sets[p.binds.set] ?? ''}`, 11, p.binds.set ? '#8ad8ff' : '#ffb060', 0, 0.5);
    const next = nextPush(p);
    if (next !== 'ring') u.text(320, 42, next === 'faint' ? 'next push: you FAINT' : next === 'health' ? 'next push: HALF YOUR HEALTH' : 'next push: DEATH', 11, '#ff5a5a');
    else if (p.pushes < STRAIN.pushes) u.text(320, 42, 'pushes return when strain is back to nothing', 11, dim);
  }
  u.text(24, 68, `${realmName(p.level)}  ·  level ${p.level}`, 14, '#ffe89a');
  // (BROKEN after a fall on the land: how long is left of it. src/sim/broken.ts)
  // (under the strain bar's own lines: beside the realm it lay over a long realm's name)
  if (brokenWords(w)) { const t = u.text(320, 58, `BROKEN  ·  whole in ${brokenWords(w)}`, 13, '#ff8a7a'); u.rect(314, 56, t.width + 12, 18, 0x0b0710, 0.7); }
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
  if (p.boon > 0) { u.text(24, ly, `True form: +${Math.round(p.boon * 100)}% strain tolerance`, 12, '#ffe89a'); ly += 20; }
  if (p.boostStacks > 0) {
    u.text(24, ly, `MOMENTUM x${p.boostStacks}  +speed +attack`, 14, '#5af0ff'); // (short: it ends before x 290, where a banner's big letters begin)
    u.bar(24, ly + 22, 200, 4, p.boostT / KILL_REWARD.boostTime, 0x5af0ff);
    ly += 44;
  }
  if (p.parryMult > PARRY.chainStart) {
    u.text(24, ly, `PARRY CHAIN x${p.parryMult.toFixed(1)}  your parries hit back harder`, 14, '#ffffff');
    u.bar(24, ly + 22, 200, 4, p.parryChainT / PARRY.chainTime, 0xffffff);
    ly += 44;
  }
  const testing = cheatsOn(w);
  if (testing.length) { u.text(24, ly, `TESTING: ${testing.join(' + ')}`, 12, '#ff5ad8'); ly += 20; }
  // the test room: what this scenario is for
  const scene = scenarioOf(w);
  if (scene) { u.text(24, ly, `TEST ROOM: ${scene.name}`, 12, '#ff5ad8'); ly += 17; for (const line of scene.lines) { u.text(24, ly, `· ${line}`, 11, '#f0c8f0'); ly += 15; } ly += 4; }
  if (p.slowT > 0) { u.text(24, ly, `SLOWED ${p.slowT.toFixed(1)}s`, 14, '#9ab4ff'); ly += 20; }
  if (p.weakT > 0) { u.text(24, ly, `WEAKENED ${p.weakT.toFixed(1)}s — your hits do less`, 14, '#d0a0ff'); ly += 20; }
  if (m.saveFailed) u.text(24, ly, 'This browser will not let the game save (private window?)', 12, '#ff8a8a');

  // where you are, and what to do
  const diff = DIFFICULTIES[w.run.difficulty];
  // THE RIGHT-HAND COLUMN IS ONE STACK (Reset Pass 1, piece 1A; the owner, archive N153: "objective lines overlapping the
  // corner minimap"): each line stands under the last, a long one is fitted or wrapped, and the small map hangs under
  // whatever came out (`mapTop`). No line of it has a place of its own to run into another from.
  let ry = 16;
  u.fit(W - 24, ry, f.def.title, 16, light ? '#3a3a5a' : '#ffffff', COLUMN, 1, 0, 12); ry += 22;
  // the date, by the world's clock (it stands still in the test room and the Heavenly Realm, which are outside the world)
  u.text(W - 24, ry, w.test || w.loc.kind === 'heaven' ? diff.name : `${dateWords(w.overworld.day)}  ·  ${diff.name}`, 12, css(diff.color), 1, 0); ry += 18;
  const isFight = f.def.kind === 'fight';
  const done = f.objectiveDone && isFight;
  const roomLeft = w.enemies.filter((e) => e.bossRoom).length;
  // (a host in the streets: a place's own line of what it is good for would not be true)
  const goal = w.battle?.camp ? 'SOLDIERS ARE IN YOUR CAMP: break them, and keep the fire' : w.battle ? 'A HOST IS IN THE STREETS: break it, and keep the square'
    : !isFight ? f.def.objective
    : done ? (f.def.final ? (allSegmentsCleared(w) ? 'The tower is conquered. Step into the light at the far wall' : 'The ruler has fallen. The way home is at the far wall') : 'Chamber cleared! The way up is at its far wall ▲')
    : f.bossAwake ? `Clear the SEALED CHAMBER — ${roomLeft} left in there`
    : f.def.final ? f.def.objective
    : m.bossFound ? 'Clear the SEALED CHAMBER (marked on the map) to open the way up'
    : f.def.objective;
  for (const row of wrapText(goal, COLUMN / (13 * 0.6)).slice(0, 3)) { u.text(W - 24, ry, row, 13, done ? '#35d455' : light ? '#6a5a1c' : '#ffd23e', 1, 0); ry += 18; }
  if (isFight && f.areas.length) {
    // the area you are standing in and what to do there; otherwise how the floor stands
    const here = areaAt(w, p.x, p.y), cleared = questAreas(f).filter((a) => a.state === 'cleared').length;
    // a floor that hides a market says so, but not where
    // (Owner, 2026-12-19: never saw one. The hint used to sit at the end of a line that was often showing something else; now it has a line of its own under the map, and says when you are close.)
    const hide = hideoutOf(f), nearHide = !!hide && Math.hypot(hide.x - p.x, hide.y - p.y) < HIDEOUT.smellNear * TILE;
    const smoke = !hide ? '' : hide.state === 'untouched' ? (nearHide ? 'The forge smoke is strong here: the hidden market is close' : 'Forge smoke on the air: a market is hidden on this floor') : `The ${hide.name} is on your map`;
    // and so does a floor with a puzzle room
    const room = trialOf(f), lit = braziersLit(f);
    const seal = !room || room.state === 'cleared' ? ''
      : room.state === 'untouched' ? (lit && lit.lit > 0 ? `Braziers lit: ${lit.lit} of ${lit.of}` : 'A cold draught: something on this floor is sealed away')
      : room.trial?.solved ? `The ${room.name} stands open` : lit ? `Braziers lit: ${lit.lit} of ${lit.of}` : `The ${room.name} is still sealed`;
    m.hidden = [smoke ? { text: smoke, color: nearHide && hide!.state === 'untouched' ? '#ffffff' : '#ffd23e' } : null, seal ? { text: seal, color: '#b48cff' } : null].filter((q): q is { text: string; color: string } => !!q);
    const twist = THEMES[f.def.theme].twistLine;
    if (m.keyNote > 0) m.keyNote -= dt;
    const line = here ? `${here.name}: ${areaHint(w, here)}`
      : f.keys > 0 ? 'You hold the VAULT KEY. The vault is marked on your map'
      : f.time < 14 && twist ? twist
      : f.time < 28 && landElementLine(f.def.theme) ? landElementLine(f.def.theme)
      : `Areas cleared: ${cleared} of ${questAreas(f).length}`;
    u.fit(W - 24, ry, line, 12, here?.state === 'cleared' ? '#35d455' : f.keys > 0 && !here ? '#ffffff' : light ? '#3a3a5a' : '#c8c0e0', COLUMN, 1, 0); ry += 18;
  }
  mapTop = Math.max(MAP_TOP, ry);
  if (m.savedT > 0) { m.savedT -= dt; u.text(W - 24, H - 20, 'saved', 12, '#35d455', 1, 0.5, Math.min(1, m.savedT)); }
  drawMinimap(m, time, dt);

  // weapons: the one in your hands, and the one in your other slot. Put up in a settlement, it says so (src/sim/reach.ts)
  if (p.sheathed) u.text(24, H - 156, 'SHEATHED  ·  [H] DRAWS', 12, '#9be28a');
  else if (peaceGround(w) && !p.dead) u.text(24, H - 156, 'DRAWN  ·  [H] PUTS UP', 12, '#ff9a7a');
  const look = m.gearLook(p.weapon);
  const charge = p.weapon ? WEAPON_BASES[p.weapon.baseId].charge : undefined;
  u.image(60, H - 92, look.key, p.weapon ? 5 : 3, look.tint);
  u.text(110, H - 122, gearName(p.weapon), 18, p.weapon ? css(rarCol(p.weapon.rarity)) : '#f0c8a0');
  if (p.weapon) partPips(m, 112, H - 130, p.weapon);
  if (!p.weapon) u.text(110, H - 98, `bare hands  ·  ${Math.round(UNARMED.fists.damage * unarmedMult(p))} a punch`, 16, '#ffffff');
  else if (st!.melee) {
    const swing = WEAPON_BASES[p.weapon.baseId].melee!; // (not called m: here that is the scene)
    u.text(110, H - 98, swing.root ? 'one press, one swing' : p.flurryT > 0 ? `hold to cut  ·  no strain ${Math.ceil(p.flurryT)}s` : 'hold to cut', 16, '#ffffff');
  }
  else u.text(110, H - 98, p.reloadT > 0 ? (p.drawing ? 'DRAWING QI FROM THE AIR...' : 'RECHARGING...') : `${p.weapon.mag} / ${p.weapon.reserve} qi`, p.reloadT > 0 ? 18 : 26, p.weapon.mag === 0 ? '#ff5a5a' : '#ffffff');
  if (charge && p.reloadT <= 0) u.text(270, H - 92, p.charge > 0 ? (p.charge >= charge.time ? 'FULL — RELEASE!' : 'CHARGING...') : 'hold to charge', 12, p.charge >= charge.time ? '#ffffff' : '#a8c8ff');
  if (p.weapon) {
    // practice with this kind of weapon, the bond with this one, and the skills its parts carry
    const pl = profLevel(p, p.weapon.baseId);
    u.text(450, H - 88, `proficiency ${pl}  ·  bond ${affinityLevel(p, p.weapon)}`, 12, '#ffd23e');
    u.bar(620, H - 84, 60, 4, profAlong(p, p.weapon.baseId), 0xffd23e);
    // (each on its key, with its rest)
    const have = skillsOf(p, p.weapon);
    let sx = 450;
    have.slice(0, 3).forEach((s, i) => {
      const d = SKILLS[s.id], rest = p.skillRest[s.id] ?? 0, name = (have.length > 1 ? d.short ?? d.name : d.name);
      // (a skill you have twice over has charges: "1/2" is one ready of two; it is READY while any is)
      const of = skillCharges(p, p.weapon, s.id), left = chargesLeft(p, p.weapon, s.id);
      const text = `[${skillKeyOf(p, i)}] ${name}${of > 1 ? ` ${left}/${of}` : ''}  ${left > 0 ? 'READY' : (rest < 1 ? rest.toFixed(1) : Math.ceil(rest)) + 's'}`;
      u.text(sx, H - 72, text, 12, left > 0 ? '#ffffff' : '#7a6a90');
      sx += text.length * 7.3 + 18;
    });
    // (none yet: what the weapon gives that you do not know it well enough for, and when your own practice opens the kind's skill)
    if (!have.length) {
      const nm = (id: string) => SKILLS[id].short ?? SKILLS[id].name;
      const bits = heldFor(p, p.weapon).map((b) => (b.state === 'locked' ? `${nm(b.id)} needs bond ${b.bond}, proficiency ${b.prof}` : b.state === 'later' ? `${nm(b.id)} at proficiency ${b.prof}` : nm(b.id)));
      u.fit(450, H - 72, `no skill yet:  ${bits.join('  ·  ') || 'none on this weapon'}`, 12, dim, 620); // (it ends before the belt, bottom right)
    }
    u.text(24, H - 62, st!.broken ? 'BROKEN! half damage' : 'DURABILITY', 12, st!.broken ? '#ff5a5a' : dim);
    u.bar(170, H - 58, 150, 6, p.weapon.durability / GEAR_TUNING.maxDurability, p.weapon.durability < 25 ? 0xff3b3b : 0xc8c8d0);
  }
  if (p.offhand) {
    const sl = m.gearLook(p.offhand);
    u.image(42, H - 28, sl.key, 3, sl.tint);
    u.text(74, H - 36, `[Q] ${gearName(p.offhand)}${effectiveStats(p.offhand).melee ? '' : `  ${p.offhand.mag}/${p.offhand.reserve}`}`, 13, css(rarCol(p.offhand.rarity)));
  } else u.text(24, H - 36, p.weapon ? '[Q] second slot: empty (your fists)' : '[Q] second slot: empty', 12, light ? '#6a6a8a' : '#9a8ab0');

  // dash, parry, kick
  const pip = (x: number, label: string, cd: number, max: number, color: number) => {
    const readyNow = cd <= 0;
    u.bar(x, H - 30, 110, 8, readyNow || max <= 0 ? 1 : Math.max(0, 1 - cd / max), readyNow ? color : 0x6a6a7a);
    u.text(x + 55, H - 46, label, 12, readyNow ? css(color) : '#7a6a90', 0.5, 0.5);
  };
  const twoDash = worn.bootsArt === 'windstep';
  pip(450, twoDash ? `SHIFT  dash x${p.dashN}` : 'SHIFT  dash', p.dashN > 0 ? 0 : p.dashCd, restOf(p, 'dash') * (twoDash ? ARMOR_TUNING.windstepRecharge : 1), 0x5af0ff);
  if (worn.robeArt) { const art = ARTS[worn.robeArt]; pip(855, `${keyOf(p, 'art') ?? '-'}  ${art.name}`, p.artCd, restOf(p, `art:${art.id}`, art.cooldown ?? 10), art.color); }
  pip(585, 'SPACE  parry', p.parryCd, restOf(p, 'parry'), 0xffffff);
  pip(720, 'RIGHT CLICK  kick', p.kickCd, restOf(p, 'kick'), 0xffb42e);
  if (p.form) { const d = FORMS[p.form]; pip(975, p.formT > 0 ? `${d.form}  ${Math.ceil(p.formT)}s` : `${keyOf(p, 'form') ?? '-'}  ${d.form}`, p.formT > 0 ? 0 : p.formCd, formCooldownOf(p), d.color); }
  // the belt: what keys 1, 2 and 3 will eat, and how many are left
  p.belt.forEach((id, i) => {
    const x = 1090 + i * 58, y = H - 86, n = id ? p.pack[id] ?? 0 : 0;
    u.rect(x, y, 50, 50, 0x120a1c, 0.85); u.rect(x, y + 48, 50, 2, id && n ? THINGS[id].color : 0x4a3a5a);
    u.text(x + 4, y + 2, `${i + 1}`, 11, '#c8b8e0');
    if (!id) return;
    u.image(x + 25, y + 26, `res_${id}`, 2.5).setAlpha(n ? (p.beltCd > 0 ? 0.5 : 1) : 0.25);
    u.text(x + 46, y + 36, `${n}`, 12, n ? '#ffffff' : '#7a6a90', 1);
  });
  (Object.keys(p.buffs) as BuffKind[]).filter((k) => p.buffs[k] > 0).forEach((k, i) => u.text(1262, H - 106 - i * 16, `${BUFFS[k].name}  ${Math.ceil(p.buffs[k])}s`, 12, css(BUFFS[k].color), 1));

  // guardian health
  const boss = f.bossAwake ? w.enemies.find((e) => e.bossRoom && ENEMIES[e.type].boss) : undefined;
  if (boss) {
    const def = ENEMIES[boss.type];
    u.bar(340, 84, 600, 14, boss.hp / boss.maxHp, def.color);
    const bossEl = enemyElementWords(boss.type);
    u.text(640, 102, def.name + (bossEl ? `  ·  ${bossEl}` : '') + (boss.stunT > 0 ? '  — STUNNED' : boss.phase === 2 ? '  — ENRAGED' : ''), 16, boss.stunT > 0 ? '#8ad8ff' : '#ffffff', 0.5, 0);
  }

  // what E would do here, and the card of a weapon, a robe or boots you are standing on (drawn with the prompt, below)
  const target = m.hands.e, clicks = m.hands.click;
  const onGround = target?.pickupId !== undefined ? w.pickups.find((k) => k.id === target.pickupId) : undefined;
  const found = onGround?.armor ?? onGround?.gear;
  // on the left (owner, 2026-12-21), clear of the map: it stands just above the prompt (a long "swap your ... for the ..."
  // reaches under it), so a shorter card leaves more room for the lines under your health
  const card = found ? { x: 24, y: H - 166 - cardHeight(found, 340), w: 340, h: cardHeight(found, 340) } : null;

  // pointers to things off screen (one that would stand on the card stands at its right edge)
  if (!p.menu) drawArrows(m, card);

  // the prompt (a menu, when one is open, was drawn above in the HUD's place)
  // (with the weapon put up, a click is E on what the pointer is over: when that is not what E would use, it is named over the prompt)
  if (clicks && !sameTarget(clicks, target)) u.fit(640, H - 176, `[CLICK] ${clicks.label}`, 15, '#9be28a', 660, 0.5, 0.5, 11);
  if (target) {
    u.fit(640, H - 150, `${clicks && sameTarget(clicks, target) ? '[E] or [CLICK]' : '[E]'} ${target.label}`, target.pickupId !== undefined ? 16 : 22, '#ffffff', 700, 0.5, 0.5, 12);
    // what it is for, or what you would be leaving behind, in a smaller line under the prompt
    if (target.note) u.fit(640, H - 124, target.note, 15, '#ffe89a', 660, 0.5, 0.5, 11); // (it stays clear of the weapon's name, bottom left)
    if (target.note2) u.fit(640, H - 106, target.note2, 12, '#e8c890', 660, 0.5, 0.5, 10);
    // E is down on a weapon with both hands full: the bar fills, and when it is full the weapon is swapped into your hand
    if (p.holdE) { u.bar(540, H - 108, 200, 6, Math.min(1, p.holdE.t / SPARES.hold), 0xffd23e); u.text(640, H - 94, 'keep holding to swap  ·  let go to pack it', 11, '#c8b8e0', 0.5, 0.5); }
    // standing on a weapon, a robe or boots: show what it is, so you can compare before swapping
    if (found && card) itemCard(m, card.x, card.y, card.w, found, 'ON THE GROUND');
  }

  // strain: a ring to meet, a body that has given way, or a limit you are leaning on
  const warn = strainWarning(p);
  if (p.dead || p.menu) { /* nothing */ }
  else if (warn) {
    u.rect(340, 236, 600, 78, 0x1a0a10, 0.8); u.frame(340, 236, 600, 78, 0xff3b3b, 2, 0.6 + Math.sin(time / 90) * 0.3);
    u.text(640, 256, warn.title, 26, '#ff5a5a', 0.5, 0.5);
    u.text(640, 284, warn.text, 14, '#ffffff', 0.5, 0.5);
    u.bar(540, 300, 200, 5, p.stunT / STRAIN.stun, 0xff5a5a);
  } else if (p.push) {
    const row = SKILL_TABLE[p.push.row];
    u.text(640, 250, 'PUSH BEYOND', 30, '#ffd23e', 0.5, 0.5);
    const skillKey = row.key === 'skill' ? skillKeyOf(p, skillsOf(p, p.weapon).findIndex((s) => `skill:${s.id}` === p.push!.row)) : row.key === 'art' ? keyOf(p, 'art') ?? undefined : undefined;
    u.text(640, 280, `press ${skillKey ?? KEY_NAMES[row.key]} again as the ring closes${p.push.rings > 1 ? `  ·  ${p.push.ring} of ${p.push.rings}` : ''}`, 15, '#ffffff', 0.5, 0.5);
  } else if (p.maxedT > 0 && !w.cheats.calm) {
    const next = nextPush(p);
    u.text(640, 448, next === 'ring' ? 'AT YOUR LIMIT  ·  let go and press again to PUSH BEYOND' : next === 'faint' ? 'AT YOUR LIMIT  ·  no pushes left: press again and you FAINT' : next === 'health' ? 'AT YOUR LIMIT  ·  press again and it takes HALF YOUR HEALTH' : 'AT YOUR LIMIT  ·  press again and you DIE', 14, next === 'ring' ? '#ffd23e' : '#ff5a5a', 0.5, 0.5);
  }

  // THE BATTLE STRIP: how a battle at a gate stands (src/sim/siege.ts), or a meeting on the road (src/sim/roads.ts: who
  // they are, how many still stand, what you have taken), in one line in a band of its own at the top of the screen
  const fight = p.menu || m.paused ? null : battleLine(m.world) ?? sparLine(m.world) ?? meetLine(m.world);
  if (fight) {
    // (on a dark strip of its own: it lies over the place's roofs and signs)
    const wide = Math.min(760, fight.text.length * 0.6 * 17) + 28;
    u.rect(640 - wide / 2, 87, wide, 27, 0x0b0710, 0.78);
    u.fit(640, 100, fight.text, 17, css(fight.color), 760, 0.5, 0.5);
  }
  if (m.banner.t > 0) {
    m.banner.t -= dt;
    // (no big words over a meeting on the road: its strip is the screen's one line then. A siege's own words are a banner, and stay)
    const a = p.menu || m.paused || (fight && !battleLine(m.world)) ? 0 : Math.min(1, m.banner.t * 2);
    // kept between x 290 and 990, clear of the map in the top right corner (handoff task 4, 2026-12-20): a long
    // title gets smaller letters (a letter is 0.6 of its size wide: 21 fit at 54, 30 at 38, 36 at 32; until Fable's review
    // of task 31 the big letters went on to 26, and ran over the map), and a long line under it is split in two at the space nearest its middle. All of it
    // sits a little higher than it used to, so a second line still ends above the label over a transformed player's head
    const tl = m.banner.text.length;
    u.text(640, 174, m.banner.text, tl > 30 ? 32 : tl > 21 ? 38 : 54, m.banner.color, 0.5, 0.5, a);
    const sub = m.banner.sub;
    // a place's headline (src/sim/headline.ts): one line under the rest, smaller and gold, never wider than the banner's room
    if (m.banner.news) u.fit(640, sub.length > BANNER_LINE ? 266 : 244, m.banner.news, 17, '#ffd98a', 700, 0.5, 0.5).setAlpha(a);
    // a claim that waits on your settlement, loudly in red wherever you arrive (the owner, archive N130)
    if (m.banner.alert) {
      const ay = (sub.length > BANNER_LINE ? 266 : 244) + (m.banner.news ? 28 : 0), aw = Math.min(700, m.banner.alert.length * 18 * 0.6) + 24;
      u.rect(640 - aw / 2, ay - 14, aw, 28, 0x14060a, 0.78 * a); // (a backing: it lies across whatever the place is made of)
      u.fit(640, ay, m.banner.alert, 18, '#ff5a4a', 700, 0.5, 0.5).setAlpha(a);
    }
    if (sub.length > BANNER_LINE) {
      const mid = sub.length / 2; let cut = -1;
      for (let i = 0; i < sub.length; i++) if (sub[i] === ' ' && (cut < 0 || Math.abs(i - mid) < Math.abs(cut - mid))) cut = i;
      u.text(640, 216, cut < 0 ? sub : sub.slice(0, cut), 20, '#ffffff', 0.5, 0.5, a);
      if (cut >= 0) u.text(640, 240, sub.slice(cut + 1), 20, '#ffffff', 0.5, 0.5, a);
    } else if (sub) u.text(640, 216, sub, 20, '#ffffff', 0.5, 0.5, a);
  }
  // the notice lane: the first lines of the queue stand, and count down (faster while others wait behind them)
  {
    const N = NOTICES, late = m.notices.length > N.rows ? N.hurry : 1;
    m.notices.slice(0, N.rows).forEach((n, i) => {
      n.t -= dt * late;
      const a = Math.max(0, Math.min(1, n.t / 0.4, (N.show - n.t) / 0.15)), y = N.y - i * N.step;
      const t = u.fit(640, y, n.text, N.size, n.color, N.width, 0.5, 0.5).setAlpha(a);
      u.rect(640 - t.width / 2 - 10, y - N.step / 2 + 1, t.width + 20, N.step - 2, 0x0b0710, 0.7 * a);
    });
    for (let i = m.notices.length - 1; i >= 0; i--) if (m.notices[i].t <= 0) m.notices.splice(i, 1);
  }
  if (p.dead) {
    u.text(640, 310, 'YOU HAVE FALLEN', 72, '#ff3b3b', 0.5, 0.5);
    const rule = deathRule(w).onDeath;
    u.text(640, 370, rule === 'permadeath' ? 'Hardcore: this journey is over.' : rule === 'drop' ? 'Hard: your gear stays where you fell.' : w.run.ascended ? 'This life is already won: your gear is only worn.' : 'Normal: your gear is badly worn.', 20, '#ffffff', 0.5, 0.5);
  }
  u.end();
}

/** Pointers at the edge of the screen to important things that are off it. */
function drawArrows(m: HudHost, card: Box | null) {
  const edgeArrow = (wx: number, wy: number, label: string, color: number) => pointer(m, wx, wy, label, color, card);
  const w = m.world, f = w.floor, p = m.me;
  const br = f.bossRoom;
  if (br && (m.bossFound || f.def.final) && !f.objectiveDone && !f.bossAwake) edgeArrow(br.doorX, br.doorY, f.def.final ? 'THRONE ROOM' : 'SEALED CHAMBER', THEMES[f.def.theme].color);
  const portal = f.props.find((q) => q.kind === 'portal');
  if (portal?.open) edgeArrow(portal.x, portal.y, f.def.final ? 'PORTAL' : 'WAY UP', 0x35d455);
  if (f.def.kind === 'place' && !(f.land && w.loc.kind !== 'overworld')) {
    // the way to the Tower: its gate where it stands, else the waystone that leads to it
    // (on the land: those of the place stood in, and none out in the open)
    const mine = (q: { node?: number }) => !f.land || (w.loc.kind === 'overworld' && q.node === w.loc.nodeId);
    const gate = f.props.find((q) => q.kind === 'towerGate' && mine(q)), stone = f.props.find((q) => q.kind === 'waystone' && mine(q));
    if (gate) edgeArrow(gate.x, gate.y, 'TOWER', 0xc0b4ff); else if (stone) edgeArrow(stone.x, stone.y, 'WAYSTONE', 0x7ad8ff);
  }
  for (const k of w.pickups) if (k.keep && !p.weapon) edgeArrow(k.x, k.y, 'YOUR GEAR', 0xffa23e);
  if (f.def.kind === 'heaven') { const gate = f.props.find((q) => q.kind === 'worldGate'); if (gate) edgeArrow(gate.x, gate.y, 'WORLD GATE', 0x6ab0ff); }
}

type Box = { x: number; y: number; w: number; h: number };
/** The map and the notes under it, top right, as last drawn (null: no map is showing). A pointer must not stand on them
 *  (the browser check, 2026-12-23: "SEALED CHAMBER" over a note under the map). */
let mapBlock: Box | null = null;
/** The right-hand column of the HUD: how wide a line of it may be, where the small map hangs when the lines over it are few, and where it hangs this frame. */
const COLUMN = 600, MAP_TOP = 92;
let mapTop = MAP_TOP;

/** One pointer. `keepOff` is a panel on the left of the screen that it must not stand on. */
function pointer(m: HudHost, wx: number, wy: number, label: string, color: number, keepOff: Box | null) {
  const cam = m.cameras.main, u = m.hud;
  const sx = (wx - cam.scrollX) / m.aware, sy = (wy - cam.scrollY) / m.aware; // (where it is on the screen, awareness included)
  if (sx > 40 && sx < W - 40 && sy > 40 && sy < H - 40) return;
  const a = Math.atan2(sy - H / 2, sx - W / 2);
  const k = Math.min((W / 2 - 70) / Math.abs(Math.cos(a) || 1e-6), (H / 2 - 130) / Math.abs(Math.sin(a) || 1e-6));
  let x = W / 2 + Math.cos(a) * k;
  let y = H / 2 + Math.sin(a) * k;
  // (its label is drawn up to 30 above it, and the point reaches 16 below)
  if (keepOff && x < keepOff.x + keepOff.w + 60 && y > keepOff.y - 16 && y < keepOff.y + keepOff.h + 30) x = keepOff.x + keepOff.w + 60;
  // nor on the map and its notes: a pointer on the right edge slides down below them, one on the top edge slides to their left
  if (mapBlock && x > mapBlock.x - 70 && y < mapBlock.y + mapBlock.h + 38) { if (x >= W - 71) y = mapBlock.y + mapBlock.h + 38; else x = mapBlock.x - 70; }
  u.g.fillStyle(color, 0.95).fillTriangle(
    x + Math.cos(a) * 16, y + Math.sin(a) * 16,
    x + Math.cos(a + 2.5) * 12, y + Math.sin(a + 2.5) * 12,
    x + Math.cos(a - 2.5) * 12, y + Math.sin(a - 2.5) * 12);
  u.text(x - Math.cos(a) * 14, y - Math.sin(a) * 14 - 16, label, 12, css(color), 0.5, 0.5);
}

/** Mark the tiles around the local player as seen and paint them onto the minimap. */
function explore(m: HudHost) {
  const f = m.world.floor, p = m.me, tex = m.miniTex;
  if (!tex) return;
  const ts = TILESETS[f.def.tileset], mm = ts.minimap;
  const poolCol = ts.pool ? css(ts.pool.a) : mm.low;
  const roadCol = shade(ts.floor.base, 1.9); // roads stand out, so you can follow them
  const c = tex.getContext();
  const px = Math.floor(p.x / TILE), py = Math.floor(p.y / TILE), R = 15;
  let changed = false;
  for (let ty = Math.max(0, py - R); ty <= Math.min(f.h - 1, py + R); ty++) for (let tx = Math.max(0, px - R); tx <= Math.min(f.w - 1, px + R); tx++) {
    const i = ty * f.w + tx;
    if (m.explored[i] || (tx - px) * (tx - px) + (ty - py) * (ty - py) > R * R) continue;
    m.explored[i] = 1; changed = true;
    const t = f.tiles[i];
    if (t === T_BOSS && !m.bossFound && !f.def.final) { m.bossFound = true; m.say('SEALED CHAMBER FOUND', 'It is marked on your map', css(THEMES[f.def.theme].color), 3); playSound(m, 'menu'); }
    c.fillStyle = t === T_WALL ? mm.wall : t === T_BOSS ? mm.boss : t === T_POOL ? poolCol : t === T_LOW || t === T_SOLID ? mm.low : t === T_PATH ? roadCol : mm.floor;
    c.globalAlpha = t === T_BOSS ? 0.55 : 1;
    c.fillRect(tx, ty, 1, 1);
  }
  c.globalAlpha = 1;
  if (changed) tex.refresh();
}

function drawMinimap(m: HudHost, time: number, dt: number) {
  const g = m.miniG, w = m.world, f = w.floor, p = m.me, u = m.hud;
  g.clear();
  mapBlock = null;
  // (not while paused; and not once you have fallen: the notes under the map ran over the words of the fall. Nor in a
  // room, which is all on the screen as it is: its map only hid the room's own corner)
  const hide = m.paused || p.dead || w.loc.kind === 'room';
  m.miniImg?.setVisible(!hide);
  if (!m.miniImg || hide) return;
  m.miniImg.y = mapTop;
  if (f.land) { mapBlock = drawLandMap(m, time); return; } // (on the land: the map of the land round the party, src/game/landMap.ts)
  m.exploreT -= dt;
  if (m.exploreT <= 0) { m.exploreT = 0.15; explore(m); }
  const x0 = m.miniImg.x, y0 = m.miniImg.y, mk = m.miniK, k = mk / TILE;
  u.rect(x0 - 3, y0 - 3, f.w * mk + 6, f.h * mk + 6, 0x05030a, 0.7);
  u.frame(x0 - 3, y0 - 3, f.w * mk + 6, f.h * mk + 6, 0x4a2f66, 2);
  const seen = (x: number, y: number) => m.explored[Math.floor(y / TILE) * f.w + Math.floor(x / TILE)] === 1;
  const dot = (x: number, y: number, size: number, color: number) => g.fillStyle(color, 1).fillRect(x0 + x * k - size / 2, y0 + y * k - size / 2, size, size);
  for (const q of f.props) {
    if (q.kind === 'furnace' && seen(q.x, q.y)) dot(q.x, q.y, 4, 0xffb42e);
    else if (q.kind === 'brazier' && seen(q.x, q.y)) dot(q.x, q.y, 4, q.open ? 0xff7a2e : 0xc8c0e0);
    else if (q.kind === 'node' && !q.open && seen(q.x, q.y)) dot(q.x, q.y, 3, RESOURCES[q.look ?? '']?.color ?? 0x8ad86a);
    else if (q.kind === 'chest' && !q.open && seen(q.x, q.y)) dot(q.x, q.y, 4, 0xffd23e);
    else if (q.kind === 'portal' && (q.open || seen(q.x, q.y + TILE))) dot(q.x, q.y + 30, 6, q.open ? 0x35d455 : 0x8a8a9a);
  }
  // the floor's key areas: a hollow mark where one has not been found, its colour once it has, green when it is cleared
  const ACT: Record<string, number> = { clear: 0xff8a3e, ambush: 0xffd23e, seal: 0x5ac8ff, elite: 0xff3bd8, vault: 0xffffff, haven: 0x7fe0a0, trial: 0xb48cff, grove: 0x8ad86a };
  for (const a of f.areas) {
    if (a.hidden && a.state === 'untouched') continue; // the hidden market is not on the map until you have walked into it
    const ax = x0 + a.x * k, ay = y0 + a.y * k;
    const found = a.state !== 'untouched' || seen(a.x, a.y);
    if (a.state === 'cleared') g.fillStyle(0x0b0710, 1).fillRect(ax - 5, ay - 5, 10, 10).fillStyle(0x35d455, 1).fillRect(ax - 4, ay - 4, 8, 8).fillStyle(0x0b0710, 1).fillRect(ax - 2, ay - 1, 4, 2);
    else if (found) g.fillStyle(0x0b0710, 1).fillRect(ax - 5, ay - 5, 10, 10).fillStyle(a.activity === 'ambush' && a.wave === 0 ? ACT.clear : ACT[a.activity], Math.floor(time / 400) % 2 ? 1 : 0.75).fillRect(ax - 4, ay - 4, 8, 8);
    else g.lineStyle(1, 0xa8a0c0, 0.7).strokeRect(ax - 4, ay - 4, 8, 8);
  }
  for (const kp of w.pickups) if (kp.keep) dot(kp.x, kp.y, 5, 0xffa23e);
  for (const e of w.enemies) if (seen(e.x, e.y)) dot(e.x, e.y, (e.bossRoom && ENEMIES[e.type].boss) || e.champion ? 6 : 3, e.champion ? 0xff9a2e : 0xff3b3b);
  // every line under the map ends at its right edge (centred, they ran off the screen: handoff tasks 7 and 31)
  const notes = [u.text(x0 + f.w * mk, y0 + f.h * mk + 26, 'squares are areas: hollow = not found, green = cleared', 10, '#a8a0c0', 1, 0)];
  m.hidden.forEach((h, i) => notes.push(u.text(W - 24, y0 + f.h * mk + 44 + i * 17, h.text, 12, h.color, 1, 0)));
  if (Math.floor(time / 250) % 2) dot(p.x, p.y, 5, 0xffffff); else dot(p.x, p.y, 5, 0x5af0ff);
  const left = w.enemies.length;
  notes.push(u.text(x0 + f.w * mk, y0 + f.h * mk + 8, `Enemies left on this floor: ${left}`, 12, left ? '#ff8a8a' : '#35d455', 1, 0));
  // where all of that stands, for the pointers at the screen's edge (every note ends at its own right edge)
  const edge = Math.min(x0 - 3, ...notes.map((t) => t.x - t.width));
  mapBlock = { x: edge, y: y0 - 3, w: W - edge, h: f.h * mk + 47 + m.hidden.length * 17 };
}
