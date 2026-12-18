// The dark box every menu is drawn in.

import { css } from '../ui';
import { type MenuHost } from './host';

/** The frame every small menu shares. Returns the top-left corner. */
export function menuPanel(m: MenuHost, title: string, color: number, PW: number, PH: number, sub = '', cx = 640): { X: number; Y: number } {
  const u = m.hud, X = cx - PW / 2, Y = 360 - PH / 2;
  u.panel(X, Y, PW, PH, color);
  u.text(cx, Y + 28, title, 24, css(color), 0.5, 0.5);
  if (sub) u.text(cx, Y + 58, sub, 13, '#c8b8e0', 0.5, 0.5);
  u.text(cx, Y + PH - 18, '[E] close', 12, '#c8b8e0', 0.5, 0.5);
  return { X, Y };
}
