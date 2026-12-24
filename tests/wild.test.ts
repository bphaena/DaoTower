// The wilds (Phase 1 of the overworld, piece 5; the owner's brief, archive N128): beasts in the wild places, by their
// ground; bandits at the camps and strongholds the world's rules made; a camp broken on foot is gone from the world
// itself (src/sim/wild.ts, WILDS in src/data/overworld.ts).
import { describe, expect, it } from 'vitest';
import { TILE } from '../src/data/balance';
import { ENEMIES } from '../src/data/enemies';
import { SEGMENTS, THEMES } from '../src/data/floors';
import { GROUNDS, HEADLINE, WILDS, type GroundId } from '../src/data/overworld';
import { killEnemy } from '../src/sim/core';
import { isArmor, rarityCap } from '../src/sim/gear';
import { factWords, whyWords } from '../src/sim/inspect';
import { tileAt, tileHeight } from '../src/sim/map';
import { roadsFrom, settlementAt, towerOf, type Overworld } from '../src/sim/overworld';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { BAND, bandSize, banditLevel, beastsOf, createWorld, enterHome, enterPlace, headlineOf, isWild, passTime, wildLevel } from '../src/sim/sim';
import { T_ALT, T_FLOOR, type World } from '../src/sim/types';
import { run } from './helpers';

const SEEDS = [11, 2024, 77123, 1739456708, 500600, 9];
const wilds = (o: Overworld) => o.nodes.filter((n) => isWild(o, n.id));
const beasts = (w: World) => w.enemies.filter((e) => e.slot! < BAND);
const band = (w: World) => w.enemies.filter((e) => e.slot! >= BAND);
const tile = (q: { x: number; y: number }) => [Math.floor(q.x / TILE), Math.floor(q.y / TILE)] as const;
/** a world with a camp (a stronghold if asked) in a wild place, and the party standing in it */
function atCamp(seed: number, hold = false): { w: World; node: number } {
  const w = createWorld(seed), o = w.overworld;
  const n = wilds(o).find((x) => x.camp && !!x.camp.name === hold) ?? wilds(o).find((x) => !x.mark)!;
  n.camp = hold ? { since: o.day - 60 * 30, size: 70, name: n.camp?.name ?? 'Black Knife Hold' } : { since: o.day - 60 * 3, size: n.camp && !n.camp.name ? n.camp.size : 30 };
  enterPlace(w, n.id);
  return { w, node: n.id };
}

