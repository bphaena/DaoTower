// THE BATTLE YOU FIGHT (Phase 3 of the overworld, piece 3; docs/OVERWORLD_PHASE3.md). A host has reached the gate
// of the place the party stands in (`Settlement.siege`, set by src/sim/battle.ts, the layer below). Here it is
// turned into people: the host comes in by the gate of the road it marched, in waves; the place's militia and its
// wall's archers fight beside you; and it ends by one of four ways, always (BATTLE in src/data/battle.ts):
//   THEY BREAK       their captain falls, or half of them are down: the place has held
//   THEY HOLD        they have held the square for 20 seconds with no defender in it: the day is theirs
//   THEY WITHDRAW    after six minutes: the place has held
//   YOU ARE GONE     you fell, or walked out: what is left of each side is settled by the weights
// HOW IT WENT IS HANDED TO THE WEIGHTS (`settleSiege`): the same function that settles a host nobody watched writes
// the chronicle and moves the world. Nothing of a battle is kept on a `Floor` or in a save: the battle is `w.battle`,
// gone when it ends; a save made in the middle of one wakes you in the place with the host still at the gate.
//
// THE PARTY'S OWN CAMP IS FOUGHT FOR THE SAME WAY (Phase 3, piece 5; src/sim/outlaw.ts): the soldiers a settlement
// sends to storm it wait at its edge when its chief is there (`Camp.siege`), the heart of the place is its fire, and
// the band that sits there stands where a place's militia would.
//
// TWO SIDES, EACH A LIST OF FIGHTERS: the host is `w.enemies` marked `host`; your side is `w.allies` with a post
// (the allies' rules of Bone Call, widened: an ally with a post has no owner and no time that runs out; it has
// health, and falls). A squad you lead, a hired grunt or a commander's order is one more entry on a list.
//
// IN SIGHT IS ENOUGH (Phase 4, piece 0; the owner, archive N148: "Never auto-resolve a host off-screen while the
// player is within active chunk-window sight of the target settlement — trigger the live siege / keep the host live
// on screen instead!"). The battle begins at the gate of any place the party is IN SIGHT OF (src/sim/sight.ts),
// whether it stands inside the wall or behind the host on the road; THE SOLDIERS WHO MARCHED ARE THE HOST (rule A4:
// the same bodies, never taken off and made again); and "you are gone" is the place passing out of sight.

import { BATTLE } from '../data/battle';
import { ENEMIES } from '../data/enemies';
import { PLACES, RULES } from '../data/overworld';
import { PARTY_KINDS } from '../data/parties';
import { hostAlert, hostsOn, launchHost, ownCampAt, settleSiege, type Target } from './battle';
import { LEAVING } from './calendar';
import { campFolk, fireOf } from './outlaw';
import { claimOn } from './founding';
import { blocked, dist, enemyDamageMult, enemyRadius, hurtEnemy, moveBody, newId, openGround, rngOf } from './core';
import { makeChampion, spawnEnemy } from './enemies';
import { TILE } from '../data/balance';
import { FREE, isKingdom, roadsFrom, settlementAt, settlementOf, type HostWhy, type Party, type Ref, type Settlement, type Siege } from './overworld';
import { enterPlace } from './world';
import type { Ally, Battle, World } from './types';
import { banditLevel, wildLevel } from './wild';
import { wikiLife } from './wiki';
import { hereFloor, placeFloor } from './here';
import { inSight, sightOf } from './sight';

const count = (s: Settlement, b: string): number => s.buildings.reduce((n, x) => n + (x === b ? 1 : 0), 0);

