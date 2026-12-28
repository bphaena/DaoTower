// Using things: what E would do, menus, chests, picking things up, and every action a menu can ask for
// (the healer, shop, smith, storage, furnace, your house, the stele, the altar, the world gate).

import { AREAS } from '../data/areas';
import { DROPS, PLAYER, SPARES, TILE, TOWN } from '../data/balance';
import { FURNITURE, HOUSE } from '../data/house';
import { GEAR_TUNING } from '../data/weapons';

import { dist, dropGems, dropItem, healPlayer, newId, rngOf, spawnPickup } from './core';
import { WAY_DOWN } from '../data/balance';
import { floorLeft } from './areas';
import { askerOf, drawSteel, payAsked } from './roads';
import { takeLoad } from './carts';
import { canWait, daysWords, learnPlace, lieInWait, ride, travel, tripTo, useWaystone, waystoneTo } from './travel';
import { ledgerShut, payPrice } from './wanted';
import { hostAlert, launchHost } from './battle';
import { wikiLife } from './wiki';
import { towerBars } from './towerlaw';
import { campHere, canKeep, giveUpCamp, keepCamp, mineOf, takeMine } from './outlaw';
import { breakCamp, campBeaten, wildLevel } from './wild';
import { placeTitle } from './nodes';
import { awakeLeft, ownHallHere, sleep } from './rest';
import { CROPS, aboutDays } from '../data/farming';
import { buyDish, cookFee, harvest, larderMove, pieceGone, plant, plotAt, plotView, storageCap, yieldOf } from './farming';
import { shopPrice, shopStock } from './shops';
import { ECON, GOODS_OF } from '../data/economy';
import { GOOD_NAMES } from '../data/overworld';
import { buildOwn, buyDeed, collect, giveGoods, hallAt, raiseHall, stallMove, waiting } from './buildings';
import { barterLoot, bedPrice, boardOf, buyGood, buyWare, counterAt, hasMarket, sellGood, sellLoot, serviceMult } from './market';
import { craft, craftable, goesInto, recipeOf } from './crafting';
import { materialNote } from './materials';
import { gatherNode } from './gather';
import { keeperName, smithMarkup } from './hideout';
import { TRIAL } from '../data/trials';
import { RARITY_MAX } from '../data/rarities';
import { trialLabel, useTrialProp } from './trials';
import { takeKept } from './hire';
import { answerClaim, buyCharter, collectDue, dueOf, foundHere, grantsCharter, setOrder, siteHere, stewardOf, swearTo } from './founding';
import { lootCap, lootLuck, setCheat } from './testrules';
import { addToPack, takeBundle } from './inventory';
import { THINGS } from '../data/recipes';
import { armorName, effectiveStats, equip, gearName, giveGear, isArmor, levelLuck, rarityCap, refreshMaxHp, rollItem, wear } from './gear';
import { center, portalOf, tileAt, tileAtWorld, tileHeight } from './map';
import { T_FLOOR, T_SOLID, type Action, type Gear, type Item, type Pickup, type Player, type Prop, type World } from './types';
import { allSegmentsCleared, ascend, canGoDown, cleanLook, gateFloor, goDown, enterHouse, enterPlace, enterTower, homeFromLand, imprint, leaveHouse, leaveTower, rebirth, revisit, segmentAt, toHeaven } from './world';
import { ensureParts, feedMaterial, feedSpare, offerFor, rollSpin, settleSpin, spinCost, takeSpin } from './machine';
import { addSpare, sparesFull } from './spares';
import { extractPart, fitPart, floorPurity, forgePart, scrapPart, smelt, visitSmith } from './smithing';
import { pow } from './steady';
import { hereFloor } from './here';
import { ROOMS } from '../data/rooms';
import { enterRoom, entryLabel, leaveRoom } from './rooms';
import { meetWho, speakTarget } from './presence';
import { say } from './dialogue';

// ---------------------------------------------------------------- using things

/** `note` is a second, smaller line under the prompt: what the thing is for, or what you would be leaving (owner, 2026-12-21). */
export interface InteractTarget { prop?: Prop; pickupId?: number; party?: number; who?: string; spot?: { tx: number; ty: number }; label: string; note?: string; note2?: string } // note2: a third line, smaller (a gathering spot: what the thing is as a material)

