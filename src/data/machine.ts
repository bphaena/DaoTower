// THE SLOT MACHINES' NUMBERS, second version (owner, 2026-12-20 and 2026-12-21). You lock the reels you want to
// keep and spin the rest. A pull re-rolls the numbers of each spinning part ("regular spins should just give you
// stats"), and is paid for in gems and in durability ("part of what you pay with is durability and if you hit 0
// durability there's a chance for each part to downgrade"). A weapon's first pull is free and safe ("the first
// roll should always be free and have no chance of regression").
//
// The owner wants about ten machines, "from the basic ones you can find in the overworld to super specific and
// advanced ones you can find in the dungeons": EACH MACHINE IS ONE ROW HERE. A new machine is a new row, not new
// code. There is one so far. Every number is a first guess.

export interface MachineDef {
  id: string;
  name: string;
  costPerReel: number; // gems: this much of the furnace's old price for a weapon of that part's rarity, for each spinning reel
  wearPerReel: number; // durability each spinning reel costs
  firstFree: boolean; // a weapon's first pull, and your first pull at this machine in a life, cost nothing, wear nothing and risk nothing (owner: "C both")
  // good fortune: a spinning part can come up one tier better. (Until the heat bar and the feature screen are
  // built, this is how a part rises. They will take its place.)
  up: number; // the chance, for a grey part...
  upDecay: number; // ...times this for every tier it already has
  // the pull that takes the weapon to 0 durability breaks it: each spinning part may drop one tier
  drop: number; // the chance, up to gold
  dropAboveGold: number; // "roll a part above gold should have a higher chance of regressing"
}

export const MACHINES = {
  furnace: {
    id: 'furnace', name: 'Furnace of Nine Fortunes',
    costPerReel: 1 / 3, // (so three reels cost what a refining did)
    wearPerReel: 5, // a pull of all three reels: 15 of a weapon's 100
    firstFree: true,
    up: 0.16, upDecay: 0.8,
    drop: 0.25, dropAboveGold: 0.5,
  },
} satisfies Record<string, MachineDef>;

/** The machine in use. (There is one. When there are more, the place you spin at says which.) */
export const MACHINE: MachineDef = MACHINES.furnace;
