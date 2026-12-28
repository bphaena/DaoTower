// SPEAKING WITH ONE OF A PLACE'S PEOPLE (Phase 4 of the overworld, pieces 2 and 3): a web-page panel low on the
// screen (the owner's rule B6, Hybrid), the world still seen behind it. His picture, his name and what he is; the
// first glance (src/sim/glance.ts); then what is said, told by a narrator in the second and third person
// (src/sim/dialogue.ts); and what can be said next: things to ASK ABOUT (keys 1 to 7) and things to DO (a letter
// each). No rule lives here: a press is the action `say`.

import { DEEDS, type Deed } from '../../data/lines';
import { button, closeScreen, el, picOf, showScreen } from '../dom';
import { glanceOf, pillarsLine, seenOf, talkOptions } from '../../sim/sim';
import type { MenuHost } from './host';

const DEED_KEYS: Record<Deed, string> = { talk: 't', flatter: 'f', give: 'g', threaten: 'h', service: 'r', hire: 'i', learn: 'l', spar: 'p', follow: 'w', dismiss: 'x' };

export function drawTalkMenu(m: MenuHost): void {
  const who = m.me.menu?.who, g = who ? glanceOf(m.world, who) : null;
  if (!who || !g) { m.actions.push({ type: 'closeMenu' }); return; }
  const talk = m.me.menu?.talk, opts = talkOptions(m.world, m.me), seen = seenOf(m.world.overworld, who), pillars = pillarsLine(m.world, m.me);
  const say = (what: string) => () => { m.actions.push({ type: 'say', what }); };
  const onKey = (ev: KeyboardEvent): boolean => { if (ev.key === 'e' || ev.key === 'E') { closeScreen('talk'); return true; } return false; };
  showScreen(m.game, 'talk', { modal: true, cls: 'tk', onKey, onClose: () => { if (m.me.menu?.kind === 'talk') m.actions.push({ type: 'closeMenu' }); } }, JSON.stringify([who, g, talk?.n ?? 0, talk?.ask ?? '', talk?.log[talk.log.length - 1] ?? null, opts, pillars, m.me.gems]), (root) => {
    const box = el('div', 'dp-panel tk-box');
    box.dataset.id = 'talk';
    const url = seen ? picOf(m.game, `char_${seen.look}_0`) : '', pic = url ? el('img', 'tk-pic') : null;
    if (pic) pic.src = url;
    const head = el('div', 'tk-head', ...(pic ? [pic] : []), el('div', 'dp-grow', el('h2', 'dp-title tk-title', g.title), el('div', 'tk-sub', g.sub)), el('div', 'tk-you dp-dim', pillars));
    box.append(head);
    const body = el('div', 'tk-body');
    if (!talk?.log.length) body.append(...g.lines.map((t) => el('p', 'tk-line', t)));
    else {
      const before = talk.log[talk.log.length - 2], now = talk.log[talk.log.length - 1];
      if (before) body.append(el('p', 'tk-line tk-old', `${before.narr} ${before.says}`));
      body.append(el('p', 'tk-line tk-narr', `${now.you} ${now.narr}`), el('p', 'tk-line tk-says', now.says));
    }
    box.append(body);
    if (opts.why.length) box.append(el('div', 'tk-opts', el('span', 'tk-lab', 'ANSWER'), ...opts.why.map((o, i) => button(`[${i + 1}] ${o.label}`, say(o.id), { key: String(i + 1), id: `talk:${o.id}`, first: i === 0 }))));
    else {
      box.append(el('div', 'tk-opts', el('span', 'tk-lab', 'ASK ABOUT'), ...opts.ask.map((o, i) => button(`[${i + 1}] ${o.label}`, say(o.id), { key: String(i + 1), id: `talk:${o.id}`, first: i === 0 }))));
      box.append(el('div', 'tk-opts', el('span', 'tk-lab', 'DO'), ...opts.act.map((o) => { const k = DEED_KEYS[o.id.slice(3) as Deed] ?? '', off = o.id === 'do:give' && m.me.gems < 1; return button(`[${k.toUpperCase()}] ${o.label}`, say(o.id), { key: k, id: `talk:${o.id}`, quiet: true, off }); })));
    }
    box.append(el('div', 'tk-close dp-dim', '[E] or [Esc]  step back'));
    root.append(box);
  });
}
export const TALK_KEYS = { deeds: DEED_KEYS, labels: DEEDS };
