// THE RUNE DOJO (Shot 1 of the `rune-tower` branch; the owner, archive N156).
//
// One big bare hall, a world of its own that is never saved (like the test room). In it: a training dummy that says
// what every blow did; a sparring partner of four kinds; a workbench where the four techniques are made of runes; a
// weapon rack with a roller; and a door in the north wall into a real floor of the Tower, from which one key brings
// you back. Everything a screen asks of it is one action, `{ type: 'rune', op }`, read below.

import { DOJO, FIGHTERS, RUNE_WEAPONS, SPAR_MODES } from '../data/runes';
import { TILE } from '../data/balance';
import { ACTIONS } from './actions';
import { RUNE, dist, rngOf } from './core';
import { spawnFighter } from './fighter';
import { bodyOf, freshFeel, freshRunes, loadPresets, rollWeapon, setFeel, setSkill, weaponName } from './runes';
import { restStrain } from './strain';
import type { Enemy, Player, PlayerLook, Prop, World } from './types';
import { blankWorld, clearMoment, enterTower, loadFloor, makePlayer } from './world';

export interface DummyStats { last: number; combo: number; hits: number; dps: number; t0: number; lastT: number; knock: number; strain: number; runes: string[]; hp: number }
export interface DojoState {
  mode: string; // a row of SPAR_MODES
  away: boolean; // through the door: on a floor of the Tower
  dummy: DummyStats;
  againT: number; // the partner fell: he stands up again after this
}
const freshDummy = (): DummyStats => ({ last: 0, combo: 0, hits: 0, dps: 0, t0: 0, lastT: -99, knock: 0, strain: 0, runes: [], hp: 0 });
const center = (t: number): number => t * TILE + TILE / 2;
const STATIONS = ['dojoBench', 'dojoRack', 'dojoGong', 'dojoDoor'];

export function createDojoWorld(seed: number, look?: PlayerLook): World {
  const w = blankWorld(seed, 'normal', []);
  w.test = 'dojo';
  w.rune = freshRunes();
  w.rune.dojo = { mode: 'passive', away: false, dummy: freshDummy(), againT: 0 };
  w.players = [makePlayer(w, 0, look)];
  for (const p of w.players) { p.weapon = null; p.offhand = null; bodyOf(w, p.id); }
  loadFloor(w, { kind: 'test' });
  setUpDojo(w);
  return w;
}
export const inDojo = (w: World): boolean => !!w.rune?.dojo && !w.rune.dojo.away && w.loc.kind === 'test';
export const dummyOf = (w: World): Enemy | undefined => w.enemies.find((e) => !e.dead && e.fighter?.kind === 'dummy');
export const partnersOf = (w: World): Enemy[] => w.enemies.filter((e) => !e.dead && e.fighter && e.fighter.kind !== 'dummy');

/** The hall as it stands when you walk in: the dummy on its mark, and the partner of the mode that is set. */
function setUpDojo(w: World): void {
  const r = w.rune!, d = r.dojo!;
  w.enemies = []; w.projectiles = []; w.shockwaves = []; w.zones = []; w.beams = [];
  r.acts = []; r.queue = []; r.clash = null; r.slowT = 0;
  const dummy = spawnFighter(w, 'dummy', center(DOJO.dummy.tx), center(DOJO.dummy.ty));
  d.dummy = freshDummy(); d.dummy.hp = dummy.hp;
  setMode(w, d.mode);
}
/** Who stands across the mats. */
export function setMode(w: World, mode: string): void {
  const r = w.rune, d = r?.dojo;
  if (!r || !d || d.away) return;
  d.mode = SPAR_MODES.some((m) => m.id === mode) ? mode : 'passive';
  d.againT = 0;
  for (const e of w.enemies) if (e.fighter && e.fighter.kind !== 'dummy') e.dead = true;
  w.enemies = w.enemies.filter((e) => !e.dead);
  r.clash = null; r.acts = r.acts.filter((a) => a.side === 'player'); r.queue = r.queue.filter((q) => q.side === 'player');
  const x = center(DOJO.spar.tx), y = center(DOJO.spar.ty);
  if (d.mode === 'squad') for (let k = 0; k < 3; k++) spawnFighter(w, 'guard', x + (k - 1) * 70, y + (k === 1 ? -50 : 20), k);
  else spawnFighter(w, d.mode, x, y);
  w.events.push({ type: 'rune', what: 'mode', x, y, text: SPAR_MODES.find((m) => m.id === d.mode)!.name });
}

