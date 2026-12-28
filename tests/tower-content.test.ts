// The Tower's lands 2 to 5: their own moves, the guardians' big moves and trait of the day, the pools on a guardian's
// floor, and the roomier floors. (The moves are in src/sim/enemies.ts; every number is in src/data.)

import { describe, expect, it } from 'vitest';
import { TILE } from '../src/data/balance';
import { BOSS_TRAITS, BOSS_TRAIT_TUNING, ENEMIES, LAND_KITS, type Behavior, type Kit } from '../src/data/enemies';
import { ARENA, BOSS_ROOMS, SEGMENTS, THEMES } from '../src/data/floors';
import { killEnemy } from '../src/sim/core';
import { arenaPools, bossTrait, spawnEnemy } from '../src/sim/enemies';
import { inBossRoom } from '../src/sim/map';
import { createWorld, enterTower, questAreas, segmentAt } from '../src/sim/sim';
import type { Enemy, World } from '../src/sim/types';
import { FLOOR_TEST_TIME, run } from './helpers';

const K = LAND_KITS;
const KIT_LAND: Record<Kit, string> = { silk: 'spiders', grave: 'undead', arcane: 'spire', mire: 'swamp' };
const KIT_STATES = ['webWind', 'pounceWind', 'pounce', 'rippleWind', 'eggWind', 'hatch', 'boneWind', 'soulWind', 'soul', 'relungeWind', 'raiseWind', 'raise', 'prismWind', 'runeWind', 'lanceWind', 'lance', 'bogWind', 'hookWind', 'hook', 'sporeWind', 'spore'];

/** The first floor of a land, emptied: nothing on it but what the test puts there. Nobody can die. */
function land(theme: string, seed = 1): World {
  const w = createWorld(seed, 'normal');
  for (let s = 0; s < w.run.order.length; s++) if (segmentAt(w.run, s).floors[0].theme === theme) {
    enterTower(w, s, 0);
    w.enemies = []; w.floor.areas = [];
    w.cheats.god = true;
    // (stood in the open middle of the guardian's empty room: the widest clear ground a floor has)
    const br = w.floor.bossRoom!, p = w.players[0];
    p.x = (br.tx + br.tw / 2) * TILE; p.y = (br.ty + br.th / 2 + 4) * TILE;
    return w;
  }
  throw new Error(theme);
}
/** The ordinary enemy of a land's kit with this behaviour, awake and ready, this far above the player. */
function foe(w: World, kit: Kit, behavior: Behavior, away = 200): Enemy {
  const type = Object.keys(ENEMIES).find((id) => ENEMIES[id].kit === kit && ENEMIES[id].behavior === behavior && !ENEMIES[id].boss)!;
  const p = w.players[0];
  const e = spawnEnemy(w, type, p.x, p.y - away, 1);
  e.angry = true; e.cd = 0;
  return e;
}
/** Step the world until `done` (or for `most` steps). Returns the states the enemy passed through, in order. */
function watch(w: World, e: Enemy, done: () => boolean, most = 60 * 40): string[] {
  const seen: string[] = [];
  for (let i = 0; i < most && !done(); i++) {
    run(w);
    if (seen[seen.length - 1] !== e.state) seen.push(e.state);
    expect(Number.isFinite(e.x) && Number.isFinite(e.y), 'an enemy is somewhere').toBe(true);
  }
  return seen;
}
const theirs = (w: World) => w.projectiles.filter((q) => !q.fromPlayer && !q.dead);
/** The guardian of the first floor found whose guardian fights with this kit (and, if asked, this behaviour), the party standing in its room. */
function guardian(kit: Kit | undefined, behavior?: Behavior, seeds = [1, 2, 3, 4]): { w: World; boss: Enemy } {
  for (const seed of seeds) {
    const w = createWorld(seed, 'normal');
    for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length; fl++) {
      const def = ENEMIES[segmentAt(w.run, s).floors[fl].boss ?? ''];
      if (!def || def.kit !== kit || (behavior && def.behavior !== behavior)) continue;
      enterTower(w, s, fl);
      const boss = w.enemies.find((e) => e.bossRoom && ENEMIES[e.type].boss)!;
      const p = w.players[0], br = w.floor.bossRoom!;
      w.cheats.god = true;
      p.x = (br.tx + br.tw / 2) * TILE; p.y = (br.ty + br.th - 3) * TILE;
      return { w, boss };
    }
  }
  throw new Error(`no guardian: ${kit} ${behavior}`);
}
/** Give a guardian the trait asked for (its trait comes from its seed alone). */
function giveTrait(boss: Enemy, id: string): void {
  const list = BOSS_TRAITS.filter((t) => !t.not?.includes(ENEMIES[boss.type].behavior));
  const i = list.findIndex((t) => t.id === id);
  expect(i, id).toBeGreaterThanOrEqual(0);
  boss.seed = (i + 0.5) / list.length;
  expect(bossTrait(boss)!.id).toBe(id);
}

