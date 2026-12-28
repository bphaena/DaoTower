// AN OUTLAW'S CAMP, THIN (Phase 3 of the overworld, piece 5; the plan is docs/OVERWORLD_PHASE3.md, section 6; the
// owner, archive N141: "small and gives a fun outlaw payoff right away"). A camp whose every bandit you have beaten
// can be BROKEN at its fire (as always) or KEPT: you are its chief. One camp in a world, kept with the world like a
// deed (`Camp.own`): it is your house's after you.
//
// WHAT A CHIEF HAS: a bed at the fire; the band, which grows as camps do and lies in wait on its road as any band
// does (src/sim/parties.ts); and a share of what the band takes, waiting at the fire (`Camp.mine`: only goods and
// gems really taken from somebody's cart).
// WHAT IT COSTS: what the band takes is on the chief's head with whoever's law the cart kept (`setPrice`); and
// settlements storm camps as they always have, only now their soldiers march (a host: src/sim/battle.ts), and are
// met at the fire if the chief is there (src/sim/siege.ts).
//
// THE LAYER (the owner's standing rule A5): events and traces, like a price on your head. It reads the graph, the
// settlements and the roads below it; the roads tell it what the band took through a hand it puts there
// (`BAND_TOOK`), and never call up.

import { TILE } from '../data/balance';
import { BATTLE } from '../data/battle';
import { GOOD_THING } from '../data/economy';
import { OUTLAW } from '../data/outlaw';
import { GOODS, YEAR_DAYS, type Good } from '../data/overworld';
import { dropItem, newId, openGround } from './core';
import { addToPack, dropPack } from './inventory';
import { roomFor } from './market';
import { type Camp, type MapNode, type Overworld } from './overworld';
import { deedWord } from './people';
import { BAND_TOOK, disband } from './parties';
import { groundPurity } from './purity';
import { hereFloor, placeFloor } from './here';
import { note } from './settlements';
import type { Player, Prop, World } from './types';
import { lawOf, setPrice } from './wanted';

/** The place of the party's own camp in this world (null: it has none). */
export const ownCamp = (o: Overworld): MapNode | null => o.nodes.find((n) => n.camp?.own) ?? null;
/** The party's own camp, if the party stands in its place. */
export function campHere(w: World): Camp | null {
  const c = w.loc.kind === 'overworld' ? w.overworld.nodes[w.loc.nodeId]?.camp : null;
  return c?.own ? c : null;
}
/** May the party keep a camp it has beaten? One in a world, and never in the test room. */
export const canKeep = (w: World): boolean => !w.test && !ownCamp(w.overworld);
/** What a camp is called: a stronghold's name, or the ground it stands on. */
export const campName = (n: MapNode): string => n.camp?.name ?? `the camp on the ${n.name}`;
/** The camp's fire: the building it is drawn as, in the place the party stands in. */
export const fireOf = (w: World, node?: number): Prop | undefined => ((node === undefined ? null : placeFloor(w, node)) ?? hereFloor(w)).props.find((q) => q.kind === 'building' && q.look === 'camp');

// THE BAND'S TAKINGS ARE ON THE CHIEF'S HEAD (told by the roads: src/sim/parties.ts, `waylay`)
BAND_TOOK.told = (o, _camp, owner, worth) => { setPrice(o, lawOf(o, owner), Math.round(worth * OUTLAW.blame)); deedWord(o, 'price', owner.node, Math.round(worth * OUTLAW.blame)); };

/** How many of the band sit at the fire (the rest are on the road): they stand with their chief when the camp is stormed. */
export const folkOf = (camp: Camp): number => Math.max(OUTLAW.folk.least, Math.min(OUTLAW.folk.most, Math.floor(camp.size / OUTLAW.folk.per)));
/**
 * The band at the fire of the party's own camp, drawn where the party stands: fighters of the party's side with a
 * post and no owner (the allies' rules, as a place's militia: src/sim/siege.ts). They stand until soldiers come.
 */
export function campFolk(w: World, level: number, node?: number): void {
  // (`node`: on the land the camp's place is filled as it comes onto the map under the party's feet, before the party stands in it)
  const own = node === undefined ? null : w.overworld.nodes[node]?.camp, camp = node === undefined ? campHere(w) : own?.own ? own : null, fire = fireOf(w, node), M = BATTLE.militia;
  if (!camp || !fire || w.allies.some((a) => a.kind === 'outlaw' && !a.dead)) return;
  const hp = M.hp + M.hpPerLevel * (Math.max(1, level) - 1);
  for (let i = 0, n = folkOf(camp); i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.6, at = openGround(w.floor, fire.x + Math.cos(a) * TILE * 2.2, fire.y + TILE + Math.sin(a) * TILE * 1.6);
    w.allies.push({ id: newId(w), ownerId: -1, kind: 'outlaw', x: at.x, y: at.y, life: 1e9, cd: 0.4 + (i % 4) * 0.1, damage: M.damage + M.damagePerLevel * (Math.max(1, level) - 1), facing: i % 2 ? -1 : 1, moving: false, dead: false, post: { x: at.x, y: at.y }, hp, maxHp: hp });
  }
}