/** What is the player standing next to that E would use? Also used by the screen to show the prompt. */
export function interactTarget(w: World, p: Player): InteractTarget | null {
  let best: InteractTarget | null = null, bd = Infinity;
  for (const q of w.pickups) {
    if ((q.kind !== 'gear' && q.kind !== 'armor') || q.dead) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < 44 && d < bd) {
      bd = d;
      if (q.armor) {
        const old = p[q.armor.slot];
        best = { pickupId: q.id, label: old ? `swap your ${armorName(old)} for the ${armorName(q.armor)}` : `put on the ${armorName(q.armor)}` };
      } else {
        const name = gearName(q.gear!);
        // both hands full (owner, 2026-12-21): E puts it in the pack, holding E swaps it into your hand
        best = !p.weapon ? { pickupId: q.id, label: `take the ${name}` }
          : !p.offhand ? { pickupId: q.id, label: `pick up the ${name} (your ${gearName(p.weapon)} goes to the second slot)` }
          : sparesFull(p) ? { pickupId: q.id, label: `HOLD to swap your ${gearName(p.weapon)} for the ${name}`, note: `your pack is full of spare weapons (${p.spares.length} of ${SPARES.max})` }
          : { pickupId: q.id, label: `put the ${name} in your pack`, note: `hold E to swap it with your ${gearName(p.weapon)} instead` };
      }
    }
  }
  const labels: Partial<Record<Prop['kind'], string>> = {
    furnace: 'use the REFINING FURNACE', healer: 'see the HEALER', shop: 'browse the SHOP', smith: 'see the BLACKSMITH', storage: 'open your STORAGE',
    stele: 'read the STELE OF INCARNATIONS', worldGate: 'step up to the WORLD GATE', altar: 'kneel at the ALTAR OF THE TRUE FORM',
    inn: 'the INN: a bed for the night', carriage: 'hire a CARRIAGE', board: 'the MARKET: buy and sell goods', stake: 'open ground: FOUND A SETTLEMENT here', home: 'go into YOUR HOUSE', door: 'go outside', mirror: 'look in the MIRROR',
    waystone: waystoneTo(w) === w.overworld.home ? 'the WAYSTONE: step through to your HOME' : 'the WAYSTONE: step through to the TOWER',
  };
  const done = w.run.ascended;
  // in your house: the tile you are facing
  const faceX = Math.floor((p.x + Math.cos(p.aim) * 46) / TILE), faceY = Math.floor((p.y + Math.sin(p.aim) * 46) / TILE);
  for (const q of w.floor.props) {
    const d = dist(p.x, p.y, q.x, q.y) - 20;
    if (d > PLAYER.interactRadius || d >= bd) continue;
    // (on the land: a place's things are dealt with from its own ground, where every rule knows which place it is)
    if (q.node !== undefined && !(w.loc.kind === 'overworld' && w.loc.nodeId === q.node)) continue;
    if (q.kind === 'furniture') {
      // only the piece you face (or stand on), so furniture can be put side by side
      const qx = Math.floor(q.x / TILE), qy = Math.floor(q.y / TILE);
      if (!(qx === faceX && qy === faceY) && !(qx === Math.floor(p.x / TILE) && qy === Math.floor(p.y / TILE))) continue;
    }
    let label = labels[q.kind], note: string | undefined, note2: string | undefined;
    if (q.kind === 'portal' && q.open) {
      label = !w.floor.def.final ? 'climb to the NEXT FLOOR' : allSegmentsCleared(w) && !done ? 'step into the LIGHT' : 'return to the OVERWORLD';
      // the moment of leaving: what this floor still holds, so that walking on is a choice and not an oversight
      const left = floorLeft(w.floor);
      if (left) note = `Still on this floor: ${left}`;
    } else if (q.kind === 'towerGate') {
      const back = gateFloor(w.run, w.run.segmentsCleared);
      label = done ? 'step up to the TOWER' : allSegmentsCleared(w) ? 'the tower is conquered: ASCEND' : `${back > 0 ? 'return to' : 'enter'} the TOWER: ${segmentAt(w.run, w.run.segmentsCleared).name}`;
    } else if (q.kind === 'chest') {
      label = q.open ? undefined : q.locked ? `sealed chest: ${chestHint(w, q)}` : 'open the CHEST';
    } else if (q.kind === 'shrine') {
      label = undefined;
    } else if (q.kind === 'arrival') {
      // the way back: down a floor, or out of the tower (from a land's first floor: only out)
      label = q.open && w.loc.kind === 'tower' ? (canGoDown(w) ? `the way back: DOWN to ${segmentAt(w.run, w.loc.segment).floors[w.loc.floor - 1].title}, or out to the OVERWORLD` : 'the way back: out to the OVERWORLD') : undefined;
    } else if (q.kind === 'workbench') {
      const n = craftable(p).length;
      label = 'use the WORKBENCH';
      if (n) note = `You can make ${n} thing${n > 1 ? 's' : ''} right now`;
    } else if (q.kind === 'node') {
      const use = goesInto(q.look ?? '');
      label = q.open ? undefined : `gather ${(THINGS[q.look ?? '']?.name ?? 'what grows here').toUpperCase()}`;
      const mat = materialNote(q.look ?? '');
      if (use) note = `Makes ${use}`;
      else if (GOODS_OF[q.look ?? '']) note = 'A market buys it at its board';
      if (mat) note2 = mat; // a line of its own: one line holding both ran under the weapon's name
    } else if (q.kind === 'brazier' || q.kind === 'chime' || q.kind === 'stone') {
      label = trialLabel(w, q);
    } else if (q.kind === 'signpost' && q.to !== undefined && w.floor.land) {
      // ON THE LAND A GATE IS A WAY, NOT A MENU (the continuous world, archive N145): you walk out through it. The
      // signpost beside it is where the road is read, and watched
      label = `the SIGNPOST: the road to ${placeTitle(w.overworld, q.to)}`;
      note = 'Who is on it, and WATCH THE ROAD';
    } else if (q.kind === 'roadGate' && q.to !== undefined && w.floor.land) {
      label = undefined;
    } else if (q.kind === 'roadGate' && q.to !== undefined) {
      label = `the ROAD to ${placeTitle(w.overworld, q.to)}`;
      note = `${daysWords(tripTo(w, q.to)?.days ?? q.days ?? 1)} on foot`;
    } else if (q.kind === 'board') {
      // what is dear and what is cheap here today, before you open it: the board is where prices are read (rule C)
      const s = counterAt(w), rows = s ? boardOf(w.overworld, s) : [];
      if (s && !hasMarket(s)) label = 'the TRADE BOARD: buy and sell the four goods'; // (a plain village's: wares and gear are a market's)
      const dear = rows.filter((r) => r.mult >= ECON.dear).map((r) => GOOD_NAMES[r.g].toLowerCase()), cheap = rows.filter((r) => r.mult <= ECON.cheap).map((r) => GOOD_NAMES[r.g].toLowerCase());
      if (dear.length || cheap.length) note = [dear.length ? `High here: ${dear.join(', ')}` : '', cheap.length ? `Cheap here: ${cheap.join(', ')}` : ''].filter(Boolean).join('. ');
    } else if (q.kind === 'entry') {
      label = entryLabel(q) || undefined;
    } else if (q.kind === 'fitting') {
      // (inside a building: its counter or its desk opens the screen its front opens; the rest is to look at)
      label = q.use && w.loc.kind === 'room' ? ROOMS[w.loc.room]?.use?.label : undefined;
    } else if (q.kind === 'building' && isHall(q) && hallAt(w)) {
      // a settlement's Town Hall: its ledger of buildings (src/sim/buildings.ts); a fallen one can be raised again
      const s = hallAt(w)!, wait = Object.values(s.deeds ?? {}).some((d) => waiting(d).any);
      label = q.look === 'hall' ? 'the TOWN HALL: its ledger of buildings' : 'the TOWN HALL, in ruins: raise it again';
      if (wait) note = 'Something waits for you in a building of yours here';
      if (s.steward) { label = q.look === 'hall' ? 'YOUR TOWN HALL: its ledger, and your orders' : label; if (s.claim) note = 'A CLAIM WAITS FOR YOUR ANSWER'; else if (Object.keys(dueOf(s)).length) note = "Your steward's share waits here"; }
      else if (grantsCharter(w.overworld, s) && !stewardOf(w.overworld)) note = note || 'It grants charters to found a settlement';
    } else if (q.kind === 'building' && q.look === 'camp' && (campHere(w) || campBeaten(w))) {
      // a camp's fire (src/sim/outlaw.ts): a beaten camp is broken or kept there; your own keeps your share and a bed
      const mine = campHere(w);
      label = mine ? 'YOUR CAMP\'S FIRE: your share, and a bed' : 'the CAMP\'S FIRE: break it, or keep it';
      if (mine && mineOf(mine).any) note = 'Your share of what the band took waits here';
    } else if (q.kind === 'towerSmith') {
      label = `see the ${keeperName(w, 'smith').toUpperCase()}`;
    } else if (q.kind === 'towerShop') {
      label = `trade with the ${keeperName(w, 'merchant').toUpperCase()}`;
    } else if (q.kind === 'furniture') {
      const def = FURNITURE[q.look ?? ''];
      label = `${def?.name ?? 'furniture'}: use or take away`;
      if (def?.about) note = def.about[0].toUpperCase() + def.about.slice(1);
    } else if (q.kind === 'plot' && q.plot !== undefined && w.loc.kind === 'overworld') {
      // a plot of your yard: what E does follows how it stands today (src/sim/farming.ts)
      const v = plotView(w.overworld, w.loc.nodeId, q.plot), name = (THINGS[v.crop ?? '']?.name ?? '').toUpperCase();
      if (v.state === 'empty') { label = 'an empty PLOT: plant it'; note = 'A handful of wheat, greens or tea from your pack goes in'; }
      else if (v.state === 'ripe') { label = `harvest the ${name}`; note = `It gives ${yieldOf(w.overworld, w.loc.nodeId, q.plot)}`; }
      else if (v.state === 'lost') { label = `clear away the ${name}`; note = 'Winter took it'; }
      else { label = `${name}, growing`; note = `Ripe in ${aboutDays((v.ripe ?? 0) - w.overworld.day)}`; }
    }
    if (label) { bd = d; best = { prop: q, label, note, note2 }; }
  }
  // ONE OF THE PLACE'S PEOPLE (Phase 4, piece 2; src/sim/presence.ts): the nearest at peace, where no thing is in
  // reach (a thing is always E's first: nobody who stands before a counter or a gate takes it from you)
  const who = best ? null : speakTarget(w, p.x, p.y, PLAYER.interactRadius);
  if (who) best = { who: who.e.who, label: `speak with ${who.seen.what}` };
  if (!best && w.loc.kind === 'house') {
    // D10: an empty spot in front of you is somewhere to put furniture
    if (spotFree(w, p, faceX, faceY)) best = { spot: { tx: faceX, ty: faceY }, label: 'put furniture here' };
  }
  // (somebody on the road has asked you something, and you closed the question: E opens it again. src/sim/roads.ts)
  if (!best) { const m = askerOf(w, p); if (m) best = { party: m.party, label: m.ask === 'toll' ? 'ANSWER the bandits: pay their toll, or fight' : 'ANSWER the patrol: pay the price on your head, or fight' }; }
  return best;
}

