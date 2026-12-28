// THE SIX CHANGES (Phase 4 of the overworld, piece 1; src/sim/acts.ts): Position, Ownership, Body, Minds, Membership,
// Structure. What is held here: each change does what it says and writes one fact with its reason; a killing by the
// party leaves grudges with the kin of the dead, shuts the door he kept (never at home) and is heard of as threat; the
// dead are mourned while a grudge is held over them and are gravestones after; THE OWNER'S THREE TRIGGERS (archive
// N143) are the only way a resident is named, and at most one standout of a razed place, with a spark; kin and ties
// together are never more than twenty a person (N149); and only src/sim/acts.ts ever adds to the cast.

import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CLOCK, YEAR_DAYS } from '../src/data/overworld';
import { WORDS } from '../src/data/parties';
import { PEOPLE, SPARKS, TAGS } from '../src/data/people';
import { bond, catchLie, die, doorShut, fillPost, give, losePost, move, nameSomeone, raise, ruin, spreadWord, sway, takePost, tie, wed, actDice } from '../src/sim/acts';
import { type Cast, PARTY_ID, type Person, hasSpark, livingAt, personOf, stoneOf } from '../src/sim/cast';
import { kinIds, linksOf, makeKin, makeTie, soundLinks, tieTo, wedTo } from '../src/sim/kin';
import { type Overworld, type Settlement, settlementAt, settlementOf } from '../src/sim/overworld';
import { heardOf } from '../src/sim/parties';
import { castFaults, deedWord, wordOfYou } from '../src/sim/people';
import { annalWords } from '../src/sim/peoplewords';
import { advanceWorld, makeWorld } from '../src/sim/worldgen';

const world = (seed = 7919): { o: Overworld; c: Cast } => { const o = makeWorld(seed); return { o, c: o.cast! }; };
const holder = (c: Cast, s: Settlement, k: string): Person => c.people.find((p) => p.post?.k === k && p.post.s === s.id)!;
/** A town that is not the home, with at least five named people. */
const aTown = (o: Overworld, c: Cast): Settlement => o.settlements.find((s) => !s.home && livingAt(c, s.node).length >= 5)!;
const last = (c: Cast): string => `${c.annals[c.annals.length - 1].a}:${c.annals[c.annals.length - 1].k}`;

