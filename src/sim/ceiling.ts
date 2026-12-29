// THE STRONGEST THING ON EACH FLOOR: the printed list of the owner's brief (archive N67: "A printed list of the
// strongest thing that can be made on each floor"; what it counts: archive N107, "A").
//
// Everything a floor can GIVE has a ceiling: what its enemies and chests drop, what its hidden market sells, what
// the chest of its puzzle room holds, what can be forged of its material. Those are listed floor by floor. The slot
// machine has NO ceiling by floor (a reel can land a tier better at any furnace, and the True Fire raises tiers):
// only gems hold it back. So it is shown beside the list, as what a sum of gems buys, found by playing the
// machine's own rules many times over.
//
// Nothing here is a number of its own: every figure is read from the tables and the rules the game plays by, so the
// list cannot say one thing while the game does another. `ceilingReport` writes it out; the test that guards
// docs/STRONGEST_BY_FLOOR.md fails when a change to the game has made the printed copy untrue.

import { HIDEOUT } from '../data/areas';
import { CLIMB } from '../data/economy';
import { CULTIVATION, PLAYER, TOWN, UNARMED } from '../data/balance';
import { SUMS } from '../data/skilltable';
import { CHAMPION, ENEMIES, LEVEL_SCALING } from '../data/enemies';
import { SEGMENTS } from '../data/floors';
import { MACHINE } from '../data/machine';
import { RARITIES, RARITY_MAX } from '../data/rarities';
import { SMITHING } from '../data/smithing';
import { TRIAL } from '../data/trials';
import { DROPS } from '../data/balance';
import { GEAR_TUNING, STAT_LINES, TRAITS, WEAPON_BASES } from '../data/weapons';
import { enemyHpAt } from './enemies';
import { effectiveStats, levelLuck, makeGear, overallRarity, partsOf, rarityCap, traitPool, traitsOf } from './gear';
import { repairCostOf } from './interact';
import { rollSpin, settleSpin, spinCost, takeSpin } from './machine';
import { Rng } from './rng';
import { forgeOdds, hiddenSmithLevel, purityAt, purityCap, townSmithLevel } from './smithing';
import type { Gear, Player, World } from './types';
import { pow } from './steady';

// ------------------------------------------------------------------ what each floor can give
export interface FloorCeiling {
  n: number; // how many floors up the climb this is (the first floor: 1). It is also the level of the floor's enemies
  step: number; // which land of the climb (0: the first)
  floor: number; // which floor of that land (0: its first)
  land: string; // the land's name
  title: string; // the floor's own name
  final: boolean; // the ruler's floor: nothing on it but the throne room
  drop: number; // the best tier its enemies, its chests and its guardian can drop
  market: number | null; // the best tier its hidden market can sell (null: this floor never hides one)
  chest: number | null; // the best tier the chest of its puzzle room can hold (null: never one here)
  found: number; // the best of those three: the best thing that can be FOUND here
  purity: number; // how pure its material is, 0 to 1
  forge: number; // the best tier a part forged of that material can be, whoever forges it
  townSmith: { usual: number; best: number }; // what the blacksmith in town makes of it: the tier he lands most often, and the best he can
  hiddenSmith: { level: number; usual: number; best: number } | null; // the same for a smith hidden on this floor (null: never one here)
  guardian: string; // its guardian's name
  guardianHp: number; // and health
}

/** What a smith of this level makes of a material this pure, in the kind of part that likes it best: the tier that comes most often, and the best that can come at all. */
export function forgedBy(level: number, purity: number): { usual: number; best: number } {
  const odds = forgeOdds(level, purity, true);
  return { usual: odds.reduce((a, b) => (b.chance > a.chance ? b : a)).tier, best: odds[odds.length - 1].tier };
}

