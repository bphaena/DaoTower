// THE CONDUCTOR OF A SEASON (Phase 3 of the overworld, piece 1). A season's rules are the settlements' and the
// factions' (src/sim/settlements.ts, the second layer); the roads are a layer above them (src/sim/parties.ts: events
// and traces). The owner's standing rule A5: a lower layer never calls up. So this file, which sits above both, is
// the one place that hands the roads' steps to the season's rules. EVERYTHING THAT TURNS A SEASON CALLS `tickSeason`
// HERE: the calendar when the days are lived (src/sim/calendar.ts), a world's pre-run and a world made again from
// its seed and its date (src/sim/worldgen.ts), the tests.

import type { Overworld } from './overworld';
import { launchHost, settleLeft } from './battle';
import { ROADS } from './parties';
import { lifeRoll } from './people';
import { settleSeason } from './settlements';

/** What the roads hand down to the season's rules: their two steps, and how a host is sent (src/sim/battle.ts). */
const HANDS = { ...ROADS, host: launchHost };

/** One season of a world's rules, with its roads: called once for every season that turns, with the clock on the first moment of the new season. */
export function tickSeason(o: Overworld, prerun = false): void {
  settleLeft(o); // (a host that waits at a gate with nobody inside to fight it: the weights settle it before the season's rules begin)
  settleSeason(o, prerun, HANDS);
  lifeRoll(o); // (THE PEOPLE, a layer above: they read what the season did and never write to it. A world in its pre-run has none yet: src/sim/people.ts)
}