describe('BODY: a named person dies', () => {
  it('killed by the party: his kin hold a grudge and think worse of it, his door is shut for a season, and the place hears to fear', () => {
    const { o, c } = world(), s = aTown(o, c), inn = holder(c, s, 'innkeeper'), kid = nameSomeone(o, c, actDice(o, c), 'smith', s.node), pupil = holder(c, s, 'smith');
    makeKin(c, kid, inn, 'parent');
    kid.tags = []; pupil.tags = []; // (neither is one to hold a grudge harder than most)
    makeTie(c, pupil, inn.id, 'patron', 70, 0, inn);
    die(o, c, inn, { k: 'slain', by: PARTY_ID });
    expect(personOf(c, inn.id)).toBeUndefined();
    expect(c.dead.some((p) => p.id === inn.id && p.died === Math.floor(o.day))).toBe(true);
    expect(last(c)).toBe('body:slew');
    expect(annalWords(o, c, c.annals[c.annals.length - 1])).toMatch(/^You killed /);
    // the child: a grudge against the party over the dead, and a mind turned
    const g = tieTo(kid, PARTY_ID, 'grudge')!;
    expect(g.over).toBe(inn.id); expect(g.v).toBeGreaterThanOrEqual(PEOPLE.grief.grudge);
    expect(kid.mind!.aff).toBeLessThan(0); expect(kid.mind!.trust).toBeLessThan(0);
    // the one he kept: a lesser grudge
    expect(tieTo(pupil, PARTY_ID, 'grudge')!.v).toBeLessThan(g.v);
    // the door
    expect(doorShut(o, s, 'innkeeper')).toBeGreaterThan(o.day);
    expect(doorShut(o, s, 'smith')).toBe(0);
    // the word
    expect(heardOf(s, 'threat', { kind: 'party', id: 0 })!.v[0]).toBe(PEOPLE.word.kill);
    expect(wordOfYou(o, kid).threat).toBe(PEOPLE.word.kill);
    expect(castFaults(o)).toEqual([]);
    // the door stays shut for its season and is then kept by someone again
    advanceWorld(o, o.day + 1);
    expect(holder(c, s, 'innkeeper'), 'a shut door has nobody behind it').toBeUndefined();
    advanceWorld(o, o.day + (PEOPLE.shutSeasons + 1) * CLOCK.seasonDays);
    expect(holder(c, s, 'innkeeper')).toBeTruthy();
    expect(doorShut(o, s, 'innkeeper')).toBe(0);
  });

  it('at home no door is ever shut: an heir opens it (the plan, answer 4)', () => {
    const { o, c } = world(), home = settlementAt(o, o.home)!, inn = holder(c, home, 'innkeeper');
    die(o, c, inn, { k: 'slain', by: PARTY_ID });
    expect(doorShut(o, home, 'innkeeper')).toBe(0);
    advanceWorld(o, o.day + CLOCK.seasonDays);
    expect(holder(c, home, 'innkeeper')).toBeTruthy();
  });

  it('killed by another person: the grudge is against that person, and no door is shut', () => {
    const { o, c } = world(), s = aTown(o, c), smith = holder(c, s, 'smith'), captain = holder(c, s, 'captain'), kid = nameSomeone(o, c, actDice(o, c), 'trader', s.node);
    makeKin(c, kid, smith, 'parent');
    die(o, c, smith, { k: 'slain', by: captain.id });
    expect(tieTo(kid, captain.id, 'grudge')!.over).toBe(smith.id);
    expect(kid.mind).toBeUndefined();
    expect(doorShut(o, s, 'smith')).toBe(0);
    expect(annalWords(o, c, c.annals[c.annals.length - 1])).toContain(captain.name);
  });

  it('the dead are mourned while a grudge is held over them, and are gravestones after', () => {
    const { o, c } = world(), s = aTown(o, c), smith = holder(c, s, 'smith'), trader = holder(c, s, 'trader'), kid = nameSomeone(o, c, actDice(o, c), 'scribe', s.node);
    makeKin(c, kid, smith, 'parent');
    kid.born = o.day - 20 * YEAR_DAYS;
    die(o, c, smith, { k: 'slain', by: PARTY_ID }); // a grudge is held over him
    die(o, c, trader, { k: 'age' }); // nobody holds one over him
    advanceWorld(o, o.day + 3 * CLOCK.seasonDays);
    expect(stoneOf(c, trader.id), 'nobody mourns him: a gravestone after a season').toBeTruthy();
    expect(c.dead.some((p) => p.id === smith.id), 'a grudge is held over him: he is kept whole').toBe(true);
    expect(stoneOf(c, smith.id)).toBeUndefined();
    advanceWorld(o, o.day + (PEOPLE.mournYears + 1) * YEAR_DAYS);
    expect(c.dead.some((p) => p.id === smith.id)).toBe(false);
    const st = stoneOf(c, smith.id)!;
    expect(st.p).toBe('smith'); expect(st.w).toBe('slain');
    expect(JSON.stringify(st).length, 'a gravestone is small').toBeLessThan(110);
    expect(castFaults(o)).toEqual([]);
  });
});

