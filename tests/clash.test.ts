// THE RUNE WORLD, PART TWO: reading runes. Counter, counter-counter, the three-stack; a master that adapts; and the
// rule that a mindless spammer loses to anyone on even footing (Shot 1 of the `rune-tower` branch; archive N156).
import { describe, expect, it } from 'vitest';
import { FEEL, FIGHTERS, FORM_COUNTERS, PATTERNS, RUNES, RUNE_FEEL, STARTER_SKILLS, WUXING } from '../src/data/runes';
import { buildAnswer, openTele, readPatterns } from '../src/sim/clash';
import { answersTo, compile, counterMatch, createDojoWorld, matchesNow, partnersOf, runeBody, runeRate } from '../src/sim/sim';
import type { Enemy, SimEvent, World } from '../src/sim/types';
import { act, face, go, said } from './runeHelpers';

const arena = (mode: string, seed = 21): { w: World; e: Enemy } => {
  const w = createDojoWorld(seed);
  act(w, { type: 'rune', op: 'spar', id: mode });
  const e = partnersOf(w)[0];
  face(w, e, 150);
  return { w, e };
};
/** He shows this technique, now. */
const show = (w: World, e: Enemy, id: string, dur = 1): void => { openTele(w, e, { pattern: id, name: PATTERNS[id].name, runes: [...PATTERNS[id].runes] }, dur); e.state = 'castWind'; e.stateT = 0; e.fighter!.aim = Math.PI; };
/** A technique of yours that beats his runes: a palm with the first rune that answers them. */
const answer = (theirs: string[]): string[] => { const a = answersTo(theirs)[0]; return RUNES[a].tab === 'form' ? [a] : ['palm', a]; };

describe('countermatch', () => {
  it('knows what beats what: the forms', () => {
    for (const [mine, theirs] of [['ward', 'nova'], ['ward', 'slam'], ['counterBreak', 'beam'], ['counterBreak', 'dash'], ['thrust', 'beam'], ['thrust', 'dash'], ['blink', 'slam'], ['blink', 'slash'], ['backstep', 'slam'], ['backstep', 'slash'], ['deflect', 'bolt'], ['deflect', 'wave']]) {
      expect(counterMatch(['palm', mine], [theirs, 'force']), `${mine} > ${theirs}`).toEqual({ rune: mine, beats: theirs });
      expect(counterMatch([theirs], [mine, 'palm']), `${theirs} does not beat ${mine}`).toBeNull();
    }
  });
  it('...and the five phases', () => {
    for (const [mine, theirs] of [['water', 'fire'], ['fire', 'ice'], ['fire', 'metal'], ['earth', 'lightning'], ['metal', 'wood'], ['wood', 'earth']]) expect(counterMatch(['palm', mine], ['palm', theirs]), `${mine} > ${theirs}`).toEqual({ rune: mine, beats: theirs });
    expect(counterMatch(['palm', 'fire'], ['palm', 'water'])).toBeNull();
    expect(counterMatch(['palm', 'force'], ['beam', 'fire'])).toBeNull();
    expect(Object.keys(FORM_COUNTERS).length + Object.keys(WUXING).length).toBe(11);
  });
  it('whatever a master answers a counter with beats what was thrown, and can itself be answered (never a Thrust of Water)', () => {
    const thrown = [...STARTER_SKILLS.map((s) => s.runes), ['slash', 'fire'], ['palm', 'water'], ['thrust'], ['palm', 'earth'], ['ward'], ['blink'], ['deflect', 'metal'], ['palm', 'wood'], ['backstep'], ['counterBreak']];
    // (one world: every answer is a fresh draw of its dice)
    const w = createDojoWorld(7);
    for (let i = 0; i < 200; i++) {
      for (const t of thrown) {
        const k = buildAnswer(w, t);
        expect(answersTo(k.runes).length, `${t.join('+')} -> ${k.runes.join('+')}`).toBeGreaterThan(0);
        if (answersTo(t).length) expect(counterMatch(k.runes, t), `${t.join('+')} -> ${k.runes.join('+')}`).not.toBeNull();
        expect(k.runes.every((r) => !!RUNES[r])).toBe(true);
      }
    }
  });
  it('every technique a fighter or a master knows can be answered by one of the four you start with', () => {
    const w = createDojoWorld(1);
    const skills = runeBody(w, 0).skills;
    for (const id of [...FIGHTERS.fighter.patterns, ...FIGHTERS.master.patterns]) expect(skills.some((s) => counterMatch(s, PATTERNS[id].runes)), PATTERNS[id].name).toBe(true);
  });
});

