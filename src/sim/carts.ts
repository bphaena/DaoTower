// A CART THAT ROLLS AND CAN BE BROKEN OPEN (the continuous world, piece 3; the plan is docs/OVERWORLD_CONTINUOUS.md).
// A caravan's cart and a carriage are bodies on the land: they roll with their column (src/sim/muster.ts), they are
// solid (a shot stops at them), and each has A LOCK WITH HEALTH. A blow on the lock is a hand on a guarded cart: its
// guards draw steel (src/sim/roads.ts).
//
// WHEN THE LOCK BREAKS, WHAT FALLS IS THE CART'S REAL LOAD, PIECE FOR PIECE: sacks of food, crates of ore, bundles of
// wood, caskets of luxuries, and a strongbox's gems as gems. Nothing is made: the pieces are the party's own cargo
// (`Party.cargo`, `Party.got`, `Party.gems`), shown on the ground.
//
// GOODS LEAVE THE CART WHEN YOU PICK THEM UP, and not before: each piece taken comes out of the party's load, into
// your pack as far as it has room, and into its town's books as lost. What you leave lying is still the caravan's:
// when its people leave the map the pieces go with them. So a cart cannot be robbed twice of the same thing, and
// nothing vanishes.
//
// THE LAYER (rule A5): events and traces. The numbers: CARTS in src/data/muster.ts.

import { ECON, GOOD_THING } from '../data/economy';
import { CARTS } from '../data/muster';
import { GOODS, GOOD_NAMES } from '../data/overworld';
import { PARTIES } from '../data/parties';
import { MET, spawnPickup } from './core';
import { dealt } from './economy';
import { spawnEnemy } from './enemies';
import { addToPack } from './inventory';
import { packRoom } from './market';
import type { Party } from './overworld';
import { kindOf } from './parties';
import { loaded, musterOf, ownerOf, partyOf } from './roads';
import type { Enemy, Muster, Pickup, Player, World } from './types';

const num = (n: number): string => Math.round(n).toLocaleString('en-US');
/** What a piece of each good is called on the ground (the plan: "crates, sacks, bundles and caskets"). */
export const LOAD_WORDS = ['SACK', 'CRATE', 'BUNDLE', 'CASKET', 'STRONGBOX'] as const;

/** One of a party's carts, set down as a body: its lock is its health. An empty one stands open. */
export function spawnCart(w: World, m: Muster, p: Party, c: number, level: number, x: number, y: number): Enemy {
  const e = spawnEnemy(w, kindOf(p)?.wagon === 'coach' ? 'coach' : 'cart', x, y, level);
  e.maxHp = Math.round((CARTS.lock.hp + CARTS.lock.perLevel * (level - 1)) * w.cheats.enemyHp);
  e.hp = loaded(p) ? e.maxHp : 0;
  e.party = m.party; e.slot = c; e.cart = true; e.peace = true;
  e.cd = 1e9; e.cd2 = 1e9;
  return e;
}

/** How much of a good (4: gems) a party still carries. */
const carried = (p: Party, g: number): number => (g === 4 ? Math.floor(p.gems ?? 0) : Math.floor(p.cargo?.[g] ?? 0) + Math.floor(p.got?.[g] ?? 0));
/** ...and how much of it lies on the ground already, fallen from another of its carts. */
const lying = (w: World, id: number, g: number): number => w.pickups.reduce((n, k) => n + (k.kind === 'load' && !k.dead && k.party === id && k.good === g ? k.value : 0), 0);

/**
 * A CART'S LOCK BREAKS (src/sim/core.ts tells it: the blow that would have killed anything else). Its share of the
 * party's load falls on the road: of all the party still carries that is not lying there already, split evenly
 * among its carts that are still shut.
 */
export function breakCart(w: World, e: Enemy): void {
  const o = w.overworld, m = e.party === undefined ? undefined : musterOf(w, e.party), p = m ? partyOf(o, m.party) : undefined;
  e.hp = 0;
  w.events.push({ type: 'text', x: e.x, y: e.y - 64, text: 'THE LOCK BREAKS', color: 0xffd23e }, { type: 'sound', name: 'chest' });
  if (!m || !p) return;
  const shut = 1 + w.enemies.filter((x) => x !== e && x.cart && !x.dead && x.party === m.party && x.hp > 0).length;
  let fell = 0;
  for (let g = 0; g < 5; g++) {
    const have = carried(p, g) - lying(w, p.id, g);
    let n = shut === 1 ? have : Math.floor(have / shut);
    if (n <= 0) continue;
    // (a strongbox falls whole; a big load falls in bigger pieces, never in more than a screen can hold)
    const size = g === 4 ? n : Math.max(CARTS.piece, Math.ceil(n / CARTS.pieces));
    while (n > 0) {
      const v = Math.min(size, n), k = spawnPickup(w, 'load', e.x, e.y, v, undefined, CARTS.burst);
      k.good = g; k.party = p.id;
      n -= v; fell++;
    }
  }
  if (!fell) w.events.push({ type: 'text', x: e.x, y: e.y - 40, text: 'IT IS EMPTY', color: 0xe8d09a });
}
MET.broke = breakCart;