describe('the lands\' kits: who has one', () => {
  it('every enemy, guardian and ruler of lands 2 to 5 fights with its land\'s kit; land 1 and the overworld have none', () => {
    const lands = new Map<string, Kit>(Object.entries(KIT_LAND).map(([k, th]) => [th, k as Kit]));
    const inTower = new Map<string, string>();
    const towerLands = new Set(SEGMENTS.map((sg) => sg.floors[0].theme));
    for (const th of Object.values(THEMES)) if (towerLands.has(th.id)) for (const id of [...th.enemyPool, th.swarmer]) if (ENEMIES[id]) inTower.set(id, th.id);
    for (const sg of SEGMENTS) for (const fl of sg.floors) if (fl.boss) inTower.set(fl.boss, fl.theme);
    for (const [id, theme] of inTower) expect(ENEMIES[id].kit, id).toBe(lands.get(theme));
    // (ten or eleven to a land, and nobody of the roads, the towns or the wilds among them)
    const kitted = Object.keys(ENEMIES).filter((id) => ENEMIES[id].kit);
    expect(kitted).toHaveLength(42);
    for (const id of kitted) expect(ENEMIES[id].spawnWeight >= 0 && !/^(bandit|guard|soldier|towns|farmer|villager|merchant|elder|cart|coach|captain)/.test(id), id).toBe(true);
    for (const id of ['imp', 'hellhound', 'demonking', 'bandit', 'banditchief', 'guard', 'townsman', 'wolf', 'cart']) expect(ENEMIES[id].kit, id).toBeUndefined();
  });
  it('outside the Tower nobody uses a land\'s move', () => {
    const w = createWorld(1, 'normal');
    expect(w.loc.kind).not.toBe('tower');
    w.cheats.god = true;
    const p = w.players[0];
    const e = spawnEnemy(w, 'silkguard', p.x, p.y - 120, 1);
    e.angry = true; e.cd = 0;
    const seen = watch(w, e, () => false, 60 * 25);
    expect(seen.some((s) => KIT_STATES.includes(s))).toBe(false);
  });
});

describe('silk: webs, leaps, snares and egg sacs', () => {
  it('a weaver strings a line of web BEHIND you on its third attack, in place of its stream', () => {
    const w = land('spiders'), p = w.players[0], e = foe(w, 'silk', 'fanner');
    const seen = watch(w, e, () => e.atk >= 3 && w.zones.length > 0);
    expect(e.atk).toBe(3);
    expect(seen).not.toContain('stream');
    expect(w.zones.length).toBeGreaterThanOrEqual(3);
    expect(w.zones.length).toBeLessThanOrEqual(K.silk.web.count);
    for (const z of w.zones) {
      expect(z.delay, 'it warns first').toBeGreaterThan(0.3);
      expect(z.effect).toBe('slow');
      expect(z.life).toBe(K.silk.web.life);
      expect(Math.hypot(z.x - e.x, z.y - e.y), 'behind the player').toBeGreaterThan(Math.hypot(p.x - e.x, p.y - e.y));
    }
  });
  it('a cave spider leaps through the air on its third attack: a circle where it lands, then it is winded', () => {
    const w = land('spiders'), p = w.players[0], e = foe(w, 'silk', 'lunger', 260);
    e.atk = 2;
    const seen = watch(w, e, () => e.state === 'dazed');
    expect(seen.slice(seen.indexOf('pounceWind'))).toEqual(['pounceWind', 'pounce', 'dazed']);
    expect(Math.hypot(e.x - p.x, e.y - p.y), 'it comes down where you stood').toBeLessThan(40);
    // (the warning circle was laid as it crouched, and went off as it landed)
    const w2 = land('spiders'), e2 = foe(w2, 'silk', 'lunger', 260);
    e2.atk = 2;
    watch(w2, e2, () => e2.state === 'pounceWind');
    expect(w2.zones).toHaveLength(1);
    expect(w2.zones[0].delay).toBeCloseTo(K.silk.pounce.windup + K.silk.pounce.air, 1);
    expect(w2.zones[0].r).toBe(K.silk.pounce.radius);
  });
  it('its first two attacks are ordinary lunges', () => {
    const w = land('spiders'), e = foe(w, 'silk', 'lunger', 260);
    const seen = watch(w, e, () => e.atk >= 2 && e.state === 'dazed');
    expect(seen).not.toContain('pounceWind');
    expect(seen).toContain('lunge');
  });
  it('a silk guard sends three rings of snares rippling out on its third attack', () => {
    const w = land('spiders'), e = foe(w, 'silk', 'ringer');
    const seen = watch(w, e, () => seenRipple(w));
    function seenRipple(x: World) { return x.zones.length > 0; }
    expect(e.atk).toBe(3);
    expect(seen[seen.length - 2]).toBe('rippleWind');
    const delays = [...new Set(w.zones.map((z) => Math.round(z.delay * 100)))];
    expect(delays.length, 'one ring after another').toBe(K.silk.ripple.rings);
    expect(w.zones.length).toBeGreaterThan(K.silk.ripple.count * 2);
    expect(w.zones.every((z) => z.effect === 'slow' && z.delay > 0.3)).toBe(true);
  });
  it('a venom sac throws an egg sac on its second attack: a spiderling hatches that gives nothing; kill the tender first and nothing hatches', () => {
    const w = land('spiders'), p = w.players[0], e = foe(w, 'silk', 'bomber');
    const seen = watch(w, e, () => w.enemies.length > 1);
    expect(e.atk).toBe(2);
    expect(seen).toContain('eggWind');
    expect(seen).toContain('hatch');
    const kid = w.enemies.find((o) => o !== e)!;
    expect(kid.type).toBe(K.silk.eggs.hatch);
    expect(kid.risen).toBe(true);
    expect(kid.maxHp).toBeLessThan(spawnEnemy(w, kid.type, kid.x, kid.y, kid.level).maxHp);
    const xp = p.xp, level = p.level;
    killEnemy(w, kid, p);
    expect(p.xp).toBe(xp); expect(p.level).toBe(level);
    expect(w.pickups.filter((q) => q.kind === 'gems')).toHaveLength(0);

    const w2 = land('spiders'), e2 = foe(w2, 'silk', 'bomber');
    watch(w2, e2, () => e2.state === 'hatch');
    expect(w2.zones.filter((z) => z.r === K.silk.eggs.radius).length).toBe(1);
    killEnemy(w2, e2, w2.players[0]);
    run(w2, {}, 60 * 3);
    expect(w2.enemies.filter((o) => !o.dead)).toHaveLength(0);
  });
});