/** The settlement the party stands in, if a host waits at its gate. */
export function siegeHere(w: World): Settlement | null {
  if (w.loc.kind !== 'overworld') return null;
  const s = settlementAt(w.overworld, w.loc.nodeId);
  return s?.siege ? s : null;
}
/** THE GROUND OF A BATTLE where the party stands: a settlement with a host at its gate, or the party's own camp with soldiers at its edge. */
interface Ground { node: number; name: string; siege: Siege; d: Target; s?: Settlement }
function groundHere(w: World): Ground | null {
  // (every place in sight, the one the party stands in first; only one whose own map lies under the party's feet. Indoors, in its own house, the party is on no ground of a battle: the host waits, below)
  if (w.loc.kind !== 'overworld' && w.loc.kind !== 'land') return null;
  for (const node of sightOf(w)) {
    if (!placeFloor(w, node)) continue;
    const s = settlementAt(w.overworld, node), camp = ownCampAt(w.overworld, node);
    if (s?.siege) return { node, name: s.name, siege: s.siege, d: s, s };
    if (camp?.siege) return { node, name: camp.name ?? 'your camp', siege: camp.siege, d: node };
  }
  return null;
}
/** Does the party stand in the place of this battle (and not only in sight of it)? */
const inside = (w: World, node: number): boolean => w.loc.kind === 'overworld' && w.loc.nodeId === node;
/** Is a host at the gate of the place the party stands in (a settlement's, or its own camp's)? */
export const hostHere = (w: World): boolean => !!groundHere(w);
/** How many of the host are on the ground. */
export const hostStanding = (w: World): number => w.enemies.reduce((n, e) => n + (!e.dead && e.host ? 1 : 0), 0);

/** Who a host is, as the battle needs it: how many, how strong, which rows of the enemies' table, whether somebody leads it, and its name. */
type Host = { total: number; level: number; blade: string; archer: string; lead?: string; by: string };
/** The share of a host that still marches (it may have lost soldiers on the road: src/sim/battle.ts, `hostLost`). */
const thinned = (who: Host | null, h: HostWhy | undefined): Host | null => (who && h?.left !== undefined && h.left < 1 ? { ...who, total: Math.max(1, Math.round(who.total * Math.max(0, h.left))) } : who);
export function hostOf(w: World, d: Settlement): Host | null {
  return d.siege ? thinned(hostBy(w, d.siege.by, d), d.siege.h) : null;
}
/**
 * A HOST ON THE MARCH, before it has reached its gate (src/sim/muster.ts sets it down on the road): who it is as the
 * battle would need it, how many it was sent with (`full`), and how many still march.
 */
export function marchOf(w: World, p: Party): (Host & { full: number }) | null {
  const o = w.overworld, h = p.host;
  if (!h) return null;
  const d = p.aim.kind === 'settlement' ? settlementOf(o, p.aim.id) : undefined;
  const who = d ? hostBy(w, p.of, d) : p.aim.kind === 'place' ? stormBy(w, p.of, p.aim.id) : null;
  return who ? { ...thinned(who, h)!, full: who.total } : null;
}
/** A host sent by somebody against a settlement, at its full strength. */
function hostBy(w: World, by: Ref, d: Settlement): Host | null {
  const o = w.overworld, H = BATTLE.host;
  if (by.kind === 'place') {
    const camp = o.nodes[by.id]?.camp, row = PARTY_KINDS.band.fighters, R = BATTLE.raid;
    if (!camp || !row) return null;
    const total = Math.max(R.least, Math.min(R.most, Math.ceil((camp.size * R.share) / R.per)));
    return { total, level: banditLevel(o, by.id), blade: row.blade, archer: row.archer, lead: camp.name ? row.lead : undefined, by: camp.name ?? `the bandits of ${o.nodes[by.id].name}` };
  }
  const a = settlementOf(o, by.id), row = PARTY_KINDS.patrol.fighters;
  if (!a || !row) return null;
  const times = a.people / Math.max(1, d.people);
  const total = Math.max(H.base, Math.min(H.most, H.base + H.perTimes * Math.floor(times)));
  const level = wildLevel(o, d.node) + Math.max(0, a.tier - (PLACES.townTier - 1)) * H.tierLevel;
  return { total, level, blade: row.blade, archer: row.archer, lead: row.lead, by: a.name };
}

