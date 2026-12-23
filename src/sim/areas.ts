// KEY AREAS (V3 stage 1): who lives on a tower floor and where, and what there is to do in each area.
// The areas themselves (their shapes, each land's set) are data in src/data/areas.ts; where they sit on
// a floor is decided in layout.ts. This file fills them with enemies and runs their activities:
//   clear  - beat everything in it and its chest opens
//   ambush - it looks empty; walk up to the bait and it comes at you in waves
//   seal   - beat the shrine's keepers and the seal breaks
//   elite  - one champion and its seconds. Optional. It holds the key to the floor's vault
//   vault  - locked until the key comes near; emptied, it is cleared
//   haven  - the hidden market: nothing to fight and nothing to clear (src/sim/hideout.ts)
//   trial  - a puzzle room: a puzzle opens it (src/sim/trials.ts), then its warden wakes. Optional
//   grove  - rich ground: six gathering spots held by strong guards (src/sim/grove.ts). Clear it like a camp

import { ACTIVITY_HINT, AREAS, GROVE, LAND_AREAS, type AreaKind } from '../data/areas';
import { CULTIVATION, POPULATION, TILE } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { THEMES } from '../data/floors';
import { blocked, dist, gainXp, openGround, rngOf, spawnPickup } from './core';
import { makeChampion, spawnEnemy } from './enemies';
import { placeFruit, placeNodes } from './gather';
import { stockHideout } from './hideout';
import { TRIAL } from '../data/trials';
import { placeTrial, trialHint } from './trials';
import { inArea } from './layout';
import { randomOpenSpot } from './map';
import type { Rng } from './rng';
import { T_FLOOR, type AreaState, type Enemy, type Floor, type World } from './types';
import { wikiPlace, wikiPlaceDone } from './wiki';

/** Place every enemy the floor starts with: the guardian's room, the key areas, and a few wanderers between them. */
export function populateFloor(w: World, rng: Rng): void {
  const f = w.floor, def = f.def;
  const level = def.level ?? 1;
  const theme = THEMES[def.theme];

  // The guardian room
  const br = f.bossRoom;
  if (br && def.boss) {
    const cx = (br.tx + br.tw / 2) * TILE, cy = (br.ty + br.th / 2 - 1) * TILE;
    const boss = spawnEnemy(w, def.boss, cx, cy, def.bossLevel ?? level);
    boss.bossRoom = true;
    if (ENEMIES[def.boss].behavior === 'warlord' && theme.swarmer) {
      const n = def.partySize ?? 4;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        let x = cx + Math.cos(a) * 90, y = cy + Math.sin(a) * 90;
        if (blocked(f, x, y, ENEMIES[theme.swarmer].radius + 2)) { x = cx; y = cy; }
        spawnEnemy(w, theme.swarmer, x, y, level).bossRoom = true;
      }
    }
  }

  // The key areas. An ambush shows nothing until it is sprung.
  for (const a of f.areas) if (a.activity !== 'ambush' && a.activity !== 'haven' && a.activity !== 'trial') fillArea(w, a, 1, rng);
  // a vault with no champion on the floor to hold its key simply stands open
  if (!f.areas.some((a) => a.activity === 'elite')) for (const a of f.areas) if (a.activity === 'vault') openVault(w, a);

  // Between the areas the land is quiet: a few wanderers, in ones and twos
  const pool = (def.enemyPool ?? theme.enemyPool).filter((id) => (ENEMIES[id].minLevel ?? 1) <= level);
  const placed: { x: number; y: number }[] = [];
  for (let k = 0; k < (def.wanderers ?? 0) && pool.length > 0; k++) {
    for (let tries = 0; tries < 80; tries++) {
      const s = randomOpenSpot(f, rng);
      if (dist(s.x, s.y, f.spawn.x, f.spawn.y) < POPULATION.minDistFromSpawn) continue;
      if (f.areas.some((a) => dist(a.x, a.y, s.x, s.y) < AREAS.wanderers.fromArea + (a.w * TILE) / 2)) continue;
      if (placed.some((c) => dist(c.x, c.y, s.x, s.y) < 380) || blocked(f, s.x, s.y, 20)) continue;
      if (br && dist(s.x, s.y, br.doorX, br.doorY) < 380) continue; // leave the guardian room door clear
      placed.push(s);
      const n = rng.int(AREAS.wanderers.min, AREAS.wanderers.max);
      for (let i = 0; i < n; i++) {
        const p = openGround(f, s.x + (i - (n - 1) / 2) * 44, s.y);
        spawnEnemy(w, rng.weighted(pool, (id) => ENEMIES[id].spawnWeight), p.x, p.y, level);
      }
      break;
    }
  }

  // and the hidden market, if this floor has one, lays out its wares
  stockHideout(w);
  // things to gather, on the spots the areas keep for them
  placeNodes(w);
  // and which of the tall scenery holds fruit
  placeFruit(w);
  // and the puzzle of the puzzle room, if this floor has one
  placeTrial(w);
}

