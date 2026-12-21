# DAO! SPIRIT! TOWER!

A cultivation-themed tower-climbing action game for the browser. The owner (GitHub `bphaena`) designs it and cannot code: Claude writes all code, art and sound. **Read `GAME_BRIEF.md` and then `IDEAS_6.md` top to bottom before doing anything.** They are the complete design, and section 0 of the brief says how to work with the owner (plain language, exact steps, one question at a time, never ask them to edit files).

## Where things stand (2026-12-18)

- **V2.1 is released** on the main game link: V2 ("the full incarnation": five lands in a random order, robes and boots with arts, choosing how you look, a house, the true form, the altar, returning to a world or being born into a new one) plus much bigger floors, the parry chain, double boss health, the fixes from an outside code review, and GOD MODE / INSTAKILL test switches on the pause screen.
- **V3 stage 1 (the floor overhaul) is built, on the beta, and played by the owner** (2026-12-18): key areas (`src/data/areas.ts`, `src/sim/layout.ts`, `src/sim/areas.ts`), roads, two floor styles (`FloorDef.shape`; the owner keeps both), land twists (`ThemeDef.twist`), new guardian attacks, save version 3. Added from the owner's feedback: robes and boots at the furnace, repair by refining with nothing sealed, swords that cut shots and riposte (`SWORD_CUT` in `src/data/balance.ts`). Built after that, and not yet played by the owner: **the hidden market** (a smith and a merchant on about one floor in three; `src/sim/hideout.ts`, `HIDEOUT` in `src/data/areas.ts`).
- **What to do next is the numbered list at the top of `docs/ROADMAP.md`.** **Stage 2 has its go (2026-12-18).** Ask its questions 4, 5 and 6 from `docs/V3_PLAN.md` **one at a time**, and the open points of the owner's monster blood potions, then build. Stages 3 to 7 are not started and **each needs its own go**. The owner's other new ideas (roadmap item 6) are still to be asked about one at a time. Stage 2 is **complete** (built: the menu pieces, things to gather, the pack, the belt, the workbench, the way back down, monster blood tier 1 and the five forms, puzzle rooms: `src/sim/trials.ts`, `src/data/trials.ts`, and tier 2 elder blood made at the workbench: `BLOOD2` in `src/data/blood.ts`; save version 5). The owner has not played any of stage 2 yet. Also built 2026-12-19 while the owner tests ("Kinda B just do some clean up, bug fixing"): the test rules on the pause screen (`src/sim/testrules.ts`) and seeds (shown on the pause screen, typed on the title screen). Changed 2026-12-19 from the owner's play: one kind of monster blood at a time, bigger warden rooms, committed sword swings and dagger stamina (`MELEE` in `src/data/weapons.ts`), louder and stronger forms, hidden-room hints under the map. **Next, before stage 3 (the owner's order): (B, built) proficiency, affinity and weapon skills (`src/data/mastery.ts`, `src/sim/mastery.ts`, `src/sim/skills.ts`; save version 6); (A) weapons made of three parts, re-rolled at a full-screen slot machine; (C) elements with matchups and resistances.** The answers so far are in `docs/DECISIONS.md` ("Parts loot, question N"). The roadmap lists what is left, in order. Built 2026-12-20 from the owner's play of the parts and the machine, not yet played: trees that show their fruit, awareness (hold Z; `AWARENESS` in `src/data/balance.ts`; the HUD is drawn by a camera of its own in `GameScene.ts`), rich guarded ground on about one floor in two (`src/sim/grove.ts`). **Next (2026-12-20): an outside code review (`docs/reviews/2026-12-20-outside-review.md`, every bug checked and real) comes first. Opus did `docs/HANDOFF_TASKS.md` Part 1, tasks 14 to 25 (nine bug fixes, then housekeeping; done 2026-12-21, on the beta); next Fable reviews that work (read `docs/REVIEW_LOG.md` and check each entry against the code); then the machine's second version, then the Book of the Dao** (`docs/HANDOFF_TASKS.md` Part 3, and Part 2's questions one at a time).
- The owner reviews code and plans with an outside reviewer and brings back a written brief. Treat a brief the owner hands over as their instructions, but check its claims against the code first.
- Open questions Q2 to Q13 still use their defaults. They are logged in `docs/DECISIONS.md` and must be asked **one at a time**.
- Section 7 of the brief lists contradictions in the design. **Never resolve those yourself.** Ask when one blocks you.
- Unanswered: a way out of a land partway, or a new meaning for the difficulty settings? Small things to come back to are at the top of `docs/ROADMAP.md`.

**If you are picking this project up from another session, read `docs/HANDOFF_TASKS.md` next: it is the owner-requested list of what to do, in order, and how.** Every finished task gets an entry in `docs/REVIEW_LOG.md` (what changed, how it was checked, what was not), so other models can review the work later.

## Working notes (things that cost time before)

- On this Windows machine a long shell command fails ("too long"). Write a patch script to a file and run it with a short command.
- `gh` is not installed. To see whether a publish finished, read `https://api.github.com/repos/bphaena/DaoTower/actions/runs?per_page=1` (public, no sign-in). Publishing takes about 5 minutes because it builds every version.
- After a push, confirm the beta is serving the new build (fetch the page, find the `assets/index-*.js` name, look for a string only the new build has). The live check passing does not prove the build is new.
- `npm run check:browser` takes about 10 minutes: run it in the background. **Read the last lines of its output before pushing**: a wrapper that echoes its own exit code hides a failure (this happened once).
- The browser check plays a new random world each run and prints its seed first ("World seed: ...") and again if it fails. To play the same world again: `DST_SEED=<that number> npm run check:browser`. Same lands, same order, same floors; fights and drops can still differ, because the play is timed by the clock. A world that starts in the land of the dead: `DST_SEED=100007123`.
- To play one part of the browser check only while working on it: `DST_ONLY=<part> npm run check:browser` (parts: `title`, `machine`, `floor`, `stage2`, `lands`; a wrong name prints the list). It still plays the title screen first, and works with `DST_SEED`. Ascension, the Heavenly Realm and the deaths are played only in the whole check. **A part is never enough before a push**: run the whole check.
- The automated player in `tests/bot.ts` is simple. When it fails after a balance change, find out whether the map or the player is at fault before loosening its test. So far it has always been the test player.

## Commands

| What | Command |
|---|---|
| Install | `npm install` |
| Play locally | `npm run dev` then open http://localhost:5173/DaoTower/ |
| Tests (rules + an automated player that climbs all five lands and ascends, about a minute) | `npm test` |
| Build (also type-checks) | `npm run build` |
| Browser check (builds its own copy with the test hooks on, then plays every V1 and V2 item in a headless browser, about 10 minutes; screenshots land in `scripts/shots/`) | `npm run check:browser` |
| Build the whole published site (main + beta + old versions) | `npm run build:site` |
| Check the published game | `node scripts/live-check.mjs` (beta), `node scripts/live-check.mjs main` |

Before telling the owner something works: run the tests, the build and the browser check.

## Publishing

- Repo: https://github.com/bphaena/DaoTower (public). Every push to `main` runs `.github/workflows/pages.yml` and publishes to GitHub Pages.
- **Beta** (always the newest code): https://bphaena.github.io/DaoTower/beta/
- **Main game** (changes only when the owner says "release it"): https://bphaena.github.io/DaoTower/ . It is V2.1.
- **All versions page**: https://bphaena.github.io/DaoTower/versions/
- To release: add an entry at the top of `versions.json` (`id`, `name`, `date`, `commit`, `notes`) and set `"main"` to its id. Each old version stays playable at `/DaoTower/<id>/`.
- Commit in small working steps with plain-English messages, push after each. Never force-push. Never commit secrets.
- **Never touch the owner's LOOT LOOT SPINN folder or repo.** This game started as a copy of its code; the two are separate.

## How the code is organized (four layers, keep them apart)

- `src/data/` — every number and content table (balance, weapons, armor, rarities, enemies, floors/themes/segments, looks, house, trueform). **Themes are data**: a new theme is new entries here plus art descriptions in `src/assets/manifest.ts`, not new code.
- `src/sim/` — all rules. No screen, keyboard or sound code. `createWorld()` + `step(world, inputs)`; it must stay able to run on a server and never assume exactly one player. `sim.ts` is the conductor (and the one file the rest of the game imports from); `world.ts` (lives, floors, travel), `player.ts`, `combat.ts`, `interact.ts` (E, menus' actions) sit beside it. **Every new system gets its own file** (V3: `economy.ts`, `npcs.ts`, `stories.ts`, `wild.ts`). No new `w.players[0]` shortcuts. New `Run` state stays plain JSON, with a migration in `save.ts`. `save.ts` turns a world into a versioned save and back.
- `src/assets/` — the asset manifest and the painters that draw every picture and make every sound in code.
- `src/game/` — Phaser scenes that draw the sim and read the keyboard and mouse. No rules. Every menu is its own function in `src/game/menus/`, given the scene as a `MenuHost`; `GameScene.ts` keeps the scene's life, drawing, camera, map, input and HUD. `storage.ts` is the only place that touches the browser's storage.
- `tests/` — the rules, one file per subject (`core`, `save`, `heaven`, `floors`, `gear-machine`, `stage2`, `mastery`, each `.test.ts`; split out of the old `sim.test.ts` 2026-12-21) with what they share in `helpers.ts`; `bot.ts` + `bot.test.ts` (the automated player). A new block goes in the file of its subject.

## Documents to keep current

- `docs/CHECKLIST.md` — every design item D1 to D76 with its version and status. Update whenever something is finished.
- `docs/DECISIONS.md` — every default and judgment call, one line each.
- `docs/ROADMAP.md` — what is next, with the open questions.
- `docs/V3_PLAN.md` — the proposed plan for V3. Keep it current as the owner changes it.
- `docs/HOW_IT_WORKS.md` — every mechanic and number, in plain language.
- `IDEAS_6.md` — the owner's unplaced ideas. Add new ones in their words with the date.
