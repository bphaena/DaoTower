// Build-time switches.

const env = (import.meta as unknown as { env?: Record<string, string | boolean | undefined> }).env ?? {};

/**
 * The hooks that let a script reach into a running game and change it (jump to a floor, clear a room,
 * hand out gear). They exist for `npm run dev` and for the automated browser check, which builds its
 * own copy of the game with VITE_TEST_HOOKS=1. The published game does not have them.
 */
export const TEST_HOOKS = env.DEV === true || env.VITE_TEST_HOOKS === '1';
