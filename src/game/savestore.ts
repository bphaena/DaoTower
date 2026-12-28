// WHERE A SAVE IS KEPT, AS RULES (Phase 4 of the overworld, piece 0; the owner, archive N143: "Kill the 500 KB
// `localStorage` ceiling permanently before Phase 4 adds people"). This file knows of no browser: it is handed two
// stores (src/game/storage.ts hands it the browser's; the tests hand it stand-ins) and holds the rules between them.
//
//   THE DEEP STORE   IndexedDB: large, and it answers later.
//   THE QUICK STORE  localStorage: small (about 5 MB of text), and it answers at once.
//
// THE SAVE IS READ ONCE, before the title appears (`init`), and then lives in memory: every screen still reads it at
// once, as it always did. Each write is kept in memory at once and queued for the deep store; two writes asked for
// while one is under way become one (the newest).
//
// A TAB THAT IS HIDDEN OR CLOSED (`flush`): a write to the deep store cannot be waited for as a tab closes. So the
// newest save is ALSO left in the quick store as a "tail" with its number, at once; the next time the game opens, a
// tail newer than what the deep store holds is the save, and is written through. A tail is cleared once the deep
// store has caught up.
//
// THE ONE-TIME MOVE: a save found in the quick store under the old name is copied into the deep store, read back to
// prove it, and marked moved. The old text is left where it is and never read again.
//
// A BROWSER THAT REFUSES THE DEEP STORE (a private window): the game keeps saving to the quick store as it always
// did, and the title says so (`mode`).

/** What the deep store keeps under a name: the text, and the number of the write (a larger number is newer). */
export interface Rec { n: number; text: string }
export interface Deep { get(key: string): Promise<Rec | undefined>; set(key: string, rec: Rec): Promise<void>; del(key: string): Promise<void> }
export interface Quick { getItem(key: string): string | null; setItem(key: string, text: string): void; removeItem(key: string): void }
/** deep: in IndexedDB. quick: in localStorage, as before Phase 4. none: this browser keeps nothing. */
export type Mode = 'deep' | 'quick' | 'none';

const recOf = (raw: string | null): Rec | null => {
  if (!raw) return null;
  try { const r = JSON.parse(raw) as Rec; return r && typeof r.n === 'number' && typeof r.text === 'string' ? r : null; } catch { return null; }
};

export class SaveStore {
  mode: Mode = 'none';
  /** The one-time move happened in this sitting. */
  moved = false;
  private text: string | null = null;
  private undo: string | null = null;
  private n = 0;
  private queued: Rec | null = null;
  private busy: Promise<void> | null = null;
  private deep: Deep | null;
  private quick: Quick | null;
  private key: string;

  constructor(key: string, deep: Deep | null, quick: Quick | null) { this.key = key; this.deep = deep; this.quick = quick; }

  private q<T>(fn: (q: Quick) => T): T | null { try { return this.quick ? fn(this.quick) : null; } catch { return null; } }

  /** Read the save, once. Never throws: a store that fails is done without. */
  async init(): Promise<void> {
    let rec: Rec | undefined;
    if (this.deep) {
      try { rec = await this.deep.get(this.key); }
      catch { this.deep = null; }
    }
    if (this.deep && !rec && !this.q((q) => q.getItem(`${this.key}-moved`))) {
      // THE ONE-TIME MOVE: copied, read back, and only then marked
      const old = this.q((q) => q.getItem(this.key));
      if (old) {
        try {
          await this.deep.set(this.key, { n: 1, text: old });
          const back = await this.deep.get(this.key);
          if (back?.text !== old) throw new Error('not read back');
          rec = back; this.moved = true;
          this.q((q) => q.setItem(`${this.key}-moved`, '1'));
        } catch { this.deep = null; }
      }
    }
    if (!this.deep) {
      this.mode = this.quick ? 'quick' : 'none';
      this.text = this.q((q) => q.getItem(this.key));
      this.undo = this.q((q) => q.getItem(`${this.key}-undo`));
      return;
    }
    this.mode = 'deep';
    // (a tab was closed before its last write was through: what it left behind is newer)
    const tail = recOf(this.q((q) => q.getItem(`${this.key}-tail`)));
    if (tail && tail.n > (rec?.n ?? 0)) { rec = tail; this.queued = tail; }
    else if (tail) this.q((q) => q.removeItem(`${this.key}-tail`));
    this.text = rec?.text ?? null; this.n = rec?.n ?? 0;
    try { this.undo = (await this.deep.get(`${this.key}-undo`))?.text ?? null; } catch { this.undo = null; }
    this.pump();
  }

  /** The save's text, as last read or written (null: none). */
  read(): string | null { return this.text; }

  /** Keep this text as the save. True: it is kept (in memory at once; in the store as soon as it answers). */
  write(text: string): boolean {
    if (this.mode === 'none') return false;
    if (this.mode === 'quick') {
      try { this.quick!.setItem(this.key, text); } catch { return false; }
      this.text = text;
      return true;
    }
    this.text = text; this.n++;
    this.queued = { n: this.n, text };
    this.pump();
    return true;
  }

  private pump(): void {
    if (this.busy || !this.queued || !this.deep) return;
    const rec = this.queued;
    this.queued = null;
    this.busy = this.deep.set(this.key, rec).then(
      () => { const tail = recOf(this.q((q) => q.getItem(`${this.key}-tail`))); if (tail && tail.n <= rec.n) this.q((q) => q.removeItem(`${this.key}-tail`)); },
      // (the deep store refused this write: the newest is left in the quick store, where the next sitting finds it)
      () => { if (!this.queued) this.leaveTail(); },
    ).then(() => { this.busy = null; this.pump(); });
  }
  private leaveTail(): void {
    if (this.text === null) return;
    this.q((q) => q.setItem(`${this.key}-tail`, JSON.stringify({ n: this.n, text: this.text })));
  }

  /** THE TAB IS HIDDEN OR CLOSING: anything not yet through is left in the quick store at once, and the write is begun. */
  flush(): void {
    if (this.mode !== 'deep' || (!this.queued && !this.busy)) return;
    this.leaveTail();
    this.pump();
  }
  /** Is a write still on its way to the store? */
  get pending(): boolean { return !!this.queued || !!this.busy; }
  /** Resolves when nothing is on its way to the store. */
  async settled(): Promise<void> { while (this.busy) await this.busy; }

  // ---------------------------------------------------------------- the one UNDO of an import
  /** The save an import replaced, if one is kept (null: none). */
  kept(): string | null { return this.undo; }
  /** Keep this text as the one UNDO (null: forget it). */
  keep(text: string | null): void {
    this.undo = text;
    const key = `${this.key}-undo`;
    if (this.mode === 'deep' && this.deep) { void (text === null ? this.deep.del(key) : this.deep.set(key, { n: 1, text })).catch(() => undefined); return; }
    this.q((q) => (text === null ? q.removeItem(key) : q.setItem(key, text)));
  }
}