/** The soldiers sent to storm the party's own camp, as the battle needs them: by their settlement's might against the camp's size. */
const stormOf = (w: World, g: Ground): Host | null => thinned(stormBy(w, g.siege.by, g.node), g.siege.h);
function stormBy(w: World, by: Ref, node: number): Host | null {
  const o = w.overworld, a = by.kind === 'settlement' ? settlementOf(o, by.id) : undefined, camp = ownCampAt(o, node), row = PARTY_KINDS.patrol.fighters, H = BATTLE.host;
  if (!a || !camp || !row) return null;
  const times = (a.people * RULES.camp.guard) / Math.max(1, camp.size);
  const total = Math.max(H.base, Math.min(H.most, H.base + H.perTimes * Math.floor(times)));
  return { total, level: wildLevel(o, node) + Math.max(0, a.tier - (PLACES.townTier - 1)) * H.tierLevel, blade: row.blade, archer: row.archer, lead: row.lead, by: a.name };
}

/** A walkable spot near a tile, a little apart from the others already taken. */
function spot(w: World, x: number, y: number, i: number): { x: number; y: number } {
  const ring = 1 + Math.floor(i / 6), a = (i % 6) * (Math.PI / 3) + ring * 0.5;
  const at = openGround(w.floor, x + Math.cos(a) * ring * TILE * 0.9, y + Math.sin(a) * ring * TILE * 0.9);
  return blocked(w.floor, at.x, at.y, 12) ? openGround(w.floor, x, y) : at;
}