describe('beasts in the wild places: "matched to terrain: forests, marshes, ridges/passes" (owner, archive N128)', () => {
  it('every beast and bandit is a row of the enemies\' table, with a picture, an element and no land of the tower', () => {
    const ids = [...new Set([...Object.values(WILDS.beasts).flat(), WILDS.bandits.blade, WILDS.bandits.archer, WILDS.bandits.brute, WILDS.bandits.chief])];
    for (const id of ids) {
      expect(ENEMIES[id], id).toBeDefined();
      expect(ENEMIES[id].boss ?? false, id).toBe(false);
      for (const t of Object.values(THEMES)) expect(t.enemyPool.includes(id) || t.swarmer === id, `${id} in ${t.id}`).toBe(false);
      for (const s of SEGMENTS) for (const f of s.floors) expect(f.enemyPool?.includes(id) ?? false).toBe(false);
    }
    // every ground has beasts of its own, and no two grounds the same list
    const lists = (Object.keys(GROUNDS) as GroundId[]).map((g) => { expect(WILDS.beasts[g].length, g).toBeGreaterThanOrEqual(2); return WILDS.beasts[g].join(); });
    expect(new Set(lists).size).toBe(lists.length);
  });

  it('a wild place is full of the beasts of its ground, in packs, on ground you can walk to, and none waits where you walk in; nobody is attacked where people live', () => {
    let seen = 0;
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld;
      expect(w.enemies.length, 'at home').toBe(0);
      for (const n of wilds(o)) {
        enterPlace(w, n.id);
        const f = w.floor, mine = beasts(w), kinds = beastsOf(o, n.id);
        expect(mine.length, `beasts on the ${n.name} (${n.ground})`).toBeGreaterThanOrEqual(WILDS.packs[n.ground]); // (at least a beast for each pack)
        const gates = f.props.filter((q) => q.kind === 'roadGate').map(tile);
        for (const e of mine) {
          expect(kinds, `${e.type} on a ${n.ground}`).toContain(e.type);
          const [tx, ty] = tile(e), t = tileAt(f, tx, ty);
          expect(t === T_FLOOR || t === T_ALT, 'on open ground, off the roads').toBe(true);
          for (const [gx, gy] of gates) expect(Math.hypot(tx - gx, ty - gy)).toBeGreaterThanOrEqual(WILDS.clear);
          expect(e.level).toBeGreaterThanOrEqual(wildLevel(o, n.id));
          expect(e.level).toBeLessThanOrEqual(wildLevel(o, n.id) + 1);
        }
        // you stand inside a gate, with nothing near enough to notice you
        const p = w.players[0];
        expect(gates.some(([gx, gy]) => Math.hypot(p.x / TILE - gx, p.y / TILE - gy) < 2.5), 'you walk in by a gate').toBe(true);
        expect(tileHeight(tileAt(f, ...tile(p)))).toBe(0);
        seen++;
      }
      for (const s of o.settlements.slice(0, 6)) { enterPlace(w, s.node); expect(w.enemies.length, s.name).toBe(0); }
      enterPlace(w, towerOf(o)); expect(w.enemies.length, 'at the Tower').toBe(0);
    }
    expect(seen).toBeGreaterThan(40);
  });

  it('the wilds grow wilder away from home: level 1 beside it, more with every road, never past the cap; a monsters\' deep is worse', () => {
    for (const seed of SEEDS) {
      const o = createWorld(seed).overworld, hops = roadsFrom(o, o.home);
      for (const n of wilds(o)) {
        const deep = n.mark?.kind === 'deep' ? WILDS.level.deep : 0, lvl = wildLevel(o, n.id);
        if (hops[n.id] === 1) expect(lvl - deep).toBe(1);
        expect(lvl - deep).toBeGreaterThanOrEqual(1);
        expect(lvl - deep).toBeLessThanOrEqual(WILDS.level.most);
        for (const m of wilds(o)) if (hops[m.id] > hops[n.id] && !m.mark && !n.mark) expect(wildLevel(o, m.id)).toBeGreaterThanOrEqual(lvl);
      }
    }
  });

  it('what a beast drops is of no land, and of a tier its level allows ("low-floor style ... drops")', () => {
    const w = createWorld(2024), o = w.overworld;
    const n = wilds(o).find((x) => roadsFrom(o, o.home)[x.id] === 1 && !x.camp) ?? wilds(o)[0];
    enterPlace(w, n.id);
    const p = w.players[0], lvl = wildLevel(o, n.id);
    for (let i = 0; i < 400; i++) { const e = beasts(w)[0] ?? null; if (!e) break; killEnemy(w, e, p); w.enemies = w.enemies.filter((x) => !x.dead); }
    // (the place has too few beasts for a find to be sure: kill the same kind again and again)
    for (let i = 0; i < 300 && !w.pickups.some((k) => k.gear || k.armor); i++) { enterPlace(w, o.home); passTime(w, WILDS.days + 1); enterPlace(w, n.id); for (const e of [...beasts(w)]) killEnemy(w, e, p); }
    const found = w.pickups.filter((k) => k.gear || k.armor).map((k) => (k.gear ?? k.armor)!);
    expect(found.length).toBeGreaterThan(0);
    for (const it of found) {
      const parts = it.parts ?? [];
      for (const q of parts) { expect(q.land ?? null).toBe(null); expect(q.rarity).toBeLessThanOrEqual(rarityCap(lvl + 1)); }
      expect(isArmor(it) || parts.length > 0).toBe(true);
    }
    expect(p.xp + p.level).toBeGreaterThan(1); // (and the party learned from the fights)
  });
});

