// The game simulation: create a world, then call step() 60 times a second with each player's input.
// Nothing in here touches the screen, the keyboard, the mouse or the save file.
//
// This file is the conductor: step() and what a death costs. The rest lives beside it:
//   world.ts     starting a life, building floors, travelling, ascending
//   player.ts    one player for one step
//   combat.ts    attacks, arts, allies, shots, hazards, the guardian room
//   interact.ts  E, menus and every town / house / heaven action
//   areas.ts     a tower floor's key areas: who lives in them and what there is to do (layout.ts places them)
//   gather.ts    things to gather on a floor; inventory.ts  the pack they go into
//   belt.ts      eating from keys 1 to 3; crafting.ts  the workbench
//   blood.ts     what monster blood is worth (sums only); forms.ts  drinking it, the true monster, transforming
//   trials.ts    the puzzle rooms some tower floors have: which floors, which puzzle, and running it
//   hideout.ts   the hidden market some tower floors have: which floors, its wares, its smith's prices
//   input.ts     what a key press means across steps (a press counts for one step only)

import { DIFFICULTIES, PLAYER } from '../data/balance';
import { stepAreas } from './areas';
import { stepAllies, stepBeams, stepBossRoom, stepMercy, stepProjectiles, stepShockwaves, stepZones } from './combat';
import { dropItem } from './core';
import { resetEnemy, separateEnemies, stepEnemy } from './enemies';
export { NO_PARRY_STATES } from './enemies';
import { refreshMaxHp } from './gear';
import { stepPickups, stepProps } from './interact';
import { stepBlood } from './forms';
import { stepElements } from './elements';
import { stepTrials } from './trials';
import { dropPack } from './inventory';
import { tileAtWorld, tileHeight } from './map';
import { stepPlayer } from './player';
import { restartTestRoom, stepTestRoom } from './testroom';
import { stepWiki } from './wiki';
import { stepClock } from './calendar';
import { noteMusters, stepMuster } from './muster';
import { leaveSiege, stepSiege } from './siege';
import { stepTravel } from './travel';
import { stepWild } from './wild';
import { stepLand } from './window';
import { stepFarm } from './farming';
import { wakeInBed } from './rest';
import { stepPresence } from './presence';
import { stepAlarm } from './alarm';
import './spinewire'; // (the spine fills the core's RUNGS hooks)
import { stepHands } from './hire';
import { stepSpar } from './schools';
import { stepParley, watchParley } from './parley';
import { stepDefeat, takenBy, winnerOf } from './defeat';
import { stepBroken } from './broken';
import { comeTo, fallsBroken, fellBroken, lieFallen, stepFallen } from './fall';
import { T_BOSS, type Armor, type Gear, type InputCmd, type World } from './types';
import { STEP, clearMoment, makeRecord } from './world';
export { loreOf, sectionOf, wikiCount, wikiEntries, wikiFresh, wikiRead, type Lore, type WikiEntry, type WikiLine } from './wiki';

// (THE RUNE WORLD of the `rune-tower` branch: the dojo, its techniques and its clashes)
import { reviveDojo, stillStep } from './dojo';
import { stepRunes } from './runeWorld';
export { createDojoWorld, dummyOf, goHome, goTower, inDojo, partnersOf, setMode, type DojoState, type DummyStats } from './dojo';
export { compile, compileM1, counterMatch, counterTags, answersTo, techLabel, bodyOf as runeBody, skillTech, tuned, weaponDef, weaponName, weaponSkill, rollWeapon, cleanRunes, type RuneBody, type RuneState, type RuneWeapon, type Stage, type Tech } from './runes';
export { castTech, stepActs, type RuneAct } from './runeExec';
export { matchesNow, runesToBeat, counterTry, readPatterns, type Clash, type Tele } from './clash';
export { runeRate, ringMet } from './shield';
export { spawnFighter, type Mind } from './fighter';
export { useSkill as useRune, techOf } from './runePlay';
export { separateBodies } from './bodies';
export { firm, hasPoise } from './poise';

// ---------------------------------------------------------------- step