/**
 * KEEP THE CAMP: every bandit of it is beaten, and the party takes it over instead of breaking it. Half of the band
 * yields and stays; a stronghold keeps its name. THE CHIEF'S SHARE OF ITS CHEST IS THE CHIEF'S AT ONCE (the owner,
 * archive N141: "a fun outlaw payoff right away"): it waits at the fire with what the band takes from then on. The road its band watches it goes on
 * watching. Returns false if it cannot be kept.
 */
export function keepCamp(w: World, level: number): boolean {
  const o = w.overworld, n = w.loc.kind === 'overworld' ? o.nodes[w.loc.nodeId] : undefined, camp = n?.camp;
  if (!n || !camp || camp.own || !canKeep(w)) return false;
  camp.own = true;
  camp.size = Math.max(OUTLAW.least, Math.round(camp.size * OUTLAW.yield));
  if (camp.chest) {
    const mine = (camp.mine ??= [0, 0, 0, 0, 0]);
    for (let k = 0; k < 5; k++) { const m = Math.floor((camp.chest[k] ?? 0) * OUTLAW.share); mine[k] = (mine[k] ?? 0) + m; camp.chest[k] = (camp.chest[k] ?? 0) - m; }
    if (!mine.some((x) => x > 0)) delete camp.mine;
  }
  delete w.run.wilds?.[n.id]; // (nobody is remembered as beaten there: they are the party's own now)
  const fire = fireOf(w);
  if (fire) fire.name = camp.name ? `${camp.name}, yours` : 'Your camp';
  // (and what the band took from the party itself is laid at the fire: src/sim/defeat.ts)
  if (camp.yours) {
    const x = fire?.x ?? hereFloor(w).spawn.x, y = (fire?.y ?? hereFloor(w).spawn.y) + TILE;
    if (camp.yours.pack) dropPack(w, x, y, camp.yours.pack);
    (camp.yours.items ?? []).forEach((it, i) => { const pk = dropItem(w, x + (i - 2) * 28, y + 28, it, 0); pk.vx = 0; pk.vy = 0; pk.keep = true; });
    delete camp.yours;
    w.events.push({ type: 'notice', text: 'What they took from you lies at the fire.', color: 0x8affc8 });
  }
  hereFloor(w).def.objective = 'Your camp. At its fire: your share of what the band takes, and a bed';
  campFolk(w, level);
  w.events.push({ type: 'camp', name: camp.name ?? null, x: fire?.x ?? hereFloor(w).spawn.x, y: fire?.y ?? hereFloor(w).spawn.y, kept: true });
  w.events.push({ type: 'save' });
  return true;
}

/** What waits for the chief at the fire: goods and gems. */
export function mineOf(camp: Camp | null | undefined): { goods: Partial<Record<Good, number>>; gems: number; any: boolean } {
  const goods: Partial<Record<Good, number>> = {};
  GOODS.forEach((g, k) => { const n = Math.floor(camp?.mine?.[k] ?? 0); if (n > 0) goods[g] = n; });
  const gems = Math.floor(camp?.mine?.[4] ?? 0);
  return { goods, gems, any: gems > 0 || Object.keys(goods).length > 0 };
}
/** THE CHIEF TAKES THE SHARE: as much of each good as the pack has room for, and the gems. Returns how many things were taken. */
export function takeMine(w: World, p: Player): number {
  const camp = campHere(w);
  if (!camp?.mine || w.loc.kind !== 'overworld') return 0;
  let got = 0;
  GOODS.forEach((g, k) => {
    const n = Math.min(Math.floor(camp.mine![k] ?? 0), roomFor(p, GOOD_THING[g]));
    if (n < 1) return;
    addToPack(p, GOOD_THING[g], n, groundPurity(w.overworld, (w.loc as { nodeId: number }).nodeId, g));
    camp.mine![k] -= n; got += n;
  });
  const gems = Math.floor(camp.mine[4] ?? 0);
  if (gems > 0) { p.gems += gems; camp.mine[4] -= gems; got += gems; }
  if (!camp.mine.some((x) => x >= 1)) delete camp.mine;
  return got;
}

/**
 * THE CHIEF SENDS THE BAND AWAY: the camp is no more, its band leaves the road, and the chronicle says who cleared
 * it (the party did: nothing is invented). What waited at the fire is lost with it: take it first.
 */
export function giveUpCamp(w: World): boolean {
  const o = w.overworld, n = w.loc.kind === 'overworld' ? o.nodes[w.loc.nodeId] : undefined, camp = n?.camp;
  if (!n || !camp?.own || camp.siege || w.battle) return false;
  const stood = Math.floor((o.day - camp.since) / YEAR_DAYS);
  n.camp = null;
  disband(o, n.id);
  note(o, 'cleared', { kind: 'party', id: 0 }, null, n.id, stood, { k: 'hero', m: Math.round(camp.size), ...(camp.name ? { name: camp.name } : {}) });
  w.allies = w.allies.filter((a) => a.kind !== 'outlaw');
  const fire = fireOf(w);
  if (fire) { fire.look = 'ruin'; fire.name = 'A camp, left cold'; }
  hereFloor(w).def.objective = 'The wilds. Roads lead on from the gates in the edge';
  w.events.push({ type: 'save' });
  return true;
}
