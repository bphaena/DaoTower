// THE RUNE EXECUTOR: the one player of every technique (Shot 1 of the `rune-tower` branch; archive N156).
//
// `castTech` takes what src/sim/runes.ts compiled from a row of runes and looses its stages one after another;
// `stepActs` moves what is loose in the world. A cultivator's four skills, his weapon's plain strike, his weapon's
// skill, his kick, and a sparring partner's technique are all played here, by the same lines, from either side.
// There are seven ways a stage can be in the world, and every Form is one of them:
//   arc (Slash, Thrust, Palm, Spin Kick) · beam · shot (Bolt) · wave · burst (Nova, Ground Slam) · dash · zone (Linger)

import { PLAYER } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { RUNES, RUNE_FEEL } from '../data/runes';
import { angleDiff } from './combat';
import { blocked, dist, enemyRadius, healPlayer, hurtEnemy, moveBody, newId, unarmedMult, wallBetween } from './core';
import { breakPoise, firm, hasPoise, hitPoise } from './poise';
import { ARC_FORMS, bodyOf, turnTo, type Stage, type Tech } from './runes';
import { foeBlow, turnedStun } from './shield';
import type { Enemy, Player, World } from './types';

export type Side = 'player' | 'foe';
export interface RuneAct {
  id: number; cast: number; side: Side; by: number;
  kind: 'arc' | 'beam' | 'shot' | 'wave' | 'burst' | 'dash' | 'zone';
  s: Stage;
  x: number; y: number; aim: number;
  t: number; // seconds until it next lands (its wind, a gap, a delay), or until a zone's next tick
  left: number; // landings still to come
  n: number; // landings done
  share: number; // what this copy is worth beside the stage's full blow (a fanned copy, an echo)
  r: number; // a burst's or a zone's radius; a shot's or a wave's; half a beam's width; a dash's corridor
  follow: boolean; // it stays with its caster until it lands
  off: number; // ...turned this far from his aim (a fan)
  ahead: number; // ...and this far in front of him (a slam)
  gone: number; // how far a shot, a wave or a dash has travelled
  hit: number[]; // whom it has struck already
  pierce: number;
  bonus: number; // a clash's stacked power, spent on its first hit
  refund: number; // strain given back on its first hit
  mult: number; // the caster's power
  life: number; // a zone's seconds left; for the rest, the seconds it has been in the world (the screen asks)
  light?: boolean; // burning ground: it throws nobody
  flying?: boolean;
  hop?: number; // the caster springs back this far as it lands (Backstep)
  dead?: boolean;
}
export interface Queued { t: number; cast: number; side: Side; by: number; s: Stage; bonus: number; refund: number; mult: number; aim?: number; done?: boolean }
export interface CastOpts { bonus?: number; mult?: number; aim?: number; cost?: number }

type Tgt = { x: number; y: number; r: number; id: number; e?: Enemy; p?: Player };
const alive = (w: World, side: Side, id: number): { x: number; y: number; aim: number; r: number; e?: Enemy; p?: Player } | null => {
  if (side === 'player') { const p = w.players.find((q) => q.id === id && !q.dead); return p ? { x: p.x, y: p.y, aim: p.aim, r: PLAYER.radius, p } : null; }
  const e = w.enemies.find((q) => q.id === id && !q.dead);
  return e ? { x: e.x, y: e.y, aim: e.fighter?.aim ?? Math.atan2(e.dirY, e.dirX), r: enemyRadius(e), e } : null;
};
/** Whom this side's techniques can strike. */
function targets(w: World, side: Side): Tgt[] {
  if (side === 'player') return w.enemies.filter((e) => !e.dead && !e.cart).map((e) => ({ x: e.x, y: e.y, r: enemyRadius(e), id: e.id, e }));
  return w.players.filter((p) => !p.dead).map((p) => ({ x: p.x, y: p.y, r: PLAYER.radius, id: p.id, p }));
}
const colorOf = (s: Stage): number => { for (const id of Object.keys(s.n)) if (RUNES[id].tab === 'element') return RUNES[id].color; return RUNES[s.form].color; };
const say = (w: World, what: string, x: number, y: number, more: { a?: number; b?: number; c?: number; color?: number; text?: string; runes?: string[]; id?: number } = {}): void => { w.events.push({ type: 'rune', what, x, y, ...more }); };