/** Every floor of a climb through the lands in this order (a world's `run.order`), from the first floor up. */
export function floorCeilings(order: number[]): FloorCeiling[] {
  const out: FloorCeiling[] = [];
  let n = 0;
  order.forEach((landId, step) => {
    const seg = SEGMENTS[landId];
    seg.floors.forEach((def, floor) => {
      n++;
      const drop = rarityCap(n), hides = !def.final && !!def.areas?.length; // (the same test the market, the puzzle room and rich ground make: never a throne room)
      const market = hides ? Math.min(RARITY_MAX, drop + HIDEOUT.capBonus) : null, chest = hides ? Math.min(RARITY_MAX, drop + TRIAL.chestCap) : null;
      const purity = purityAt(order, step, floor), boss = def.boss ?? '', his = hiddenSmithLevel(step, floor);
      out.push({
        n, step, floor, land: seg.name, title: def.title, final: !!def.final,
        drop, market, chest, found: Math.max(drop, market ?? 0, chest ?? 0),
        purity, forge: purityCap(purity),
        townSmith: forgedBy(townSmithLevel(step), purity), // (a blacksmith of the overworld who has heard of every land below this one: src/sim/climb.ts)
        hiddenSmith: hides ? { level: his, ...forgedBy(his, purity) } : null,
        guardian: ENEMIES[boss]?.name ?? '', guardianHp: boss && ENEMIES[boss] ? Math.round(enemyHpAt(boss, n)) : 0,
      });
    });
  });
  return out;
}

/** The share of dropped parts that are of the floor's best tier, for a plain drop on a floor this many floors up (what rollRarity does, with that floor's luck). */
export function capShare(n: number): number {
  const cap = rarityCap(n), luck = levelLuck(n);
  const w = RARITIES.slice(0, cap + 1).map((r, i) => r.dropWeight * pow(luck, i / 3));
  return w[cap] / w.reduce((s, x) => s + x, 0);
}

// ------------------------------------------------------------------ what a tier is worth in a fight, on paper
/**
 * The damage a weapon deals in a second, ON PAPER: every shot lands on one enemy, a ranged weapon is emptied and
 * recharged over and over, a charged shot is always charged in full. Counted: the weapon's own numbers and passives
 * and the chance of a critical hit. NOT counted: elements, skills and arts, your level, your proficiency, what you
 * wear, and whatever the enemy does about it. It is a yardstick for comparing floors, not a forecast of a fight.
 */
export function paperDps(g: Gear): number {
  const st = effectiveStats(g), b = WEAPON_BASES[g.baseId];
  const crit = 1 + Math.min(1, PLAYER.baseCritChance + st.critBonus) * (PLAYER.critMult - 1);
  if (st.melee) return st.damage * crit * (1 + st.through) * st.fireRate; // (Sky Piercer: every swing fires a beam for a share of the swing)
  const shots = st.magSize, volleys = Math.ceil(shots / (b.burst?.count ?? 1)), gap = Math.max(1 / st.fireRate, b.charge?.time ?? 0);
  // every charge is one attack: each of its shots has a twin (Double Shot), and two more fly out to the sides of the attack (Split Shot)
  return (shots * st.damage * crit * (st.pellets * (1 + st.twin) + 2 * st.split)) / (volleys * gap + st.reloadTime);
}

/**
 * WHAT A FIRST LIFE IS WORTH ON A RUNG OF THE TOWER, on paper (Reset Pass 1, piece 1B: the yardstick the world's
 * people are built from, src/sim/martial.ts). A life that has cleared `rung` floors: its level is the rung and one;
 * it holds the weapon a life starts with, plain, of the tier below the best its last floor could drop (Grey before
 * the first floor); its body has grown as a level grows a weapon's blows. `dps`: every shot landing, as `paperDps`
 * counts it. `hp`: with nothing worn.
 */
export function heroAt(rung: number): { level: number; dps: number; hp: number } {
  const r = Math.max(0, Math.round(rung)), level = r + 1;
  const g = makeGear(0, PLAYER.startWeapon, r < 1 ? 0 : Math.max(0, rarityCap(r) - 1));
  return { level, dps: paperDps(g) * (1 + r * UNARMED.damagePerLevel * SUMS.abilityFromBody), hp: PLAYER.maxHp + r * CULTIVATION.hpPerLevel };
}