/** Can a piece of furniture go on this tile of the house? */
export function spotFree(w: World, p: Player, tx: number, ty: number): boolean {
  const f = w.floor;
  if (tileAt(f, tx, ty) !== T_FLOOR) return false;
  if (f.props.some((q) => Math.floor(q.x / TILE) === tx && Math.floor(q.y / TILE) === ty)) return false;
  if (Math.floor(p.x / TILE) === tx && Math.floor(p.y / TILE) === ty) return false;
  const door = f.props.find((q) => q.kind === 'door');
  if (door && Math.abs(Math.floor(door.x / TILE) - tx) <= 1 && ty >= f.h - 3) return false; // keep the way out clear
  return true;
}

/** Cut a ripe plot (or clear a lost one) and tell the screen. */
function reap(w: World, p: Player, node: number, i: number | 'in', x: number, y: number): boolean {
  const v = plotView(w.overworld, node, i);
  if (v.state !== 'ripe' && v.state !== 'lost') return false;
  const n = harvest(w, p, node, i);
  if (n > 0 && v.crop) { w.run.gathered += n; w.events.push({ type: 'gather', id: v.crop, n, x, y, playerId: p.id }); }
  else w.events.push({ type: 'sound', name: 'switch' });
  if (w.floor.def.kind !== 'fight') w.events.push({ type: 'save' });
  return true;
}

/** Is this picture a settlement's Town Hall, standing or fallen? */
const isHall = (q: Prop): boolean => (q.kind === 'building' && (q.look === 'hall' || q.look === 'hallRuin')) || (q.kind === 'fitting' && q.use === 'hall'); // (or the desk inside it: src/sim/rooms.ts)
/** An inn's front, or the counter inside it. */
const isInn = (q: Prop): boolean => q.kind === 'inn' || (q.kind === 'fitting' && q.use === 'inn');
/**
 * The place the party stands in has changed under its feet (a building built, a field of its own, a Town Hall
 * raised): its map is made again from the world's state, as it is whenever a place is walked into, and everybody
 * stands where they stood, with the ledger still open.
 */
function redrawPlace(w: World): void {
  if (w.loc.kind !== 'overworld') return;
  const was = w.players.map((q) => ({ x: q.x, y: q.y, hall: q.menu?.kind === 'hall' })), lying = w.pickups;
  enterPlace(w, w.loc.nodeId);
  w.pickups = lying.filter((k) => k.kind !== 'load'); // (a piece of a cart's load goes with its party, which was taken off the map just now: src/sim/muster.ts)
  for (let i = w.events.length - 1; i >= 0; i--) { const ev = w.events[i]; if (ev.type === 'floor') { ev.same = true; break; } }
  const hall = hereFloor(w).props.find(isHall);
  w.players.forEach((q, i) => { q.x = was[i].x; q.y = was[i].y; q.menu = was[i].hall && hall ? { kind: 'hall', propId: hall.id } : null; });
}

export function openMenu(w: World, p: Player, kind: NonNullable<Player['menu']>['kind'], prop: Prop): void {
  p.menu = { kind, propId: prop.id };
  w.events.push({ type: 'sound', name: 'menu' });
}

/** E, on what E would use; or on `t`: what a click chose (src/sim/reach.ts). */
export function interact(w: World, p: Player, t: InteractTarget | null = interactTarget(w, p)): void {
  if (p.menu) { p.menu = null; return; }
  if (!t) return;
  if (t.who !== undefined) { meetWho(w, t.who); p.menu = { kind: 'talk', propId: -1, who: t.who }; w.events.push({ type: 'sound', name: 'menu' }); return; }
  if (t.party !== undefined) { p.menu = { kind: 'meet', propId: -1, party: t.party }; w.events.push({ type: 'sound', name: 'menu' }); return; }
  if (t.pickupId !== undefined) {
    const pk = w.pickups.find((q) => q.id === t.pickupId)!;
    // a weapon, with one in each hand: what happens depends on how long E is held (stepHold)
    if (pk.gear && p.weapon && p.offhand) { if (p.holdE?.id !== pk.id) p.holdE = { id: pk.id, t: 0 }; return; }
    takeFromFloor(w, p, pk.armor ?? pk.gear!);
    pk.dead = true;
    return;
  }
  if (t.spot) { p.menu = { kind: 'decorate', propId: -1, tx: t.spot.tx, ty: t.spot.ty }; w.events.push({ type: 'sound', name: 'menu' }); return; }
  const prop = t.prop!;
  switch (prop.kind) {
    case 'furnace': case 'healer': case 'shop': case 'smith': case 'storage': case 'stele': case 'altar': case 'mirror': case 'furniture':
      openMenu(w, p, prop.kind, prop); if (prop.kind === 'smith') visitSmith(w, p); break; // (the blacksmith teaches, and gives the lessons he owes, as you walk up)
    case 'workbench': openMenu(w, p, 'craft', prop); break;
    case 'plot': {
      // ripe, or lost to winter: one press cuts or clears it. Empty or growing: its screen
      if (prop.plot === undefined || w.loc.kind !== 'overworld') break;
      const v = plotView(w.overworld, w.loc.nodeId, prop.plot);
      if (v.state === 'ripe' || v.state === 'lost') reap(w, p, w.loc.nodeId, prop.plot, prop.x, prop.y);
      else openMenu(w, p, 'plot', prop);
      wikiLife(w, 'farm');
      break;
    }
    case 'waystone': if (waystoneTo(w) !== null) openMenu(w, p, 'waystone', prop); break;
    // (a gate is a way, not a screen: you walk through it. Its road is read at the signpost beside it)
    case 'signpost': if (prop.to !== undefined) { openMenu(w, p, 'road', prop); wikiLife(w, 'road'); } break;
    case 'inn': openMenu(w, p, 'inn', prop); break;
    case 'board': if (counterAt(w)) { openMenu(w, p, 'market', prop); wikiLife(w, 'market'); } break;
    case 'building':
      if (isHall(prop) && hallAt(w)) { openMenu(w, p, 'hall', prop); wikiLife(w, 'deed'); }
      else if (prop.look === 'camp' && (campHere(w) || campBeaten(w))) { openMenu(w, p, 'camp', prop); if (campHere(w) || canKeep(w)) wikiLife(w, 'outlaw'); }
      break;
    case 'stake': if (siteHere(w)) { openMenu(w, p, 'found', prop); wikiLife(w, 'found'); } break;
    case 'carriage': openMenu(w, p, 'carriage', prop); break;
    case 'arrival': if (prop.open && w.loc.kind === 'tower') openMenu(w, p, 'way', prop); break; // (down a floor, or out to the overworld: the action 'leave')
    case 'node': gatherNode(w, p, prop); break;
    case 'brazier': case 'chime': case 'stone': useTrialProp(w, p, prop); break;
    case 'towerSmith': openMenu(w, p, 'smith', prop); visitSmith(w, p); break;
    case 'towerShop': openMenu(w, p, 'merchant', prop); break;
    case 'worldGate': openMenu(w, p, 'rebirth', prop); break;
    case 'towerGate': openMenu(w, p, allSegmentsCleared(w) && !w.run.ascended ? 'ascend' : 'tower', prop); wikiLife(w, 'law'); break;
    case 'home': enterHouse(w); break;
    case 'door': if (w.loc.kind === 'room') leaveRoom(w); else leaveHouse(w); break;
    case 'entry': if (prop.look) enterRoom(w, prop.look); break;
    case 'fitting': if (prop.use === 'inn') openMenu(w, p, 'inn', prop); else if (prop.use === 'hall' && hallAt(w)) { openMenu(w, p, 'hall', prop); wikiLife(w, 'deed'); } break;
    case 'chest': openChest(w, prop); break;
    case 'portal':
      if (w.loc.kind !== 'tower') break;
      if (!w.floor.def.final) {
        // (the Tower's law is asked again where a pad leads up: src/sim/towerlaw.ts)
        const bars = towerBars(w);
        if (bars) { w.events.push({ type: 'notice', text: bars, color: 0xff9a7a }, { type: 'sound', name: 'deny' }); break; }
        enterTower(w, w.loc.segment, w.loc.floor + 1);
      }
      else if (allSegmentsCleared(w) && !w.run.ascended) openMenu(w, p, 'ascend', prop); // the last ruler has fallen: ascend now, or go home first
      else homeFromLand(w); // (a land's ruler has fallen: the next climb of any land starts at its first floor)
      break;
  }
}