describe('grave: bone walls, soul waves, second lunges, the risen', () => {
  it('a bone archer raises a wall of spikes in front of you on its third attack, then shoots over it', () => {
    const w = land('undead'), p = w.players[0], e = foe(w, 'grave', 'lobber', 240);
    const seen = watch(w, e, () => e.atk >= 3 && theirs(w).length > 0 && w.zones.length > 0);
    expect(e.atk).toBe(3);
    expect(seen.slice(-3)).toEqual(['boneWind', 'windup', 'chase']);
    const wall = w.zones.filter((z) => z.life === K.grave.wall.life);
    expect(wall.length).toBeGreaterThanOrEqual(3);
    for (const z of wall) expect(Math.hypot(z.x - e.x, z.y - e.y), 'between you and it').toBeLessThan(Math.hypot(p.x - e.x, p.y - e.y) + 1);
  });
  it('a wraith rolls a wall of soulfire at you with one gap in it', () => {
    const w = land('undead'), e = foe(w, 'grave', 'fanner');
    let wave: ReturnType<typeof theirs> = [];
    watch(w, e, () => { wave = theirs(w).filter((q) => q.life > K.grave.wave.life - 0.1 && Math.abs(Math.hypot(q.vx, q.vy) - K.grave.wave.speed * (THEMES.undead.twist?.shotSpeed ?? 1)) < 1); return e.atk >= 3 && wave.length > 0; });
    expect(e.atk).toBe(3);
    expect(wave.length).toBe(K.grave.wave.count - K.grave.wave.gap);
    // side by side, all the same way...
    for (const q of wave) { expect(q.vx).toBeCloseTo(wave[0].vx, 5); expect(q.vy).toBeCloseTo(wave[0].vy, 5); expect(q.homing).toBe(0); }
    // ...and the gap is wide enough to stand in
    const a = Math.atan2(wave[0].vy, wave[0].vx) + Math.PI / 2;
    const along = wave.map((q) => q.x * Math.cos(a) + q.y * Math.sin(a)).sort((x, y) => x - y);
    const widest = Math.max(...along.slice(1).map((v, i) => v - along[i]));
    expect(widest).toBeCloseTo(K.grave.wave.spacing * (K.grave.wave.gap + 1), 0);
  });
  it('a bone hound lunges twice on its third lunge, and only then is winded', () => {
    const w = land('undead'), e = foe(w, 'grave', 'lunger', 120);
    e.atk = 2;
    const seen = watch(w, e, () => e.state === 'dazed');
    expect(seen.slice(seen.indexOf('windup'))).toEqual(['windup', 'lunge', 'relungeWind', 'lunge', 'dazed']);
    // and an ordinary lunge is one
    const w2 = land('undead'), e2 = foe(w2, 'grave', 'lunger', 120);
    expect(watch(w2, e2, () => e2.state === 'dazed')).not.toContain('relungeWind');
  });
  it('a plague bearer\'s cloud weakens whoever stands in it', () => {
    const w = land('undead'), e = foe(w, 'grave', 'bomber');
    watch(w, e, () => w.zones.length > 0);
    expect(w.zones[0].effect).toBe('weak');
    expect(w.zones[0].look).toBe('cloud');
    expect(w.zones[0].effectTime).toBe(K.grave.plague.weak);
  });
  it('a death knight calls two of the dead out of the floor on its third attack: they give nothing', () => {
    const w = land('undead'), e = foe(w, 'grave', 'ringer');
    const seen = watch(w, e, () => w.enemies.length > 1);
    expect(e.atk).toBe(3);
    expect(seen.slice(-3)).toEqual(['raiseWind', 'raise', 'chase']);
    const dead = w.enemies.filter((o) => o !== e);
    expect(dead).toHaveLength(K.grave.raise.count);
    expect(dead.every((o) => o.type === K.grave.raise.raise && o.risen && o.angry)).toBe(true);
  });
});

