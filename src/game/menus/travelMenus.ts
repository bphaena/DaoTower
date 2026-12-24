// The menus of travel (Phase 1 of the overworld, piece 4). The rules: src/sim/travel.ts.

import { bedOf, bedPrice, nightLeft, dateWords, daysWords, placeLines, placeTitle, placeDef, placeWords, ridesFrom, ridesShut, tripTo, waystoneTo } from '../../sim/sim';
import { wrapText } from '../wrap';
import type { MenuHost } from './host';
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

/** A road's gate: where the road leads, what you know of that place, how long the walk is, and the step onto it. */
export function drawRoadMenu(m: MenuHost) {
  const u = m.hud, w = m.world, gate = w.floor.props.find((q) => q.id === m.me.menu?.propId), to = gate?.to;
  if (to === undefined) return;
  const trip = tripTo(w, to), lines = placeLines(w, to).slice(1), PW = 720, PH = 400;
  const { X, Y } = menuPanel(m, 'THE ROAD', 0xd8bc80, PW, PH);
  u.fit(640, Y + 58, `to ${placeTitle(w.overworld, to)}`, 18, '#ffffff', PW - 60, 0.5, 0.5);
  let y = Y + 84;
  for (const line of lines) {
    const tall = Math.ceil(wrapText(line, (PW - 80) / (12 * 0.6)).length * 12 * 1.25);
    if (y + tall > Y + PH - 150) { u.text(X + 40, y, '…', 12, '#9a8ab0'); break; }
    u.wrapped(X + 40, y, PW - 80, line, 12, '#e8e0f0');
    y += tall + 6;
  }
  if (!trip) return;
  const quick = trip.days < trip.road;
  u.fit(640, Y + PH - 128, `${daysWords(trip.days)} on foot${quick ? ` (${daysWords(trip.road)} by the signpost: your boots are quick)` : ''}. You would arrive on ${dateWords(w.overworld.day + trip.days)}.`, 13, '#ffd23e', PW - 60, 0.5, 0.5);
  if (u.button(X + 100, Y + PH - 106, PW - 200, 46, '[1] Set out', true, 0xd8bc80)) m.actions.push({ type: 'travel', to });
  u.text(640, Y + PH - 42, 'The world does not wait while you walk.', 12, '#a8a0b8', 0.5, 0.5);
}

/** A carriage post: the towns and cities a carriage will take you to, the days and the price of each. */
export function drawCarriageMenu(m: MenuHost) {
  const u = m.hud, w = m.world, o = w.overworld, rides = ridesFrom(w), shut = ridesShut(w), PW = 860, ROW = 50;
  const PH = 196 + Math.max(1, rides.length) * ROW;
  const { X, Y } = menuPanel(m, 'THE CARRIAGE POST', 0xe8d09a, PW, PH, 'A ride to another town or city');
  u.text(X + PW - 40, Y + 58, `You have ${m.me.gems} gems`, 13, '#ffd23e', 1, 0.5);
  let y = Y + 84;
  if (!rides.length) u.fit(640, y + ROW / 2, 'No carriage leaves from here now.', 15, '#c8c0d8', PW - 80, 0.5, 0.5);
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
  const { X, Y } = menuPanel(m, 'THE INN', 0xe0b0ff, 680, 300, 'A bed for the night');
  const price = bedPrice(w); // (a bed follows the price of food here)
  if (u.button(X + 80, Y + 86, 520, 46, `[1] Sleep until morning — ${price} gems`, m.me.gems >= price, 0xe0b0ff)) m.actions.push({ type: 'sleep' });
  u.fit(640, Y + 156, `You wake fully healed on ${dateWords(o.day + nightLeft(w))}.`, 13, '#e8e0f0', 620, 0.5, 0.5);
  u.fit(640, Y + 182, 'The last bed you slept in is where you wake after a death.', 13, '#e8e0f0', 620, 0.5, 0.5);
  u.fit(640, Y + 216, bedOf(w) === here ? 'You wake here as it is.' : `As it is you would wake in ${placeTitle(o, bedOf(w))}${bedOf(w) === o.home ? ', your home' : ''}.`, 12, '#a8a0b8', 620, 0.5, 0.5);
}