function revive(p: Player): void {
  p.dead = false; p.hp = p.maxHp; p.invuln = 1; p.stunT = 0; p.stunKind = null; p.hurtT = 0;
  clearMoment(p); restStrain(p);
}
/** Through the door: a floor of the Tower, with everything you carry in a rune world. */
export function goTower(w: World, floor = 1): void {
  const r = w.rune, d = r?.dojo;
  if (!r || !d) return;
  r.acts = []; r.queue = []; r.clash = null; r.slowT = 0; r.still = false;
  d.away = true;
  enterTower(w, 0, Math.max(0, Math.min(DOJO.floors, Math.round(floor)) - 1));
  for (const p of w.players) { p.weapon = null; p.offhand = null; const b = bodyOf(w, p.id); b.brk = null; b.ring = null; }
  w.events.push({ type: 'rune', what: 'away', x: w.players[0]?.x ?? 0, y: w.players[0]?.y ?? 0, a: floor });
}
/** Back in the hall (by your own will, or because you fell, or because the Tower let you out). */
export function goHome(w: World): void {
  const r = w.rune, d = r?.dojo;
  if (!r || !d) return;
  d.away = false; r.still = false;
  delete w.fellTo; w.deathT = 0;
  loadFloor(w, { kind: 'test' });
  w.players.forEach((p, i) => {
    revive(p); p.weapon = null; p.offhand = null;
    const b = bodyOf(w, p.id); b.brk = null; b.ring = null; b.ward = 0; b.burnT = 0; b.slowT = 0;
    p.x = center(DOJO.door.tx) + (i - (w.players.length - 1) / 2) * 40; p.y = center(DOJO.door.ty) + TILE * 3;
  });
  setUpDojo(w);
  w.events.push({ type: 'rune', what: 'home', x: w.players[0]?.x ?? 0, y: w.players[0]?.y ?? 0 });
}
/** Everyone fell. In the hall: you stand up where you fell and the partner starts over. In the Tower: you wake in the hall. */
export function reviveDojo(w: World): void {
  const d = w.rune?.dojo;
  if (!d) return;
  if (d.away || w.loc.kind !== 'test') { goHome(w); w.events.push({ type: 'respawn', mode: 'kept' }); return; }
  w.players.forEach((p) => { revive(p); const b = bodyOf(w, p.id); b.brk = null; b.ring = null; b.ward = 0; b.burnT = 0; b.slowT = 0; p.x = w.floor.spawn.x; p.y = w.floor.spawn.y; });
  setUpDojo(w);
  w.events.push({ type: 'respawn', mode: 'kept' });
}

/** The station within reach of a cultivator, if one is. */
function stationNear(w: World, p: Player): Prop | null {
  if (!inDojo(w)) return null;
  let best: Prop | null = null, bd = 82;
  for (const q of w.floor.props) { const d = dist(p.x, p.y, q.x, q.y); if (STATIONS.includes(q.kind) && d < bd) { bd = d; best = q; } }
  return best;
}
/** E in the hall: the station in reach is used (the screen opens what it names). True: E is spent. */
RUNE.use = (w, p) => {
  const q = stationNear(w, p);
  if (!q) return false;
  if (q.kind === 'dojoDoor') goTower(w, 1);
  else w.events.push({ type: 'rune', what: 'station', x: q.x, y: q.y, text: q.kind, id: p.id });
  return true;
};
/** Is there anything E would use here? (Then E is not the weapon's skill.) */
RUNE.reach = (w, p) => !!stationNear(w, p) || w.floor.props.some((q) => dist(p.x, p.y, q.x, q.y) < 84) || w.pickups.some((q) => !q.dead && dist(p.x, p.y, q.x, q.y) < 60);