describe('MEMBERSHIP: posts, marriage, and the three triggers', () => {
  it('an empty post is taken by a grown child, by someone of the place with no post, by the resident whose job leads to it, or by someone new', () => {
    const { o, c } = world(), s = aTown(o, c), seen = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const old = holder(c, s, 'captain');
      old.born = o.day - 60 * YEAR_DAYS;
      die(o, c, old, { k: 'age' });
      const p = fillPost(o, c, actDice(o, c), s, 'captain', livingAt(c, s.node), old);
      expect(p.post).toEqual({ k: 'captain', s: s.id });
      expect(p.node).toBe(s.node);
      seen.add(c.annals[c.annals.length - 1].why!.k);
      if (c.annals[c.annals.length - 1].why!.k === 'heir') expect(kinIds(p, 'parent')).toContain(old.id);
      if (i % 9 === 4) { const idle = nameSomeone(o, c, actDice(o, c), 'captain', s.node); idle.born = o.day - 30 * YEAR_DAYS; }
      c.folk[s.id].push([1000 + i, 0, 40, 50, 20, 1, o.day - 30 * YEAR_DAYS]); // (a guard is always to hand)
    }
    for (const k of ['heir', 'idle', 'risen', 'came']) expect([...seen], k).toContain(k);
  });

  it('THE OWNER\'S THREE TRIGGERS: a resident is named when raised, when the bond is deep, or when the party ruined his life', () => {
    const { o, c } = world(), s = aTown(o, c), folk = c.folk[s.id], n = c.people.length;
    // (a) raised to a post, or hired
    const hired = raise(o, c, s, 0, 'hired')!;
    expect(hired.risen).toBe(1); expect(hired.node).toBe(s.node); expect(c.people.length).toBe(n + 1);
    expect(annalWords(o, c, c.annals[c.annals.length - 1])).toMatch(/taken into your service/);
    // (b) a bond: nothing short of PEOPLE.bond names anyone
    const before = folk.length;
    expect(bond(o, c, s, 0, PEOPLE.bond - 1)).toBeNull();
    expect(folk.length).toBe(before); expect(c.people.length).toBe(n + 1);
    const friend = bond(o, c, s, 0, 1)!;
    expect(friend.mind!.aff).toBe(PEOPLE.bond); expect(folk.length).toBe(before - 1);
  });

  it('"Ruined Their Life": of a razed place at most one standout is named, and only one with a spark', () => {
    const spark = 1 << TAGS.indexOf(SPARKS[1]), plain = 1 << TAGS.indexOf('pious');
    { // nobody with a spark: nobody is named
      const { o, c } = world(), s = aTown(o, c), n = c.people.length;
      for (const f of c.folk[s.id]) f[5] = plain;
      expect(ruin(o, c, s, { k: 'burnt' })).toBeNull();
      expect(c.people.length).toBe(n);
      expect(heardOf(s, 'threat', { kind: 'party', id: 0 })!.v[0]).toBe(PEOPLE.word.ruin);
    }
    { // five with a spark: one is named, with a grudge that does not fade
      const { o, c } = world(), s = aTown(o, c), n = c.people.length;
      for (const f of c.folk[s.id]) f[5] = spark;
      expect(c.folk[s.id].filter(hasSpark).length).toBeGreaterThan(3);
      const p = ruin(o, c, s, { k: 'burnt' })!;
      expect(c.people.length).toBe(n + PEOPLE.standouts);
      expect(p.tags).toContain(SPARKS[1]);
      expect(tieTo(p, PARTY_ID, 'grudge')!.v).toBe(PEOPLE.tieMost);
      expect(p.mind!.aff).toBeLessThan(-50);
      expect(annalWords(o, c, c.annals[c.annals.length - 1])).toMatch(/will not forget/);
    }
  });

  it('a post is taken and lost, and a wedding brings the one who is less bound to the other', () => {
    const { o, c } = world(), s = aTown(o, c), other = o.settlements.find((x) => x.id !== s.id && !x.home)!;
    const a = nameSomeone(o, c, actDice(o, c), 'trader', s.node, { sex: 0 }), b = nameSomeone(o, c, actDice(o, c), 'healer', other.node, { sex: 1 });
    takePost(o, c, a, { k: 'magnate' }, { k: 'rich' });
    expect(a.mover).toBe(1); expect(last(c)).toBe('membership:post');
    expect(wed(o, c, a, b, { k: 'match' }, false, b)).toBe(true);
    expect(wedTo(a)).toBe(b.id); expect(wedTo(b)).toBe(a.id);
    expect(b.node, 'she came to him').toBe(s.node);
    expect(wed(o, c, a, b, { k: 'match' })).toBe(false);
    losePost(o, c, a, { k: 'fell' });
    expect(a.post).toBeUndefined(); expect(a.mover).toBeUndefined();
    expect(last(c)).toBe('membership:lost');
  });
});

describe('POSITION, OWNERSHIP, MINDS', () => {
  it('a person who goes to live elsewhere leaves the post of his place behind', () => {
    const { o, c } = world(), s = aTown(o, c), other = o.settlements.find((x) => x.id !== s.id)!, smith = holder(c, s, 'smith');
    move(o, c, smith, other.node, { k: 'drifted' });
    expect(smith.node).toBe(other.node); expect(smith.post).toBeUndefined();
    expect(last(c)).toBe('position:moved');
    expect(annalWords(o, c, c.annals[c.annals.length - 1])).toContain(other.name);
  });
  it('gems change hands, never more than the giver has', () => {
    const { o, c } = world(), s = aTown(o, c), a = holder(c, s, 'trader'), b = holder(c, s, 'smith'), had = a.gems + b.gems;
    expect(give(o, c, a, b, 50, { k: 'gift' })).toBe(50);
    const rest = a.gems;
    expect(give(o, c, a, b, 1e9, { k: 'gift' })).toBe(rest);
    expect(a.gems).toBe(0); expect(a.gems + b.gems).toBe(had);
    expect(give(o, c, a, b, 10, { k: 'gift' })).toBe(0);
    expect(give(o, c, null, b, 25, { k: 'gift' })).toBe(25);
    expect(b.gems).toBe(had + 25);
  });
  it('a mind toward the party is swayed inside its bounds, and a lie that is caught is remembered', () => {
    const { o, c } = world(), s = aTown(o, c), p = holder(c, s, 'head'), n = c.annals.length;
    sway(o, c, p, { aff: 500, fear: -500, trust: 12 }, { k: 'gift' });
    expect(p.mind).toMatchObject({ aff: 100, fear: -100, trust: 12 });
    expect(p.mind!.met).toBe(Math.floor(o.day));
    sway(o, c, p, { aff: -1 }, { k: 'talk' }, true);
    expect(c.annals.length, 'small talk is no fact for the annals').toBe(n + 1);
    catchLie(o, c, p, { k: 'lie' });
    expect(p.mind!.lies).toBe(1); expect(p.mind!.trust).toBeLessThan(12);
  });
  it('WORD OF THE PARTY: a deed is heard by the nearest settlement, adds up, and fades as the word grows old', () => {
    const { o, c } = world(), s = aTown(o, c), p = holder(c, s, 'head');
    deedWord(o, 'camp', s.node); deedWord(o, 'lair', s.node); deedWord(o, 'price', s.node, 100);
    expect(wordOfYou(o, p)).toEqual({ fame: PEOPLE.word.camp + PEOPLE.word.lair, threat: 100 * PEOPLE.word.price });
    expect(c.you!.fame).toBe(PEOPLE.word.camp + PEOPLE.word.lair);
    o.day += (PEOPLE.wordFresh + WORDS.fame.keep) / 2;
    const half = wordOfYou(o, p).fame;
    expect(half).toBeGreaterThan(0); expect(half).toBeLessThan(PEOPLE.word.camp + PEOPLE.word.lair);
    o.day += WORDS.fame.keep;
    expect(wordOfYou(o, p).fame).toBe(0);
    // (someone far away has heard nothing until a party on the roads brings it)
    const far = c.people.find((q) => settlementAt(o, q.node) && q.node !== s.node && settlementAt(o, q.node)!.id !== s.id)!;
    spreadWord(o, c, s.node, 'fame', 5);
    expect(wordOfYou(o, far).fame).toBe(0);
  });
});