/** How long a stage holds its caster's hands: until its last landing. */
export const stageSpan = (s: Stage): number => s.wind + (s.form === 'beam' ? (s.hits - 1) * s.gap : 0) + s.echoes * s.echoGap + (s.form === 'dash' ? s.reach / Math.max(1, s.speed) : 0);
/** How long the whole technique holds them. */
export const techSpan = (t: Tech): number => t.stages.reduce((n, s) => n + stageSpan(s) + 0.1, 0);

/**
 * LOOSE A TECHNIQUE. Its first stage goes now; each next one when the one before has landed. Answers the cast's id
 * (what a clash cancels by).
 */
export function castTech(w: World, side: Side, by: number, tech: Tech, o: CastOpts = {}): number {
  const r = w.rune, c = alive(w, side, by);
  if (!r || !c || !tech.stages.length) return 0;
  const cast = newId(w), mult = o.mult ?? (c.p ? unarmedMult(c.p, false) : 1);
  const refund = Math.max(0, ...tech.stages.map((s) => s.refund)) * (o.cost ?? tech.strain);
  let t = 0;
  tech.stages.forEach((s, i) => {
    r.queue.push({ t, cast, side, by, s, bonus: i === 0 ? o.bonus ?? 0 : 0, refund: i === 0 ? refund : 0, mult, aim: o.aim });
    t += stageSpan(s) + 0.1;
  });
  say(w, 'cast', c.x, c.y, { runes: tech.runes, a: side === 'player' ? 1 : 0, id: by, color: colorOf(tech.stages[0]) });
  runQueue(w, 0);
  return cast;
}
/** Take a cast out of the world (a clash broke it). */
export function cancelCast(w: World, cast: number): void {
  const r = w.rune;
  if (!r || !cast) return;
  r.queue = r.queue.filter((q) => q.cast !== cast);
  for (const a of r.acts) if (a.cast === cast && !a.flying && a.kind !== 'zone') a.dead = true;
}
/** Everything this one is still gathering is lost (he was staggered, he fell): what already flies stays. */
export function cancelBy(w: World, side: Side, by: number): void {
  const r = w.rune;
  if (!r) return;
  r.queue = r.queue.filter((q) => !(q.side === side && q.by === by));
  for (const a of r.acts) if (a.side === side && a.by === by && a.follow && !a.flying) a.dead = true;
}
/** Is this one in the middle of a technique (his hands are busy)? */
export const casting = (w: World, side: Side, by: number): boolean => !!w.rune && (w.rune.queue.some((q) => q.side === side && q.by === by) || w.rune.acts.some((a) => a.side === side && a.by === by && a.follow && !a.dead));

function runQueue(w: World, dt: number): void {
  const r = w.rune!;
  for (const q of [...r.queue]) { q.t -= dt; if (q.t <= 1e-9) { q.done = true; loose(w, q); } }
  r.queue = r.queue.filter((q) => !q.done);
}

/** A free spot near (x, y) for a body of radius r, as near `want` as can be. */
function standAt(w: World, body: { x: number; y: number }, x: number, y: number, r: number): void {
  if (!blocked(w.floor, x, y, r)) { body.x = x; body.y = y; return; }
  for (let ring = 1; ring <= 4; ring++) for (let k = 0; k < 8; k++) {
    const nx = x + Math.cos((k * Math.PI) / 4) * ring * 16, ny = y + Math.sin((k * Math.PI) / 4) * ring * 16;
    if (!blocked(w.floor, nx, ny, r)) { body.x = nx; body.y = ny; return; }
  }
}
function hop(w: World, c: { x: number; y: number; aim: number; r: number; p?: Player; e?: Enemy }, far: number): void {
  const body = c.p ?? c.e!;
  for (let i = 0; i < 6; i++) moveBody(w.floor, body, (-Math.cos(c.aim) * far) / 6, (-Math.sin(c.aim) * far) / 6, c.r);
  say(w, 'step', body.x, body.y, { a: c.aim });
}

