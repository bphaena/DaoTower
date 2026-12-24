// THE SLOT MACHINES' NUMBERS, second version (owner, 2026-12-20 and 2026-12-21). You lock the reels you want to
// keep and spin the rest. A pull re-rolls the numbers of each spinning part ("regular spins should just give you
// stats"), and is paid for in gems. A weapon's first pull is free ("the first roll should always be free and have
// no chance of regression").
//
// A PULL WEARS NOTHING, AND MENDS A LITTLE (owner, 2026-12-23, archive N122: "Spinning a weapon should not use
// durability anymore, in fact it should repair it, very slowly, and the cost of spinning should be discounted based
// on how damaged your weapon is (up to like 30% if it's under 30%) but over all should be a bit more expensive to
// spin, esp with a full health weapon."). Before that a pull was also paid for in durability (2026-12-20: "part of
// what you pay with is durability and if you hit 0 durability there's a chance for each part to downgrade"): that
// price, the pull that broke a weapon and the tier a part could drop are gone with it.
//
// The owner wants about ten machines, "from the basic ones you can find in the overworld to super specific and
// advanced ones you can find in the dungeons": EACH MACHINE IS ONE ROW HERE. A new machine is a new row, not new
// code. There is one so far. Every number is a first guess.
//
// HEAT AND THE FEATURE (owner, 2026-12-20: "a bar that charges from cold to hot and each pull heats it up a
// little, at full it gives a much higher chance of a 'feature'", "paying in with a valuable weapon should boost
// that meter", "It should also be harder to build for higher tier weapons"). A machine's heat is kept for a whole
// life (owner, 2026-12-21: "A"). In the feature each spinning part lands on a tier and takes it if it is better
// than its own. A fed weapon also makes the machine LEAN toward its tier ("It ups the odds of red parts but not
// just generally better rolls").
//
// EACH REEL LANDS ON A WHOLE NAMED PART (owner, 2026-12-22, archive N84, "I agree with A": "Three reels. Each lands
// on a whole part, for example "Gold Demon Core · Split Shot · Fireball piece". You lock the parts you like and spin
// the rest."). So a pull gives each spinning reel a new part of the same tier: what it is made of, its numbers, its
// passives, its ability or a piece of one. The small trait and skill reels of 2026-12-20 and 2026-12-22 are gone.
// WHAT A NEW PART IS MADE OF (owner, 2026-12-22, archive N88, "A agree, though feeding the machine the right items can
// skew that to roll other things"): the place the machine stands in, placeChance of the time; otherwise the part
// keeps its material. A machine in no land (the overworld) leaves the material alone. Every part of a fed weapon
// adds fedPerPart to the chance that a reel of the NEXT pull lands on one of the fed materials instead ("when
// multiple things are feed in at once they each contribute to the next roll").

export interface MachineDef {
  id: string;
  name: string;
  heatPrice: number; // a pull costs this much more at a full heat bar, and in proportion below (owner, archive N94: "each roll should already cost a bit more than the last (high heat spins should also cost more, so the heat meter could be used in some way to stop cheap fishing?)")
  costPerReel: number; // gems: this much of the furnace's old price for a weapon of that part's rarity, for each spinning reel
  mendPerReel: number; // durability each spinning reel gives back: "it should repair it, very slowly"
  wornOff: number; // the most a worn item takes off the price of a pull...
  wornAt: number; // ...which it does at this durability and below; from there up to a whole item the discount shrinks evenly to nothing
  placeChance: number; // a spinning reel lands on a part made of the material of the land the machine stands in, this often (else the part keeps its material)
  fedPerPart: number; // each part of a fed weapon adds this to the chance that a reel of the next pull lands on a fed material...
  fedMost: number; // ...up to this
  firstFree: boolean; // a weapon's first pull, and your first pull at this machine in a life, cost nothing (owner: "C both")
  // heat
  heatPerReel: number; // each spinning reel warms the machine this much
  heatFull: number; // the bar is full at this much heat, for a grey weapon...
  heatHarder: number; // ...and at this much more of it for every tier the weapon has ("harder to build for higher tier weapons")
  feedHeatMaterial: number; // a fed material warms it this much: "a little heat" (owner, archive N89). It counts as one part toward the next pull's materials, and leans toward no tier
  feedHeat: number; // a fed grey weapon warms it this much...
  feedHeatPerTier: number; // ...and this much more for every tier it has ("a valuable weapon should boost that meter")
  // the feature: parts rise only here
  feature: string; // its name
  featureCold: number; // the chance of it on a pull with a cold bar...
  featureWarm: number; // ...rising to this just under a full bar...
  featureFull: number; // ...and this at a full bar ("a much higher chance")
  featureAll: number; // in the feature a first reel says which spinning part it takes: this is the chance of ALL of them (owner, 2026-12-21: "A is good for now")
  featureTiers: number[]; // what a part taken by the feature lands on: the weight of each tier, grey first. It takes the tier if it is better than its own
  leanMult: number; // the tier the machine leans toward weighs this many times more (so better tiers are crowded out)
  riseOnPull: number; // outside the feature: the chance a spinning reel lands on a part one tier higher (owner, 2026-12-22: "maybe through a part upgrade on the reels as a 1 in 100 chance or something")
}

export const MACHINES = {
  furnace: {
    id: 'furnace', name: 'Furnace of Nine Fortunes',
    heatPrice: 1, // (double at a full bar; a grey weapon's pull of three reels: about 15% more each time)
    // (owner, archive N122: "over all should be a bit more expensive to spin, esp with a full health weapon". Fable's
    // first guesses: a whole item's pull costs 35% more than it did (three reels cost a third of the old refining
    // each: 1/3; now 0.45), and an item at 30% durability or less pays 30% less than that, so about 5% less than
    // before; in between the discount shrinks evenly. A pull of all three reels mends 3 of an item's 100.)
    costPerReel: 0.45,
    mendPerReel: 1,
    wornOff: 0.3, wornAt: 30,
    placeChance: 2 / 3, fedPerPart: 0.15, fedMost: 0.9, // (one fed weapon of three parts: 45%)
    firstFree: true,
    // (owner, 2026-12-22, archive N100: the machine "stop[s] giving a reason to spin after 2-3 spins maybe 5 at most per
    // piece". By then the numbers are near their best, and what is left to win is a tier, which only the fire gives:
    // so the bar fills sooner (was 0.05: 7 pulls), a warm machine wakes more often (was 0.15), and a reel lands a tier
    // better by itself 1 time in 33 (was 1 in 100). Fable's first guesses.)
    heatPerReel: 0.08, heatFull: 1, heatHarder: 0.25, // a grey weapon: 5 pulls of all three reels fill it; a gold one: 9
    feedHeatMaterial: 0.05, feedHeat: 0.2, feedHeatPerTier: 0.15, // grey 0.2, red 0.65, gold 0.8
    feature: 'True Fire',
    featureCold: 0.02, featureWarm: 0.25, featureFull: 0.6,
    featureAll: 0.25,
    featureTiers: [10, 22, 26, 20, 13, 5, 2, 0.6], // a grey part rises 9 times in 10; a gold part about 1 in 13 ("anything above being rare")
    leanMult: 4,
    riseOnPull: 0.03,
  },
} satisfies Record<string, MachineDef>;

/** The machine in use. (There is one. When there are more, the place you spin at says which.) */
export const MACHINE: MachineDef = MACHINES.furnace;
