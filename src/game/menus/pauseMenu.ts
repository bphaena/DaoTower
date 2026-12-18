// The pause screen: everything you carry and wear, the controls, the test switches.

import { playSound } from '../../assets/loader';
import { ARMOR_TUNING } from '../../data/armor';
import { CULTIVATION, DIFFICULTIES } from '../../data/balance';
import { realmName } from '../../sim/core';
import { wornStats } from '../../sim/gear';
import { setCheat } from '../../sim/sim';
import { feedbackOpen, feedbackReady, openFeedback } from '../feedback';
import { CONTROLS } from '../TitleScene';
import { W, H, type MenuHost } from './host';
import { gearCard, armorCard, fistsCard } from './itemCard';

/** The pause screen: everything you carry and wear, in full. [C] shows the controls instead. */
export function drawPause(m: MenuHost) {
  const u = m.hud, p = m.me, w = m.world;
  u.rect(0, 0, W, H, 0x05030a, 0.86);
  u.text(640, 40, 'PAUSED', 44, '#ffd23e', 0.5, 0.5);
  u.text(640, 78, 'Esc, P or Tab to carry on', 14, '#c8b8e0', 0.5, 0.5);
  if (u.button(1040, 24, 210, 40, m.pauseTab === 'gear' ? '[C] CONTROLS' : '[C] YOUR GEAR', true, 0x5af0ff)) m.pauseTab = m.pauseTab === 'gear' ? 'controls' : 'gear';
  if (m.pauseTab === 'controls') {
    const cx = 380;
    u.panel(cx, 104, 520, 420, 0x5af0ff);
    u.text(cx + 14, 114, 'CONTROLS', 12, '#c8b8e0');
    CONTROLS.forEach(([k, v], i) => { u.text(cx + 24, 140 + i * 25, k, 13, '#5af0ff'); u.text(cx + 180, 140 + i * 25, v, 12, '#ffffff'); });
    u.text(cx + 24, 462, 'PARRY sends shots back much harder and stuns anyone who\nswings at you. Purple attacks cannot be parried: dash instead.', 12, '#ffd23e');
  } else {
    if (p.weapon) gearCard(m, 30, 104, 350, p.weapon, 'IN YOUR HANDS'); else fistsCard(m, 30, 104, 350, 'IN YOUR HANDS');
    if (p.offhand) gearCard(m, 390, 104, 350, p.offhand, 'SECOND SLOT — press Q to switch');
    else if (p.weapon) fistsCard(m, 390, 104, 350, 'SECOND SLOT: EMPTY — press Q for fists');
    else { u.panel(390, 104, 350, 90, 0x4a4a5a); u.text(565, 149, 'SECOND SLOT: EMPTY\nThe next weapon you pick up goes in your hands.', 12, '#9a8ab0', 0.5, 0.5); }
    // what you wear
    const none = (y: number, what: string) => { u.panel(750, y, 500, 90, 0x4a4a5a); u.text(1000, y + 45, `${what}: NONE\nLook in chests, on champions and rulers, and in the shop.`, 12, '#9a8ab0', 0.5, 0.5); };
    if (p.robe) armorCard(m, 750, 104, 500, p.robe, 'ROBE'); else none(104, 'ROBE');
    const by = 104 + (p.robe ? (p.robe.art ? 226 : 174) : 98);
    if (p.boots) armorCard(m, 750, by, 500, p.boots, 'BOOTS'); else none(by, 'BOOTS');
    const worn = wornStats(p);
    u.text(750, 90, `WHAT YOU WEAR   ·   armour ${Math.round(worn.armor)} (at most ${ARMOR_TUNING.cap}): every hit hurts ${Math.round(worn.armor)}% less`, 12, '#c8b8e0', 0, 0.5);
  }
  const d = DIFFICULTIES[w.run.difficulty];
  u.text(640, 572, `${d.name}: ${d.blurb}   ·   ${realmName(p.level)}, level ${p.level} (+${Math.round((p.level - 1) * CULTIVATION.damagePerLevel * 100)}% weapon damage)   ·   Year ${w.run.year}   ·   ${w.run.kills} kills, ${w.run.deaths} deaths`, 13, '#ffffff', 0.5, 0.5);
  // test switches: off again every time the game is loaded. (The world stands still while paused, so the rules are asked directly instead of through an action.)
  const ch = w.cheats;
  u.text(30, 566, 'TESTING', 12, '#c8b8e0');
  if (u.button(30, 584, 210, 30, `[G] GOD MODE: ${ch.god ? 'ON' : 'off'}`, true, ch.god ? 0xff5ad8 : 0x6a5a8a)) setCheat(w, 'god', !ch.god);
  if (u.button(30, 620, 210, 30, `[K] INSTAKILL: ${ch.kill ? 'ON' : 'off'}`, true, ch.kill ? 0xff5ad8 : 0x6a5a8a)) setCheat(w, 'kill', !ch.kill);
  if (u.button(330, 596, 300, 44, 'RESUME', true, 0x35d455)) { m.paused = false; playSound(m, 'pause'); }
  if (u.button(650, 596, 300, 44, 'RETURN TO THE TITLE', true, 0xffd23e)) {
    // in the overworld and in heaven everything is already saved; in the tower you carry on from the start of the floor
    m.ended = true;
    m.scene.start('Title');
  }
  if (feedbackReady() && !feedbackOpen() && u.button(650, 596, 300, 44, 'SEND FEEDBACK', true, 0x2ee6d6)) openFeedback(m.game);
  u.text(640, 662, w.loc.kind === 'tower' ? 'Your journey was saved when you entered m floor. If you leave now, you carry on from the start of m floor.' : 'Your journey is saved.', 12, '#c8b8e0', 0.5, 0.5);
}