/** Put an area's enemies on their spots. `share` = how much of the area comes (an ambush sends it in waves). */
function fillArea(w: World, a: AreaState, share: number, rng: Rng): Enemy[] {
  const f = w.floor, def = f.def, level = def.level ?? 1, theme = THEMES[def.theme];
  const spec = LAND_AREAS[def.theme]?.[a.kind as AreaKind];
  if (!spec) return [];
  const ok = (id: string | undefined) => !!id && !!ENEMIES[id] && (ENEMIES[id].minLevel ?? 1) <= level;
  // on the lowest floors the tougher kinds have not turned up yet: something that has takes their place
  const fallback = spec.enemies.find(ok) ?? theme.enemyPool.find(ok) ?? theme.enemyPool[0];
  const pick = (id: string | undefined) => (ok(id) ? id! : fallback);
  const out: Enemy[] = [];
  const add = (type: string, x: number, y: number, lvl: number): Enemy => {
    const e = spawnEnemy(w, type, x, y, lvl);
    e.area = a.id;
    e.mods.speed *= spec.speed ?? 1; e.mods.damage *= spec.damage ?? 1;
    const hp = (spec.hp ?? 1) * (theme.twist?.horde?.hp ?? 1);
    e.maxHp = Math.max(1, Math.round(e.maxHp * hp)); e.hp = e.maxHp;
    out.push(e);
    return e;
  };
  const spots = a.spots.filter((s) => !s.leader);
  const n = Math.max(1, Math.ceil(spots.length * share));
  const up = a.activity === 'grove' ? GROVE.levels : 0; // rich ground is held by stronger guards
  for (let i = 0; i < n && i < spots.length; i++) add(pick(spec.enemies[i % spec.enemies.length]), spots[i].x, spots[i].y, level + up + (rng.chance(POPULATION.eliteChance) ? 1 : 0));
  // a land of mobs brings more of them
  const extra = Math.round(n * (theme.twist?.horde?.extra ?? 0));
  for (let i = 0; i < extra && spots.length > 0; i++) {
    const s = spots[i % spots.length], p = openGround(f, s.x + (i % 2 ? 34 : -34), s.y + 30);
    add(pick(spec.enemies[(i + 1) % spec.enemies.length]), p.x, p.y, level + up);
  }
  const lead = a.spots.find((s) => s.leader);
  if (lead && share >= 1) {
    const e = add(pick(spec.leader ?? spec.enemies[0]), lead.x, lead.y, level + up + (a.activity === 'elite' ? AREAS.eliteLevels : a.activity === 'trial' ? TRIAL.warden.levels : 0));
    if (spec.champion) makeChampion(e);
  }
  return out;
}

