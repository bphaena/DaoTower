// THE CAMP'S FIRE (Phase 3 of the overworld, piece 5; the rules are src/sim/outlaw.ts). Two screens at one prop:
//   a BEATEN camp   every bandit of it is down: break it (as always), or keep it and be its chief
//   YOUR camp       what waits for you of the band's takings, a bed, the soldiers marching on it, and sending the band away
// No rules here: every number on it is asked of the sim.

import { OUTLAW } from '../../data/outlaw';
import { GOODS, GOOD_NAMES, type Good } from '../../data/overworld';
import { PARTIES } from '../../data/parties';
import { awakeLeft, campBeaten, campHere, canKeep, folkOf, hostAlert, lawName, mineOf, placeTitle, pricesOn } from '../../sim/sim';
import type { Action } from '../../sim/types';
import type { MenuHost } from './host';
import { menuPanel } from './panel';

const FIRE = 0xff8a2e, RED = 0xff6a5a;
const pct = (n: number): string => `${Math.round(n * 100)}%`;
const num = (n: number): string => Math.round(n).toLocaleString('en-US');
const goodsWords = (goods: Partial<Record<Good, number>>): string => GOODS.filter((g) => (goods[g] ?? 0) > 0).map((g) => `${num(goods[g]!)} ${GOOD_NAMES[g].toLowerCase()}`).join(', ');

// (what the screen remembers between frames: SEND THE BAND AWAY asks twice. A new journey empties it: resetCamp)
let armedAt = -1e9;
const ARMED_MS = 4000;
const isArmed = (): boolean => Date.now() - armedAt < ARMED_MS;
export function resetCamp() { armedAt = -1e9; }

/** What a number key does at the fire. */
export function campKey(m: MenuHost, n: number): Action | null {
  const w = m.world;
  if (!campHere(w)) return n === 1 ? { type: 'camp', what: 'break' } : n === 2 ? { type: 'camp', what: 'keep' } : null;
  if (n === 1) return { type: 'camp', what: 'take' };
  if (n === 2) return { type: 'camp', what: 'sleep' };
  if (n === 3) { if (!isArmed()) { armedAt = Date.now(); return null; } armedAt = -1e9; return { type: 'camp', what: 'leave' }; }
  return null;
}

