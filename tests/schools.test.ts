// SCHOOLS (Phase 4 of the overworld, piece 5; src/sim/schools.ts). What is held here: every school of twenty worlds
// is weighed toward the kingdoms within four roads of it, a knight order allied to its own, and a patron is a kingdom
// it is allied to, tied both ways to its master; the trial is the first disciple's to give, a bout to three touches
// in which nobody is hurt and nobody of the place is roused; winning it makes the party a student, and the school's
// own hear it better; the master's trial waits its days; one school at a time; a bout lost changes nothing and is
// tried again the next day; Learn Technique still answers in the owner's words; and it all comes out of a save.

import { describe, expect, it } from 'vitest';
import { NO_TECHNIQUES } from '../src/data/lines';
import { RANKS, STANDING, TRIAL } from '../src/data/schools';
import { type Person, type School, holderOf } from '../src/sim/cast';
import { hurtEnemy, damagePlayer } from '../src/sim/core';
import { say, subjectOf } from '../src/sim/dialogue';
import { kingdomsOf } from '../src/sim/overworld';
import { fromSave, toSave } from '../src/sim/save';
import { glanceOf } from '../src/sim/glance';
import { kingdomsNear, memberOf, patronLink, patronOf, rankIn, sparLine, standingOf, startSpar, trialWith } from '../src/sim/schools';
import { createWorld, step } from '../src/sim/sim';
import { spawnEnemy } from '../src/sim/enemies';
import type { Enemy, World } from '../src/sim/types';

const me = (w: World) => w.players[0];
const still = { moveX: 0, moveY: 0, aimX: 1, aimY: 0, attack: false, actions: [] } as never;
/** A world, its schools weighed, and a school that has both its master and its first disciple. */
function school(seed = 4242): { w: World; sc: School; master: Person; first: Person } {
  const w = createWorld(seed), o = w.overworld, c = o.cast!;
  // (THE SPINE: these are the trials of one who stands level with the school's own. One below them: tests/spine.test.ts)
  w.run.seals = 30;
  for (const sc of c.schools) {
    const master = holderOf(c, 'master', { sc: sc.id }), first = holderOf(c, 'disciple', { sc: sc.id });
    if (master && first) return { w, sc, master, first };
  }
  throw new Error('a world with no school');
}
/** His body, stood beside the party, at peace (as src/sim/presence.ts would stand him). */
function body(w: World, p: Person): Enemy {
  const e = spawnEnemy(w, 'imp', me(w).x + 60, me(w).y, 1);
  e.who = `p${p.id}`; e.peace = true; e.angry = false;
  return e;
}

