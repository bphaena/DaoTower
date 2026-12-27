// THE IN-GAME WIKI (owner, archive N84: "It fills out as you find things, go places, and fight enemies. It will have
// all data on things like enemies after you kill enough of them (like weaknesses and abilities)"; N105, "A": what it
// knows is kept across lives). The rules are in src/sim/wiki.ts, the numbers in src/data/wiki.ts.
import { describe, expect, it } from 'vitest';
import { ARTS } from '../src/data/armor';
import { ELEMENTS, ELEMENT_IDS, LAND_ELEMENTS } from '../src/data/elements';
import { ENEMIES, type Behavior } from '../src/data/enemies';
import { SEGMENTS, THEMES } from '../src/data/floors';
import { SKILLS } from '../src/data/mastery';
import { RESOURCES } from '../src/data/resources';
import { TRAITS, WEAPON_BASES } from '../src/data/weapons';
import { BEHAVIOR_WORDS, PLACE_WORDS, WIKI, WIKI_SECTIONS } from '../src/data/wiki';
import { LAND_AREAS } from '../src/data/areas';
import { hurtEnemy, killEnemy } from '../src/sim/core';
import { makeArmor, makeGear } from '../src/sim/gear';
import { addToPack } from '../src/sim/inventory';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { createTestWorld, createWorld, enterTower, rebirth, segmentAt, setCheat } from '../src/sim/sim';
import { cleanLore, loreOf, sectionOf, wikiCount, wikiEntries, wikiFresh, wikiPlace, wikiPuzzle, wikiRead } from '../src/sim/wiki';
import type { World } from '../src/sim/types';
import { die, dummy, openArena, run, setTraits } from './helpers';

const page = (w: World, key: string) => wikiEntries(w, w.players[0], sectionOf(key)!).find((e) => e.key === key)!;
const words = (w: World, key: string) => page(w, key).lines.map((l) => l.text).join(' | ');
/** kill n of a kind, each from a first hit */
function slay(w: World, type: string, n: number) {
  for (let i = 0; i < n; i++) { const e = dummy(w, type); killEnemy(w, e, w.players[0]); }
  w.enemies = [];
}

