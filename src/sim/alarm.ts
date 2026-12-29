// WITNESSES AND THE ALARM: REAL TOWN DEFENCE (Reset Pass 1, piece 1B: docs/ACT1_RESET_PLAN.md, 5.2; the owner, archive
// N153: "Real Town Defense/Witnesses/Alarm"). Its numbers: ALARM in src/data/spine.ts.
//
// - WHO FIGHTS (`willFight`): the watch and the fighting posts; anyone who stands on the Tower's first rung or
//   higher; the kin of whoever was struck, always; and up to ALARM.militia townsfolk WITH NERVE (a resident's
//   strength, or one of the three sparks), who take up what is to hand. Everyone else runs.
// - THE ALARM (`w.alarm`, never saved): a blow or a killing that was SEEN raises it ALARM.shout seconds later (someone
//   shouts), for ALARM.lasts seconds. EVERY ONE OF THE PLACE'S WATCH COMES to where it was, and draws when he sees
//   the party. Into a room they come through its door, a few seconds after. A second deed while it rings makes it
//   ring afresh, and whoever sees that one answers it.
// - A PRICE OF ALARM.onSight GEMS OR MORE IS CHALLENGED ON SIGHT by the watch of that law: no word first.
// - The watch that comes IS THE PLACE'S OWN WATCH (the residents whose job it is, and their captain): each is one of
//   the world's people, with a key, so a killing among them is a killing (src/sim/presence.ts, `fellWho`).
//
// It stands beside src/sim/presence.ts (who is a body today) and above src/sim/martial.ts (what he is worth).

import { TILE } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { ALARM } from '../data/spine';
import { personOf } from './cast';
import { dist, moveBody, nearestPlayer, rngOf } from './core';
import { hereFloor } from './here';
import { kinIds } from './kin';
import { settlementAt } from './overworld';
import { clearLine, dirToSpot, wayIn } from './path';
import { worth } from './martial';
import { bodies, bodyOf, nearSpot, placeHere, rouse, seenAt, seenOf, standBody } from './presence';
import { roomsAt } from './rooms';
import { partyRung, pressure } from './spine';
import type { Enemy, World } from './types';
import { priceAt } from './wanted';

/** A place's alarm (never saved). */
export interface Alarm {
  node: number; room: string | null; // where the party was when it last rang
  x: number; y: number; // the spot of the last deed: where the watch makes for
  shout: number; // seconds till somebody shouts
  up?: true; // ...it has been shouted: the watch is coming
  left: number; // seconds it rings on
  door?: number; // in a room: seconds till the watch comes in through its door (none: not counted yet; Infinity: they are in)
  struck?: string; // whose blood it was (his key): his kin always answer
  militia: number; // how many townsfolk have taken up arms for it
}

/** Are these two of one blood (named people, by the cast's links)? */
function kin(w: World, a: string, b: string): boolean {
  const c = w.overworld.cast;
  if (!c || a[0] !== 'p' || b[0] !== 'p') return false;
  const pa = personOf(c, Number(a.slice(1))), pb = personOf(c, Number(b.slice(1)));
  return !!pa && !!pb && (kinIds(pa).includes(pb.id) || kinIds(pb).includes(pa.id));
}

/**
 * WILL THIS ONE FIGHT, now that he is roused? `struck`: whose blood it was. One of the townsfolk who answers is
 * counted against the alarm's militia (so asking is deciding: `rouse` asks once a body).
 */
export function willFight(w: World, e: Enemy, struck?: string): boolean {
  const s = e.who ? seenOf(w.overworld, e.who) : null;
  if (!s || s.key[0] === 'h') return false; // (the party's own hands never draw on it)
  if (s.fights) return true;
  if (struck && struck !== s.key && kin(w, s.key, struck)) return true;
  if (!s.nerve) return false;
  const a = w.alarm;
  if (a && a.militia >= ALARM.militia) return false;
  if (a) a.militia++;
  return true;
}

/** A deed was seen at this spot: the place's alarm is raised (or rings afresh, for the new spot). `now`: nobody has to shout first. */
export function raiseAlarm(w: World, x: number, y: number, struck?: string, now = false): void {
  const h = placeHere(w);
  if (!h) return;
  const a = w.alarm;
  if (a && a.node === h.node) {
    a.x = x; a.y = y; a.left = ALARM.lasts;
    if (struck) a.struck = struck;
    if (now) a.shout = 0;
    return;
  }
  w.alarm = { node: h.node, room: h.room, x, y, shout: now ? 0 : ALARM.shout, left: ALARM.lasts, militia: 0, ...(struck ? { struck } : {}) };
}