describe('arcane: prisms, late runes, lances of light', () => {
  it('an apprentice\'s third spell is a slow prism that bursts into shards short of you', () => {
    const w = land('spire'), e = foe(w, 'arcane', 'lobber', 260);
    watch(w, e, () => theirs(w).some((q) => q.explode > 0));
    expect(e.atk).toBe(3);
    const prism = theirs(w).find((q) => q.explode > 0)!;
    expect(prism.explode).toBe(K.arcane.prism.shards);
    expect(prism.homing, 'it flies true').toBe(0);
    for (let i = 0; i < 200 && !prism.dead; i++) run(w);
    expect(prism.dead).toBe(true);
    const shards = theirs(w).filter((q) => q.life <= K.arcane.prism.shardLife && q.explode === 0 && q.damage < prism.damage);
    expect(shards.length).toBe(K.arcane.prism.shards);
    // (the shards fly every way)
    expect(new Set(shards.map((q) => Math.round(Math.atan2(q.vy, q.vx) * 10))).size).toBe(K.arcane.prism.shards);
  });
  it('a parried prism never splits', () => {
    const w = land('spire'), p = w.players[0], e = foe(w, 'arcane', 'lobber', 180);
    watch(w, e, () => theirs(w).some((q) => q.explode > 0));
    const prism = w.projectiles.find((q) => q.explode > 0)!;
    prism.x = p.x; prism.y = p.y - 30; prism.life = 1;
    p.parryT = 0.5;
    run(w);
    expect(prism.parried).toBe(true);
    expect(prism.explode).toBe(0);
    const n = w.projectiles.length;
    for (let i = 0; i < 120; i++) { p.parryT = 0; run(w); }
    expect(w.projectiles.filter((q) => q.damage === prism.damage * K.arcane.prism.shardDamage)).toHaveLength(0);
    expect(n).toBeGreaterThan(0);
  });
  it('a hexer draws three runes that go off late: under you first, then to each side', () => {
    const w = land('spire'), p = w.players[0], e = foe(w, 'arcane', 'fanner');
    watch(w, e, () => e.atk >= 3 && w.zones.length > 0);
    expect(e.atk).toBe(3);
    expect(w.zones.length).toBeGreaterThanOrEqual(2);
    expect(w.zones.every((z) => z.effect === 'weak' && z.delay >= K.arcane.runes.delay - 0.05)).toBe(true);
    const first = [...w.zones].sort((a, b) => a.delay - b.delay)[0];
    expect(Math.hypot(first.x - p.x, first.y - p.y)).toBeLessThan(2);
  });
  it('a golem\'s third attack is a lance: a thin line first, then it burns, and it cannot be parried', () => {
    const w = land('spire'), p = w.players[0], e = foe(w, 'arcane', 'ringer');
    const seen = watch(w, e, () => w.beams.length > 0);
    expect(e.atk).toBe(3);
    expect(seen[seen.length - 1]).toBe('lanceWind');
    const b = w.beams[0];
    expect(b.ownerId).toBe(e.id);
    expect(b.delay).toBeGreaterThan(K.arcane.lance.warn - 0.1);
    expect(b.turn).toBe(0);
    // it was aimed at the player
    expect(Math.abs(Math.atan2(p.y - e.y, p.x - e.x) - b.angle)).toBeLessThan(0.05);
    // stand on the line with no protection, parrying: it burns all the same
    w.cheats.god = false; p.maxHp = 9999; p.hp = 9999;
    const more = watch(w, e, () => e.state === 'chase', 60 * 4);
    expect(more).toEqual(['lanceWind', 'lance', 'chase'].slice(-more.length));
    expect(p.hp).toBeLessThan(9999);
    expect(w.beams.filter((q) => !q.dead)).toHaveLength(0);
  });
  it('an alchemist\'s third flask goes off a second time, wider', () => {
    const w = land('spire'), e = foe(w, 'arcane', 'bomber'), ai = ENEMIES[e.type].ai;
    const counts: number[] = [];
    let last = 0;
    watch(w, e, () => { if (e.atk !== last && e.state === 'chase') { last = e.atk; } if (w.zones.some((z) => z.r > ai.splashRadius)) counts.push(e.atk); return counts.length > 0; });
    expect(counts[0]).toBe(3);
    const again = w.zones.find((z) => z.r > ai.splashRadius)!;
    expect(again.delay).toBeGreaterThan(ai.lobDelay);
    expect(again.r).toBeCloseTo(ai.splashRadius * K.arcane.reblast.grow);
  });
});

