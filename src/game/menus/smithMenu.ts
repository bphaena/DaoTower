// THE BLACKSMITH'S SCREEN (the forge of the owner's brief, archive N92; Blacksmithing: N95 to N97). Four tabs:
// MEND (as it always was), FORGE (a part from a material), FIT A PART (a loose part onto a weapon), TAKE APART
// (a part off a spare weapon, at a risk). It is also the screen of a smith hidden in the tower. The rules are
// src/sim/smithing.ts; this only draws them and asks. The robe and the boots you wear go through the same three
// tabs as a weapon (owner, 2026-12-23, archive N110: "Yes we can add them to the forge").

import { RARITIES } from '../../data/rarities';
import { RESOURCES } from '../../data/resources';
import { SLOT_FORM, SMITHING, SMITH_TALK } from '../../data/smithing';
import { GEAR_TUNING, WEAPON_BASES } from '../../data/weapons';
import { ARMOR_BASES, ARMOR_SLOTS } from '../../data/armor';
import { armorParts, isArmor, itemName, partsOf } from '../../sim/gear';
import { materialWords, packMaterials } from '../../sim/materials';
import { madeOf, materialName, partAbility, partPassives, partStat, partTitle } from '../../sim/partnames';
import { abilityLost, extractBlock, extractChance, extractFee, favoured, fitsAt, forgeBlock, forgeFee, forgeOdds, keeperLevel, keeperName, kindsOf, liftPart, packCount, purityCap, purityOf, repairPrice, smeltFee, smeltMost, smithAlong, smithLevel, wornKind, type Anvil } from '../../sim/sim';
import type { Action, Armor, ArmorSlot, Gear, Item, LoosePart, SimEvent } from '../../sim/types';
import { itemIcon } from './itemCard';
import { css, type ListState } from '../ui';
import { rarCol, type MenuHost } from './host';

type Tab = 'mend' | 'forge' | 'fit' | 'apart';
const TABS: { id: Tab; label: string }[] = [{ id: 'mend', label: 'MEND' }, { id: 'forge', label: 'FORGE' }, { id: 'fit', label: 'FIT A PART' }, { id: 'apart', label: 'TAKE APART' }];

// what the screen remembers between frames (the rules know nothing of it). A new journey empties it: resetSmith
let tab: Tab = 'mend';
let teaching = false; // his first talk is on the screen, until it is answered
let said: { lines: string[]; t: number } | null = null; // what he just said, and for how many more seconds
let hand: Anvil = 'weapon'; // what the part is forged for: a weapon you carry ready, or the robe or boots you wear
let slot = '';
let mat = '';
let chosen = 0; // the spare weapon picked to be taken apart
let sure = ''; // the risky thing clicked once
let news: { text: string; color: string } | null = null; // what the last forging or taking apart came to
const matRows: ListState = { scroll: 0 }, bagRows: ListState = { scroll: 0 }, spareRows: ListState = { scroll: 0 };

export function resetSmith() { tab = 'mend'; teaching = false; said = null; hand = 'weapon'; slot = ''; mat = ''; chosen = 0; sure = ''; news = null; matRows.scroll = 0; bagRows.scroll = 0; spareRows.scroll = 0; }
/** For the automated check. */
export const smithState = () => ({ tab, teaching, hand, slot, mat, chosen, sure, news: news?.text ?? '' });
/** A number key at the blacksmith: 1 mends, as it always did (on the MEND tab). */
export const smithKey = (n: number): Action | null => (teaching || tab !== 'mend' ? null : n <= 1 ? { type: 'repair' } : n === 2 ? { type: 'smelt', n: 1 } : null);