/** THE BATTLE BEGINS: the host is counted, the gate found, the militia and the wall's archers take their posts. */
export function beginSiege(w: World, scene?: { total: number; level: number }): boolean {
  const g = groundHere(w), d = g?.s, who = g ? (d ? hostOf(w, d) : stormOf(w, g)) : null, f = (g ? placeFloor(w, g.node) : null) ?? hereFloor(w), X = f.ox * TILE, Y = f.oy * TILE; // (the place's own map: on the land its corner lies where the place lies)
  if (!g || !who || w.battle) return false;
  const far = inside(w, g.node) ? undefined : g.node; // (watched from outside its ground: the place is named to the rules that would ask "where the party stands")
  if (scene) { who.total = scene.total; who.level = scene.level; } // (a scene of the test room: at its own strength)
  const sg = g.siege, fire = d ? undefined : fireOf(w, far), gate = f.props.find((q) => q.kind === 'roadGate' && q.to === sg.from) ?? f.props.find((q) => q.kind === 'roadGate');
  // (where they come in: a step inside the gate of the road they marched; a place with no gate at all, its north edge)
  const gx = gate ? Math.max(X + TILE * 2.5, Math.min(X + (f.w - 2.5) * TILE, gate.x)) : f.spawn.x, gy = gate ? Math.max(Y + TILE * 2.5, Math.min(Y + (f.h - 2.5) * TILE, gate.y)) : Y + TILE * 2.5;
  const gt = openGround(f, gx, gy), walls = d ? count(d, 'wall') : 0, level = Math.max(1, wildLevel(w.overworld, g.node));
  // (the heart of the place: a settlement's square; a camp's fire)
  const heart = fire ? openGround(f, fire.x, fire.y + TILE) : f.spawn;
  const M = BATTLE.militia, A = BATTLE.archers;
  const b: Battle = {
    node: g.node, total: who.total, sent: 0, fell: 0, t: 0, next: BATTLE.wave.first + walls * BATTLE.wave.gateSeconds, hold: 0,
    gx: gt.x, gy: gt.y, sx: heart.x, sy: heart.y, level: who.level, blade: who.blade, archer: who.archer, lead: who.lead, by: who.by, militia: 0, walls,
    ...(d ? {} : { camp: true as const }),
  };
  // the militia, round the square
  // (at a camp of the party's own: the band that sits at its fire, already there. src/sim/outlaw.ts)
  if (!d) { campFolk(w, level, far); b.militia = w.allies.filter((a) => a.kind === 'outlaw' && !a.dead).length; }
  const n = d ? Math.max(M.least, Math.min(M.most, Math.floor(d.people / M.per))) : 0;
  for (let i = 0; i < n; i++) {
    const at = spot(w, b.sx, b.sy, i + 3), hp = M.hp + M.hpPerLevel * (level - 1);
    w.allies.push({ id: newId(w), ownerId: -1, kind: 'militia', x: at.x, y: at.y, life: 1e9, cd: 0.4 + (i % 4) * 0.1, damage: M.damage + M.damagePerLevel * (level - 1), facing: 1, moving: false, dead: false, post: { x: at.x, y: at.y }, hp, maxHp: hp });
    b.militia++;
  }
  // the wall's archers, inside the gate: they hold their post
  const inX = b.sx - gt.x, inY = b.sy - gt.y, len = Math.hypot(inX, inY) || 1;
  for (let i = 0; i < walls * A.perWall; i++) {
    const side = i % 2 ? 1 : -1, deep = 3 + Math.floor(i / 2);
    const at = openGround(f, gt.x + (inX / len) * deep * TILE + (-inY / len) * side * 2.2 * TILE, gt.y + (inY / len) * deep * TILE + (inX / len) * side * 2.2 * TILE);
    w.allies.push({ id: newId(w), ownerId: -1, kind: 'wallarcher', x: at.x, y: at.y, life: 1e9, cd: 0.6 + i * 0.2, damage: A.damage + A.damagePerLevel * (level - 1), facing: 1, moving: false, dead: false, post: { x: at.x, y: at.y }, hp: 1e9, maxHp: 1e9, range: A.range * TILE });
  }
  // THE SOLDIERS WHO MARCHED IN THE PARTY'S SIGHT ARE THE HOST: they are counted as come already and stand where they
  // stood, before the gate, until the first wave (src/sim/muster.ts leaves them for this)
  const col = sg.p === undefined ? undefined : w.floor.land?.musters.get(sg.p);
  if (col && sg.p !== undefined) {
    const march = w.enemies.filter((e) => e.party === sg.p && !e.dead && !e.cart).sort((x, y) => (x.slot ?? 0) - (y.slot ?? 0));
    const keep = march.slice(0, b.total);
    for (const e of march.slice(b.total)) e.dead = true; // (more bodies than the host has soldiers left: never)
    for (const e of keep) {
      delete e.party; delete e.slot; delete e.runs;
      e.host = true; e.homeX = e.x; e.homeY = e.y;
      if (e.champion && b.lead && e.type === b.lead) b.leadId = e.id;
    }
    // (their captain is the last of them: if he has not come up the road yet, he comes with the last wave as at any gate)
    b.sent = keep.length; b.held = keep.map((e) => e.id);
    w.floor.land!.musters.delete(sg.p);
    for (const q of w.players) if (q.menu?.kind === 'meet' && q.menu.party === sg.p) q.menu = null;
    // (a fight with them was under way on the road: it goes on, as the battle)
    if (!col.peace) release(w, b);
  }
  w.battle = b;
  wikiLife(w, 'host');
  for (const p of w.players) p.menu = null;
  if (b.camp) {
    w.events.push({ type: 'siege', what: 'begun', title: 'SOLDIERS AT YOUR CAMP', sub: `The soldiers of ${who.by}, ${who.total} strong. Your band stands with you. Keep the fire` });
    return true;
  }
  w.events.push({ type: 'siege', what: 'begun', title: 'A HOST AT THE GATE', sub: `The host of ${who.by}, ${who.total} strong. ${walls ? 'The wall holds the gate a while.' : 'No wall holds them.'} Keep the square` });
  return true;
}