describe('the counter clash', () => {
  it('a fighter shows his runes before he looses them, and the world slows a moment to read them', () => {
    const { w, e } = arena('fighter');
    const heard: SimEvent[] = [];
    e.fighter!.castCd = 0; e.fighter!.lungeCd = 99;
    for (let i = 0; i < 200 && !said(heard, 'tele').length; i++) go(w, {}, 1, e, heard);
    const t = said(heard, 'tele')[0];
    expect(t).toBeDefined();
    expect(t.runes!.length).toBe(2);
    expect(t.text).toMatch(/ · /);
    expect(e.fighter!.tele).not.toBeNull();
    expect(e.state).toBe('castWind');
    expect(runeRate(w)).toBe(RUNE_FEEL.slowScale);
    // ...and if nothing answers it, it comes
    for (let i = 0; i < 200 && !said(heard, 'cast').some((c) => c.a === 0); i++) go(w, {}, 1, e, heard);
    expect(said(heard, 'cast').some((c) => c.a === 0 && c.runes!.join() === t.runes!.join())).toBe(true);
  });
  it('COUNTER: a technique with the rune that beats his, loosed while he shows them, breaks his and carries sixty parts in a hundred of its power', () => {
    const { w, e } = arena('fighter');
    const b = runeBody(w, 0);
    show(w, e, 'emberBolt');
    b.skills[0] = ['bolt', 'water'];
    expect(matchesNow(w, w.players[0])[0]).toBe(true);
    expect(matchesNow(w, w.players[0])[1]).toBe(false);
    const hp = e.hp;
    const heard = go(w, { rune: 1 }, 1, e);
    const c = said(heard, 'counter')[0];
    expect(c).toBeDefined();
    expect(c.text).toBe('COUNTER!');
    expect(c.runes).toEqual(['water', 'fire']);
    expect(c.a).toBeCloseTo(FEEL.counterStack.a * compile(PATTERNS.emberBolt.runes).power, 5);
    expect(e.fighter!.tele).toBeNull();
    expect(e.stunT).toBeGreaterThan(0); // (his technique is broken, and so is his footing)
    go(w, {}, 40, e, heard);
    expect(said(heard, 'cast').some((x) => x.a === 0)).toBe(false); // (it never came)
    // what landed: the bolt, and his own power on top (a staggered man takes half as much again)
    const plain = compile(['bolt', 'water']).damage;
    expect(hp - e.hp).toBeGreaterThanOrEqual(Math.floor((plain + c.a!) * 1.4));
  });
  it('a technique with no answer in it is only a technique', () => {
    const { w, e } = arena('fighter');
    show(w, e, 'emberBolt');
    runeBody(w, 0).skills[0] = ['bolt', 'force'];
    const heard = go(w, { rune: 1 }, 1, e);
    expect(said(heard, 'counter').length).toBe(0);
    expect(e.fighter!.tele).not.toBeNull();
  });
  it('COUNTER-COUNTER: a master answers with the rune that beats yours, and a slowed window opens', () => {
    const { w, e } = arena('master');
    const b = runeBody(w, 0);
    show(w, e, 'flameBeam');
    b.skills[0] = ['slash', 'water'];
    const heard = go(w, { rune: 1 }, 1, e);
    expect(said(heard, 'counter').length).toBe(1);
    const k = w.rune!.clash!;
    expect(k).not.toBeNull();
    expect(said(heard, 'clashOpen')[0].runes).toEqual(k.runes);
    expect(counterMatch(k.runes, ['slash', 'water'])).not.toBeNull(); // (his answer beats what was thrown)
    expect(k.dur).toBe(FEEL.clashSlow.a);
    expect(runeRate(w)).toBe(RUNE_FEEL.slowScale);
    expect(e.stunT).toBe(0); // (a master is not broken by one counter: he answers it)
    // the window is real time: 0.8 of a second is about a quarter of one in the slowed world
    let n = 0;
    while (w.rune!.clash && n++ < 200) go(w, {}, 1, e, heard);
    expect(n).toBeGreaterThan((FEEL.clashSlow.a * RUNE_FEEL.slowScale * 60) * 0.8);
    expect(n).toBeLessThan((FEEL.clashSlow.a * RUNE_FEEL.slowScale * 60) * 1.3 + 2);
    // ...unanswered, his answer lands, carrying a share of what was thrown at him
    expect(said(heard, 'clashLost').length).toBe(1);
    expect(said(heard, 'cast').some((c) => c.a === 0 && c.runes!.join() === k.runes.join())).toBe(true);
  });
  it('THE THREE-STACK: beat his answer too, and all four blows land as one, about a third of his health', () => {
    const { w, e } = arena('master');
    const b = runeBody(w, 0), p = w.players[0];
    w.cheats.calm = true;
    show(w, e, 'flameBeam');
    b.skills[0] = ['slash', 'water'];
    const heard = go(w, { rune: 1 }, 1, e);
    const k = w.rune!.clash!;
    const powers = [...k.powers];
    expect(powers.length).toBe(3); // his blow, yours, his answer
    // (a wrong one first: it is no answer, and the window stays open)
    b.skills[1] = ['palm', 'force'];
    go(w, { rune: 2 }, 1, e, heard);
    expect(said(heard, 'noMatch').length).toBe(1);
    expect(w.rune!.clash).not.toBeNull();
    b.skills[2] = answer(k.runes);
    expect(matchesNow(w, p)[2]).toBe(true);
    const hp = e.hp;
    go(w, { rune: 3 }, 1, e, heard);
    const s = said(heard, 'stack3')[0];
    expect(s).toBeDefined();
    expect(s.text).toBe('COUNTER-COUNTER-COUNTER!');
    const total = powers.reduce((a, x) => a + x, 0) + compile(b.skills[2]).power;
    expect(s.a).toBe(Math.round(Math.max(e.maxHp * RUNE_FEEL.burstFloor, Math.min(e.maxHp * RUNE_FEEL.burstCap, total))));
    expect(s.a! / e.maxHp).toBeGreaterThanOrEqual(0.3);
    expect(s.a! / e.maxHp).toBeLessThanOrEqual(0.4);
    expect(hp - e.hp).toBeGreaterThanOrEqual(s.a!);
    expect(w.rune!.clash).toBeNull();
    expect(e.stunT).toBeGreaterThan(1.5); // (and he is open for a long moment)
  });
  it('three full clashes put a master down', () => {
    const { w, e } = arena('master');
    const b = runeBody(w, 0);
    w.cheats.calm = true;
    for (let round = 0; round < 3 && !e.dead; round++) {
      e.stunT = 0; e.state = 'idle'; b.cd = b.cd.map(() => 0); go(w, {}, 1, e);
      face(w, e, 150);
      show(w, e, FIGHTERS.master.patterns[round]);
      b.skills[0] = answer(PATTERNS[FIGHTERS.master.patterns[round]].runes);
      go(w, { rune: 1 }, 1, e);
      b.skills[1] = answer(w.rune!.clash!.runes);
      go(w, { rune: 2 }, 1, e);
      go(w, {}, 30, e);
    }
    expect(e.hp).toBeLessThanOrEqual(e.maxHp * 0.1);
  });
});