const tierName = (t: number) => RARITIES[t].name;
const pct = (x: number) => `${Math.round(x * 100)}%`;
const oddsText = (odds: { tier: number; chance: number }[]) => odds.filter((o) => o.chance >= 0.005).map((o) => `${tierName(o.tier)} ${pct(o.chance)}`).join('  ·  ');
const ANVILS: { at: Anvil; none: string }[] = [{ at: 'weapon', none: 'your hands: empty' }, { at: 'offhand', none: 'second slot: empty' }, { at: 'robe', none: 'no robe worn' }, { at: 'boots', none: 'no boots worn' }];
/** What a kind of weapon, robe or boots is called. */
const baseName = (baseId: string): string => (WEAPON_BASES[baseId] ?? ARMOR_BASES[baseId])?.name ?? 'weapon';
const wornWord = (s: ArmorSlot) => (s === 'robe' ? 'robe' : 'boots');
/** What a loose part carries, in a line. A weapon's: its passives and its ability. A robe's or boots': its number, a Lining's extra stat, a Sash's or a Binding's art. */
function looseLine(l: LoosePart): string {
  const worn = wornKind(l.baseId);
  if (!worn) return [...partPassives(l.part), partAbility(l.part)].filter(Boolean).join(' · ') || 'no passive, no ability';
  const kind = ARMOR_SLOTS[worn].find((k) => k.slot === l.part.slot);
  const nums = Object.entries(l.rolls).map(([line, v]) => `${line === 'armor' ? 'armour' : line === 'stat' ? 'its strength' : line} ${pct(v)}`);
  return [partStat(l.part), kind?.holds === 'art' ? partAbility(l.part) ?? 'no art' : null, ...nums].filter(Boolean).join(' · ') || 'plain';
}
/** What can be taken apart: every spare weapon, and the robe and the boots you wear (there are no spare robes in the pack). */
const apartList = (p: { spares: Gear[]; robe: Armor | null; boots: Armor | null }): { it: Gear | Armor; spare: number; worn?: ArmorSlot }[] => [
  ...p.spares.map((it, spare) => ({ it, spare })),
  ...(['robe', 'boots'] as const).flatMap((worn) => (p[worn] ? [{ it: p[worn]!, spare: -1, worn }] : [])),
];

/** The rules say something happened at a blacksmith: his words, and the news of a forging or a taking apart. */
export function smithEvent(m: MenuHost, ev: SimEvent) {
  if (ev.type === 'smith') {
    if (ev.what === 'learned') { teaching = true; tab = 'mend'; }
    else if (ev.what === 'lesson') said = { lines: [...SMITH_TALK.lesson, `Blacksmithing level ${ev.level}${ev.gained > 1 ? `  (+${ev.gained})` : ''}`], t: 9 };
    else if (ev.what === 'done') said = { lines: SMITH_TALK.done, t: 9 };
    else news = { text: `Your own work taught you: Blacksmithing level ${ev.level}`, color: '#9af0a0' };
  } else if (ev.type === 'forged') {
    said = null; // (the news of the work takes the place of his last words)
    const l = m.me.parts[m.me.parts.length - 1];
    news = l ? { text: `${ev.paid ? 'He forged' : 'You forged'}:  ${partTitle(l.part, l.baseId)}  ·  ${looseLine(l)}.   It is in your bag: FIT A PART.`, color: css(rarCol(l.part.rarity)) } : null;
  } else if (ev.type === 'extract') {
    said = null;
    const l = m.me.parts[m.me.parts.length - 1];
    news = ev.ok && l ? { text: `It came off whole:  ${partTitle(l.part, l.baseId)}.   It is in your bag: FIT A PART.`, color: css(rarCol(l.part.rarity)) } : { text: `IT SHATTERED. The ${tierName(ev.tier)} part and what it came off are gone.`, color: '#ff5a5a' };
    sure = ''; chosen = 0;
  } else if (ev.type === 'fitted') { said = null; news = { text: 'Fitted. The part it replaced is in your bag.', color: '#9af0a0' }; }
}

