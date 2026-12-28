// WHERE THE SAVE IS KEPT, AND A SAVE AS A FILE (Phase 4 of the overworld, piece 0; the owner, archive N143: "Kill the
// 500 KB `localStorage` ceiling permanently before Phase 4 adds people", "one-click Export / Import of a `.daotower`
// file"). The browser's two stores are stood in for here: src/game/savestore.ts knows of no browser.

import { describe, expect, it } from 'vitest';
import { SAVE } from '../src/data/balance';
import { SaveStore, type Deep, type Quick, type Rec } from '../src/game/savestore';
import { fromSave, migrate, toSave } from '../src/sim/save';
import { FILE_MARK, fileName, fileOf, holdsOf, readFile, takeWorld } from '../src/sim/savefile';
import { createWorld } from '../src/sim/sim';

/** A stand-in for localStorage. */
function quick(start: Record<string, string> = {}): Quick & { all: Record<string, string> } {
  const all = { ...start };
  return { all, getItem: (k) => (k in all ? all[k] : null), setItem: (k, v) => { all[k] = v; }, removeItem: (k) => { delete all[k]; } };
}
/** A stand-in for IndexedDB. `hold`: writes wait until `let()` is called (a slow disk, a closing tab). */
function deep(start: Record<string, Rec> = {}, hold = false): Deep & { all: Record<string, Rec>; sets: number; let: () => void; waiting: number } {
  const all = { ...start }, wait: (() => void)[] = [];
  const d = {
    all, sets: 0, waiting: 0,
    let: () => { for (const f of wait.splice(0)) f(); d.waiting = 0; },
    get: async (k: string) => all[k],
    set: (k: string, r: Rec) => new Promise<void>((yes) => { const go = () => { all[k] = r; d.sets++; yes(); }; if (hold) { wait.push(go); d.waiting = wait.length; } else go(); }),
    del: async (k: string) => { delete all[k]; },
  };
  return d;
}
const tick = () => new Promise<void>((yes) => setTimeout(yes, 0));
const KEY = 'daotower-save-test';

describe('the save moves to the large store, once', () => {
  it('a save found in the old place is copied, read back, and marked moved; the old text is left where it is and never read again', async () => {
    const q = quick({ [KEY]: '{"old":1}' }), d = deep();
    const s = new SaveStore(KEY, d, q);
    await s.init();
    expect(s.mode).toBe('deep');
    expect(s.moved).toBe(true);
    expect(s.read()).toBe('{"old":1}');
    expect(d.all[KEY].text).toBe('{"old":1}');
    expect(q.all[KEY]).toBe('{"old":1}');
    expect(q.all[`${KEY}-moved`]).toBe('1');
    // the next sitting: what is in the old place has changed (another build wrote there), and it is not read
    s.write('{"new":2}');
    await s.settled();
    q.all[KEY] = '{"stale":3}';
    const next = new SaveStore(KEY, d, q);
    await next.init();
    expect(next.moved).toBe(false);
    expect(next.read()).toBe('{"new":2}');
    // and a browser whose large store has been emptied does not bring the old text back
    const bare = new SaveStore(KEY, deep(), q);
    await bare.init();
    expect(bare.read()).toBeNull();
  });

  it('nothing in either place: an empty save, kept in the large store from the first write', async () => {
    const q = quick(), d = deep(), s = new SaveStore(KEY, d, q);
    await s.init();
    expect(s.read()).toBeNull();
    expect(s.write('a')).toBe(true);
    expect(s.read()).toBe('a');
    await s.settled();
    expect(d.all[KEY]).toEqual({ n: 1, text: 'a' });
    expect(q.all[KEY]).toBeUndefined();
  });

  it('a browser that refuses the large store keeps saving the old way, and says so by its mode; one with no store at all keeps nothing', async () => {
    const q = quick({ [KEY]: 'was' });
    const broken: Deep = { get: async () => { throw new Error('no'); }, set: async () => { throw new Error('no'); }, del: async () => undefined };
    const s = new SaveStore(KEY, broken, q);
    await s.init();
    expect(s.mode).toBe('quick');
    expect(s.read()).toBe('was');
    expect(s.write('now')).toBe(true);
    expect(q.all[KEY]).toBe('now');
    expect(q.all[`${KEY}-moved`]).toBeUndefined();
    // a large store that takes the copy and does not give it back is not trusted either
    const liar: Deep = { get: async () => undefined, set: async () => undefined, del: async () => undefined };
    const t = new SaveStore(KEY, liar, quick({ [KEY]: 'was' }));
    await t.init();
    expect(t.mode).toBe('quick');
    // full: the old store refuses, and the game is told
    const full: Quick = { getItem: () => null, setItem: () => { throw new Error('full'); }, removeItem: () => undefined };
    const f = new SaveStore(KEY, null, full);
    await f.init();
    expect(f.write('x')).toBe(false);
    const none = new SaveStore(KEY, null, null);
    await none.init();
    expect(none.mode).toBe('none');
    expect(none.write('x')).toBe(false);
  });
});