/** E went down on a weapon on the ground while both hands were full (owner, 2026-12-21, "A"): let go and it goes
 *  into the pack with your spare weapons; keep holding and it is swapped with the weapon in your hand. */
export function stepHold(w: World, p: Player, held: boolean, dt: number): void {
  const h = p.holdE;
  if (!h) return;
  const pk = w.pickups.find((q) => q.id === h.id && !q.dead);
  if (!pk?.gear || p.menu || p.dead || !p.weapon || !p.offhand || dist(p.x, p.y, pk.x, pk.y) > 64) { p.holdE = null; return; }
  if (held) {
    h.t += dt;
    if (h.t >= SPARES.hold) { p.holdE = null; takeFromFloor(w, p, pk.gear); pk.dead = true; }
    return;
  }
  p.holdE = null;
  if (!addSpare(p, pk.gear)) { w.events.push({ type: 'sound', name: 'deny' }); return; }
  pk.dead = true;
  w.events.push({ type: 'pickup', kind: 'spare', value: pk.gear.rarity, playerId: p.id }); // (not 'gear': nothing changed in your hands)
}

/** Why a sealed chest will not open yet. */
function chestHint(w: World, q: Prop): string {
  const a = w.floor.areas[q.area ?? -1];
  return !a ? 'it will not open' : a.activity === 'seal' ? 'defeat the keepers of the shrine' : a.activity === 'ambush' ? 'survive the ambush' : a.activity === 'trial' ? 'defeat the warden' : `clear the ${a.name}`;
}

/** A treasure chest: gems, and often a weapon, a robe or boots. A vault's chest always holds one, and a luckier one. */
export function openChest(w: World, prop: Prop): void {
  if (prop.open) return;
  if (prop.locked) { w.events.push({ type: 'sound', name: 'deny' }); return; }
  prop.open = true;
  const rng = rngOf(w), level = w.floor.def.level ?? 1;
  const luck = lootLuck(w, DROPS.chestLuck * (prop.rich ? AREAS.vaultLuck : prop.grand ? TRIAL.chestLuck : 1));
  const cap = lootCap(w, Math.min(RARITY_MAX, rarityCap(level) + (prop.grand ? TRIAL.chestCap : 0)));
  w.run.chests++;
  dropGems(w, prop.x, prop.y + 30, DROPS.chestGems * (1 + (level - 1) * DROPS.chestGemsPerLevel) * rng.range(0.7, 1.4) * (prop.grand ? TRIAL.chestGems : 1), 90);
  if (prop.rich || prop.grand || rng.chance(DROPS.chestGearChance)) {
    const pk = dropItem(w, prop.x, prop.y + 40, rollItem(newId(w), rng, levelLuck(level, luck), cap, w.floor.def.theme), 0);
    pk.vx = 0; pk.vy = 0;
  } else spawnPickup(w, 'qi', prop.x, prop.y + 30, 1, undefined, 60);
  w.events.push({ type: 'chest', x: prop.x, y: prop.y });
}

/** Pick something up off the floor. A weapon goes to a free slot (else the one in your hands is dropped); a robe or boots are put on (the old ones are dropped). */
export function takeFromFloor(w: World, p: Player, it: Item): void {
  const leave = (old: Item) => { const drop = dropItem(w, p.x, p.y + 30, old, 0); drop.vx = 0; drop.vy = 0; };
  if (isArmor(it)) {
    const old = wear(p, it);
    if (old) leave(old);
  } else if (p.weapon && p.offhand) {
    leave(p.weapon);
    equip(p, it);
  } else if (p.weapon) {
    p.offhand = p.weapon;
    equip(p, it);
  } else equip(p, it);
  w.events.push({ type: 'pickup', kind: isArmor(it) ? it.slot : 'gear', value: it.rarity, playerId: p.id });
}

export function repairCostOf(g: Item | null): number {
  if (!g) return 0;
  return Math.ceil((GEAR_TUNING.maxDurability - g.durability) * TOWN.repairPricePerPoint * (1 + g.rarity * TOWN.repairRarityMult));
}
/** The blacksmith repairs everything you are carrying. */
export function repairCost(p: Player): number {
  return repairCostOf(p.weapon) + repairCostOf(p.offhand) + repairCostOf(p.robe) + repairCostOf(p.boots);
}
/** What the smith you are standing at asks: the one hidden in the tower charges more than the one in town. */
export function repairPrice(w: World, p: Player): number {
  return Math.ceil(repairCost(p) * smithMarkup(w) * serviceMult(w, 'smith')); // (and by the price of ore where he works: src/sim/market.ts)
}
export function healCost(p: Player): number {
  return Math.ceil((p.maxHp - p.hp) * TOWN.healPricePerHp);
}
/** What the healer asks for a point of health where the party stands: by the price of food there (src/sim/market.ts). */
export const healRate = (w: World): number => TOWN.healPricePerHp * serviceMult(w, 'heal');
/** What a full heal costs this player where the party stands. */
export const healPrice = (w: World, p: Player): number => Math.ceil((p.maxHp - p.hp) * healRate(w));
/** What spare qi costs where the party stands: by the price of luxuries there. */
export const qiPrice = (w: World): number => Math.max(1, Math.round(TOWN.qiPrice * serviceMult(w, 'qi')));

/** What a player has in the furnace they are standing at. */
export function inFurnace(p: Player): Item | null {
  const which = p.menu?.item ?? 'weapon';
  return which === 'robe' ? p.robe : which === 'boots' ? p.boots : p.weapon;
}

