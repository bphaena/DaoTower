// THE WILDS (Phase 1 of the overworld, piece 5; the owner's brief, archive N128: "beasts in wild places (matched to
// terrain ...) and active bandits at bandit camps & strongholds, with low-floor style combat and drops so exploring
// the wilds isn't empty"). A wild place is one where nobody lives and that is not the Tower's.
//
// THE OWNER'S RULE A2: nothing lasting is kept on a `Floor`. A wild place is filled afresh every time you arrive, by
// the place's own dice: packs of the beasts of its ground, and, where the world's rules have made a bandit camp
// (`MapNode.camp`), its band round the camp. What the life remembers of the place (`Run.wilds`, by place: plain JSON
// kept with the life) is then taken away again: who was beaten and the day each is back, who was left wounded.
//
// YOUR FIGHT CHANGES THE WORLD: when the last bandit of a camp falls, the camp is gone from the world itself
// (`MapNode.camp = null`), and the chronicle says who did it: the same fact the world's own soldiers leave (`cleared`).
//
// Every number is WILDS in src/data/overworld.ts; the beasts and bandits are rows of ENEMIES (src/data/enemies.ts).

import { POPULATION, TILE } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { GOODS, GROUNDS, WILDS, YEAR_DAYS } from '../data/overworld';
import { RESOURCES, WILD_RESOURCE } from '../data/resources';
import { dropGems, dropItem, newId, rngOf } from './core';
import { dropPack } from './inventory';
import { makeChampion, spawnEnemy } from './enemies';
import { levelLuck, rarityCap, rollItem } from './gear';
import { hereFloor, placeFloor } from './here';
import type { Stand } from './land';
import { center, tileAt, tileHeight } from './map';
import { roadsFrom, settlementAt, towerOf, type Camp, type Overworld } from './overworld';
import { deedWord } from './people';
import { campFolk, canKeep } from './outlaw';
import { disband } from './parties';
import { Rng } from './rng';
import { note } from './settlements';
import { T_ALT, T_FLOOR, T_PATH, type Enemy, type Floor, type World } from './types';
import { wikiBroke } from './wiki';

/** A camp's bandits are numbered from here (`Enemy.slot`); a place's beasts from 0. So the two are never taken for each other. */
export const BAND = 1000;

/** Is this place wild: nobody lives on it, and it is not the Tower's? */
export const isWild = (o: Overworld, nodeId: number): boolean => !!o.nodes[nodeId] && !settlementAt(o, nodeId) && nodeId !== towerOf(o);

/**
 * The level of a wild place's beasts: 1 beside your home, rising with every road further from it (the world grows
 * wilder away from home), and higher still in a monsters' deep.
 */
export function wildLevel(o: Overworld, nodeId: number): number {
  const L = WILDS.level, hops = roadsFrom(o, o.home)[nodeId];
  const far = Number.isFinite(hops) ? Math.max(0, hops - 1) : 99;
  return Math.max(1, Math.min(L.most, Math.round(L.base + L.perRoad * far)) + (o.nodes[nodeId]?.mark?.kind === 'deep' ? L.deep : 0));
}
/** The level of the bandits of the camp in this place: above its beasts, and a stronghold's higher still. */
export const banditLevel = (o: Overworld, nodeId: number): number => wildLevel(o, nodeId) + (o.nodes[nodeId]?.camp?.name ? WILDS.bandits.holdLevel : WILDS.bandits.level);
/** How many bandits stand at a camp when you walk in: more the larger the world says the band is. */
export const bandSize = (camp: Camp): number => Math.max(WILDS.bandits.least, Math.min(WILDS.bandits.most, Math.round(camp.size / WILDS.bandits.per)));
/** The beasts that live on this place's ground. */
export const beastsOf = (o: Overworld, nodeId: number): readonly string[] => WILDS.beasts[o.nodes[nodeId]?.ground ?? 'plain'] ?? [];

/**
 * A gathering spot's name in what the life remembers (`WildMemo.got`): the tile it stands on. A day of regrowth
 * belongs to that tile, so it can never pass to another spot when the place is built a little differently (a camp
 * that came or went moves the trees). Until the review of piece 5 it was the spot's place in the list, 0 to 7.
 */
const spotKey = (f: Floor, q: { x: number; y: number }): number => Math.floor(q.x / TILE) - f.ox + (Math.floor(q.y / TILE) - f.oy) * f.w; // (counted from the place's own corner: the same number wherever the place lies on the land)