describe('a save that answers later: nothing is lost to a closed tab', () => {
  it('writes asked for while one is under way become one, the newest', async () => {
    const d = deep({}, true), s = new SaveStore(KEY, d, quick());
    await s.init();
    s.write('1'); s.write('2'); s.write('3');
    expect(s.read()).toBe('3');
    expect(s.pending).toBe(true);
    await tick(); d.let(); await tick(); d.let(); await s.settled();
    expect(d.all[KEY]).toEqual({ n: 3, text: '3' });
    expect(d.sets).toBe(2);
    expect(s.pending).toBe(false);
  });

  it('a write asked for as the tab hides: the newest is left in the quick store at once, and the next sitting finds it', async () => {
    const q = quick(), d = deep({ [KEY]: { n: 4, text: 'old' } }, true), s = new SaveStore(KEY, d, q);
    await s.init();
    s.write('newest');
    s.flush();
    expect(JSON.parse(q.all[`${KEY}-tail`])).toEqual({ n: 5, text: 'newest' });
    // THE TAB CLOSES HERE: the large store never got it
    expect(d.all[KEY].text).toBe('old');
    const d2 = deep({ [KEY]: { n: 4, text: 'old' } }), next = new SaveStore(KEY, d2, q);
    await next.init();
    expect(next.read()).toBe('newest');
    await next.settled();
    expect(d2.all[KEY]).toEqual({ n: 5, text: 'newest' });
    expect(q.all[`${KEY}-tail`]).toBeUndefined();
    // and one more write is numbered after it
    next.write('after');
    await next.settled();
    expect(d2.all[KEY]).toEqual({ n: 6, text: 'after' });
  });

  it('a tab hidden and shown again: the write goes through, and what was left behind is cleared; an old tail never beats a newer save', async () => {
    const q = quick(), d = deep({}, true), s = new SaveStore(KEY, d, q);
    await s.init();
    s.write('a'); s.flush();
    expect(q.all[`${KEY}-tail`]).toBeTruthy();
    await tick(); d.let(); await s.settled();
    expect(q.all[`${KEY}-tail`]).toBeUndefined();
    s.flush(); // (nothing on its way: nothing is left behind)
    expect(q.all[`${KEY}-tail`]).toBeUndefined();
    const q2 = quick({ [`${KEY}-tail`]: JSON.stringify({ n: 2, text: 'stale' }) }), t = new SaveStore(KEY, deep({ [KEY]: { n: 9, text: 'fresh' } }), q2);
    await t.init();
    expect(t.read()).toBe('fresh');
    expect(q2.all[`${KEY}-tail`]).toBeUndefined();
  });

  it('the large store refuses one write: the newest is left in the quick store for the next sitting', async () => {
    let fail = true;
    const base = deep(), d: Deep = { get: base.get, del: base.del, set: (k, r) => (fail ? Promise.reject(new Error('no')) : base.set(k, r)) };
    const q = quick(), s = new SaveStore(KEY, d, q);
    await s.init();
    s.write('kept');
    await s.settled();
    expect(JSON.parse(q.all[`${KEY}-tail`]).text).toBe('kept');
    fail = false;
    s.write('kept2');
    await s.settled();
    expect(base.all[KEY].text).toBe('kept2');
    expect(q.all[`${KEY}-tail`]).toBeUndefined();
  });
});

