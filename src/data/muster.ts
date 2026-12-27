// THE PEOPLE OF THE ROADS, LIVE (the continuous world, piece 3; the plan is docs/OVERWORLD_CONTINUOUS.md): the numbers
// of a party of the roads made bodies on the land (src/sim/muster.ts), of its cart (src/sim/carts.ts) and of a meeting
// in the open (src/sim/roads.ts). Who fights for whom is still a row of PARTY_KINDS (src/data/parties.ts); what is
// asked of you and what a robbery costs are still ROAD and WANTED (src/data/roads.ts).

import { LAND_LINES } from './continent';

export const MUSTER = {
  most: LAND_LINES.parties, // (6) parties as bodies at once: the nearest. The rest stay marks on the map (the plan's section 7)
  bodies: LAND_LINES.bodies, // (80) bodies on the map in all, beasts and bandits of a camp counted: a party that would pass it stays a mark
  near: 36, // tiles: a party this near the party of players becomes bodies...
  far: 50, // ...and one this far is a row of numbers again, and what happened to it is written back
  jump: 14, // tiles: a column whose true place on its road is this far from where its head walks (the clock jumped, it turned at a gate, it went through a town) is set down afresh
  spacing: 1.5, // tiles between one of a column and the next
  clear: 0.75, // a spot "so many tiles short" of somebody on a road is at least this share of it away in a straight line too (a band sees 10 tiles; a quick walk sets down 16 short: src/sim/muster.ts, shortOf)
  cart: 3, // how many ranks of people a cart with its mule takes in its column (a cart's picture is four tiles long)
  file: 0.55, // tiles to each side of the road's middle its two files walk
  hurry: 1.7, // times its own pace a body may make to regain its place in the column
  pace: { least: 34, most: 260 }, // pixels a second: a column is never slower than this on the screen, nor faster
  rejoin: 150, // pixels a second: a body walking back to its column after a fight
  watch: 7, // tiles: a body at peace turns to look at whoever of you comes this near
  leash: 20, // tiles: a party you fought and ran from gives you up when none of you is this near any of it...
  cool: 4, // ...for this many seconds; it walks back to its road, and comes at you again on sight
  sight: 11, // tiles: how far a party that has fought you, or wants you, sees
  // A BAND, at its road's ambush place
  band: {
    sight: 10, // tiles from the ambush place: it steps out when one of you comes this near
    ask: 6, // tiles: this near, it asks its toll
    push: 2.6, // tiles: unpaid and this near its line, it draws steel
    away: 16, // tiles: nobody this near for `back` seconds, and it goes back into the trees
    back: 6,
    hide: [3, 8] as [number, number], // tiles from the road's middle it lies: no nearer, no further
    paidDays: 1, // a band that was paid lets you by for this long
  },
  // A PATROL, when its kingdom has a price on your head
  patrol: {
    ask: 4, // tiles: this near, it asks the price
    grace: 7, // seconds after you close the question unanswered, in its sight, until it draws steel
    lose: 9, // seconds out of its sight, and it has lost you
    pace: 150, // pixels a second it comes after you (you walk 190)
  },
  // A CART STOPPED BY A BAND, as the world's dice decided the day it set out: shown, not fought
  halt: { near: 5, seconds: 9 }, // tiles from the ambush place it halts; how long it stands
  // THE LAST OF A CART'S PEOPLE, running (his rule is ROAD.runs)
  witness: { ahead: 44, away: 34, gate: 2 }, // tiles down the road he makes for at a time; this far from every one of you he has got away; this near the road's end he is through the gate
  // A HOST ON THE ROAD (question 3 of the plan, the owner's yes: N146)
  host: { most: 12, tail: 6 }, // bodies at once (BATTLE.host.onScreen); slots behind the column's last where the next of the host comes up
};

export const CARTS = {
  lock: { hp: 90, perLevel: 45 }, // a cart's lock: its health, and more for each level of its road
  piece: 10, // units of a good in one piece of a load on the ground...
  pieces: 14, // ...and at most this many pieces of one good (a bigger load falls in bigger pieces)
  burst: 150, // how far the pieces scatter from a cart broken open
};