/** One stage leaves its caster's hands. */
function loose(w: World, q: Queued): void {
  const r = w.rune!, c = alive(w, q.side, q.by), s = q.s, n = s.n;
  if (!c || (c.e && c.e.stunT > 0)) return; // (a staggered man looses nothing)
  if (q.aim !== undefined && c.e?.fighter) c.e.fighter.aim = q.aim;
  let aim = q.aim ?? c.aim;
  const foes = targets(w, q.side);
  // --- what the runes do for the one who casts
  if (n.ward) {
    const k = RUNES.ward.n;
    if (c.p) { const b = bodyOf(w, c.p.id); b.ward = Math.min(k.absorb * 4, b.ward + k.absorb * n.ward); b.wardT = k.time; } else if (c.e?.fighter) c.e.fighter.ward = k.absorb * n.ward;
    say(w, 'wardUp', c.x, c.y);
  }
  if (n.deflect) {
    const k = RUNES.deflect.n, rad = k.radius * (1 + 0.25 * (n.deflect - 1));
    if (c.p) { const b = bodyOf(w, c.p.id); b.deflectT = k.time; b.deflectR = rad; }
    turnShots(w, q.side, q.by, c.x, c.y, rad, aim);
    say(w, 'deflect', c.x, c.y, { a: rad });
  }
  if (n.blink && foes.length) {
    const k = RUNES.blink.n, tx = c.x + Math.cos(aim) * 120, ty = c.y + Math.sin(aim) * 120;
    const near = foes.filter((t) => dist(c.x, c.y, t.x, t.y) <= k.range).sort((a, b) => dist(tx, ty, a.x, a.y) - dist(tx, ty, b.x, b.y))[0];
    if (near) {
      const d = dist(c.x, c.y, near.x, near.y) || 1, ux = (near.x - c.x) / d, uy = (near.y - c.y) / d, body = c.p ?? c.e!;
      say(w, 'blink', c.x, c.y, { a: near.x + ux * k.behind, b: near.y + uy * k.behind });
      standAt(w, body, near.x + ux * (k.behind + near.r), near.y + uy * (k.behind + near.r), c.r);
      c.x = body.x; c.y = body.y;
      aim = Math.atan2(near.y - c.y, near.x - c.x);
      if (c.p) { c.p.aim = aim; c.p.invuln = Math.max(c.p.invuln, k.safe); } else if (c.e?.fighter) c.e.fighter.aim = aim;
      q.aim = aim;
    }
  }
  if (n.backstep && c.p) c.p.invuln = Math.max(c.p.invuln, RUNES.backstep.n.safe);
  const hopFar = n.backstep ? RUNES.backstep.n.hop * n.backstep : 0;

  // --- and what goes into the world
  const base = { cast: q.cast, side: q.side, by: q.by, s, x: c.x, y: c.y, aim, n: 0, off: 0, ahead: 0, gone: 0, hit: [], pierce: s.pierce, bonus: q.bonus, refund: q.refund, mult: q.mult, life: 0 };
  const put = (kind: RuneAct['kind'], more: Partial<RuneAct>): RuneAct => { const a: RuneAct = { ...base, id: newId(w), kind, t: s.wind, left: 1, share: 1, r: s.width, follow: true, hit: [], ...more }; r.acts.push(a); return a; };
  const copies = 1 + s.fan;
  for (let k = 0; k < copies; k++) {
    // (the middle one is the whole blow; the fanned ones stand to either side of it, each worth its share)
    const side = k === 0 ? 0 : (k % 2 ? 1 : -1) * Math.ceil(k / 2), off = side * s.fanSpread, share = k === 0 ? 1 : s.fanShare;
    const fan = { off, share, aim: aim + off, bonus: k === 0 ? q.bonus : 0, refund: k === 0 ? q.refund : 0, hop: k === 0 ? hopFar : 0 };
    if (ARC_FORMS.includes(s.form)) put('arc', { ...fan, t: s.wind + s.delay, left: 1 + s.echoes, r: s.reach, follow: s.delay <= 0 });
    else if (s.form === 'beam') put('beam', { ...fan, t: s.wind + s.delay, left: s.hits + s.echoes, r: s.width });
    else if (s.form === 'bolt' || s.form === 'wave') for (let j = 0; j <= s.echoes; j++) put(s.form === 'bolt' ? 'shot' : 'wave', { ...fan, t: s.wind + j * s.echoGap, share: share * (j ? s.echoShare : 1), bonus: j ? 0 : fan.bonus, refund: j ? 0 : fan.refund, hop: j ? 0 : fan.hop, pierce: s.form === 'wave' ? 999 : s.pierce });
    else if (s.form === 'nova') put('burst', { ...fan, t: s.wind + s.delay, left: 1 + s.echoes, r: s.reach, follow: s.delay <= 0, ahead: k === 0 ? 0 : s.reach * 0.9, off: side * 2.1 });
    else if (s.form === 'slam') put('burst', { ...fan, t: s.wind + s.delay, left: 1 + s.echoes, r: s.width, follow: s.delay <= 0, ahead: s.reach + (k === 0 ? 0 : s.width * 0.5), off: off * 2.2 });
    else if (s.form === 'dash' && k === 0) put('dash', { ...fan, t: s.wind, left: 1, r: s.width });
  }
  if (s.form === 'beam' && c.p) bodyOf(w, c.p.id).rootT = s.wind + s.delay + (s.hits + s.echoes) * s.gap;
  // (a burst that waits, and a fixed arc, stand where they were loosed)
  for (const a of r.acts) if (a.cast === q.cast && a.s === s && !a.follow && a.kind === 'burst') { a.x = c.x + Math.cos(aim + a.off) * a.ahead; a.y = c.y + Math.sin(aim + a.off) * a.ahead; }
}

