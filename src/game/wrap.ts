// The parts of the menu toolkit that are plain arithmetic (no drawing), kept apart so the tests can run them.

/** What a scrolling list remembers between frames. The menu that shows the list keeps it. */
export interface ListState { scroll: number } // the first row shown

/** Break text into lines of at most `maxChars` letters, at spaces. A line break in the text is kept. */
export function wrapText(s: string, maxChars: number): string[] {
  const out: string[] = [], max = Math.max(1, Math.floor(maxChars));
  for (const para of s.split('\n')) {
    let line = '';
    for (let word of para.split(' ')) {
      while (word.length > max) { // a word longer than a whole line is cut
        if (line) { out.push(line); line = ''; }
        out.push(word.slice(0, max)); word = word.slice(max);
      }
      if (!line) line = word;
      else if (line.length + 1 + word.length <= max) line += ' ' + word;
      else { out.push(line); line = word; }
    }
    out.push(line);
  }
  return out;
}

/** Keep a list's scroll inside what there is to show. Returns the first row shown. */
export function clampScroll(state: ListState, count: number, shown: number): number {
  state.scroll = Math.max(0, Math.min(Math.max(0, count - shown), Math.round(state.scroll) || 0));
  return state.scroll;
}
