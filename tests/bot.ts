// The automated player used by the tests: it walks to wherever the game wants you next and fights on the way.
import { TILE } from '../src/data/balance';
import { effectiveStats } from '../src/sim/gear';
import { inBossRoom, tileAt, tileHeight } from '../src/sim/map';
import { clearLine } from '../src/sim/path';
import { interactTarget } from '../src/sim/sim';
import { weaponSkills } from '../src/sim/partskills';
import { wouldStrain } from '../src/sim/strain';
import { emptyInput, type InputCmd, type World } from '../src/sim/types';

export interface Bot { field: Int32Array; goalKey: string; healed: boolean; mended: boolean; px: number; py: number; still: number; walkOn: number; pulse: boolean }
export const newBot = (): Bot => ({ field: new Int32Array(0), goalKey: '', healed: false, mended: false, px: 0, py: 0, still: 0, walkOn: 0, pulse: false });

/** distance-to-goal for every walkable tile (so the bot can path around walls) */
function flow(w: World, gx: number, gy: number): Int32Array {
  const f = w.floor, d = new Int32Array(f.w * f.h).fill(-1);
  let q = [gx + gy * f.w];
  d[q[0]] = 0;
  while (q.length) {
    const next: number[] = [];
    for (const i of q) {
      const x = i % f.w, y = (i - x) / f.w;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, ni = nx + ny * f.w;
        if (nx < 0 || ny < 0 || nx >= f.w || ny >= f.h || d[ni] >= 0 || tileHeight(tileAt(f, nx, ny)) > 0) continue;
        d[ni] = d[i] + 1; next.push(ni);
      }
    }
    q = next;
  }
  return d;
}