/** Shots of the other side within a circle are turned back: they are this side's now. */
export function turnShots(w: World, side: Side, by: number, x: number, y: number, radius: number, aim: number): number {
  let n = 0;
  for (const a of w.rune?.acts ?? []) {
    if (a.dead || a.side === side || (a.kind !== 'shot' && a.kind !== 'wave') || dist(a.x, a.y, x, y) > radius + a.r) continue;
    const from = alive(w, a.side, a.by);
    a.aim = from ? Math.atan2(from.y - a.y, from.x - a.x) : aim;
    a.side = side; a.by = by; a.gone = 0; a.hit = []; a.flying = true; a.follow = false; a.t = 0; a.share *= 1.5;
    n++;
  }
  if (side === 'player') {
    const p = w.players.find((q) => q.id === by);
    // (and the Tower's own shots: sent back as a parry sends them. src/sim/combat.ts)
    for (const pr of w.projectiles) {
      if (pr.dead || pr.fromPlayer || pr.unblockable || dist(pr.x, pr.y, x, y) > radius + pr.radius) continue;
      const sp = Math.hypot(pr.vx, pr.vy) * 1.4, owner = w.enemies.find((e) => e.id === pr.ownerId && !e.dead);
      const back = owner ? Math.atan2(owner.y - pr.y, owner.x - pr.x) : aim;
      pr.fromPlayer = true; pr.ownerId = by; pr.parried = true; pr.homing = 0; pr.effect = ''; pr.explode = 0;
      pr.vx = Math.cos(back) * sp; pr.vy = Math.sin(back) * sp; pr.life = 1.2; pr.bounces = 0; pr.hit = [];
      if (p) pr.damage = Math.max(pr.damage, 14 * unarmedMult(p, false)) * 1.5;
      n++;
    }
  }
  if (n) say(w, 'turned', x, y, { a: n });
  return n;
}

// ------------------------------------------------------------------ a blow lands

/** The first hit of a cast takes its clash bonus and its refund: no other copy of it carries them after. */
function spend(w: World, a: RuneAct): { bonus: number; refund: number } {
  const out = { bonus: a.bonus, refund: a.refund };
  if (out.bonus || out.refund) for (const o of w.rune!.acts) if (o.cast === a.cast) { o.bonus = 0; o.refund = 0; }
  if (out.bonus || out.refund) for (const q of w.rune!.queue) if (q.cast === a.cast) { q.bonus = 0; q.refund = 0; }
  return out;
}