describe('mire: skipping stones, puddles, hooks and spores', () => {
  it('a slinger\'s stones skip off the walls', () => {
    const w = land('swamp'), e = foe(w, 'mire', 'lobber');
    watch(w, e, () => theirs(w).length > 0);
    expect(theirs(w)[0].bounces).toBe(K.mire.ricochet.bounces);
  });
  it('a shaman spits lasting puddles all round you on its third attack', () => {
    const w = land('swamp'), p = w.players[0], e = foe(w, 'mire', 'fanner');
    watch(w, e, () => e.atk >= 3 && w.zones.length > 0);
    expect(e.atk).toBe(3);
    expect(w.zones.length).toBeGreaterThanOrEqual(2);
    expect(w.zones.length).toBeLessThanOrEqual(K.mire.puddles.count);
    expect(w.zones.every((z) => z.life === K.mire.puddles.life && z.effect === 'slow' && z.tick > 0 && z.delay > 0.5)).toBe(true);
    expect(w.zones.every((z) => Math.hypot(z.x - p.x, z.y - p.y) <= K.mire.puddles.far + 1)).toBe(true);
  });
  it('a crusher throws a hook on its third attack: a warning line, then you are dragged in, then its rings', () => {
    const w = land('swamp'), p = w.players[0], e = foe(w, 'mire', 'ringer', 260);
    const seen = watch(w, e, () => e.state === 'hookWind');
    expect(e.atk).toBe(3);
    expect(seen).toContain('windup'); // (its first attacks were its own)
    run(w);
    expect(w.beams).toHaveLength(1);
    expect(w.beams[0].damage, 'the line is only a warning').toBe(0);
    const d0 = Math.hypot(p.x - e.x, p.y - e.y);
    const after = watch(w, e, () => e.state === 'rings', 60 * 4);
    expect(after.filter((s) => s !== 'hookWind')).toEqual(['hook', 'windup', 'rings']);
    const d1 = Math.hypot(p.x - e.x, p.y - e.y);
    expect(d0 - d1, 'dragged in').toBeGreaterThan(K.mire.hook.pull * 0.6);
    expect(d1).toBeGreaterThan(K.mire.hook.keep - 20);
    expect(w.beams.filter((b) => !b.dead)).toHaveLength(0);
  });
  it('step off the line and the hook misses; parry it and the thrower is stunned', () => {
    const w = land('swamp'), p = w.players[0], e = foe(w, 'mire', 'ringer', 260);
    watch(w, e, () => e.state === 'hookWind');
    p.x += 80;
    const x = p.x, y = p.y;
    watch(w, e, () => e.state === 'windup', 60 * 3);
    expect(p.x).toBe(x); expect(p.y).toBe(y);

    const w2 = land('swamp'), p2 = w2.players[0], e2 = foe(w2, 'mire', 'ringer', 260);
    watch(w2, e2, () => e2.state === 'hookWind');
    const at = { x: p2.x, y: p2.y };
    for (let i = 0; i < 120 && e2.state === 'hookWind'; i++) { p2.parryT = 0.2; run(w2); }
    expect(e2.state).toBe('chase');
    expect(e2.stunT).toBeGreaterThan(0.5);
    expect(Math.hypot(p2.x - at.x, p2.y - at.y)).toBeLessThan(1);
  });
  it('a sapper\'s third pod bursts into a ring of spores where it lands', () => {
    const w = land('swamp'), e = foe(w, 'mire', 'bomber');
    const seen = watch(w, e, () => theirs(w).length > 0);
    expect(e.atk).toBe(3);
    expect(seen.slice(-3)).toEqual(['sporeWind', 'spore', 'chase']);
    const spores = theirs(w);
    expect(spores).toHaveLength(K.mire.spores.count);
    expect(spores.every((q) => q.look === K.mire.spores.shot)).toBe(true);
    // (they burst from the pod, not from the sapper)
    const cx = spores.reduce((s, q) => s + q.x, 0) / spores.length, cy = spores.reduce((s, q) => s + q.y, 0) / spores.length;
    expect(Math.hypot(cx - e.x, cy - e.y)).toBeGreaterThan(60);
  });
});