describe('TWENTY TIES A PERSON (the owner, archive N149)', () => {
  it('kin and ties together are never more than the cap: the weakest tie gives way, kin never do', () => {
    const { o, c } = world(), s = aTown(o, c), p = holder(c, s, 'head'), rng = actDice(o, c);
    p.kin = []; p.ties = [];
    const kids: Person[] = [];
    for (let i = 0; i < 6; i++) { const k = nameSomeone(o, c, rng, 'scribe', s.node); makeKin(c, k, p, 'parent'); kids.push(k); }
    for (let i = 0; i < 40; i++) { const q = nameSomeone(o, c, rng, 'trader', s.node); tie(o, c, p, q, i % 2 ? 'friend' : 'rival', 10 + i); }
    expect(linksOf(p)).toBe(PEOPLE.ties);
    expect(p.kin.length, 'kin never give way').toBe(6);
    expect(Math.min(...p.ties.map((t) => t.v)), 'the weakest went first').toBeGreaterThan(30);
    expect(soundLinks(p)).toBe(true);
    // (the other end of a tie that gave way is gone too)
    for (const q of c.people) for (const t of q.ties) if (t.id === p.id) expect(tieTo(p, q.id)).toBeTruthy();
    // a person who is all kin takes no tie at all
    p.ties = [];
    for (let i = 0; i < 30; i++) makeKin(c, nameSomeone(o, c, rng, 'scribe', s.node), p, 'parent');
    expect(p.kin.length).toBe(PEOPLE.ties);
    expect(tie(o, c, p, kids[0], 'friend', 50)).toBe(false);
    expect(linksOf(p)).toBe(PEOPLE.ties);
  });
});

describe('the six changes are the only way in', () => {
  it('nothing outside src/sim/acts.ts adds a person to a cast, takes one out, or writes a fact of the annals', () => {
    const walk = (dir: string): string[] => readdirSync(dir).flatMap((e) => (e.endsWith('.ts') ? [`${dir}/${e}`] : e.includes('.') ? [] : walk(`${dir}/${e}`)));
    const bad: string[] = [];
    for (const file of walk('src')) {
      if (file.endsWith('src/sim/acts.ts')) continue;
      const text = readFileSync(file, 'utf8');
      if (/\.people\.(push|splice|unshift|pop|shift)\(|\.annals\.(push|unshift)\(|\.dead\.push\(/.test(text)) bad.push(file);
      // (a resident is named only by `raise`, which lives in acts.ts; and a person's post is set only there)
      if (/\.post = \{/.test(text)) bad.push(`${file} sets a post`);
    }
    expect(bad).toEqual([]);
  });
  it('the party\'s place of rest is untouched: a settlement the dead lived in is the same settlement', () => {
    const { o, c } = world(), s = aTown(o, c), before = JSON.stringify({ ...s, heard: undefined });
    die(o, c, holder(c, s, 'smith'), { k: 'slain', by: PARTY_ID });
    expect(JSON.stringify({ ...settlementOf(o, s.id)!, heard: undefined })).toBe(before);
  });
});