describe('what the life remembers of a wild place: nothing lasting on a floor (rule A2)', () => {
  it('the same beasts stand in the same spots each time you come; the beaten stay away, are back one by one over the days, and the wounded mend', () => {
    const w = createWorld(77123), o = w.overworld, n = wilds(o).find((x) => !x.camp)!;
    enterPlace(w, n.id);
    const first = w.enemies.map((e) => `${e.slot}:${e.type}:${e.x},${e.y}`), full = first.length;
    enterPlace(w, o.home); enterPlace(w, n.id);
    expect(w.enemies.map((e) => `${e.slot}:${e.type}:${e.x},${e.y}`)).toEqual(first);
    // four are beaten, one is left at half its health
    const p = w.players[0];
    for (const e of w.enemies.slice(0, 4)) killEnemy(w, e, p);
    const hurt = w.enemies.find((e) => !e.dead)!; hurt.hp = Math.round(hurt.maxHp / 2);
    const slot = hurt.slot!;
    enterPlace(w, o.home);
    expect(Object.keys(w.run.wilds![n.id].away).length).toBe(4);
    enterPlace(w, n.id);
    expect(w.enemies.length).toBe(full - 4);
    expect(w.enemies.find((e) => e.slot === slot)!.hp).toBeLessThan(hurt.maxHp * 0.6);
    // half the time later: two of the four are back, and the wounded one has mended half the way
    enterPlace(w, o.home); passTime(w, WILDS.days / 2); enterPlace(w, n.id);
    expect(w.enemies.length).toBe(full - 2);
    const mending = w.enemies.find((e) => e.slot === slot)!;
    expect(mending.hp).toBeGreaterThan(mending.maxHp * 0.7);
    expect(mending.hp).toBeLessThan(mending.maxHp);
    // after the whole time the place is as it was, and nothing is remembered of it any more
    enterPlace(w, o.home); passTime(w, WILDS.days); enterPlace(w, n.id);
    expect(w.enemies.length).toBe(full);
    expect(w.enemies.every((e) => e.hp === e.maxHp)).toBe(true);
    enterPlace(w, o.home);
    expect(w.run.wilds).toBeUndefined();
  });

  it('it is saved with the life and loaded again, and nonsense in a save is forgotten, never refused', () => {
    const w = createWorld(9), o = w.overworld, n = wilds(o).find((x) => !x.camp)!;
    enterPlace(w, n.id);
    const full = w.enemies.length, p = w.players[0];
    for (const e of w.enemies.slice(0, 3)) killEnemy(w, e, p);
    enterPlace(w, o.home);
    const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 3)!;
    expect(back.run.wilds).toEqual(w.run.wilds);
    enterPlace(back, n.id);
    expect(back.enemies.length).toBe(full - 3);
    const bad = JSON.parse(JSON.stringify(toSave(w)));
    bad.run.run.wilds = { 1: { day: 'x', away: {} }, [n.id]: { day: 3, away: { 0: 'soon' } }, 9999: { day: 1, away: {} }, 2: 7 };
    const mended = fromSave(migrate(bad)!, 3)!;
    expect(mended.run.wilds).toBeUndefined();
    enterPlace(mended, n.id);
    expect(mended.enemies.length).toBe(full);
  });
});

