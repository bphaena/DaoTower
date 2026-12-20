// THE SLOT MACHINE'S RULES (owner, 2026-12-19). Parts "can be re rolled with a chance to upgrade or downgrade
// the part (down grade is a super low chance that grows as you roll it and goes back down as you use it)".
// You lock the reels you want to keep and spin the rest; the price goes by how many spin. A breakthrough is the
// jackpot: every reel of the weapon spinning, and every one landing an upgrade. Every number is a first guess.

export const MACHINE = {
  costPerReel: 1 / 3, // of the furnace's old price for a weapon of that part's rarity (so three reels cost what a refining did)
  up: 0.16, // the chance a spinning part comes up one tier better...
  upDecay: 0.8, // ...times this for every tier it already has
  downBase: 0.01, // the chance it comes up one tier worse...
  downPerPull: 0.03, // ...plus this for every recent pull of that part...
  downMax: 0.35, // ...never more than this
  restHits: 15, // "goes back down as you use it": this many landed hits with the weapon forget one pull on every part
};