describe('a save as a file: EXPORT SAVE and IMPORT', () => {
  const lived = (seed = 7919) => { const w = createWorld(seed); return { w, save: toSave(w) }; };

  it('a round trip through a .daotower file is identical, and the game wakes from it', () => {
    const { save } = lived();
    const text = fileOf(save, 'build-1', 'alpha', '2026-12-27'), back = readFile(text);
    expect(text.startsWith(`{"file":"${FILE_MARK}"`)).toBe(true);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(JSON.stringify(back.save)).toBe(JSON.stringify(migrate(save)));
    expect(back.build).toBe('build-1');
    expect(back.holds.worlds).toHaveLength(1);
    expect(back.holds.worlds[0].text).toMatch(/^World 7919, year \d+, home /);
    expect(back.holds.life).toMatch(/^A life in progress/);
    expect(fromSave(back.save, 5)).toBeTruthy();
    // a second trip changes nothing more
    const again = readFile(fileOf(back.save, 'b', 'c', 'd'));
    expect(again.ok && JSON.stringify(again.save)).toBe(JSON.stringify(back.save));
    expect(fileName(new Date(2026, 11, 7))).toBe('daotower-2026-12-07.daotower');
  });

  it('a file from a newer build, a broken file, a file of something else and an empty one are refused in words, and nothing is changed', () => {
    const { save } = lived();
    const newer = JSON.stringify({ file: FILE_MARK, format: 1, save: { ...save, version: SAVE.version + 1 } });
    const cases: [string, RegExp][] = [
      [newer, /newer build/],
      [fileOf(save, '', '', '').slice(0, 400), /cannot be read/],
      [JSON.stringify({ hello: 'world' }), /not a save of this game/],
      [JSON.stringify(save), /not a save of this game/],
      ['', /empty/],
      [JSON.stringify({ file: FILE_MARK, save: { version: 'x' } }), /cannot be read by this build/],
      ['null', /not a save/],
    ];
    for (const [text, why] of cases) {
      const r = readFile(text);
      expect(r.ok).toBe(false);
      if (!r.ok) { expect(r.why).toMatch(why); expect(r.why).not.toMatch(/undefined|NaN|\[object/); }
    }
  });

  it('TAKE ONE WORLD: the file\'s world goes onto your shelf behind the one you live in; a world you already have is never written over', () => {
    const mine = lived(7919).save, theirs = lived(4242).save;
    const got = takeWorld(mine, theirs, 4242);
    expect(got.ok).toBe(true);
    if (!got.ok) return;
    expect(got.save.worlds!.map((o) => o.seed)).toEqual([7919, 4242]);
    expect(JSON.stringify(got.save.run)).toBe(JSON.stringify(migrate(mine)!.run));
    expect(mine.worlds).toHaveLength(1); // (yours is not touched until the answer is kept)
    expect(fromSave(got.save, 5)!.overworld.seed).toBe(7919);
    const same = takeWorld(mine, mine, 7919);
    expect(same.ok).toBe(false);
    if (!same.ok) expect(same.why).toMatch(/already have world 7919/);
    const gone = takeWorld(mine, theirs, 1);
    expect(gone.ok).toBe(false);
    expect(holdsOf(got.save).worlds).toHaveLength(2);
  });

  it('one UNDO: the save an import replaced is kept until it is taken back or forgotten, across sittings', async () => {
    const q = quick(), d = deep(), s = new SaveStore(KEY, d, q);
    await s.init();
    s.write('mine');
    expect(s.kept()).toBeNull();
    s.keep('mine'); s.write('theirs');
    await s.settled(); await tick();
    const next = new SaveStore(KEY, d, q);
    await next.init();
    expect(next.read()).toBe('theirs');
    expect(next.kept()).toBe('mine');
    next.write(next.kept()!); next.keep(null);
    await next.settled(); await tick();
    const third = new SaveStore(KEY, d, q);
    await third.init();
    expect(third.read()).toBe('mine');
    expect(third.kept()).toBeNull();
  });
});
