// NUMBERS THAT COME OUT THE SAME ON EVERY MACHINE.
//
// A world is its seed: the same seed must give the same history wherever the game runs (a seed is shared, a save is
// carried to another computer, and the tests run on GitHub's machine as well as this one). Everything the rules
// work out with plus, minus, times, divide and a square root is the same everywhere, to the last digit. A power
// with a fraction in it is not: `Math.pow` gives a last digit of its own on Windows, on Linux, and from one version
// of the engine to the next. That was found on 2026-12-26, when the caravans of Phase 3 (which pile their carts in
// whole units by a power of a price) made two tests fail on GitHub that passed here.
//
// So no rule of the game calls `Math.pow` (a test holds that): it calls `pow`, below.

/**
 * `x` to the power `y`, the same to the last digit on every machine. A whole power is multiplied out; any other is
 * e to the y times the natural logarithm of x (the engine's `exp` and `log` are one piece of code everywhere, where
 * its `pow` is each machine's own). For a base that is not above zero with a power that is not whole, the answer is
 * the engine's own (no rule asks for one).
 */
export function pow(x: number, y: number): number {
  if (y === 0) return 1;
  if (y === 1) return x;
  if (Number.isInteger(y) && Math.abs(y) <= 64) {
    let r = 1, b = x;
    for (let n = Math.abs(y); n > 0; n = Math.floor(n / 2)) { if (n % 2) r *= b; b *= b; }
    return y < 0 ? 1 / r : r;
  }
  if (!(x > 0)) return x === 0 ? (y > 0 ? 0 : Infinity) : Math.pow(x, y);
  return Math.exp(y * Math.log(x));
}
