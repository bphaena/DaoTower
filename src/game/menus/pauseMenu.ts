// The pause screen: everything you carry and wear, the controls, the test switches.

import { playSound } from '../../assets/loader';
import { ARMOR_TUNING } from '../../data/armor';
import { DIFFICULTIES, SPARES, TEST_RULES } from '../../data/balance';
import { realmName } from '../../sim/core';
import { gearName, wornStats } from '../../sim/gear';
import { runPaused, scenarioOf, sparesFull, type Hand } from '../../sim/sim';
import { giveGems, materialWords, packList, seasonWords, setBelt, setCheat, turnDial, wikiFresh } from '../../sim/sim';
import { BELT, USES, useText } from '../../data/recipes';
import { FORMS, bloodCount } from '../../data/blood';
import { drunk, drunk2, formNow, formOf } from '../../sim/sim';
import type { Player } from '../../sim/types';
import { feedbackOpen, feedbackReady, openFeedback } from '../feedback';
import { CONTROLS } from '../TitleScene';
import { drawInspector } from './inspectorMenu';
import { css, wrapText, type ListState } from '../ui';
import { W, H, rarCol, type MenuHost } from './host';
import { gearCard, armorCard, fistsCard, partPips } from './itemCard';
import { MASTERY, SKILLS } from '../../data/mastery';
import { WEAPON_BASES } from '../../data/weapons';
import { profAlong, profLevel } from '../../sim/mastery';
import { BINDS, PRACTICE, SKILL_TABLE, STRAIN, SUMS } from '../../data/skilltable';
import { bodyGrowth, sumOf } from '../../sim/sums';
import { keyOf, slotOf, swapSet, toggleBind, toggles } from '../../sim/binds';
import { formCooldownOf } from '../../sim/blood';
import type { Bind } from '../../sim/types';
import { skillsOf } from '../../sim/abilities';
import { practiceAlong, practiceLevel, practised, restOf } from '../../sim/practice';
import { strainCost, tolerance } from '../../sim/strain';
import { SCENARIOS } from '../../data/testroom';
import { openSaveBox } from './saveMenu';
import { drawWiki } from './wikiMenu';
import { openMet } from './metBox';
import { openRoster } from './rosterBox';

// what this menu remembers (the tab itself is kept by the scene, because the C key changes it too)
export const PAUSE_TABS = ['gear', 'pack', 'spares', 'controls', 'skills', 'wiki'] as const;
const TABS = PAUSE_TABS;
const controlsList: ListState = { scroll: 0 };
const packRows: ListState = { scroll: 0 };
const testRows: ListState = { scroll: 0 };
/** How far the test room's list is scrolled (for the automated check). */
export const testListScroll = () => testRows.scroll;

/**
 * The SKILLS tab: everything you can do right now, as rows of the one table of skills (src/data/skilltable.ts):
 * its key, what it costs in strain, how long it rests, and your practice with it.
 */
/** Where a skill's power comes from, in a line: the two sums (src/sim/sums.ts). */
function sumWords(p: Player, rowId: string): string {
  const s = sumOf(p, rowId), pct = (n: number) => `+${Math.round(n * 100)}%`;
  if (!s) return rowId === 'parry' ? 'It returns a full hit of what you hold.' : '';
  const worn = s.worn > 0 ? `, ${pct(s.worn)} from what you wear` : '';
  if (s.of === 'skill') return `A SKILL: your body's own (${pct(s.body)} at level ${p.level})${rowId === 'fists' ? '' : s.item > 0 ? `, ${pct(s.item)} from the weapon in your hand` : `, nothing from a Grey weapon (a rarer one adds up to ${pct(SUMS.skillFromItemMost)})`}${worn}.  All told x${s.total.toFixed(2)}.`;
  return `An ABILITY: the ${s.from}'s own numbers${s.from === 'robe' ? ` (${pct(s.item)} for its rarity)` : ''}, ${pct(s.body)} from your body (level ${p.level})${worn}.  All told x${s.total.toFixed(2)}.`;
}