import { callOut, faceDown } from './parley';
import { heldChoice } from './defeat';
import { answerPrelude } from './prelude';
import { actionRow } from './actions';
export function doAction(w: World, p: Player, a: Action): void {
  { const row = actionRow(a); if (row) { row(w, p, a); return; } } // (a newer system's action: its own file holds what it does. src/sim/actions.ts)
  if (a.type === 'closeMenu') {
    if (p.menu?.kind === 'held') return; // (a cell's screen is not walked away from: src/sim/defeat.ts)
    if (p.menu?.kind === 'prelude') return; // (a card is answered or skipped, on its own buttons: src/sim/prelude.ts)
    p.menu = null;
    return;
  }
  if (a.type === 'voice') { if (!callOut(w, p)) w.events.push({ type: 'sound', name: 'deny' }); return; }
  if (a.type === 'held') { if (p.menu?.kind === 'held') heldChoice(w, p, a.what); return; }
  if (a.type === 'prelude') { answerPrelude(w, p, a.pick); return; }
  if (a.type === 'meetFace') { const m = p.menu?.kind === 'meet' ? askerOf(w, p) : undefined; if (m) faceDown(w, p, m); return; }
  if (a.type === 'cheat') { setCheat(w, a.which, a.on); return; }
  if (!p.menu) return;
  if (a.type === 'say') { if (p.menu.kind === 'talk') say(w, p, a.what); return; }
  const menu = p.menu.kind;
  const prop = w.floor.props.find((q) => q.id === p.menu!.propId) ?? ({ id: -1 } as Prop);
  if (a.type === 'travel') {
    // the quick walk: by picking a place you know on the world map (a road is walked on your own feet, and its screen, at the signpost, offers no walk)
    if (menu !== 'worldMap') return;
    if (!tripTo(w, a.to)) { w.events.push({ type: 'sound', name: 'deny' }); return; }
    for (const q of w.players) q.menu = null;
    travel(w, a.to);
    w.events.push({ type: 'sound', name: 'buy' }, { type: 'save' });
    return;
  }
  if (a.type === 'lieInWait') {
    // beside a road, from its signpost: the days run until somebody comes (src/sim/travel.ts)
    if (!(menu === 'road' && prop.kind === 'signpost' && prop.to === a.to) || !canWait(w, a.to)) { w.events.push({ type: 'sound', name: 'deny' }); return; }
    for (const q of w.players) q.menu = null;
    lieInWait(w, a.to);
    w.events.push({ type: 'save' });
    return;
  }
  if (a.type === 'meetChoice') {
    // asked for a toll or a price on the road: pay what is asked, or fight (src/sim/roads.ts)
    const m = menu === 'meet' ? askerOf(w, p) : undefined;
    if (!m) return;
    if (a.pay) { if (!payAsked(w, m, p)) { w.events.push({ type: 'sound', name: 'deny' }); return; } w.events.push({ type: 'sound', name: 'buy' }); }
    else drawSteel(w, m, 'Steel is drawn.');
    for (const q of w.players) if (q.menu?.kind === 'meet' && q.menu.party === m.party) q.menu = null;
    return;
  }
  if (a.type === 'payPrice') {
    // at a Town Hall: the price on your head, paid to the law this place keeps (src/sim/wanted.ts)
    if (menu !== 'hall') return;
    if (!payPrice(w, p)) { w.events.push({ type: 'sound', name: 'deny' }); return; }
    w.events.push({ type: 'sound', name: 'buy' }, { type: 'save' });
    return;
  }
  if (prop.id < 0 && menu !== 'decorate') return;
  const deny = () => { w.events.push({ type: 'sound', name: 'deny' }); };
  // (nothing is saved part way through a tower floor: a save there restarts the floor, chests and all)
  const done = (sound = 'buy') => { w.events.push({ type: 'sound', name: sound }); if (w.floor.def.kind !== 'fight') w.events.push({ type: 'save' }); };
  const run = w.run;

  switch (a.type) {
    case 'furnaceItem':
      // choose what lies in the furnace: the weapon in your hands, your robe or your boots
      // (a pull's new parts are answered first: another pull would throw them away, and they were paid for)
      if (menu !== 'furnace' || offerFor(inFurnace(p), p.offer)) return;
      p.menu.item = a.item;
      w.events.push({ type: 'sound', name: 'menu' });
      return;
    case 'feed': {
      // the slot machine: a spare weapon from the pack is given to it. It warms the machine and makes it lean toward that weapon's tier
      const it = inFurnace(p);
      if (menu !== 'furnace' || !it) return;
      const fed = feedSpare(p, a.spare, it);
      if (!fed) return deny();
      w.events.push({ type: 'feed', tier: fed.tier, mats: fed.mats, playerId: p.id });
      if (w.floor.def.kind !== 'fight') w.events.push({ type: 'save' });
      return;
    }
    case 'feedMaterial': {
      // the slot machine: one of a gathered material is given to it. It skews what the next pull's parts are made of
      const it = inFurnace(p);
      if (menu !== 'furnace' || !it) return;
      const fed = feedMaterial(p, a.id, it);
      if (!fed) return deny();
      w.events.push({ type: 'feed', tier: null, mats: fed.mats, playerId: p.id });
      if (w.floor.def.kind !== 'fight') w.events.push({ type: 'save' });
      return;
    }
    case 'spin': {
      // the slot machine: what lies in the furnace (a weapon, a robe or boots), its unlocked parts. Paid and settled at once (the screen shows the reels turning)
      const it = inFurnace(p);
      if (menu !== 'furnace' || !it) return;
      const locked = ensureParts(it).map((_, i) => !!a.locked[i]);
      if (locked.every(Boolean)) return deny(); // (a broken item can be pulled too: the pull mends it a little, and costs the least. Owner, archive N122)
      const cost = spinCost(it, locked, p);
      if (p.gems < cost) return deny();
      p.gems -= cost;
      run.refines++;
      const r = rollSpin(it, locked, rngOf(w), p, w.floor.def.theme); // (the land the machine stands in decides what a new part is made of)
      settleSpin(it, r, p); // (what it costs happens now; its new parts wait on the player to be taken or left: the action 'takeParts')
      refreshMaxHp(p); // (a broken robe gives half its health; a pull that mends it gives it back)
      if (r.jackpot) run.breakthroughs++;
      w.events.push({ type: 'spin', gearId: it.id, landings: r.landings, jackpot: r.jackpot, free: r.free, feature: r.feature, all: r.all, landed: r.landed, from: r.from, playerId: p.id });
      // saved at once in town, like every other paid action there (a closed tab must not undo a spin)
      if (w.floor.def.kind !== 'fight') w.events.push({ type: 'save' });
      return;
    }
    case 'takeParts': {
      // the slot machine: of the new parts the last pull offered, these are taken; the rest of the weapon stays as it was
      const it = inFurnace(p), offer = p.offer;
      if (menu !== 'furnace' || !it || !offerFor(it, offer)) { p.offer = null; return; }
      const taken = takeSpin(it, offer, offer.parts.map((_, i) => !!a.reels[i]));
      refreshMaxHp(p); // (a robe's new Lining may give more or less health)
      p.offer = null;
      w.events.push({ type: 'took', gearId: it.id, taken, playerId: p.id });
      if (w.floor.def.kind !== 'fight') w.events.push({ type: 'save' });
      return;
    }
    case 'heal': {
      if (menu !== 'healer') return;
      const missing = p.maxHp - p.hp;
      const rate = healRate(w), amount = Math.min(missing, Math.floor(p.gems / rate)); // heal as much as you can pay for
      if (amount <= 0) return deny();
      p.gems -= Math.min(p.gems, Math.ceil(amount * rate));
      healPlayer(p, amount);
      return done();
    }
    case 'craft': {
      // the workbench makes what is made; a dish is cooked at the stove in your house, or by an inn's kitchen for a fee
      const r = recipeOf(a.id);
      if (!r) return;
      const stove = menu === 'furniture' && FURNITURE[prop.look ?? '']?.use === 'stove', kitchen = menu === 'inn' && isInn(prop);
      if (r.at === 'stove' ? !stove && !kitchen : menu !== 'craft') return;
      const fee = kitchen ? cookFee(w) : 0;
      if (p.gems < fee || !craft(p, a.id)) return deny();
      p.gems -= fee;
      w.events.push({ type: 'gather', id: a.id, n: r.makes, x: p.x, y: p.y, playerId: p.id });
      return done();
    }
    case 'plant': {
      const at = plotAt(w, p);
      if (!at || !CROPS[a.crop] || !plant(w, p, at.node, at.i, a.crop)) return deny();
      if (menu === 'plot') p.menu = null;
      return done('switch');
    }
    case 'harvest': {
      const at = plotAt(w, p);
      if (!at || !reap(w, p, at.node, at.i, p.x, p.y)) return deny();
      return;
    }
    case 'larder':
      if (menu !== 'furniture' || FURNITURE[prop.look ?? '']?.use !== 'larder' || !larderMove(w, p, a.id, a.out)) return deny();
      return done('switch');
    case 'buyDish': {
      if (menu !== 'inn' || !isInn(prop)) return;
      const why = buyDish(w, p, a.id);
      if (why) { w.events.push({ type: 'notice', text: why[0].toUpperCase() + why.slice(1) + '.', color: 0xff9a7a }); return deny(); }
      w.events.push({ type: 'gather', id: a.id, n: 1, x: p.x, y: p.y, playerId: p.id });
      return done();
    }
    case 'buyQi': {
      if (menu !== 'shop' && menu !== 'merchant') return;
      const ranged = [p.weapon, p.offhand].filter((g): g is Gear => !!g && !effectiveStats(g).melee);
      const price = qiPrice(w);
      if (!ranged.length || p.gems < price) return deny();
      p.gems -= price;
      for (const g of ranged) g.reserve += effectiveStats(g).magSize * TOWN.qiCharges;
      return done();
    }
    case 'buy': {
      if (menu === 'merchant') {
        // the hidden merchant: what you buy goes straight into your hands (or onto you), and what it replaces is left at your feet
        const entry = w.floor.stock[a.index];
        if (!entry || p.gems < entry.price) return deny();
        p.gems -= entry.price;
        w.floor.stock.splice(a.index, 1);
        takeFromFloor(w, p, entry.item);
        return done();
      }
      if (menu !== 'shop') return;
      const shelves = shopStock(w), entry = shelves[a.index]; // (your home's shop, or the one of the town you stand in)
      const price = entry ? shopPrice(w, entry) : 0; // (by the price of ore or of luxuries here)
      if (!entry || p.gems < price) return deny();
      const it = entry.item;
      if (isArmor(it)) {
        // you put it on; what you were wearing goes to storage
        if (p[it.slot] && run.storage.length >= storageCap(run)) return deny();
        const old = wear(p, it);
        if (old) run.storage.push(old);
      } else if (!giveGear(p, it)) {
        if (run.storage.length >= storageCap(run)) return deny();
        run.storage.push(it); // hands full: it is sent to your storage
      }
      p.gems -= price;
      shelves.splice(a.index, 1);
      return done();
    }
    case 'forge': {
      // the blacksmith's forge: a part of this kind for the weapon in that hand (or the robe or boots you wear), of a material from the pack
      const g = menu === 'smith' ? p[a.hand] : null;
      if (!g) return;
      return forgePart(w, p, rngOf(w), g.baseId, a.slot, a.id, a.paid) ? done('menu') : deny();
    }
    case 'fitPart': {
      if (menu !== 'smith') return;
      if (!fitPart(p, a.hand, a.loose)) return deny();
      w.events.push({ type: 'fitted', playerId: p.id });
      return done('switch');
    }
    case 'scrapPart': {
      if (menu !== 'smith') return;
      return scrapPart(p, a.loose) ? done('menu') : deny();
    }
    case 'extract': {
      if (menu !== 'smith') return;
      return extractPart(w, p, rngOf(w), a.spare, a.part, a.paid, a.worn === 'robe' || a.worn === 'boots' ? a.worn : undefined) === null ? deny() : done('menu');
    }
    case 'repair': {
      if (menu !== 'smith') return;
      const cost = repairPrice(w, p);
      if (cost <= 0 || p.gems < cost) return deny();
      p.gems -= cost;
      for (const g of [p.weapon, p.offhand, p.robe, p.boots]) if (g) g.durability = GEAR_TUNING.maxDurability;
      refreshMaxHp(p);
      return done('repair');
    }
    case 'store': {
      if (menu !== 'storage') return;
      const g = p[a.slot];
      if (!g || run.storage.length >= storageCap(run)) return deny();
      run.storage.push(g);
      if (a.slot === 'weapon') equip(p, null); else if (a.slot === 'offhand') p.offhand = null; else wear(p, null, a.slot);
      return done('switch');
    }
    case 'take': {
      if (menu !== 'storage') return;
      const g = run.storage[a.index];
      if (!g) return deny();
      if (isArmor(g)) {
        const old = wear(p, g);
        if (old) run.storage[a.index] = old; else run.storage.splice(a.index, 1); // it swaps with what you were wearing
      } else if (giveGear(p, g)) run.storage.splice(a.index, 1);
      else { run.storage[a.index] = p.weapon!; equip(p, g); } // both slots full: it swaps with the one in your hands
      return done('switch');
    }
    case 'enterTower': {
      if (menu !== 'tower') return;
      // a world you have ascended from can be climbed again, any land you like; otherwise it is always the next one
      if (!run.ascended && allSegmentsCleared(w)) return;
      const seg = run.ascended ? a.segment ?? 0 : run.segmentsCleared;
      if (seg < 0 || seg >= run.order.length) return;
      // THE TOWER'S LAW: three cultivators at a time (src/sim/towerlaw.ts). The gate says why, in the world's words
      { const bars = towerBars(w); if (bars) { w.events.push({ type: 'notice', text: bars, color: 0xff9a7a }); return deny(); } }
      p.menu = null;
      enterTower(w, seg, gateFloor(run, seg)); // (a land you walked out of part way: back to the floor you had reached)
      return;
    }
    case 'ride':
      // a hired carriage: the one who asks pays, and the whole party rides
      if (menu !== 'carriage' || prop.kind !== 'carriage') return;
      for (const q of w.players) if (q !== p) q.menu = null;
      if (!ride(w, p, a.to)) return deny();
      p.menu = null;
      w.events.push({ type: 'sound', name: 'buy' }, { type: 'save' });
      return;
    case 'sleep':
      // an inn's bed: the night goes by, everybody is mended, and this is the bed you wake in from now on
      if (menu !== 'inn' || !isInn(prop)) return;
      { // (a bed costs a little, by the price of food here; the one who asks pays for the party)
        const price = bedPrice(w);
        if (awakeLeft(w) > 0) { w.events.push({ type: 'notice', text: 'You are not tired yet: you have been awake less than half a day.', color: 0xff9a7a }); return deny(); }
        if (w.battle) { w.events.push({ type: 'notice', text: 'Nobody sleeps while a host is in the streets.', color: 0xff9a7a }); return deny(); }
        if (p.gems < price || !sleep(w)) return deny();
        p.gems -= price;
      }
      for (const q of w.players) q.menu = null;
      w.events.push({ type: 'text', x: p.x, y: p.y - 60, text: 'You wake rested. This bed is where you will wake.', color: 0x7fe0a0 });
      return done('respawn');
    case 'buyGood':
      // a market's board: so many of a good, as many as you can pay for and carry
      if (menu !== 'market' || prop.kind !== 'board') return;
      return buyGood(w, p, a.g, a.n) > 0 ? done() : deny();
    case 'buyWare':
      if (menu !== 'market' || prop.kind !== 'board') return;
      return buyWare(w, p, a.id, a.n) > 0 ? done() : deny();
    case 'sellLoot': {
      if (menu !== 'market' || prop.kind !== 'board' || !a.ref) return;
      const ok = a.for ? barterLoot(w, p, a.ref, a.for) > 0 : sellLoot(w, p, a.ref) > 0;
      if (!ok) return deny();
      refreshMaxHp(p); // (a robe sold may have held health)
      return done();
    }
    // ---- a Town Hall's ledger (src/sim/buildings.ts)
    case 'deed': {
      if (menu !== 'hall' || !isHall(prop)) return;
      // (a ledger is shut to somebody with a price on their head there: src/sim/wanted.ts)
      const b = hallAt(w)?.buildings[a.slot], why = ledgerShut(w) ? 'the ledger is shut to you: there is a price on your head here' : buyDeed(w, p, a.slot);
      if (why) { w.events.push({ type: 'notice', text: why[0].toUpperCase() + why.slice(1) + '.', color: 0xff9a7a }); return deny(); }
      if (b === 'farm' || b === 'workshop') redrawPlace(w); // (its field, its workbench)
      return done();
    }
    case 'collect': {
      if (menu !== 'hall' || !isHall(prop)) return;
      // (slot -1: the steward's share alone; no slot: everything that waits here)
      // (slot -2: the household's strongroom alone, src/sim/hire.ts)
      if (a.slot === -2) return takeKept(w, p) > 0 ? done() : deny();
      const s = hallAt(w), got = (a.slot === -1 ? 0 : collect(w, p, a.slot)) + (s?.steward && (a.slot === undefined || a.slot === -1) ? collectDue(w, p, s) : 0) + (a.slot === undefined ? takeKept(w, p) : 0);
      return got > 0 ? done() : deny();
    }
    // ---- a settlement of your own (src/sim/founding.ts)
    case 'found': {
      if (menu !== 'found' || prop.kind !== 'stake' || w.loc.kind !== 'overworld') return;
      const why = foundHere(w, p, !!a.own, String(a.name ?? ''));
      if (why) { w.events.push({ type: 'notice', text: why[0].toUpperCase() + why.slice(1) + '.', color: 0xff9a7a }); return deny(); }
      // (the wild ground is a settlement now: the place is drawn as one, and the party stands before its Town Hall)
      for (const q of w.players) q.menu = null;
      enterPlace(w, w.loc.nodeId, 'building');
      learnPlace(w, w.loc.nodeId);
      wikiLife(w, 'steward');
      return done('respawn');
    }
    case 'charter': {
      if (menu !== 'hall' || !isHall(prop)) return;
      const s = hallAt(w), why = ledgerShut(w) ? 'the ledger is shut to you: there is a price on your head here' : s ? buyCharter(w, p, s) : 'not here';
      if (why) { w.events.push({ type: 'notice', text: why[0].toUpperCase() + why.slice(1) + '.', color: 0xff9a7a }); return deny(); }
      return done();
    }
    case 'order': {
      if (menu !== 'hall' || !isHall(prop)) return;
      const s = hallAt(w), why = s ? setOrder(s, a.b ?? null) : 'not here';
      if (why) { w.events.push({ type: 'notice', text: why[0].toUpperCase() + why.slice(1) + '.', color: 0xff9a7a }); return deny(); }
      return done('menu');
    }
    case 'claim': {
      if (menu !== 'hall' || !isHall(prop)) return;
      const s = hallAt(w), out = s?.steward ? answerClaim(w.overworld, s, !!a.yield, rngOf(w), launchHost) : '';
      if (!out) return deny();
      // (refused: the claimant's host musters and marches; nothing is decided until it reaches the gate. src/sim/battle.ts)
      if (out === 'marching') { const h = hostAlert(w.overworld); w.events.push({ type: 'notice', text: `${s!.name} refuses. ${h ? `The host of ${h.by} musters: it will be at the gate in ${daysWords(h.days)}.` : 'A host will come.'}`, color: 0xff6a5a }); return done('deny'); }
      w.events.push({ type: 'notice', text: out === 'yielded' ? `${s!.name} yields: it answers to ${w.overworld.factions[s!.faction]?.name ?? 'a kingdom'} now.` : out === 'held' ? `${s!.name} threw them back. They will leave it alone for some years.` : `${s!.name} was taken by force.`, color: out === 'held' ? 0x7fe0a0 : 0xff9a7a });
      redrawPlace(w);
      return done(out === 'held' ? 'respawn' : 'menu');
    }
    case 'swear': {
      if (menu !== 'hall' || !isHall(prop)) return;
      const s = hallAt(w), why = s?.steward ? swearTo(w.overworld, s, a.town) : 'not yours';
      if (why) { w.events.push({ type: 'notice', text: why[0].toUpperCase() + why.slice(1) + '.', color: 0xff9a7a }); return deny(); }
      return done();
    }
    case 'build': {
      if (menu !== 'hall' || !isHall(prop)) return;
      const why = buildOwn(w, p, a.b);
      if (why) { w.events.push({ type: 'notice', text: why[0].toUpperCase() + why.slice(1) + '.', color: 0xff9a7a }); return deny(); }
      redrawPlace(w);
      return done();
    }
    case 'give':
      if (menu !== 'hall' || !isHall(prop)) return;
      return giveGoods(w, p, a.g) > 0 ? done() : deny();
    case 'raise': {
      if (menu !== 'hall' || !isHall(prop)) return;
      const why = raiseHall(w);
      if (why) { w.events.push({ type: 'notice', text: why[0].toUpperCase() + why.slice(1) + '.', color: 0xff9a7a }); return deny(); }
      redrawPlace(w);
      return done('respawn');
    }
    case 'stall':
      if (menu !== 'hall' || !isHall(prop)) return;
      return stallMove(w, p, a.id, a.out) ? done('menu') : deny();
    case 'smelt':
      if (menu !== 'smith' || w.loc.kind === 'tower') return;
      return smelt(w, p, a.n) > 0 ? done('menu') : deny();
    case 'sellGood':
      if (menu !== 'market' || prop.kind !== 'board') return;
      return sellGood(w, p, a.id, a.n) > 0 ? done() : deny();
    case 'waystone':
      if (menu !== 'waystone') return;
      p.menu = null;
      if (!useWaystone(w)) deny();
      return;
    case 'leave':
      // the pad you arrived on: back down a floor, or out of the tower to the overworld
      if (menu !== 'way' || w.loc.kind !== 'tower' || !prop.open) return;
      if (a.to === 'down' && !canGoDown(w)) return deny();
      p.menu = null;
      if (a.to === 'down') goDown(w); else leaveTower(w);
      return;
    case 'ascend':
      if (menu !== 'ascend' || !allSegmentsCleared(w) || run.ascended) return;
      p.menu = null;
      ascend(w);
      return;
    case 'returnTown':
      if (menu !== 'ascend' || w.loc.kind !== 'tower') return;
      p.menu = null;
      homeFromLand(w);
      return;
    case 'toHeaven':
      if (menu !== 'tower' || !run.ascended) return;
      p.menu = null;
      toHeaven(w);
      return;
    case 'revisit':
      if (menu !== 'rebirth' || w.loc.kind !== 'heaven') return;
      p.menu = null;
      revisit(w);
      return;
    case 'rebirth':
      if (menu !== 'rebirth' || w.loc.kind !== 'heaven') return;
      rebirth(w, a.difficulty, a.echo);
      return;
    case 'imprint':
      if (menu !== 'altar' || w.loc.kind !== 'heaven') return;
      if (!imprint(w, p, a.from, a.index)) deny();
      return;
    case 'setLook':
      if (menu !== 'mirror') return;
      p.look = cleanLook(a.look);
      return done('switch');
    case 'place': {
      // D10: put a piece of furniture on the spot you chose
      const m = p.menu, def = FURNITURE[a.id];
      if (menu !== 'decorate' || w.loc.kind !== 'house' || !def || m.tx === undefined || m.ty === undefined) return;
      if (p.gems < def.price || run.house.length >= HOUSE.maxPieces || !spotFree(w, p, m.tx, m.ty)) return deny();
      p.gems -= def.price;
      run.house.push({ id: def.id, tx: m.tx, ty: m.ty, solid: def.solid });
      w.floor.props.push({ id: newId(w), kind: 'furniture', x: center(m.tx), y: center(m.ty), look: def.id });
      if (def.solid) w.floor.tiles[m.ty * w.floor.w + m.tx] = T_SOLID; // tiles-ok: inside your house (its corner is 0)
      p.menu = null;
      w.events.push({ type: 'props' });
      return done();
    }
    case 'removeFurniture': {
      if (menu !== 'furniture' || w.loc.kind !== 'house' || prop.kind !== 'furniture') return;
      const tx = Math.floor(prop.x / TILE), ty = Math.floor(prop.y / TILE);
      run.house = run.house.filter((h) => h.tx !== tx || h.ty !== ty);
      w.floor.props = w.floor.props.filter((q) => q !== prop);
      w.floor.tiles[ty * w.floor.w + tx] = T_FLOOR; // tiles-ok: inside your house (its corner is 0)
      p.gems += Math.floor((FURNITURE[prop.look ?? '']?.price ?? 0) * HOUSE.refund);
      pieceGone(w, p, prop.look ?? ''); // (a larder's food goes with you; a planter's crop is lost)
      p.menu = null;
      w.events.push({ type: 'props' });
      return done('switch');
    }
    // ---- a camp's fire (src/sim/outlaw.ts)
    case 'camp': {
      if (menu !== 'camp' || prop.kind !== 'building' || w.loc.kind !== 'overworld') return;
      const own = campHere(w), shut = () => { for (const q of w.players) if (q.menu?.kind === 'camp') q.menu = null; };
      if (a.what === 'break') {
        if (own || !campBeaten(w)) return deny();
        shut(); breakCamp(w, w.loc.nodeId); // (as it always was: its loot lies at the fire, and the chronicle says who did it)
        return;
      }
      if (a.what === 'keep') {
        if (own || !campBeaten(w)) return deny();
        if (!canKeep(w)) { w.events.push({ type: 'notice', text: 'You are chief of a camp in this world already: one band is all that will follow you.', color: 0xff9a7a }); return deny(); }
        shut();
        if (!keepCamp(w, wildLevel(w.overworld, w.loc.nodeId))) return deny();
        w.events.push({ type: 'notice', text: 'The band is yours. Your share waits at the fire. What it takes is on your head.', color: 0xffc86a });
        return done('levelup');
      }
      if (!own) return deny();
      if (a.what === 'take') return takeMine(w, p) > 0 ? done() : deny();
      if (a.what === 'sleep') {
        if (awakeLeft(w) > 0) { w.events.push({ type: 'notice', text: 'You are not tired yet: you have been awake less than half a day.', color: 0xff9a7a }); return deny(); }
        if (!sleep(w)) return deny();
        shut();
        w.events.push({ type: 'text', x: p.x, y: p.y - 60, text: 'You wake rested. This fire is where you will wake.', color: 0x7fe0a0 });
        return done('respawn');
      }
      if (a.what === 'leave') {
        if (!giveUpCamp(w)) return deny();
        shut();
        w.events.push({ type: 'notice', text: 'You send the band away. The camp is cold, and the road it watched is open.', color: 0xc8b8e0 });
        return done('switch');
      }
      return;
    }
    case 'rest':
      // the bed your own settlement keeps for you at its Town Hall (src/sim/founding.ts): free, and it is where you wake from now on
      if (menu === 'hall') {
        if (!isHall(prop) || !ownHallHere(w)) return;
        if (awakeLeft(w) > 0) { w.events.push({ type: 'notice', text: 'You are not tired yet: you have been awake less than half a day.', color: 0xff9a7a }); return deny(); }
        if (!sleep(w)) return deny();
        for (const q of w.players) q.menu = null;
        w.events.push({ type: 'text', x: p.x, y: p.y - 60, text: 'You wake rested. This bed is where you will wake.', color: 0x7fe0a0 });
        return done('respawn');
      }
      // sleeping in your own bed mends you, and the night goes by (src/sim/rest.ts)
      if (menu !== 'furniture' || !FURNITURE[prop.look ?? '']?.rest) return;
      // (the owner, archive N130: only after half a day awake)
      if (awakeLeft(w) > 0) { w.events.push({ type: 'notice', text: 'You are not tired yet: you have been awake less than half a day.', color: 0xff9a7a }); return deny(); }
      if (!sleep(w)) healPlayer(p, p.maxHp);
      p.menu = null;
      w.events.push({ type: 'text', x: p.x, y: p.y - 60, text: 'You wake rested.', color: 0x7fe0a0 });
      return done('respawn');
  }
}