describe('the wiki: what the tables give it', () => {
  it('has a page for every enemy, land, gathered thing, weapon, material, passive, skill, art and element, each once', () => {
    const w = createWorld(3, 'normal'), p = w.players[0];
    const keys = WIKI_SECTIONS.flatMap((s) => wikiEntries(w, p, s.id).map((e) => e.key));
    expect(new Set(keys).size).toBe(keys.length);
    for (const t of Object.keys(ENEMIES)) if (ENEMIES[t].thing) expect(keys, t).not.toContain(`enemies:${t}`); else expect(keys, t).toContain(`enemies:${t}`); // (a cart of the roads is a thing with a lock, not an enemy: it has no page)
    for (const s of SEGMENTS) expect(keys).toContain(`lands:${s.theme}`);
    for (const k of Object.keys(PLACE_WORDS)) expect(keys).toContain(`places:${k}`);
    for (const land of Object.values(LAND_AREAS)) for (const k of Object.keys(land)) expect(PLACE_WORDS[k as keyof typeof PLACE_WORDS], k).toBeTruthy(); // (every kind of place a land has is told)
    for (const r of Object.keys(RESOURCES)) expect(keys).toContain(`materials:${r}`);
    for (const b of Object.keys(WEAPON_BASES)) expect(keys).toContain(`gear:weapon:${b}`);
    for (const t of Object.keys(TRAITS)) expect(keys).toContain(`gear:trait:${t}`);
    for (const s of Object.keys(SKILLS)) expect(keys).toContain(`skills:skill:${s}`);
    for (const a of Object.keys(ARTS)) expect(keys).toContain(`skills:art:${a}`);
    for (const el of ELEMENT_IDS) expect(keys).toContain(`elements:${el}`);
    // every behaviour an enemy can have is told in words
    for (const e of Object.values(ENEMIES)) expect(BEHAVIOR_WORDS[e.behavior as Behavior], e.id).toBeTruthy();
  });
  it('a new life knows the ground it stands on and the size of its home, and nothing else: every other page is "? ? ?" and says nothing', () => {
    const w = createWorld(3, 'normal'), p = w.players[0], o = w.overworld, home = o.nodes[o.home];
    const mine = [`overworld:ground:${home.ground}`, `overworld:tier:${o.settlements.find((s) => s.home)!.tier}`, ...(home.mark ? [`overworld:mark:${home.mark.kind}`] : [])];
    for (const s of WIKI_SECTIONS) {
      // (the overworld gives a plain weapon: its kind and "plain parts" are known after the first look, below; before it, nothing)
      for (const e of wikiEntries(w, p, s.id)) {
        if (mine.includes(e.key)) { expect(e.known, e.key).toBe(true); continue; }
        expect(e.known, e.key).toBe(false); expect(e.name).toBe('? ? ?'); expect(e.lines).toEqual([]);
      }
      expect(wikiCount(w, p, s.id).known).toBe(s.id === 'overworld' ? mine.length : 0);
    }
  });
  it('with KNOW ALL every page is filled in, every link leads to a page, and nothing is written into what you know', () => {
    const w = createWorld(3, 'normal'), p = w.players[0], before = { ...loreOf(w, p) }; // (the ground and the size of its home)
    setCheat(w, 'lore', true);
    const all = WIKI_SECTIONS.flatMap((s) => wikiEntries(w, p, s.id)), keys = new Set(all.map((e) => e.key));
    for (const e of all) {
      expect(e.known, e.key).toBe(true);
      expect(e.name, e.key).not.toBe('? ? ?');
      expect(e.lines.length, e.key).toBeGreaterThan(0);
      expect(e.stage, e.key).toBe(e.stages);
      expect(e.next, e.key).toBeUndefined();
      for (const l of e.lines) {
        expect(l.text, e.key).not.toMatch(/undefined|NaN|\[object|\? \? \?/);
        if (l.to) expect(keys.has(l.to), `${e.key} -> ${l.to}`).toBe(true);
      }
    }
    expect(loreOf(w, p)).toEqual(before);
    setCheat(w, 'lore', false);
    expect(wikiCount(w, p, 'enemies').known).toBe(0);
  });
});

describe('the wiki: it fills in as you fight, go places and find things', () => {
  it('an enemy is listed from the first hit, and its page fills in with kills: how it fights, its numbers, its weaknesses', () => {
    const w = openArena(), p = w.players[0];
    expect(page(w, 'enemies:imp').known).toBe(false);
    const e = dummy(w, 'imp');
    hurtEnemy(w, e, 1, p);
    let pg = page(w, 'enemies:imp');
    expect(pg.known).toBe(true); expect(pg.name).toBe(ENEMIES.imp.name); expect(pg.stage).toBe(0);
    expect(words(w, 'enemies:imp')).not.toContain(BEHAVIOR_WORDS[ENEMIES.imp.behavior]);
    expect(pg.next).toContain('1 more kill');
    expect(w.events.some((ev) => ev.type === 'notice' && ev.text === `WIKI: ${ENEMIES.imp.name}`)).toBe(true);
    // a hit that is not a player's teaches nothing
    hurtEnemy(w, dummy(w, 'hellhound'), 1, null);
    expect(page(w, 'enemies:hellhound').known).toBe(false);
    w.enemies = [];
    const [a, b, c] = WIKI.kills;
    slay(w, 'imp', a);
    pg = page(w, 'enemies:imp');
    expect(pg.stage).toBe(1);
    expect(words(w, 'enemies:imp')).toContain(BEHAVIOR_WORDS[ENEMIES.imp.behavior]);
    expect(words(w, 'enemies:imp')).not.toContain(`${ENEMIES.imp.hp} health`);
    slay(w, 'imp', b - a);
    expect(page(w, 'enemies:imp').stage).toBe(2);
    expect(words(w, 'enemies:imp')).toContain(`${ENEMIES.imp.hp} health`);
    expect(words(w, 'enemies:imp')).not.toContain('WEAK');
    expect(page(w, 'enemies:imp').next).toContain(`${c - b} more kills`);
    w.events.length = 0;
    slay(w, 'imp', c - b);
    pg = page(w, 'enemies:imp');
    expect(pg.stage).toBe(3); expect(pg.next).toBeUndefined();
    // an imp is of fire: water overcomes it, and it shrugs off metal (fire melts metal)
    expect(words(w, 'enemies:imp')).toMatch(/WEAK to WATER/);
    expect(words(w, 'enemies:imp')).toMatch(/RESISTS .*METAL/);
    expect(w.events.some((ev) => ev.type === 'notice' && ev.text.includes('its weaknesses'))).toBe(true);
    expect(pg.sub).toContain(`${c} killed`);
  });
  it('a guardian tells everything sooner: it is met far less often', () => {
    const w = openArena();
    const boss = Object.values(ENEMIES).find((e) => e.boss && !e.ruler)!;
    slay(w, boss.id, WIKI.bossKills[WIKI.bossKills.length - 1]);
    expect(page(w, `enemies:${boss.id}`).stage).toBe(3);
    expect(page(w, `enemies:${boss.id}`).sub).toContain('A guardian');
  });
  it('a land is listed when you set foot in it, with its elements, and each floor you reach is added', () => {
    const w = createWorld(3, 'normal'), seg = segmentAt(w.run, 0), theme = seg.theme;
    expect(page(w, `lands:${theme}`).known).toBe(false);
    enterTower(w, 0, 0);
    let pg = page(w, `lands:${theme}`);
    expect(pg.known).toBe(true); expect(pg.name).toBe(seg.name); expect(pg.stage).toBe(1); expect(pg.stages).toBe(seg.floors.length);
    expect(words(w, `lands:${theme}`)).toContain(`Floor 1: ${seg.floors[0].title}`);
    expect(words(w, `lands:${theme}`)).toContain('Floor 2: not reached yet');
    for (const el of LAND_ELEMENTS[theme]) expect(page(w, `elements:${el}`).known, el).toBe(true);
    // what is found only on that floor is not named until it has been in your pack; nor the guardian until met
    expect(words(w, `lands:${theme}`)).toContain('Found here: ? ? ?');
    const other = SEGMENTS.find((s) => s.theme !== theme)!;
    expect(page(w, `lands:${other.theme}`).known).toBe(false);
    enterTower(w, 0, 1);
    pg = page(w, `lands:${theme}`);
    expect(pg.stage).toBe(2);
    expect(pg.sub).toBe(`2 of ${seg.floors.length} floors reached`);
    // an enemy of a land you know says where it is, before you have met it
    const folk = THEMES[theme].enemyPool[0];
    expect(page(w, `enemies:${folk}`).sub).toBe(`Somewhere in ${seg.name}`);
  });
  it('a kind of place is listed when you walk into one, and tells what it gives once one is cleared', () => {
    const w = createWorld(3, 'normal'), p = w.players[0];
    enterTower(w, 0, 0);
    const a = w.floor.areas.find((q) => q.activity === 'clear')!, kind = a.kind as keyof typeof PLACE_WORDS, theme = w.floor.def.theme;
    expect(page(w, `places:${kind}`).known).toBe(false);
    w.events.length = 0;
    p.x = a.x; p.y = a.y; p.invuln = 999;
    run(w, {}, 2);
    let pg = page(w, `places:${kind}`);
    expect(pg.known).toBe(true); expect(pg.name).toBe(PLACE_WORDS[kind].name); expect(pg.stage).toBe(1); expect(pg.stages).toBe(2);
    expect(pg.sub).toBe('1 found  ·  0 cleared');
    expect(words(w, `places:${kind}`)).toContain(PLACE_WORDS[kind].what);
    expect(words(w, `places:${kind}`)).not.toContain(PLACE_WORDS[kind].gives);
    expect(words(w, `places:${kind}`)).toContain(LAND_AREAS[theme][kind].name); // what this land calls it
    expect(w.events.some((ev) => ev.type === 'notice' && ev.text === `WIKI: ${PLACE_WORDS[kind].name}`)).toBe(true);
    // (in the land of the dead some rise again: kill until nothing of the place is left)
    for (let i = 0; i < 900 && a.state !== 'cleared'; i++) { for (const e of w.enemies.filter((q) => q.area === a.id && !q.dead)) killEnemy(w, e, p); run(w); }
    expect(a.state).toBe('cleared');
    pg = page(w, `places:${kind}`);
    expect(pg.stage).toBe(2); expect(pg.next).toBeUndefined();
    expect(pg.sub).toBe('1 found  ·  1 cleared');
    expect(words(w, `places:${kind}`)).toContain(PLACE_WORDS[kind].gives);
    // the hidden market has nothing to clear: it tells all at once
    setCheat(w, 'lore', true);
    expect(page(w, 'places:hideout').stages).toBe(1);
    expect(words(w, 'places:trial')).toContain('A puzzle you have solved');
    expect(words(w, 'places:trial')).not.toContain('not solved yet');
    setCheat(w, 'lore', false);
    // a puzzle is told once one of its kind is solved (the rules of the puzzles are in stage2.test.ts)
    wikiPlace(w, { kind: 'trial' } as never); wikiPuzzle(w, 'chimes');
    expect(words(w, 'places:trial')).toContain('The chimes play a tune');
    expect(words(w, 'places:trial')).toContain('3 kinds of puzzle you have not solved yet');
  });
  it('what you carry is looked over: the weapon, its parts\' material, its passives and abilities, what you wear, your pack', () => {
    const w = openArena(), p = w.players[0];
    const g = makeGear(w.nextId++, 'sword', 4);
    g.parts!.forEach((q) => { q.land = 'demons'; q.els = { fire: 1 }; });
    setTraits(g, ['might']);
    g.parts![0].skill = { id: 'saber' }; // (an ability a sword can carry that is not its own)
    p.weapon = g;
    p.robe = makeArmor(w.nextId++, 'daoist', 3); p.robe.art = 'fire';
    addToPack(p, 'brimstone', 1);
    for (const k of ['gear:weapon:sword', 'gear:material:demons', 'gear:trait:might', 'skills:skill:saber', 'skills:art:fire', 'materials:brimstone']) expect(page(w, k).known, k).toBe(false);
    run(w, {}, 62); // (a look every second)
    for (const k of ['gear:weapon:sword', 'gear:material:demons', 'gear:trait:might', 'skills:skill:saber', 'skills:art:fire', 'materials:brimstone', 'elements:fire']) expect(page(w, k).known, k).toBe(true);
    expect(page(w, 'skills:skill:spear').known).toBe(false);
    expect(w.events.some((ev) => ev.type === 'notice' && ev.text.startsWith('WIKI: ') && ev.text.includes('more'))).toBe(true); // (one line for the lot, not a line each)
    expect(page(w, 'gear:trait:reach').known).toBe(false);
    expect(words(w, 'materials:brimstone')).toContain('Demon');
  });
  it('a page is NEW when it is found and again when it fills in further, until it is read', () => {
    const w = openArena(), p = w.players[0];
    const had = wikiFresh(w, p); // (the land and the floor arrived on)
    expect(had).toBeGreaterThan(0);
    hurtEnemy(w, dummy(w, 'imp'), 1, p); w.enemies = [];
    expect(page(w, 'enemies:imp').fresh).toBe(true);
    expect(wikiFresh(w, p)).toBe(had + 1);
    expect(wikiCount(w, p, 'enemies').fresh).toBe(1);
    wikiRead(w, p, 'enemies:imp');
    expect(page(w, 'enemies:imp').fresh).toBe(false);
    expect(wikiFresh(w, p)).toBe(had);
    slay(w, 'imp', 1); // it fills in: new again
    expect(page(w, 'enemies:imp').fresh).toBe(true);
    wikiRead(w, p, 'enemies:imp');
    slay(w, 'imp', 1); // a kill that fills nothing in: not new
    expect(page(w, 'enemies:imp').fresh).toBe(false);
    // a page not found yet is never new, and reading it does nothing
    wikiRead(w, p, 'enemies:witch'); wikiRead(w, p, 'nonsense:x');
    expect(page(w, 'enemies:witch').fresh).toBe(false);
    expect(loreOf(w, p)['seen:enemies:witch']).toBeUndefined();
    // what was read is kept in the save with what is known
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 9)!;
    expect(page(back, 'enemies:imp').fresh).toBe(false);
    // with KNOW ALL nothing is new, and reading writes nothing
    setCheat(w, 'lore', true);
    expect(wikiFresh(w, p)).toBe(0);
    const before = JSON.stringify(loreOf(w, p));
    wikiRead(w, p, 'enemies:witch');
    expect(JSON.stringify(loreOf(w, p))).toBe(before);
  });
  it('the whole party learns together', () => {
    const w = createWorld(3, 'normal', { playerCount: 2 });
    enterTower(w, 0, 0); w.enemies = [];
    const e = dummy(w, 'imp');
    killEnemy(w, e, w.players[0]);
    for (const p of w.players) expect(wikiEntries(w, p, 'enemies').find((x) => x.key === 'enemies:imp')!.stage, `player ${p.id}`).toBe(1);
  });
  it('nothing is learned in the test room', () => {
    const w = createTestWorld(5, 'strain'), p = w.players[0];
    const e = dummy(w, 'imp');
    hurtEnemy(w, e, 1, p); killEnemy(w, e, p);
    run(w, {}, 130);
    expect(Object.keys(loreOf(w, p))).toEqual([]);
  });
});

