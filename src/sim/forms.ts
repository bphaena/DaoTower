// MONSTER BLOOD, the doing (V3 stage 2): guardians leave it, you drink it, the full set makes you a true
// monster, and V transforms you. The numbers are in src/data/blood.ts; the sums are in blood.ts.

import { BLOOD, BLOODS, BLOODS2, FORMS, FORM_POWER, blood2Id, bloodCount, bloodId } from '../data/blood';
import { hurtEnemy, healPlayer, newId, openGround } from './core';
import { hasAllBlood, hasAllBlood2, inForm, drunk, drunk2, formCooldownOf, formTimeOf } from './blood';
import { refreshMaxHp } from './gear';
import { packCount } from './inventory';
import type { Enemy, Player, World } from './types';

/** Has this player any use for this potion? (Not one already drunk.) */
export function wantsBlood(p: Player, id: string): boolean {
  const b2 = BLOODS2[id];
  // elder blood is only for the true monster of that blood
  if (b2) return p.form === b2.theme && !drunk2(p, b2.theme).includes(b2.index);
  return !!BLOODS[id] && !drunk(p, BLOODS[id].theme).includes(BLOODS[id].index);
}
/** Has this player any use for a guardian's potion: to drink, or (a true monster) to make its elder blood from? */
function needsBlood(p: Player, id: string): boolean {
  const b = BLOODS[id];
  if (!b || packCount(p, id) >= 1) return false;
  if (wantsBlood(p, id)) return true;
  return p.form === b.theme && !drunk2(p, b.theme).includes(b.index) && packCount(p, blood2Id(b.theme, b.index)) < 1;
}

/** A guardian falls: it leaves its floor's blood, unless everyone has drunk it or already carries it. */
export function dropBlood(w: World, e: Enemy): void {
  if (w.loc.kind !== 'tower') return;
  const id = bloodId(w.floor.def.theme, w.loc.floor);
  if (!BLOODS[id] || !w.players.some((p) => needsBlood(p, id))) return;
  if (w.pickups.some((k) => k.res === id && !k.dead)) return;
  // (placed by hand, a step below the guardian, so that nothing random is used: a fight plays out the same with or without blood in the game)
  const at = openGround(w.floor, e.x, e.y + 34);
  w.pickups.push({ id: newId(w), kind: 'res', x: at.x, y: at.y, vx: 0, vy: 0, value: 1, age: 0, dead: false, res: id, keep: true });
}

/**
 * One kind of blood at a time (owner, 2026-12-19: "if you take a potion for a new race you have to give up the
 * entirety of the old one"). These are the lands whose blood, elder blood and true form drinking this would end.
 */
export function bloodLost(p: Player, id: string): string[] {
  const b = BLOODS[id];
  if (!b) return [];
  const held = new Set([...Object.keys(p.blood).filter((t) => drunk(p, t).length), ...Object.keys(p.blood2).filter((t) => drunk2(p, t).length)]);
  if (p.form) held.add(p.form);
  held.delete(b.theme);
  return [...held];
}
/** "...a confirmation message the first time before you switch": true if it has only asked, and nothing was drunk. */
export function askBeforeBlood(w: World, p: Player, id: string): boolean {
  const lost = bloodLost(p, id);
  if (!lost.length || (p.bloodAsk?.id === id && p.bloodAsk.t > 0)) return false;
  p.bloodAsk = { id, t: BLOOD.askTime };
  w.events.push({ type: 'bloodAsk', id, lost, playerId: p.id });
  return true;
}

