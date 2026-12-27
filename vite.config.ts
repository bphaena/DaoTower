import { defineConfig } from 'vite';

// The game is published at https://bphaena.github.io/DaoTower/
// so the built files must be addressed relative to that folder.
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/DaoTower/' : '/',
  build: { chunkSizeWarningLimit: 4000 },
  server: { port: 5173 },
  // testTimeout: every new world now has a history made for it (about 30 ms here, three times that on the machine
  // that tests a push), and a test that makes thirty worlds ran past the usual 5 seconds there (2026-12-23).
  // 40 seconds since Phase 3 (2026-12-26): a world's history now has its caravans, carriages, patrols and bands on
  // the roads, season by season, and a world takes about 350 ms to make here (it was about 200): a test that makes
  // twenty worlds takes 7 seconds here and three times that on the machine that tests a push.
  test: { include: ['tests/**/*.test.ts'], testTimeout: 40000 },
}));