export function stepProps(w: World, dt: number): void {
  for (const prop of w.floor.props) {
    // the way back down only works once everyone has stepped off the pad they arrived on,
    // so the E that brought you up can never take you straight back down
    if (prop.kind === 'arrival' && !prop.open && w.players.every((q) => dist(q.x, q.y, prop.x, prop.y) > WAY_DOWN.stepAway)) prop.open = true;
  }
}

/** Weapons, robes and boots never lie on top of each other (owner, 2026-12-21: a ruler "drop three things right on
 *  top of each other and it made it impossible to pickup the one thing I wanted"): they slide apart, never into a wall. */
function spreadItems(w: World, dt: number): void {
  const items = w.pickups.filter((k) => (k.kind === 'gear' || k.kind === 'armor') && !k.dead);
  const nudge = (k: Pickup, dx: number, dy: number) => { if (tileHeight(tileAtWorld(w.floor, k.x + dx, k.y + dy)) === 0) { k.x += dx; k.y += dy; } };
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j], d = dist(a.x, a.y, b.x, b.y);
    if (d >= DROPS.itemSpread) continue;
    // (two in the very same spot part in a direction of their own, so three part three ways)
    const ang = d > 0.5 ? Math.atan2(b.y - a.y, b.x - a.x) : (a.id * 2.4 + b.id) % (Math.PI * 2);
    const step = Math.min((DROPS.itemSpread - d) / 2, DROPS.spreadSpeed * dt);
    nudge(a, -Math.cos(ang) * step, -Math.sin(ang) * step);
    nudge(b, Math.cos(ang) * step, Math.sin(ang) * step);
  }
}