/** The soldiers who stood before the gate come in: they make for the square, as every wave does. */
function release(w: World, b: Battle): void {
  for (const e of w.enemies) {
    if (!b.held?.includes(e.id) || e.dead) continue;
    delete e.peace;
    e.angry = true; e.homeX = b.sx; e.homeY = b.sy; e.march = BATTLE.host.pace;
  }
  delete b.held;
}
/** One wave comes in by the gate. */
function wave(w: World, b: Battle): void {
  if (b.held) release(w, b);
  const W = BATTLE.wave, room = BATTLE.host.onScreen - hostStanding(w), n = Math.min(W.size, b.total - b.sent, room);
  for (let i = 0; i < n; i++) {
    const last = b.sent === b.total - 1, lead = last && b.leadId === undefined && !!b.lead && !!ENEMIES[b.lead];
    const type = lead ? b.lead! : b.sent % BATTLE.host.archerEvery === BATTLE.host.archerEvery - 1 ? b.archer : b.blade;
    if (!ENEMIES[type]) { b.sent++; b.fell++; continue; }
    const at = spot(w, b.gx, b.gy, i);
    const e = spawnEnemy(w, type, at.x, at.y, b.level + (lead ? 2 : 0));
    if (lead) { makeChampion(e); b.leadId = e.id; }
    e.host = true;
    // (they make for the square: an enemy with nobody near walks about its home, and their home is the square)
    e.homeX = b.sx; e.homeY = b.sy; e.march = BATTLE.host.pace;
    b.sent++;
  }
}

/** Your side: the militia goes for the nearest of the host and comes back to its post; a wall's archer shoots from where he stands. Who a militiaman strikes strikes back, often. */
function stepDefenders(w: World, dt: number): void {
  const M = BATTLE.militia, A = BATTLE.archers, f = w.floor, rng = rngOf(w);
  for (const a of w.allies) {
    if (!a.post || a.dead) continue;
    a.cd -= dt; a.moving = false;
    const sight = a.range ?? M.sight;
    let foe: World['enemies'][number] | null = null, bd = sight;
    for (const e of w.enemies) { if (e.dead || !e.host) continue; const d = dist(a.x, a.y, e.x, e.y); if (d < bd) { bd = d; foe = e; } }
    if (a.range) {
      if (foe) { a.facing = foe.x < a.x ? -1 : 1; if (a.cd <= 0) { a.cd = A.every; hurtEnemy(w, foe, a.damage, null); w.events.push({ type: 'arrow', x: a.x, y: a.y - 30, tx: foe.x, ty: foe.y - 20 }); } }
      continue;
    }
    const far = dist(a.x, a.y, a.post.x, a.post.y) > M.leash;
    const tgt = foe && !far ? foe : dist(a.x, a.y, a.post.x, a.post.y) > 20 ? a.post : null;
    if (!tgt) continue;
    const reach = tgt === foe ? 34 + enemyRadius(foe!) : 8, dx = tgt.x - a.x, dy = tgt.y - a.y, d = Math.hypot(dx, dy) || 1;
    a.facing = dx < 0 ? -1 : 1;
    if (d > reach) a.moving = moveBody(f, a, (dx / d) * M.speed * dt, (dy / d) * M.speed * dt, 11);
    else if (tgt === foe && a.cd <= 0) {
      a.cd = M.hitEvery;
      hurtEnemy(w, foe!, a.damage, null);
      if (!foe!.dead && rng.chance(M.hitBack)) {
        a.hp = (a.hp ?? 0) - M.hurt * enemyDamageMult(foe!);
        if ((a.hp ?? 0) <= 0) { a.dead = true; w.events.push({ type: 'text', x: a.x, y: a.y - 50, text: a.kind === 'outlaw' ? 'one of your band falls' : 'a militiaman falls', color: 0xff9a7a }); }
      }
    }
  }
}

/** How it stands, in one line for the screen (null: no battle). */
export function battleLine(w: World): { text: string; color: number } | null {
  const b = w.battle;
  if (!b) return null;
  const left = b.total - b.fell, breakAt = Math.ceil(b.total * BATTLE.breakAt), H = BATTLE.hold;
  if (b.hold > 0.5) return { text: `THEY HOLD ${b.camp ? 'YOUR FIRE' : 'THE SQUARE'}: ${Math.max(0, Math.ceil(H.seconds - b.hold))} seconds until the ${b.camp ? 'camp' : 'place'} is theirs. Drive them from it!`, color: 0xff4a3a };
  if (b.sent === 0 && b.camp) return { text: `THE SOLDIERS OF ${b.by.toUpperCase()}: ${b.total} are coming for your fire.`, color: 0xff9a7a };
  if (b.sent === 0) return { text: `THE HOST OF ${b.by.toUpperCase()}: ${b.total} at the gate${b.walls ? `. The gate holds ${Math.max(0, Math.ceil(b.next - b.t))} seconds more` : ''}.`, color: 0xff9a7a };
  return { text: `THE HOST OF ${b.by.toUpperCase()}: ${left} of ${b.total} still stand. They break when ${breakAt} are down${b.lead ? ', or their captain' : ''}.`, color: 0xff9a7a };
}