export function step(w: World, inputs: Record<number, InputCmd>, dt = STEP): void {
  w.time += dt;
  if (w.status !== 'playing') { w.endT -= dt; return; }
  if (w.rune?.still) { stillStep(w, inputs); return; } // (a rune world's workbench is open: the world stands still. src/sim/dojo.ts)
  if (w.fallen) { stepFallen(w, inputs, dt); return; } // (fallen on the land, and reading what was done: the world stands still. src/sim/fall.ts)
  if (w.parley) { stepParley(w, inputs, dt); return; } // (words in a fight: the world stands still. src/sim/parley.ts)
  w.floor.time += dt;
  w.run.seconds += dt;
  stepTravel(w); // the place you stand in, and what its signposts name, are learned (src/sim/travel.ts)
  stepClock(w, dt); // the world's clock (it stands still while a menu is open: src/sim/clock.ts)
  stepBroken(w); // (a Broken party is frail until its day comes: src/sim/broken.ts)
  for (const p of w.players) {
    const cmd = inputs[p.id];
    if (cmd) stepPlayer(w, p, cmd, dt);
  }
  stepLand(w); // on the land: the map follows the party, and which place it stands in is asked (src/sim/window.ts)
  if (w.players.some((p) => !p.dead)) {
    stepBossRoom(w, dt);
    stepMercy(w, dt);
    for (const e of w.enemies) if (!e.dead) stepEnemy(w, e, dt);
    stepPresence(w, dt); // (the people of the place the party stands in, as bodies: src/sim/presence.ts)
    stepAlarm(w, dt); // (and its alarm: the watch on its way. src/sim/alarm.ts)
    stepSpar(w, dt); // (a bout on a school's mats: src/sim/schools.ts)
    stepDefeat(w); // (a party held in a cell or a camp: src/sim/defeat.ts)
    stepHands(w); // (the party's household: a farmhand's day, and the fighters who walk with it. src/sim/hire.ts)
    stepMuster(w, dt); // (the parties of the roads that are bodies on the land: they walk, wait and ask. src/sim/muster.ts)
    separateEnemies(w);
    stepAllies(w, dt);
    watchParley(w); // (a leader calls the halt, the watch challenges: src/sim/parley.ts)
    stepSiege(w, dt); // a host at the gate of the place the party stands in: the battle (src/sim/siege.ts)
    stepTrials(w, dt);
    stepAreas(w, dt);
    if (w.test) stepTestRoom(w, dt);
  }
  if (w.rune) stepRunes(w, inputs, dt); // (a rune world: shields, techniques, footing, clashes, the dojo. src/sim/runeWorld.ts)
  stepProjectiles(w, dt);
  stepShockwaves(w, dt);
  stepZones(w, dt);
  stepBlood(w, dt);
  stepElements(w, dt);
  stepBeams(w, dt);
  stepPickups(w, dt);
  stepProps(w, dt);
  stepWiki(w, dt);
  stepFarm(w); // the plots where the party stands show how they stand today, and a night's rest wears off (src/sim/farming.ts)
  stepWild(w); // a bandit camp whose last bandit has fallen is broken, in the world itself (src/sim/wild.ts)
  if (w.deathT > 0) {
    w.deathT -= dt;
    if (w.deathT <= 0) { if (w.rune?.dojo) reviveDojo(w); else if (w.test) restartTestRoom(w); else resolveDeath(w); }
  }
  w.enemies = w.enemies.filter((e) => !e.dead);
  w.allies = w.allies.filter((a) => !a.dead);
  w.projectiles = w.projectiles.filter((p) => !p.dead);
  w.pickups = w.pickups.filter((p) => !p.dead);
  w.shockwaves = w.shockwaves.filter((s) => !s.dead);
  w.zones = w.zones.filter((z) => !z.dead);
  w.beams = w.beams.filter((b) => !b.dead);
}

// ---------------------------------------------------------------- death (D41: the difficulty box)

/** What a death costs here. In a world you have already ascended from, it is always just wear: that life is already won. */
export function deathRule(w: World): { onDeath: 'wear' | 'drop' | 'permadeath'; durabilityLoss: number } {
  return w.run.ascended ? DIFFICULTIES.normal : DIFFICULTIES[w.run.difficulty];
}

