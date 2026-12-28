// A VOICE (Phase 4 of the overworld, piece 3; src/sim/dialogue.ts, src/sim/pillars.ts, src/sim/met.ts). What is held
// here: every topic and every act, said to 500 people of 20 worlds, is answered with words (never a blank, never
// `undefined`), and the voice does not say the same line to everyone; a stranger is told of the place and asked "why
// do you want to know?" about a person's family; a lie that is caught is remembered; small talk annoys one who hates
// it; a master's "Learn Technique" answers in the owner's words; warming is held to so many times a day; a resident
// the party befriends becomes somebody (the owner's trigger); the two pillars grow by marks, and come whole out of a
// save. And `npm run people:report` prints fifty conversations to read.

import { mkdirSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEEDS, NO_TECHNIQUES, PILLARS, TALK, TOPICS } from '../src/data/lines';
import { PEOPLE } from '../src/data/people';
import { mindOf } from '../src/sim/acts';
import { fullName, type Person } from '../src/sim/cast';
import { catchesLie, moodOf, MOOD_WORDS, openness, say, subjectOf, talkOptions } from '../src/sim/dialogue';
import { glanceOf } from '../src/sim/glance';
import { metCard, metRows } from '../src/sim/met';
import { settlementAt } from '../src/sim/overworld';
import { cleanPillars, mark, marksFor, pillarsNow, pillarsOf } from '../src/sim/pillars';
import { seenAt } from '../src/sim/presence';
import { enterRoom, roomsAt } from '../src/sim/rooms';
import { fromSave, toSave } from '../src/sim/save';
import { createWorld } from '../src/sim/sim';
import type { TalkLine, World } from '../src/sim/types';
import { lawOf, setPrice } from '../src/sim/wanted';
import { enterPlace } from '../src/sim/world';