/** The battle is over: how it went is handed to the weights, the host leaves the ground, and the place is told. */
function endSiege(w: World, how: 'held' | 'lost' | 'withdrew' | 'left'): void {
  const b = w.battle, o = w.overworld;
  if (!b) return;
  delete w.battle;
  const s = b.camp ? undefined : settlementAt(o, b.node), camp = b.camp ? ownCampAt(o, b.node) : null;
  const d: Target | undefined = b.camp ? (camp ? b.node : undefined) : s, share = b.total > 0 ? Math.max(0, (b.total - b.fell) / b.total) : 0;
  const gone = !inSight(w, b.node), within = inside(w, b.node);
  if (!gone) { w.enemies = w.enemies.filter((e) => !e.host); w.allies = w.allies.filter((a) => !a.post); }
  if (d === undefined) return;
  const name = s ? s.name : camp?.name ?? 'your camp', by = b.by;
  const out = settleSiege(o, d, how === 'left' ? { share } : how === 'lost' ? { share, won: true } : { share, held: true });
  // (a camp that held: those of the band still standing sit down at the fire again)
  if (b.camp && out === 'held' && !gone) campFolk(w, Math.max(1, wildLevel(o, b.node)), within ? undefined : b.node);
  const text = how === 'left' ? (out === 'held' ? `Without you, ${name} still threw back the host of ${by}.` : out === 'taken' ? `Without you, ${name} fell to the host of ${by}.` : out === 'raided' ? `Without you, the host of ${by} plundered ${name}.` : `The host of ${by} is gone from ${name}.`)
    : how === 'lost' ? (b.camp ? `${name.toUpperCase()} IS BROKEN: the soldiers of ${by} hold its fire.` : out === 'taken' ? `${name.toUpperCase()} IS TAKEN: the host of ${by} holds its square.` : `THE HOST OF ${by.toUpperCase()} PLUNDERS ${name.toUpperCase()}, and marches home.`)
    : how === 'withdrew' ? `THE HOST OF ${by.toUpperCase()} WITHDRAWS: ${name} has held.`
    : `THE HOST OF ${by.toUpperCase()} BREAKS AND RUNS: ${name} has held.`;
  w.events.push({ type: 'notice', text, color: how === 'held' || how === 'withdrew' || out === 'held' ? 0x8affc8 : 0xff6a5a });
  if (how !== 'left') {
    const won = how === 'held' || how === 'withdrew';
    w.events.push({ type: 'siege', what: won ? 'held' : 'lost', title: how === 'held' ? 'THE HOST BREAKS' : how === 'withdrew' ? 'THE HOST WITHDRAWS' : b.camp ? 'YOUR CAMP IS BROKEN' : out === 'taken' ? 'THE PLACE IS TAKEN' : 'THE PLACE IS PLUNDERED', sub: won ? `${name[0].toUpperCase()}${name.slice(1)} has held against the host of ${by}` : b.camp ? `The soldiers of ${by} hold its fire: the band is scattered` : out === 'taken' ? `The host of ${by} holds the square of ${name}` : `The host of ${by} takes what it wants of ${name}, and marches home` });
  }
  // (plundered or taken: the place is made again from what is left of it, under the party's feet. Watched from outside
  // its ground, it is made again as any place the world has changed is: when the map is next laid or a day turns)
  if (within && how !== 'left' && out !== 'held' && w.players.some((p) => !p.dead)) {
    const was = w.players.map((q) => ({ x: q.x, y: q.y })), lying = w.pickups;
    enterPlace(w, b.node);
    w.pickups = lying;
    for (let i = w.events.length - 1; i >= 0; i--) { const ev = w.events[i]; if (ev.type === 'floor') { ev.same = true; break; } }
    w.players.forEach((q, i) => { q.x = was[i].x; q.y = was[i].y; });
  }
  if (!w.test) w.events.push({ type: 'save' });
}
/** The party is leaving the place of a battle (it fell, or walked out): what is left of each side is settled by the weights. */
export function leaveSiege(w: World): void {
  if (w.battle) endSiege(w, 'left');
}
// (every way the party leaves a place moves the clock: the clock asks this first. src/sim/calendar.ts)
LEAVING.battle = leaveSiege;