/** The robbery is told with the roads' other robberies, one line a party a day (`by` -1 is the party of players). */
function tell(w: World, p: Party, g: number, n: number): void {
  const o = w.overworld, day = Math.floor(o.day), notes = (o.roadNotes ??= []);
  let note = notes.find((x) => x.by === -1 && x.day === day && x.k === p.kind && x.of.kind === p.of.kind && x.of.id === p.of.id && x.to === p.to);
  if (!note) { note = { day, by: -1, k: p.kind, of: p.of, to: p.to, took: [0, 0, 0, 0, 0] }; notes.push(note); if (notes.length > PARTIES.notesKept) notes.splice(0, notes.length - PARTIES.notesKept); }
  note.took[g] = (note.took[g] ?? 0) + n;
  p.hit = -1; // (stopped on its road, and not by a camp)
}

/**
 * ONE OF YOU WALKS OVER A PIECE OF A LOAD. As much of it as the party still carries and your pack has room for comes
 * out of the party's load and into the pack (a strongbox's gems into your purse), and the words over it say what and
 * where it went. True: the piece is gone from the ground. False: some of it stays, your pack being full.
 */
export function takeLoad(w: World, q: Player, k: Pickup): boolean {
  const o = w.overworld, p = k.party === undefined ? undefined : partyOf(o, k.party), m = k.party === undefined ? undefined : musterOf(w, k.party), g = k.good ?? 0;
  if (!p) return true; // (whose it was is off the roads: so is this)
  const have = carried(p, g), l = w.floor.land;
  if (have <= 0) return true;
  if (g === 4) {
    const n = Math.min(k.value, have);
    q.gems += n; p.gems = (p.gems ?? 0) - n;
    if (!(p.gems > 0)) delete p.gems;
    if (m) m.took += n;
    tell(w, p, 4, n);
    w.events.push({ type: 'text', x: k.x, y: k.y - 30, text: `+${num(n)} GEMS`, color: 0xffd23e }, { type: 'pickup', kind: 'gems', value: n, playerId: q.id });
    return true;
  }
  const good = GOODS[g], name = GOOD_NAMES[good].toUpperCase(), n = Math.min(k.value, have, packRoom(q, good));
  if (n <= 0) {
    // (said when you first walk onto it, and again only after a while)
    if (k.said === undefined || w.time - k.said > 6) { k.said = w.time; w.events.push({ type: 'text', x: k.x, y: k.y - 30, text: `PACK FULL: ${num(Math.min(k.value, have))} ${name} stays on the road`, color: 0xff9a7a }, { type: 'sound', name: 'deny' }); }
    return false;
  }
  let left = n;
  for (const load of [p.cargo, p.got]) { if (!load || left <= 0) continue; const t = Math.min(left, Math.floor(load[g] ?? 0)); load[g] -= t; left -= t; }
  addToPack(q, GOOD_THING[good], n);
  const owner = ownerOf(o, p);
  if (owner) dealt(owner, g, 2, n);
  if (m) m.took += n * ECON.base[good];
  tell(w, p, g, n);
  const first = !!l && !l.loadTold;
  if (l) l.loadTold = true;
  w.events.push({ type: 'text', x: k.x, y: k.y - 30, text: first ? `+${num(n)} ${name} → PACK (sell at a Market Board)` : `+${num(n)} ${name}`, color: 0xffd23e }, { type: 'pickup', kind: 'res', value: n, playerId: q.id });
  if (n >= k.value) return true;
  k.value -= n; k.said = w.time;
  w.events.push({ type: 'text', x: k.x, y: k.y - 58, text: `PACK FULL: ${num(Math.min(k.value, carried(p, g)))} ${name} stays on the road`, color: 0xff9a7a });
  return false;
}