let skillsSecond = false; // the SKILLS tab is showing the weapon in your second slot (owner, 2026-12-22: "the ability to select which weapon you are working on")
function drawSkills(m: MenuHost) {
  const u = m.hud, p = m.me, worn = wornStats(p);
  if (!p.offhand) skillsSecond = false;
  const g = skillsSecond ? p.offhand : p.weapon;
  const X = 30, Y = 104, PW = 800, cols = [X + 18, X + 150, X + 420, X + 520, X + 640];
  // (bind: the thing a bind slot can hold, for the rows whose key is yours to choose)
  const rows: { key: string; id: string; name: string; note?: string; g?: typeof g; bind?: Bind }[] = [];
  const keyFor = (b: Bind) => keyOf(p, b) ?? '--';
  rows.push({ key: 'LEFT CLICK', id: g ? `basic:${g.baseId}` : 'fists', name: g ? `${WEAPON_BASES[g.baseId].name}: ${WEAPON_BASES[g.baseId].melee ? 'a swing' : 'a shot'}` : 'Fists', g });
  skillsOf(p, g).slice(0, 3).forEach((s, i) => { const b = `skill${i + 1}` as Bind; rows.push({ key: keyFor(b), bind: b, id: `skill:${s.id}`, name: SKILLS[s.id].name + (s.tree ? ' (yours)' : ''), note: SKILLS[s.id].desc, g }); });
  if (worn.robeArt) rows.push({ key: keyFor('art'), bind: 'art', id: `art:${worn.robeArt}`, name: SKILL_TABLE[`art:${worn.robeArt}`]?.name ?? worn.robeArt });
  if (p.form) rows.push({ key: keyFor('form'), bind: 'form', id: 'form', name: FORMS[p.form].form, note: FORMS[p.form].power });
  rows.push({ key: 'RIGHT CLICK', id: 'kick', name: 'Kick' }, { key: 'SHIFT', id: 'dash', name: 'Dash' }, { key: 'SPACE', id: 'parry', name: 'Parry' });
  u.panel(X, Y, PW, 440, 0x7fe0a0);
  u.text(X + 18, Y + 12, 'YOUR SKILLS', 12, '#c8b8e0');
  // which weapon's skills are shown: the one in your hands, or the one in your second slot
  [p.weapon, p.offhand].forEach((h, i) => {
    if (!h && i) return;
    const bx = X + 122 + i * 208, on = skillsSecond === !!i;
    m.spots.push({ x: bx + 100, y: Y + 20, what: `hand:${i}` });
    if (u.button(bx, Y + 8, 200, 24, `${i ? '2ND' : 'HAND'}: ${h ? WEAPON_BASES[h.baseId].name : 'Fists'}`, !on, 0xffd23e)) { skillsSecond = !!i; playSound(m, 'menu'); }
    if (on) u.frame(bx, Y + 8, 200, 24, 0x5af0ff, 2); // (the one whose skills are listed below)
  });
  // the two sets of binds: the one that is up, and a click for the other (T does the same in play)
  BINDS.sets.forEach((name, i) => {
    const bx = X + PW - 250 + i * 118, on = p.binds.set === i;
    m.spots.push({ x: bx + 55, y: Y + 20, what: `set:${i}` });
    if (u.button(bx, Y + 8, 110, 24, on ? `${name} · UP` : name, !on, i ? 0x8ad8ff : 0xffb060)) { swapSet(m.world, p); playSound(m, 'menu'); }
  });
  ['KEY', 'SKILL', 'STRAIN', 'REST', 'PRACTICE'].forEach((h, i) => u.text(cols[i], Y + 44, h, 11, '#8a7aa0'));
  let hot: (typeof rows)[number] | null = null;
  rows.forEach((r, i) => {
    const y = Y + 66 + i * 30, row = SKILL_TABLE[r.id];
    const over = u.mx >= X + 8 && u.mx <= X + PW - 8 && u.my >= y - 6 && u.my < y + 24;
    if (over) { u.rect(X + 8, y - 6, PW - 16, 30, 0x2b1d3a); hot = r; }
    m.spots.push({ x: cols[1] + 60, y: y + 7, what: `row:${r.id}` });
    if (r.bind) {
      // a key of yours to choose: four small boxes, the one it is on lit. A click puts it there (or takes it off)
      const b = r.bind;
      BINDS.keys.forEach((k, n) => {
        const bx = cols[0] - 4 + n * 28, lit = slotOf(p, b) === n + 1, onBox = u.mx >= bx && u.mx < bx + 24 && u.my >= y - 4 && u.my < y + 18;
        u.rect(bx, y - 4, 24, 22, lit ? 0x1f5a66 : onBox ? 0x3a2a4a : 0x1c1420); u.frame(bx, y - 4, 24, 22, lit ? 0x5af0ff : 0x4a4a5a, 1);
        u.text(bx + 12, y + 7, k, 13, lit ? '#ffffff' : '#6a5a80', 0.5, 0.5);
        m.spots.push({ x: bx + 12, y: y + 7, what: `bind:${b}:${k}` });
        if (onBox && u.click) { toggleBind(p, n + 1, b); playSound(m, 'menu'); }
      });
    } else u.text(cols[0], y, r.key, 13, '#5af0ff');
    u.text(cols[1], y, r.name, 13, '#ffffff');
    if (!row) { // (the transformation: no strain yet, and a rest of its own)
      u.text(cols[2], y, '-', 13, '#8a7aa0'); u.text(cols[3], y, `${Math.round(formCooldownOf(p))} s`, 13, '#ffffff'); u.text(cols[4], y, 'no practice', 11, '#8a7aa0');
      return;
    }
    u.text(cols[2], y, strainCost(p, r.id, r.g).toFixed(1), 13, '#ff9a9a');
    if (!practised(r.id)) { u.text(cols[3], y, row.kind === 'basic' ? 'none' : '-', 13, '#8a7aa0'); u.text(cols[4], y, 'at the weapon\'s speed', 11, '#8a7aa0'); return; }
    const lv = practiceLevel(p, r.id), rest = restOf(p, r.id), top = lv >= PRACTICE.levels.length;
    u.text(cols[3], y, rest > 0.05 ? `${rest.toFixed(1)} s` : 'none', 13, lv > 1 ? '#7fe0a0' : '#ffffff');
    if (lv > 1) u.text(cols[3] + 56, y + 2, `was ${row.rest.toFixed(1)}`, 10, '#8a7aa0');
    u.text(cols[4], y, `${lv}`, 13, '#7fe0a0');
    u.bar(cols[4] + 26, y + 5, 100, 5, top ? 1 : practiceAlong(p, r.id), 0x7fe0a0);
  });
  const told = hot as (typeof rows)[number] | null, by = Y + 66 + rows.length * 30 + 6;
  const ts = toggles(p), lit = ts.filter((t) => t.on).length;
  const sum = told ? sumWords(p, told.id) : '';
  u.wrapped(X + 18, by, PW - 36, told && (told.note || sum) ? `${told.name}${told.note ? `: ${told.note}.` : '.'}${sum ? `\n${sum}` : ''}` : `${skillsSecond ? 'This is the weapon in your second slot: what its skills cost, and the keys they are on once it is in your hands (Q). Both weapons use the same four keys. ' : ''}Click a key's box to put that skill on it (a second click takes it off). [${BINDS.swapKey}] swaps your two sets in play. Each set keeps its own keys, and remembers which switched passives are on${ts.length ? ` (now: ${lit} on, ${ts.length - lit} off)` : ''}.`, 12, told && (told.note || sum) ? '#ffd23e' : '#c8b8e0');
  u.text(X + 18, Y + 396, 'Each use is practice. Every level takes some of the rest time away; at level 10 only your strain holds a skill back.', 11, '#8a7aa0');
  u.text(X + 18, Y + 414, `Strain  ${Math.round(p.strain)} of ${Math.round(tolerance(p))}   ·   light use wearies slowly, a heavy blow drains fast   ·   the first dash is free`, 11, '#8a7aa0');
  // beside it: your proficiency with each kind of weapon (it stood under the weapon cards, where a tall card pushed it into the lines below)
  u.panel(X + PW + 12, Y, W - 30 - (X + PW + 12), 440, 0xffd23e);
  drawProficiency(m, X + PW + 26, Y + 12, W - 30 - (X + PW + 12) - 28, Y + 430);
}

