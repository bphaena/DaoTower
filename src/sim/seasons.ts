// THE CONDUCTOR OF A SEASON (Phase 3 of the overworld, piece 1). A season's rules are the settlements' and the
// factions' (src/sim/settlements.ts, the second layer); the roads are a layer above them (src/sim/parties.ts: events
// and traces). The owner's standing rule A5: a lower layer never calls up. So this file, which sits above both, is
// the one place that hands the roads' steps to the season's rules. EVERYTHING THAT TURNS A SEASON CALLS `tickSeason`
// HERE: the calendar when the days are lived (src/sim/calendar.ts), a world's pre-run and a world made again from
// its seed and its date (src/sim/worldgen.ts), the tests.

import type { Overworld } from './overworld';
import { ROADS } from './parties';
import { settleSeason } from './settlements';

/** One season of a world's rules, with its roads: called once for every season that turns, with the clock on the first moment of the new season. */
export function tickSeason(o: Overworld, prerun = false): void {
  settleSeason(o, prerun, ROADS);
}
