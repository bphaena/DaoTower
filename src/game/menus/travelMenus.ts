// The menus of travel (Phase 1 of the overworld, piece 4). The rules: src/sim/travel.ts.

import { KITCHEN } from '../../data/farming';
import { THINGS, useText } from '../../data/recipes';
import { ROAD } from '../../data/roads';
import { askedOf, awakeLeft, barred, canWait, cookFee, dishPrice, dishesLeft, bedOf, bedPrice, fightersOf, loaded, metParty, metWords, nightLeft, dateWords, daysWords, placeLines, placeTitle, placeDef, placeWords, ridesFrom, ridesShut, standing, tripTo, wantedHere, waystoneTo } from '../../sim/sim';
import type { Action } from '../../sim/types';
import { wrapText } from '../wrap';
import type { MenuHost } from './host';
import { cookRows } from './householdMenus';
import { menuPanel } from './panel';

/** The waystone: one step to the Tower, or back home. */
export function drawWaystoneMenu(m: MenuHost) {
  const u = m.hud, w = m.world, to = waystoneTo(w);
  if (to === null) return;
  const home = to === w.overworld.home;
  const { X, Y } = menuPanel(m, 'THE WAYSTONE', 0x7ad8ff, 640, 250, home ? 'It hums with the road home' : 'It hums with the Tower');
  if (u.button(X + 60, Y + 84, 520, 46, home ? `[1] Step through to your home, ${placeDef(w.overworld, to).title}` : '[1] Step through to the TOWER', true, 0x7ad8ff)) m.actions.push({ type: 'waystone' });
  u.text(640, Y + 176, 'No time passes. This stone is here for testing:\nthe Tower can also be reached by road.', 13, '#a8c8e0', 0.5, 0.5);
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const num = (n: number): string => Math.round(n).toLocaleString('en-US');

/** The number keys at a road's gate. In a place: 1 set out, 2 lie in wait beside it, 3 walk and stop for whoever you pass. On a road: 1 walk on (or pay, where they bar the way), 2 fight. */
export function roadGateKey(m: MenuHost, n: number): Action | null {
  const w = m.world, to = w.floor.props.find((q) => q.id === m.me.menu?.propId)?.to;
  if (to === undefined) return null;
  if (w.loc.kind === 'road') {
    if (to === w.loc.to && barred(w)) return n === 1 ? { type: 'meetChoice', pay: true } : n === 2 ? { type: 'meetChoice', pay: false } : null;
    return n === 1 ? { type: 'travel', to } : null;
  }
  // (on the land a road is walked on your own feet: its signpost offers the one thing, to watch it)
  if (w.floor.land) return n === 1 && canWait(w, to) ? { type: 'lieInWait', to } : null;
  return n === 1 ? { type: 'travel', to } : n === 2 && canWait(w, to) ? { type: 'lieInWait', to } : n === 3 && tripTo(w, to) ? { type: 'travel', to, watch: true } : null;
}

/** What is asked of you on a road, and the two answers: on the screen of the meeting, and again at the gate they bar. */
function askRows(m: MenuHost, X: number, y: number, PW: number): void {
  const u = m.hud, w = m.world, o = w.overworld, meet = w.floor.meet, p = metParty(w);
  if (!meet || !p) return;
  const asked = askedOf(w), toll = meet.ask === 'toll', can = toll || m.me.gems >= asked;
  u.fit(640, y, toll ? `They ask a toll of ${num(asked)} gems${w.players.length > 1 ? ' of the party' : ''}: a fifth of the gems you carry, ${ROAD.toll.least} at the least.` : `They ask the price on your head: ${num(asked)} gems.`, 14, '#ffd23e', PW - 60, 0.5, 0.5);
  if (u.button(X + 60, y + 22, PW - 120, 44, asked > 0 ? `[1] Pay ${num(asked)} gems` : '[1] Show them an empty purse', can, 0xffd23e)) m.actions.push({ type: 'meetChoice', pay: true });
  if (u.button(X + 60, y + 74, PW - 120, 44, '[2] Draw steel', true, 0xff6a5a)) m.actions.push({ type: 'meetChoice', pay: false });
  u.fit(640, y + 136, toll ? 'Paid, they stand aside. The way back is never barred.' : `Paid, that law has no more quarrel with you. Whoever of them lives to tell of a fight adds to the price.`, 12, '#a8a0b8', PW - 60, 0.5, 0.5, 9);
  if (!can) u.fit(640, y + 156, `You carry ${num(m.me.gems)} gems.`, 12, '#ff9a7a', PW - 60, 0.5, 0.5);
  void o;
}

/** A road's gate: where the road leads, what you know of that place, how long the walk is, and the step onto it. */
export function drawRoadMenu(m: MenuHost) {
  const u = m.hud, w = m.world, o = w.overworld, gate = w.floor.props.find((q) => q.id === m.me.menu?.propId), to = gate?.to;
  if (to === undefined) return;
  // ---- on a road's own map: on, or back
  if (w.loc.kind === 'road') {
    const on = to === w.loc.to, days = on ? w.loc.left : w.loc.back, PW = 720, bars = on && barred(w), PH = bars ? 330 : 250;
    const { X, Y } = menuPanel(m, on ? 'THE ROAD ON' : 'THE ROAD BACK', 0xd8bc80, PW, PH);
    u.fit(640, Y + 58, `to ${placeTitle(o, to)}`, 18, '#ffffff', PW - 60, 0.5, 0.5);
    if (bars) { u.fit(640, Y + 92, 'They bar the way on.', 14, '#ff9a7a', PW - 60, 0.5, 0.5); askRows(m, X, Y + 122, PW); return; }
    u.fit(640, Y + 96, days > 0 ? `${cap(aboutDays(days))} more on foot. You would arrive on ${dateWords(o.day + days)}.` : 'It is only a few steps.', 13, '#ffd23e', PW - 60, 0.5, 0.5);
    if (u.button(X + 100, Y + 122, PW - 200, 46, on ? '[1] Walk on' : '[1] Walk back', true, 0xd8bc80)) m.actions.push({ type: 'travel', to });
    u.fit(640, Y + 192, 'What happened here is known when you leave: who fell, what was taken, and who lived to tell of it.', 12, '#a8a0b8', PW - 60, 0.5, 0.5, 9);
    return;
  }
  if (w.floor.land) { drawSignpost(m, to); return; }
  const trip = tripTo(w, to), lines = placeLines(w, to).slice(1), PW = 720, PH = 456;
  const { X, Y } = menuPanel(m, 'THE ROAD', 0xd8bc80, PW, PH);
  u.fit(640, Y + 58, `to ${placeTitle(w.overworld, to)}`, 18, '#ffffff', PW - 60, 0.5, 0.5);
  let y = Y + 84;
  for (const line of lines) {
    const tall = Math.ceil(wrapText(line, (PW - 80) / (12 * 0.6)).length * 12 * 1.25);
    if (y + tall > Y + PH - 206) { u.text(X + 40, y, '…', 12, '#9a8ab0'); break; }
    u.wrapped(X + 40, y, PW - 80, line, 12, '#e8e0f0');
    y += tall + 6;
  }
  if (!trip) return;
  const quick = trip.days < trip.road;
  u.fit(640, Y + PH - 197, `${daysWords(trip.days)} on foot${quick ? ` (${daysWords(trip.road)} by the signpost: your boots are quick)` : ''}.`, 13, '#ffd23e', PW - 60, 0.5, 0.5);
  u.fit(640, Y + PH - 178, `You would arrive on ${dateWords(w.overworld.day + trip.days)}.`, 13, '#ffd23e', PW - 60, 0.5, 0.5);
  if (u.button(X + 100, Y + PH - 162, PW - 200, 46, '[1] Set out', true, 0xd8bc80)) m.actions.push({ type: 'travel', to });
  // (Phase 3, piece 2: the road is a place where things happen)
  const half = (PW - 200 - 12) / 2;
  if (u.button(X + 100, Y + PH - 108, half, 38, `[2] Lie in wait here (${daysWords(ROAD.waitMost)})`, canWait(w, to), 0xc8a070)) m.actions.push({ type: 'lieInWait', to });
  if (u.button(X + 112 + half, Y + PH - 108, half, 38, '[3] Walk, and stop who I pass', true, 0xc8a070)) m.actions.push({ type: 'travel', to, watch: true });
  u.fit(640, Y + PH - 54, 'The world does not wait while you walk. A walk is stopped only by somebody who stops you.', 12, '#a8a0b8', PW - 60, 0.5, 0.5, 9);
}

/**
 * ON THE LAND (the continuous world, archive N145): a road's signpost. Where the road leads, what you know of that
 * place and who has passed, and WATCH THE ROAD. There is no "set out": the road is walked on your own feet, out
 * through the gate.
 */
function drawSignpost(m: MenuHost, to: number) {
  const u = m.hud, w = m.world, trip = tripTo(w, to), lines = placeLines(w, to).slice(1), PW = 720, PH = 430;
  const { X, Y } = menuPanel(m, 'THE SIGNPOST', 0xd8bc80, PW, PH);
  u.fit(640, Y + 58, `the road to ${placeTitle(w.overworld, to)}`, 18, '#ffffff', PW - 60, 0.5, 0.5);
  let y = Y + 84;
  for (const line of lines) {
    const tall = Math.ceil(wrapText(line, (PW - 80) / (12 * 0.6)).length * 12 * 1.25);
    if (y + tall > Y + PH - 170) { u.text(X + 40, y, '…', 12, '#9a8ab0'); break; }
    u.wrapped(X + 40, y, PW - 80, line, 12, '#e8e0f0');
    y += tall + 6;
  }
  if (trip) u.fit(640, Y + PH - 152, `${cap(daysWords(trip.road))} for a loaded cart.`, 13, '#ffd23e', PW - 60, 0.5, 0.5);
  u.fit(640, Y + PH - 134, 'On your own feet it is a short walk: out through the gate, and along the road.', 13, '#ffd23e', PW - 60, 0.5, 0.5);
  if (u.button(X + 100, Y + PH - 116, PW - 200, 46, `[1] WATCH THE ROAD (${daysWords(ROAD.waitMost)} at most)`, canWait(w, to), 0xc8a070)) m.actions.push({ type: 'lieInWait', to });
  u.fit(640, Y + PH - 50, 'You wait beside the road, and the days run, until somebody is about to come by.', 12, '#a8a0b8', PW - 60, 0.5, 0.5, 9);
}

/** Stopped on a road: who stands in it, what they ask, and the two answers. (No prop: it stays until it is answered or walked away from.) */
export function drawMeetMenu(m: MenuHost) {
  const u = m.hud, w = m.world, o = w.overworld, p = metParty(w), meet = w.floor.meet;
  if (!p || !meet?.ask || !barred(w)) { m.actions.push({ type: 'closeMenu' }); return; }
  const PW = 720, PH = 330, n = standing(w);
  const { X, Y } = menuPanel(m, 'STOPPED ON THE ROAD', 0xff9a7a, PW, PH);
  u.fit(640, Y + 58, metWords(o, p, (id) => placeTitle(o, id)), 17, '#ffffff', PW - 60, 0.5, 0.5);
  u.fit(640, Y + 86, `${n} of them stand${n === 1 ? 's' : ''} in the road.`.replace('1 of them stands', 'One of them stands'), 13, '#e8e0f0', PW - 60, 0.5, 0.5);
  askRows(m, X, Y + 116, PW);
}

/** Lying in wait, somebody comes: whose they are, their wagons and their guards, and whether to stop them. */
export function drawWaitMenu(m: MenuHost) {
  const u = m.hud, w = m.world, o = w.overworld, p = (o.parties ?? []).find((x) => x.id === w.wait?.party);
  if (!p || !w.wait) { m.actions.push({ type: 'closeMenu' }); return; }
  const PW = 720, PH = 320, f = fightersOf(o, p), left = Math.max(0, w.wait.until - o.day);
  const { X, Y } = menuPanel(m, 'SOMEBODY COMES', 0xd8bc80, PW, PH, `${dateWords(o.day)}, beside the road to ${placeTitle(o, w.wait.to)}`);
  u.fit(640, Y + 92, metWords(o, p, (id) => placeTitle(o, id)), 17, '#ffffff', PW - 60, 0.5, 0.5);
  u.fit(640, Y + 120, `${f ? `${f.n} walk with it${f.lead ? ', one of them its captain' : ''}` : 'Nobody walks with it'}. ${loaded(p) ? 'It carries a load.' : 'It carries nothing.'}`, 13, '#e8e0f0', PW - 60, 0.5, 0.5);
  if (u.button(X + 60, Y + 144, PW - 120, 44, '[1] Step into the road and stop them', true, 0xff9a7a)) m.actions.push({ type: 'waitChoice', stop: true });
  if (u.button(X + 60, Y + 196, PW - 120, 44, left > 0.05 ? `[2] Let them pass, and wait on (${aboutDays(left)} more)` : '[2] Let them pass', true, 0xd8bc80)) m.actions.push({ type: 'waitChoice', stop: false });
  u.fit(640, Y + 262, 'Stopped, they stand and wait: nobody fights until steel is drawn or a hand is laid on what they guard.', 12, '#a8a0b8', PW - 60, 0.5, 0.5, 9);
}
/** The number keys of those two screens. */
export const meetKey = (n: number): Action | null => (n === 1 ? { type: 'meetChoice', pay: true } : n === 2 ? { type: 'meetChoice', pay: false } : null);
export const waitKey = (n: number): Action | null => (n === 1 ? { type: 'waitChoice', stop: true } : n === 2 ? { type: 'waitChoice', stop: false } : null);
/** Part of a day, in words. */
function aboutDays(d: number): string { return d < 0.75 ? 'half a day' : d < 1.25 ? '1 day' : `${Math.round(d * 2) / 2} days`; }

/** A carriage post: the towns and cities a carriage will take you to, the days and the price of each. */
export function drawCarriageMenu(m: MenuHost) {
  const u = m.hud, w = m.world, o = w.overworld, rides = ridesFrom(w), shut = ridesShut(w), PW = 860, ROW = 50;
  const PH = 196 + Math.max(1, rides.length) * ROW;
  const { X, Y } = menuPanel(m, 'THE CARRIAGE POST', 0xe8d09a, PW, PH, 'A ride to another town or city');
  u.text(X + PW - 40, Y + 58, `You have ${m.me.gems} gems`, 13, '#ffd23e', 1, 0.5);
  let y = Y + 84;
  if (!rides.length) u.fit(640, y + ROW / 2, wantedHere(w) ? `No carriage here carries you: there is a price of ${num(wantedHere(w))} gems on your head. It is paid at the Town Hall.` : 'No carriage leaves from here now.', 15, wantedHere(w) ? '#ff9a7a' : '#c8c0d8', PW - 80, 0.5, 0.5);
  rides.forEach((r, i) => {
    const can = m.me.gems >= r.price;
    if (u.button(X + 40, y, PW - 80, ROW - 8, '', can, 0xe8d09a)) m.actions.push({ type: 'ride', to: r.to });
    u.fit(X + 56, y + (ROW - 8) / 2, `[${i + 1}] ${placeTitle(o, r.to)}, ${placeWords(o, r.to)}`, 14, can ? '#ffffff' : '#777788', PW - 80 - 330, 0, 0.5);
    u.fit(X + PW - 56, y + (ROW - 8) / 2, `${daysWords(r.days)} (${r.foot} on foot)  ·  ${r.price} gems`, 13, can ? '#ffd23e' : '#8a6a6a', 300, 1, 0.5);
    y += ROW;
  });
  y = Y + PH - 100;
  u.fit(640, y, 'The whole party rides. The world does not wait while you ride.', 12, '#e8e0f0', PW - 80, 0.5, 0.5);
  u.fit(640, y + 22, shut ? `A carriage does not cross a border at war: ${shut === 1 ? '1 town is' : `${shut} towns are`} out of reach from here.` : 'A carriage does not cross a border at war.', 12, '#a8a0b8', PW - 80, 0.5, 0.5);
  if (rides.length) u.fit(640, y + 44, `The soonest you would arrive: ${dateWords(o.day + rides[0].days)}.`, 12, '#a8a0b8', PW - 80, 0.5, 0.5);
}

/** An inn: a bed for the night. */
export function drawInnMenu(m: MenuHost) {
  const u = m.hud, w = m.world, o = w.overworld, here = w.loc.kind === 'overworld' ? w.loc.nodeId : -1;
  const { X, Y } = menuPanel(m, 'THE INN', 0xe0b0ff, 760, 640, `A bed for the night, and a kitchen. You have ${m.me.gems} gems.`);
  const price = bedPrice(w), wait = awakeLeft(w); // (a bed follows the price of food here)
  if (u.button(X + 80, Y + 76, 600, 44, `[1] Sleep until morning — ${price} gems`, m.me.gems >= price && wait <= 0, 0xe0b0ff)) m.actions.push({ type: 'sleep' });
  u.fit(640, Y + 138, wait > 0 ? 'You are not tired yet: you lie down again only after half a day awake.' : `You wake fully healed on ${dateWords(o.day + nightLeft(w))}.`, 13, wait > 0 ? '#ff9a7a' : '#e8e0f0', 700, 0.5, 0.5);
  u.fit(640, Y + 160, 'The last bed you slept in is where you wake after a death.', 12, '#a8a0b8', 700, 0.5, 0.5);
  u.fit(640, Y + 180, bedOf(w) === here ? 'You wake here as it is.' : `As it is you would wake in ${placeTitle(o, bedOf(w))}${bedOf(w) === o.home ? ', your home' : ''}.`, 12, '#a8a0b8', 700, 0.5, 0.5);
  // THE KITCHEN (Phase 2, piece 4): dishes made of the place's own food, at its price; or it cooks what you bring, for a fee
  const left = dishesLeft(w);
  u.text(640, Y + 216, `THE KITCHEN: ${left ? `${left} more dish${left > 1 ? 'es' : ''} today` : 'nothing more today'}`, 15, '#e8c070', 0.5, 0.5);
  Object.keys(KITCHEN.dish).forEach((id, i) => {
    const cost = dishPrice(w, id), y = Y + 236 + i * 60;
    if (u.button(X + 80, y, 600, 36, `[${2 + i}] Buy ${THINGS[id].name} — ${cost} gems`, left > 0 && m.me.gems >= cost, 0xe8c070)) m.actions.push({ type: 'buyDish', id });
    u.fit(640, y + 47, `${THINGS[id].name}: ${useText(id)}.`, 11, '#c8b8e0', 600, 0.5, 0.5);
  });
  u.text(640, Y + 372, 'Or bring the makings, and the kitchen cooks them for you:', 13, '#e8e0f0', 0.5, 0.5);
  cookRows(m, X + 80, Y + 392, 600, cookFee(w), 2 + Object.keys(KITCHEN.dish).length);
}
