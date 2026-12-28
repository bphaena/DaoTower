// THE FATE PRELUDE (Phase 4 of the overworld, piece 7; src/sim/prelude.ts). What is held here: a world made by the
// rules begins as it always did (the game opens the prelude, never the rules); the cards are three, of different
// patterns, each about a different REAL living person at your home or a road from it; the same world deals the same
// cards; an answer gives its one thing and its tie, and nothing else; skipping gives the even start and no ties; a
// world is dealt once; it comes out of a save sound.

import { describe, expect, it } from 'vitest';
import { FATE_PATTERNS, PRELUDE } from '../src/data/prelude';
import { PILLARS } from '../src/data/lines';
import { personOf } from '../src/sim/cast';
import { metCard } from '../src/sim/met';
import { roadsFrom, settlementAt } from '../src/sim/overworld';
import { pillarsNow } from '../src/sim/pillars';
import { answerPrelude, dealt, openPrelude, preludeDue, preludeView } from '../src/sim/prelude';
import { fromSave, toSave } from '../src/sim/save';
import { createWorld } from '../src/sim/sim';
import { createTestWorld } from '../src/sim/testroom';
import type { World } from '../src/sim/types';
import { act, run } from './helpers';

const me = (w: World) => w.players[0];
const SEEDS = Array.from({ length: 20 }, (_, i) => 4000 + i * 211);

