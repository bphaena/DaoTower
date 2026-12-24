// THE CLIPBOARD: the one place the game hands a text to the browser to copy (a world's seed, to share the world:
// the owner, archive N116 and N124, "Copy Seed"). No rules here.

let last = '', when = 0, count = 0;
/** For the browser check: how many times the game has copied something. */
export const copyCount = (): number => count;
/** For the browser check: the last text the game put on the clipboard. */
export const lastCopied = (): string => last;
/** Was this text copied a moment ago? (So the button that copied it can say so for a little while.) */
export const justCopied = (text: string, now = Date.now()): boolean => text === last && now - when < 2500;

/** The old way, for a browser that will not let a page write to the clipboard directly: a hidden field, selected and copied. */
function byField(text: string): void {
  try {
    const field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed'; field.style.left = '-1000px'; field.style.top = '0';
    document.body.appendChild(field);
    field.select();
    document.execCommand('copy');
    field.remove();
  } catch { /* (no clipboard at all: the seed is still on the screen to read) */ }
}
/** Put a text on the clipboard. */
export function copyText(text: string): void {
  last = text; when = Date.now(); count++;
  try {
    if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(text).catch(() => byField(text));
    else byField(text);
  } catch { byField(text); }
}