/** A weapon of this kind with every part of this tier and every number rolled as high as it goes. `passives`: every passive slot holds whichever passive adds most to its damage a second (else they are empty). */
export function paperWeapon(baseId: string, tier: number, passives: boolean): Gear {
  const g = makeGear(0, baseId, Math.max(0, Math.min(RARITY_MAX, tier)));
  for (const line of STAT_LINES) g.rolls[line] = GEAR_TUNING.rollMax;
  g.mag = effectiveStats(g).magSize;
  if (!passives) return g;
  const pool = traitPool(baseId);
  for (const q of partsOf(g)) {
    const slots = traitsOf(q);
    for (let i = 0; i < slots.length; i++) {
      let best: string | null = null, top = paperDps(g);
      for (const id of pool) {
        if ((TRAITS[id].min ?? 0) > q.rarity) continue;
        slots[i] = { id, tier: q.rarity };
        const v = paperDps(g);
        if (v > top * 1.000001) { top = v; best = id; }
      }
      slots[i] = best ? { id: best, tier: q.rarity } : null;
    }
  }
  g.mag = effectiveStats(g).magSize;
  return g;
}

export interface PaperBest { baseId: string; name: string; dps: number; bare: number }
/** The weapon kind that deals the most in a second on paper, at this tier, with the best passives; and what the same weapon deals with none. `melee`: among weapons of that sort only. */
export function hardestHitter(tier: number, melee?: boolean): PaperBest {
  let out: PaperBest | null = null;
  for (const b of Object.values(WEAPON_BASES)) {
    if (melee !== undefined && !!b.melee !== melee) continue;
    const dps = paperDps(paperWeapon(b.id, tier, true));
    if (!out || dps > out.dps) out = { baseId: b.id, name: b.name, dps, bare: paperDps(paperWeapon(b.id, tier, false)) };
  }
  return out!;
}

// ------------------------------------------------------------------ what a floor holds in gems
/** About how many gems the floor this world stands on holds as you arrive: what its enemies, its champions and its guardian carry and what lies in its chests, on average. What an ambush brings comes on top. */
export function floorPurse(w: World): number {
  const level = w.floor.def.level ?? 1;
  const kills = w.enemies.reduce((s, e) => s + (ENEMIES[e.type]?.gems ?? 0) * (1 + (e.level - 1) * LEVEL_SCALING.gemsPerLevel) * (e.champion ? CHAMPION.gems : 1), 0);
  const chests = w.floor.props.filter((q) => q.kind === 'chest').length * DROPS.chestGems * (1 + (level - 1) * DROPS.chestGemsPerLevel) * 1.05; // (a chest holds 0.7 to 1.4 times that: 1.05 on average)
  return Math.round(kills + chests);
}

// ------------------------------------------------------------------ the slot machine: what gems buy
export interface MachineReach {
  start: number; // the tier every part of the weapon had when it went in
  gems: number; // the gems spent, pulls and mending together
  pulls: number; // pulls that bought, on average
  gain: number; // tiers gained by a part, on average (1: every part a tier better)
  any: number; // the share of weapons with at least one part better than it was, 0 to 1
  usual: number; // the weapon's tier (what its parts average) in the middle case
  lucky: number; // ...and the tier 1 weapon in 10 reaches or passes
}

/**
 * Play the slot machine with a found weapon whose parts are all of tier `start`, until each sum of gems is spent,
 * `trials` times over, and say where the weapon ends. The player spins all three reels every pull, takes a new part
 * only when it is of a better tier, and has the weapon mended at the town smith's price before the pull that would
 * break it. `p` is the one who pulls (the heat is theirs): what they left at the machine is wiped before every weapon.
 */