function strikeEnemy(w: World, a: RuneAct, e: Enemy, share: number): boolean {
  const s = a.s, n = s.n, p = w.players.find((q) => q.id === a.by && !q.dead) ?? null, m = e.fighter, boss = !!ENEMIES[e.type]?.boss;
  const due = spend(w, a);
  let dmg = s.damage * share * a.mult + due.bonus;
  let guarded = false;
  if (m?.guarding && e.stunT <= 0 && !n.feint && Math.abs(angleDiff(m.aim, Math.atan2(a.y - e.y, a.x - e.x))) < 1.25) {
    guarded = true;
    dmg *= RUNE_FEEL.guardTaken + (1 - RUNE_FEEL.guardTaken) * s.pierceGuard;
  }
  if (m && m.ward > 0) { const take = Math.min(m.ward, dmg); m.ward -= take; dmg -= take; say(w, 'ward', e.x, e.y, { a: take }); }
  if ((e.airT ?? 0) > 0) dmg *= RUNE_FEEL.launchTaken;
  const wasFirm = firm(e), hpWas = e.hp;
  const dealt = dmg > 0.5 ? hurtEnemy(w, e, dmg, p, s.crit) : 0;
  if (m) { m.struckT = 0; if (!a.light) m.press++; if (guarded) m.riposte = true; }
  if (dealt <= 0 && !guarded) { if (e.hp === hpWas && dmg > 0.5) return false; }
  if (!e.dead) {
    const broke = hitPoise(w, e, s.poise * share * (guarded ? RUNE_FEEL.guardPoise : 1) * (a.light ? 0.2 : 1), n.crack ? RUNES.crack.n.time * n.crack : 0);
    const held = (wasFirm && !broke) || guarded;
    if (!a.light && !boss) {
      // (thrown away from where it came from; a Vortex drags it in instead)
      const fromX = a.kind === 'shot' || a.kind === 'wave' ? e.x - Math.cos(a.aim) : a.x, fromY = a.kind === 'shot' || a.kind === 'wave' ? e.y - Math.sin(a.aim) : a.y;
      const d = dist(fromX, fromY, e.x, e.y) || 1, ux = (e.x - fromX) / d, uy = (e.y - fromY) / d, k = held ? RUNE_FEEL.poiseHeldKnock : 1;
      if (s.pull > 0) { e.kx -= ux * s.pull * k * Math.min(1, d / 40); e.ky -= uy * s.pull * k * Math.min(1, d / 40); }
      else { e.kx += ux * s.knock * share * k; e.ky += uy * s.knock * share * k; }
      if (m) m.lastKnock = Math.round(Math.hypot(e.kx, e.ky));
    }
    if (!hasPoise(e) && !boss) {
      // (one with no footing to speak of: a jolt simply stops him)
      const winding = e.state === 'windup' || e.state.endsWith('Wind');
      const stun = (n.stagger ? RUNES.stagger.n.stun * n.stagger : 0) + (n.lightning ? RUNES.lightning.n.jolt * n.lightning : 0) + (n.counterBreak && winding ? RUNES.counterBreak.n.stun : 0);
      if (stun > 0) e.stunT = Math.max(e.stunT, stun);
    }
    if (n.launch && !boss && (broke || e.stunT > 0)) { const t = RUNES.launch.n.time * n.launch; e.airT = Math.max(e.airT ?? 0, t); e.stunT = Math.max(e.stunT, t); say(w, 'launch', e.x, e.y); }
    if (dealt > 0) statuses(w, a, e, p, dealt, wasFirm && !broke);
  }
  if (p && dealt > 0) {
    if (s.leech > 0) healPlayer(p, dealt * s.leech);
    if (due.refund > 0) { p.strain = Math.max(0, p.strain - due.refund); p.linger = Math.min(p.linger, p.strain); say(w, 'refund', p.x, p.y, { a: due.refund }); }
  }
  say(w, guarded ? 'guarded' : 'hit', e.x, e.y, { a: dealt, color: colorOf(s), id: e.id });
  return true;
}

/** What the elements leave on a body. */
function statuses(w: World, a: RuneAct, e: Enemy, p: Player | null, dealt: number, held: boolean): void {
  const n = a.s.n, R = RUNES;
  if (n.fire) { e.burnT = Math.max(e.burnT ?? 0, R.fire.n.time); e.burnDps = Math.max(e.burnDps ?? 0, R.fire.n.dps * n.fire * a.mult); e.burnTick = e.burnTick ?? 0; if (p) e.burnBy = p.id; }
  if (n.water) { e.burnT = 0; e.burnDps = 0; }
  if (n.ice) e.chillT = Math.max(e.chillT ?? 0, R.ice.n.time * n.ice);
  if (n.earth) e.chillT = Math.max(e.chillT ?? 0, R.earth.n.time * n.earth);
  if (n.wood) { e.venomT = R.wood.n.time; e.venomDps = Math.max(e.venomDps ?? 0, R.wood.n.dps * n.wood * a.mult); if (!held) e.rootT = Math.max(e.rootT ?? 0, R.wood.n.root * n.wood); }
  if (n.metal) { e.bleedT = R.metal.n.time; e.bleedDps = Math.max(e.bleedDps ?? 0, R.metal.n.dps * n.metal * a.mult); }
  if (n.lightning && !a.light) {
    const k = R.lightning.n;
    const near = w.enemies.filter((o) => o !== e && !o.dead && !o.cart && dist(o.x, o.y, e.x, e.y) <= k.range).sort((x, y) => dist(x.x, x.y, e.x, e.y) - dist(y.x, y.y, e.x, e.y)).slice(0, k.chain * n.lightning);
    for (const o of near) { say(w, 'chain', e.x, e.y, { a: o.x, b: o.y }); hurtEnemy(w, o, dealt * k.share, p); }
  }
}

