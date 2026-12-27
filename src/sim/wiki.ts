// THE IN-GAME WIKI (owner, archive N84: "It fills out as you find things, go places, and fight enemies. It will have
// all data on things like enemies after you kill enough of them (like weaknesses and abilities)").
//
// What a player KNOWS is a plain list of counts, kept across lives beside the Blacksmithing level (World.kept.wiki,
// one list a player: the owner's "A", archive N105). The party learns together: a kill, a new floor or a thing
// carried is written into the list of every player in the world. Nothing is learned in the test room.
// What a page SAYS is worked out here from the game's own tables every time it is asked for, so the wiki can never
// disagree with the game. The screen is src/game/menus/wikiMenu.ts; the numbers are WIKI in src/data/wiki.ts.

import { ARTS } from '../data/armor';
import { EFFECTS, ELEMENTS, ELEMENT_IDS, LAND_ELEMENTS, beatenBy, type Element } from '../data/elements';
import { ENEMIES } from '../data/enemies';
import { SEGMENTS, THEMES } from '../data/floors';
import { MASTERY, SKILLS } from '../data/mastery';
import { MATERIALS } from '../data/materials';
import { RARITIES } from '../data/rarities';
import { USES, useText } from '../data/recipes';
import { GOODS, GROUNDS, PLACES, TIERS, WILDS, type Good, type GroundId, type MarkKind } from '../data/overworld';
import { CROPS, FARM, KITCHEN, plantWords } from '../data/farming';
import { DEEDS } from '../data/buildings';
import { MARKET } from '../data/economy';
import { FOUNDING } from '../data/founding';
import { BATTLE } from '../data/battle';
import { PARTY_KINDS } from '../data/parties';
import { OUTLAW } from '../data/outlaw';
import { PARTIES } from '../data/parties';
import { ROAD, WANTED } from '../data/roads';
import { towerLawWords } from './towerlaw';
import { FLOOR_RESOURCE, RESOURCES, WILD_RESOURCE } from '../data/resources';
import { PASSIVES, SKILL_TABLE } from '../data/skilltable';
import { TRAITS, WEAPON_BASES } from '../data/weapons';
import { BEHAVIOR_WORDS, GROUND_WORDS, LIFE_WORDS, MARK_WORDS, PLACE_WORDS, PUZZLE_WORDS, TIER_WORDS, WIKI, WIKI_SECTIONS, WILD_WORDS, type WikiSection } from '../data/wiki';
import { LAND_AREAS, type AreaKind } from '../data/areas';
import { skillsOf } from './abilities';
import { goesInto } from './crafting';
import { enemyElements, landElementLine, resistFactor, weaponElements, type ElemStats } from './elements';
import { armorParts, traitsOf } from './gear';
import { packCount } from './inventory';
import { settlementAt } from './overworld';
import { materialWords } from './materials';
import { wareOf } from './market';
import { weaponSkills } from './partskills';
import type { AreaState, Armor, Enemy, Gear, Player, World } from './types';

export type Lore = Record<string, number>;
export interface WikiLine { text: string; to?: string } // to: the page this line leads to, when it is clicked
export interface WikiEntry {
  key: string; // '<section>:<id>'
  name: string;
  known: boolean;
  color: number;
  icon?: string; // a picture's key, where the game has one
  sub: string; // one line under the name
  lines: WikiLine[];
  next?: string; // what is still to come, and what brings it
  stage: number; stages: number; // how far the page has filled in
  fresh?: boolean; // it has been found, or has filled in further, since it was last read
}

/** What this player knows (made on first asking). */
export function loreOf(w: World, p: Player): Lore {
  const all = (w.kept.wiki ??= []);
  return (all[p.id] ??= {});
}
const everything = (w: World): boolean => !!w.cheats.lore; // the test switch KNOW ALL: every page reads as filled in. Never saved, and nothing is written
const count = (w: World, p: Player, key: string): number => (everything(w) ? 999 : loreOf(w, p)[key] ?? 0);

/** The whole party learns it. Returns true if it was new to anyone. */
function learn(w: World, key: string, n = 1, atMost = Infinity): boolean {
  if (w.test) return false;
  let fresh = false;
  for (const p of w.players) {
    const lore = loreOf(w, p), had = lore[key] ?? 0;
    if (had >= atMost) continue;
    if (!had && Object.keys(lore).length >= WIKI.maxKeys) continue;
    lore[key] = Math.min(atMost, had + n);
    if (!had) fresh = true;
  }
  return fresh;
}
const once = (w: World, key: string): boolean => learn(w, key, 1, 1);
/**
 * A small line for the party: something new is in the wiki. A notice, not words over a head: until the review of piece 5
 * it rose from the player's head, into the big words in the middle of the screen ("THE BANDIT CAMP IS BROKEN").
 */
function tell(w: World, text: string): void {
  if (w.players.some((p) => !p.dead)) w.events.push({ type: 'notice', text, color: 0x5af0ff });
}

const stepsOf = (type: string): number[] => (ENEMIES[type]?.boss ? WIKI.bossKills : WIKI.kills);
const stageAt = (kills: number, steps: number[]): number => steps.filter((s) => kills >= s).length;

/** An enemy was hurt by a player: it is listed from now on. */
export function wikiMet(w: World, type: string): void {
  if (ENEMIES[type] && once(w, `met:${type}`)) tell(w, `WIKI: ${ENEMIES[type].name}`);
}
/** An enemy fell: one more kill of its kind, and a word when its page fills in further. */
export function wikiKill(w: World, e: Enemy): void {
  if (w.test || !ENEMIES[e.type]) return;
  const steps = stepsOf(e.type);
  const best = () => Math.max(0, ...w.players.map((p) => stageAt(loreOf(w, p)[`kill:${e.type}`] ?? 0, steps))); // (the furthest any of the party has come)
  const before = best();
  once(w, `met:${e.type}`);
  learn(w, `kill:${e.type}`);
  const after = best();
  if (after > before) tell(w, `WIKI: ${ENEMIES[e.type].name}, ${WIKI.killWords[after - 1]}`);
}
/** A floor of the tower was arrived on: its land, the floor, and the land's elements. */
export function wikiFloor(w: World): void {
  if (w.loc.kind !== 'tower') return;
  const theme = w.floor.def.theme;
  if (once(w, `land:${theme}`)) tell(w, `WIKI: ${landName(theme)}`);
  once(w, `floor:${w.floor.def.tileset}`);
  for (const el of LAND_ELEMENTS[theme] ?? []) once(w, `element:${el}`);
}

/**
 * A place of the overworld was walked into: its kind of ground, and the kinds of thing that stand on it (a size of
 * settlement, a landmark, a bandit camp, ruins), are listed. Kinds, not this one place: the wiki outlives the world.
 */