function openVault(w: World, a: AreaState): void {
  if (a.doorOpen) return;
  a.doorOpen = true;
  for (const i of a.door) w.floor.tiles[i] = T_FLOOR;
}

function clearArea(w: World, a: AreaState): void {
  const f = w.floor, level = f.def.level ?? 1;
  a.state = 'cleared';
  w.run.areas++;
  wikiPlaceDone(w, a);
  for (const q of f.props) if (q.area === a.id && q.kind === 'chest') q.locked = false;
  const shrine = f.props.find((q) => q.id === a.shrine);
  if (shrine) {
    // the seal breaks: the shrine gives back health and qi
    shrine.open = true;
    for (let i = 0; i < 3; i++) spawnPickup(w, 'health', shrine.x, shrine.y + 40, 15, undefined, 150);
    for (let i = 0; i < 2; i++) spawnPickup(w, 'qi', shrine.x, shrine.y + 40, 1, undefined, 150);
  }
  for (const p of w.players) gainXp(w, p, AREAS.clearXp * (1 + (level - 1) * CULTIVATION.xpPerEnemyLevel));
  w.events.push({ type: 'area', id: a.id, what: 'cleared' });
  // an arena's champion carried the key to the floor's vault
  if (a.activity === 'elite' && f.areas.some((v) => v.activity === 'vault' && !v.doorOpen)) {
    f.keys++;
    w.events.push({ type: 'area', id: a.id, what: 'key' });
  }
}

/** One step of every area's activity, and of the dead who are about to rise (the undead lands). */
export function stepAreas(w: World, dt: number): void {
  const f = w.floor;
  if (!f.areas.length && !f.risers.length) return;

  if (f.risers.length) {
    const twist = THEMES[f.def.theme].twist?.revive;
    for (const r of f.risers) {
      r.t -= dt;
      if (r.t > 0) continue;
      const e = spawnEnemy(w, r.type, r.x, r.y, r.level);
      e.risen = true; e.area = r.area; e.angry = true;
      e.hp = Math.max(1, Math.round(e.maxHp * (twist?.hp ?? 0.5)));
      w.events.push({ type: 'text', x: r.x, y: r.y - 50, text: 'IT RISES AGAIN', color: THEMES[f.def.theme].color });
      w.events.push({ type: 'sound', name: 'morph' });
    }
    f.risers = f.risers.filter((r) => r.t > 0);
  }

  const alive = new Int16Array(f.areas.length);
  for (const e of w.enemies) if (!e.dead && e.area >= 0 && e.area < alive.length) alive[e.area]++;
  for (const r of f.risers) if (r.area >= 0 && r.area < alive.length) alive[r.area]++;

  for (const a of f.areas) {
    if (a.state === 'cleared') continue;
    if (a.state === 'untouched' && w.players.some((p) => !p.dead && inArea1(a, p.x, p.y))) {
      a.state = 'entered';
      wikiPlace(w, a);
      w.events.push({ type: 'area', id: a.id, what: 'entered' });
    }
    switch (a.activity) {
      case 'clear': case 'seal': case 'elite': case 'grove':
        if (alive[a.id] === 0) clearArea(w, a);
        break;
      case 'ambush': {
        const waves = AREAS.ambushWaves;
        if (a.wave === 0) {
          if (!w.players.some((p) => !p.dead && dist(p.x, p.y, a.x, a.y) < AREAS.ambushTrigger)) break;
          a.wave = 1;
          for (const e of fillArea(w, a, waves[0], rngOf(w))) e.angry = true;
          w.events.push({ type: 'area', id: a.id, what: 'ambush' });
        } else if (alive[a.id] === 0) {
          if (a.wave >= waves.length) { clearArea(w, a); break; }
          a.waveT += dt;
          if (a.waveT < AREAS.ambushGap) break;
          a.waveT = 0;
          for (const e of fillArea(w, a, waves[a.wave], rngOf(w))) e.angry = true;
          a.wave++;
          w.events.push({ type: 'sound', name: 'bossRoom' });
        }
        break;
      }
      case 'trial': {
        if (!a.trial?.solved) break;
        if (a.wave === 0) {
          // the seal breaks: the door opens and the warden wakes
          a.wave = 1;
          openVault(w, a);
          for (const e of fillArea(w, a, 1, rngOf(w))) {
            e.maxHp = Math.round(e.maxHp * TRIAL.warden.hp); e.hp = e.maxHp;
            e.mods.damage *= TRIAL.warden.damage;
          }
          w.events.push({ type: 'area', id: a.id, what: 'warden' });
        } else if (alive[a.id] === 0) clearArea(w, a);
        break;
      }
      case 'vault': {
        if (!a.doorOpen) {
          if (f.keys <= 0 || !a.door.length) break;
          const i = a.door[Math.floor(a.door.length / 2)], dx = ((i % f.w) + 0.5) * TILE, dy = (Math.floor(i / f.w) + 0.5) * TILE;
          if (!w.players.some((p) => !p.dead && dist(p.x, p.y, dx, dy) < AREAS.doorReach)) break;
          f.keys--;
          openVault(w, a);
          w.events.push({ type: 'area', id: a.id, what: 'vault' });
        } else if (a.chests.every((id) => f.props.find((q) => q.id === id)?.open)) clearArea(w, a);
        break;
      }
    }
  }
}