export function machineReach(p: Player, start: number, sums: number[], trials: number, seed: number): MachineReach[] {
  const rng = new Rng(seed), budgets = [...sums].sort((a, b) => a - b);
  const ends: { tiers: number[]; pulls: number }[][] = budgets.map(() => []);
  const all = [false, false, false];
  for (let t = 0; t < trials; t++) {
    const kinds = Object.keys(WEAPON_BASES), baseId = kinds[t % kinds.length];
    const g = makeGear(0, baseId, start, rng);
    p.heat = {}; p.leans = {}; p.fed = {}; p.machines = []; p.offer = null;
    let spent = 0, pulls = 0, done = 0; // (budgets below `done` have their answer)
    // paying `cost` now: every sum it would overrun stops here, with the weapon as it stands
    const pay = (cost: number): boolean => {
      while (done < budgets.length && spent + cost > budgets[done]) { ends[done].push({ tiers: partsOf(g).map((q) => q.rarity), pulls }); done++; }
      spent += cost;
      return done < budgets.length;
    };
    for (let guard = 0; guard < 100000; guard++) {
      if (partsOf(g).every((q) => q.rarity >= RARITY_MAX)) { pay(Infinity); break; }
      if (!pay(spinCost(g, all, p))) break;
      const was = partsOf(g).map((q) => q.rarity);
      const offer = settleSpin(g, rollSpin(g, all, rng, p, null), p);
      takeSpin(g, offer, offer.parts.map((q, i) => !!q && q.rarity > was[i]));
      p.offer = null; pulls++;
    }
  }
  p.heat = {}; p.leans = {}; p.fed = {}; p.machines = []; p.offer = null;
  return budgets.map((gems, k) => {
    const runs = ends[k], n = Math.max(1, runs.length);
    const overall = runs.map((r) => overallRarity(r.tiers.map((rarity) => ({ slot: '', rarity, land: null })))).sort((a, b) => a - b);
    return {
      start, gems,
      pulls: runs.reduce((s, r) => s + r.pulls, 0) / n,
      gain: runs.reduce((s, r) => s + r.tiers.reduce((x, y) => x + y - start, 0) / r.tiers.length, 0) / n,
      any: runs.filter((r) => r.tiers.some((x) => x > start)).length / n,
      usual: overall[Math.floor(overall.length / 2)] ?? start,
      lucky: overall[Math.floor(overall.length * 0.9)] ?? start,
    };
  });
}

/** What a pull of all three reels of a weapon of this tier costs on a cold machine: whole, on a full heat bar, and worn down to where the discount is whole. */
export function pullPrice(tier: number): { pull: number; hot: number; worn: number } {
  const g = makeGear(0, PLAYER.startWeapon, tier);
  g.spun = 1; // (not its first pull, which is free)
  const pull = spinCost(g, [false, false, false]);
  g.durability = MACHINE.wornAt;
  return { pull, hot: Math.round(pull * (1 + MACHINE.heatPrice)), worn: spinCost(g, [false, false, false]) };
}

// ------------------------------------------------------------------ the printed list
const tierName = (t: number): string => RARITIES[Math.max(0, Math.min(RARITY_MAX, t))].name;
const num = (x: number): string => Math.round(x).toLocaleString('en-US');
const made = (m: { usual: number; best: number }): string => (m.best > m.usual ? `${tierName(m.usual)} (at best ${tierName(m.best)})` : tierName(m.usual));
const table = (head: string[], rows: string[][]): string => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');

export interface ReportInput {
  order: number[]; // the lands, in the order they are climbed
  purses: number[]; // about how many gems each floor holds, from the first floor up (floorPurse)
  reach: MachineReach[]; // the slot machine played out (machineReach), for every starting tier wanted
  trials: number; // how many weapons each line of that was played with
}