export function drawSmithMenu(m: MenuHost, dt = 1 / 60) {
  const u = m.hud, p = m.me, w = m.world;
  const tower = w.loc.kind === 'tower'; // a smith hidden inside the tower
  const PX = 170, PY = 60, PW = 940, PH = 600, C0 = PY + 146, L = PX + 24, IW = PW - 48;
  const mine = smithLevel(w, p), his = keeperLevel(w);
  u.panel(PX, PY, PW, PH, 0xc8c8d8);
  u.text(640, PY + 26, tower ? keeperName(w, 'smith').toUpperCase() : 'BLACKSMITH', 24, '#c8c8d8', 0.5, 0.5);
  u.text(640, PY + 52, `You have ${p.gems} gems`, 13, '#c8b8e0', 0.5, 0.5);
  u.text(640, PY + PH - 16, '[E] close', 12, '#c8b8e0', 0.5, 0.5);

  // ---- his first talk: "I'll teach ya to forge"
  if (teaching) {
    SMITH_TALK.learn.forEach((line, i) => u.text(640, PY + 170 + i * 30, line, 17, '#f0d8a0', 0.5, 0.5));
    u.text(640, PY + 330, 'You have learned  BLACKSMITHING  (level 1)', 20, '#9af0a0', 0.5, 0.5);
    u.wrapped(PX + 170, PY + 362, PW - 340, `With it you can forge parts from the materials you gather, fit them onto your weapons, and take a part off a weapon you do not want. It goes up to level ${SMITHING.top}, and you keep it in every life.`, 13, '#c8b8e0');
    if (u.button(640 - 150, PY + 450, 300, 46, 'TEACH ME', true, 0x9af0a0)) teaching = false;
    return;
  }

  // ---- your level and his
  u.text(L, PY + 78, `BLACKSMITHING  LEVEL ${mine}`, 13, '#9af0a0', 0, 0.5);
  u.bar(L + 218, PY + 73, 150, 10, smithAlong(w, p), 0x9af0a0);
  u.fit(L + 384, PY + 78, `this smith: level ${his}${p.lessons > 0 ? `   ·   ${p.lessons} free lesson${p.lessons > 1 ? 's' : ''} waiting for a better smith` : mine < his ? '   ·   he teaches a level for every floor you clear' : ''}`, 12, '#c8b8e0', IW - 384, 0, 0.5);
  TABS.forEach((t, i) => { if (u.button(L + i * 226, PY + 96, 214, 34, t.label, tab !== t.id, tab === t.id ? 0xffd23e : 0xc8c8d8)) { tab = t.id; sure = ''; news = null; } });
  u.rect(L + TABS.findIndex((t) => t.id === tab) * 226, PY + 132, 214, 3, 0xffd23e);

  // ---- what he says, at the foot
  if (said && (said.t -= dt) <= 0) said = null;
  const hint: Record<Tab, string> = {
    mend: tower ? '"Nobody comes this far up to mend things. So I charge half again what the town does."' : 'A broken weapon does half damage; a broken robe or boots protect half as well. Rarer things cost more to mend.',
    forge: 'The material decides what the part is. Its purity caps the tier. Your level decides how close you get.',
    fit: 'Nothing is risked: the part it replaces comes off whole into your bag. An ability the weapon\'s kind cannot use is lost.',
    apart: 'What you take apart is lost either way. At a low level, or from a rare part, it often shatters. His hands are surer than yours.',
  };
  if (said) said.lines.forEach((line, i) => u.fit(640, PY + PH - 58 + i * 18, line, 13, i ? '#9af0a0' : '#f0d8a0', IW, 0.5, 0.5));
  else { u.fit(640, PY + PH - 58, hint[tab], 12, '#c8b8e0', IW, 0.5, 0.5); if (news) u.fit(640, PY + PH - 38, news.text, 13, news.color, IW, 0.5, 0.5); }

  if (tab === 'mend') {
    const X = 640 - 280, cost = repairPrice(w, p);
    ([[p.weapon, 'In your hands', 'fists (never break)'], [p.offhand, 'Second slot', 'empty'], [p.robe, 'Robe', 'none'], [p.boots, 'Boots', 'none']] as [Item | null, string, string][]).forEach(([g, label, none], i) => {
      const y = C0 + 30 + i * 34;
      u.text(X + 40, y, label, 13, '#c8b8e0');
      if (g) { u.fit(X + 180, y, itemName(g), 13, css(rarCol(g.rarity)), 210); u.bar(X + 400, y + 4, 90, 8, g.durability / GEAR_TUNING.maxDurability, g.durability < 25 ? 0xff3b3b : 0xc8c8d0); u.text(X + 500, y, `${Math.round(g.durability)}%`, 12, '#ffffff'); }
      else u.text(X + 180, y, none, 13, '#7a6a90');
    });
    if (u.button(X + 40, C0 + 190, 480, 48, cost <= 0 ? 'Nothing needs repair' : `[1] Repair everything — ${cost} gems`, cost > 0 && p.gems >= cost, 0xc8c8d8)) m.actions.push({ type: 'repair' });
    u.text(640, C0 + 266, 'The furnace changes what it touches. I do not.', 12, '#8a7aa0', 0.5, 0.5);
    // smelting (Phase 2, piece 3): ironstone into ingots, at a blacksmith of the overworld only
    if (!tower) {
      const stone = packCount(p, 'ironstone'), most = smeltMost(w, p), each = smeltFee(w);
      u.fit(640, C0 + 312, `SMELTING  ·  ${SMITHING.smelt} Ironstone make 1 Iron Ingot, as pure as the stone  ·  you carry ${stone} Ironstone and ${packCount(p, 'ironingot')} Iron Ingot${packCount(p, 'ironingot') === 1 ? '' : 's'}`, 12, '#f0d8a0', IW, 0.5, 0.5, 9);
      if (u.button(X + 40, C0 + 330, 236, 40, most >= 1 ? `[2] Smelt 1 — ${each} gems` : stone < SMITHING.smelt ? `Needs ${SMITHING.smelt} Ironstone` : 'Not enough gems', most >= 1, 0xc8c8d8)) m.actions.push({ type: 'smelt', n: 1 });
      if (u.button(X + 284, C0 + 330, 236, 40, most > 1 ? `Smelt ${most} — ${most * each} gems` : 'Smelt all', most > 1, 0xc8c8d8)) m.actions.push({ type: 'smelt', n: most });
    }
    return;
  }

  if (tab === 'forge') {
    if (!p[hand]) hand = ANVILS.find((a) => p[a.at])?.at ?? 'weapon';
    const g = p[hand];
    if (!g) { u.text(640, C0 + 120, 'A part is forged for a weapon you carry, or for the robe or boots you wear. Bring one.', 15, '#c8b8e0', 0.5, 0.5); return; }
    const kinds = kindsOf(g.baseId), worn = isArmor(g);
    if (!kinds.some((k) => k.slot === slot)) slot = kinds[0].slot;
    const mats = packMaterials(p);
    if (!mats.some((x) => x.id === mat)) mat = mats[0]?.id ?? '';
    // -- left: for which weapon, which part
    u.text(L, C0, 'FORGE A PART FOR', 12, '#f0d8a0');
    ANVILS.forEach(({ at: h, none }, i) => {
      const it = p[h], x = L + (i % 2) * 144, y = C0 + 18 + Math.floor(i / 2) * 40;
      if (u.button(x, y, 136, 34, '', !!it && hand !== h, hand === h ? 0xffd23e : 0xc8c8d8)) { hand = h; news = null; }
      u.fit(x + 68, y + 17, it ? itemName(it) : none, 12, it ? css(rarCol(it.rarity)) : '#7a6a90', 124, 0.5, 0.5);
    });
    u.text(L, C0 + 104, 'WHICH PART', 12, '#f0d8a0');
    kinds.forEach((k, i) => { if (u.button(L + i * 96, C0 + 122, 88, 34, k.name.toUpperCase(), slot !== k.slot, slot === k.slot ? 0xffd23e : 0xc8c8d8)) { slot = k.slot; news = null; } });
    const kind = kinds.find((k) => k.slot === slot)!;
    u.wrapped(L, C0 + 172, 280, `A ${kind.name} likes ${SLOT_FORM[slot] === 'ingot' ? 'an ingot' : SLOT_FORM[slot] === 'logs' ? 'logs' : `a ${SLOT_FORM[slot]}`} best: forged of one, it comes out as if the smith were ${SMITHING.favoured} levels better.`, 11, '#c8b8e0');
    u.wrapped(L, C0 + 232, 280, `A part takes ${SMITHING.cost} of one material. It goes into your bag of loose parts (${p.parts.length} of ${SMITHING.bag}).`, 11, '#c8b8e0');
    // -- right: of which material
    const R = L + 304, RW = IW - 304;
    u.text(R, C0, mats.length ? 'OF WHICH MATERIAL' : 'OF WHICH MATERIAL   ·   you carry none: gather some on a floor of the tower', 12, '#f0d8a0');
    u.list(R, C0 + 18, RW, 210, 42, mats.length, matRows, (i, x, y, w2) => {
      const { id, n } = mats[i], def = RESOURCES[id], pure = purityOf(p, id), on = id === mat, liked = favoured(slot, id);
      u.rect(x, y, w2, 38, on ? 0x2a2038 : 0x1c1420);
      if (on) u.frame(x, y, w2, 38, 0xffd23e, 2);
      u.image(x + 26, y + 19, `res_${id}`, 2);
      u.fit(x + 56, y + 4, `${def.name}   x ${n}`, 13, css(def.color), w2 - 56 - 110);
      u.fit(x + 56, y + 21, `${materialWords(id)}  ·  ${pct(pure)} pure: at most ${tierName(purityCap(pure))}${liked ? `  ·  a ${kind.name} likes it` : ''}`, 10, liked ? '#9af0a0' : '#c8b8e0', w2 - 56 - 110, 0, 0, 9);
      if (u.button(x + w2 - 102, y + 4, 94, 30, on ? 'PICKED' : 'PICK', !on && n >= SMITHING.cost, 0xc8c8d8)) { mat = id; news = null; }
    });
    if (!mat) return;
    const pure = purityOf(p, mat), liked = favoured(slot, mat), price = forgeFee(w, p, mat);
    u.fit(R, C0 + 240, `You, level ${mine}:   ${oddsText(forgeOdds(mine, pure, liked))}`, 12, '#ffffff', RW);
    u.fit(R, C0 + 260, `Him, level ${his}:   ${oddsText(forgeOdds(his, pure, liked))}`, 12, '#ffffff', RW);
    const noSelf = forgeBlock(w, p, g.baseId, slot, mat, false), noPaid = forgeBlock(w, p, g.baseId, slot, mat, true), half = (RW - 12) / 2;
    if (u.button(R, C0 + 284, half, 40, 'FORGE IT YOURSELF', !noSelf, 0x9af0a0)) m.actions.push({ type: 'forge', hand, slot, id: mat, paid: false });
    if (u.button(R + half + 12, C0 + 284, half, 40, `HE FORGES IT · ${price} gems`, !noPaid, 0xffd23e)) m.actions.push({ type: 'forge', hand, slot, id: mat, paid: true });
    const why = noSelf ?? noPaid;
    const luck = !worn ? 'Its passives and ability are luck.' : kind.slot === 'lining' ? 'Which extra stat it brings is luck.' : kind.lines.length ? 'How good its number is, is luck.' : 'Whether it carries an art is luck (a better tier: likelier).';
    u.fit(R, C0 + 334, why ? `Cannot: ${why}.` : `A ${materialName(RESOURCES[mat].land)} ${kind.name} for your ${baseName(g.baseId)}. ${luck}`, 11, why ? '#ff5a5a' : '#8a7aa0', RW);
    return;
  }

  if (tab === 'fit') {
    u.text(L, C0, `YOUR LOOSE PARTS   ${p.parts.length} of ${SMITHING.bag}`, 12, '#f0d8a0');
    if (!p.parts.length) { u.text(640, C0 + 120, 'Your bag of parts is empty. Forge a part, or take one off a spare weapon.', 15, '#c8b8e0', 0.5, 0.5); return; }
    let tip = '';
    u.list(L, C0 + 18, IW, 276, 46, p.parts.length, bagRows, (i, x, y, w2, over) => {
      const l = p.parts[i], room = w2 - 16 - 372, key = `scrap:${i}`;
      u.rect(x, y, w2, 42, 0x1c1420);
      u.rect(x, y, 5, 42, rarCol(l.part.rarity));
      u.fit(x + 14, y + 5, partTitle(l.part, l.baseId), 13, css(rarCol(l.part.rarity)), room);
      const worn = wornKind(l.baseId);
      u.fit(x + 14, y + 24, `${looseLine(l)}   ·   from ${worn === 'boots' ? '' : 'a '}${baseName(l.baseId)}`, 10, '#c8b8e0', room, 0, 0, 9);
      // a weapon's part goes onto either weapon you carry ready; a robe's or boots' part onto what you wear
      (worn ? [worn] : (['weapon', 'offhand'] as const)).forEach((h, k) => {
        const it = p[h], at = fitsAt(it, l), label = h === 'robe' ? 'ON MY ROBE' : h === 'boots' ? 'ON MY BOOTS' : k ? 'ON MY SECOND' : 'ON MY WEAPON';
        if (u.button(x + w2 - 364 + (worn ? 1 : k) * 136, y + 6, 128, 30, label, at >= 0, 0x9af0a0)) { m.actions.push({ type: 'fitPart', hand: h, loose: i }); sure = ''; }
      });
      if (u.button(x + w2 - 92, y + 6, 84, 30, sure === key ? 'SURE?' : 'SCRAP', true, sure === key ? 0xff5a5a : 0x8a7aa0)) { if (sure === key) { m.actions.push({ type: 'scrapPart', loose: i }); sure = ''; } else sure = key; }
      if (over) {
        const it = worn ? p[worn] : p.weapon, at = fitsAt(it, l);
        if (it && isArmor(it)) { const old = liftPart(it, at); tip = old ? `On your ${baseName(it.baseId)} it replaces:  ${partTitle(old.part, it.baseId)}  ·  ${looseLine(old)}` : ''; }
        else tip = !it ? (worn ? `You wear no ${wornWord(worn)}.` : 'Your hands are empty.') : at < 0 ? `It does not fit your ${baseName(it.baseId)}: that has no such part.` : `On your ${baseName(it.baseId)} it replaces:  ${partTitle(partsOf(it)[at], it.baseId)}${abilityLost(it, l) ? `.   Its ability (${partAbility(l.part)}) would be LOST there` : ''}`;
      }
    });
    u.fit(L, C0 + 306, tip || 'Point at a part to see what it would replace: on the weapon in your hands, or on the robe or boots you wear.', 12, tip ? '#ffffff' : '#8a7aa0', IW);
    return;
  }

  // ---- take apart
  const LW = 400, R = L + LW + 24, RW = IW - LW - 24;
  const from = apartList(p);
  u.text(L, C0, 'SPARE WEAPONS, AND WHAT YOU WEAR', 12, '#f0d8a0');
  if (!from.length) { u.wrapped(L, C0 + 60, IW, 'You carry no spare weapons and wear no robe or boots. A weapon you pick up with both hands full goes into the pack; so does one you put there on the pause screen (YOUR GEAR, TO PACK).', 14, '#c8b8e0'); return; }
  if (chosen >= from.length) chosen = 0;
  u.list(L, C0 + 18, LW, 264, 44, from.length, spareRows, (i, x, y, w2) => {
    const s = from[i].it, on = i === chosen;
    u.rect(x, y, w2, 40, on ? 0x2a2038 : 0x1c1420);
    if (on) u.frame(x, y, w2, 40, 0xffd23e, 2);
    itemIcon(m, x + 26, y + 20, s, 2);
    u.fit(x + 54, y + 5, itemName(s), 13, css(rarCol(s.rarity)), w2 - 54 - 108);
    u.fit(x + 54, y + 23, `${from[i].worn ? 'YOU ARE WEARING IT  ·  ' : ''}${madeOf(s)}`, 10, from[i].worn ? '#f0d8a0' : '#c8b8e0', w2 - 54 - 108, 0, 0, 9);
    if (u.button(x + w2 - 100, y + 5, 92, 30, on ? 'CHOSEN' : 'CHOOSE', !on, 0xc8c8d8)) { chosen = i; sure = ''; }
  });
  const src = from[chosen], g = src.it, lost = src.worn ? (src.worn === 'robe' ? 'THE ROBE IS LOST' : 'THE BOOTS ARE LOST') : 'THE WEAPON IS LOST';
  u.fit(R, C0, `THE PARTS OF  ${itemName(g).toUpperCase()}`, 12, '#f0d8a0', RW);
  (isArmor(g) ? armorParts(g) : partsOf(g)).forEach((q, k) => {
    const y = C0 + 18 + k * 90, l: LoosePart = liftPart(g, k) ?? { part: q, rolls: {}, baseId: g.baseId }, half = (RW - 28) / 2;
    u.rect(R, y, RW, 84, 0x1c1420); u.rect(R, y, 5, 84, rarCol(q.rarity));
    u.fit(R + 14, y + 5, partTitle(q, g.baseId), 13, css(rarCol(q.rarity)), RW - 24);
    u.fit(R + 14, y + 24, looseLine(l), 10, '#c8b8e0', RW - 24, 0, 0, 9);
    ([false, true] as const).forEach((paid, j) => {
      const key = `${chosen}:${k}:${paid}`, no = extractBlock(w, p, src.spare, k, paid, src.worn), chance = pct(extractChance(paid ? his : mine, q.rarity, paid));
      const label = sure === key ? `SURE?  ${lost}` : paid ? `HE DOES IT: ${chance} · ${extractFee(q.rarity, w)} gems` : `YOU: ${chance} WHOLE`;
      if (u.button(R + 12 + j * (half + 8), y + 44, half, 32, label, !no, sure === key ? 0xff5a5a : paid ? 0xffd23e : 0x9af0a0)) { if (sure === key) m.actions.push({ type: 'extract', spare: src.spare, part: k, paid, worn: src.worn }); else sure = key; }
    });
  });
  const full = extractBlock(w, p, src.spare, 0, false, src.worn);
  u.fit(R, C0 + 292, full ? `Cannot: ${full}.` : src.worn ? `Pick ONE part to save: the rest of your ${wornWord(src.worn)} ${src.worn === 'robe' ? 'is' : 'are'} lost, and you wear none.` : 'Pick ONE part to save: the rest of the weapon is lost.', 12, full ? '#ff5a5a' : '#8a7aa0', RW);
}
