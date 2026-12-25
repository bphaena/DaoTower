// FOUNDING A SETTLEMENT (Phase 2 of the overworld, piece 6; the rules are src/sim/founding.ts). E at the stake on
// wild ground that can be settled: what the ground is, what threatens it, what founding takes out of your pack, the
// name (three the world offers, or one you type), and the two ways: under a kingdom, by a charter, or on your own.
// It only draws and asks: every number and every reason comes from the rules.

import { MARKET } from '../../data/economy';
import { FOUNDING } from '../../data/founding';
import { GROUNDS } from '../../data/overworld';
import { charterFor, charterOf, chartersNear, foundBlock, foundCost, nameChoices, nameOk, siteDangers, siteWords, unitsCarried } from '../../sim/sim';
import type { Action } from '../../sim/types';
import type { MenuHost } from './host';
import { menuPanel } from './panel';

const GOLD = 0xe8c070, GREEN = 0x7fe0a0, RED = '#ff8a7a';
// what the screen remembers between frames (the rules know nothing of it). A new journey empties it: resetFound
let pick = 0; // which of the offered names is chosen; FOUNDING.name.offered: the typed one
let typed = '';
let typing = false, swallowUntil = 0;
export function resetFound() { pick = 0; typed = ''; typing = false; }
/** Is a name being typed (or was until a moment ago, so the key that ended it does nothing else)? While it is, the game's own keys are still. */
export const foundTyping = (): boolean => typing || performance.now() < swallowUntil;
/** Stop typing (the screen was closed). */
export function stopFoundTyping() { typing = false; }
/** A key while a name is typed: letters, a space, an apostrophe, a hyphen; Backspace; Enter or Esc ends it. */
export function foundType(ev: { key: string }) {
  if (!typing) return;
  if (ev.key === 'Enter' || ev.key === 'Escape') { typing = false; swallowUntil = performance.now() + 120; return; }
  if (ev.key === 'Backspace') { typed = typed.slice(0, -1); return; }
  if (ev.key.length === 1 && /[A-Za-z '\-]/.test(ev.key) && typed.length < FOUNDING.name.most) typed += ev.key;
}
/** For the automated check: what the screen holds; and a way to give it a typed name. */
export const foundState = () => ({ pick, typed, typing });
export function setFoundName(name: string) { typed = name.slice(0, FOUNDING.name.most); pick = FOUNDING.name.offered; typing = false; }

/** The name the screen would found with. */
function chosen(m: MenuHost, node: number): string {
  const offered = nameChoices(m.world.overworld, node);
  return pick < offered.length ? offered[pick] : typed;
}
/** The number keys at the stake: 1 founds under the charter you hold, 2 on your own. */
export function foundKey(m: MenuHost, n: number): Action | null {
  const w = m.world;
  if (w.loc.kind !== 'overworld' || (n !== 1 && n !== 2)) return null;
  return { type: 'found', own: n === 2, name: chosen(m, w.loc.nodeId) };
}

export function drawFoundMenu(m: MenuHost) {
  const u = m.hud, w = m.world, o = w.overworld, p = m.me;
  if (w.loc.kind !== 'overworld') return;
  const node = w.loc.nodeId, n = o.nodes[node];
  const PW = 1040, PH = 620;
  const { X, Y } = menuPanel(m, `FOUND A SETTLEMENT ON THE ${n.name.toUpperCase()}`, GOLD, PW, PH);
  const L = X + 40, W = PW - 80;
  const ground = GROUNDS[n.ground].name;
  u.fit(640, Y + 60, `${ground[0].toUpperCase()}${ground.slice(1)}. ${siteWords(o, node)}`, 14, '#e8e0f0', W, 0.5, 0.5, 10);
  // what threatens it, as the world stands today (two lines at most; a third says there is more)
  const dangers = siteDangers(o, node);
  if (!dangers.length) u.fit(640, Y + 92, 'No bandit camp lies within two roads, and no kingdom has a place near enough to claim it.', 12, '#7fe0a0', W, 0.5, 0.5, 9);
  dangers.slice(0, 3).forEach((d, i) => u.fit(640, Y + 84 + i * 16, d, 12, RED, W, 0.5, 0.5, 9));

  // ---- its name
  const NY = Y + 150, offered = nameChoices(o, node), bw = 196;
  u.text(L, NY, 'ITS NAME', 13, '#ffd27a', 0, 0.5);
  offered.forEach((name, i) => {
    if (u.button(L + 96 + i * (bw + 10), NY - 18, bw, 36, name, true, pick === i ? GREEN : GOLD)) { pick = i; typing = false; }
    if (pick === i) u.frame(L + 96 + i * (bw + 10) - 3, NY - 21, bw + 6, 42, GREEN, 2);
  });
  const tx = L + 96 + offered.length * (bw + 10), tw = W - 96 - offered.length * (bw + 10), own = pick >= offered.length;
  if (u.button(tx, NY - 18, tw, 36, typing ? `${typed}_` : typed ? typed : 'TYPE YOUR OWN', true, own ? GREEN : GOLD)) { pick = offered.length; typing = true; }
  if (own) u.frame(tx - 3, NY - 21, tw + 6, 42, GREEN, 2);
  const name = chosen(m, node), named = nameOk(o, name);
  u.fit(640, NY + 36, typing ? 'Type its name (letters, spaces, an apostrophe, a hyphen), then press ENTER.' : named.why ? `${named.why[0].toUpperCase()}${named.why.slice(1)}.` : `It will be called ${named.name}. From then on the world's history calls you the Founder of ${named.name}.`, 12, typing ? '#ffd27a' : named.why ? RED : '#c8b8e0', W, 0.5, 0.5, 9);

  // ---- the two ways
  const CY = Y + 214, cw = (W - 20) / 2, ch = 292;
  const card = (x: number, own2: boolean) => {
    const c = foundCost(own2), why = foundBlock(w, p, own2, name), town = own2 ? null : charterFor(o, node), held = charterOf(o), near = chartersNear(o, node);
    const color = own2 ? GREEN : GOLD;
    u.rect(x, CY, cw, ch, 0x1c1426); u.frame(x, CY, cw, ch, color, 1, 0.7);
    u.text(x + cw / 2, CY + 22, own2 ? 'ON YOUR OWN' : 'UNDER A KINGDOM', 17, own2 ? '#7fe0a0' : '#ffd27a', 0.5, 0.5);
    const lines = own2
      ? [`${FOUNDING.own.first} people follow you. It answers to nobody.`,
        `Each season up to ${FOUNDING.own.come} more come from places within ${FOUNDING.own.roads} roads that are hungry, struck or disloyal, while you can feed them.`,
        'No liege sends help or asks tribute. A kingdom near enough may lay claim to it: you have a season to answer.']
      : [town ? `${town.name} of ${o.factions[town.faction]?.name ?? 'a kingdom'} sends ${FOUNDING.charter.settlers} settlers, and is its liege.`
        : held ? `You hold the charter of ${held.name}, but it lies more than ${FOUNDING.charter.roads} roads from here.`
          : near.length ? `Buy a charter (${FOUNDING.charter.gems} gems) at the Town Hall of ${near.slice(0, 2).map((s) => s.name).join(' or ')}.` : `No town or city of a kingdom lies within ${FOUNDING.charter.roads} roads: nobody grants a charter for this ground.`,
        'It lives as every vassal does: a tenth of its spare goes to its liege, help comes when it is stormed, and its kingdom\'s wars are its own.',
        'No kingdom can claim it. Its enemies can take it in a war.'];
    let ly = CY + 42;
    lines.forEach((s, i) => { ly += u.wrapped(x + 18, ly, cw - 36, s, 12, i === 0 ? '#ffffff' : '#c8b8e0') + 6; });
    // what it takes, against what you carry
    const row = (i: number, g: 'wood' | 'ore' | 'food') => {
      const have = unitsCarried(p, g), ok = have >= c[g];
      u.fit(x + 20 + i * ((cw - 40) / 3), CY + 186, `${c[g]} ${g}`, 15, ok ? '#ffffff' : RED, (cw - 40) / 3 - 8, 0, 0.5);
      u.fit(x + 20 + i * ((cw - 40) / 3), CY + 206, `you carry ${have}`, 11, ok ? '#7fe0a0' : RED, (cw - 40) / 3 - 8, 0, 0.5, 9);
    };
    row(0, 'wood'); row(1, 'ore'); row(2, 'food');
    const label = why ? `${why[0].toUpperCase()}${why.slice(1)}` : `[${own2 ? 2 : 1}] FOUND IT ${own2 ? 'ON YOUR OWN' : `UNDER ${(o.factions[town!.faction]?.name ?? 'a kingdom').toUpperCase()}`}`;
    if (u.button(x + 16, CY + ch - 60, cw - 32, 44, label, !why, color)) m.actions.push({ type: 'found', own: own2, name });
  };
  card(L, false); card(L + cw + 20, true);

  u.fit(640, Y + 520, 'The wood and ore become its Town Hall; the food is its first store. An Iron Ingot is 3 ore, a jar of Pine Resin 4 wood.', 12, '#c8b8e0', W, 0.5, 0.5, 9);
  u.fit(640, Y + 538, `Food is millet, wheat, greens or meat. A stack holds ${MARKET.stack}, so ${FOUNDING.own.food} food is more than one kind.`, 12, '#c8b8e0', W, 0.5, 0.5, 9);
  u.fit(640, Y + 558, 'It lives as every settlement does: it farms, eats, trades and grows, and can be robbed, stormed or abandoned. You are its steward.', 12, '#a8a0b8', W, 0.5, 0.5, 9);
  u.fit(640, Y + 576, 'One settlement of your own in a world. It belongs to your house: the next life born into this world is its steward too.', 12, '#a8a0b8', W, 0.5, 0.5, 9);
}