/** The whole party has fallen. What that costs depends on the difficulty chosen at the start. */
function resolveDeath(w: World): void {
  // (the test rule "nothing lost on death" turns any death into a free one)
  const kept = w.cheats.keep;
  // FALLEN TO PEOPLE, on the land or in a place: the one who won chooses what becomes of the party (src/sim/defeat.ts).
  // Not a death, on any difficulty, unless he leaves it for dead.
  // (felled while breaking out of a cell: back on the straw, whoever's blow it was, on any difficulty)
  if (w.overworld.cast?.held?.out && takenBy(w, {})) return;
  // A FALL ON THE LAND LEAVES THE PARTY BROKEN (src/sim/fall.ts): it lies where it fell for six hours, then the one who
  // won does as he chose; left for dead, or fallen to beasts, it comes to in that place. Never its bed a day later.
  const land = fallsBroken(w), purse = w.players.reduce((n, p) => n + p.gems, 0);
  let told = w.events.length;
  if (land) {
    const win = winnerOf(w);
    told = lieFallen(w);
    if (win && takenBy(w, win)) { fellBroken(w, told); return; }
  } else if (!kept && w.loc.kind === 'test') { const win = winnerOf(w); if (win && takenBy(w, win)) return; }
  delete w.fellTo;
  const diff = kept ? { onDeath: 'wear' as const, durabilityLoss: 0 } : deathRule(w);
  w.run.deaths++;
  if (diff.onDeath === 'permadeath') {
    // Hardcore: the journey is over, for good
    w.records.push(makeRecord(w, 'fallen'));
    w.status = 'lost';
    w.endT = 0.6;
    w.events.push({ type: 'save' });
    return;
  }
  const f = w.floor;
  // ONE RULE FOR A DEATH ANYWHERE IN THE WORLD (the owner, archive N115, N124): you wake in the last bed you slept
  // in, and a day has gone by. Not in the Heavenly Realm, and not under the test rule "nothing lost", which keeps
  // you on the floor to try again.
  const wake = !kept && (w.loc.kind === 'tower' || w.loc.kind === 'overworld' || w.loc.kind === 'land' || w.loc.kind === 'house' || w.loc.kind === 'room');
  for (const p of w.players) {
    const carried = [p.weapon, p.offhand, p.robe, p.boots].filter((g): g is Gear | Armor => !!g);
    for (const g of carried) g.durability = Math.max(0, g.durability - diff.durabilityLoss);
    if (diff.onDeath === 'drop') {
      // Hard: everything you carried and wore is left where you fell, damaged (D41, C11)
      carried.forEach((g, i) => {
        // side by side where you fell (never inside an obstacle, where you could not reach it)
        const ox = p.deathX + (i - (carried.length - 1) / 2) * 30;
        const pk = dropItem(w, tileHeight(tileAtWorld(f, ox, p.deathY)) === 0 ? ox : p.deathX, p.deathY, g, 0);
        pk.vx = 0; pk.vy = 0; pk.keep = true;
      });
      p.weapon = null; p.offhand = null; p.robe = null; p.boots = null;
      // and so is your pack, in one bundle (owner, 2026-12-18)
      dropPack(w, p.deathX, p.deathY + 26, p.pack);
      p.pack = {};
      // and your spare weapons, each by itself (they slide apart on the ground)
      for (const g of p.spares) { const pk = dropItem(w, p.deathX, p.deathY - 26, g, 0); pk.vx = 0; pk.vy = 0; pk.keep = true; }
      p.spares = [];
    }
    refreshMaxHp(p);
    // (where you come back is settled below: your bed, or the start of the floor)
    p.dead = false;
    p.hp = p.maxHp;
    p.x = f.spawn.x + (p.id - (w.players.length - 1) / 2) * 40; p.y = f.spawn.y;
    p.invuln = PLAYER.respawnInvuln; p.boostStacks = 0; p.boostT = 0;
    clearMoment(p);
  }
  if (wake) {
    // what you dropped lies where you fell: leaving the floor writes it down with the life (src/sim/left.ts)
    noteMusters(w); // (a death among the people of a road: each meeting is settled before the day goes by)
    leaveSiege(w); // (and a death in a battle at a gate: what is left of each side is settled by the weights)
    if (land) {
      const robbed = purse > 0 && w.players.every((p) => p.gems === 0);
      fellBroken(w, told, [comeTo(w, robbed), diff.onDeath === 'drop' ? 'What you carried lies where you fell, damaged.' : diff.durabilityLoss > 0 ? `Everything you carry lost ${diff.durabilityLoss} durability.` : ''].filter((x) => x));
      w.events.push({ type: 'respawn', mode: diff.onDeath, fell: true }, { type: 'save' });
      return;
    }
    const at = wakeInBed(w);
    w.events.push({ type: 'respawn', mode: diff.onDeath, at });
    w.events.push({ type: 'save' });
    return;
  }
  // the floor settles: everything still alive goes back to where it started, and an unfinished guardian fight starts over
  w.projectiles = []; w.shockwaves = []; w.zones = []; w.beams = []; w.allies = [];
  for (const e of w.enemies) if (!e.dead) resetEnemy(w, e);
  if (!f.objectiveDone) {
    f.bossAwake = false; f.fightT = 0;
    for (const i of f.gate) f.tiles[i] = T_BOSS; // tiles-ok: a guardian's doorway, on a floor of the tower
    f.gateClosed = false;
  }
  w.events.push({ type: 'respawn', mode: kept ? 'kept' : diff.onDeath });
  w.events.push({ type: 'save' });
}