describe('schools', () => {
  it('every school of twenty worlds is weighed toward the kingdoms near it; a patron is an ally, tied to the master', () => {
    let allied = 0, hostile = 0, patrons = 0, schools = 0;
    for (let i = 0; i < 20; i++) {
      const w = createWorld(700 + i * 7919), o = w.overworld, c = o.cast!;
      const text = JSON.stringify(c);
      for (const sc of c.schools) {
        schools++;
        for (const f of kingdomsOf(o)) {
          const v = standingOf(o, sc, f), near = kingdomsNear(o, sc).find(([k]) => k === f);
          if (v !== 0 && sc.f === undefined) { expect(near).toBeDefined(); expect(near![1]).toBeLessThanOrEqual(STANDING.roads); } // (a knight order stands by its oath, however far)
          if (v === 1) allied++;
          if (v === -1) hostile++;
        }
        if (sc.f !== undefined && kingdomsOf(o).includes(sc.f)) expect(standingOf(o, sc, sc.f)).toBe(1);
        const pat = patronOf(o, sc), master = holderOf(c, 'master', { sc: sc.id });
        if (pat !== undefined) {
          patrons++;
          expect(standingOf(o, sc, pat)).toBe(1);
          const ruler = holderOf(c, 'ruler', { f: pat });
          // (the link, both ways, by the people)
          if (master && ruler) { expect(patronLink(o, master)).toContain(ruler.name); expect(patronLink(o, ruler)).toMatch(/^Patron of /); }
        } else if (master) expect(patronLink(o, master)).toBe('');
      }
      expect(JSON.stringify(c)).toBe(text); // (worked out, never stored: a world stays what its seed and date make it)
    }
    expect(schools).toBeGreaterThan(60);
    expect(allied).toBeGreaterThan(10);
    expect(hostile).toBeGreaterThan(5);
    expect(patrons).toBeGreaterThan(10);
  });

  it("the first disciple's trial: three touches, nobody hurt, and the party is a student", () => {
    const { w, sc, master, first } = school();
    const o = w.overworld;
    expect(rankIn(o, sc)).toBe(0);
    expect(trialWith(o, first)).toMatchObject({ rank: 1, block: '', you: 3, him: 3 });
    expect(trialWith(o, master)!.block).toMatch(/first disciple's to give/);
    const e = body(w, first);
    me(w).menu = { kind: 'talk', propId: -1, who: `p${first.id}` };
    const trustBefore = subjectOf(o, `p${first.id}`)!.trust;
    say(w, me(w), 'do:spar');
    expect(me(w).menu!.talk!.bout).toBe('trial');
    expect(me(w).menu!.talk!.log.at(-1)!.says).toMatch(/3 touches of yours before 3 of mine/);
    say(w, me(w), 'bout:go');
    expect(w.spar).toBeDefined();
    expect(me(w).menu).toBeNull();
    expect(e.peace).toBeUndefined();
    expect(sparLine(w)!.text).toMatch(/THE TRIAL WITH/);
    // (a blow of his is a touch on you, and takes no health; a blow of yours is a touch on him, and takes none)
    const hp = me(w).hp, his = e.hp;
    // (while he shows the form, in the drill, nothing of his counts)
    expect(damagePlayer(w, me(w), 50, false, e)).toBe(true);
    expect(w.spar!.him).toBe(0);
    w.spar!.drill = 0; me(w).invuln = 0;
    expect(damagePlayer(w, me(w), 50, false, e)).toBe(true);
    expect(me(w).hp).toBe(hp);
    expect(w.spar!.him).toBe(1);
    for (let n = 0; n < 3; n++) { w.spar!.gap = 0; hurtEnemy(w, e, 9999, me(w)); }
    expect(e.hp).toBe(his);
    expect(e.dead).toBe(false);
    expect(w.spar!.won).toBe(true);
    expect(e.peace).toBe(true);
    expect(rankIn(o, sc)).toBe(1);
    expect(memberOf(o)).toMatchObject({ r: 1, rank: RANKS[1].name });
    // (no price on the party's head for it, and the school's own hear it better)
    expect(o.wanted ?? {}).toEqual({});
    expect(subjectOf(o, `p${first.id}`)!.trust).toBe(trustBefore + TRIAL.trust);
    // (the banner clears)
    for (let n = 0; n < 200 && w.spar; n++) step(w, [still]);
    expect(w.spar).toBeUndefined();
  });

  it("the master's trial waits its days, asks five touches, and makes a disciple; a second school is left for a third", () => {
    const { w, sc, master, first } = school();
    const o = w.overworld, c = o.cast!;
    const e1 = body(w, first);
    expect(startSpar(w, me(w), `p${first.id}`, true)).toBe('');
    for (let n = 0; n < 3; n++) { w.spar!.gap = 0; hurtEnemy(w, e1, 1, me(w)); }
    delete w.spar;
    expect(rankIn(o, sc)).toBe(1);
    const e2 = body(w, master);
    expect(startSpar(w, me(w), `p${master.id}`, true)).toMatch(/days/);
    c.member!.day -= TRIAL.ranks[2]!.days;
    expect(startSpar(w, me(w), `p${master.id}`, true)).toBe('one trial a day');
    o.day += 1;
    expect(startSpar(w, me(w), `p${master.id}`, true)).toBe('');
    expect(w.spar!.needYou).toBe(5);
    for (let n = 0; n < 5; n++) { w.spar!.gap = 0; hurtEnemy(w, e2, 1, me(w)); }
    delete w.spar;
    expect(rankIn(o, sc)).toBe(2);
    expect(trialWith(o, master)).toBeNull(); // (no rank above)
    // (practice, any day, with one's own school)
    expect(startSpar(w, me(w), `p${first.id}`, false)).toBe('');
    expect(w.spar!.sc).toBeUndefined();
    delete w.spar; e1.peace = true; delete e1.spar;
    // another school: its trial leaves this one
    const other = c.schools.find((x) => x.id !== sc.id && holderOf(c, 'disciple', { sc: x.id }));
    if (!other) return;
    const f2 = holderOf(c, 'disciple', { sc: other.id })!, e3 = body(w, f2);
    expect(trialWith(o, f2)!.leaves).toBe(sc.name);
    expect(startSpar(w, me(w), `p${f2.id}`, true)).toBe('');
    for (let n = 0; n < 3; n++) { w.spar!.gap = 0; hurtEnemy(w, e3, 1, me(w)); }
    expect(rankIn(o, other)).toBe(1);
    expect(rankIn(o, sc)).toBe(0);
  });

  it('a trial lost changes nothing, and is tried again only the next day; time is called on a bout nobody wins', () => {
    const { w, sc, first } = school();
    const o = w.overworld, e = body(w, first);
    expect(startSpar(w, me(w), `p${first.id}`, true)).toBe('');
    const hp = me(w).hp;
    w.spar!.drill = 0;
    for (let n = 0; n < 3; n++) { me(w).invuln = 0; damagePlayer(w, me(w), 80, false, e); }
    expect(w.spar!.won).toBe(false);
    expect(me(w).hp).toBe(hp);
    expect(rankIn(o, sc)).toBe(0);
    expect(e.peace).toBe(true);
    delete w.spar;
    expect(startSpar(w, me(w), `p${first.id}`, true)).toBe('one trial a day');
    o.day += 1;
    expect(startSpar(w, me(w), `p${first.id}`, true)).toBe('');
    w.spar!.t = 0.01; w.spar!.drill = 0;
    step(w, [still]);
    expect((w.spar as { won?: boolean } | undefined)?.won).toBe(false);
    expect(rankIn(o, sc)).toBe(0);
  });

  it('Learn Technique still answers in the owner\'s words, and an outsider is refused a practice bout', () => {
    const { w, master } = school();
    body(w, master);
    me(w).menu = { kind: 'talk', propId: -1, who: `p${master.id}` };
    say(w, me(w), 'do:learn');
    expect(me(w).menu!.talk!.log.at(-1)!.says).toContain(NO_TECHNIQUES);
    expect(startSpar(w, me(w), `p${master.id}`, false)).toBe('the court is for its own');
  });

  it('standings and the rank come whole out of a save; a rank in a school that is gone is dropped', () => {
    const { w, sc, first } = school();
    const o = w.overworld, e = body(w, first);
    expect(startSpar(w, me(w), `p${first.id}`, true)).toBe('');
    for (let n = 0; n < 3; n++) { w.spar!.gap = 0; hurtEnemy(w, e, 1, me(w)); }
    const raw = JSON.parse(JSON.stringify(toSave(w)));
    expect(JSON.stringify(raw)).not.toContain('"spar"');
    const back = fromSave(JSON.parse(JSON.stringify(raw)), 5)!;
    expect(back.overworld.cast!.member).toMatchObject({ sc: sc.id, r: 1 });
    expect(back.overworld.cast!.schools.map((x) => patronOf(back.overworld, x))).toEqual(o.cast!.schools.map((x) => patronOf(o, x)));
    const bad = fromSave(JSON.parse(JSON.stringify(raw).split(`"member":{"sc":${sc.id},`).join('"member":{"sc":987654,')), 5)!;
    expect(bad.overworld.cast!.member).toBeUndefined();
  });
});

describe('after a bout (Reset Pass 1, piece 1A; the owner, archive N153; line 14)', () => {
  it('a bout ended in the middle of his wind-up leaves him at rest; and he knows who he faced: the glance never says "does not know you"', () => {
    const { w, first } = school();
    const o = w.overworld, key = `p${first.id}`;
    // (before a word has passed)
    expect(first.mind?.met).toBeUndefined();
    expect(glanceOf(w, key)!.lines.join(' ')).toMatch(/does not know you/);
    const e = body(w, first);
    expect(startSpar(w, me(w), key, true)).toBe('');
    w.spar!.drill = 0;
    // he is winding up as the last touch lands
    e.state = 'windup'; e.stateT = 0.4; e.n = 2;
    for (let n = 0; n < 3; n++) { w.spar!.gap = 0; hurtEnemy(w, e, 9999, me(w)); }
    expect(w.spar!.won).toBe(true);
    expect(e.state).toBe('idle'); expect(e.stateT).toBe(0);
    expect(e.peace).toBe(true);
    expect(o.cast!.bout).toMatchObject({ who: first.id, won: true });
    const after = glanceOf(w, key)!.lines.join(' ');
    expect(after).not.toMatch(/does not know you/);
    expect(after).toMatch(/You had the better of (him|her) on the mats today/);
    expect(first.mind?.met).toBe(Math.floor(o.day));
    // the next day: a fellow of his school
    for (let n = 0; n < 200 && w.spar; n++) step(w, [still]);
    o.day += 1;
    const next = glanceOf(w, key)!.lines.join(' ');
    expect(next).not.toMatch(/does not know you|on the mats today/);
    expect(next).toMatch(/of (his|her) school/);
    // (and a day's bout is not kept in a save)
    expect(fromSave(JSON.parse(JSON.stringify(toSave(w))), 5)!.overworld.cast!.bout).toBeUndefined();
  });

  it('a bout LOST is remembered too, the same day', () => {
    const { w, first } = school();
    const key = `p${first.id}`, e = body(w, first);
    expect(startSpar(w, me(w), key, true)).toBe('');
    w.spar!.drill = 0;
    for (let n = 0; n < 3; n++) { me(w).invuln = 0; damagePlayer(w, me(w), 50, false, e); }
    expect(w.spar!.won).toBe(false);
    expect(glanceOf(w, key)!.lines.join(' ')).toMatch(/had the better of you on the mats today/);
  });
});