describe('a master adapts', () => {
  it('a technique that was countered is ADAPTED: he says so, and never shows it again', () => {
    const { w, e } = arena('master');
    const b = runeBody(w, 0), mem = e.fighter!.memory!;
    w.cheats.calm = true;
    const heard: SimEvent[] = [];
    show(w, e, 'flameBeam');
    b.skills[0] = ['slash', 'water'];
    go(w, { rune: 1 }, 1, e, heard);
    expect(mem.adapted).toEqual(['flameBeam']);
    expect(said(heard, 'adapted')[0].text).toBe('HE READ MY FLAME BEAM — SWITCHING FORMS!');
    expect(mem.used.water).toBe(1);
    for (let i = 0; i < 200; i++) expect(readPatterns(w, e).real.pattern).not.toBe('flameBeam');
  });
  it('when all he knew has been read he builds new techniques, away from what your counters beat, and feints', () => {
    const { w, e } = arena('master');
    const b = runeBody(w, 0), mem = e.fighter!.memory!;
    w.cheats.calm = true;
    for (const id of FIGHTERS.master.patterns) {
      w.rune!.clash = null; e.stunT = 0; e.hp = e.maxHp; b.cd = b.cd.map(() => 0); go(w, {}, 1, e);
      show(w, e, id);
      b.skills[0] = answer(PATTERNS[id].runes);
      go(w, { rune: 1 }, 1, e);
    }
    expect([...mem.adapted].sort()).toEqual([...FIGHTERS.master.patterns].sort());
    const beaten = new Set<string>();
    for (const r of Object.keys(mem.used)) for (const x of [...(FORM_COUNTERS[r] ?? []), ...(WUXING[r] ?? [])]) beaten.add(x);
    let feints = 0;
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const next = readPatterns(w, e);
      expect(next.real.pattern.startsWith('mix:')).toBe(true);
      expect(FIGHTERS.master.patterns).not.toContain(next.real.pattern);
      expect(next.real.runes.length).toBe(3);
      expect(answersTo(next.real.runes).length, next.real.runes.join('+')).toBeGreaterThan(0); // (nothing he shows is without an answer)
      if (next.fake) expect(answersTo(next.fake.runes).length, next.fake.runes.join('+')).toBeGreaterThan(0);
      // (while a Form and an element are left that nothing of yours has beaten, he uses only those)
      expect(beaten.has(next.real.runes[0]) && beaten.size < 7, next.real.runes.join('+')).toBe(false);
      seen.add(next.real.pattern);
      if (next.fake) { feints++; expect(next.fake.runes[0] === next.real.runes[0] && next.fake.runes[1] === next.real.runes[1]).toBe(false); }
    }
    expect(mem.mixups).toBe(300);
    expect(seen.size).toBeGreaterThan(5);
    expect(feints).toBeGreaterThan(60);
    expect(feints).toBeLessThan(200);
  });
  it('a feint: a counter thrown at what he pretends to show hits nothing, and the real technique stands there instead', () => {
    const { w, e } = arena('master');
    const b = runeBody(w, 0);
    openTele(w, e, { pattern: 'mix:slam+earth+scale', name: 'Earth Ground Slam', runes: ['slam', 'earth', 'scale'] }, 1, { pattern: 'mix:bolt+fire+echo', name: 'Fire Bolt', runes: ['bolt', 'fire', 'echo'] });
    e.state = 'castWind'; e.stateT = 0;
    expect(e.fighter!.tele!.runes).toEqual(['bolt', 'fire', 'echo']); // (what he shows)
    b.skills[0] = ['palm', 'water'];
    const heard = go(w, { rune: 1 }, 1, e);
    expect(said(heard, 'feinted').length).toBe(1);
    expect(said(heard, 'counter').length).toBe(0);
    expect(e.fighter!.tele!.runes).toEqual(['slam', 'earth', 'scale']);
    expect(e.fighter!.tele!.fake).toBeUndefined();
    // ...which can itself be countered (Wood overcomes Earth)
    b.skills[1] = ['palm', 'wood'];
    go(w, { rune: 2 }, 1, e, heard);
    expect(said(heard, 'counter').length).toBe(1);
  });
});