const me = (w: World) => w.players[0];
const speakTo = (w: World, key: string): void => { me(w).menu = { kind: 'talk', propId: -1, who: key }; };
const lastLine = (w: World): TalkLine => { const t = me(w).menu!.talk!; return t.log[t.log.length - 1]; };
/** Say a thing, and (if he asks why) answer in the way given. */
function tell(w: World, what: string, why: 'truth' | 'aside' | 'lie' = 'truth'): TalkLine {
  say(w, me(w), what);
  if (me(w).menu?.kind === 'talk' && me(w).menu!.talk?.ask) say(w, me(w), `why:${why}`);
  return lastLine(w);
}
/** The keys of some of a world's people: named and residents, of every kind of place. */
function someKeys(w: World, n: number): string[] {
  const o = w.overworld, c = o.cast!, keys: string[] = [];
  const named = c.people, step = Math.max(1, Math.floor(named.length / Math.ceil(n * 0.6)));
  for (let i = 0; i < named.length && keys.length < Math.ceil(n * 0.6); i += step) keys.push(`p${named[i].id}`);
  for (const s of o.settlements) { const f = c.folk[s.id] ?? []; for (let i = 0; i < f.length && keys.length < n; i += 3) keys.push(`f${s.id}:${i}`); }
  return keys.slice(0, n);
}
const sound = (t: string): boolean => !!t && t.trim().length > 3 && !/undefined|NaN|\[object|\{\w+\}|null/.test(t);

describe('a voice', () => {
  it('every topic and act, said to 500 people of 20 worlds, is answered in words, and not in the same words to everyone', () => {
    const narr = new Set<string>(), says = new Set<string>();
    let people = 0;
    for (let i = 0; i < 20; i++) {
      const w = createWorld(1000 + i * 7919);
      me(w).gems = 1e6;
      for (const key of someKeys(w, 25)) {
        people++;
        speakTo(w, key);
        const hows = ['truth', 'lie', 'aside'] as const;
        let n = 0;
        for (const what of [...Object.keys(TOPICS).map((k) => `ask:${k}`), ...Object.keys(DEEDS).filter((k) => k !== 'service').map((k) => `do:${k}`)]) {
          const l = tell(w, what, hows[(people + n++) % 3]);
          expect(sound(l.you) && sound(l.narr) && sound(l.says), `${key} of world ${w.overworld.seed}, ${what}: ${JSON.stringify(l)}`).toBe(true);
          narr.add(l.narr); says.add(l.says);
          // (a resident who became somebody goes on under his new key)
          expect(me(w).menu?.kind).toBe('talk');
        }
        const opts = talkOptions(w, me(w));
        expect(opts.ask.length).toBe(Object.keys(TOPICS).length);
        expect(opts.act.length).toBeGreaterThanOrEqual(5);
      }
    }
    expect(people).toBe(500);
    expect(narr.size).toBeGreaterThan(150);
    expect(says.size).toBeGreaterThan(800);
  }, 40_000);

  it('a stranger is told of the place, and asked why he wants to know of a family; a plain answer is not always enough', () => {
    const w = createWorld(7919), c = w.overworld.cast!;
    const p = c.people.find((x) => x.post && !x.tags.includes('gossip') && !x.tags.includes('soft_hearted') && settlementAt(w.overworld, x.node))!;
    speakTo(w, `p${p.id}`);
    const s = subjectOf(w.overworld, `p${p.id}`)!;
    expect(openness(w, s)).toBeLessThan(TOPICS.kin.touch);
    say(w, me(w), 'ask:place');
    expect(lastLine(w).says).toContain(settlementAt(w.overworld, p.node)!.name);
    expect(me(w).menu!.talk!.ask).toBeUndefined();
    say(w, me(w), 'ask:kin');
    expect(lastLine(w).says).toMatch(/why|What is it to you/i);
    expect(me(w).menu!.talk!.ask).toBe('kin');
    expect(talkOptions(w, me(w)).why.map((x) => x.id)).toEqual(['why:truth', 'why:aside', 'why:lie']);
    say(w, me(w), 'ask:place'); // (he has asked: nothing else is heard until it is answered)
    expect(me(w).menu!.talk!.ask).toBe('kin');
    say(w, me(w), 'why:aside');
    expect(lastLine(w).says).toBe('"As you like."');
    expect(p.mind?.told).toBeUndefined();
    // (trust opens it)
    mindOf(p).trust = 60;
    say(w, me(w), 'ask:kin');
    expect(me(w).menu!.talk!.ask).toBeUndefined();
    expect(p.mind?.told).toBe(1);
    expect(metCard(w, `p${p.id}`).join(' ')).not.toContain('you know nothing yet');
    expect(metRows(w.overworld).some((r) => r.key === `p${p.id}`)).toBe(true);
  });

  it('a lie that is caught is remembered, and one that holds opens what a plain answer did not', () => {
    const w = createWorld(7919), c = w.overworld.cast!;
    let caught: Person | undefined, held: Person | undefined;
    for (const p of c.people) {
      const s = subjectOf(w.overworld, `p${p.id}`)!;
      if (moodOf(w.overworld, s) === 'hostile' || openness(w, s) >= TOPICS.kin.touch || openness(w, s) + TALK.lie < TOPICS.kin.touch) continue;
      if (catchesLie(w, s, 'kin')) caught ??= p; else held ??= p;
    }
    expect(caught && held).toBeTruthy();
    speakTo(w, `p${caught!.id}`);
    tell(w, 'ask:kin', 'lie');
    expect(lastLine(w).says).toContain('That is a lie');
    expect(caught!.mind?.lies).toBe(1);
    expect(caught!.mind!.trust).toBe(-25);
    expect(MOOD_WORDS[moodOf(w.overworld, subjectOf(w.overworld, `p${caught!.id}`)!)]).toBe('wary of you');
    expect(metCard(w, `p${caught!.id}`).join(' ')).toContain('caught you in a lie');
    speakTo(w, `p${held!.id}`);
    tell(w, 'ask:kin', 'lie');
    expect(held!.mind?.told).toBe(1);
    expect(held!.mind?.lies).toBeUndefined();
  });

  it('small talk annoys one who hates it; flattery pleases the vain; a master answers "Learn Technique" in the owner\'s words', () => {
    const w = createWorld(7919), c = w.overworld.cast!;
    const curt = c.people.find((p) => p.tags.includes('hates_small_talk'))!, vain = c.people.find((p) => p.tags.includes('vain') && !p.tags.includes('hates_small_talk'))!, master = c.people.find((p) => p.post?.k === 'master')!;
    speakTo(w, `p${curt.id}`);
    say(w, me(w), 'do:talk');
    expect(lastLine(w).narr).toContain('hates small talk');
    expect(curt.mind!.aff).toBe(TALK.talkHated.aff);
    speakTo(w, `p${vain.id}`);
    say(w, me(w), 'do:flatter');
    expect(vain.mind!.aff).toBe(TALK.flatterVain.aff);
    speakTo(w, `p${master.id}`);
    expect(talkOptions(w, me(w)).act.map((x) => x.id)).toContain('do:learn');
    say(w, me(w), 'do:learn');
    expect(lastLine(w).says).toContain(NO_TECHNIQUES);
    expect(NO_TECHNIQUES).toBe('Techniques are not yet added — coming in the combat pass');
  });

  it('a gift costs its gems and warms; warming is held to so many times a day; a resident befriended becomes somebody', () => {
    const w = createWorld(7919), o = w.overworld, c = o.cast!;
    const s = o.settlements.find((x) => !x.home && (c.folk[x.id] ?? []).length > 2)!;
    const key = `f${s.id}:1`, name = subjectOf(o, key)!.seen.name;
    me(w).gems = 1000;
    speakTo(w, key);
    say(w, me(w), 'do:give');
    expect(me(w).gems).toBe(1000 - TALK.gift);
    expect(c.bonds?.[c.folk[s.id][1][0]]).toBe(TALK.giftAff);
    say(w, me(w), 'do:give'); say(w, me(w), 'do:give');
    expect(me(w).gems).toBe(1000 - 2 * TALK.gift); // (the third is waved away, and costs nothing)
    expect(metRows(o).some((r) => r.name === name)).toBe(true);
    const before = c.people.length, pre = pillarsNow(w.run).preMarks;
    for (let d = 0; d < 40 && me(w).menu!.who![0] === 'f'; d++) { o.day += 1; say(w, me(w), 'do:give'); say(w, me(w), 'do:give'); }
    expect(me(w).menu!.who![0]).toBe('p');
    expect(c.people.length).toBe(before + 1);
    const p = c.people.find((x) => `p${x.id}` === me(w).menu!.who)!;
    expect(fullName(p)).toBe(name);
    expect(p.risen).toBe(1);
    expect(p.mind!.aff).toBeGreaterThanOrEqual(PEOPLE.bond);
    expect(pillarsNow(w.run).preMarks + pillarsNow(w.run).pre * 100).toBeGreaterThan(pre + PILLARS.start * 100);
    expect(lastLine(w).says).toContain('is somebody to you now');
  });

  it('a threat tells on the weak and not on the strong; a price on your head makes a place wary', () => {
    const w = createWorld(7919), o = w.overworld, c = o.cast!;
    const strong = [...c.people].sort((a, b) => b.might - a.might)[0], weak = c.people.find((p) => subjectOf(o, `p${p.id}`)!.seen.level <= 3 && !p.tags.includes('bold'))!;
    me(w).level = 8;
    speakTo(w, `p${strong.id}`); say(w, me(w), 'do:threaten');
    expect(lastLine(w).says).toContain('do not frighten');
    expect(strong.mind!.fear).toBe(0);
    speakTo(w, `p${weak.id}`); say(w, me(w), 'do:threaten');
    expect(weak.mind!.fear).toBe(TALK.threat.fear);
    const s = settlementAt(o, c.people.find((p) => settlementAt(o, p.node) && !p.mind)!.node)!, q = c.people.find((p) => p.node === s.node && !p.mind)!;
    expect(moodOf(o, subjectOf(o, `p${q.id}`)!)).toBe('plain');
    setPrice(o, lawOf(o, s), 100);
    expect(moodOf(o, subjectOf(o, `p${q.id}`)!)).toBe('wary');
    speakTo(w, `p${q.id}`); tell(w, 'ask:you', 'truth'); // (wary now, he asks why first)
    expect(lastLine(w).says).toContain('price of 100 gems on your head');
  });
});

describe('the pillars', () => {
  it('begin at 2 and 2, grow by marks, stop at 10, and come whole out of a save', () => {
    const w = createWorld(7919);
    expect(pillarsNow(w.run)).toEqual({ per: PILLARS.start, pre: PILLARS.start, perMarks: 0, preMarks: 0 });
    mark(w, 'per', marksFor(2) - 1);
    expect(pillarsOf(w.run).per).toBe(2);
    mark(w, 'per', 1);
    expect(pillarsOf(w.run)).toMatchObject({ per: 3, perMarks: 0 });
    expect(w.events.some((e) => e.type === 'notice' && /Perception grows: 3/.test((e as { text: string }).text))).toBe(true);
    mark(w, 'pre', 100000);
    expect(pillarsOf(w.run).pre).toBe(PILLARS.most);
    const back = fromSave(JSON.parse(JSON.stringify(toSave(w))), 5)!;
    expect(back.run.pillars).toEqual(w.run.pillars);
    back.run.pillars = { per: 99, pre: Number.NaN, perMarks: -4, preMarks: 2.7 };
    cleanPillars(back.run);
    expect(back.run.pillars).toEqual({ per: PILLARS.most, pre: PILLARS.start, perMarks: 0, preMarks: 2 });
  });
});

// THE PRINTED CONVERSATIONS (`npm run people:report`): fifty to read, written to docs/people/. Not a part of `npm test`.
describe('the printed conversations', () => {
  it.skipIf(!process.env.DST_PEOPLE_REPORT)('writes fifty conversations to docs/people/conversations.md', () => {
    mkdirSync('docs/people', { recursive: true });
    const seeds = process.env.DST_PEOPLE_REPORT!.split(',').map(Number), out: string[] = ['# Fifty conversations', '',
      'Made by the game\'s own rules (`src/sim/dialogue.ts`): every fact said is one the world holds; the voice chooses how it is said.',
      'Each begins with the first glance (what E beside the person shows), then what was said. *You* lines are the narrator\'s; the lines in quotes are theirs.', ''];
    // (what is tried in a conversation, turn about: the questions a stranger asks, the acts, a lie, a threat)
    const SCRIPTS: [string, ('truth' | 'aside' | 'lie')?][][] = [
      [['ask:place'], ['ask:roads'], ['ask:news'], ['do:talk']],
      [['ask:you'], ['ask:self', 'truth'], ['ask:kin', 'truth'], ['do:flatter']],
      [['do:talk'], ['ask:tower'], ['ask:kin', 'lie'], ['ask:self', 'lie']],
      [['do:give'], ['do:give'], ['ask:self', 'truth'], ['ask:kin', 'truth']],
      [['do:threaten'], ['ask:kin', 'aside'], ['ask:news'], ['do:hire']],
      [['ask:news'], ['do:flatter'], ['do:spar'], ['do:learn']],
    ];
    let n = 0;
    const per = Math.ceil(50 / seeds.length);
    for (const seed of seeds) {
      const w = createWorld(seed), o = w.overworld;
      w.cheats.roads = true;
      me(w).gems = 500; me(w).level = 6;
      const towns = o.settlements.filter((s) => !s.home).sort((a, b) => b.people - a.people);
      let here = 0;
      for (const s of towns) {
        if (here >= per || n >= 50) break;
        // (in every third place there is a price on your head: the voice changes)
        if (here % 9 === 6) setPrice(o, lawOf(o, s), 60);
        for (const room of [null, ...roomsAt(o, s.node)]) {
          if (here >= per || n >= 50) break;
          enterPlace(w, s.node);
          if (room) enterRoom(w, room);
          const seen = seenAt(o, s.node, room, Math.floor(o.day)), pickAt = (n * 5) % Math.max(1, seen.length), one = seen[pickAt];
          if (!one) continue;
          n++; here++;
          speakTo(w, one.key);
          const g = glanceOf(w, one.key), sub = subjectOf(o, one.key)!;
          out.push(`## ${n}. ${one.name}, ${one.what}, ${room ? `in the ${room} of ${s.name}` : `in the streets of ${s.name}`} (world ${seed})`, '',
            `*${MOOD_WORDS[moodOf(o, sub)]}*`, '', ...(g ? g.lines.map((l) => `> ${l}`) : []), '');
          for (const [what, why] of SCRIPTS[n % SCRIPTS.length]) {
            if (me(w).menu?.kind !== 'talk') break;
            say(w, me(w), what);
            let l = lastLine(w);
            out.push(`*${l.you}* ${l.narr}`, '', `${l.says}`, '');
            if (me(w).menu!.talk?.ask) { say(w, me(w), `why:${why ?? 'truth'}`); l = lastLine(w); out.push(`*${l.you}* ${l.narr}`, '', `${l.says}`, ''); }
          }
        }
      }
    }
    expect(n).toBe(50);
    writeFileSync('docs/people/conversations.md', `${out.join('\n')}\n`);
  }, 60_000);
});