/** The pause screen: everything you carry and wear, in full. [C] shows the controls instead. */
export function drawPause(m: MenuHost) {
  const u = m.hud, p = m.me, w = m.world;
  u.rect(0, 0, W, H, 0x05030a, 0.86);
  m.spots = [];
  if (m.testList) { drawTestList(m); return; }
  if (m.inspect) { drawInspector(m); return; }
  u.text(640, 40, 'PAUSED', 44, '#ffd23e', 0.5, 0.5);
  u.text(640, 78, 'Esc, P or Tab to carry on', 14, '#c8b8e0', 0.5, 0.5);
  const tab = u.tabs(730, 28, ['YOUR GEAR', 'YOUR PACK', `SPARES ${p.spares.length}/${SPARES.max}`, 'CONTROLS', 'SKILLS', 'WIKI'], TABS.indexOf(m.pauseTab), 0x5af0ff, 85, 34, 13); // (six tabs beside the title: a little narrower and smaller than a row of tabs is elsewhere)
  if (tab >= 0) m.pauseTab = TABS[tab];
  if (m.pauseTab !== 'wiki' && wikiFresh(w, p) > 0) u.rect(730 + 5 * 91 + 85 - 12, 33, 7, 7, 0xffd23e); // something in the wiki is new
  u.text(1252, 74, '[C] switches', 11, '#9a8ab0', 1, 0.5);
  if (m.pauseTab === 'controls') {
    const cx = 380;
    u.panel(cx, 104, 520, 420, 0x5af0ff);
    u.text(cx + 14, 114, 'CONTROLS', 12, '#c8b8e0');
    // (a list that scrolls, should the controls ever outgrow the panel; the mouse wheel turns it)
    u.list(cx + 14, 136, 492, 310, 25, CONTROLS.length, controlsList, (i, x, y, w2, over) => {
      if (over) u.rect(x, y, w2, 24, 0x2b1d3a);
      u.text(x + 10, y + 4, CONTROLS[i][0], 13, '#5af0ff'); u.text(x + 166, y + 4, CONTROLS[i][1], 12, '#ffffff');
    });
    u.wrapped(cx + 24, 458, 472, 'PARRY sends shots back much harder and stuns anyone who swings at you. Purple attacks cannot be parried: dash instead.', 12, '#ffd23e');
  } else if (m.pauseTab === 'skills') {
    drawSkills(m);
  } else if (m.pauseTab === 'wiki') {
    drawWiki(m);
  } else if (m.pauseTab === 'spares') {
    drawSpares(m);
  } else if (m.pauseTab === 'pack') {
    // what you have gathered: one row a thing, in a list that scrolls
    const rows = packList(p.pack), px = 290;
    u.panel(px, 104, 700, 440, 0xe8c890);
    u.text(px + 14, 114, `YOUR PACK   ·   ${rows.reduce((n, q) => n + q.n, 0)} things of ${rows.length} kinds`, 12, '#c8b8e0');
    {
      // monster blood: what you have drunk, and the true monster you are
      const lands = Object.values(FORMS).filter((d) => drunk(p, d.theme).length);
      const form = formOf(p);
      // (three lines at most: it starts a little higher than the line below, and the list above stops a little sooner)
      if (form) u.wrapped(px + 14, 484, 672, `${form.name.toUpperCase()} (elder blood ${drunk2(p, form.theme).length}/${bloodCount(form.theme)}):  ${formLine(p)}  ·  ${form.drawback}`, 12, css(form.color));
      else if (lands.length) u.wrapped(px + 14, 492, 672, 'Blood drunk:  ' + lands.map((d) => `${d.blood} ${drunk(p, d.theme).length}/${bloodCount(d.theme)}`).join('   ·   ') + '   (drink a whole land\'s to become its true monster)', 12, '#ff9a8a');
    }
    if (!rows.length) u.wrapped(px + 60, 250, 580, 'Empty. Every floor of the tower has one thing found only there: look for its gathering spots in the key areas and press E. A kick at tall scenery sometimes shakes a fruit loose. Fruit can be eaten; the rest is cooked into food and qi fruits at the WORKBENCH in town.', 14, '#9a8ab0');
    if (rows.some((q) => USES[q.def.id])) u.text(px + 686, 114, 'click food or drink to move it along your belt', 11, '#ffd23e', 1);
    const hit = u.list(px + 14, 140, 672, 334, 39, rows.length, packRows, (i, x, y, w2, over) => {
      const { def, n } = rows[i], slot = p.belt.indexOf(def.id);
      u.rect(x, y, w2, 36, over && USES[def.id] ? 0x3a2a4a : 0x1c1420);
      if (slot >= 0) u.text(x + 310, y + 18, `BELT [${slot + 1}]`, 12, '#ffd23e', 0, 0.5);
      u.image(x + 22, y + 18, `res_${def.id}`, 2);
      u.text(x + 46, y + 18, def.name, 14, css(def.color), 0, 0.5);
      u.text(x + 250, y + 18, `x ${n}`, 14, '#ffffff', 0, 0.5);
      // a floor's find is a material: its form and its land's material come first ("Demon ingot")
      const mat = materialWords(def.id);
      u.fit(x + w2 - 10, y + 18, USES[def.id] ? useText(def.id) : mat ? `${mat}   ·   ${def.from}` : def.from, 11, USES[def.id] ? '#7fe0a0' : mat ? '#e8c890' : '#9a8ab0', w2 - 400, 1, 0.5);
    });
    // a click moves it to the next place on the belt, and off the end takes it off
    if (hit >= 0 && USES[rows[hit].def.id]) {
      const id = rows[hit].def.id, at = p.belt.indexOf(id);
      if (at >= 0) p.belt[at] = null;
      if (at + 1 < BELT.slots) setBelt(p, at + 1, id);
    }
  } else {
    // over each weapon you carry ready: put it in the pack, or drop it at your feet (owner, 2026-12-21: "No way to
    // drop weapons, or move them to or from inventory"). They stand over the cards, so a tall card cannot push them away.
    // (The world stands still while paused, so no step would read an action: the screen sends its actions through
    // `runPaused`, src/sim/menuacts.ts. No button here reaches past `Action` to a rule.)
    const CY2 = 136;
    let then: (() => void) | null = null;
    const handButtons = (x: number, hand: Hand) => {
      if (!p[hand]) return;
      const full = sparesFull(p);
      if (u.button(x, 104, 171, 26, full ? 'PACK FULL' : 'TO PACK', !full, 0x35d455)) then = () => { runPaused(w, p.id, [{ type: 'hand', hand, to: 'pack' }]); playSound(m, 'menu'); };
      if (u.button(x + 179, 104, 171, 26, 'DROP', true, 0xff8a5a)) then = () => { runPaused(w, p.id, [{ type: 'hand', hand, to: 'ground' }]); playSound(m, 'menu'); };
    };
    handButtons(30, 'weapon'); handButtons(390, 'offhand');
    // (a card is never taller than the room it has: the lines at the bottom of the screen start under it)
    const ROOM = 556 - CY2;
    if (p.weapon) gearCard(m, 30, CY2, 350, p.weapon, 'IN YOUR HANDS', true, ROOM); else fistsCard(m, 30, CY2, 350, 'IN YOUR HANDS');
    if (p.offhand) gearCard(m, 390, CY2, 350, p.offhand, 'SECOND SLOT — press Q to switch', true, ROOM);
    else if (p.weapon) fistsCard(m, 390, CY2, 350, 'SECOND SLOT: EMPTY — press Q for fists');
    else { u.panel(390, CY2, 350, 90, 0x4a4a5a); u.text(565, CY2 + 45, 'SECOND SLOT: EMPTY\nThe next weapon you pick up goes in your hands.', 12, '#9a8ab0', 0.5, 0.5); }
    if (!p.weapon && !p.offhand && p.spares.length) u.text(30, 116, `Your hands are empty. ${p.spares.length} spare weapon${p.spares.length > 1 ? 's are' : ' is'} in your pack: SPARES, top right.`, 12, '#ffd23e');
    (then as (() => void) | null)?.();
    // what you wear
    const none = (y: number, what: string) => { u.panel(750, y, 500, 90, 0x4a4a5a); u.text(1000, y + 45, `${what}: NONE\nLook in chests, on champions and rulers, and in the shop.`, 12, '#9a8ab0', 0.5, 0.5); };
    if (p.robe) armorCard(m, 750, 104, 500, p.robe, 'ROBE', true); else none(104, 'ROBE');
    const by = 104 + (p.robe ? (p.robe.art ? 226 : 174) : 98);
    if (p.boots) armorCard(m, 750, by, 500, p.boots, 'BOOTS', true); else none(by, 'BOOTS');
    const worn = wornStats(p);
    u.text(750, 90, `WHAT YOU WEAR   ·   armour ${Math.round(worn.armor)} (at most ${ARMOR_TUNING.cap}): every hit hurts ${Math.round(worn.armor)}% less`, 12, '#c8b8e0', 0, 0.5);
  }
  const d = DIFFICULTIES[w.run.difficulty];
  u.text(640, 572, `${d.name}: ${d.blurb}   ·   ${realmName(p.level)}, level ${p.level} (+${Math.round(bodyGrowth(p) * SUMS.abilityFromBody * 100)}% weapon damage)   ·   ${seasonWords(w.overworld.day)}   ·   ${w.run.kills} kills, ${w.run.deaths} deaths`, 13, '#ffffff', 0.5, 0.5);
  // test switches: off again every time the game is loaded. (The world stands still while paused, so the rules are asked directly instead of through an action.)
  const ch = w.cheats;
  u.text(30, 562, 'TESTING', 11, '#c8b8e0');
  if (u.button(30, 582, 196, 24, `[G] GOD MODE: ${ch.god ? 'ON' : 'off'}`, true, ch.god ? 0xff5ad8 : 0x6a5a8a)) setCheat(w, 'god', !ch.god);
  if (u.button(30, 608, 196, 24, `[K] INSTAKILL: ${ch.kill ? 'ON' : 'off'}`, true, ch.kill ? 0xff5ad8 : 0x6a5a8a)) setCheat(w, 'kill', !ch.kill);
  if (u.button(30, 634, 196, 24, `NO STRAIN: ${ch.calm ? 'ON' : 'off'}`, true, ch.calm ? 0xff5ad8 : 0x6a5a8a)) setCheat(w, 'calm', !ch.calm);
  // how fast the world's clock runs (owner, 2026-12-23, archive N104: "We can have a slider for testing"; N114: "I'll tune it with the speed slider")
  if (u.button(30, 660, 196, 24, `CLOCK: x${ch.time}`, true, ch.time !== 1 ? 0xff5ad8 : 0x6a5a8a)) turnDial(w, 'time');
  // the World Sim Inspector (the owner's standing rule B2): the whole world, its ticker, and stepping it a year or ten. Not in the test room, which is in no world
  // (a scene of the test room that is set in a place or on a road IS in a world, the test one: it has them too. The owner, archive N153)
  const sc = scenarioOf(w), worldly = !w.test || !!(sc?.place || sc?.road);
  if (worldly && u.button(30, 686, 196, 24, 'WORLD INSPECTOR  ►', true, 0xff5ad8)) m.inspect = true;
  // the test room: a list of set-up scenes to try one thing in (owner's brief, 2026-12-22)
  if (u.button(1060, 660, 196, 24, 'TEST ROOM  ►', true, 0xff5ad8)) m.testList = true;
  // the test rules (owner, 2026-12-18): what death costs, how tough enemies are, how good the loot is
  if (u.button(1060, 582, 196, 24, `NO DEATH COST: ${ch.keep ? 'ON' : 'off'}`, true, ch.keep ? 0xff5ad8 : 0x6a5a8a)) setCheat(w, 'keep', !ch.keep);
  if (u.button(1060, 608, 196, 24, `ENEMY HEALTH: x${ch.enemyHp}`, true, ch.enemyHp !== 1 ? 0xff5ad8 : 0x6a5a8a)) turnDial(w, 'enemyHp');
  if (u.button(1060, 634, 196, 24, `LOOT: ${ch.loot ? `+${ch.loot} tier${ch.loot > 1 ? 's' : ''}` : 'normal'}`, true, ch.loot ? 0xff5ad8 : 0x6a5a8a)) turnDial(w, 'loot');
  // gems for testing (owner, 2026-12-25, archive N137): a gift for each click, to the one whose pause screen this is. The purse is shown on the button,
  // since the HUD is not drawn under a menu
  if (u.button(1060, 686, 196, 24, `+${TEST_RULES.gems} GEMS (now ${p.gems})`, true, 0xff5ad8)) { giveGems(p); playSound(m, 'menu'); }
  // the world's seed: type it on the title screen to play this same world again
  u.text(30, 40, `World seed  ${w.run.seed}`, 13, '#c8b8e0', 0, 0.5);
  if (u.button(330, 596, 300, 44, 'RESUME', true, 0x35d455)) { m.paused = false; playSound(m, 'pause'); }
  if (u.button(650, 596, 300, 44, 'RETURN TO THE TITLE', true, 0xffd23e)) {
    // in the overworld and in heaven everything is already saved; in the tower you carry on from the start of the floor
    m.ended = true;
    m.scene.start('Title');
  }
  // your save as a file (src/game/menus/saveMenu.ts). Only written out here: a file is brought in on the title, where no game is being played over it
  if (!w.test && u.button(30, 56, 196, 24, 'YOUR SAVE  ►', true, 0xc9a23a)) { playSound(m, 'menu'); openSaveBox(m.game, { canImport: false }); }
  // everyone you have met (src/game/menus/metBox.ts)
  if (worldly && w.overworld.cast && u.button(234, 56, 150, 21, 'PEOPLE  ►', true, 0xc9a23a)) { playSound(m, 'menu'); openMet(m.game, w, p); }
  // everyone you have hired (src/game/menus/rosterBox.ts)
  if (worldly && w.overworld.cast && u.button(234, 80, 150, 21, 'HOUSEHOLD  ►', true, 0xc9a23a)) { playSound(m, 'menu'); openRoster(m.game, w, p); }
  if (feedbackReady() && !feedbackOpen() && u.button(30, 84, 196, 24, 'SEND FEEDBACK', true, 0x2ee6d6)) openFeedback(m.game);
  u.text(640, 662, w.test ? 'This is the test room: nothing here is saved, and your journey is as you left it.' : w.loc.kind === 'tower' ? 'Your journey was saved when you entered this floor. If you leave now, you carry on from the start of this floor.' : 'Your journey is saved.', 12, '#c8b8e0', 0.5, 0.5);
}