/** Every tile that can be walked to from where you arrive. */
function reachOf(f: Floor): Uint8Array {
  // (a tile is numbered within the place's own map, and read by its true spot)
  const seen = new Uint8Array(f.w * f.h), q = [Math.floor(f.spawn.x / TILE) - f.ox + (Math.floor(f.spawn.y / TILE) - f.oy) * f.w];
  seen[q[0]] = 1;
  for (let k = 0; k < q.length; k++) {
    const x = q[k] % f.w, y = (q[k] - x) / f.w;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, ni = nx + ny * f.w;
      if (nx < 0 || ny < 0 || nx >= f.w || ny >= f.h || seen[ni] || tileHeight(tileAt(f, nx + f.ox, ny + f.oy)) > 0) continue;
      seen[ni] = 1; q.push(ni);
    }
  }
  return seen;
}

/**
 * Right after a wild place has been built: its beasts and its bandits are placed (by the place's own dice, so they
 * stand where they stood), numbered, and what the life remembers of the place is taken away again.
 */
export function populateWild(w: World, rng: Rng, at?: Stand): void {
  const o = w.overworld, loc = w.loc;
  // ON THE LAND (src/sim/window.ts) a wild place is filled as it comes onto the map under the party's feet (`at`: the
  // place as it stands there), not when the party walks in: so its beasts are there to be seen from outside it. Every
  // tile below is counted within the place's own map (`f`), whose corner lies where the place lies.
  if (!at && w.floor.land) return;
  const nodeId = at ? at.node : loc.kind === 'overworld' ? loc.nodeId : -1;
  if (nodeId < 0 || w.test || !isWild(o, nodeId)) return;
  const f = at ? at.floor : w.floor, n = o.nodes[nodeId], W = WILDS, B = W.bandits, X = f.ox, Y = f.oy;
  const can = reachOf(f), taken = new Set<number>(), mine: Enemy[] = [];
  const put = (type: string, x: number, y: number, level: number): Enemy => { const e = spawnEnemy(w, type, center(x + X), center(y + Y), level); if (at) e.place = nodeId; mine.push(e); return e; };
  const tileOf = (q: { x: number; y: number }): [number, number] => [Math.floor(q.x / TILE) - X, Math.floor(q.y / TILE) - Y];
  const tile = (x: number, y: number): number => tileAt(f, x + X, y + Y);
  const gates = f.props.filter((q) => q.kind === 'roadGate').map(tileOf);
  const campProp = f.props.find((q) => q.kind === 'building' && q.look === 'camp'), camp = campProp ? tileOf(campProp) : null;
  // open ground you can walk to (never a road: the roads stay clear)
  const open = (tx: number, ty: number) => tx > 1 && ty > 1 && tx < f.w - 2 && ty < f.h - 2 && !!can[tx + ty * f.w] && (tile(tx, ty) === T_FLOOR || tile(tx, ty) === T_ALT);
  // nothing waits where you walk in, and the beasts keep clear of the bandits
  const quiet = (tx: number, ty: number) => gates.every(([gx, gy]) => Math.hypot(tx - gx, ty - gy) >= W.clear) && (!camp || Math.hypot(tx - camp[0], ty - camp[1]) >= W.campClear);

  // the beasts of this ground, in packs
  const kinds = beastsOf(o, n.id).filter((id) => ENEMIES[id]), level = wildLevel(o, n.id);
  const packs = Math.round((W.packs[n.ground] ?? 4) * (n.mark?.kind === 'deep' ? W.deepPacks : 1));
  let slot = 0;
  for (let k = 0, tries = 0; kinds.length && k < packs && tries < packs * 40; tries++) {
    const tx = rng.int(3, f.w - 4), ty = rng.int(3, f.h - 4);
    if (!open(tx, ty) || !quiet(tx, ty)) continue;
    const type = rng.pick(kinds), size = rng.int(W.pack[0], W.pack[1]) + (ENEMIES[type].behavior === 'swarmer' ? 1 : 0);
    for (let m = 0, t2 = 0; m < size && t2 < 40; t2++) {
      const x = tx + rng.int(-2, 2), y = ty + rng.int(-2, 2), i = x + y * f.w;
      if (!open(x, y) || !quiet(x, y) || taken.has(i)) continue;
      taken.add(i); m++;
      put(type, x, y, level + (rng.chance(POPULATION.eliteChance) ? 1 : 0)).slot = slot++;
    }
    k++;
  }

  // THE PARTY'S OWN CAMP (Phase 3, piece 5; src/sim/outlaw.ts): nobody here is an enemy. Some of the band sit at the fire
  if (n.camp?.own && campProp) {
    campProp.name = n.camp.name ? `${n.camp.name}, yours` : 'Your camp';
    f.def.objective = 'Your camp. At its fire: your share of what the band takes, and a bed';
    campFolk(w, wildLevel(o, n.id), n.id);
  }
  // the bandits of the camp the world's rules made here, round it. A stronghold has a chief
  if (n.camp && camp && !n.camp.own) {
    // a bandit stands on open ground or on the road itself (they hold the road), never right where you walk in. Where a
    // river or a marsh leaves too little room round the camp, the ring is widened until the whole band has a place: so
    // no camp is ever found empty, which could not be broken (the review of piece 5)
    const post = (x: number, y: number) => {
      const t = tile(x, y);
      return x > 1 && y > 1 && x < f.w - 2 && y < f.h - 2 && !!can[x + y * f.w] && (t === T_FLOOR || t === T_ALT || t === T_PATH)
        && gates.every(([gx, gy]) => Math.hypot(x - gx, y - gy) >= B.gateClear);
    };
    const want = bandSize(n.camp);
    let spots: [number, number][] = [];
    for (let R = B.ring[1]; R <= B.ringMost; R++) {
      spots = [];
      for (let y = camp[1] - R; y <= camp[1] + R; y++) for (let x = camp[0] - R; x <= camp[0] + R; x++) {
        const d = Math.hypot(x - camp[0], y - camp[1]);
        if (d >= B.ring[0] && d <= R && post(x, y) && !taken.has(x + y * f.w)) spots.push([x, y]);
      }
      if (spots.length >= want) break;
    }
    const hold = !!n.camp.name, count = Math.min(want, spots.length), lvl = banditLevel(o, n.id);
    for (let i = 0; i < count; i++) {
      const [x, y] = spots.splice(rng.int(0, spots.length - 1), 1)[0];
      const chief = hold && i === 0;
      const e = put(chief ? B.chief : i % 3 === 2 ? B.archer : hold && i % 4 === 1 ? B.brute : B.blade, x, y, lvl);
      if (chief) makeChampion(e);
      e.slot = BAND + i;
    }
  }

  // things to gather: a few spots, each one of the world's four goods, by what this ground is rich in
  // (with dice of their own, from the world's seed and the place, and a list of their own of the tiles taken: where
  // the beasts and the bandits happen to stand moves no spot. Until the review of piece 5 they shared the beasts' list)
  const dice = new Rng((((w.run.seed ^ 0x51ed270b) + (n.id + 1) * 0x9e3779b1) >>> 0) || 1);
  const rich = GROUNDS[n.ground].rich, total = GOODS.reduce((sum, g) => sum + rich[g], 0), nodeTaken = new Set<number>();
  for (let k = 0, tries = 0; k < W.nodes && tries < W.nodes * 40; tries++) {
    const tx = dice.int(3, f.w - 4), ty = dice.int(3, f.h - 4), i = tx + ty * f.w;
    if (!open(tx, ty) || nodeTaken.has(i)) continue;
    let roll = dice.range(0, total), good: (typeof GOODS)[number] = GOODS[0];
    for (const g of GOODS) { good = g; roll -= rich[g]; if (roll < 0) break; }
    const id = WILD_RESOURCE[good];
    nodeTaken.add(i); k++;
    if (RESOURCES[id]) f.props.push({ id: newId(w), kind: 'node', x: center(tx + X), y: center(ty + Y), look: id, open: false, ...(at ? { node: nodeId } : {}) });
  }

  // what the life remembers of this place: the beaten are not back yet, the wounded have mended a part of the way
  const memo = w.run.wilds?.[n.id], now = o.day;
  if (memo) {
    // (and a spot gathered not long ago is still bare)
    for (const q of f.props) if (q.kind === 'node' && (memo.got?.[spotKey(f, q)] ?? -Infinity) > now) { q.open = true; if (at) (at.picked ??= {})[spotKey(f, q)] = memo.got![spotKey(f, q)]; }
    // (a camp made after the one remembered is another band: nothing is remembered of it)
    const known = (s: number) => s < BAND || (!!n.camp && memo.band === n.camp.since);
    const gone = new Set(mine.filter((e) => known(e.slot!) && (memo.away[e.slot!] ?? -Infinity) > now));
    w.enemies = w.enemies.filter((e) => !gone.has(e));
    const mended = Math.min(1, Math.max(0, (now - memo.day) / W.days));
    for (const e of mine) {
      if (gone.has(e)) continue;
      const h = known(e.slot!) ? memo.hurt?.[e.slot!] : undefined;
      if (h !== undefined) e.hp = Math.max(1, Math.round(e.maxHp * Math.min(1, h + (1 - h) * mended)));
    }
  }
  const stand = mine.filter((e) => w.enemies.includes(e));
  f.slots = stand.map((e) => e.slot!);
  f.band = stand.filter((e) => e.slot! >= BAND).length;
}

