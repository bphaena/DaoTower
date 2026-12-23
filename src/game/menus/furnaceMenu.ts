// The Refining Furnace: whichever of your weapon, your robe and your boots lies in it is at the slot machine
// (machineMenu.ts). This chooses between the three, and says so when there is nothing of that kind to put in.

import { inFurnace } from '../../sim/interact';
import type { FurnaceItem } from '../../sim/types';
import type { MenuHost } from './host';
import { drawMachine, machineBusy } from './machineMenu';

export function drawFurnaceMenu(m: MenuHost, time: number, dt: number) {
  const u = m.hud, p = m.me;
  const X = 320, Y = 84, PW = 640;
  const which: FurnaceItem = p.menu!.item ?? 'weapon', it = inFurnace(p);
  // what lies in the furnace: the weapon in your hands, your robe or your boots
  const tabs = () => {
    const names: [FurnaceItem, string, boolean][] = [['weapon', 'WEAPON', !!p.weapon], ['robe', 'ROBE', !!p.robe], ['boots', 'BOOTS', !!p.boots]];
    names.forEach(([id, name, has], i) => {
      const tx = X + 24 + i * 132, ty = Y - 34, on = id === which;
      const hot = u.mx >= tx && u.mx <= tx + 124 && u.my >= ty && u.my <= ty + 30;
      u.rect(tx, ty, 124, 30, on ? 0x4a2f10 : hot ? 0x4a2f66 : 0x1c1420);
      u.frame(tx, ty, 124, 30, on ? 0xffb42e : 0x6a5a80, 2);
      u.text(tx + 62, ty + 15, name, 13, on ? '#ffb42e' : has ? '#ffffff' : '#7a6a90', 0.5, 0.5);
      if (hot && u.click && !on && !machineBusy()) m.actions.push({ type: 'furnaceItem', item: id });
    });
  };
  if (it) { if (!drawMachine(m, it, time, dt)) tabs(); return; } // (no tabs while the True Fire's own screen is up)
  tabs();
  // nothing of that kind to put in
  u.panel(X, Y + 150, PW, 200, 0xffb42e);
  u.text(640, Y + 190, '♨  REFINING FURNACE  ♨', 26, '#ffb42e', 0.5, 0.5);
  u.text(640, Y + 250, which === 'weapon' ? 'Your hands are empty.\nFists cannot be refined: they grow with your cultivation.' : which === 'robe' ? 'You are not wearing a robe.' : 'You are not wearing boots.', 16, '#ffffff', 0.5, 0.5);
  u.text(640, Y + 322, which === 'weapon' ? '[Q] switch weapon     [T] robe or boots     [E] close' : '[T] next     [E] close', 12, '#c8b8e0', 0.5, 0.5);
}