export function botInput(w: World, bot: Bot): InputCmd {
  const p = w.players[0], f = w.floor;
  const cmd = emptyInput();
  if (p.dead) return cmd;
  const d = (o: { x: number; y: number }) => Math.hypot(o.x - p.x, o.y - p.y);
  const prop = (kind: string) => f.props.find((q) => q.kind === kind);

  // menus: always take the way forward
  if (p.menu) {
    const k = p.menu.kind;
    cmd.actions = [k === 'tower' ? { type: 'enterTower' } : k === 'waystone' ? { type: 'waystone' } : k === 'ascend' ? { type: 'ascend' } : k === 'healer' ? { type: 'heal' } : k === 'smith' ? { type: 'repair' } : { type: 'closeMenu' }];
    if (k === 'healer') { bot.healed = true; cmd.actions.push({ type: 'closeMenu' }); }
    if (k === 'smith') { bot.mended = true; cmd.actions.push({ type: 'closeMenu' }); }
    return cmd;
  }

  // Pressed into a corner and going nowhere for three seconds (backing away from something behind a chest that it
  // cannot hit, say)? Then stop backing away for a while and walk on. A person would simply step round.
  // (Measured over the whole three seconds, not step by step: pressed against a wall it still jiggles a little.
  // Seen with a risen wraith on the far side of a guardian room's wall: it could not reach us, nor we it.)
  if (++bot.still >= 180) {
    if (Math.hypot(p.x - bot.px, p.y - bot.py) < 24) bot.walkOn = 240;
    bot.still = 0; bot.px = p.x; bot.py = p.y;
  }
  if (bot.walkOn > 0) bot.walkOn--;

  // where are we heading?
  let goal = { x: p.x, y: p.y }, key = 'none', use = false;
  if (w.loc.kind === 'overworld') {
    // at home: the healer and the blacksmith if they are needed, then the waystone to the Tower; at the Tower: its gate
    const healer = prop('healer'), gate = prop('towerGate'), stone = prop('waystone');
    const smith = prop('smith');
    const worn = [p.weapon, p.offhand, p.robe, p.boots].some((g) => g && g.durability < 60);
    if (healer && !bot.healed && p.hp < p.maxHp) { goal = { x: healer.x, y: healer.y + TILE }; key = 'healer'; }
    else if (!bot.mended && worn && smith) { goal = { x: smith.x, y: smith.y + TILE }; key = 'smith'; }
    else if (gate) { goal = { x: gate.x, y: gate.y + TILE }; key = 'gate'; }
    else if (stone) { goal = { x: stone.x, y: stone.y + TILE }; key = 'stone'; }
    use = d(goal) < 30;
  } else if (w.loc.kind === 'tower') {
    bot.healed = false; bot.mended = false;
    const br = f.bossRoom!;
    // Hard: go and get the gear a death left behind before anything else
    const mine = !p.weapon ? w.pickups.find((k) => k.kind === 'gear' && k.keep) : w.pickups.find((k) => k.kind === 'armor' && k.keep);
    if (mine) { goal = { x: mine.x, y: mine.y }; key = 'drop' + mine.id; use = d(mine) < 40; }
    else if (!f.objectiveDone) { goal = { x: (br.tx + br.tw / 2) * TILE, y: (br.ty + br.th - 2) * TILE }; key = 'boss'; }
    else { const portal = prop('portal')!; goal = { x: portal.x, y: portal.y + TILE }; key = 'portal'; use = d(goal) < 30; }
  }
  key += JSON.stringify(w.loc);
  if (key !== bot.goalKey) { bot.goalKey = key; bot.field = flow(w, Math.floor(goal.x / TILE), Math.floor(goal.y / TILE)); }

  // follow the distance field downhill
  const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
  let best = bot.field[tx + ty * f.w], bx = goal.x, by = goal.y;
  if (best > 0 || best < 0) {
    if (best < 0) best = 1e9;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const v = bot.field[tx + dx + (ty + dy) * f.w];
      if (v >= 0 && v < best) { best = v; bx = (tx + dx + 0.5) * TILE; by = (ty + dy + 0.5) * TILE; }
    }
  }
  let mx = bx - p.x, my = by - p.y;

  const inFight = f.bossAwake && !f.objectiveDone;
  // during a guardian fight only the enemies sealed in the room with us matter
  const awake = w.enemies.filter((e) => e.state !== 'idle' && (!inFight || e.bossRoom));
  const near = awake.slice().sort((a, b) => d(a) - d(b))[0];
  const st = p.weapon ? effectiveStats(p.weapon) : null;
  const melee = !st || st.melee;
  const fighting = !!near && d(near) < 520;
  // strain: it never presses for something that would take it past its limit (a press there starts a timed ring, and
  // missing that is two seconds of standing still). A person learns the same in their first fight.
  const light = (row: string, held = false) => !wouldStrain(p, row, held ? p.weapon : null);
  const basic = p.weapon ? `basic:${p.weapon.baseId}` : 'fists';
  if (fighting) {
    cmd.aimX = near.x; cmd.aimY = near.y;
    const sees = clearLine(f, p.x, p.y, near.x, near.y);
    if (melee) {
      // fists or a blade: get in close and keep swinging
      // (a sword wants a fresh press for every swing, so press on every other step)
      bot.pulse = !bot.pulse;
      cmd.fire = d(near) < 90 && bot.pulse && light(basic, true);
      // chase only what is close: something that keeps its distance would otherwise lead us around a wall for ever
      // (but with empty hands and our weapon lying on this floor, fetch the weapon first)
      if (sees && d(near) > 40 && (d(near) < 220 || inFight) && !(key.startsWith('drop') && !p.weapon)) { mx = near.x - p.x; my = near.y - p.y; }
    } else {
      // a shot only flies so far (speed x life): never fire from outside it. A gourd of embers reaches about 210,
      // and a player who shot it from across the room emptied its qi and then waited on the safety net for ever
      const reach = st!.bulletSpeed * st!.range;
      cmd.fire = (sees || d(near) < 120) && d(near) < reach + 20 && (p.charge > 0 || light(basic, true));
      // a charge weapon only fires when the button is let go
      if (cmd.fire && p.weapon!.baseId === 'intent' && Math.floor(f.time * 60) % 55 === 0) cmd.fire = false;
      // only back away from something that can actually get at us
      if (!bot.walkOn && d(near) < Math.min(170, reach * 0.6) && (cmd.fire || d(near) < 70)) { mx = p.x - near.x + (near.y - p.y) * 0.8; my = p.y - near.y - (near.x - p.x) * 0.8; }
      // too far for this weapon: walk in (only at what we can see, and only in a guardian fight or close by, as with a blade)
      else if (sees && d(near) > reach * 0.85 && (d(near) < 300 || inFight)) { mx = near.x - p.x; my = near.y - p.y; }
      else if (inFight && inBossRoom(f, p.x, p.y)) { mx = -(near.y - p.y); my = near.x - p.x; }
    }
    cmd.kick = d(near) < 70 && light('kick');
  }
  const l = Math.hypot(mx, my) || 1;
  cmd.moveX = mx / l; cmd.moveY = my / l;
  cmd.dash = (w.projectiles.some((q) => !q.fromPlayer && d(q) < 70) || w.shockwaves.some((s) => Math.abs(Math.hypot(s.x - p.x, s.y - p.y) - s.r) < 40)) && light('dash');
  cmd.reload = !!p.weapon && !melee && p.weapon.mag === 0;
  // grab a weapon lying right here if our hands are empty, or it is a better ranged one that is not worn out, or ours is nearly worn out and this one is not
  // (a worn-out one is never taken for being rarer: it would swap a broken blue for a whole grey and back, for ever)
  const found = w.pickups.find((k) => d(k) < 44 && (
    (k.kind === 'gear' && (!p.weapon || (!effectiveStats(k.gear!).melee && ((k.gear!.rarity > p.weapon.rarity && k.gear!.durability >= 30) || (p.weapon.durability < 30 && k.gear!.durability >= 50)))))
    // robes and boots: put on anything better than what we have
    || (k.kind === 'armor' && (p[k.armor!.slot]?.rarity ?? -1) < k.armor!.rarity)));
  cmd.art = fighting && d(near) < 200 && !!p.robe?.art && light(`art:${p.robe.art}`);
  const first = weaponSkills(p.weapon)[0]; // the first skill its weapon's parts carry, if any
  cmd.skill = fighting && d(near) < 160 && !!first && light(`skill:${first.id}`, true) ? 1 : 0;
  // a broken weapon does half damage: change to the second one if that still works
  cmd.switchWeapon = !!p.weapon && p.weapon.durability <= 0 && !!p.offhand && p.offhand.durability > 0;
  // it only ever climbs: never E at the pad that leads back down
  cmd.interact = (use || (!!found && !fighting)) && interactTarget(w, p)?.prop?.kind !== 'arrival';
  // with a weapon in each hand, a tap would only put the find in the pack: hold E, standing still, to swap it in
  // E acts on the nearest thing. If that is not the one it wants (boots it would only swap back and forth, for ever),
  // it does not press: it steps toward the one it wants until that is the nearest
  const aimed = interactTarget(w, p)?.pickupId;
  if (cmd.interact && found && !use && aimed !== undefined && aimed !== found.id) {
    const fx = found.x - p.x, fy = found.y - p.y, fl = Math.hypot(fx, fy) || 1;
    cmd.interact = false; cmd.moveX = fx / fl; cmd.moveY = fy / fl; cmd.dash = false;
  }
  if (cmd.interact && found?.kind === 'gear' && p.weapon && p.offhand) { cmd.interactHeld = true; cmd.moveX = 0; cmd.moveY = 0; cmd.dash = false; }
  return cmd;
}