/** The enemies of a wild place that still stand on the map: those set down in that place. */
const folkOfPlace = (w: World, nodeId: number): Enemy[] => w.enemies.filter((e) => e.place === nodeId);

/** On leaving a wild place: who was beaten there and who is wounded, written down with the life. */
export function noteWild(w: World, at?: Stand): void {
  const loc = w.loc, o = w.overworld;
  // (on the land: each wild place on the map under the party's feet is written down as it leaves that map, or as the game is saved: src/sim/window.ts)
  if (!at && w.floor?.land) return;
  const nodeId = at ? at.node : loc.kind === 'overworld' ? loc.nodeId : -1, f = at ? at.floor : w.floor;
  if (nodeId < 0 || w.test || !f || !f.slots || !isWild(o, nodeId)) return;
  const n = o.nodes[nodeId], now = o.day, W = WILDS, old = w.run.wilds?.[n.id];
  const band = n.camp?.since, sameBand = band !== undefined && old?.band === band;
  const away: Record<number, number> = {};
  for (const [slot, day] of Object.entries(old?.away ?? {})) {
    if (day > now && (+slot < BAND || sameBand)) away[+slot] = day;
    else if (at && !f.slots.includes(+slot)) at.due = true; // (its day has come while the place stood on the map: it is set down anew when the party is far: src/sim/window.ts)
  }
  // beaten on this visit: there when you arrived, not there now. They are back one by one over WILDS.days
  const alive = new Map(folkOfPlace(w, nodeId).filter((e) => !e.dead && e.slot !== undefined).map((e) => [e.slot!, e]));
  const beaten = f.slots.filter((s) => !alive.has(s)).sort((a, b) => a - b);
  // (on the land this is written at every save and when the place leaves the map: a beast's day back is fixed the
  // first time it is seen beaten, and said the same each time after)
  const led: Record<number, number> = at ? (at.gone ??= {}) : {};
  const spread = (list: number[]) => {
    const fresh = list.filter((s) => led[s] === undefined);
    fresh.forEach((s, i) => { led[s] = now + (W.days * (i + 1)) / fresh.length; });
    for (const s of list) { if (led[s] > now) away[s] = led[s]; else if (at) at.due = true; }
  };
  spread(beaten.filter((s) => s < BAND));
  if (band !== undefined) spread(beaten.filter((s) => s >= BAND));
  const hurt: Record<number, number> = {};
  for (const [s, e] of alive) if (e.hp < e.maxHp && (s < BAND || band !== undefined)) hurt[s] = Math.round((e.hp / e.maxHp) * 1000) / 1000;
  // the gathering spots emptied: each has grown back WILDS.nodeDays after it was gathered (counted from when you leave)
  const got: Record<number, number> = {};
  for (const q of f.props) {
    if (q.kind !== 'node' || !q.open) continue;
    const key = spotKey(f, q), was = old?.got?.[key] ?? -Infinity;
    const till = at ? ((at.picked ??= {})[key] ??= now + W.nodeDays) : was > now ? was : now + W.nodeDays;
    if (till > now) got[key] = till; else if (at) at.due = true;
  }
  const some = (x: object) => Object.keys(x).length > 0;
  const all = (w.run.wilds ??= {});
  if (some(away) || some(hurt) || some(got)) all[n.id] = { day: now, away, ...(some(hurt) ? { hurt } : {}), ...(band !== undefined ? { band } : {}), ...(some(got) ? { got } : {}) };
  else delete all[n.id];
  // (nothing is kept of a place once everything in it is back, mended and grown again)
  for (const [id, m] of Object.entries(all)) if (+id !== n.id && now - m.day >= Math.max(W.days, W.nodeDays)) delete all[+id];
  if (!some(all)) delete w.run.wilds;
}

