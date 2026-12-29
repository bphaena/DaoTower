// What the two rune test files share (tests/runes.test.ts, tests/clash.test.ts).
import { dummyOf, step } from '../src/sim/sim';
import { emptyInput, type Action, type Enemy, type InputCmd, type SimEvent, type World } from '../src/sim/types';

/** Step a dojo world, keeping what it said. Aims at `at` (the dummy when nothing is said). */
export function go(w: World, cmd: Partial<InputCmd> = {}, steps = 1, at?: { x: number; y: number }, heard: SimEvent[] = []): SimEvent[] {
  for (let i = 0; i < steps; i++) {
    const p = w.players[0], t = at ?? dummyOf(w) ?? { x: p.x, y: p.y - 100 };
    step(w, { 0: { ...emptyInput(), aimX: t.x, aimY: t.y, ...cmd } });
    heard.push(...w.events); w.events.length = 0;
  }
  return heard;
}
export const act = (w: World, ...actions: Action[]): SimEvent[] => go(w, { actions });
export const said = (heard: SimEvent[], what: string): Extract<SimEvent, { type: 'rune' }>[] => heard.filter((e): e is Extract<SimEvent, { type: 'rune' }> => e.type === 'rune' && e.what === what);
/** Stand a cultivator this far to the left of a body, facing it. */
export function face(w: World, e: Enemy, away = 60): void { const p = w.players[0]; p.x = e.x - away; p.y = e.y; p.aim = 0; }