export function wikiWorld(w: World): void {
  if (w.loc.kind !== 'overworld' || w.test) return;
  const o = w.overworld, n = o.nodes[w.loc.nodeId];
  if (!n) return;
  const s = settlementAt(o, n.id), found: string[] = [];
  const see = (key: string, name: string) => { if (once(w, key)) found.push(name); };
  see(`ground:${n.ground}`, GROUND_WORDS[n.ground].name);
  if (s && TIER_WORDS[s.tier]) see(`tier:${s.tier}`, TIER_WORDS[s.tier].name);
  if (s && s.buildings.includes('wall')) once(w, 'wild:wall');
  if (n.mark) see(`mark:${n.mark.kind}`, MARK_WORDS[n.mark.kind].name);
  if (!s && n.camp) see(n.camp.name ? 'wild:hold' : 'wild:camp', n.camp.name ? WILD_WORDS.hold.name : WILD_WORDS.camp.name);
  if (!s && n.ruins.some((r) => r.why === 'abandoned')) see('wild:ruins', WILD_WORDS.ruins.name);
  if (found.length) tell(w, `WIKI: ${found[0]}${found.length > 1 ? ` and ${found.length - 1} more` : ''}`);
}
/**
 * HOW THE WORLD LIVES: the party did one of these things for the first time (opened a market's board, a plot, a Town
 * Hall's ledger, the founding screen; founded a settlement; since Phase 3: read a road's gate, had a price put on
 * its head, had a host march on a place of its own, stood at the Tower's gate), and its page is listed.
 */
export function wikiLife(w: World, what: 'market' | 'farm' | 'deed' | 'found' | 'steward' | 'road' | 'wanted' | 'host' | 'law' | 'outlaw'): void {
  if (w.test) return;
  const found: string[] = [];
  const see = (key: string, name: string) => { if (once(w, key)) found.push(name); };
  if (what === 'market') { see('life:market', LIFE_WORDS.market.name); see('life:price', LIFE_WORDS.price.name); }
  else if (what === 'steward') see('life:steward', `${LIFE_WORDS.found.name}, what a steward does`);
  else see(`life:${what}`, LIFE_WORDS[what].name);
  if (found.length) tell(w, `WIKI: ${found[0]}${found.length > 1 ? ` and ${found.length - 1} more` : ''}`);
}
/** The party broke a bandit camp: the pages of camps and strongholds tell what that gives. */
export function wikiBroke(w: World): void {
  if (once(w, 'wild:broke')) tell(w, `WIKI: ${WILD_WORDS.camp.name}, what breaking one gives`);
}

/** A place on a floor was walked into (or its seal was broken from afar): its kind is listed, with what this land calls it. */
export function wikiPlace(w: World, a: AreaState): void {
  if (!PLACE_WORDS[a.kind as AreaKind]) return;
  const fresh = !w.players.some((p) => loreOf(w, p)[`place:${a.kind}`]);
  learn(w, `place:${a.kind}`);
  once(w, `at:${a.kind}:${w.floor.def.theme}`);
  if (fresh && !w.test) tell(w, `WIKI: ${PLACE_WORDS[a.kind as AreaKind].name}`);
}
/** A puzzle was solved: its kind is told on the puzzle room's page. */
export function wikiPuzzle(w: World, kind: string): void { once(w, `puzzle:${kind}`); }
/** A place was cleared: the first time, its page tells what it gives. */
export function wikiPlaceDone(w: World, a: AreaState): void {
  if (!PLACE_WORDS[a.kind as AreaKind]) return;
  if (!w.players.some((p) => loreOf(w, p)[`place:${a.kind}`])) wikiPlace(w, a);
  const first = !w.players.some((p) => loreOf(w, p)[`cleared:${a.kind}`]);
  learn(w, `cleared:${a.kind}`);
  if (first && !w.test) tell(w, `WIKI: ${PLACE_WORDS[a.kind as AreaKind].name}, what it gives`);
}

/** Every second or so of the world's own time, what each player carries is looked over for things the wiki has not seen. */
export function stepWiki(w: World, dt: number): void {
  if (w.test) return;
  if (Math.floor(w.time / WIKI.scanEvery) === Math.floor((w.time - dt) / WIKI.scanEvery)) return;
  const found: string[] = [];
  const see = (key: string, name: string) => { if (once(w, key)) found.push(name); };
  for (const p of w.players) {
    for (const g of [p.weapon, p.offhand, ...p.spares]) if (g) seeGear(p, g, see);
    for (const a of [p.robe, p.boots]) if (a) seeArmor(a, see);
    for (const id of Object.keys(RESOURCES)) if (packCount(p, id) > 0) see(`mat:${id}`, RESOURCES[id].name);
  }
  if (found.length) tell(w, `WIKI: ${found[0]}${found.length > 1 ? ` and ${found.length - 1} more` : ''}`);
}
const matKey = (land: string | null | undefined): string => (land && MATERIALS[land] ? land : 'plain');
function seeGear(p: Player, g: Gear, see: (key: string, name: string) => void): void {
  if (WEAPON_BASES[g.baseId]) see(`weapon:${g.baseId}`, WEAPON_BASES[g.baseId].name);
  for (const q of g.parts ?? []) {
    const m = matKey(q.land);
    see(`material:${m}`, m === 'plain' ? 'Plain parts' : `${MATERIALS[m].name} parts`);
    for (const t of traitsOf(q)) if (t && TRAITS[t.id]) see(`trait:${t.id}`, TRAITS[t.id].name);
  }
  for (const s of [...weaponSkills(g), ...skillsOf(p, g)]) if (SKILLS[s.id]) see(`skill:${s.id}`, SKILLS[s.id].name);
  for (const el of Object.keys(weaponElements(g)) as Element[]) if (ELEMENTS[el]) see(`element:${el}`, ELEMENTS[el].name);
}
function seeArmor(a: Armor, see: (key: string, name: string) => void): void {
  for (const q of armorParts(a)) { const m = matKey(q.land); see(`material:${m}`, m === 'plain' ? 'Plain parts' : `${MATERIALS[m].name} parts`); }
  if (a.art && ARTS[a.art]) see(`art:${a.art}`, ARTS[a.art].name);
}

// ------------------------------------------------------------------ what the pages say