// One front door: the screen, the save code and the tests import all of this from here.
export * from './world';
export { areaAt, areaHint, floorLeft, questAreas } from './areas';
export { hideoutOf, keeperName, smithMarkup } from './hideout';
export { groveOf, groveSeed } from './grove';
export { braziersLit, trialOf } from './trials';
export { floorResource } from './gather';
export { canGoDown, gateFloor, goDown, leaveTower } from './world';
export { BAND, bandSize, banditLevel, beastsOf, breakCamp, campBeaten, isWild, wildLevel } from './wild';
export { chargesLeft, skillCharges, skillCopies } from './abilities';
export { setBelt, useBelt, worthEating } from './belt';
export { bloodDamage, drunk, drunk2, tier2, formCooldownOf, formTimeOf, formOf, formNow, hasAllBlood, inForm } from './blood';
export { affAlong, affinityLevel, masteryDamage, ownAffinity, practise, profAlong, profLevel, skillMight } from './mastery';
export { cleanPartSkill, ownSkill, rollFoundSkills, rollReelSkill, settlePieces, skillFits, skillPool, volleyCount, weaponSkills, type WeaponSkill } from './partskills';
export { gainPractice, practiceAlong, practiceLevel, practised, restOf } from './practice';
export { abilityMult, artPower, bodyGrowth, focusShare, skillMult, sumOf, type Sum } from './sums';
export { heft, readyTier, suitTier, weaponTier } from './heft';
export { abilityGrade, abilityNeeds, abilityReady, heldFor, heldRows, skillOf, skillsOf, treeSkill, type HeldSkill, type UsableSkill } from './abilities';
export { madeOf, materialName, materialOf, partAbility, partName, partPassives, partTitle, slotName } from './partnames';
export { bestAgainst, elementHit, elementWords, elementsIn, enemyAffinity, enemyElementWords, enemyElements, isElement, landElementLine, mainElement, resistFactor, resistOf, resistances, rollElements, weaponElements, type ElemStats, type ElementHit } from './elements';
export { applyBinds, bindSet, boundTo, cleanBinds, freshBinds, toggleBind, keyOf, setBind, slotOf, swapSet, toggles } from './binds';
export { useSkill } from './skills';
export { baseStrain, nextPush, restStrain, strainCost, strainWarning, tolerance, wouldStrain } from './strain';
export { addSpare, dropHand, dropSpare, handToSpare, spareToHand, sparesFull } from './spares';
export { clickTarget, eTarget, fightOn, interactAt, peaceGround, toggleSteel, unsheathe } from './reach';
export { type MarkView, markView, meditate, sitBlock } from './peak';
export { brokenLeft, brokenWords, breakParty, easeBroken, isBroken, mendBroken, mendPrice } from './broken';
export { FALLEN_READ, mendCost, type Fallen } from './fall';
export { aboveBy, belowBy, partyRung, pressure, rungOf } from './spine';
export { spineLines, willFight } from './alarm';
export { PAUSED_ACTIONS, runPaused } from './menuacts';
export { abilityLost, extractBlock, extractChance, extractFee, extractPart, favoured, fitPart, fitsAt, floorPurity, forgeBlock, forgeFee, forgeOdds, forgePart, keeperLevel, kindsOf, knowsSmithing, liftPart, purityCap, purityOf, scrapPart, smelt, smeltFee, smeltMost, smithAlong, smithLevel, smithXpFor, townSmithLevel, vesselCap, visitSmith, wornKind, type Anvil } from './smithing';
export { groundPurity, purityAt } from './purity';
export { addsOf, bringsOf, buildBlock, buildCost, buildOwn, buyDeed, canGive, canLeave, collect, deedOf, deedPrice, freeSlots, giveGoods, hallAt, hallCost, holdings, ownedSlot, ownsStall, raiseHall, saleOf, stallMove, stallStock, unitsCarried, waiting, worthHere, type BuildCost, type Deed, type SaleState } from './buildings';
export { climbOf, landsCleared, landsHeard, newsDue, newsSeasons, noteClimb, reachOf, shopCapOf, towerWares, type TowerWare } from './climb';
export type { Hand } from './spares';
export { heatPriceMult, offerFor, previewTake, settleSpin, takeSpin } from './machine';
export { applySpin, ensureParts, featureChance, featureWeights, feedHeat, feedMaterial, feedSpare, freeSpin, heatAfterPull, heatFull, heatOf, heatShare, leanOf, riseChance, rollSpin, spinCost, spinMend, wornDiscount, type Landing, type SpinResult } from './machine';
export { fedChance, fedOf, materialOdds, placeMaterial, reelPart } from './machine';
export { overallRarity, partSlots, partsOf } from './gear';
export { askBeforeBlood, bloodLost, drinkBlood, transform, wantsBlood } from './forms';
export { canCraft, craft, craftable, goesInto, madeFrom, needCount, needName } from './crafting';
export { DISHES, buyDish, clearPlot, cookFee, dishPrice, dishesLeft, harvest, hasPiece, isFood, larderMove, larderOf, plant, plantBlock, plotAt, plotKey, plotLook, plotOf, plotView, ripeInTime, stepFarm, storageCap, winterAfter, yieldOf, yieldParts, type Plot, type PlotId, type PlotView } from './farming';
export { formsOf, isMaterial, isPlainMaterial, materialLand, materialNote, materialWords, packMaterials, towerMaterials } from './materials';
export { addToPack, packCount, packList, takeFromPack } from './inventory';
export { healCost, healPrice, healRate, inFurnace, interactTarget, qiPrice, repairCost, repairCostOf, repairPrice, type InteractTarget } from './interact';
export { askedFor, barterDeal, barterLoot, bedPrice, boardOf, buyDeal, buyGood, buyWare, canSellLoot, capOf, counterAt, counterOf, hasCounter, hasMarket, isGoodThing, lootAt, lootOf, lootWorth, materialWorth, midPrice, packRoom, packWares, purseLeft, purseOf, roomFor, sellDeal, sellGood, sellLoot, serviceAt, serviceMult, shelfLeft, shelfOpen, wareDeal, wareOf, waresOf, type Barter, type BoardRow, type Deal, type LootRef, type Ware, type WareRow } from './market';
export { cheatsOn, giveGems, setCheat, turnDial } from './testrules';
export { createTestWorld, scenarioOf } from './testroom';
export { spendPresses } from './input';
export { clockRuns, dateOf, dateWords, dayOfYear, daySeconds, seasonWords, today, type WorldDate } from './clock';
export { openOverworld } from './worlds';
export { passTime, stepWorld } from './calendar';
export { heardRows, metWords, partyCard, partyWords, roadKey, roadMarks, type HeardRow, type RoadMark } from './roadwords';
export { askedOf, askerOf, asking, fightersOf, loadWorth, loaded, meetLine, musterOf, mustersOf, partyOf, peopleOf, roadLevel, standing, tollOf, witnesses } from './roads';
export { musterMarks, noteMusters, roadDay } from './muster';
export { LOAD_WORDS } from './carts';
export { stageBand, stageComing, stageHostOnRoad, stageParty } from './testroom';
export { ledgerShut, lawName, lawOf, priceAt, priceBy, pricesOn, setPrice, wantedHere, wantedLine } from './wanted';
export { hostAlert, hostLine, hostsOn, launchHost, settleSiege, type HostAlert } from './battle';
export { cultivators, towerAdmits, towerBars, towerLawWords } from './towerlaw';
export { battleLine, beginSiege, devClaim, devHost, hostHere, hostStanding, hostTarget, siegeHere } from './siege';
export { campHere, campName, canKeep, folkOf, giveUpCamp, keepCamp, mineOf, ownCamp, takeMine } from './outlaw';
export { atlasOf, cuesOf, warKnown, inspectCard, knownPlaces, mapOpens, marketMap, partyNode, placeLines, tickerRows, toggleMap, type Atlas, type AtlasPlace, type AtlasRoad, type MarketMap, type TickerRow } from './atlas';
export { awakeLeft, bedOf, innHere, nightLeft, ownHallHere, sleep, wakeInBed } from './rest';
export {
  PartyName, answerClaim, answerClaims, buyCharter, charterBlock, charterFor, charterOf, chartersNear, claimAlert, claimOn, cleanSteward, collectDue, drawSettlers, dueOf, foundBlock, foundCost, foundHere,
  grantsCharter, nameChoices, nameOk, orderBlock, orderMost, orderOf, partyName, setOrder, siteBlock, siteDangers, siteHere, siteWords, stewardOf, swearChoices, swearTo,
} from './founding';
export { abandon, foodNeed, nextBuilding } from './settlements';
export { settlementAt, settlementOf, type Overworld, type Party, type Settlement } from './overworld';
export { liesAt, locKey } from './left';
export { castLines, peopleByPlace, peopleCard, type PeoplePlace, type PeopleRow } from './peoplewords';
export { bodies, bodyOf, seenAt, seenOf, speakTarget, syncPresence, whereOf, witnessesOf, type Seen } from './presence';
export { enterRoom, entryLabel, leaveRoom, roomOf, roomsAt } from './rooms';
export { glanceOf, type Glance } from './glance';
export { catchesLie, moodOf, MOOD_WORDS, narrate, openness, say, subjectOf, talkOptions, type Subject, type TalkOption } from './dialogue';
export { metCard, metRows, type MetRow } from './met';
export { answer, callOut, faceDown, faceHint, parleyRows, parleyView, speakerOf, voiceTo, weigh, type Parley, type ParleyRow } from './parley';
export { answerPrelude, dealt, fateLine, openPrelude, preludeDue, preludeView, type Fate, type PreludeView } from './prelude';
export { choose, heldChoice, heldOf, heldPrice, heldView, markDays, markTrust, owes, rescuerOf, takenBy, winnerOf, type Held, type Winner } from './defeat';
export { cleanSchools, kingdomsNear, memberLines, memberOf, patronOf, practiceWith, rankIn, patronLink, rankTrust, sparLine, standingOf, standingWords, startSpar, trialWith, type Spar, type TrialView } from './schools';
export { cleanHands, dismissHand, followMost, followers, greedyHand, handOf, handView, handsOf, handsSeason, hire, hireOffers, keptWords, loyaltyWord, plotsOf, setFollow, setWord, standFollowers, stepHands, stewardAt, storeHere, storeOf, takeKept, type HandView, type Offer } from './hire';
export { cleanPillars, mark, marksFor, mightWord, PILLAR_NAMES, pillarsLine, pillarsNow, pillarsOf, readsFrom, type Pillar, type Pillars } from './pillars';
export { emptied } from './refill';
export { enterHome, enterPlace } from './world';
export { shopPrice, shopStock, stockPlace } from './shops';
export { boardWhy } from './pricewords';
export { agoWords, headlineOf } from './headline';
export { canWait, daysWords, learnPlace, lieInWait, partySpeed, ride, ridesFrom, ridesShut, travel, tripTo, useWaystone, waystoneTo, type Ride, type Trip } from './travel';
export { buildingName, gatesOf, lotsOf, markPlan, placeDef, placePlan, wildPlan, placeSize, placeTitle, placeWords, postIn, type Lot, type LotUse, type RoadGate } from './nodes';