/** A technique of the other side reaches a cultivator. 'turn': it was a shot, and it was turned back. */
function strikePlayer(w: World, a: RuneAct, p: Player, share: number): 'miss' | 'turn' | 'stop' | 'hit' {
  const s = a.s, n = s.n, from = w.enemies.find((e) => e.id === a.by && !e.dead) ?? null, shot = a.kind === 'shot' || a.kind === 'wave';
  const b = bodyOf(w, p.id);
  if (shot && b.deflectT > 0) { turnShots(w, 'player', p.id, p.x, p.y, b.deflectR, p.aim); return 'turn'; }
  const due = { bonus: a.bonus }; if (a.bonus) for (const o of w.rune!.acts) if (o.cast === a.cast) o.bonus = 0;
  const res = foeBlow(w, p, from, s.damage * share * a.mult + due.bonus, { melee: !shot && a.kind !== 'beam' && a.kind !== 'zone', x: shot ? p.x - Math.cos(a.aim) * 20 : a.x, y: shot ? p.y - Math.sin(a.aim) * 20 : a.y, knock: a.light ? 0 : s.knock * 0.55 });
  if (res === 'perfect') {
    if (shot) { a.aim = from ? Math.atan2(from.y - a.y, from.x - a.x) : p.aim; a.side = 'player'; a.by = p.id; a.gone = 0; a.hit = []; a.share *= 1.5; a.mult = unarmedMult(p, false); return 'turn'; }
    if (from && a.kind !== 'zone' && a.kind !== 'beam') { breakPoise(w, from, turnedStun()); cancelBy(w, 'foe', from.id); }
    return 'stop';
  }
  if (res === 'hit') {
    // (what the elements leave on you: a chill drags at your step, a flame goes on burning)
    if (n.ice || n.earth) b.slowT = Math.max(b.slowT, 1.6);
    if (n.wood) b.slowT = Math.max(b.slowT, 0.9);
    if (n.fire) { b.burnT = 2; b.burnDps = RUNES.fire.n.dps * n.fire; }
    say(w, 'struck', p.x, p.y, { a: 1, color: colorOf(s) });
  }
  return res === 'miss' ? 'miss' : 'hit';
}
function strike(w: World, a: RuneAct, t: Tgt, share: number): 'miss' | 'turn' | 'stop' | 'hit' {
  if (t.e) return strikeEnemy(w, a, t.e, share) ? 'hit' : 'miss';
  return t.p ? strikePlayer(w, a, t.p, share) : 'miss';
}

// ------------------------------------------------------------------ what is loose in the world, one step

const landShare = (a: RuneAct): number => a.share * (a.n >= (a.kind === 'beam' ? a.s.hits : 1) ? a.s.echoShare : 1);
function leaveZone(w: World, a: RuneAct, x: number, y: number, r: number): void {
  const s = a.s;
  if (s.linger <= 0 || a.kind === 'zone') return;
  w.rune!.acts.push({ ...a, id: newId(w), kind: 'zone', x, y, r: Math.max(56, Math.min(120, r)), t: 0.5, life: s.linger, share: a.share * s.lingerShare * 0.5, follow: false, light: true, left: 1, n: 0, hit: [], bonus: 0, refund: 0, hop: 0, flying: true, dead: false });
}
/** After a landing: an echo is still to come, or it is done. */
function landed(w: World, a: RuneAct, c: ReturnType<typeof alive>): void {
  if (a.hop && c && a.n === 0) hop(w, c, a.hop);
  a.n++; a.left--;
  if (a.left <= 0) a.dead = true; else a.t = a.kind === 'beam' && a.n < a.s.hits ? a.s.gap : a.s.echoGap;
}