export function stepPickups(w: World, dt: number): void {
  spreadItems(w, dt);
  for (const pk of w.pickups) {
    pk.age += dt;
    const fr = pow(0.02, dt);
    pk.vx *= fr; pk.vy *= fr;
    const nx = pk.x + pk.vx * dt, ny = pk.y + pk.vy * dt;
    if (tileHeight(tileAtWorld(w.floor, nx, ny)) === 0) { pk.x = nx; pk.y = ny; } else { pk.vx = 0; pk.vy = 0; }
    if (pk.kind === 'gear' || pk.kind === 'armor') continue; // gear is picked up with E, and never fades
    if (pk.age > DROPS.pickupLife && !pk.keep && pk.kind !== 'load') { pk.dead = true; continue; } // (a piece of a cart's load lies until it is taken, or its cart's people have gone: src/sim/carts.ts)
    if (pk.age < 0.35) continue;
    for (const p of w.players) {
      if (p.dead) continue;
      const d = dist(pk.x, pk.y, p.x, p.y);
      if (pk.kind === 'load') { if (d < PLAYER.pickupRadius && takeLoad(w, p, pk)) { pk.dead = true; break; } continue; } // (it comes out of the cart's load as it is picked up, as far as the pack has room)
      if (d < PLAYER.pickupRadius) {
        pk.dead = true;
        if (pk.kind === 'gems') { p.gems += pk.value; w.run.gemsEarned += pk.value; }
        else if (pk.kind === 'health') healPlayer(p, pk.value);
        else if (pk.kind === 'res' && pk.res) { addToPack(p, pk.res, pk.value, floorPurity(w)); w.run.gathered += pk.value; w.events.push({ type: 'gather', id: pk.res, n: pk.value, x: pk.x, y: pk.y, playerId: p.id }); }
        else if (pk.kind === 'pack') takeBundle(p, pk);
        else if (pk.kind === 'qi') {
          // every ranged weapon you carry is topped up
          for (const g of [p.weapon, p.offhand]) if (g && !effectiveStats(g).melee) g.reserve += Math.round(effectiveStats(g).magSize * DROPS.qiOrbCharges);
        }
        w.events.push({ type: 'pickup', kind: pk.kind, value: pk.value, playerId: p.id });
        break;
      } else if (d < PLAYER.magnetRadius) {
        const pull = 420 * dt;
        pk.x += ((p.x - pk.x) / d) * pull; pk.y += ((p.y - pk.y) / d) * pull;
      }
    }
  }
}

export { portalOf };