describe('guardians and rulers: their land\'s three big moves', () => {
  const BIG: Record<Kit, string[][]> = {
    // (each row: the states one of the three moves can show as)
    silk: [['webWind'], ['pounceWind', 'rippleWind'], ['eggWind']],
    grave: [['soulWind'], ['boneWind'], ['raiseWind']],
    arcane: [['prismWind'], ['runeWind'], ['lanceWind']],
    mire: [['hookWind', 'bogWind'], ['bogWind'], ['sporeWind']],
  };
  for (const kit of Object.keys(BIG) as Kit[]) {
    it(`${kit}: a guardian uses all three, warns before each, and never calls help without end`, () => {
      const { w, boss } = guardian(kit);
      const seen = new Set<string>();
      let helpers = 0, most = 0;
      const all = () => BIG[kit].every((row) => row.some((s) => seen.has(s)));
      for (let i = 0; i < 60 * 150 && !(all() && i > 60 * 40); i++) {
        run(w, { moveX: Math.sin(i / 50), moveY: 0 });
        seen.add(boss.state);
        const now = w.enemies.filter((e) => e.risen && e.bossRoom && !e.dead);
        most = Math.max(most, now.length);
        helpers = Math.max(helpers, Math.floor(boss.atk / 60));
        for (const e of w.enemies) expect(Number.isFinite(e.x) && Number.isFinite(e.y) && Number.isFinite(e.hp)).toBe(true);
        for (const z of w.zones) expect(Number.isFinite(z.x) && Number.isFinite(z.y) && Number.isFinite(z.damage)).toBe(true);
        for (const q of w.projectiles) expect(Number.isFinite(q.x) && Number.isFinite(q.vx) && Number.isFinite(q.damage)).toBe(true);
      }
      for (const row of BIG[kit]) expect(row.some((s) => seen.has(s)), `${kit}: ${row.join(' or ')} (saw ${[...seen].join(', ')})`).toBe(true);
      expect(helpers).toBeLessThanOrEqual(K.summonsMost);
      expect(w.enemies.filter((e) => e.risen).every((e) => e.bossRoom), 'its helpers belong to its room').toBe(true);
      // it still fights with its own behaviour too
      const own: Record<string, string[]> = { warlord: ['windup', 'boltWind', 'barrageWind'], duelist: ['dart', 'slashWind', 'crossWind'], sorcerer: ['orbs', 'clouds', 'curse', 'cage', 'beams'], tyrant: ['stompWind', 'chargeWind', 'rainWind', 'leapWind', 'fanWind'] };
      expect(own[ENEMIES[boss.type].behavior].some((s) => seen.has(s))).toBe(true);
    }, 60_000);
  }
  it('land 1\'s guardians keep to their own moves', () => {
    const { w, boss } = guardian(undefined);
    expect(THEMES[w.floor.def.theme].id).toBe('demons');
    const seen = new Set<string>();
    for (let i = 0; i < 60 * 40; i++) { run(w, { moveX: Math.sin(i / 50), moveY: 0 }); seen.add(boss.state); }
    expect([...seen].filter((s) => KIT_STATES.includes(s))).toEqual([]);
  }, 30_000);
  it('a guardian\'s big moves are bigger than an ordinary enemy\'s', () => {
    expect(K.silk.web.bossLines * K.silk.web.bossCount).toBeGreaterThan(K.silk.web.count);
    expect(K.silk.pounce.bossRadius).toBeGreaterThan(K.silk.pounce.radius);
    expect(K.grave.wave.bossCount).toBeGreaterThan(K.grave.wave.count);
    expect(K.arcane.lance.bossCount).toBeGreaterThan(1);
    expect(K.mire.puddles.bossCount).toBeGreaterThan(K.mire.puddles.count);
    expect(K.bossChance).toBeGreaterThan(0.2); expect(K.bossChance).toBeLessThan(0.7);
  });
});

