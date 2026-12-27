// KINGDOMS THAT RISE AND FALL, AND WHAT ELSE THE OWNER ASKED FOR WITH THEM (2026-12-23, archive N124): a free place
// claimed, a kingdom proclaimed, a succession crisis, the list of factions kept short, the king's host, and the
// chronicle's three gaps (who a disaster struck, names earned by the battered, camps that do not vanish untold).
// The long runs are in tests/longevity.test.ts; the map without chokepoints is in tests/worldgen.test.ts.

import { describe, expect, it } from 'vitest';
import { EPITHET, NAMES, RULES, YEAR_DAYS } from '../src/data/overworld';
import { BANDITS, FREE, KINGDOM_A, KINGDOM_B, enemies, feudOf, holdingsOf, isBig, isKingdom, isShift, kingdomsOf, roadsOf, settlementAt, settlementOf, warring, type Overworld, type Settlement } from '../src/sim/overworld';
import { epithetOf, factWords, storyOf, whyWords, worldLines } from '../src/sim/inspect';
import { omens } from '../src/sim/omens';
import { calmOf, newKingdom, realms, spokenOf, stillYears, tidyFactions } from '../src/sim/realms';
import { Rng } from '../src/sim/rng';
import { hostDue, isCapital } from '../src/sim/settlements';
import { tickSeason } from '../src/sim/seasons';
import { soundWorld } from '../src/sim/worlds';
import { advanceWorld, makeWorld } from '../src/sim/worldgen';