/** The alarm is over (it rang out, or the place put up its steel): whoever was coming goes back to his post. */
export function endAlarm(w: World): void {
  if (!w.alarm) return;
  delete w.alarm;
  for (const e of bodies(w)) if (e.comes && e.peace) e.comes = { x: e.homeX, y: e.homeY, back: true };
}

/**
 * THE WATCH COMES IN THROUGH THE DOOR: those of the place's watch who are not bodies here (they walk its streets)
 * are stood inside the room's door with steel drawn, `most` of them at most. How many came.
 */
export function bringWatch(w: World, most = Infinity): number {
  const h = placeHere(w);
  if (!h) return 0;
  const f = hereFloor(w), door = f.props.find((q) => q.kind === 'door'), dx = door?.x ?? f.spawn.x, dy = (door?.y ?? f.spawn.y) - TILE * 2;
  let n = 0;
  for (const s of seenAt(w.overworld, h.node, null)) {
    if (n >= most) break;
    if (!s.watch || bodyOf(w, s.key)) continue;
    const at = n < 2 ? { x: dx + (n ? 40 : -40), y: dy } : nearSpot(w, dx, dy, n);
    const e = standBody(w, s, at.x, at.y);
    delete e.peace; e.angry = true;
    n++;
  }
  return n;
}

/** Does this one of the watch see the party (a living player within hail, with nothing between)? */
function sees(w: World, e: Enemy, far: number): boolean {
  return w.players.some((p) => !p.dead && dist(p.x, p.y, e.x, e.y) <= far && clearLine(w.floor, e.x, e.y, p.x, p.y));
}
/** One of the watch walks to where he is called (or back to his post). True once he is there. */
function walkTo(w: World, e: Enemy, x: number, y: number, dt: number, runs = 1): boolean {
  const def = ENEMIES[e.type], d = dist(e.x, e.y, x, y);
  if (d < 36) return true;
  const c = e.comes, tiles = !!c?.tiles && (c.tiles -= dt) > 0;
  const v = dirToSpot(w, e, x, y, def.radius, tiles), sp = def.speed * e.mods.speed * runs * dt, ox = e.x, oy = e.y;
  moveBody(w.floor, e, v.x * sp, v.y * sp, def.radius);
  // (stopped by a wall's corner that a line passes and a body does not: for a while he goes tile by tile, as round any wall)
  if (c && !tiles && dist(ox, oy, e.x, e.y) < sp * 0.3) c.tiles = 1.5;
  e.moving = true; e.dirX = v.x; e.dirY = v.y;
  if (Math.abs(v.x) > 0.2) e.facing = v.x > 0 ? 1 : -1;
  return false;
}