const segmentOf = (theme: string) => SEGMENTS.find((s) => s.theme === theme);
const landName = (theme: string): string => segmentOf(theme)?.name ?? THEMES[theme]?.name ?? theme;
/** Which land an enemy belongs to: it wanders there, swarms there, or guards one of its floors. */
function enemyLand(type: string): string | null {
  for (const t of Object.values(THEMES)) if (t.enemyPool.includes(type) || t.swarmer === type) return t.id;
  for (const s of SEGMENTS) if (s.floors.some((f) => f.boss === type || f.enemyPool?.includes(type))) return s.theme; // (a floor can have wanderers of its own)
  return null;
}
const unknown = (key: string, sub: string, stages = 1): WikiEntry => ({ key, name: '? ? ?', known: false, color: 0x6a5a80, sub, lines: [], stage: 0, stages });
const pct = (n: number) => `${Math.round(Math.abs(n) * 100)}%`;

/** The grounds of the world a beast lives on (none: it is no beast of the wilds), and whether this is one of the bandits. */
const groundsOf = (type: string): GroundId[] => (Object.keys(WILDS.beasts) as GroundId[]).filter((g) => WILDS.beasts[g].includes(type));
const isBandit = (type: string): boolean => [WILDS.bandits.blade, WILDS.bandits.archer, WILDS.bandits.brute, WILDS.bandits.chief].includes(type);

function enemyEntry(w: World, p: Player, type: string): WikiEntry {
  const def = ENEMIES[type], key = `enemies:${type}`, land = enemyLand(type), steps = stepsOf(type);
  const kills = count(w, p, `kill:${type}`), met = kills > 0 || count(w, p, `met:${type}`) > 0;
  const grounds = groundsOf(type), bandit = isBandit(type), wild = bandit || grounds.length > 0;
  const where = bandit ? 'At the bandit camps of the world' : wild ? 'Somewhere in the wilds of the world' : land && count(w, p, `land:${land}`) > 0 ? `Somewhere in ${landName(land)}` : 'Not met yet';
  if (!met) return unknown(key, where, steps.length);
  const stage = stageAt(kills, steps), els = enemyElements(type);
  const what = bandit ? 'A bandit' : wild ? (def.behavior === 'swarmer' ? 'A beast that runs in packs' : 'A beast of the wilds') : def.ruler ? 'The ruler of its land' : def.boss ? 'A guardian' : def.behavior === 'swarmer' ? 'Runs in packs' : 'Wanders its land';
  const lines: WikiLine[] = [];
  if (land) lines.push({ text: `Lives in ${landName(land)}.`, to: `lands:${land}` });
  if (bandit) lines.push({ text: type === WILDS.bandits.chief ? 'Leads the band of a bandit stronghold.' : type === WILDS.bandits.brute ? 'Stands with the band of a bandit stronghold.' : 'Stands with its band at the bandit camps and strongholds of the world.', to: type === WILDS.bandits.chief || type === WILDS.bandits.brute ? 'overworld:hold' : 'overworld:camp' });
  else if (wild) lines.push({ text: `Lives in the wilds of the world: ${grounds.map((g) => GROUNDS[g].name).join(', ')}.`, to: `overworld:ground:${grounds[0]}` });
  if (stage >= 1) {
    lines.push({ text: BEHAVIOR_WORDS[def.behavior] });
    if (def.hint) lines.push({ text: `"${def.hint}"` });
  }
  if (stage >= 2) lines.push({ text: `At level 1: ${def.hp} health, speed ${def.speed}${def.gems ? `, about ${def.gems} gems` : ''}, ${def.xp} cultivation. ${wild ? 'The further from your home, the tougher it is and the harder it hits' : 'Each floor higher makes it tougher and its hits harder'}.` });
  if (stage >= 3) {
    if (!els.length) lines.push({ text: 'It is of no element: nothing is strong or weak against it.' });
    else {
      const aff: ElemStats = Object.fromEntries(els.map((el) => [el, 1 / els.length]));
      const f = (el: Element) => resistFactor(aff, el);
      const weak = ELEMENT_IDS.filter((el) => f(el) < 0.98), strong = ELEMENT_IDS.filter((el) => f(el) > 1.02);
      lines.push({ text: `It is made of ${els.map((el) => ELEMENTS[el].name).join(' and ')}.`, to: `elements:${els[0]}` });
      // (one of two elements leans to one of them, each by its own dice: the numbers are then the middle of what you will meet)
      const about = els.length > 1 ? 'about ' : '';
      if (weak.length) lines.push({ text: `WEAK to ${weak.map((el) => `${ELEMENTS[el].name} (resists it ${about}${pct(1 - f(el))} less)`).join(', ')}.`, to: `elements:${weak[0]}` });
      if (strong.length) lines.push({ text: `RESISTS ${strong.map((el) => `${ELEMENTS[el].name} (${about}${pct(f(el) - 1)} more)`).join(', ')}.` });
    }
  }
  const to = steps[stage];
  return {
    key, name: def.name, known: true, color: def.color, icon: `char_${type}_0`, lines, stage, stages: steps.length,
    sub: `${what}  ·  ${kills >= 999 ? 'known in full' : `${kills} killed`}`,
    next: stage < steps.length ? `${Math.max(1, to - kills)} more kill${to - kills > 1 ? 's' : ''}: ${WIKI.killWords[stage]}.` : undefined,
  };
}

function landEntry(w: World, p: Player, theme: string): WikiEntry {
  const seg = segmentOf(theme)!, key = `lands:${theme}`, col = THEMES[theme]?.color ?? 0xffffff;
  if (count(w, p, `land:${theme}`) <= 0) return unknown(key, 'A land of the tower you have not set foot in');
  const floors = seg.floors, reached = floors.filter((f) => count(w, p, `floor:${f.tileset}`) > 0).length;
  const lines: WikiLine[] = [{ text: seg.blurb }];
  const el = landElementLine(theme);
  if (el) lines.push({ text: `${el}.`, to: `elements:${(LAND_ELEMENTS[theme] ?? [])[0]}` });
  if (MATERIALS[theme]) lines.push({ text: `Parts and materials from here are ${MATERIALS[theme].name}.`, to: `gear:material:${theme}` });
  if (THEMES[theme]?.twistLine) lines.push({ text: THEMES[theme].twistLine! });
  floors.forEach((f, i) => {
    if (count(w, p, `floor:${f.tileset}`) <= 0) { lines.push({ text: `Floor ${i + 1}: not reached yet.` }); return; }
    const res = FLOOR_RESOURCE[f.tileset], boss = f.boss && ENEMIES[f.boss];
    const find = res ? `  Found here: ${count(w, p, `mat:${res}`) > 0 ? RESOURCES[res].name : '? ? ?'}.` : '';
    const who = boss ? `  ${boss.ruler ? 'Its ruler' : 'Its guardian'}: ${count(w, p, `met:${f.boss}`) > 0 ? boss.name : '? ? ?'}.` : '';
    lines.push({ text: `Floor ${i + 1}: ${f.title}.${find}${who}` });
  });
  const folk = [...(THEMES[theme]?.enemyPool ?? []), THEMES[theme]?.swarmer].filter((t): t is string => !!t && !!ENEMIES[t]);
  if (folk.length) lines.push({ text: `Who wanders it: ${folk.map((t) => (count(w, p, `met:${t}`) > 0 ? ENEMIES[t].name : '? ? ?')).join(', ')}.` });
  return { key, name: seg.name, known: true, color: col, sub: `${reached} of ${floors.length} floors reached`, lines, stage: reached, stages: floors.length, next: reached < floors.length ? 'Each floor you reach is added here.' : undefined };
}

