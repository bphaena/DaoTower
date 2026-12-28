// THE SAVE BOX (Phase 4 of the overworld, piece 0; the owner, archive N143: "one-click Export / Import of a
// `.daotower` file"). A screen of the web-page layer (src/game/dom.ts). It says what the save in this browser holds,
// writes it out as a file, and (on the title only: a game that is being played would write over what was brought in)
// reads a file somebody chose, SHOWS WHAT IT HOLDS, and only then offers REPLACE MY SAVE or TAKE ONE WORLD. The save
// that was replaced is kept for one UNDO. Nothing here knows how a save is kept: that is src/game/storage.ts.

import type Phaser from 'phaser';
import type { FileRead, Holds } from '../../sim/savefile';
import { button, closeScreen, dialog, el, openScreen, row } from '../dom';
import { canUndo, exportSave, readImport, replaceSave, saveHolds, storageLine, takeOneWorld, undoImport } from '../storage';

export interface SaveBoxOpts {
  /** May a file be brought in here (the title), or only written out (the pause screen)? */
  canImport: boolean;
  /** The save in this browser was changed: whoever opened the box reads it again. */
  onChanged?: () => void;
  onClose?: () => void;
}
const size = (bytes: number): string => (bytes < 1024 ? `${bytes} bytes` : bytes < 1048576 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1048576).toFixed(1)} MB`);
const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** What a save holds, as lines. */
function holdsLines(h: Holds): HTMLElement[] {
  return [
    el('div', 'dp-kv', el('span', '', 'Life'), el('span', '', h.life)),
    el('div', 'dp-kv', el('span', '', 'Worlds'), el('span', '', h.worlds.length ? plural(h.worlds.length, 'world', 'worlds') : 'none yet')),
    el('div', 'dp-kv', el('span', '', 'Finished lives'), el('span', '', String(h.records))),
    el('div', 'dp-kv', el('span', '', 'In the vault'), el('span', '', plural(h.vault, 'thing', 'things'))),
    el('div', 'dp-kv', el('span', '', 'Size'), el('span', '', size(h.bytes))),
  ];
}

export function openSaveBox(game: Phaser.Game, opts: SaveBoxOpts): void {
  let file: Extract<FileRead, { ok: true }> | null = null, fileName = '';
  let view: 'home' | 'file' | 'replace' | 'undo' = 'home';
  let note = '', bad = false;
  const say = (text: string, wrong = false): void => { note = text; bad = wrong; };
  openScreen(game, 'save', { onClose: opts.onClose }, (root, again) => {
    const go = (v: typeof view): void => { view = v; again(); };
    const noteLine = note ? el('p', `dp-p ${bad ? 'dp-bad' : 'dp-good'}`, note) : null;
    if (noteLine) noteLine.dataset.id = 'save:note';
    const line = storageLine();
    if (view === 'home') {
      const mine = saveHolds();
      const pick = el('input');
      pick.type = 'file'; pick.accept = '.daotower,.json,application/json'; pick.style.display = 'none'; pick.dataset.id = 'save:file';
      pick.addEventListener('change', () => {
        const f = pick.files?.[0];
        if (!f) return;
        f.text().then((text) => {
          const got = readImport(text);
          if (got.ok) { file = got; fileName = f.name; say(''); go('file'); } else { say(`${f.name}: ${got.why}`, true); again(); }
        }, () => { say(`${f.name} could not be read.`, true); again(); });
      });
      root.append(dialog(620,
        el('h2', 'dp-title', 'YOUR SAVE'),
        el('p', 'dp-sub', 'Your game is saved in this browser as you play. A file is a copy you keep yourself, or carry to another computer.'),
        line ? el('p', 'dp-p dp-bad', line) : null,
        ...holdsLines(mine),
        mine.worlds.length ? el('div', 'dp-scroll', ...mine.worlds.map((o) => row(`save:mine:${o.seed}`, false, null, el('span', 'dp-grow', o.text)))) : null,
        el('div', 'dp-rule'), noteLine,
        el('div', 'dp-btns',
          button('[1] EXPORT SAVE', () => { const name = exportSave(); say(name ? `Written: ${name} (look in your Downloads folder).` : 'This browser would not write the file.', !name); again(); }, { key: '1', id: 'save:export', first: true }),
          opts.canImport ? button('[2] IMPORT A FILE', () => pick.click(), { key: '2', id: 'save:import' }) : null,
          opts.canImport && canUndo() ? button('[3] UNDO THE LAST IMPORT', () => go('undo'), { key: '3', id: 'save:undo', quiet: true }) : null,
          el('span', 'dp-grow'),
          button('[ESC] CLOSE', () => closeScreen('save'), { quiet: true, id: 'save:close' })),
        opts.canImport ? null : el('p', 'dp-note', 'To bring a file in, return to the title screen: a game being played would write over it.'),
        pick));
      const list = root.querySelector<HTMLElement>('.dp-panel > .dp-scroll');
      if (list) { list.dataset.scroll = 'mine'; list.style.maxHeight = '150px'; list.style.margin = '6px 0 0'; }
    } else if (view === 'file' && file) {
      const f = file, mine = new Set(saveHolds().worlds.map((o) => o.seed));
      const worlds = f.holds.worlds.map((o) => row(`save:world:${o.seed}`, false, null,
        el('span', 'dp-grow', o.text),
        mine.has(o.seed) ? el('span', 'dp-tag', 'YOU HAVE IT') : !o.whole ? null
          : button('TAKE THIS WORLD', () => { const why = takeOneWorld(f.save, o.seed); if (why) say(why, true); else { say(`World ${o.seed} is on your shelf of worlds. Nothing else of yours was changed.`); opts.onChanged?.(); view = 'home'; } again(); }, { id: `save:take:${o.seed}` })));
      const list = el('div', 'dp-scroll', ...worlds);
      list.dataset.scroll = 'theirs'; list.style.maxHeight = '190px'; list.style.margin = '6px 0 0';
      root.append(dialog(680,
        el('h2', 'dp-title', 'THE FILE HOLDS'),
        el('p', 'dp-sub', `${fileName}${f.when ? `, written ${f.when}` : ''}${f.build ? `, by build ${f.build}` : ''}. Nothing has been changed yet.`),
        ...holdsLines(f.holds),
        worlds.length ? list : null,
        el('div', 'dp-rule'), noteLine,
        el('div', 'dp-btns',
          button('[1] REPLACE MY SAVE', () => go('replace'), { key: '1', id: 'save:replace', first: true }),
          el('span', 'dp-grow dp-note', 'or take one world from the list'),
          button('[2] BACK', () => { say(''); go('home'); }, { key: '2', quiet: true, id: 'save:back' }))));
    } else if (view === 'replace' && file) {
      const f = file;
      root.append(dialog(560,
        el('h2', 'dp-title', 'REPLACE YOUR SAVE?'),
        el('p', 'dp-p dp-book', 'Everything in this browser (your life, your worlds, your finished lives and your vault) gives way to what the file holds.'),
        el('p', 'dp-p dp-note', 'The save you have now is kept, for one UNDO.'),
        el('div', 'dp-btns',
          button('[1] YES, REPLACE IT', () => { if (replaceSave(f.save)) { say('Your save is now the file\'s. UNDO THE LAST IMPORT brings the old one back.'); opts.onChanged?.(); } else say('This browser would not keep the save. Nothing was changed.', true); go('home'); }, { key: '1', id: 'save:yes' }),
          el('span', 'dp-grow'),
          button('[2] NO, GO BACK', () => go('file'), { key: '2', quiet: true, id: 'save:no', first: true }))));
    } else {
      root.append(dialog(560,
        el('h2', 'dp-title', 'UNDO THE LAST IMPORT?'),
        el('p', 'dp-p dp-book', 'Your save goes back to what it was just before the last file was brought in.'),
        el('p', 'dp-p dp-bad', 'Anything played since then is lost.'),
        el('div', 'dp-btns',
          button('[1] YES, UNDO IT', () => { if (undoImport()) { say('Your save is as it was before the import.'); opts.onChanged?.(); } else say('There was nothing to undo.', true); go('home'); }, { key: '1', id: 'save:yes' }),
          el('span', 'dp-grow'),
          button('[2] NO, GO BACK', () => go('home'), { key: '2', quiet: true, id: 'save:no', first: true }))));
    }
  });
}