/** The alarm's step: the shout, the watch on its way, the door of a room, the price challenged on sight. Called every step, after the people are synced. */
export function stepAlarm(w: World, dt: number): void {
  const h = placeHere(w), o = w.overworld;
  // whoever is called walks (and whoever was, walks back)
  for (const e of w.enemies) {
    if (!e.comes || e.dead || e.who === undefined) continue;
    if (!e.peace) { delete e.comes; continue; }
    if (e.stunT > 0) continue;
    if (e.comes.back) { if (walkTo(w, e, e.comes.x, e.comes.y, dt)) delete e.comes; continue; }
    if (sees(w, e, ALARM.hail)) { rouse(w, e, w.alarm?.struck); continue; }
    // (one posted far off has run his streets unseen: he is on his own way in, past the edge of what the party sees)
    if (e.comes.lane !== undefined && (e.comes.lane -= dt) <= 0) {
      delete e.comes.lane;
      const at = wayIn(w, e, e.comes.x, e.comes.y, ALARM.edge);
      if (at && w.players.every((p) => p.dead || dist(p.x, p.y, at.x, at.y) >= ALARM.unseen)) { e.x = at.x; e.y = at.y; }
    }
    if (!walkTo(w, e, e.comes.x, e.comes.y, dt, ALARM.runs)) continue;
    // (at the spot, and nobody there: he makes for whoever of the party is near)
    const p = nearestPlayer(w, e.x, e.y);
    if (p && !p.dead && dist(p.x, p.y, e.x, e.y) <= ALARM.edge) { e.comes.x = p.x; e.comes.y = p.y; }
  }
  const a = w.alarm;
  if (a && (!h || h.node !== a.node)) { delete w.alarm; return; } // (the party has left the place: nobody rides after it for this)
  if (!h) return;
  const s = settlementAt(o, h.node);
  if (!a) {
    // A PRICE CHALLENGED ON SIGHT: one of the watch at peace sees a head worth ALARM.onSight or more under his law
    const price = s ? priceAt(o, s) : 0;
    if (price < ALARM.onSight) return;
    const g = bodies(w).find((e) => e.peace && !e.comes && !!seenOf(o, e.who!)?.watch && sees(w, e, ALARM.hail));
    if (!g) return;
    raiseAlarm(w, g.x, g.y, undefined, true);
    w.events.push({ type: 'notice', text: `The watch knows your face: ${price} gems on your head. Steel is drawn.`, color: 0xff6a5a }, { type: 'sound', name: 'bossRoom' });
    rouse(w, g);
    return;
  }
  if (!a.up) {
    a.shout -= dt;
    if (a.shout > 0) return;
    a.up = true;
    w.events.push({ type: 'notice', text: `"MURDER! TO ARMS!" ${s ? `The watch of ${s.name}` : 'The watch'} is coming.`, color: 0xff6a5a }, { type: 'sound', name: 'bossRoom' });
  }
  a.left -= dt;
  if (a.left <= 0) { endAlarm(w); w.events.push({ type: 'notice', text: 'The alarm dies down. What was done is not forgotten.', color: 0xc0a0ff }); return; }
  // the party has gone in, or out: the watch follows it
  if (a.room !== h.room) {
    const p = w.players.find((q) => !q.dead);
    a.room = h.room; delete a.door;
    if (p) { a.x = p.x; a.y = p.y; }
  }
  if (h.room) {
    // INTO A ROOM THEY COME THROUGH ITS DOOR, a few seconds after
    if (a.door === undefined) a.door = rngOf(w).range(ALARM.door[0], ALARM.door[1]);
    if (a.door !== Infinity) {
      a.door -= dt;
      if (a.door <= 0) {
        a.door = Infinity;
        if (bringWatch(w)) w.events.push({ type: 'notice', text: 'The watch comes in through the door, steel drawn.', color: 0xff6a5a }, { type: 'sound', name: 'bossRoom' });
      }
    }
  }
  // every one of the watch who is at peace makes for the spot
  for (const e of bodies(w)) {
    if (!e.peace || (e.comes && !e.comes.back) || !seenOf(o, e.who!)?.watch) continue;
    const far = dist(e.x, e.y, a.x, a.y) - ALARM.edge;
    e.comes = { x: a.x, y: a.y, ...(far > 0 ? { lane: Math.min(ALARM.lane, far / (ENEMIES[e.type].speed * ALARM.runs)) } : {}) };
  }
}

// ------------------------------------------------------------------ told (the World Inspector, dev only)
/**
 * THE SPINE OF A PLACE, in lines: the rung the party stands on, the place's watch and what each of it is worth, its
 * named fighters, and how many of the rest have the nerve to answer an alarm. Every number is the rules' own
 * (`worth`, `pressure`): nothing is worked out here that a fight would not use.
 */
export function spineLines(w: World, node: number): string[] {
  const o = w.overworld, s = settlementAt(o, node);
  if (!s) return [];
  const mine = partyRung(w), all = [null, ...roomsAt(o, node)].flatMap((r) => seenAt(o, node, r)).filter((x) => x.key[0] !== 'h');
  const line = (x: { rung: number; kit: string }): string => { const v = worth(x.kit, x.rung), p = pressure(mine, x.rung); return `rung ${x.rung}, ${x.kit}: ${v.hp} health, ${Math.round(v.blow)} a blow (yours on him worth ${p.yours}, his on you ${p.his})`; };
  const watch = all.filter((x) => x.watch && !x.named), named = all.filter((x) => x.named && x.fights), rest = all.filter((x) => !x.fights);
  const L = [`THE SPINE: the party stands on rung ${mine} (the floors of the Tower this life has cleared).`];
  const kits = new Map<string, number>();
  for (const x of watch) kits.set(x.kit, (kits.get(x.kit) ?? 0) + 1);
  L.push(watch.length ? `Its watch: ${watch.length} (${[...kits].map(([k, n]) => `${n} ${k}`).join(', ')}). Each: ${line(watch[0])}.` : 'It has no watch.');
  for (const x of named) L.push(`${x.name}, ${x.what}: ${line(x)}.`);
  L.push(`Of its ${rest.length} others, ${rest.filter((x) => x.nerve).length} have the nerve to take up arms (at most ${ALARM.militia} answer one alarm).`);
  return L;
}