/** The test room's list: pick a scenario and be dropped into it. Leaving it goes back to the title; the journey is not touched. */
function drawTestList(m: MenuHost) {
  const u = m.hud, w = m.world;
  u.text(640, 40, 'THE TEST ROOM', 44, '#ff5ad8', 0.5, 0.5);
  u.text(640, 78, 'A set-up character in one room, to try one thing. Nothing in it is saved.', 14, '#c8b8e0', 0.5, 0.5);
  // a list that scrolls (owner, 2026-12-22: "Can't scroll in the test room screen"): the mouse wheel turns it, and its bar can be clicked
  const shown = Math.floor(456 / 76);
  u.list(230, 108, 820, 456, 76, SCENARIOS.length, testRows, (i, x, y, w2) => {
    const sc = SCENARIOS[i];
    u.rect(x, y, w2 - 6, 70, 0x120a1c, 0.94); u.frame(x, y, w2 - 6, 70, w.test === sc.id ? 0xffd23e : 0xff5ad8, 2);
    u.fit(x + 16, y + 8, sc.name + (w.test === sc.id ? '   (you are in it: GO starts it over)' : ''), 18, '#ffffff', w2 - 180);
    const words = wrapText(sc.blurb, (w2 - 180) / 6.6);
    u.text(x + 16, y + 34, (words.length > 2 ? [words[0], words[1].slice(0, -1) + '…'] : words).join('\n'), 11, '#c8b8e0');
    if (u.button(x + w2 - 146, y + 15, 120, 40, 'GO', true, 0x35d455)) { m.ended = true; m.scene.start('Game', { mode: 'test', scenario: sc.id }); }
  });
  if (SCENARIOS.length > shown) u.text(640, 576, `${SCENARIOS.length} scenes: turn the mouse wheel over the list, or click its bar, for the rest`, 11, '#ff5ad8', 0.5, 0.5);
  u.text(640, 600, w.test ? 'You are in the test room now.' : w.loc.kind === 'tower' ? 'Your journey waits as it was saved at the start of this floor: CONTINUE on the title screen brings you back to it.' : 'Your journey is saved: CONTINUE on the title screen brings you back to it.', 12, '#c8b8e0', 0.5, 0.5);
  if (u.button(540, 630, 200, 40, 'BACK', true, 0xffd23e)) m.testList = false;
}