describe('bandits at the camps and strongholds: "if the player wipes out all bandits ... clear node.camp ... and log a cleared fact" (owner, archive N128)', () => {
  it('a camp has its band standing round it, more of them the larger the world says it is, above the level of the place\'s beasts; a stronghold has a chief', () => {
    for (const hold of [false, true]) {
      const { w, node } = atCamp(11, hold), o = w.overworld, camp = o.nodes[node].camp!, mine = band(w);
      expect(mine.length).toBe(bandSize(camp));
      const prop = w.floor.props.find((q) => q.kind === 'building' && q.look === 'camp')!;
      for (const e of mine) {
        expect([WILDS.bandits.blade, WILDS.bandits.archer, WILDS.bandits.brute, WILDS.bandits.chief]).toContain(e.type);
        expect(Math.hypot(e.x - prop.x, e.y - prop.y) / TILE).toBeLessThanOrEqual(WILDS.bandits.ring[1] + 1.5);
        expect(tileHeight(tileAt(w.floor, ...tile(e)))).toBe(0);
        expect(e.level).toBeGreaterThanOrEqual(banditLevel(o, node));
      }
      expect(banditLevel(o, node)).toBeGreaterThan(wildLevel(o, node));
      expect(mine.filter((e) => e.type === WILDS.bandits.chief).length).toBe(hold ? 1 : 0);
      if (hold) expect(mine.find((e) => e.type === WILDS.bandits.chief)!.champion).toBe(true);
      // the beasts keep clear of them
      for (const e of beasts(w)) expect(Math.hypot(e.x - prop.x, e.y - prop.y) / TILE).toBeGreaterThanOrEqual(WILDS.campClear - 1);
    }
    expect(bandSize({ since: 0, size: 20 })).toBe(WILDS.bandits.least);
    expect(bandSize({ since: 0, size: 80 })).toBe(WILDS.bandits.most);
    expect(bandSize({ since: 0, size: 48 })).toBe(6);
  });

  it('beating a few of them does not break the camp, and they are back over the days; the camp stands in the world', () => {
    const { w, node } = atCamp(2024), o = w.overworld, p = w.players[0], full = band(w).length;
    for (const e of band(w).slice(0, 2)) killEnemy(w, e, p);
    run(w, {}, 3);
    expect(o.nodes[node].camp).not.toBe(null);
    expect(o.chronicle.some((f) => f.who?.kind === 'party')).toBe(false);
    enterPlace(w, o.home); enterPlace(w, node);
    expect(band(w).length).toBe(full - 2);
    enterPlace(w, o.home); passTime(w, WILDS.days + 1);
    if (o.nodes[node].camp) { enterPlace(w, node); expect(band(w).length).toBe(bandSize(o.nodes[node].camp!)); }
  });

  it('beating every one of them breaks the camp in the world itself: it is gone from the place, the chronicle says who did it, its loot lies there, and it does not come back with the days', () => {
    for (const hold of [false, true]) {
      const { w, node } = atCamp(77123, hold), o = w.overworld, p = w.players[0], camp = { ...o.nodes[node].camp! };
      const gems = () => w.pickups.filter((k) => k.kind === 'gems').length;
      for (const e of band(w).slice(1)) killEnemy(w, e, p);
      run(w, {}, 2);
      expect(o.nodes[node].camp, 'one bandit still stands').not.toBe(null);
      const before = gems(), finds = w.pickups.filter((k) => k.gear || k.armor).length;
      w.events.length = 0;
      killEnemy(w, band(w).find((e) => !e.dead)!, p);
      run(w, {}, 2);
      expect(o.nodes[node].camp).toBe(null);
      const fact = o.chronicle[o.chronicle.length - 1];
      expect(fact).toMatchObject({ what: 'cleared', who: { kind: 'party', id: 0 }, where: node });
      expect(fact.why?.name).toBe(hold ? camp.name : undefined);
      expect(factWords(o, fact)).toContain(hold ? `A wandering cultivator storms ${camp.name}` : 'A wandering cultivator clears the bandit camp');
      expect(whyWords(o, fact)).toContain('on foot');
      expect(gems()).toBeGreaterThan(before);
      expect(w.pickups.filter((k) => k.gear || k.armor).length).toBeGreaterThan(finds);
      // on the ground the camp lies broken, at once
      expect(w.floor.props.some((q) => q.look === 'camp')).toBe(false);
      expect(w.floor.props.some((q) => q.look === 'ruin' && /broken/i.test(q.name ?? ''))).toBe(true);
      // it is the news of the settlements near it, as you walk in
      const near = o.settlements.filter((s) => roadsFrom(o, s.node)[node] <= HEADLINE.near);
      if (near.length) expect(near.some((s) => /wandering cultivator broke/.test(headlineOf(w, s.node) ?? ''))).toBe(true);
      // and it stays gone: no bandits, no camp, however long you wait (unless the world's rules make another)
      enterPlace(w, o.home); enterPlace(w, node);
      expect(band(w).length).toBe(0);
      expect(w.floor.props.some((q) => q.look === 'camp')).toBe(false);
      expect(w.run.wilds?.[node]?.band).toBeUndefined();
      // saved with the world
      const back = fromSave(migrate(JSON.parse(JSON.stringify(toSave(w))))!, 3)!;
      expect(back.overworld.nodes[node].camp).toBe(null);
      expect(back.overworld.chronicle.some((f) => f.who?.kind === 'party' && f.where === node)).toBe(true);
    }
  });

  it('another band that camps there later is another band: nothing is remembered against it', () => {
    const { w, node } = atCamp(500600), o = w.overworld, p = w.players[0];
    for (const e of band(w).slice(0, 3)) killEnemy(w, e, p);
    enterPlace(w, o.home);
    expect(w.run.wilds![node].band).toBe(o.nodes[node].camp!.since);
    o.nodes[node].camp = { since: o.day, size: 40 }; // (the world's rules cleared the old camp and made a new one)
    enterPlace(w, node);
    expect(band(w).length).toBe(bandSize(o.nodes[node].camp!));
  });

  it('a new life can walk out of its home and back: the way home from a wild place is its gate', () => {
    for (const seed of SEEDS.slice(0, 3)) {
      const w = createWorld(seed), o = w.overworld;
      const n = wilds(o).find((x) => roadsFrom(o, o.home)[x.id] === 1);
      if (!n) continue;
      enterPlace(w, n.id);
      run(w, {}, 120); // (two seconds standing at the gate: nothing has noticed you)
      expect(w.players[0].hp).toBe(w.players[0].maxHp);
      expect(w.enemies.every((e) => e.state === 'idle')).toBe(true);
      enterHome(w);
      expect(settlementAt(o, o.home)).toBeDefined();
      expect(w.enemies.length).toBe(0);
    }
  });
});