describe('the Fate Prelude', () => {
  it('a world made by the rules begins as it always did: nothing is opened, nothing is dealt, until the game asks', () => {
    const w = createWorld(31);
    expect(me(w).menu).toBeNull();
    expect(w.overworld.cast!.fate).toBeUndefined();
    expect(preludeDue(w)).toBe(true);
    run(w, { moveX: 1 }, 30);
    expect(w.overworld.cast!.fate).toBeUndefined();
    expect(preludeDue(createTestWorld(31, 'strain'))).toBe(false); // (never in the test room)
  });

  it('over twenty worlds: three cards, of different patterns, each about a different living person at home or a road from it; the same world, the same cards', () => {
    for (const seed of SEEDS) {
      const w = createWorld(seed), o = w.overworld, cards = dealt(o);
      expect(cards.length, `seed ${seed}`).toBe(PRELUDE.cards);
      expect(new Set(cards.map((d) => d.pattern.id)).size).toBe(cards.length);
      expect(new Set(cards.map((d) => d.who.id)).size).toBe(cards.length);
      const near = new Set([o.home, ...roadsFrom(o, o.home)]);
      for (const d of cards) {
        expect(personOf(o.cast!, d.who.id)).toBe(d.who);
        expect(near.has(d.who.node)).toBe(true);
        expect(settlementAt(o, d.who.node)).toBeDefined();
        expect(d.pattern.who.some((k) => k === '' || d.who.post?.k === k)).toBe(true);
      }
      expect(dealt(createWorld(seed).overworld).map((d) => [d.pattern.id, d.who.id])).toEqual(cards.map((d) => [d.pattern.id, d.who.id]));
      // every card's words are filled: no brace is left in what the screen shows
      openPrelude(w);
      for (let i = 0; i < cards.length; i++) {
        const v = preludeView(w)!;
        expect(v.n).toBe(i + 1);
        expect([v.title, v.text, ...v.rows.flatMap((r) => [r.label, r.hint]), v.told ?? ''].join(' ')).not.toMatch(/[{}]|undefined/);
        act(w, { type: 'prelude', pick: i % 2 });
      }
      expect(preludeView(w)).toBeNull();
      expect(me(w).menu).toBeNull();
    }
  });

  it('an answer gives its one thing and its tie, and nothing else; the person\'s page says so; a debt is remembered', () => {
    const w = createWorld(31), o = w.overworld, c = o.cast!, cards = dealt(o), p = me(w);
    expect(openPrelude(w)).toBe(true);
    expect(p.menu).toMatchObject({ kind: 'prelude' });
    // (a card is answered or skipped on its own buttons: it is not closed and walked away from)
    const at = [p.x, p.y];
    act(w, { type: 'closeMenu' });
    run(w, { moveX: 1 }, 20);
    expect(p.menu).toMatchObject({ kind: 'prelude' });
    expect([p.x, p.y]).toEqual(at);
    let per = PILLARS.start, pre = PILLARS.start, gems = p.gems, debts = 0;
    cards.forEach((d, i) => {
      const pick = i % 2, ch = d.pattern.choices[pick], before = { ...(d.who.mind ?? { trust: 0, aff: 0, fear: 0 }) };
      const base = d.who.mind ? before : null;
      act(w, { type: 'prelude', pick });
      per += ch.per ?? 0; pre += ch.pre ?? 0; gems += ch.gems ?? 0; debts += ch.tie === 'debt' ? 1 : 0;
      const t = PRELUDE.ties[ch.tie], m = d.who.mind!;
      if (base) { expect(m.trust - base.trust).toBe(t.trust); expect(m.aff - base.aff).toBe(t.aff); }
      else expect(Math.sign(m.aff - (ch.tie === 'grudge' ? 1 : -1))).toBe(ch.tie === 'grudge' ? -1 : 1);
      expect(metCard(w, `p${d.who.id}`).join(' ')).toMatch(/before you took the road/);
    });
    expect(pillarsNow(w.run)).toMatchObject({ per, pre });
    expect(per + pre).toBeLessThanOrEqual(PILLARS.start * 2 + PRELUDE.cards);
    expect(p.gems).toBe(gems);
    expect((c.owed ?? []).length).toBe(debts);
    expect(c.fate!.picks.map((x) => x.card)).toEqual(cards.map((d) => d.pattern.id));
    expect(p.menu).toBeNull();
    // dealt once
    expect(preludeDue(w)).toBe(false);
    expect(openPrelude(w)).toBe(false);
    act(w, { type: 'prelude', pick: 0 });
    expect(pillarsNow(w.run)).toMatchObject({ per, pre });
    expect(p.gems).toBe(gems);
  });

  it('skipping gives the even start and no ties: one card, or all of them', () => {
    const w = createWorld(31), o = w.overworld, p = me(w), gems = p.gems;
    const minds = JSON.stringify(o.cast!.people.map((q) => q.mind ?? null));
    openPrelude(w);
    act(w, { type: 'prelude', pick: -1 });
    expect(preludeView(w)!.n).toBe(2);
    act(w, { type: 'prelude', pick: -2 });
    expect(p.menu).toBeNull();
    expect(pillarsNow(w.run)).toMatchObject({ per: PILLARS.start, pre: PILLARS.start });
    expect(p.gems).toBe(gems);
    expect(JSON.stringify(o.cast!.people.map((q) => q.mind ?? null))).toBe(minds);
    expect(o.cast!.fate).toEqual({ day: Math.floor(o.day), picks: [] });
    expect(o.cast!.owed).toBeUndefined();
    expect(preludeDue(w)).toBe(false);
  });

  it('it comes out of a save sound: what was answered is kept, a card left in hand is closed, and rubbish is dropped', () => {
    const w = createWorld(31), o = w.overworld;
    openPrelude(w);
    act(w, { type: 'prelude', pick: 0 });
    const kept = o.cast!.fate!.picks.map((x) => ({ ...x }));
    const raw = JSON.stringify(toSave(w));
    const back = fromSave(JSON.parse(raw), 5)!;
    expect(back.overworld.cast!.fate).toEqual({ day: o.cast!.fate!.day, picks: kept });
    expect(preludeDue(back)).toBe(false);
    expect(preludeView(back)).toBeNull();
    const bad = fromSave(JSON.parse(raw.split('"picks":[').join('"picks":[{"card":7},null,')), 5)!;
    expect(bad.overworld.cast!.fate!.picks).toEqual(kept);
  });

  it('the table: eight patterns, two answers each, each giving exactly one thing', () => {
    expect(FATE_PATTERNS).toHaveLength(8);
    expect(new Set(FATE_PATTERNS.map((p) => p.id)).size).toBe(8);
    for (const p of FATE_PATTERNS) for (const ch of p.choices) expect([ch.per, ch.pre, ch.gems].filter((x) => x).length, p.id).toBe(1);
  });
});