describe('no cheese', () => {
  /** Walk at him holding the left button and the kick, and never think. Who is left standing? */
  const spam = (mode: string, seed: number): { won: boolean; seconds: number; left: number } => {
    const { w, e } = arena(mode, seed);
    const p = w.players[0];
    let s = 0;
    for (; s < 60 * 90 && !p.dead && !e.dead; s++) {
      const d = Math.hypot(e.x - p.x, e.y - p.y) || 1;
      go(w, { fire: true, kick: true, moveX: d > 40 ? (e.x - p.x) / d : 0, moveY: d > 40 ? (e.y - p.y) / d : 0 }, 1, e);
    }
    return { won: e.dead && !p.dead, seconds: s / 60, left: Math.max(0, e.hp) / e.maxHp };
  };
  it('a mindless kick-and-strike spammer loses to a Martial Fighter', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) { const r = spam('fighter', seed); expect(r.won, `seed ${seed}: ${JSON.stringify(r)}`).toBe(false); expect(r.left, `seed ${seed}`).toBeGreaterThan(0.15); }
  }, 60_000);
  it('...and to an Adaptive Master, badly', () => {
    for (const seed of [1, 2, 3, 4]) { const r = spam('master', seed); expect(r.won, `seed ${seed}: ${JSON.stringify(r)}`).toBe(false); expect(r.left, `seed ${seed}`).toBeGreaterThan(0.5); }
  }, 60_000);
  it('a fighter holds his footing through plain strikes: they hurt him, but they do not stop his hands', () => {
    const { w, e } = arena('fighter');
    w.cheats.god = true;
    const p = w.players[0];
    face(w, e, 44);
    let stunned = 0, swings = 0;
    const heard: SimEvent[] = [];
    for (let i = 0; i < 60 * 6; i++) { face(w, e, 44); go(w, { fire: true }, 1, e, heard); if (e.stunT > 0) stunned++; }
    swings = said(heard, 'foeSwing').length;
    expect(e.hp).toBeLessThan(e.maxHp);
    expect(swings).toBeGreaterThan(5); // (he went on striking through it)
    expect(stunned / (60 * 6)).toBeLessThan(0.3);
    expect(p.dead).toBe(false);
  });
  it('...but the heavy runes break it: a few Mountain Palms stagger him', () => {
    const { w, e } = arena('fighter');
    w.cheats.god = true; w.cheats.calm = true;
    const b = runeBody(w, 0), heard: SimEvent[] = [];
    for (let i = 0; i < 4 && !said(heard, 'break').length; i++) { face(w, e, 44); e.fighter!.guarding = false; e.state = 'rest'; e.stateT = 0; b.cd = b.cd.map(() => 0); go(w, { rune: 2 }, 1, e, heard); go(w, {}, 12, e, heard); }
    expect(said(heard, 'break').length).toBeGreaterThanOrEqual(1);
  });
  it('chaff of the Tower has no footing: it falls to two or three blows', () => {
    const w = createDojoWorld(3);
    act(w, { type: 'rune', op: 'door', n: 1 });
    const p = w.players[0], e = w.enemies.find((x) => !x.bossRoom)!;
    w.enemies = [e];
    w.cheats.god = true; w.cheats.calm = true;
    const b = runeBody(w, 0);
    let blows = 0;
    while (!e.dead && blows < 6) { e.x = p.x + 50; e.y = p.y; e.kx = e.ky = 0; b.cd = b.cd.map(() => 0); go(w, { rune: 1 + (blows % 2) }, 1, e); go(w, {}, 25, e); blows++; }
    expect(e.dead).toBe(true);
    expect(blows).toBeLessThanOrEqual(4);
  });
});