/** One step of a battle; and, with no battle, the look for a host that waits at the gate of the place the party stands in. */
export function stepSiege(w: World, dt: number): void {
  const o = w.overworld;
  if (!w.battle) {
    if (w.status !== 'playing') return;
    if (groundHere(w)) { beginSiege(w); return; }
    // (inside your own house while a host waits at your home's gate: it does not wait for ever)
    if ((w.loc.kind === 'house' || w.loc.kind === 'room') && !w.test) {
      const home = settlementAt(o, w.loc.kind === 'room' ? w.loc.node : o.home); // (or indoors in any place: src/sim/rooms.ts)
      if (home?.siege && o.day > home.siege.day + BATTLE.wait) {
        const by = hostAlertName(w, home), out = settleSiege(o, home);
        w.events.push({ type: 'notice', text: out === 'held' ? `${home.name} threw back the host of ${by} while you stayed indoors.` : `The host of ${by} had its way with ${home.name} while you stayed indoors.`, color: out === 'held' ? 0x8affc8 : 0xff6a5a });
      }
    }
    return;
  }
  const b = w.battle;
  if (!inSight(w, b.node)) { endSiege(w, 'left'); return; } // (YOU ARE GONE: the place is out of the party's sight)
  if (w.players.every((p) => p.dead)) return; // (everybody has fallen: the death rule ends it, `leaveSiege`)
  b.t += dt;
  // (one of those who stand before the gate is struck: they all come on at once)
  if (b.held && w.enemies.some((e) => b.held!.includes(e.id) && (e.dead || e.hp < e.maxHp))) release(w, b);
  const standing = hostStanding(w);
  b.fell = Math.max(b.fell, b.sent - standing);
  if (b.sent < b.total && b.t >= b.next) { wave(w, b); b.next = b.t + BATTLE.wave.every; }
  stepDefenders(w, dt);
  // THEY BREAK: their captain has fallen, or half of them are down
  const leadDown = b.leadId !== undefined && !w.enemies.some((e) => e.id === b.leadId && !e.dead);
  if (leadDown || b.fell >= Math.ceil(b.total * BATTLE.breakAt)) { endSiege(w, 'held'); return; }
  // THEY HOLD THE SQUARE: one of them stands in it, and no defender does
  const H = BATTLE.hold, r = H.tiles * TILE, inSquare = (x: number, y: number): boolean => dist(x, y, b.sx, b.sy) <= r;
  const theirs = w.enemies.some((e) => !e.dead && e.host && inSquare(e.x, e.y));
  const ours = w.players.some((p) => !p.dead && inSquare(p.x, p.y)) || w.allies.some((a) => !a.dead && !!a.post && !a.range && inSquare(a.x, a.y));
  b.hold = theirs && !ours ? b.hold + dt : Math.max(0, b.hold - dt * 2);
  if (b.hold >= H.seconds) { endSiege(w, 'lost'); return; }
  if (b.t >= BATTLE.minutes * 60) endSiege(w, 'withdrew');
}
const hostAlertName = (w: World, s: Settlement): string => {
  const sg = s.siege, o = w.overworld;
  if (!sg) return hostAlert(o)?.by ?? 'a host';
  return sg.by.kind === 'place' ? (o.nodes[sg.by.id]?.camp?.name ?? `the bandits of ${o.nodes[sg.by.id]?.name ?? 'the wilds'}`) : (settlementOf(o, sg.by.id)?.name ?? 'a host');
};

