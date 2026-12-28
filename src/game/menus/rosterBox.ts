// YOUR HOUSEHOLD (Phase 4 of the overworld, piece 4): everyone you have hired in this world, what each does, what
// they are paid and how loyal they are, in words (src/sim/hire.ts), opened from the pause screen. A web-page screen
// (the owner's rule B6): the list to the left, the picked hand's page to the right, with what you can tell him.
// No rule lives here, and no button reaches past `Action`: the game is paused, so a press sends its action through
// `runPaused` (src/sim/menuacts.ts), which gives back why it could not be done.

import type Phaser from 'phaser';
import { button, closeScreen, el, openScreen, picOf, row, scroller } from '../dom';
import { followMost, followers, handOf, handView, handsOf, keptWords, pillarsLine, runPaused, storeOf } from '../../sim/sim';
import { TOWER } from '../../data/balance';
import type { Action } from '../../sim/types';
import type { Player, World } from '../../sim/types';

let picked = -1, said = '', sure = -1;
/** (for the automated check) */
export const rosterBoxState = () => ({ picked });

export function openRoster(game: Phaser.Game, w: World, me: Player): void {
  said = ''; sure = -1;
  openScreen(game, 'roster', { cls: 'pb' }, (root, again) => {
    const o = w.overworld, rows = handsOf(o).map((h) => handView(w, h));
    if (!rows.some((r) => r.id === picked)) picked = rows[0]?.id ?? -1;
    const list = scroller('roster', 0);
    list.style.height = '';
    for (const r of rows) {
      const state = r.hurt ? `hurt: ${r.hurt} days` : r.follows ? 'with you' : r.loyalty;
      const line = row(`roster:${r.id}`, r.id === picked, () => { picked = r.id; said = ''; sure = -1; again(); },
        el('div', 'dp-grow mt-cell', el('div', 'mt-top', el('span', 'mt-name', r.name), el('span', 'mt-mood', state)), el('div', 'dp-dim mt-what', `your ${r.jobName}, ${r.place}  ·  ${r.wage} gems a season${r.owed ? '  ·  UNPAID' : ''}`)));
      (line.querySelector('.mt-mood') as HTMLElement).style.color = r.hurt || r.owed || r.loyalty === 'about to leave' ? '#ff8a7a' : r.loyalty === 'restless' ? '#ffd23e' : r.loyalty === 'steady' ? '#c8bca8' : '#9be28a';
      list.append(line);
    }
    if (!rows.length) list.append(el('p', 'dp-note', 'Nobody yet. Walk up to someone in a town, press E, and choose HIRE: a farmer for your plots, a porter for your stall, a steady hand as a steward, a sword at an inn to walk with you.'));
    const v = rows.find((r) => r.id === picked), card = el('div', 'pb-card dp-scroll');
    card.dataset.scroll = 'card';
    if (!v) card.append(el('p', 'dp-note', 'Nobody is picked.'));
    else {
      const url = picOf(game, v.job === 'fighter' ? 'char_ally_fighter_0' : `char_${v.sex ? 'townswoman' : 'townsman'}_0`), pic = url ? el('img', 'tk-pic') : null;
      if (pic) pic.src = url;
      card.append(el('div', 'tk-head', ...(pic ? [pic] : []), el('div', 'dp-grow', el('h2', 'dp-title', v.name), el('div', 'tk-sub', `Your ${v.jobName} at ${v.place}, ${v.years} years old.`))));
      card.append(el('p', 'dp-p', `${v.sex ? 'She' : 'He'} ${v.does}.`));
      card.append(el('p', 'dp-p', `Wage: ${v.wage} gems a season, taken from your strongroom there first, then from your purse.${v.owed ? ` UNPAID for ${v.owed} season${v.owed > 1 ? 's' : ''}.` : ''}`));
      card.append(el('p', 'dp-p', `Loyalty: ${v.loyalty}. A paid season steadies it; an unpaid one breaks it quickly.`));
      if (v.greedy !== null) card.append(el('p', 'dp-p', v.greedy ? `You read ${v.sex ? 'her' : 'him'}: GREEDY. Left restless, ${v.sex ? 'she' : 'he'} may rob you and run.` : `You read ${v.sex ? 'her' : 'him'}: not a greedy one.`));
      if (v.job === 'fighter') card.append(el('p', 'dp-p', v.hurt ? `Hurt: fit to walk again in ${v.hurt} days.` : v.follows ? `Walks with you (${followers(o).length} of ${followMost(w)} who will follow you). The Tower counts ${v.sex ? 'her' : 'him'} among its ${TOWER.partyMost === 3 ? 'three' : TOWER.partyMost}.` : `Waits at ${v.place}: call ${v.sex ? 'her' : 'him'} there.`));
      if (v.job === 'steward') {
        card.append(el('p', 'dp-p', `Last word: ${v.told || 'none yet. It comes when the season turns.'}`));
        card.append(el('p', 'dp-p', `If a kingdom claims the place while you are away: ${v.word === 'yield' ? 'YIELD to it.' : v.word === 'refuse' ? 'REFUSE it.' : 'no standing word (the claim waits for you).'}`));
      }
      const kept = keptWords(storeOf(o, v.s));
      card.append(el('p', 'dp-p', `Your strongroom at ${v.place}: ${kept || 'empty'}.${kept ? ' Take it at the Town Hall there.' : ''}`));
      const send = (what: Extract<Action, { type: 'roster' }>['what']): string => runPaused(w, me.id, [{ type: 'roster', id: v.id, what }])[0] ?? '';
      const tell = (why: string): void => { said = why ? `It cannot be done: ${why}.` : ''; sure = -1; again(); };
      const btns = el('div', 'dp-btns');
      if (v.job === 'fighter') btns.append(v.follows ? button('WAIT AT HOME', () => tell(send('wait')), { id: 'roster:wait' }) : button('FOLLOW ME', () => tell(send('follow')), { id: 'roster:follow' }));
      if (v.job === 'steward') btns.append(
        button('WORD: YIELD', () => tell(send('yield')), { id: 'roster:yield', quiet: v.word !== 'yield' }),
        button('WORD: REFUSE', () => tell(send('refuse')), { id: 'roster:refuse', quiet: v.word !== 'refuse' }),
        button('NO WORD', () => tell(send('noword')), { id: 'roster:noword', quiet: v.word !== '' }));
      btns.append(sure === v.id
        ? button('REALLY DISMISS', () => { const why = send('dismiss'); sure = -1; said = why ? `It cannot be done: ${why}.` : `${v.name} is in your service no longer.`; again(); }, { id: 'roster:dismiss' })
        : button('DISMISS', () => { if (handOf(o, v.id)) { sure = v.id; again(); } }, { id: 'roster:dismiss', quiet: true }));
      card.append(btns);
      if (said) card.append(el('p', 'dp-note', said));
    }
    const wages = rows.reduce((n, r) => n + r.wage, 0);
    root.append(el('div', 'dp-panel pb-box',
      el('h2', 'dp-title', 'YOUR HOUSEHOLD'),
      el('p', 'dp-sub', `${rows.length} hand${rows.length === 1 ? '' : 's'}, ${wages} gems a season in wages; you carry ${me.gems}. ${pillarsLine(w, me)}.`),
      el('div', 'dp-btns', el('span', 'dp-grow'), button('[ESC] CLOSE', () => closeScreen('roster'), { quiet: true, id: 'roster:close', first: true })),
      el('div', 'pb-body', list, card)));
  });
}
