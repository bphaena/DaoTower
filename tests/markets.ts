// A WATCH ON A WORLD'S MARKETS, for the tests that run worlds a long time (Phase 2 of the overworld, piece 1; the
// owner's standing rule B3). It is called once a year of a world's run and keeps what the health lines are asked of:
// whether every store and every price is a number within its bounds, how far each price ranged, how often a good was
// dear or cheap, how long the longest shortage lasted and where, and how much moved along the roads. Used by
// tests/economy.test.ts (twenty worlds, fifty years), tests/longevity.test.ts (a thousand years) and the deep soak
// (`npm run world:soak`, ten thousand years).

import { ECON } from '../src/data/economy';
import { GOODS, GOOD_NAMES, YEAR_DAYS, type Good } from '../src/data/overworld';
import { dateOf } from '../src/sim/clock';
import { multsOf } from '../src/sim/economy';
import type { Overworld } from '../src/sim/overworld';
import { gems } from '../src/sim/pricewords';
import { isCapital } from '../src/sim/settlements';

const each = <T>(make: () => T): Record<Good, T> => ({ food: make(), ore: make(), wood: make(), lux: make() });

export class MarketWatch {
  years = 0;
  faults: string[] = []; // a store or a price that is not a number within its bounds: where and when (the first few)
  low = each(() => Infinity); high = each(() => 0); // the lowest and the highest price each good ever had, as times its usual
  dear = each(() => 0); cheap = each(() => 0); seen = each(() => 0); // place-years in which it was dear, cheap, looked at
  spread = each(() => 0); // the ninth decile of its price over the first, summed over the years (see `spreadOf`)
  flows = 0; dry = 0; // loads moved, summed over the years looked at; years in which nothing moved
  longest = { years: 0, g: 'food' as Good, where: '', until: 0 }; // the longest unbroken shortage of one good in one place
  private since = new Map<string, number>(); // "<settlement>:<good>" -> the year its shortage was first seen
  private runs = new Map<string, number>(); // "<settlement>:<good>" -> the longest its shortage ever ran, in years
  private places = 0; // settlements at the last look
  crown = each(() => 0); crowns = 0; // each good's price in the capitals, summed over the capital-years looked at; those years

  constructor(readonly seed: number) {}

  /** Look at the world's markets as they stand today. */
  look(o: Overworld): void {
    this.years++;
    const year = dateOf(o.day).year, mults = each<number[]>(() => []), live = new Set<string>();
    for (const s of o.settlements) {
      const m = multsOf(o, s);
      if (isCapital(o, s)) { this.crowns++; for (const g of GOODS) this.crown[g] += m[g]; }
      for (const g of GOODS) {
        const have = s.stores[g], x = m[g];
        if (!(Number.isFinite(have) && have >= 0)) this.fault(`year ${year}, ${s.name}: holds ${have} ${GOOD_NAMES[g]}`);
        if (!(Number.isFinite(x) && x >= ECON.floor - 1e-9 && x <= ECON.ceiling + 1e-9)) this.fault(`year ${year}, ${s.name}: ${GOOD_NAMES[g]} costs ${x} times its usual`);
        mults[g].push(x);
        this.low[g] = Math.min(this.low[g], x); this.high[g] = Math.max(this.high[g], x);
        this.seen[g]++;
        if (x >= ECON.dear) this.dear[g]++;
        if (x <= ECON.cheap) this.cheap[g]++;
        const key = `${s.id}:${g}`;
        if (x >= ECON.shortAt) {
          live.add(key);
          if (!this.since.has(key)) this.since.set(key, year);
          const n = year - this.since.get(key)! + 1;
          if (n > this.longest.years) this.longest = { years: n, g, where: s.name, until: year };
          if (n > (this.runs.get(key) ?? 0)) this.runs.set(key, n);
        }
      }
      for (const v of s.books ?? []) if (!Number.isFinite(v)) this.fault(`year ${year}, ${s.name}: its books hold ${v}`);
    }
    for (const key of [...this.since.keys()]) if (!live.has(key)) this.since.delete(key);
    this.places = o.settlements.length;
    for (const g of GOODS) {
      const m = mults[g].sort((x, y) => x - y);
      if (m.length) this.spread[g] += m[Math.floor(m.length * 0.9)] / m[Math.floor(m.length * 0.1)];
    }
    for (const f of o.flows ?? []) if (!(Number.isFinite(f.n) && f.n >= 1)) this.fault(`year ${year}: a load of ${f.n} ${GOOD_NAMES[f.g]}`);
    this.flows += (o.flows ?? []).length;
    if (!(o.flows ?? []).length) this.dry++;
  }
  private fault(s: string): void { if (this.faults.length < 6) this.faults.push(`world ${this.seed}, ${s}`); }

  /** How many times dearer a good is where it is dear than where it is cheap, on an average day (the ninth decile of its prices over the first). */
  spreadOf(g: Good): number { return this.years ? this.spread[g] / this.years : 1; }
  /** The share of place-years in which a good was dear, and in which it was cheap. */
  dearShare(g: Good): number { return this.seen[g] ? this.dear[g] / this.seen[g] : 0; }
  cheapShare(g: Good): number { return this.seen[g] ? this.cheap[g] / this.seen[g] : 0; }
  /** How many shortages (one good in one place) ran longer than so many years, and that as a share of every good in every place. */
  stuck(years: number): number { let n = 0; for (const v of this.runs.values()) if (v > years) n++; return n; }
  stuckShare(years: number): number { return this.places ? this.stuck(years) / (this.places * GOODS.length) : 0; }
  /** What a good costs in a capital on an average day, as times its usual price. */
  crownMult(g: Good): number { return this.crowns ? this.crown[g] / this.crowns : 1; }
  /** Loads moved along the roads in an average season looked at. */
  get loads(): number { return this.years ? this.flows / this.years : 0; }

  /** The watch in one line, for a summary. */
  words(): string {
    const pct = (x: number): string => `${Math.round(x * 100)}%`;
    const goods = GOODS.map((g) => `${GOOD_NAMES[g].toLowerCase()} ${gems(ECON.base[g] * this.low[g])} to ${gems(ECON.base[g] * this.high[g])} gems (high ${pct(this.dearShare(g))} of the time, cheap ${pct(this.cheapShare(g))})`).join('; ');
    return `prices: ${goods}; in the capitals luxuries at ${this.crownMult('lux').toFixed(2)} and ore at ${this.crownMult('ore').toFixed(2)} times the usual; ${Math.round(this.loads)} loads a season; the longest shortage ${this.longest.years ? `${this.longest.years} years (${GOOD_NAMES[this.longest.g].toLowerCase()} in ${this.longest.where}, to year ${this.longest.until})` : 'none'}`;
  }
}

/** A world run on for so many years with nobody acting in it, its markets looked at once a year. */
export function watchMarkets(o: Overworld, years: number, advance: (o: Overworld, day: number) => void): MarketWatch {
  const w = new MarketWatch(o.seed), born = o.day;
  w.look(o);
  for (let y = 1; y <= years; y++) { advance(o, born + y * YEAR_DAYS); w.look(o); }
  return w;
}