export function drawCampMenu(m: MenuHost) {
  const u = m.hud, w = m.world, o = w.overworld, n = w.loc.kind === 'overworld' ? o.nodes[w.loc.nodeId] : undefined, camp = n?.camp;
  if (!n || !camp) { menuPanel(m, 'A COLD FIRE', 0x8a8a9a, 520, 150, 'Nobody camps here any more.'); return; }
  const own = campHere(w);
  if (!own) {
    // ---------------------------------------------------------------- a beaten camp: break it, or keep it
    armedAt = -1e9;
    const beaten = campBeaten(w), can = beaten && canKeep(w), stays = Math.max(OUTLAW.least, Math.round(camp.size * OUTLAW.yield));
    const { X, Y } = menuPanel(m, camp.name ? camp.name.toUpperCase() : 'THE CAMP\'S FIRE', FIRE, 800, 430, beaten ? 'Every bandit of it is beaten. What becomes of it is yours to say.' : 'Its band still stands.');
    if (u.button(X + 60, Y + 84, 680, 46, '[1] BREAK IT', beaten, 0xffd23e)) m.actions.push({ type: 'camp', what: 'break' });
    u.fit(640, Y + 146, 'Its loot and its chest are yours, its band is gone from the world, and the chronicle says who did it.', 12, '#e8e0f0', 720, 0.5, 0.5);
    if (u.button(X + 60, Y + 184, 680, 46, can ? '[2] KEEP IT: BE ITS CHIEF' : canKeep(w) ? '[2] keep it' : '[2] you are chief of a camp in this world already', can, FIRE)) m.actions.push({ type: 'camp', what: 'keep' });
    const lines = [
      `About ${num(stays)} of the band yield to you and stay. They lie in wait on their road as before.`,
      `${pct(OUTLAW.share)} of what they take waits for you at this fire. All of it is on your head with whoever they rob.`,
      'The fire keeps a bed for you. One camp in a world: yours, and your house\'s after you.',
      'Settlements storm camps. Their soldiers march here: meet them at the fire, or the camp is cleared.',
    ];
    lines.forEach((t, i) => u.fit(640, Y + 250 + i * 22, t, 12, i === 3 ? '#ff9a7a' : '#e8e0f0', 720, 0.5, 0.5));
    u.fit(640, Y + 356, `Break it for all its loot. Keep it for ${pct(OUTLAW.share)} of its chest now, and your share of all it takes after.`, 12, '#a8a0b8', 720, 0.5, 0.5);
    return;
  }
  // ------------------------------------------------------------------ your camp
  const at = folkOf(own), road = own.watch !== undefined ? placeTitle(o, own.watch) : null;
  const { X, Y } = menuPanel(m, own.name ? `${own.name.toUpperCase()}, YOURS` : 'YOUR CAMP', FIRE, 800, 500, `A band of about ${num(own.size)}: ${at} sit at the fire${road ? `, the rest lie in wait on the road to ${road}` : ''}.`);
  let y = Y + 78;
  // soldiers on their way: said first, in red
  const h = hostAlert(o), coming = h && !h.s && h.node === n.id ? h : null;
  if (coming) {
    const d = Math.max(1, Math.ceil(coming.days));
    u.rect(X + 40, y, 720, 52, 0x3a1418); u.frame(X + 40, y, 720, 52, RED, 2);
    u.fit(640, y + 17, coming.out ? `THE SOLDIERS OF ${coming.by.toUpperCase()} MARCH ON IT: AT THE FIRE IN ${d} DAY${d === 1 ? '' : 'S'}` : `SOLDIERS MUSTER IN ${coming.by.toUpperCase()} AGAINST IT: AT THE FIRE IN ${d} DAY${d === 1 ? '' : 'S'}`, 14, '#ff9a8a', 700, 0.5, 0.5);
    u.fit(640, y + 38, 'Be here on their day and you fight them with the band at the fire. If you are away, the camp is cleared.', 11, '#ffffff', 700, 0.5, 0.5);
    y += 64;
  }
  const mine = mineOf(own), words = [goodsWords(mine.goods), mine.gems > 0 ? `${num(mine.gems)} gems` : ''].filter(Boolean).join(', ');
  if (u.button(X + 60, y, 680, 44, mine.any ? `[1] TAKE YOUR SHARE: ${words}` : '[1] no share waits for you yet', mine.any, 0x7fe0a0)) m.actions.push({ type: 'camp', what: 'take' });
  u.fit(640, y + 60, `Your share is ${pct(OUTLAW.share)} of what the band takes on its road. What you leave lying is drunk away, ${pct(PARTIES.band.spend)} a season.`, 12, '#e8e0f0', 720, 0.5, 0.5);
  y += 84;
  const tired = awakeLeft(w) <= 0;
  if (u.button(X + 60, y, 680, 44, tired ? '[2] SLEEP HERE  (your fire: free)' : '[2] you are not tired yet', tired && !w.battle, 0xb890e0)) m.actions.push({ type: 'camp', what: 'sleep' });
  u.fit(640, y + 60, 'The fire you last slept at is where you wake after a death.', 12, '#a8a0b8', 720, 0.5, 0.5);
  y += 90;
  // what it has cost so far: the prices on your head (any of them, however earned)
  const prices = pricesOn(o);
  u.fit(640, y, prices.length ? `ON YOUR HEAD: ${prices.map((x) => `${lawName(o, x.by)}, ${num(x.gems)} gems`).join('; ')}` : 'Nobody has a price on your head.', 13, prices.length ? '#ff9a7a' : '#8affc8', 720, 0.5, 0.5);
  u.fit(640, y + 20, `What the band takes is on your head with whoever it robs: ${pct(OUTLAW.blame)} of its worth. Paid at a Town Hall of theirs.`, 12, '#a8a0b8', 720, 0.5, 0.5);
  y += 46;
  const armed = isArmed();
  if (u.button(X + 60, y, 680, 40, armed ? '[3] PRESS AGAIN: the camp will be no more' : '[3] SEND THE BAND AWAY', !own.siege && !w.battle, armed ? RED : 0x8a8a9a)) {
    if (!armed) armedAt = Date.now(); else { armedAt = -1e9; m.actions.push({ type: 'camp', what: 'leave' }); }
  }
  u.fit(640, y + 54, 'The camp is no more, and the road it watched is open. What waits for you here is lost with it: take it first.', 11, '#a8a0b8', 720, 0.5, 0.5);
}