/** Drink one. The full set of a land makes you its true monster. Blood of another land ends all you had of the old one. */
export function drinkBlood(w: World, p: Player, id: string): void {
  p.bloodAsk = null;
  const b2 = BLOODS2[id];
  if (b2) {
    if (!wantsBlood(p, id)) return;
    p.blood2[b2.theme] = [...drunk2(p, b2.theme), b2.index].sort((x, y) => x - y);
    refreshMaxHp(p);
    if (hasAllBlood2(p, b2.theme)) w.events.push({ type: 'trueMonster', theme: b2.theme, playerId: p.id, tier: 2 });
    else w.events.push({ type: 'text', x: p.x, y: p.y - 60, text: `ELDER ${FORMS[b2.theme].blood.toUpperCase()}: ${drunk2(p, b2.theme).length} of ${bloodCount(b2.theme)}`, color: FORMS[b2.theme].color });
    return;
  }
  const b = BLOODS[id];
  if (!b || !wantsBlood(p, id)) return;
  const lost = bloodLost(p, id);
  if (lost.length) {
    for (const t of lost) { delete p.blood[t]; delete p.blood2[t]; }
    p.form = null; p.formT = 0; p.formCd = 0; // (any form held is another land's: this land's set is not yet whole, or the potion would not be wanted)
    refreshMaxHp(p);
    w.events.push({ type: 'bloodLost', lost, x: p.x, y: p.y, playerId: p.id });
  }
  p.blood[b.theme] = [...drunk(p, b.theme), b.index].sort((x, y) => x - y);
  const def = FORMS[b.theme];
  if (hasAllBlood(p, b.theme) && !p.form) {
    p.form = b.theme; p.formT = 0; p.formCd = 0;
    refreshMaxHp(p);
    w.events.push({ type: 'trueMonster', theme: b.theme, playerId: p.id });
  } else {
    w.events.push({ type: 'text', x: p.x, y: p.y - 60, text: `${def.blood.toUpperCase()}: ${drunk(p, b.theme).length} of ${bloodCount(b.theme)}`, color: def.color });
  }
}

/** The key: become the monster for a few seconds. */
export function transform(w: World, p: Player): void {
  if (!p.form || p.dead || p.formCd > 0 || p.formT > 0) return;
  p.formT = formTimeOf(p); p.formCd = formCooldownOf(p); p.webT = 0;
  w.events.push({ type: 'form', theme: p.form, x: p.x, y: p.y, playerId: p.id });
}

export function stepForm(w: World, p: Player, dt: number): void {
  if (p.bloodAsk && (p.bloodAsk.t -= dt) <= 0) p.bloodAsk = null;
  if (p.formT > 0) {
    p.formT -= dt;
    // the spider leaves a web behind it
    if (p.form === 'spiders' && !p.dead) {
      p.webT -= dt;
      if (p.webT <= 0) { p.webT = FORM_POWER.webEvery; w.floor.webs.push({ id: newId(w), x: p.x, y: p.y, life: FORM_POWER.webLife }); }
    }
  } else if (p.formCd > 0) p.formCd -= dt;
}

/** One of your hits has landed (dealt > 0): what the form you are in adds to it. */
export function formHit(w: World, p: Player, e: Enemy, dealt: number): void {
  if (!inForm(p) || dealt <= 0) return;
  if (p.form === 'demons' && !e.dead) { e.burnBy = p.id; e.burnT = FORM_POWER.burnTime; e.burnDps = Math.max(e.burnDps ?? 0, (dealt * FORM_POWER.burnFraction) / FORM_POWER.burnTime); e.burnTick = e.burnTick ?? FORM_POWER.burnTick; }
  if (p.form === 'undead') healPlayer(p, p.maxHp * FORM_POWER.stealOfMax);
}

/** Fires that are burning, and webs that are lying about. */
export function stepBlood(w: World, dt: number): void {
  for (const e of w.enemies) {
    e.webbed = false;
    if (e.dead || !e.burnT || e.burnT <= 0) continue;
    e.burnT -= dt; e.burnTick = (e.burnTick ?? 0) - dt;
    if (e.burnTick <= 0) {
      e.burnTick += FORM_POWER.burnTick;
      // the fire hurts as it always has (no attacker: no bonuses, and its ticks do not light it again), but a kill is
      // owed to whoever lit it, if they are still in the world (outside review, 2026-12-20, bug 6)
      const lit = w.players.find((q) => q.id === e.burnBy) ?? null;
      hurtEnemy(w, e, (e.burnDps ?? 0) * FORM_POWER.burnTick, null, 0, lit);
    }
    if (e.burnT <= 0) e.burnDps = 0;
  }
  const webs = w.floor.webs;
  if (!webs.length) return;
  for (const web of webs) {
    web.life -= dt;
    for (const e of w.enemies) if (!e.dead && Math.hypot(e.x - web.x, e.y - web.y) < FORM_POWER.webRadius + 10) e.webbed = true;
  }
  w.floor.webs = webs.filter((q) => q.life > 0);
}