/** Is the camp in the place the party stands in BEATEN: a bandits' camp (not the party's own) with none of its band standing? Its fire then asks: break it, or keep it. */
export function campBeaten(w: World): boolean {
  if (w.loc.kind !== 'overworld') return false;
  const camp = w.overworld.nodes[w.loc.nodeId]?.camp;
  return !!camp && !camp.own && !folkOfPlace(w, w.loc.nodeId).some((e) => !e.dead && (e.slot ?? -1) >= BAND);
}
/**
 * Each step in a wild place: when the last bandit of the camp there has fallen, the camp is beaten. A party that
 * could keep it (it has no camp of its own in this world) is asked at the fire: BREAK IT, OR KEEP IT (src/sim/outlaw.ts).
 * For any other party it is broken at once, as it always was.
 */
export function stepWild(w: World): void {
  if (w.loc.kind !== 'overworld') return;
  const f = hereFloor(w); // (the place's own map: on the land the map under the party's feet may hold another place too)
  if (!f.band) return;
  if (folkOfPlace(w, w.loc.nodeId).some((e) => !e.dead && (e.slot ?? -1) >= BAND)) return;
  f.band = 0;
  if (!canKeep(w)) { breakCamp(w, w.loc.nodeId); return; }
  const camp = w.overworld.nodes[w.loc.nodeId]?.camp, q = f.props.find((x) => x.kind === 'building' && x.look === 'camp');
  if (!camp || !q) { breakCamp(w, w.loc.nodeId); return; } // (no fire to ask at: broken, as before)
  f.def.objective = 'The camp is beaten. At its fire: break it, or keep it for your own';
  w.events.push({ type: 'camp', name: camp.name ?? null, x: q.x, y: q.y + TILE, beaten: true });
}