let spareSel = 0; // the spare whose card is showing
/** A number key on the pause screen: on SPARES, 1 puts the lit spare in your main hand and 2 in your second slot. True if it was used. */
export function pauseKey(m: MenuHost, n: number): boolean {
  if (m.pauseTab !== 'spares' || m.testList || m.inspect || (n !== 1 && n !== 2) || !m.me.spares[spareSel]) return false;
  runPaused(m.world, m.me.id, [{ type: 'spare', i: spareSel, hand: n === 1 ? 'weapon' : 'offhand' }]);
  playSound(m, 'menu');
  return true;
}
/** Spare weapons: the ones you carry and do not fight with. Point at one to see it beside the weapon in your hands;
 *  put it in either hand (the one you held takes its place) or drop it. The world stands still while paused: what
 *  is asked for goes to the rules as an action (`runPaused`, src/sim/menuacts.ts). */
function drawSpares(m: MenuHost) {
  const u = m.hud, p = m.me, px = 30, pw = 520;
  u.panel(px, 104, pw, 440, 0xe8c890);
  u.fit(px + 14, 114, `SPARES  ·  ${p.spares.length} of ${SPARES.max}  ·  the lit one: [1] MAIN, [2] SECOND`, 12, '#c8b8e0', pw - 28);
  if (!p.spares.length) u.wrapped(px + 40, 220, pw - 80, 'None yet. With a weapon in each hand, E puts a weapon you find in here, and holding E swaps it into your hand instead. On YOUR GEAR, TO PACK puts a weapon you hold in here. From here a spare goes straight into your MAIN hand or your SECOND slot, or is dropped.', 13, '#9a8ab0');
  spareSel = Math.max(0, Math.min(spareSel, p.spares.length - 1));
  let then: (() => void) | null = null;
  p.spares.forEach((g, i) => {
    const y = 140 + i * 64, over = u.mx >= px + 10 && u.mx <= px + pw - 10 && u.my >= y && u.my < y + 60;
    if (over) spareSel = i;
    u.rect(px + 10, y, pw - 20, 60, i === spareSel ? 0x3a2a4a : 0x1c1420);
    const look = m.gearLook(g);
    u.image(px + 44, y + 30, look.key, 3, look.tint);
    u.fit(px + 84, y + 8, gearName(g), 14, css(rarCol(g.rarity)), 204); // (it ends before the buttons)
    partPips(m, px + 86, y + 34, g, 18, 6);
    u.text(px + 86, y + 44, `durability ${Math.round(g.durability)}%`, 10, g.durability < 25 ? '#ff5a5a' : '#9a8ab0');
    // (into either hand, directly: the owner, archive N153, "No way to equip a spare into the second slot")
    if (u.button(px + 296, y + 5, 99, 24, 'TO MAIN', true, 0x35d455)) then = () => { runPaused(m.world, p.id, [{ type: 'spare', i, hand: 'weapon' }]); playSound(m, 'menu'); };
    if (u.button(px + 401, y + 5, 99, 24, 'TO SECOND', true, 0x35d455)) then = () => { runPaused(m.world, p.id, [{ type: 'spare', i, hand: 'offhand' }]); playSound(m, 'menu'); };
    if (u.button(px + 296, y + 32, 204, 23, 'DROP', true, 0xff8a5a)) then = () => { runPaused(m.world, p.id, [{ type: 'dropSpare', i }]); playSound(m, 'menu'); };
  });
  const sel = p.spares[spareSel];
  if (sel) gearCard(m, 560, 104, 345, sel, 'SPARE', true, 452);
  if (p.weapon) gearCard(m, 915, 104, 345, p.weapon, 'IN YOUR HANDS', true, 452); else fistsCard(m, 915, 104, 345, 'IN YOUR HANDS');
  (then as (() => void) | null)?.();
}