function inArea1(a: AreaState, x: number, y: number): boolean {
  const tx = x / TILE, ty = y / TILE;
  return tx >= a.tx && tx < a.tx + a.w && ty >= a.ty && ty < a.ty + a.h;
}

/** The areas of a floor that are on its list of things to do (so: not the hidden market, nor a puzzle room). */
export function questAreas(f: Floor): AreaState[] {
  return f.areas.filter((a) => a.activity !== 'haven' && a.activity !== 'trial');
}

/**
 * What is still to do on this floor, in a few words, for the prompt at the way up (owner, 2026-12-21: nothing in the
 * game pushed you toward a floor's optional things). Only what the players already know is there: a hidden market or
 * a puzzle room nobody has found is not given away.
 */
export function floorLeft(f: Floor): string {
  if (f.def.kind !== 'fight') return '';
  const parts: string[] = [];
  const open = questAreas(f).filter((a) => a.state !== 'cleared').length;
  if (open) parts.push(`${open} area${open > 1 ? 's' : ''} not cleared`);
  if (f.areas.some((a) => a.activity === 'trial' && a.state === 'entered' && !a.trial?.solved)) parts.push('a sealed chamber');
  const spots = f.props.filter((q) => q.kind === 'node' && !q.open).length;
  if (spots) parts.push(`${spots} gathering spot${spots > 1 ? 's' : ''}`);
  return parts.join(', ');
}

/** The area a player is standing in, if any (for the screen). */
export function areaAt(w: World, x: number, y: number): AreaState | null {
  return w.floor.areas.find((a) => inArea1(a, x, y)) ?? null;
}

/** What a player is told about an area: what there is to do there, or how it stands. */
export function areaHint(w: World, a: AreaState): string {
  if (a.state === 'cleared') return 'Cleared';
  if (a.activity === 'trial') return trialHint(w, a);
  if (a.activity === 'vault') return a.doorOpen ? 'The vault stands open. Take what is inside' : w.floor.keys > 0 ? 'You hold the key. Walk up to the door' : ACTIVITY_HINT.vault;
  if (a.activity === 'ambush' && a.wave > 0) return `AMBUSH! Wave ${a.wave} of ${AREAS.ambushWaves.length}`;
  if (a.activity === 'elite' && w.floor.areas.some((v) => v.activity === 'vault' && !v.doorOpen)) return 'A champion waits here. It holds the key to the vault';
  return ACTIVITY_HINT[a.activity];
}

export { inArea };
