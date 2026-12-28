// LOSING TO PEOPLE (Phase 4 of the overworld, piece 6: docs/OVERWORLD_PHASE4.md). The rules: src/sim/defeat.ts.
// Every number here is Fable's pick (docs/DECISIONS.md, "Phase 4, piece 6").

export type Outcome = 'robbed' | 'cell' | 'labour' | 'experiment' | 'rescued' | 'execute';

export const OUTCOME_NAMES: Record<Outcome, string> = { robbed: 'ROBBED', cell: 'IMPRISONED', labour: 'FORCED LABOUR', experiment: 'EXPERIMENTED ON', rescued: 'RESCUED', execute: 'LEFT FOR DEAD' };

/**
 * BROKEN (Reset Pass 1, piece 1B; the owner, archive N153: "Losing all HP should leave you Broken"). A fall to people
 * or to beasts on the land: the party lies where it fell for `lie` of a day, then is weak for `days`: its blows are
 * worth `damage`, its health `health`, its legs `speed` of what they were. A night in a bed, or a sit at a sacred
 * peak, cuts what is left in half (once a day); a healer mends it for `healer` gems for each day left. Counted in the
 * world's days (the owner's pick 16). All Fable's first numbers (docs/ACT1_RESET_PLAN.md, 5.3).
 */
export const BROKEN = { lie: 0.25, days: 2, damage: 0.6, health: 0.7, speed: 0.85, healer: 40 };

export const DEFEAT = {
  grace: 1, // days: nobody is taken twice in a day (a second fall within it is an ordinary one)
  most: 6, // days: the longest any captivity lasts (the guarantee: free within six days, pressing nothing)
  near: 14, // tiles: with no blow to go by, the one who won is the nearest of the people who fight you within this
  /** what a party with no named leader does with you, by its kind: weights (a row that cannot be done is left out) */
  rows: {
    band: { robbed: 55, labour: 35, execute: 10 },
    runaway: { robbed: 100 },
    patrol: { cell: 92, execute: 8 },
    host: { cell: 75, execute: 25 },
    caravan: { cell: 100 },
    carriage: { cell: 100 },
  } as Record<string, Partial<Record<Outcome, number>>>,
  /**
   * What a named winner does, from his own temper (his sliders, -100 to 100): he hands you to the law by his honour,
   * a school's own takes you to the school, and one both faithless and bold leaves you for dead.
   */
  person: { cell: { base: 50, honor: 0.4 }, experiment: { base: 60, cunning: 0.4 }, execute: { base: -10, honor: -0.5, bold: 0.3 } },
  cell: { days: [2, 4] as [number, number], price: 25, breakout: 60 }, // price: gems a day still to serve, to be let out; breakout: gems put on your head for breaking out
  labour: { days: [3, 5] as [number, number], buy: 30, slip: { base: 30, per: 12, fail: 1 } }, // buy: gems a day still to work; slip: the chance in 100 to slip away, so much more a point of Perception; a failed try costs a day more
  experiment: { days: 3, mark: 10, trust: -8, hp: 0.9 }, // you wake so many days later; the mark lasts so many days: people trust you less (`hp` is not used yet: no health is taken)
  rescue: { roads: 1, aff: 25, trust: 35, owed: 8 }, // one who cares: he lives within so many roads, and likes or trusts you this much; so many debts are remembered
  yours: 6, // how many things of yours a camp's chest remembers (the rest is sold on)
};

/** What is told, in the world's words. `{who}`: the one who won; `{place}`: where you are. */
export const DEFEAT_LINES: Record<Outcome, string> = {
  robbed: '{who} strip you of what you carried and leave you in the road. It lies in their camp now.',
  cell: 'You wake on a cell\'s straw in {place}. What you carried is in the Hall\'s chest.',
  labour: 'You wake in {place} with a pick in your hands.',
  experiment: 'You wake at the gate of {place}, days later. There is a mark on you that was not there.',
  rescued: '{who} carried you out. Nothing is lost. You owe a life.',
  execute: '{who} had no use for you alive.',
};