function stepAct(w: World, a: RuneAct, dt: number): void {
  const s = a.s, f = w.floor;
  if (a.kind === 'zone') {
    a.life -= dt; a.t -= dt;
    if (a.t <= 0) { a.t += 0.5; for (const t of targets(w, a.side)) if (dist(a.x, a.y, t.x, t.y) <= a.r + t.r) strike(w, a, t, a.share); }
    if (a.life <= 0) a.dead = true;
    return;
  }
  a.life += dt;
  const c = alive(w, a.side, a.by);
  if (a.follow && !a.flying) {
    if (!c || (c.e && c.e.stunT > 0)) { a.dead = true; return; } // (his hands were stopped: it never comes)
    a.aim = c.aim + a.off;
    a.x = c.x + Math.cos(a.aim) * a.ahead; a.y = c.y + Math.sin(a.aim) * a.ahead;
  }
  if (a.kind === 'arc' || a.kind === 'burst') {
    a.t -= dt;
    if (a.t > 0) return;
    const arc = a.kind === 'arc';
    for (const t of targets(w, a.side)) {
      const d = dist(a.x, a.y, t.x, t.y);
      if (d > a.r + t.r) continue;
      if (arc && s.width < 6 && d > t.r && Math.abs(angleDiff(a.aim, Math.atan2(t.y - a.y, t.x - a.x))) > s.width / 2 + Math.atan2(t.r, d)) continue;
      if (wallBetween(f, a.x, a.y, t.x, t.y)) continue;
      if (strike(w, a, t, landShare(a)) === 'stop') { a.dead = true; return; }
    }
    say(w, arc ? 'arc' : 'burst', a.x, a.y, { a: arc ? a.aim : a.r, b: a.r, c: s.width, color: colorOf(s), text: s.form, id: a.side === 'player' ? 1 : 0 });
    leaveZone(w, a, arc ? a.x + Math.cos(a.aim) * a.r * 0.6 : a.x, arc ? a.y + Math.sin(a.aim) * a.r * 0.6 : a.y, arc ? a.r * 0.7 : a.r * 0.8);
    landed(w, a, a.follow ? c : null);
    return;
  }
  if (a.kind === 'beam') {
    a.t -= dt;
    if (a.t > 0) return;
    let len = 0;
    while (len < s.reach && !blocked(f, a.x + Math.cos(a.aim) * (len + 8), a.y + Math.sin(a.aim) * (len + 8), 2)) len += 8;
    const ux = Math.cos(a.aim), uy = Math.sin(a.aim);
    const inLine = targets(w, a.side).map((t) => ({ t, along: (t.x - a.x) * ux + (t.y - a.y) * uy })).filter(({ t, along }) => along > -t.r && along < len + t.r && Math.abs((t.x - a.x) * -uy + (t.y - a.y) * ux) <= a.r + t.r).sort((x, y) => x.along - y.along).slice(0, 1 + a.pierce);
    let end = len;
    for (const { t, along } of inLine) { strike(w, a, t, landShare(a)); end = Math.max(0, along); }
    if (inLine.length <= a.pierce) end = len;
    say(w, 'beam', a.x, a.y, { a: a.aim, b: end, c: a.r, color: colorOf(s), id: a.side === 'player' ? 1 : 0 });
    if (a.left === 1) leaveZone(w, a, a.x + ux * end, a.y + uy * end, 70);
    landed(w, a, c);
    return;
  }
  if (a.kind === 'shot' || a.kind === 'wave') {
    if (!a.flying) {
      a.t -= dt;
      if (a.t > 0) return;
      a.flying = true; a.follow = false;
      if (a.hop && c) { hop(w, c, a.hop); a.hop = 0; }
      say(w, 'loose', a.x, a.y, { a: a.aim, color: colorOf(s), text: s.form });
    }
    const ts = targets(w, a.side);
    if (s.homing > 0) {
      const near = ts.filter((t) => !a.hit.includes(t.id) && dist(a.x, a.y, t.x, t.y) < 420).sort((x, y) => dist(a.x, a.y, x.x, x.y) - dist(a.x, a.y, y.x, y.y))[0];
      if (near) { const want = turnTo(Math.atan2(near.y - a.y, near.x - a.x), a.aim), turn = s.homing * dt; a.aim += Math.max(-turn, Math.min(turn, want)); }
    }
    const step = s.speed * dt;
    const nx = a.x + Math.cos(a.aim) * step, ny = a.y + Math.sin(a.aim) * step;
    const end = (x: number, y: number): void => {
      if (s.delay > 0 && a.n === 0) { a.kind = 'burst'; a.x = x; a.y = y; a.t = s.delay; a.r = Math.max(64, a.r * 3); a.left = 1; a.n = 0; a.follow = false; a.ahead = 0; return; }
      leaveZone(w, a, x, y, Math.max(60, a.r * 2));
      a.dead = true;
    };
    if (blocked(f, nx, ny, Math.min(a.r, 8))) { say(w, 'fizz', a.x, a.y, { color: colorOf(s) }); end(a.x, a.y); return; }
    a.x = nx; a.y = ny; a.gone += step;
    for (const t of ts) {
      if (a.hit.includes(t.id) || dist(a.x, a.y, t.x, t.y) > a.r + t.r) continue;
      if (s.delay > 0) { end(a.x, a.y); return; } // (it waits where it lands)
      const res = strike(w, a, t, a.share);
      if (res === 'turn') return;
      if (res === 'miss') continue;
      a.hit.push(t.id);
      if (res === 'stop') { a.dead = true; return; }
      if (a.kind === 'shot') { if (a.pierce > 0) a.pierce--; else { end(a.x, a.y); return; } }
    }
    if (a.gone >= s.reach) end(a.x, a.y);
    return;
  }
  // --- a dash: the caster himself is the blow
  if (!c) { a.dead = true; return; }
  if (!a.flying) { a.t -= dt; if (a.t > 0) return; a.flying = true; a.follow = false; a.aim = c.aim; say(w, 'loose', c.x, c.y, { a: a.aim, color: colorOf(s), text: 'dash' }); }
  if (c.e && c.e.stunT > 0) { a.dead = true; return; }
  const body = c.p ?? c.e!, step = s.speed * dt, ox = body.x, oy = body.y;
  moveBody(f, body, Math.cos(a.aim) * step, Math.sin(a.aim) * step, c.r);
  const went = dist(ox, oy, body.x, body.y);
  a.gone += step; a.x = body.x; a.y = body.y;
  if (c.p) { c.p.invuln = Math.max(c.p.invuln, 0.1); bodyOf(w, c.p.id).throughT = 0.1; } else if (c.e?.fighter) c.e.fighter.throughT = 0.1;
  for (const t of targets(w, a.side)) {
    if (a.hit.includes(t.id) || dist(a.x, a.y, t.x, t.y) > a.r + t.r) continue;
    const res = strike(w, a, t, a.share);
    if (res === 'miss') continue;
    a.hit.push(t.id);
    if (res === 'stop') { a.dead = true; return; }
  }
  if (a.gone >= s.reach || went < step * 0.25) {
    // (its echoes land on whomever it went through; its fan bursts where it ends)
    for (let j = 0; j < s.echoes; j++) for (const t of targets(w, a.side)) if (a.hit.includes(t.id)) strike(w, a, t, a.share * s.echoShare);
    for (let k = 0; k < s.fan; k++) w.rune!.acts.push({ ...a, id: newId(w), kind: 'burst', t: 0.08 * (k + 1), r: a.r * 1.6, share: a.share * s.fanShare, follow: false, flying: false, left: 1, n: 0, hit: [], ahead: 0, bonus: 0, refund: 0, life: 0 });
    leaveZone(w, a, a.x, a.y, 70);
    a.dead = true;
  }
}