/** One step of the hall. */
export function stepDojo(w: World, dt: number): void {
  const r = w.rune!, d = r.dojo!;
  // (the Tower let you out some other way, a gate, a throne room: the only place outside it is the hall)
  if (w.loc.kind !== 'test' && w.loc.kind !== 'tower') { goHome(w); return; }
  if (d.away) { if (w.loc.kind === 'test') d.away = false; return; }
  // --- the door: walking into it is going through it
  const door = w.floor.props.find((q) => q.kind === 'dojoDoor');
  if (door && w.players.some((p) => !p.dead && dist(p.x, p.y, door.x, door.y) < 50)) { goTower(w, 1); return; }
  // --- the dummy: what the last blow did, and what the string of them adds up to
  const e = dummyOf(w), st = d.dummy;
  if (e) {
    const dealt = st.hp - e.hp;
    if (dealt > 0.5) {
      const last = w.players.map((p) => r.of[p.id]?.last).find((x) => x);
      if (w.time - st.lastT > DOJO.dummyWindow) { st.combo = 0; st.hits = 0; st.t0 = w.time; }
      st.last = Math.round(dealt); st.combo += Math.round(dealt); st.hits++; st.lastT = w.time;
      st.dps = Math.round(st.combo / Math.max(1, w.time - st.t0));
      st.knock = e.fighter!.lastKnock; e.fighter!.lastKnock = 0;
      if (last) { st.strain = last.strain; st.runes = last.runes; }
    }
    e.hp = e.maxHp; st.hp = e.hp;
  }
  // --- the partner: a passive one mends when left alone; one that fell stands up again
  const partners = partnersOf(w);
  for (const q of partners) if (!FIGHTERS[q.fighter!.kind].combo.length && q.fighter!.struckT > 3 && q.hp < q.maxHp) q.hp = Math.min(q.maxHp, q.hp + q.maxHp * 0.5 * dt);
  if (!partners.length) {
    d.againT += dt;
    if (d.againT >= DOJO.reviveT) setMode(w, d.mode);
  }
}

// ------------------------------------------------------------------ what the screens ask for

ACTIONS.rune = (w, p, a) => {
  const r = w.rune;
  if (!r) return;
  const b = bodyOf(w, p.id), d = r.dojo;
  switch (a.op) {
    case 'set': setSkill(b, a.n ?? -1, a.runes ?? []); break;
    case 'presets': loadPresets(b); break;
    case 'weapon': if (RUNE_WEAPONS.some((x) => x.id === a.id)) { b.weapon = { base: a.id!, runes: [] }; b.string = 0; w.events.push({ type: 'rune', what: 'armed', x: p.x, y: p.y, text: weaponName(b.weapon) }); } break;
    case 'roll': b.weapon = rollWeapon(rngOf(w), a.id); b.string = 0; w.events.push({ type: 'rune', what: 'armed', x: p.x, y: p.y, text: weaponName(b.weapon), runes: b.weapon.runes }); break;
    case 'swap': { const x = b.weapon; b.weapon = b.alt; b.alt = x; b.string = 0; break; }
    case 'spar': if (d && !d.away) setMode(w, a.id ?? 'passive'); break;
    case 'feel': setFeel(w, a.id ?? '', a.value ?? NaN); break;
    case 'feelSet': r.feel.set = a.id === 'b' ? 'b' : 'a'; break;
    case 'feelReset': r.feel = { ...freshFeel(), set: r.feel.set }; break;
    case 'still': r.still = !!a.n; break;
    case 'door': if (d) goTower(w, a.n ?? 1); break;
    case 'home': if (d && (d.away || w.loc.kind !== 'test')) goHome(w); break;
    case 'mend': p.hp = p.maxHp; restStrain(p); if (d) d.dummy = { ...d.dummy, last: 0, combo: 0, hits: 0, dps: 0, lastT: -99, knock: 0, strain: 0, runes: [] }; break;
    default: break;
  }
};
/** While the workbench is open the world stands still: only what the screens ask for is done. */
export function stillStep(w: World, actions: Record<number, import('./types').InputCmd>): void {
  for (const p of w.players) for (const a of actions[p.id]?.actions ?? []) if (a.type === 'rune') ACTIONS.rune!(w, p, a);
}