/** The whole list, as a page of plain text with tables (Markdown). */
export function ceilingReport(inp: ReportInput): string {
  const rows = floorCeilings(inp.order), out: string[] = [];
  const say = (...lines: string[]) => out.push(...lines, '');
  const seconds = (hp: number, dps: number): string => { const s = hp / Math.max(0.001, dps); return s >= 10 ? `${Math.round(s)} s` : `${s.toFixed(1)} s`; };

  say('# The strongest thing on each floor',
    '',
    '**This page is written by the game, not by hand.** Every figure is read from the same tables and rules the game plays by. To print it again after a change: `npm run list:strongest`. The tests fail if this copy no longer matches the game.');
  say('What it counts is the owner\'s choice (archive N107, "A"): what a floor\'s **drops**, its **hidden market**, its **puzzle chest** and the **forge** can give, floor by floor; with the **slot machine** shown apart, as what a sum of gems buys, because the machine has no ceiling by floor.');
  say(`The lands are listed in the order ${inp.order.map((i) => SEGMENTS[i].name).join(', ')}. Every world climbs them in an order of its own, but **the tiers depend only on how many floors up you are**, so the list holds for any world (the lands are not all the same length, so in another order a land's floors can sit a line higher or lower).`);
  say(`The tiers, lowest first: ${RARITIES.map((r) => `${r.name} (numbers x${r.statMult})`).join(', ')}.`);

  // ---- 1
  say('## 1. The ceiling of each floor');
  say(table(
    ['Floor', 'Where', 'Drops and chests', 'Hidden market or puzzle chest', 'Forge: its material can become', 'A blacksmith of the overworld makes of it', 'A smith hidden here makes of it'],
    rows.map((r) => [
      `${r.n}`, `${r.land}: ${r.title}`, tierName(r.drop),
      r.market === null ? 'none here' : tierName(Math.max(r.market, r.chest ?? 0)),
      `${tierName(r.forge)} (${Math.round(r.purity * 100)}% pure)`,
      made(r.townSmith), r.hiddenSmith ? `${made(r.hiddenSmith)}, level ${r.hiddenSmith.level}` : 'none here',
    ])));
  say('How to read it:',
    `- **Drops and chests**: the best tier any part of a dropped weapon, robe or boots can be. It starts at ${tierName(rarityCap(1))} and rises a tier every ${DROPS.rarityCapEvery} floors. **The shops of the overworld follow the world's climb, not yours**: where no land has been heard of they sell up to ${tierName(CLIMB.shopCap)} (what the first floor drops), and a tier more for each land the place has heard was cleared, in any life lived in that world. A capital hears at once, a city ${CLIMB.seasons.city} season later, a town ${CLIMB.seasons.town}, a village or your home ${CLIMB.seasons.other}.`,
    `- **Hidden market or puzzle chest**: ${HIDEOUT.capBonus} tier above the drops. About 1 floor in ${Math.round(1 / HIDEOUT.chance)} hides a market and about 1 in ${Math.round(1 / TRIAL.chance)} a puzzle room, never a ruler's floor.`,
    `- **Forge**: a material's purity caps the tier, and purity rises with every floor. The smith's level decides how close he comes (${SMITHING.perTier} levels for each tier; a blacksmith of the overworld is level ${SMITHING.townLevel} where no land has been heard of, and ${SMITHING.townPerLand} more for each land his place has heard was cleared: the column takes one who has heard of every land below the floor). The tier given is for the kind of part that likes the material best. **Your own Blacksmithing level is kept across lives**: at level ${Math.min(SMITHING.top, RARITY_MAX * SMITHING.perTier)} you reach every floor's cap yourself. In a first life you are about as many levels as floors you have cleared.`);

  // ---- 2
  say('## 2. What that is worth in a fight, on paper');
  say('For each floor: the weapon kind that deals the most damage in a second at the best tier that can be **found** there, every number rolled as high as it goes and every passive slot holding the passive that adds most; and how long that takes to bring the floor\'s guardian down. "On paper" means every shot lands, and nothing is counted but the weapon: no elements, no skills or arts, not your level, your proficiency or what you wear. It is a yardstick for comparing floors with each other, not a forecast.');
  const best = new Map<number, { ranged: PaperBest; melee: PaperBest }>();
  const bestAt = (t: number) => { if (!best.has(t)) best.set(t, { ranged: hardestHitter(t, false), melee: hardestHitter(t, true) }); return best.get(t)!; };
  say(table(
    ['Floor', 'Guardian', 'Its health', 'Best find', 'Hardest-hitting spirit weapon', 'kills it in', 'with no passives', 'Hardest-hitting blade', 'kills it in', 'with no passives'],
    rows.map((r) => {
      const b = bestAt(r.found);
      return [`${r.n}`, r.guardian, num(r.guardianHp), tierName(r.found),
        `${b.ranged.name}, ${num(b.ranged.dps)} a second`, seconds(r.guardianHp, b.ranged.dps), seconds(r.guardianHp, b.ranged.bare),
        `${b.melee.name}, ${num(b.melee.dps)} a second`, seconds(r.guardianHp, b.melee.dps), seconds(r.guardianHp, b.melee.bare)];
    })));
  const first = paperDps(makeGear(0, PLAYER.startWeapon, 0)), g1 = rows[0];
  say(`For scale: the ${tierName(0)} ${WEAPON_BASES[PLAYER.startWeapon].name} a new life starts with deals ${num(first)} a second on paper${g1 ? `, and would need ${seconds(g1.guardianHp, first)} for the first floor's guardian` : ''}.`);

  // ---- 3
  say('## 3. The slot machine: no ceiling, only a price');
  say(`A reel that spins lands on a part one tier better 1 time in ${Math.round(1 / MACHINE.riseOnPull)}, at any furnace, on any floor; and when the ${MACHINE.feature} wakes, a part can jump several tiers. So with enough gems any weapon reaches ${tierName(RARITY_MAX)} on floor 1. What holds it back is the price: a pull costs more for better parts and more the hotter the machine is. A pull wears nothing and mends the weapon a little (${3 * MACHINE.mendPerReel} of its ${GEAR_TUNING.maxDurability} for all three reels), and a worn weapon's pull costs less: up to ${Math.round(MACHINE.wornOff * 100)}% less at ${MACHINE.wornAt}% durability and below.`);
  const starts = [...new Set(inp.reach.map((m) => m.start))].sort((a, b) => a - b);
  say(table(
    ['A weapon of', 'One pull of all three reels, the weapon whole', 'The same on a full heat bar', `The same pull with the weapon at ${MACHINE.wornAt}% durability or less`],
    starts.map((t) => { const c = pullPrice(t); return [tierName(t), `${num(c.pull)} gems`, `${num(c.hot)} gems`, `${num(c.worn)} gems`]; })));
  say(`What a sum of gems buys, found by playing the machine's own rules with ${num(inp.trials)} weapons for each line. The player spins all three reels every pull, and takes a new part only when its tier is better. The weapon goes in whole, so every pull is at the full price. A weapon's first pull is free.`);
  say(table(
    ['The weapon goes in as', 'Gems spent', 'Pulls', 'Parts better than before', 'Tiers gained by a part, on average', 'It comes out as (the usual case)', '1 weapon in 10 comes out at least'],
    inp.reach.map((m) => [`all ${tierName(m.start)}`, num(m.gems), num(m.pulls), `at least one, ${Math.round(m.any * 100)} times in 100`, m.gain.toFixed(1), tierName(m.usual), tierName(m.lucky)])));
  say('And what those sums mean: about how many gems a floor holds as you arrive (what its enemies, its champions and its guardian carry and what lies in its chests; an ambush comes on top), in one world with the lands in the order above.');
  let run = 0;
  say(table(['Floor', 'Where', 'Gems on the floor, about', 'Gems from the first floor to here, about'],
    rows.map((r, i) => { run += inp.purses[i] ?? 0; return [`${r.n}`, `${r.land}: ${r.title}`, num(inp.purses[i] ?? 0), num(run)]; })));

  // ---- what it leaves out
  say('## What this list leaves out');
  say('- **What is carried in.** A weapon kept from an earlier floor, an echo of what the true form holds, and anything taken out of storage are as strong as they were.',
    '- **Robes and boots.** They follow the same tiers from the same sources (a robe\'s or boots\' parts are found, bought and spun as a weapon\'s are). Only weapon parts can be forged so far.',
    '- **Elements, skills, arts, monster blood and forms, your level and proficiency.** Section 2 counts the weapon alone.',
    `- **Luck.** A ceiling is the best that can happen, not what usually does: on floor 1 about 1 dropped part in ${Math.round(1 / capShare(1))} is of the best tier, and on the last floor about 1 in ${num(1 / capShare(rows.length))}.`);
  return out.join('\n').replace(/\n+$/, '') + '\n';
}
