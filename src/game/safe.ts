// THE HUD'S SAFE MARGINS, AND WHERE A ROOM'S VIEW MAY STAND (Reset Pass 1, piece 1A: docs/ACT1_RESET_PLAN.md).
//
// The owner's first deep playtest (archive N153): "Indoor rooms do not center on the player, so walking near room
// edges hides the player and room props under HUD elements." A room used to be held still in the middle of the
// screen: its top rows lay under the health and the date, its bottom rows under the weapon panel.
//
// Now the view FOLLOWS you indoors, and stops where the room's edge would come further in than the HUD's own band:
// so the room's top wall never rises above the lines at the top of the screen, and its bottom wall never sinks
// under the weapon panel. A room smaller than what is left is held in the middle of what is left.
// (No Phaser in this file: the tests ask it.)

/** How much of the screen the HUD keeps for itself, in screen pixels: its lines at the top (down to the line of what you wear, under the gems), the weapon panel at the bottom, a sliver at each side.
 *  `talk`: the bottom while you speak with somebody (the panel along the foot of the screen is taller than the weapon panel, and tallest with four things to say: the view lifts, so neither of you stands behind it).
 *  `lift`: out of doors, where the view is not held by a room's edge, it stands so much lower while you speak, so you stand that much higher on the screen. */
export const HUD_SAFE = { top: 160, bottom: 176, side: 24, talk: 336, lift: 76 };

/**
 * WHERE NO WORD OF THE WORLD IS WRITTEN (screen pixels, a word's own half width allowed for): the HUD's own lines lie
 * there, and a name-tag or a building's name under them was two lines printed on each other. The life, the gems and
 * what you wear; the date and the hint; the column of the goal and the small map; the weapon line; the weapon panel,
 * the skills and the belt along the foot.
 */
export const HUD_BOXES = [{ x0: 0, y0: 0, x1: 400, y1: 160 }, { x0: 600, y0: 0, x1: 1280, y1: 82 }, { x0: 990, y0: 0, x1: 1280, y1: 286 }, { x0: 0, y0: 552, x1: 440, y1: 720 }, { x0: 0, y0: 586, x1: 1280, y1: 720 }];

/**
 * Where the MIDDLE of the view stands along one axis of a room.
 * `at`: where you are; `size`: the room's length; `view`: the view's length; `lo` and `hi`: what the HUD keeps at
 * the near and far end. All in the world's pixels.
 */
export function roomAxis(at: number, size: number, view: number, lo: number, hi: number): number {
  const min = view / 2 - lo, max = size + hi - view / 2;
  return min > max ? (min + max) / 2 : Math.max(min, Math.min(max, at));
}

/** Where a spot of a room is on the screen along one axis, with the view's middle at `mid` (for the checks). */
export const onScreen = (spot: number, mid: number, view: number): number => spot - mid + view / 2;