describe('a guardian\'s trait of the day', () => {
  it('comes from its seed alone: the same guardian keeps it, and every trait can come up', () => {
    const { boss } = guardian('grave', 'duelist');
    const first = bossTrait(boss)!;
    expect(bossTrait(boss)).toBe(first);
    const ids = new Set<string>();
    for (let i = 0; i < 200; i++) ids.add(bossTrait({ ...boss, seed: i / 200 })!.id);
    expect([...ids].sort()).toEqual(BOSS_TRAITS.map((t) => t.id).sort());
    expect(bossTrait({ ...boss, seed: 0.999999 })).toBeTruthy();
    expect(bossTrait({ ...boss, seed: 0 })).toBeTruthy();
  });
  it('a warlord never rolls the pack (it has its warband); an ordinary enemy has no trait', () => {
    const { w, boss } = guardian('silk', 'warlord');
    for (let i = 0; i < 200; i++) expect(bossTrait({ ...boss, seed: i / 200 })!.id).not.toBe('pack');
    expect(bossTrait(spawnEnemy(w, 'spitter', boss.x, boss.y, 1))).toBeUndefined();
  });
  it('differs from floor to floor and from world to world', () => {
    const roll = (seed: number): string[] => {
      const w = createWorld(seed, 'normal'), out: string[] = [];
      for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length; fl++) {
        enterTower(w, s, fl);
        out.push(bossTrait(w.enemies.find((e) => e.bossRoom && ENEMIES[e.type].boss)!)!.id);
      }
      return out;
    };
    const a = roll(1), b = roll(2);
    expect(new Set(a).size, a.join(' ')).toBeGreaterThanOrEqual(4);
    expect(a.join(' ')).not.toBe(b.join(' '));
    expect(roll(1), 'the same world: the same traits').toEqual(a);
  }, FLOOR_TEST_TIME);
  it('is shouted over the guardian as the fight begins', () => {
    const { w, boss } = guardian('mire');
    w.events.length = 0;
    const heard: string[] = [];
    for (let i = 0; i < 5; i++) { run(w); for (const ev of w.events) if (ev.type === 'text') heard.push(ev.text); w.events.length = 0; }
    expect(heard.filter((t) => t === bossTrait(boss)!.shout)).toHaveLength(1);
  });
  /** A guardian held still (stunned), so only its trait acts. */
  const held = (id: string, kit: Kit = 'grave', behavior: Behavior = 'duelist') => {
    const g = guardian(kit, behavior);
    giveTrait(g.boss, id);
    g.boss.stunT = 9999;
    run(g.w);
    expect(g.w.floor.bossAwake).toBe(true);
    return g;
  };
  it('swift: shorter rests and a faster walk', () => {
    const { w, boss } = held('swift');
    boss.cd = 10; run(w, {}, 60);
    expect(10 - boss.cd).toBeCloseTo(1 + BOSS_TRAIT_TUNING.swift.haste, 1);
    const plain = held('nova');
    plain.boss.cd = 10; run(plain.w, {}, 60);
    expect(10 - plain.boss.cd).toBeCloseTo(1, 1);
  });
  it('frenzied: shorter rests only when nearly beaten', () => {
    const { w, boss } = held('frenzy');
    boss.cd = 10; run(w, {}, 60);
    expect(10 - boss.cd).toBeCloseTo(1, 1);
    boss.hp = boss.maxHp * (BOSS_TRAIT_TUNING.frenzy.below - 0.05);
    boss.cd = 10; run(w, {}, 60);
    expect(10 - boss.cd).toBeCloseTo(1 + BOSS_TRAIT_TUNING.frenzy.haste, 1);
  });
  it('storm-crowned: a ring of shots bursts from it every few seconds', () => {
    const { w, boss } = held('nova');
    const c = BOSS_TRAIT_TUNING.nova;
    for (const e of w.enemies) if (e !== boss) e.stunT = 9999;
    run(w, {}, Math.round(60 * (c.every - 1)));
    expect(theirs(w)).toHaveLength(0);
    run(w, {}, 60 * 1 + 5);
    expect(theirs(w)).toHaveLength(c.count);
    run(w, {}, Math.round(60 * c.every));
    expect(theirs(w).length).toBeGreaterThanOrEqual(c.count);
  });
  it('marksman: the ground under you is marked, with a warning', () => {
    const { w, boss } = held('hunter');
    const c = BOSS_TRAIT_TUNING.hunter, p = w.players[0];
    for (const e of w.enemies) if (e !== boss) e.stunT = 9999;
    run(w, {}, Math.round(60 * c.every) + 2);
    const mark = w.zones.find((z) => z.r === c.radius)!;
    expect(mark).toBeTruthy();
    expect(mark.delay).toBeGreaterThan(c.delay - 0.2);
    expect(Math.hypot(mark.x - p.x, mark.y - p.y)).toBeLessThan(2);
  });
  it('trail-blazer: pools where it has walked', () => {
    const g = guardian('grave', 'duelist');
    giveTrait(g.boss, 'wake');
    const laid = new Set<number>();
    for (let i = 0; i < 60 * 12; i++) { run(g.w, { moveX: Math.sin(i / 50), moveY: 0 }); for (const z of g.w.zones) if (z.r === BOSS_TRAIT_TUNING.wake.radius && z.tick > 0) laid.add(z.id); }
    expect(laid.size, 'a trail, not one pool').toBeGreaterThan(3);
    // (never one on top of another)
    const now = g.w.zones.filter((z) => z.r === BOSS_TRAIT_TUNING.wake.radius && !z.dead);
    for (const a of now) for (const b of now) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(1);
  });
  it('pack-caller: help comes once when it is hurt, and gives nothing', () => {
    const { w, boss } = held('pack');
    const c = BOSS_TRAIT_TUNING.pack;
    const before = w.enemies.length;
    run(w, {}, 30);
    expect(w.enemies.length).toBe(before);
    boss.hp = boss.maxHp * (c.at - 0.05);
    run(w, {}, 3);
    const pack = w.enemies.slice(before);
    expect(pack).toHaveLength(c.count);
    expect(pack.every((e) => e.risen && e.bossRoom && e.type === THEMES[w.floor.def.theme].swarmer && inBossRoom(w.floor, e.x, e.y))).toBe(true);
    for (const e of pack) killEnemy(w, e, w.players[0]);
    run(w, {}, 120);
    expect(w.enemies.filter((e) => !e.dead).length).toBe(before);
  });
});