function placeEntry(w: World, p: Player, kind: AreaKind): WikiEntry {
  const d = PLACE_WORDS[kind], key = `places:${kind}`, found = count(w, p, `place:${kind}`), done = count(w, p, `cleared:${kind}`);
  const stages = kind === 'hideout' ? 1 : 2; // (nothing to clear in the hidden market: it tells all at once)
  if (found <= 0) return unknown(key, 'A kind of place you have not walked into', stages);
  const stage = Math.min(stages, 1 + (done > 0 ? 1 : 0));
  const lines: WikiLine[] = [{ text: d.what }];
  if (stage >= stages) lines.push({ text: d.gives });
  if (kind === 'trial') {
    // its four puzzles, each told once one of its kind has been solved
    const solved = Object.entries(PUZZLE_WORDS).filter(([k]) => count(w, p, `puzzle:${k}`) > 0);
    for (const [, words] of solved) lines.push({ text: `A puzzle you have solved. ${words}.` });
    const left = Object.keys(PUZZLE_WORDS).length - solved.length;
    if (left) lines.push({ text: `${left} kind${left > 1 ? 's' : ''} of puzzle you have not solved yet.` });
  }
  const lands = SEGMENTS.map((s) => s.theme).filter((t) => count(w, p, `at:${kind}:${t}`) > 0 && LAND_AREAS[t]?.[kind]);
  if (lands.length) lines.push({ text: `What the lands call it: ${lands.map((t) => `${LAND_AREAS[t][kind].name} (${landName(t)})`).join(', ')}.`, to: `lands:${lands[0]}` });
  const sub = found >= 999 ? 'known in full' : `${found} found${stages > 1 ? `  ·  ${done} cleared` : ''}`;
  return { key, name: d.name, known: true, color: d.color, sub, lines, stage, stages, next: stage < stages ? 'Clear one: what it gives.' : undefined };
}

