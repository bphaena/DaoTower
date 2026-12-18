# DAO! SPIRIT! TOWER!

A cultivation-themed tower-climbing action game for the browser. The owner (GitHub `bphaena`) designs it and cannot code: Claude writes all code, art and sound. **Read `GAME_BRIEF.md` and then `IDEAS_6.md` top to bottom before doing anything.** They are the complete design, and section 0 of the brief says how to work with the owner (plain language, exact steps, one question at a time, never ask them to edit files).

## Where things stand

- **V1 is built** ("one small world, start to finish"): title + difficulty box, saving, overworld, Demons segment, Undead segment, ascension, a one-room Heavenly Realm with replay.
- Do not start V2 until the owner says go (brief, section 4).
- Open questions Q1 to Q13 used their defaults for V1. They are logged in `docs/DECISIONS.md` and must now be asked **one at a time**, starting with Q1.
- Section 7 of the brief lists contradictions in the design. **Never resolve those yourself.** Ask when one blocks you.

## Commands

| What | Command |
|---|---|
| Install | `npm install` |
| Play locally | `npm run dev` then open http://localhost:5173/DaoTower/ |
| Tests (rules + an automated player that climbs both segments and ascends, about 70 s) | `npm test` |
| Build (also type-checks) | `npm run build` |
| Browser check (plays every V1 item in a headless browser; needs a build first; screenshots land in `scripts/shots/`) | `npm run check:browser` |
| Build the whole published site (main + beta + old versions) | `npm run build:site` |
| Check the published game | `node scripts/live-check.mjs` (beta), `node scripts/live-check.mjs main` |

Before telling the owner something works: run the tests, the build and the browser check.

## Publishing

- Repo: https://github.com/bphaena/DaoTower (public). Every push to `main` runs `.github/workflows/pages.yml` and publishes to GitHub Pages.
- **Beta** (always the newest code): https://bphaena.github.io/DaoTower/beta/
- **Main game** (changes only when the owner says "release it"): https://bphaena.github.io/DaoTower/ . Nothing is released yet, so it shows a page pointing at the beta.
- **All versions page**: https://bphaena.github.io/DaoTower/versions/
- To release: add an entry at the top of `versions.json` (`id`, `name`, `date`, `commit`, `notes`) and set `"main"` to its id. Each old version stays playable at `/DaoTower/<id>/`.
- Commit in small working steps with plain-English messages, push after each. Never force-push. Never commit secrets.
- **Never touch the owner's LOOT LOOT SPINN folder or repo.** This game started as a copy of its code; the two are separate.

## How the code is organized (four layers, keep them apart)

- `src/data/` — every number and content table (balance, weapons, rarities, enemies, floors/themes/segments). **Themes are data**: a new theme is new entries here plus art descriptions in `src/assets/manifest.ts`, not new code.
- `src/sim/` — all rules. No screen, keyboard or sound code. `createWorld()` + `step(world, inputs)`; it must stay able to run on a server and never assume exactly one player. `save.ts` turns a world into a versioned save and back.
- `src/assets/` — the asset manifest and the painters that draw every picture and make every sound in code.
- `src/game/` — Phaser scenes that draw the sim and read the keyboard and mouse. No rules. `storage.ts` is the only place that touches the browser's storage.
- `tests/` — `sim.test.ts` (the ten V1 items as rules), `bot.ts` + `bot.test.ts` (the automated player).

## Documents to keep current

- `docs/CHECKLIST.md` — every design item D1 to D76 with its version and status. Update whenever something is finished.
- `docs/DECISIONS.md` — every default and judgment call, one line each.
- `docs/ROADMAP.md` — what is next, with the open questions.
- `docs/HOW_IT_WORKS.md` — every mechanic and number, in plain language.
- `IDEAS_6.md` — the owner's unplaced ideas. Add new ones in their words with the date.