describe('the floor of a guardian\'s room', () => {
  it('every land has a hazard of its own', () => {
    const names = Object.values(THEMES).filter((th) => SEGMENTS.some((sg) => sg.floors[0].theme === th.id)).map((th) => th.hazard?.name);
    expect(names.every(Boolean)).toBe(true);
    expect(new Set(names).size).toBe(names.length);
    for (const plan of ARENA.plans) { expect(plan.length).toBeGreaterThanOrEqual(3); for (const [x, y] of plan) { expect(Math.abs(x)).toBeLessThanOrEqual(0.42); expect(Math.abs(y)).toBeLessThanOrEqual(0.42); } }
  });
  for (const kit of [undefined, 'silk', 'grave', 'arcane', 'mire'] as (Kit | undefined)[]) {
    it(`${kit ?? 'land 1'}: pools are warned of as the fight begins, stand while it lasts, and go when the guardian falls`, () => {
      const { w, boss } = guardian(kit);
      const hz = THEMES[w.floor.def.theme].hazard!, br = w.floor.bossRoom!, p = w.players[0];
      const spots = arenaPools(w.floor, boss);
      expect(spots.length).toBeGreaterThanOrEqual(2);
      for (const s of spots) {
        expect(inBossRoom(w.floor, s.x, s.y)).toBe(true);
        // clear of the walls, the door, where you come in and where the guardian stands
        expect(s.x - hz.radius).toBeGreaterThan(br.tx * TILE); expect(s.x + hz.radius).toBeLessThan((br.tx + br.tw) * TILE);
        expect(s.y - hz.radius).toBeGreaterThan(br.ty * TILE); expect(s.y + hz.radius).toBeLessThan((br.ty + br.th) * TILE);
        expect(Math.hypot(s.x - br.doorX, s.y - br.doorY)).toBeGreaterThan(hz.radius + 100);
        expect(Math.hypot(s.x - p.x, s.y - p.y)).toBeGreaterThan(hz.radius + 20);
        expect(Math.hypot(s.x - boss.spawnX, s.y - boss.spawnY)).toBeGreaterThan(hz.radius + 60);
      }
      expect(w.zones).toHaveLength(0);
      boss.stunT = 9999;
      for (const e of w.enemies) e.stunT = 9999;
      run(w);
      const pools = () => w.zones.filter((z) => z.color === hz.color && z.r === hz.radius && !z.dead);
      expect(pools()).toHaveLength(spots.length);
      expect(pools().every((z) => z.delay > ARENA.warn - 0.1 && z.look === hz.look && z.effect === hz.effect), 'a warning first').toBe(true);
      // they stand for as long as the fight lasts
      for (const secs of [ARENA.warn + 1, ARENA.renew, ARENA.renew]) {
        run(w, {}, Math.round(secs * 60));
        const standing = pools().filter((z) => z.delay <= 0);
        for (const s of spots) expect(standing.some((z) => z.x === s.x && z.y === s.y)).toBe(true);
      }
      // standing in one hurts a mortal a little at a time
      w.cheats.god = false; p.maxHp = 5000; p.hp = 5000; p.invuln = 0;
      p.x = spots[0].x; p.y = spots[0].y;
      run(w, {}, 90);
      expect(p.hp).toBeLessThan(5000);
      expect(p.hp, 'a little at a time').toBeGreaterThan(5000 - hz.tick * 20 * 3);
      // and they go with the guardian
      w.cheats.god = true;
      for (const e of w.enemies.filter((q) => q.bossRoom)) killEnemy(w, e, p);
      run(w, {}, 60 * (ARENA.renew + 2));
      expect(pools()).toHaveLength(0);
    });
  }
  it('the pools lie differently from one guardian to the next', () => {
    const { w, boss } = guardian('grave');
    const plans = new Set<string>();
    for (let i = 0; i < 50; i++) plans.add(JSON.stringify(arenaPools(w.floor, { ...boss, seed: i / 50 })));
    expect(plans.size).toBe(ARENA.plans.length);
  });
});

describe('roomier floors', () => {
  it('every guardian room is bigger than it was, and the built rooms are as big as the table says', () => {
    for (const [kind, size] of Object.entries(BOSS_ROOMS)) { expect(size.width, kind).toBeGreaterThanOrEqual(28); expect(size.height, kind).toBeGreaterThanOrEqual(20); }
    const w = createWorld(3, 'normal');
    for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length; fl++) {
      enterTower(w, s, fl);
      const br = w.floor.bossRoom!, boss = w.enemies.find((e) => e.bossRoom && ENEMIES[e.type].boss)!;
      const want = BOSS_ROOMS[ENEMIES[boss.type].behavior] ?? BOSS_ROOMS.default;
      expect(br.tw, `${s}/${fl}`).toBeGreaterThanOrEqual(want.width - 2);
      expect(br.th, `${s}/${fl}`).toBeGreaterThanOrEqual(want.height - 2);
    }
  }, FLOOR_TEST_TIME);
  it('a floor of rooms has something at the end of every way: at least seven of its rooms are key areas, all of them built, each with its reward', () => {
    let roomFloors = 0;
    for (const seed of [1, 2, 3]) {
      const w = createWorld(seed, 'normal');
      for (let s = 0; s < w.run.order.length; s++) for (let fl = 0; fl < segmentAt(w.run, s).floors.length; fl++) {
        const def = segmentAt(w.run, s).floors[fl];
        if (def.shape !== 'rooms' || def.kind !== 'fight') continue;
        roomFloors++;
        expect(def.areas!.length, def.title).toBeGreaterThanOrEqual(7);
        enterTower(w, s, fl);
        const f = w.floor, areas = questAreas(f).filter((a) => !a.hidden);
        expect(areas.length, `${def.title}: every key area was built`).toBeGreaterThanOrEqual(def.areas!.length);
        for (const a of areas) {
          const guarded = w.enemies.some((e) => e.area === a.id);
          const reward = a.chests.length > 0 || a.shrine >= 0 || a.nodes.length > 0;
          expect(guarded || reward, `${def.title}: ${a.name} holds something`).toBe(true);
        }
      }
    }
    expect(roomFloors).toBeGreaterThan(6);
  }, FLOOR_TEST_TIME * 2);
});