/** Every kind of weapon you have practised: its proficiency and how far to the next level. Two to a row, in a panel of its own beside the skills. */
function drawProficiency(m: MenuHost, x: number, top: number, wd: number, bottom: number) {
  const u = m.hud, p = m.me;
  const kinds = Object.keys(WEAPON_BASES).filter((id) => (p.prof[id] ?? 0) > 0);
  u.text(x, top, 'PROFICIENCY', 12, '#c8b8e0');
  const told = u.wrapped(x, top + 20, wd, kinds.length ? 'Your skill with each kind of weapon: more damage with each level.' : 'None yet: land hits with a weapon to practise its kind.', 11, '#8a7aa0');
  const cols = 2, rows = Math.ceil(kinds.length / cols), cw = Math.floor(wd / cols), y0 = top + 20 + told + 10;
  const rh = rows ? Math.min(44, Math.floor((bottom - y0) / rows)) : 0;
  kinds.forEach((id, i) => {
    const cx = x + (i % cols) * cw, cy = y0 + Math.floor(i / cols) * rh;
    const lv = profLevel(p, id), top10 = lv >= MASTERY.profLevels.length;
    const here = p.weapon?.baseId === id;
    // the name with its level at the end of the line, the bar to the next level under them
    u.fit(cx, cy, WEAPON_BASES[id].name, 11, here ? '#ffd23e' : '#ffffff', cw - 50);
    u.text(cx + cw - 16, cy, `${lv}`, 12, '#ffd23e', 1, 0);
    u.bar(cx, cy + 18, cw - 16, 4, top10 ? 1 : profAlong(p, id), 0xffd23e);
  });
}

/** A true monster's always-on bonuses and its transformation, with the numbers as they are now: elder blood makes
 *  them bigger, so the fixed words in FORMS (src/data/blood.ts) would understate them (handoff task 3, 2026-12-20). */
function formLine(p: Player): string {
  const d = formOf(p)!, n = formNow(p)!, pct = (v: number) => `+${Math.round(v * 100)}%`;
  const bonus = ([['damage', n.damage], ['health', n.health], ['melee and kick damage', n.melee], ['speed', n.speed], ['qi', n.qi]] as const)
    .filter(([, v]) => v > 0).map(([what, v]) => `${pct(v)} ${what}`);
  return `${bonus.join(', ')}, ${pct(n.kind)} more against ${d.kind}  ·  V: ${d.form} for ${Math.round(n.time)}s, every ${Math.round(n.cooldown)}s: ${d.power}`;
}