describe('the wiki: what it knows is kept', () => {
  it('through a death, into a new life, and in a save', () => {
    const w = openArena(), p = w.players[0];
    slay(w, 'imp', WIKI.kills[1]);
    const theme = w.floor.def.theme;
    die(w);
    expect(page(w, 'enemies:imp').stage).toBe(2);
    // the save, and back
    const data = migrate(JSON.parse(JSON.stringify(toSave(w))))!;
    expect(data.kept!.wiki![p.id]['kill:imp']).toBe(WIKI.kills[1]);
    const back = fromSave(data, 9)!;
    expect(page(back, 'enemies:imp').stage).toBe(2);
    expect(page(back, `lands:${theme}`).known).toBe(true);
    // a new life in a new world: the kept things go with you (as the title screen hands them on)
    const next = createWorld(8, 'normal', { records: data.records, vault: data.vault, kept: data.kept });
    expect(page(next, 'enemies:imp').stage).toBe(2);
    // and born again into another world
    rebirth(w, 'normal');
    expect(page(w, 'enemies:imp').stage).toBe(2);
  });
  it('a save from before the wiki knows nothing; nonsense in a save is dropped', () => {
    const old = JSON.parse(JSON.stringify(toSave(createWorld(3, 'normal')))); delete old.kept.wiki; old.version = 11;
    expect(migrate(old)!.kept!.wiki).toEqual([]);
    expect(cleanLore('x')).toEqual([]);
    expect(cleanLore([{ 'kill:imp': 4.7, 'met:imp': 1, 'kill:x': -3, 'kill:y': 'many', '<b>': 2, 'kill:z': 1e99, 'met:nan': NaN }, null])).toEqual([{ 'kill:imp': 4, 'met:imp': 1, 'kill:z': 1e6 }, {}]);
    // a page of something the game no longer has is simply not shown: nothing breaks
    const w = createWorld(3, 'normal');
    w.kept.wiki = [{ 'kill:gone': 9, 'met:gone': 1, 'mat:gone': 1 }];
    for (const s of WIKI_SECTIONS) expect(() => wikiEntries(w, w.players[0], s.id)).not.toThrow();
    expect(ELEMENTS.fire.name).toBe('FIRE');
  });
});