// ------------------------------------------------------------------ the world outside the tower
const GOOD_WORDS: Record<Good, string> = { food: 'food', ore: 'ore', wood: 'wood', lux: 'fine things' };
const listOf = (names: string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

function groundEntry(w: World, p: Player, g: GroundId): WikiEntry {
  const d = GROUND_WORDS[g], key = `overworld:ground:${g}`;
  if (count(w, p, `ground:${g}`) <= 0) return unknown(key, 'A kind of ground you have not stood on');
  const rich = GROUNDS[g].rich, most = GOODS.filter((x) => rich[x] >= 0.6), least = GOODS.filter((x) => rich[x] <= 0.2);
  const lines: WikiLine[] = [{ text: d.what }];
  lines.push({ text: `${most.length ? `Rich in ${listOf(most.map((x) => GOOD_WORDS[x]))}` : 'Rich in nothing much'}${least.length ? `; poor in ${listOf(least.map((x) => GOOD_WORDS[x]))}` : ''}. What a settlement here builds, and what you can gather in its wild places, follows from that.` });
  const things = GOODS.filter((x) => rich[x] >= 0.3).map((x) => WILD_RESOURCE[x]).filter((id) => RESOURCES[id]);
  if (things.length) lines.push({ text: `Gathered in its wild places: ${things.map((id) => (count(w, p, `mat:${id}`) > 0 ? RESOURCES[id].name : '? ? ?')).join(', ')}.` });
  const beasts = WILDS.beasts[g].filter((t) => ENEMIES[t]);
  if (beasts.length) lines.push({ text: `Beasts of its wild places: ${beasts.map((t) => (count(w, p, `met:${t}`) > 0 ? ENEMIES[t].name : '? ? ?')).join(', ')}.` });
  if (GROUNDS[g].slow > 1) lines.push({ text: `Hard going: a road over it is ${pct(GROUNDS[g].slow - 1)} longer to walk.` });
  return { key, name: d.name, known: true, color: d.color, sub: 'A kind of ground', lines, stage: 1, stages: 1 };
}
function tierEntry(w: World, p: Player, tier: number): WikiEntry {
  const d = TIER_WORDS[tier], key = `overworld:tier:${tier}`;
  if (count(w, p, `tier:${tier}`) <= 0) return unknown(key, 'A size of settlement you have not stood in');
  const t = TIERS[tier], [mw, mh] = PLACES.size[tier], lines: WikiLine[] = [{ text: d.what }];
  lines.push({ text: `Up to ${t.cap} people and ${t.slots} buildings. ${tier < TIERS.length - 1 ? `It grows into a ${TIER_WORDS[tier + 1].name.toLowerCase()} when it has the people, wood and ore for it` : 'Nothing is larger'}.` });
  lines.push({ text: `${PLACES.folk[tier]} or so of its people are in its streets as you walk in. Its map is ${mw} by ${mh} tiles.` });
  if (count(w, p, 'wild:wall') > 0) lines.push({ text: WILD_WORDS.wall });
  return { key, name: d.name, known: true, color: 0xe8dcc0, sub: 'A size of settlement', lines, stage: 1, stages: 1 };
}
function markEntry(w: World, p: Player, kind: MarkKind): WikiEntry {
  const d = MARK_WORDS[kind], key = `overworld:mark:${kind}`;
  if (count(w, p, `mark:${kind}`) <= 0) return unknown(key, 'A kind of landmark you have not stood at');
  const lines: WikiLine[] = [{ text: d.what }];
  if (kind === 'deep') lines.push({ text: `Its beasts are ${WILDS.level.deep} levels above those of the ground around it, and there are ${pct(WILDS.deepPacks - 1)} more packs.` });
  return { key, name: d.name, known: true, color: d.color, sub: kind === 'tower' ? 'The middle of the world' : 'A kind of landmark', lines, stage: 1, stages: 1 };
}
function campEntry(w: World, p: Player, kind: 'camp' | 'hold'): WikiEntry {
  const d = WILD_WORDS[kind], key = `overworld:${kind}`;
  if (count(w, p, `wild:${kind}`) <= 0) return unknown(key, 'Something of the wilds you have not come upon', 2);
  const broke = count(w, p, 'wild:broke') > 0, B = WILDS.bandits, lines: WikiLine[] = [{ text: d.what }];
  lines.push({ text: `One bandit stands there for every ${B.per} of the band, ${B.least} at least and ${B.most} at most, ${kind === 'hold' ? B.holdLevel : B.level} level${(kind === 'hold' ? B.holdLevel : B.level) > 1 ? 's' : ''} above the beasts of the place.` });
  if (broke) lines.push({ text: d.gives });
  return { key, name: d.name, known: true, color: d.color, sub: 'In the wilds', lines, stage: broke ? 2 : 1, stages: 2, next: broke ? undefined : 'Break one: what that gives.' };
}
function ruinsEntry(w: World, p: Player): WikiEntry {
  const d = WILD_WORDS.ruins, key = 'overworld:ruins';
  if (count(w, p, 'wild:ruins') <= 0) return unknown(key, 'Something of the wilds you have not come upon');
  return { key, name: d.name, known: true, color: d.color, sub: 'In the wilds', lines: [{ text: d.what }], stage: 1, stages: 1 };
}
function lifeEntry(w: World, p: Player, kind: keyof typeof LIFE_WORDS): WikiEntry {
  const d = LIFE_WORDS[kind], key = `overworld:life:${kind}`;
  if (count(w, p, `life:${kind}`) <= 0) return unknown(key, d.hint, kind === 'found' ? 2 : 1);
  const lines: WikiLine[] = [{ text: d.what }], M = MARKET, F = FOUNDING;
  let stage = 1, stages = 1, next: string | undefined;
  if (kind === 'market') {
    lines.push({ text: `You pay ${pct(M.spread.buy - 1)} over the price and are paid ${pct(1 - M.spread.sell)} under it (${pct(M.spreadMarket.buy - 1)} where the place has built a market): buying and selling back at one board always loses gems.` });
    lines.push({ text: `Each unit across the board moves its price. The shelf is ${pct(M.shelf)} of what the place can spare; past it you still buy, at ${M.importMult} times the usual price, never more (${M.homeCap} times at your home).` });
    lines.push({ text: `A market pays out of a purse of ${M.purseHead} gems a head a season, and more for every land of the Tower it has heard was cleared. What you spend there goes back into it.` });
    lines.push({ text: `WARES are what has come down from the Tower. SELL GEAR pays ${pct(M.gearShare)} of what a shop would ask, or trades it straight for goods off the shelf.` });
    lines.push({ text: 'Every settlement has a board on its square. A plain village\'s is a trade board: the four goods only. Where a market stands (your home, every town and city, a village that has built one) the board also sells what has come down from the Tower and buys gear.' });
  } else if (kind === 'price') {
    lines.push({ text: 'What a place makes follows its ground and its buildings; what it uses follows its people, its size, its court and its wars. A drought, a blight, a raid or a siege shows in the price a season later.' });
    lines.push({ text: 'Each season settlements a road or two apart trade what is cheap in one for what is costly in the other. The goods ride in caravans: a bandit camp\'s band lies in wait on one road beside it and takes half of each load it stops, unless a patrol walks that road. A war between two kingdoms shuts a road.' });
    lines.push({ text: `Services follow the goods: the healer and a bed follow food, the blacksmith and a shop's weapons follow ore, robes, boots and qi follow luxuries. Never under ${pct(M.service.least)} of the usual, never over ${M.service.most} times.` });
    lines.push({ text: 'What you buy and sell is weighed too: buy a place short and it asks more next season, and a place that remembers you buying much of a good builds for it.' });
  } else if (kind === 'farm') {
    lines.push({ text: `${FARM.yard} plots lie behind your house, and up to ${FARM.farm} behind a farm you own. A harvest follows the ground's richness in food, the season's luck, a drought and a blight; it is fixed the day you plant.` });
    lines.push({ text: 'What still stands in a yard on the first day of winter is lost. A planter in the house grows in any season.' });
    lines.push({ text: `A stove in your house cooks: grain into bread, and bread with meat or greens into a sandwich. An inn's kitchen sells ${KITCHEN.day} dishes a day out of the place's own food.` });
    lines.push({ text: `A night in your own bed leaves you rested for ${FARM.restedDays} day: ${pct(FARM.rested)} more strain tolerance. No bed takes you again before you have been awake half a day.` });
  } else if (kind === 'deed') {
    lines.push({ text: `A deed costs ${DEEDS.priceSeasons} seasons of what the building would bring you there, at the day's prices. Its share is ${pct(DEEDS.share)} of what it adds to what the place makes, less ${pct(DEEDS.upkeep)} upkeep, taken as goods at the Town Hall.` });
    lines.push({ text: `${DEEDS.keep} seasons of a share wait at most. A hungry place keeps its food. A farm of your own has a field you plant; a workshop has a workbench; at a market of your own you sell at the full price and can leave goods to be sold.` });
    lines.push({ text: `A building that falls with its place is a ruin, raised again for ${pct(DEEDS.ruin)} of the wood and ore. A fallen Town Hall is raised out of the place's stores: give it wood and ore, and the world remembers who did.` });
  } else if (kind === 'road') {
    const R = ROAD, band = PARTY_KINDS.band.fighters!;
    lines.push({ text: `A bandit camp's band lies in the trees at one place on a road beside its camp. As you come it steps out and asks a toll: ${pct(R.toll.share)} of the gems you carry, ${R.toll.least} at the least. Pay and it stands aside, draw steel, or turn back: it does not follow. A band is ${band.least} to ${band.most} on the road.` });
    lines.push({ text: `At a road's signpost you can watch the road, up to ${R.waitMost} days at a time: the days run until somebody is about to come into sight, and then they come along it for you to see.` });
    lines.push({ text: 'Nobody fights until steel is drawn: by a blow, or by a blow on the lock of a cart. A broken lock spills the cart\'s load on the road, and what you pick up is yours as far as your pack has room; a carriage has a strongbox. What you take never reaches the town that waited for it, and its prices show it.' });
    lines.push({ text: 'A walk by the map is what it was: the days pass, and a line tells you whom you passed. It stops only where a band, or a patrol that wants you, would stop you: you are set down on the road a little short of them. A hired carriage is not stopped.' });
    lines.push({ text: `The road's people are stronger the further from your home: level ${R.level.base} on the roads out of it, ${R.level.perRoad} more a road, ${R.level.most} at most; a captain or a chief ${R.level.lead} more.` });
    lines.push({ text: 'A market board keeps what its place has heard of prices elsewhere, and how old the word is: caravans carry it.', to: 'overworld:life:price' });
  } else if (kind === 'wanted') {
    const X = WANTED;
    lines.push({ text: `The price is ${X.times} times the worth of what you took, ${X.least} gems at the least. When one of a cart's people is left he runs down the road for its gate: if he gets away, or you leave while any of them lives, they tell. If nobody of theirs got away, nobody knows.` });
    lines.push({ text: 'While it stands, that kingdom\'s patrols come after you on its roads (pay, fight, or lose them), and in its places the carriage post and the Town Hall\'s deeds and charters are shut to you. Shops, markets, inns, healers and your own house serve you as before.' });
    lines.push({ text: `Pay it at any Town Hall of that kingdom or to a patrol that asks it, or wait: it is forgotten after ${X.years} years.` });
  } else if (kind === 'host') {
    const B = BATTLE;
    lines.push({ text: `Three things march: the host of a kingdom whose claim you refused, a war's army sent against one of those places, and once a year the raiders of a bandit camp beside one. A host musters ${B.muster} days (raiders ${B.raidMuster}), then walks the roads, and is told in red wherever you are.` });
    lines.push({ text: 'No rest sleeps past it: a bed, a wait or a walk into the place stops on the day the host reaches the gate. If nobody of yours is there, the dice of war decide.' });
    lines.push({ text: 'It can be met on the road before it gets there. It marches in peace until it is struck; it breaks there as it would at the gate, and never arrives; and whoever of it falls short of that is not at the gate either.' });
    lines.push({ text: `They are ${B.host.base}, and ${B.host.perTimes} more for each time they outnumber the place, ${B.host.most} at most. They come in by the gate of their road, ${B.wave.size} at a time, and make for the square.` });
    lines.push({ text: `Beside you stand the place's militia, one for each ${B.militia.per} of its people (${B.militia.least} to ${B.militia.most}). Each wall holds the gate ${B.wave.gateSeconds} seconds longer and puts ${B.archers.perWall} archers beside it.` });
    lines.push({ text: `They break when ${pct(B.breakAt)} of them are down or their captain falls, and give up after ${B.minutes} minutes. They win by holding the square ${B.hold.seconds} seconds with nobody of yours in it. Fall or walk out, and the dice decide with what was left of them.` });
  } else if (kind === 'outlaw') {
    const U = OUTLAW, B = PARTIES.band;
    lines.push({ text: `Break it and its loot is yours, as always. Keep it and ${pct(U.yield)} of the band yields to you (${U.least} at the least); a stronghold keeps its name. ${pct(U.share)} of its chest is yours at once, at the fire.` });
    lines.push({ text: `The band grows as camps do and lies in wait on the road beside it that carries the most. Of each load it stops it takes ${pct(B.take)}, and ${pct(U.share)} of that is put by for you at the fire. What you leave lying is drunk away, ${pct(B.spend)} a season.`, to: 'overworld:life:road' });
    lines.push({ text: `What it takes is on your head with the kingdom (or free town) whose cart it was: ${pct(U.blame)} of its worth at the usual prices. It lets the carts of your home and of a settlement you founded go by, and robs neither.`, to: 'overworld:life:wanted' });
    lines.push({ text: 'The fire keeps a bed for you, free. At the fire you can also send the band away: the camp is no more.' });
    lines.push({ text: `Settlements storm camps as they always have. Soldiers sent against yours march, and are told in red. Be at the fire on their day and you fight them with the band that sits there (one for each ${U.folk.per} of the camp, ${U.folk.least} to ${U.folk.most}). If you are away, or lose the fire, the camp is cleared.`, to: 'overworld:life:host' });
  } else if (kind === 'law') {
    lines.push({ text: `${towerLawWords()} More than that, and its gate stays shut until some wait outside; the same is asked at every pad that leads up.` });
    lines.push({ text: 'A cultivator is one of you, or a companion who walks with you. What an art calls up for a while is not one, and does not count.' });
    lines.push({ text: 'Militia, soldiers and anyone else who fights beside you in the world never pass the gate.', to: 'overworld:mark:tower' });
  } else {
    lines.push({ text: `It takes ${F.hall.wood} wood and ${F.hall.ore} ore for its Town Hall, and food for its first store: ${F.own.food} on your own, ${F.charter.food} under a kingdom. All of it is carried there in your pack.` });
    lines.push({ text: `Under a kingdom: buy a charter (${F.charter.gems} gems) at the Town Hall of a town or city of it within ${F.charter.roads} roads of the ground. It sends ${F.charter.settlers} settlers and is the liege. On your own: ${F.own.first} people follow you, and it answers to nobody.` });
    lines.push({ text: 'No stake stands where there is a bandit camp (break it first), fresh ruins, a landmark nobody settles, or the Tower. The screen names what threatens the ground before you pay.' });
    stages = 2;
    if (count(w, p, 'life:steward') > 0) {
      stage = 2;
      lines.push({ text: `You are its steward. At its Town Hall you order what it builds next, give it goods, sleep for nothing, and take a share: ${pct(F.share)} of what it can spare each season, ${F.keep} seasons at most.` });
      lines.push({ text: `To a free settlement of yours up to ${F.own.come} people a season come from places within ${F.own.roads} roads that are hungry, struck or disloyal, while it can feed them.` });
      lines.push({ text: `A kingdom near enough may lay claim to a free one. The claim waits a season for your answer and is said in red wherever you arrive. Yield and it is their vassal; refuse and their host marches on you. Unanswered, your steward yields to ${F.claim.yield} times your people and refuses less.`, to: 'overworld:life:host' });
      lines.push({ text: 'The world\'s history calls you its Founder from then on, and its Lord once it has grown into a town.' });
    } else next = 'Found one: what its steward does.';
  }
  return { key, name: d.name, known: true, color: d.color, sub: 'How the world lives', lines, stage, stages, next };
}
function worldEntries(w: World, p: Player): WikiEntry[] {
  return [
    ...(Object.keys(LIFE_WORDS) as (keyof typeof LIFE_WORDS)[]).map((k) => lifeEntry(w, p, k)),
    ...(Object.keys(GROUND_WORDS) as GroundId[]).map((g) => groundEntry(w, p, g)),
    ...[1, 2, 3, 4].filter((t) => TIER_WORDS[t]).map((t) => tierEntry(w, p, t)),
    ...(Object.keys(MARK_WORDS) as MarkKind[]).map((k) => markEntry(w, p, k)),
    campEntry(w, p, 'camp'), campEntry(w, p, 'hold'), ruinsEntry(w, p),
  ];
}

const KIND_WORDS: Record<string, string> = { plant: 'A plant', ore: 'An ore', part: 'Taken from a creature', fruit: 'A fruit', food: 'Cooked food', qifruit: 'A qi fruit', blood: 'Monster blood' };
function materialEntry(w: World, p: Player, id: string): WikiEntry {
  const def = RESOURCES[id], key = `materials:${id}`, landKnown = count(w, p, `land:${def.land}`) > 0;
  if (count(w, p, `mat:${id}`) <= 0) return unknown(key, landKnown && segmentOf(def.land) ? `Somewhere in ${landName(def.land)}` : 'Not found yet');
  const lines: WikiLine[] = [], words = materialWords(id), into = goesInto(id);
  lines.push(segmentOf(def.land) ? { text: `Found: ${def.from}.`, to: `lands:${def.land}` } : { text: `From: ${def.from}.` });
  if (words && MATERIALS[def.land]) lines.push({ text: `As a material it is ${words}: feed it to a furnace and the next pull leans to ${MATERIALS[def.land].name} parts, or forge a part from three of them at the blacksmith.`, to: `gear:material:${def.land}` });
  else if (words) lines.push({ text: `As a material it is ${words}: a blacksmith forges a plain part from three of them, with no element. It is as pure as the ground it came from is rich, and purest at a spirit vein.` }); // (the overworld's own: Phase 2, piece 3)
  if (wareOf(id)) lines.push({ text: 'A market buys it at its board, and pays more the purer it is.' });
  if (USES[id]) lines.push({ text: `Eaten or drunk: ${useText(id)}.` });
  if (into) lines.push({ text: `It makes ${into}.` });
  if (CROPS[id]) lines.push({ text: `A crop: ${CROPS[id].about}. Planted in ${plantWords(CROPS[id])}; ripe ${CROPS[id].days} days after a handful of it goes into a plot.` });
  return { key, name: def.name, known: true, color: def.color, icon: `res_${id}`, sub: KIND_WORDS[def.kind] ?? 'A thing', lines, stage: 1, stages: 1 };
}

const PASSIVE_WORDS: Record<string, string> = {
  base: 'Always on: it raises the base line of your strain while you hold the weapon.',
  spike: 'It costs nothing until it triggers; each time it does, a spike of strain.',
  toggle: 'It can be switched on and off on the pause screen. Off, it does nothing and costs no strain.',
};
function gearEntries(w: World, p: Player): WikiEntry[] {
  const out: WikiEntry[] = [];
  for (const b of Object.values(WEAPON_BASES)) {
    const key = `gear:weapon:${b.id}`;
    if (count(w, p, `weapon:${b.id}`) <= 0) { out.push(unknown(key, 'A kind of weapon you have not carried')); continue; }
    const lines: WikiLine[] = [{ text: b.blurb }];
    lines.push({ text: `Before its parts and your level: ${b.damage} damage a hit${b.pellets > 1 ? `, ${b.pellets} at once` : ''}, ${b.fireRate} attack${b.fireRate === 1 ? '' : 's'} a second.` });
    if (SKILLS[b.id]) lines.push({ text: `Its own skill is ${SKILLS[b.id].name}: yours with any ${b.name} once your proficiency with the kind is ${MASTERY.skillAt}.`, to: `skills:skill:${b.id}` });
    lines.push({ text: 'Every weapon is three parts. Each part has a tier and a material of its own, and may carry passives and an ability.' });
    out.push({ key, name: b.name, known: true, color: 0xffffff, sub: `A kind of weapon  ·  ${b.melee ? 'melee' : 'ranged'}`, lines, stage: 1, stages: 1 });
  }
  for (const m of [...Object.keys(MATERIALS), 'plain']) {
    const key = `gear:material:${m}`;
    if (count(w, p, `material:${m}`) <= 0) { out.push(unknown(key, 'What a part can be made of')); continue; }
    if (m === 'plain') { out.push({ key, name: 'Plain parts', known: true, color: 0xb8b8c8, sub: 'What a part is made of', lines: [{ text: 'A part of no land\'s material. It has no word in a part\'s name and carries no element.' }, { text: 'What the overworld\'s shop sells is of plain parts. A furnace in the overworld leaves a part\'s material as it is; one on a tower floor leans to its land\'s.' }], stage: 1, stages: 1 }); continue; }
    const els = LAND_ELEMENTS[m] ?? [];
    const lines: WikiLine[] = [{ text: `What parts found or forged in ${landName(m)} are made of.`, to: `lands:${m}` }];
    if (els.length) lines.push({ text: `It carries ${els.map((el) => ELEMENTS[el].name).join(' and ')}: a weapon's part of it adds that to every hit${els.length > 1 ? ', about half of each' : ''}.`, to: `elements:${els[0]}` });
    lines.push({ text: 'Two elements on one weapon wash each other out when one overcomes the other: the bigger keeps the difference.' });
    lines.push({ text: 'Worn, it makes hits of the element it overcomes hurt less, and hits of the element that overcomes it hurt as much more.' });
    out.push({ key, name: `${MATERIALS[m].name} parts`, known: true, color: THEMES[m]?.color ?? 0xffffff, sub: 'What a part is made of', lines, stage: 1, stages: 1 });
  }
  for (const t of Object.values(TRAITS)) {
    const key = `gear:trait:${t.id}`;
    if (count(w, p, `trait:${t.id}`) <= 0) { out.push(unknown(key, 'A passive you have not carried')); continue; }
    const gold = t.per ? t.per[4] ?? t.at : t.at, kind = PASSIVES[t.id]?.kind;
    const lines: WikiLine[] = [{ text: `On a Gold part: ${t.say(gold, t.only === 'melee')}.` }];
    if (kind && PASSIVE_WORDS[kind]) lines.push({ text: PASSIVE_WORDS[kind] });
    lines.push({ text: `A passive sits on a part and is never of a higher tier than its part${t.only ? `. Only on ${t.only} weapons` : ''}${t.min ? `. Found from ${RARITIES[t.min].name} parts up` : ''}.` });
    out.push({ key, name: t.name, known: true, color: t.color, sub: 'A passive on a part', lines, stage: 1, stages: 1 });
  }
  return out;
}

function skillEntries(w: World, p: Player): WikiEntry[] {
  const out: WikiEntry[] = [];
  for (const [id, s] of Object.entries(SKILLS)) {
    const key = `skills:skill:${id}`, row = SKILL_TABLE[`skill:${id}`], base = WEAPON_BASES[id];
    if (count(w, p, `skill:${id}`) <= 0) { out.push(unknown(key, 'A weapon skill you have not had')); continue; }
    const lines: WikiLine[] = [{ text: `${s.desc[0].toUpperCase()}${s.desc.slice(1)}.` }];
    if (row) lines.push({ text: `One use costs ${row.strain} strain and it rests ${row.rest} seconds. Practice shortens the rest to nothing.` });
    if (base) lines.push({ text: `The ${base.name}'s own skill: yours at proficiency ${MASTERY.skillAt} with the kind. A part of any weapon can carry it as an ability, to use before that.`, to: `gear:weapon:${id}` });
    lines.push({ text: 'Have it twice (your own and on a part, or on two parts) and it has a second charge.' });
    out.push({ key, name: s.name, known: true, color: 0xffd23e, sub: 'A weapon skill', lines, stage: 1, stages: 1 });
  }
  for (const a of Object.values(ARTS)) {
    const key = `skills:art:${a.id}`;
    if (count(w, p, `art:${a.id}`) <= 0) { out.push(unknown(key, `An art of ${a.slot === 'robe' ? 'a robe' : 'boots'} you have not worn`)); continue; }
    const lines: WikiLine[] = [{ text: `${a.desc[0].toUpperCase()}${a.desc.slice(1)}.` }];
    if (a.cooldown) lines.push({ text: `It rests ${a.cooldown} seconds between uses.` });
    if (a.element) lines.push({ text: `Its element is ${ELEMENTS[a.element].name}: a part whose material clashes with that cannot hold it.`, to: `elements:${a.element}` });
    out.push({ key, name: a.name, known: true, color: a.color, sub: a.slot === 'robe' ? 'An art of a robe: used with its key' : 'An art of boots: a passive', lines, stage: 1, stages: 1 });
  }
  return out;
}

function elementEntry(w: World, p: Player, el: Element): WikiEntry {
  const d = ELEMENTS[el], key = `elements:${el}`;
  if (count(w, p, `element:${el}`) <= 0) return unknown(key, 'One of the five elements');
  const over = ELEMENTS[d.beats], under = ELEMENTS[beatenBy(el)];
  const lands = Object.keys(LAND_ELEMENTS).filter((l) => LAND_ELEMENTS[l].includes(el) && segmentOf(l));
  const lines: WikiLine[] = [
    { text: `${d.name} ${d.how} ${over.name}: it gets past the resistance of ${over.name} things more easily.`, to: `elements:${d.beats}` },
    { text: `${under.name} ${under.how} it: ${d.name} things are weak to ${under.name}.`, to: `elements:${under.id}` },
    { text: `What gets past an enemy's resistance is added to the hit, and ${EFFECTS[d.effect].about}.` },
    { text: `Worn, ${d.name} makes ${over.name} hits hurt less and ${under.name} hits hurt as much more.` },
  ];
  if (lands.length) lines.push({ text: `Lands made of it: ${lands.map((l) => (count(w, p, `land:${l}`) > 0 ? landName(l) : '? ? ?')).join(', ')}.`, to: count(w, p, `land:${lands[0]}`) > 0 ? `lands:${lands[0]}` : undefined });
  return { key, name: d.name, known: true, color: d.color, sub: `Overcomes ${over.name}  ·  overcome by ${under.name}`, lines, stage: 1, stages: 1 };
}

/** Every page of a section, in a fixed order, the unknown ones too (as "? ? ?"). */
export function wikiEntries(w: World, p: Player, section: WikiSection): WikiEntry[] {
  const all = pagesOf(w, p, section);
  // NEW: found, or filled in further, since it was last read (what was read is kept with what is known, as 'seen:<page>')
  if (!everything(w)) { const lore = loreOf(w, p); for (const e of all) e.fresh = e.known && (lore[`seen:${e.key}`] ?? 0) < e.stage + 1; }
  return all;
}
/** A page was opened: it is no longer new (until it fills in further). */
export function wikiRead(w: World, p: Player, key: string): void {
  const section = sectionOf(key);
  if (!section || w.test || everything(w)) return;
  const e = pagesOf(w, p, section).find((x) => x.key === key);
  if (e?.known) loreOf(w, p)[`seen:${key}`] = e.stage + 1;
}
/** How many pages are new, in the whole wiki. */
export const wikiFresh = (w: World, p: Player): number => WIKI_SECTIONS.reduce((n, s) => n + wikiCount(w, p, s.id).fresh, 0);

function pagesOf(w: World, p: Player, section: WikiSection): WikiEntry[] {
  switch (section) {
    case 'enemies': {
      // land by land in the order of the table, a land's wanderers before its guardians
      const rank = (t: string) => (ENEMIES[t].ruler ? 2 : ENEMIES[t].boss ? 1 : 0);
      const lands = [...Object.keys(THEMES), null] as (string | null)[];
      const ids = Object.keys(ENEMIES).filter((t) => !ENEMIES[t].thing); // (a cart of the roads is no creature)
      return lands.flatMap((l) => ids.filter((t) => enemyLand(t) === l).sort((a, b) => rank(a) - rank(b))).map((t) => enemyEntry(w, p, t));
    }
    case 'lands': return SEGMENTS.map((s) => landEntry(w, p, s.theme));
    case 'overworld': return worldEntries(w, p);
    case 'places': return (Object.keys(PLACE_WORDS) as AreaKind[]).map((k) => placeEntry(w, p, k));
    case 'materials': return Object.keys(RESOURCES).map((id) => materialEntry(w, p, id));
    case 'gear': return gearEntries(w, p);
    case 'skills': return skillEntries(w, p);
    case 'elements': return ELEMENT_IDS.map((el) => elementEntry(w, p, el));
  }
}
/** How much of a section is known. */
export function wikiCount(w: World, p: Player, section: WikiSection): { known: number; of: number; fresh: number } {
  const all = wikiEntries(w, p, section);
  return { known: all.filter((e) => e.known).length, of: all.length, fresh: all.filter((e) => e.fresh).length };
}
/** The section a page belongs to. */
export const sectionOf = (key: string): WikiSection | null => WIKI_SECTIONS.find((s) => key.startsWith(s.id + ':'))?.id ?? null;

/** What a save may hold of the wiki: plain counts under short keys. */
export function cleanLore(raw: unknown): Lore[] {
  const out: Lore[] = [];
  if (!Array.isArray(raw)) return out;
  raw.slice(0, 8).forEach((one, i) => {
    const lore: Lore = {};
    if (one && typeof one === 'object') {
      for (const [k, v] of Object.entries(one as Record<string, unknown>).slice(0, WIKI.maxKeys)) {
        if (/^[a-z]+(:[\w-]{1,30}){1,3}$/i.test(k) && typeof v === 'number' && Number.isFinite(v) && v > 0) lore[k] = Math.min(1e6, Math.floor(v));
      }
    }
    out[i] = lore;
  });
  return out;
}
