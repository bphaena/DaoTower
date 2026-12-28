// The feedback box: a small form on the web-page layer (src/game/dom.ts; plain HTML, so typing just works)
// that sends what the tester wrote to the owner's Google Form. Settings: src/data/feedback.ts

import Phaser from 'phaser';
import { FEEDBACK } from '../data/feedback';
import { button, closeScreen, dialog, domOpen, el, openScreen } from './dom';
import { loadName, saveName } from './storage';
import { FONT } from './ui';

/** False until the owner's form is filled in: then no feedback button is shown anywhere. */
export const feedbackReady = (): boolean => !!(FEEDBACK.formId && FEEDBACK.entryMessage);

let info: () => string = () => '';
/** Each scene says what is on screen (character, floor...) so it can be sent along with the message. */
export function setFeedbackInfo(fn: () => string): void { info = fn; }

export const feedbackOpen = (): boolean => domOpen('feedback');

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

/** Opens the feedback box, on the web-page layer (src/game/dom.ts): the game's own keys are still until it closes. */
export function openFeedback(game: Phaser.Game, onClose?: () => void, anyway = false): void {
  if (feedbackOpen() || (!feedbackReady() && !anyway)) return;
  let closeTimer = 0;
  const close = (): void => closeScreen('feedback');
  openScreen(game, 'feedback', { onClose: () => { window.clearTimeout(closeTimer); onClose?.(); } }, (root) => {
    const text = el('textarea', 'dp-field'), name = FEEDBACK.entryName ? el('input', 'dp-field') : null, note = el('span', 'dp-grow dp-note', 'Esc to close');
    text.maxLength = FEEDBACK.maxLength; text.placeholder = 'Type here...'; text.dataset.first = '1';
    if (name) { name.maxLength = 60; name.placeholder = 'Your name (optional)'; name.value = loadName(); }
    const cancel = button('CANCEL', close, { quiet: true });
    const send = button('SEND', () => {
      const message = text.value.trim();
      if (!message) return;
      send.disabled = true; cancel.disabled = true; text.disabled = true;
      note.textContent = 'Sending...';
      const fields = new URLSearchParams();
      fields.set(`entry.${FEEDBACK.entryMessage}`, message);
      if (FEEDBACK.entryName && name?.value.trim()) fields.set(`entry.${FEEDBACK.entryName}`, name.value.trim());
      if (FEEDBACK.entryInfo) fields.set(`entry.${FEEDBACK.entryInfo}`, [location.pathname, env.VITE_BUILT, info()].filter(Boolean).join(' | '));
      if (name) saveName(name.value.trim());
      // Google does not let another site read its reply, so "it went out without a network error" is all we can know
      fetch(`https://docs.google.com/forms/d/e/${FEEDBACK.formId}/formResponse`, { method: 'POST', mode: 'no-cors', body: fields })
        .then(() => { note.textContent = 'Sent. Thank you!'; note.className = 'dp-grow dp-note dp-good'; closeTimer = window.setTimeout(close, 1300); })
        .catch(() => { note.textContent = 'Could not send. Check your internet and try again.'; note.className = 'dp-grow dp-note dp-bad'; send.disabled = false; cancel.disabled = false; text.disabled = false; });
    }, { off: true });
    text.addEventListener('input', () => { send.disabled = !text.value.trim(); });
    root.append(dialog(560,
      el('h2', 'dp-title', 'SEND FEEDBACK'),
      el('p', 'dp-sub', 'What is fun, what is broken, what is confusing? It all helps.'),
      text, name, el('div', 'dp-btns', note, cancel, send)));
  });
}

/** A "FEEDBACK" button for the title and end screens (the pause screen draws its own). Nothing appears until the form is set up. */
export function addFeedbackButton(scene: Phaser.Scene, x: number, y: number): void {
  if (!feedbackReady()) return;
  const w = 150, h = 34;
  const btn = scene.add.rectangle(x, y, w, h, 0x2b1d3a).setOrigin(0).setStrokeStyle(2, 0x2ee6d6).setDepth(1000).setInteractive({ useHandCursor: true });
  scene.add.text(x + w / 2, y + h / 2, 'FEEDBACK', { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5).setDepth(1001);
  btn.on('pointerover', () => btn.setFillStyle(0x4a2f66));
  btn.on('pointerout', () => btn.setFillStyle(0x2b1d3a));
  // opened when the click is let go, so the game never sees half a click
  btn.on('pointerup', () => openFeedback(scene.game));
}