/** Venom and bleeding, on everybody; a flame and a chill on a cultivator. */
function stepDots(w: World, dt: number): void {
  for (const e of w.enemies) {
    if (e.dead || !((e.venomT ?? 0) > 0 || (e.bleedT ?? 0) > 0)) continue;
    e.dotTick = (e.dotTick ?? 0.5) - dt;
    const tick = e.dotTick <= 0;
    if (tick) e.dotTick = 0.5;
    for (const k of ['venom', 'bleed'] as const) {
      const T = `${k}T` as const, D = `${k}Dps` as const;
      if (!((e[T] ?? 0) > 0)) continue;
      e[T] = (e[T] ?? 0) - dt;
      if (tick && !e.dead) hurtEnemy(w, e, (e[D] ?? 0) * 0.5, null);
      if ((e[T] ?? 0) <= 0) { e[T] = 0; e[D] = 0; }
    }
  }
  for (const p of w.players) {
    const b = w.rune!.of[p.id];
    if (!b || p.dead) continue;
    if (b.slowT > 0) b.slowT = Math.max(0, b.slowT - dt);
    if (b.throughT > 0) b.throughT = Math.max(0, b.throughT - dt);
    if (b.burnT > 0) {
      const before = Math.ceil(b.burnT * 2); b.burnT = Math.max(0, b.burnT - dt);
      if (Math.ceil(b.burnT * 2) < before && p.hp > 1) { const lost = Math.min(p.hp - 1, Math.max(1, Math.round(b.burnDps * 0.5))); p.hp -= lost; w.events.push({ type: 'damage', x: p.x, y: p.y, amount: lost, crit: false, toPlayer: true }); }
    }
  }
}

/** One step for every technique in the world. */
export function stepActs(w: World, dt: number): void {
  const r = w.rune;
  if (!r) return;
  runQueue(w, dt);
  for (const a of [...r.acts]) if (!a.dead) stepAct(w, a, dt);
  r.acts = r.acts.filter((a) => !a.dead);
  stepDots(w, dt);
}