/**
 * The party has beaten every bandit of the camp in this place: the camp is gone from the world, the chronicle says
 * who did it, and what the band had robbed lies where it stood.
 */
export function breakCamp(w: World, nodeId: number): void {
  const o = w.overworld, n = o.nodes[nodeId], camp = n?.camp, B = WILDS.bandits;
  if (!n || !camp) return; // (the world's own soldiers were there first)
  const stood = Math.floor((o.day - camp.since) / YEAR_DAYS), lvl = banditLevel(o, nodeId);
  n.camp = null;
  disband(o, nodeId); // (its band leaves the road it lay in wait on: src/sim/parties.ts)
  note(o, 'cleared', { kind: 'party', id: 0 }, null, nodeId, stood, { k: 'hero', m: Math.round(camp.size), ...(camp.name ? { name: camp.name } : {}) });
  deedWord(o, camp.name ? 'lair' : 'camp', nodeId); // (the nearest settlement hears of it: word of the party, src/sim/people.ts)
  // on the ground: the camp lies broken, and its loot is yours
  const pf = placeFloor(w, nodeId) ?? w.floor, q = pf.props.find((x) => x.kind === 'building' && x.look === 'camp');
  const x = q ? q.x : pf.spawn.x, y = q ? q.y + TILE : pf.spawn.y;
  if (q) { q.look = 'ruin'; q.name = camp.name ? `${camp.name}, broken` : 'A broken camp'; }
  pf.def.objective = 'The wilds. The bandit camp here is broken; roads lead on from the gates in the edge';
  dropGems(w, x, y, B.gems * camp.size, 200);
  // THE CAMP'S CHEST (Phase 3, piece 2): what its band took on the roads lies here too, goods and gems: every unit of
  // it was really taken from somebody's cart (src/sim/parties.ts)
  // (and what a band took from the party itself lies with it: src/sim/defeat.ts)
  if (camp.yours) {
    if (camp.yours.pack) dropPack(w, x, y + 30, camp.yours.pack);
    (camp.yours.items ?? []).forEach((it, i) => { const pk = dropItem(w, x + (i - 2) * 28, y + 56, it, 0); pk.vx = 0; pk.vy = 0; pk.keep = true; });
    w.events.push({ type: 'notice', text: 'What they took from you lies here.', color: 0x8affc8 });
  }
  if (camp.chest) {
    const pack: Record<string, number> = {};
    GOODS.forEach((g, k) => { const n = Math.floor(camp.chest![k] ?? 0); if (n > 0) pack[WILD_RESOURCE[g]] = n; });
    dropPack(w, x + 30, y, pack);
    if ((camp.chest[4] ?? 0) >= 1) dropGems(w, x - 30, y, Math.floor(camp.chest[4]), 120);
  }
  dropItem(w, x, y, rollItem(newId(w), rngOf(w), levelLuck(lvl, B.luck * (camp.name ? B.holdLuck : 1)), rarityCap(lvl), null), 120);
  wikiBroke(w); // the wiki: what breaking a camp gives is known from now on
  w.events.push({ type: 'camp', name: camp.name ?? null, x, y });
  w.events.push({ type: 'save' });
}