// ------------------------------------------------------------------ TESTING: the inspector's two hands (rule B2)
/** The place of the party's a host can be sent on: where it stands, if that is its home or a settlement it founded; else the settlement it founded; else its home. */
export function hostTarget(w: World): Settlement | null {
  const o = w.overworld, here = w.loc.kind === 'overworld' ? settlementAt(o, w.loc.nodeId) : null;
  if (here && (here.home || here.steward)) return here;
  return o.settlements.find((s) => s.steward) ?? settlementAt(o, o.home) ?? null;
}
/** The nearest settlement of a kingdom that does not hold this place (by the roads between). */
function nearestCrown(w: World, d: Settlement): { a: Settlement; roads: number } | null {
  const o = w.overworld, far = roadsFrom(o, d.node);
  let best: { a: Settlement; roads: number } | null = null;
  for (const a of o.settlements) {
    if (a === d || !isKingdom(o, a.faction) || a.faction === d.faction || !(far[a.node] > 0)) continue;
    if (!best || far[a.node] < best.roads || (far[a.node] === best.roads && a.people > best.a.people)) best = { a, roads: far[a.node] };
  }
  return best;
}
/** SEND A HOST: the nearest kingdom that does not hold the place sends one now, with no muster. Answers what was done, in words. */
export function devHost(w: World): string {
  const o = w.overworld, d = hostTarget(w), near = d ? nearestCrown(w, d) : null;
  // (standing in a camp of your own: the nearest kingdom's soldiers come to storm it)
  const campAt = w.loc.kind === 'overworld' && ownCampAt(o, w.loc.nodeId) ? w.loc.nodeId : -1;
  if (campAt >= 0 && !w.test) {
    const far = roadsFrom(o, campAt), camp = ownCampAt(o, campAt)!;
    const a = o.settlements.filter((x) => isKingdom(o, x.faction) && far[x.node] > 0).sort((x, y) => far[x.node] - far[y.node] || y.people - x.people || x.id - y.id)[0];
    if (camp.siege) return 'Soldiers are at your camp already.';
    if (!a) return 'No kingdom stands that could send soldiers.';
    if (hostsOn(o, campAt).length) return 'Soldiers are on the road to your camp already.';
    if (!launchHost(o, a, campAt, { c: 'camp', test: 1 }, 0)) return `No road leads from ${a.name} to your camp.`;
    return `The soldiers of ${a.name} march on your camp: at its fire in ${Math.round((hostsOn(o, campAt)[0].day - o.day) * 10) / 10} days.`;
  }
  if (w.test || !d) return 'There is no place of yours to send a host on.';
  if (d.siege) return `A host is at the gate of ${d.name} already.`;
  if (!near) return 'No kingdom stands that could send a host.';
  if (hostsOn(o, d).some((x) => x.p.of.kind === 'settlement' && x.p.of.id === near.a.id)) return `${near.a.name} has a host on the road to ${d.name} already.`;
  if (!launchHost(o, near.a, d, { c: 'war', k: near.a.faction, roads: near.roads, test: 1 }, 0)) return `No road leads from ${near.a.name} to ${d.name}.`;
  const due = hostsOn(o, d)[0];
  return `The host of ${near.a.name} marches on ${d.name}: at its gate in ${Math.round((due.day - o.day) * 10) / 10} days.`;
}
/** SEND A CLAIM: the nearest kingdom lays claim to the free settlement the party founded. Answers what was done, in words. */
export function devClaim(w: World): string {
  const o = w.overworld, d = o.settlements.find((s) => s.steward), near = d ? nearestCrown(w, d) : null;
  if (w.test || !d) return 'You have founded no settlement: only a free one of yours is claimed.';
  if (d.faction !== FREE) return `${d.name} is sworn to a kingdom: only a free settlement is claimed.`;
  if (d.claim) return `A claim waits on ${d.name} already.`;
  if (!near) return 'No kingdom stands that could lay a claim.';
  claimOn(o, d, near.a, near.a.faction, Math.round((near.a.people / Math.max(1, d.people)) * 10) / 10);
  return `${near.a.name} lays claim to ${d.name}. Answer at its Town Hall.`;
}
export type { Ally };