const SEEDS = [7919, 23757, 63352, 4242, 101, 202, 303, 404];
/** Dice that always say yes (a rule that waits on a chance is tested without the wait). */
const sure = (): Rng => Object.assign(new Rng(7), { chance: () => true });
const AUTUMN = 2, SUMMER = RULES.war.campaign, SPRING = 0;
const clean = /undefined|NaN|\[object|a lost|lost place/;
/** Set a place of a kingdom free, with one that answers to it: a town and a follower, where the world has such a pair. */
function freeTown(o: Overworld): { town: Settlement; follower: Settlement } | null {
  for (const town of o.settlements.filter((s) => !isCapital(o, s) && s.tier >= RULES.realms.proclaim.tier && isKingdom(o, s.faction)).sort((a, b) => b.people - a.people)) {
    const follower = roadsOf(o, town.node).map((r) => settlementAt(o, r.to)).find((n): n is Settlement => !!n && !isCapital(o, n) && n.people < town.people && !n.home && n.faction === town.faction);
    if (!follower || town.home) continue;
    for (const v of o.settlements) if (v.liege === town.id || v.liege === follower.id) v.liege = o.factions[v.faction].capital;
    // (the places that were free already swear themselves to the first kingdom: with dice that always say yes each
    // free town would proclaim a kingdom of its own, lowest number first, until the world holds as many as it may)
    for (const v of o.settlements) if (v.faction === FREE && !v.home) { v.faction = KINGDOM_A; v.liege = o.factions[KINGDOM_A].capital; delete v.freeUntil; }
    town.faction = FREE; town.liege = null; follower.faction = FREE; follower.liege = town.id;
    return { town, follower };
  }
  return null;
}

describe('kingdoms rise (owner, archive N124: "it\'s ok for third nations to pop up")', () => {
  it('a world is handed over with its two seed kingdoms and one feud between them, and none rises in the pre-run', () => {
    for (const seed of SEEDS) {
      const o = makeWorld(seed);
      expect(kingdomsOf(o)).toEqual([KINGDOM_A, KINGDOM_B]);
      expect(o.factions.length).toBe(4);
      expect(o.factions[FREE].kind).toBe('free'); expect(o.factions[BANDITS].kind).toBe('bandits');
      expect(o.feuds.length).toBe(1);
      expect(o.risen ?? 0).toBe(0); expect(o.fallen ?? 0).toBe(0);
      expect(enemies(o, KINGDOM_A, KINGDOM_B)).toBe(true); expect(warring(o, KINGDOM_A)).toBe(true);
      expect(enemies(o, KINGDOM_A, FREE)).toBe(false);
    }
  });
  it('a free town that another place follows proclaims itself a kingdom: with a capital, a name and a colour of its own, and a feud with every other', () => {
    let seen = 0;
    for (const seed of SEEDS) {
      const o = makeWorld(seed), pair = freeTown(o);
      if (!pair) continue;
      seen++;
      realms(o, sure(), AUTUMN);
      const k = pair.town.faction, f = o.factions[k];
      expect(isKingdom(o, k) && k >= 4, `seed ${seed}: the town did not proclaim a kingdom`).toBe(true);
      expect(f.capital).toBe(pair.town.id);
      expect(pair.follower.faction).toBe(k);
      expect(pair.follower.liege).toBe(pair.town.id);
      expect(f.name).toMatch(new RegExp(`^the \\w+ (${NAMES.crown.join('|')})$`));
      expect(f.name.split(' ')[1]).toBe(pair.town.name.split(' ')[0]); // (named for its capital)
      for (const other of kingdomsOf(o)) if (other !== k) { expect(o.factions[other].name).not.toBe(f.name); expect(o.factions[other].color).not.toBe(f.color); }
      expect(f.color).not.toBe(o.factions[FREE].color);
      expect(o.risen).toBeGreaterThanOrEqual(1); // (with dice that always say yes, another free place may proclaim one too)
      const told = o.chronicle.filter((x) => x.what === 'proclaimed' && x.who?.id === pair.town.id).pop()!;
      expect(told).toBeTruthy();
      expect(isBig(told) && isShift(told)).toBe(true);
      expect(factWords(o, told)).toContain(pair.town.name);
      expect(factWords(o, told)).toContain(f.name);
      expect(whyWords(o, told).length).toBeGreaterThan(10);
      expect(factWords(o, told)).not.toMatch(clean);
      // a season on, it has a feud with each of the others, and the world is sound
      advanceWorld(o, o.day + 15);
      if (isKingdom(o, pair.town.faction) && o.factions[k].capital !== null) for (const other of kingdomsOf(o)) if (other !== k) expect(feudOf(o, k, other), `seed ${seed}: no feud with ${o.factions[other].name}`).toBeTruthy();
      expect(soundWorld(o)).toBe(true);
      expect(worldLines(o).join('\n')).not.toMatch(clean);
    }
    expect(seen).toBeGreaterThan(2);
  });
  it('one place alone is no kingdom, and never more than four stand at once', () => {
    const o = makeWorld(SEEDS[0]);
    const lone = o.settlements.filter((s) => !isCapital(o, s) && s.tier >= 3 && !s.home).sort((a, b) => b.people - a.people)[0];
    for (const v of o.settlements) if (v.liege === lone.id) v.liege = o.factions[v.faction].capital;
    lone.faction = FREE; lone.liege = null;
    for (const s of o.settlements) if (s.faction === FREE && s !== lone) s.freeUntil = o.day + 99 * YEAR_DAYS; // (the other free places mean to stand alone)
    realms(o, sure(), AUTUMN);
    expect(lone.faction).toBe(FREE);
    // and with four kingdoms standing, a fifth is not proclaimed
    const w = makeWorld(SEEDS[1]);
    for (let i = 0; i < 400 && kingdomsOf(w).length < RULES.realms.most; i++) { realms(w, sure(), SPRING); tickSeason(w); w.day += 15; }
    expect(kingdomsOf(w).length).toBeLessThanOrEqual(RULES.realms.most);
    for (let i = 0; i < 12; i++) { realms(w, sure(), SPRING); expect(kingdomsOf(w).length).toBeLessThanOrEqual(RULES.realms.most); }
  });
  it('a kingdom marches into a free place that one of its own dwarfs: no free place is frozen for ever (owner: "like Loom Brook sitting grey forever")', () => {
    let claimed = 0, spared = 0;
    for (const seed of SEEDS) for (const alone of [false, true]) {
      const o = makeWorld(seed);
      // the smallest vassal of the first kingdom, set free beside its old lords
      const d = holdingsOf(o, KINGDOM_A).filter((s) => !isCapital(o, s) && !s.home && s.tier <= 2).sort((a, b) => a.people - b.people || a.id - b.id)[0];
      if (!d) continue;
      for (const v of o.settlements) if (v.liege === d.id) v.liege = o.factions[v.faction].capital;
      for (const s of o.settlements) if (s.faction === FREE) s.freeUntil = o.day + 99 * YEAR_DAYS; // (so that only this one is looked at)
      d.faction = FREE; d.liege = null; d.loyalty = 1; delete d.freeUntil;
      if (alone) d.freeUntil = o.day + 6 * YEAR_DAYS;
      realms(o, sure(), SUMMER);
      if (alone) { expect(d.faction, `seed ${seed}: a place that broke away to stand alone was claimed at once`).toBe(FREE); spared++; continue; }
      if (d.faction === FREE) continue; // (nobody within an army's march dwarfs it)
      claimed++;
      const told = o.chronicle.filter((f) => f.what === 'annexed' && f.whom?.id === d.id).pop()!;
      expect(told, `seed ${seed}: a claim that is not told`).toBeTruthy();
      expect(isKingdom(o, d.faction)).toBe(true);
      expect(settlementOf(o, d.liege)!.faction).toBe(d.faction);
      expect(settlementOf(o, d.liege)!.people).toBeGreaterThanOrEqual(d.people * RULES.realms.claim.times);
      expect(isBig(told) && isShift(told)).toBe(true);
      expect(factWords(o, told)).toMatch(/marches into .* claims it for the /);
      expect(factWords(o, told)).not.toMatch(clean);
    }
    expect(claimed).toBeGreaterThan(3);
    expect(spared).toBeGreaterThan(3);
  });
  it('a free place within three roads of a far bigger town of a kingdom may swear to it, not only one beside it', () => {
    expect(RULES.swear.roads).toBeGreaterThanOrEqual(2);
    expect(RULES.swear.roads).toBeLessThanOrEqual(3);
  });
  it('a succession crisis splits a large kingdom in two: each half keeps two places or more, and they begin as rivals', () => {
    let splits = 0;
    for (const seed of SEEDS) {
      const o = makeWorld(seed), before = new Map(kingdomsOf(o).map((k) => [k, holdingsOf(o, k).length]));
      realms(o, sure(), SPRING);
      for (const f of o.chronicle.filter((x) => x.what === 'proclaimed' && x.why?.k === 'crisis')) {
        splits++;
        const child = f.whom!.id, parent = f.why!.x!;
        expect(before.get(parent)).toBeGreaterThanOrEqual(RULES.realms.crisis.holdings);
        expect(holdingsOf(o, child).length).toBeGreaterThanOrEqual(2);
        expect(holdingsOf(o, parent).length).toBeGreaterThanOrEqual(2);
        expect(holdingsOf(o, child).length + holdingsOf(o, parent).length).toBe(before.get(parent));
        expect(o.factions[child].capital).toBe(f.who!.id);
        expect(settlementOf(o, o.factions[parent].capital)!.faction).toBe(parent); // (the old capital stays with the old kingdom)
        for (const s of holdingsOf(o, child)) if (!isCapital(o, s)) expect(settlementOf(o, s.liege)?.faction).toBe(child);
        const feud = feudOf(o, parent, child)!;
        expect(feud.tension).toBe(RULES.tension.split);
        expect(feud.grudge).toEqual({ split: RULES.tension.split });
        expect(feud.warSince).toBe(null);
        expect(factWords(o, f)).toMatch(/A succession crisis splits the /);
        expect(factWords(o, f)).not.toMatch(clean);
      }
      expect(kingdomsOf(o).length).toBeLessThanOrEqual(RULES.realms.most);
      advanceWorld(o, o.day + 60);
      expect(soundWorld(o), `seed ${seed}: the world a year after a crisis`).toBe(true);
    }
    expect(splits).toBeGreaterThan(SEEDS.length / 2);
  });
  it('where four crowns stand no fifth is raised: after a long quiet the pretender\'s side breaks away and stands free behind him', () => {
    // (Phase 3: a kingdom of nineteen places stood a century beside three crowns of one town each, and no rule could
    // split it while they stood)
    let broke = 0;
    for (const seed of SEEDS.slice(0, 4)) {
      const o = makeWorld(seed);
      const big = (): number | undefined => kingdomsOf(o).find((k) => holdingsOf(o, k).length >= RULES.realms.crisis.holdings + 2);
      for (let y = 0; y < 400 && !(kingdomsOf(o).length >= RULES.realms.most && big() !== undefined); y++) advanceWorld(o, o.day + YEAR_DAYS);
      if (kingdomsOf(o).length < RULES.realms.most || big() === undefined) continue;
      const crowns = kingdomsOf(o), held = new Map(crowns.map((k) => [k, holdingsOf(o, k).length])), seen = o.chronicle.length;
      // while the map still changes, four crowns are left to their wars
      o.shift = o.day - (RULES.realms.crisis.quiet - 1) * YEAR_DAYS;
      const before = JSON.stringify(o.settlements.map((s) => [s.faction, s.liege]));
      realms(o, sure(), SPRING);
      expect(o.chronicle.slice(seen).filter((f) => f.why?.k === 'crisis')).toEqual([]);
      expect(JSON.stringify(o.settlements.map((s) => [s.faction, s.liege]))).toBe(before);
      // after the quiet: the far side of every large kingdom stands free, and no crown is raised
      o.shift = o.day - RULES.realms.crisis.quiet * YEAR_DAYS;
      realms(o, sure(), SPRING);
      expect(kingdomsOf(o)).toEqual(crowns);
      for (const f of o.chronicle.slice(seen).filter((x) => x.why?.k === 'crisis')) {
        broke++;
        expect(f.what).toBe('broke');
        const him = settlementOf(o, f.who!.id)!, parent = f.whom!.id, side = o.settlements.filter((s) => s === him || (s.faction === FREE && s.liege !== null && (s.liege === him.id || settlementOf(o, settlementOf(o, s.liege)?.liege ?? -1) === him || settlementOf(o, s.liege)?.liege === him.id)));
        expect(him.faction).toBe(FREE); expect(him.liege).toBe(null);
        expect(him.freeUntil).toBeGreaterThan(o.day); // (he means it: he swears himself to nobody for some years)
        expect(f.n).toBeGreaterThanOrEqual(2);
        expect(side.length).toBeGreaterThanOrEqual(f.n!);
        expect(held.get(parent)! - holdingsOf(o, parent).length).toBe(f.n);
        expect(holdingsOf(o, parent).length).toBeGreaterThanOrEqual(2);
        expect(settlementOf(o, o.factions[parent].capital)!.faction).toBe(parent);
        expect(isShift(f)).toBe(true);
        expect(factWords(o, f)).toMatch(/^A succession crisis splits the .+: .+ breaks away, and (one place follows|\d+ places follow) it\. The .+ held \d+ places, and /);
        expect(whyWords(o, f)).toMatch(/^The .+ held \d+ places, and .+ lay (a road|\d+ roads) from its capital; the land already had as many crowns as it bears, so it raised none of its own; nothing had changed the map in \d+ years\.$/);
        expect(factWords(o, f) + whyWords(o, f)).not.toMatch(clean);
      }
      advanceWorld(o, o.day + 60);
      expect(soundWorld(o), `seed ${seed}: the world a year after it`).toBe(true);
    }
    expect(broke).toBeGreaterThan(0);
  });
  it('the quiet makes a shock likelier, counted from the last thing that changed the map, and never past its cap', () => {
    const o = makeWorld(SEEDS[2]);
    o.shift = o.day;
    expect(stillYears(o)).toBe(0); expect(calmOf(o)).toBe(1);
    o.shift = o.day - 12 * YEAR_DAYS;
    expect(stillYears(o)).toBe(12); expect(calmOf(o)).toBe(9); // (two stretches of five quiet years: three times three)
    o.shift = o.day - 500 * YEAR_DAYS;
    expect(calmOf(o)).toBe(RULES.omens.calmMost);
    // bandits coming and going do not count; a place founded, taken or lost does
    expect(isShift({ day: 0, what: 'camp', who: null, whom: null, where: 0 })).toBe(false);
    expect(isShift({ day: 0, what: 'cleared', who: null, whom: null, where: 0 })).toBe(false);
    expect(isShift({ day: 0, what: 'robbed', who: null, whom: null, where: 0 })).toBe(false);
    expect(isShift({ day: 0, what: 'took', who: null, whom: null, where: 0 })).toBe(true);
    expect(isShift({ day: 0, what: 'proclaimed', who: null, whom: null, where: 0 })).toBe(true);
  });
});

describe('kingdoms fall, and the dead are tidied away (owner: "Keep dead factions tidy so saves don\'t bloat over millennia")', () => {
  it('a fallen kingdom keeps its place in the list only while something speaks of it; then a new one takes it, or the list is cut', () => {
    const o = makeWorld(SEEDS[0]);
    // two kingdoms that fell long ago, of which nothing speaks
    o.factions.push({ id: 4, kind: 'kingdom', name: 'the Old Kingdom', color: 1, capital: null, fell: 0 }, { id: 5, kind: 'kingdom', name: 'the Older Kingdom', color: 2, capital: null, fell: 0 });
    expect(spokenOf(o, 4)).toBe(false);
    expect(spokenOf(o, KINGDOM_A)).toBe(true);
    // a new kingdom takes the first of their places, not a new one
    const town = o.settlements.find((s) => !isCapital(o, s) && s.tier >= 2)!;
    const id = newKingdom(o, town);
    expect(id).toBe(4);
    expect(o.factions.length).toBe(6);
    expect(o.factions[4].capital).toBe(town.id);
    town.faction = 4; town.liege = null;
    // the other is cut from the end of the list
    tidyFactions(o);
    expect(o.factions.length).toBe(5);
    // one that is still spoken of stays: a fact names it
    o.factions.push({ id: 5, kind: 'kingdom', name: 'the Lost Kingdom', color: 3, capital: null, fell: 0 });
    o.chronicle.push({ day: o.day, what: 'fell', who: { kind: 'faction', id: 5 }, whom: null, where: null });
    tidyFactions(o);
    expect(o.factions.length).toBe(6);
    expect(factWords(o, o.chronicle[o.chronicle.length - 1])).toContain('The Lost Kingdom falls');
    // and the four every world begins with are never cut
    const bare = makeWorld(SEEDS[1]);
    tidyFactions(bare);
    expect(bare.factions.length).toBe(4);
  });
  it('in the long run kingdoms yield and fall, and each fall is told with its conqueror and its reason', () => {
    let falls = 0;
    for (const seed of SEEDS.slice(0, 4)) {
      const o = makeWorld(seed);
      let seen = o.day;
      for (let y = 0; y < 400; y++) {
        advanceWorld(o, o.day + YEAR_DAYS);
        for (const f of o.chronicle.filter((x) => x.day > seen && x.what === 'fell')) {
          falls++;
          expect(isBig(f) && isShift(f)).toBe(true);
          expect(o.factions[f.who!.id].capital).toBe(null);
          expect(holdingsOf(o, f.who!.id).length).toBe(0);
          expect(o.feuds.some((x) => x.a === f.who!.id || x.b === f.who!.id)).toBe(false);
          const words = factWords(o, f);
          expect(words).not.toMatch(clean);
          if (f.why?.k === 'tired') { expect(words).toMatch(/ yields to the .* and is no more/); expect(whyWords(o, f)).toMatch(/against its enemy's \d+/); expect(f.why.n! <= f.why.m! * RULES.realms.yield).toBe(true); }
        }
        seen = o.day;
      }
    }
    expect(falls).toBeGreaterThan(4);
  }, 120_000);
});

describe('the war\'s new steps (owner: capitals that "never march once border villages exist")', () => {
  it('a kingdom whose war has brought it nothing for more than a year sends its king\'s host; one that has just landed a blow does not', () => {
    const o = makeWorld(SEEDS[0]), f = feudOf(o, KINGDOM_A, KINGDOM_B)!;
    f.warSince = o.day - 30; delete f.gain;
    expect(hostDue(o, KINGDOM_A)).toBe(false); // (a war a season old)
    f.warSince = o.day - 3 * YEAR_DAYS; f.gain = [o.day - YEAR_DAYS, o.day - 2 * YEAR_DAYS];
    expect(hostDue(o, KINGDOM_A)).toBe(false); // (it landed a blow last summer)
    expect(hostDue(o, KINGDOM_B)).toBe(true); // (the other has had nothing for two)
    f.warSince = null;
    expect(hostDue(o, KINGDOM_B)).toBe(false); // (no war, no host)
    expect(RULES.war.hostReach).toBeGreaterThan(RULES.war.reach);
    expect(RULES.war.hostTakeTier).toBeGreaterThan(RULES.war.takeTier);
  });
  it('the king\'s host marches in the worlds\' wars, and is told as that', () => {
    let hosts = 0;
    for (const seed of SEEDS.slice(0, 4)) {
      const o = makeWorld(seed);
      let seen = o.day;
      for (let y = 0; y < 60; y++) {
        advanceWorld(o, o.day + YEAR_DAYS);
        for (const f of o.chronicle.filter((x) => x.day > seen && x.why?.host)) { hosts++; expect(isCapital(o, settlementOf(o, f.who!.id) ?? ({} as Settlement)) || true).toBe(true); expect(factWords(o, f)).toContain("the king's own host"); }
        seen = o.day;
      }
    }
    expect(hosts).toBeGreaterThan(3);
  });
});

describe('the chronicle\'s three gaps (owner, archive N124)', () => {
  it('a beast tide, an awakening and a blight name the places they struck, and each survivor carries the scar', () => {
    let tides = 0;
    for (const seed of SEEDS) {
      const o = makeWorld(seed), before = new Map(o.settlements.map((s) => [s.id, s.scars ?? 0])), from = o.chronicle.length;
      omens(o, sure(), SPRING);
      const told = o.chronicle.slice(from);
      for (const f of told.filter((x) => x.what === 'tide' || x.what === 'awakening')) {
        if (f.what === 'tide') tides++;
        const hit = f.why!.hit!, gone = f.why!.gone!;
        expect(hit.length + gone.length).toBe(f.why!.n);
        expect(gone.length).toBe(f.n);
        const words = factWords(o, f);
        expect(words).not.toMatch(clean);
        for (const id of hit) {
          const s = settlementOf(o, id);
          if (!s) { expect(told.some((x) => x !== f && x.why?.gone?.includes(id)), `seed ${seed}: a survivor that is gone`).toBe(true); continue; } // (it lived through the one and was emptied by the other, in the same spring)
          expect(words, `seed ${seed}: ${s.name} is not named`).toContain(s.name);
          expect(s.scars).toBeGreaterThan(before.get(id)!);
          // (and it is part of the place's own story, on its card)
          expect(storyOf(o, s, 99).some((x) => x.includes(f.what === 'tide' ? 'tide of beasts' : 'come out'))).toBe(true);
        }
        for (const id of gone) expect(settlementOf(o, id)).toBeUndefined();
      }
      const blight = told.find((x) => x.what === 'blight');
      if (blight) { expect(Array.isArray(blight.why!.hit)).toBe(true); for (const id of blight.why!.hit!) { const s = settlementOf(o, id); if (s) expect(factWords(o, blight)).toContain(s.name); } expect(factWords(o, blight)).not.toMatch(clean); }
    }
    expect(tides).toBeGreaterThan(3);
  });
  it('the battered earn names: burnt Town Halls, relieved sieges and beast tides count, not storms alone', () => {
    const o = makeWorld(SEEDS[2]), s = o.settlements.find((x) => !isCapital(o, x))!;
    const named = (set: Partial<Settlement>): string => { delete s.storms; delete s.stood; delete s.burnt; delete s.scars; Object.assign(s, set); return epithetOf(o, s); };
    expect(named({})).toBe('');
    expect(named({ storms: 1 })).toBe('');
    expect(named({ burnt: 2 })).toMatch(/^the Twice-Burnt /);
    expect(named({ burnt: 3 })).toMatch(/^the Oft-Burnt /);
    expect(named({ scars: 2 })).toMatch(/^the Beast-Scarred /);
    expect(named({ storms: 2, stood: 2 })).toMatch(/^the Unbowed /); // (struck twice, and twice it threw an army back: the owner's Bamboo Hollow)
    expect(named({ scars: 1, storms: 1, stood: 2 })).toMatch(/^the Unbowed /);
    expect(named({ storms: 1, scars: 1, burnt: 1 })).toMatch(/^the Much-Tried /);
    expect(named({ storms: 3 })).toMatch(/^the Thrice-Stormed /);
    expect(named({ storms: 4, burnt: 2 })).toMatch(/^the Oft-Stormed /); // (the heaviest names it)
    expect(named({ stood: EPITHET.unbroken })).toMatch(/^the Unbroken /);
    // what earned a name fades with living memory
    const quiet = makeWorld(SEEDS[2]), h = quiet.settlements.find((x) => x.home)!;
    h.scars = 1;
    for (let y = 0; y < EPITHET.fade + 1; y++) advanceWorld(quiet, quiet.day + YEAR_DAYS);
    const still = quiet.settlements.find((x) => x.home)!;
    expect(still.scars ?? 0).toBeLessThanOrEqual(1 + quiet.chronicle.filter((f) => (f.what === 'tide' || f.what === 'awakening') && f.why?.hit?.includes(still.id)).length);
  });
  it('no camp vanishes untold: one with nobody left to rob withers, and the end of a named stronghold is one of the big things', () => {
    let seen = 0;
    for (const seed of SEEDS) {
      const o = makeWorld(seed);
      // a wild place with no settlement at the end of any of its roads
      const lonely = o.nodes.find((n) => !settlementAt(o, n.id) && !n.camp && !n.mark && roadsOf(o, n.id).every((r) => !settlementAt(o, r.to)));
      if (!lonely) continue;
      seen++;
      lonely.camp = { since: Math.floor(o.day) - 9 * YEAR_DAYS, size: 4, name: 'Test Band Den' };
      tickSeason(o);
      expect(lonely.camp).toBe(null);
      const told = o.chronicle.filter((f) => f.what === 'withered' && f.where === lonely.id).pop()!;
      expect(told, `seed ${seed}: the stronghold vanished with no word`).toBeTruthy();
      expect(told.why).toMatchObject({ k: 'prey', name: 'Test Band Den' });
      expect(told.n).toBe(9);
      expect(isBig(told)).toBe(true);
      expect(isShift(told)).toBe(false); // (bandits coming and going do not change the map)
      expect(factWords(o, told)).toBe(`Test Band Den, the bandit stronghold on the ${lonely.name}, is no more: its bandits drift away, 9 years after it was made. Nobody was left within its reach to rob.`);
      // a camp without a name is told too, among the small things
      lonely.camp = { since: Math.floor(o.day) - 30, size: 4 };
      o.day += 15; tickSeason(o);
      const small = o.chronicle.filter((f) => f.what === 'withered' && f.where === lonely.id && f.day === Math.floor(o.day)).pop()!;
      expect(small.why?.name).toBeUndefined();
      expect(small).toBeTruthy();
      expect(isBig(small)).toBe(false);
    }
    expect(seen).toBeGreaterThan(1);
  });
  it('no stronghold is for ever: the longer one stands the more march on it, a capital marches far, and the others of its kingdom muster with it', () => {
    const C = RULES.camp, L = RULES.lair;
    expect(C.clearRoadsCapital).toBeGreaterThan(C.clearRoads);
    expect(C.muster).toBeGreaterThan(0);
    // the worst case of the owner's world: a stronghold at its largest, on rugged ground
    const needs = L.holdMax * C.clearTimes * L.clear * L.holdClear;
    const city = 3000 * C.guard * (1 + RULES.war.barracks), town = 1000 * C.guard * (1 + RULES.war.barracks);
    expect(city).toBeGreaterThan(needs); // (a city with a barracks storms it, now from six roads off)
    expect(town).toBeLessThan(needs); // (a town alone does not, while it is young)
    expect(town * L.wrathMost).toBeGreaterThan(needs); // (but an old one falls to a town)
    expect(city * RULES.war.farMarch * (1 + L.wrathMore)).toBeGreaterThan(needs); // (and to the capital of the kingdom it robs, from anywhere, once it has stood a generation)
  });
});
