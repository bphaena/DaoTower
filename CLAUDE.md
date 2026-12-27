# DAO! SPIRIT! TOWER!

A cultivation-themed tower-climbing action game for the browser. The owner (GitHub `bphaena`) designs it and cannot code: Claude writes all code, art and sound. **At the start of a session read this file and `GAME_BRIEF.md`** (its section 0 says how to work with the owner: plain language, exact steps, one question at a time, never ask them to edit files). Everything else is read on demand (the index at the bottom says when). The owner's full words are in `docs/IDEAS_ARCHIVE.md`: **before designing or building an idea, read the N sections its entry names there.**

**Keep this file under about 15 KB (the owner, 2026-12-26, archive N142).** "Where things stand" is about ten lines. When a phase closes, its summary moves to `docs/HISTORY_LOG.md`, and nothing is ever deleted.

## Where things stand (2026-12-26)

- **Three places to play.** Main (open testing): V2.5, released 2026-12-22. Beta (friends): last moved 2026-12-23; it has the game up to the in-game wiki. **Alpha (all new work): the whole overworld so far. Do NOT move alpha to beta without the owner's word** (said again N129, N139, N142).
- **Built and closed on the alpha:** Phase 1 of the overworld (a world of 48 places with a history, a clock, travel, the wilds) and Phase 2 (prices, markets, farming, deeds, founding a settlement), every pick accepted (N139). How each works: `docs/HOW_IT_WORKS.md`. How each was built, with the functions everything must go through: `docs/HISTORY_LOG.md`.
- **NOW: PHASE 3 IS ON AUTOPILOT (the owner's go, 2026-12-26, archive N142).** The plan is `docs/OVERWORLD_PHASE3.md`: six pieces straight through, no stop between them. Piece 1's 1,000-year tests and `npm run world:soak` must be green before piece 2. Then the whole browser check and the fresh-reviewer self-audit, and **STOP at the Phase 3 Soul Milestone** with a summary and the 20-minute playtest path (the test-room scenes THE ROAD: AN AMBUSH and THE SIEGE, a road robbery, a price on your head, a live host defence).
- **Progress of Phase 3:** pieces 1 to 5 are built and pushed (parties, the road you walk, a host at your gates, the Tower admits three, an outlaw's camp); 6 to come. *(Keep this one line current.)*
- **After Phase 3:** the owner plays it. Then ask about web-page text panels (rule B6) and write the plan for Phase 4. **Phases 4 and 5 together are the "Heart Check"** (N140): voice, scheming NPCs and live combat stakes together. Their blueprint is decided in `docs/V3_PLAN.md`, 9.14 to 9.16 (N139 to N141); its open questions are 64, 65 and 69 to 77 of 9.5, for Phase 4's plan.
- **Decided rules of the world:** the Tower admits three cultivators (players, companions, co-op; summoned skeletons do not count). What is put off is QUEUED, never cut (the queue is at the top of `docs/ROADMAP.md`); nothing goes to `docs/CUT_IDEAS.md` without the owner's word "cut".
- **Never settle a contradiction between two things the owner said: ask, one at a time.** Never lock in an "[AGY proposal]" unasked.

## Code rules that bite (each cost a bug once)

- **Before changing a built system, read its part of `docs/HOW_IT_WORKS.md`, and search `docs/HISTORY_LOG.md` for its file name:** the entry names the functions everything must go through.
- `src/sim/nodes.ts` is the only file that turns a place into a `Floor`. Nothing lasting lives on a `Floor`: lasting state is plain JSON with the world (`World.overworld`) or the life (`Run`), by place.
- New saved fields are optional and cleaned on load (`cleanWorlds` in `src/sim/worlds.ts`); the save version is 15 and stays unless that is impossible. `WORLDGEN.version` is 8: raise it when the pre-run's numbers move.
- Never ask "kingdom A or B": `isKingdom`, `kingdomsOf`, `feudOf`, `enemies`, `warring`. Walk seasons with `nextSeason`, never `seasonCount`.
- A reason the game tells (`Why`, `priceParts`) is only ever a term the rule weighed. Never invent one afterwards.
- The roads move only by `stepRoads`; a party is made only by `sendParty`; word travels only by `carryWord`; a season is run by `tickSeason` (`src/sim/seasons.ts`); a shelved world is rested by `restRoads`.
- Never work out a price, a bed, a shop or a name yourself: `serviceMult`, `wareOf`, `shopStock(w)`, `bedOf(w)`, `storageCap(run)`, `partyName(o)`, `plotView`, `needCount` / `needName`; a settlement's buildings change only through `fallTo`.
- A line that belongs to no spot in the world is the event `notice`. Any name or number goes through `Ui.fit`. A text box stills the scene's keys. Players read "high", never "dear"; "lands", never "themes".
- A host is sent only by `launchHost`, settled only by `settleSiege`; the clock jumps only by `passTime` (it stops on a host's day); a battle is `w.battle`, never saved.
- A road's map is made only by `src/sim/roads.ts`; a price on the party's head only by `setPrice`; a test's walk is on a clear road (`w.cheats.roads`).
- **No `Math.pow` in a rule: `pow` of `src/sim/steady.ts`** (machines differ in its last digit, and a world's history magnifies it).
- No new `w.players[0]`. All dice from the world's seed. Every new system gets its own file.
- Phases 3 to 5: a party, a battle, a person or a scheme is handed the graph, factions and chronicle it lives in; nothing is keyed to "the 48 places" or "two kingdoms"; kinds are rows of tables in `src/data` (N140: a land of the Tower may reuse them later).

## Working notes

- A long shell command fails on this Windows machine: write a patch script to a file and run it. A patch keeps a file's line endings (`git ls-files --eol <file>`; the archive and `docs/DECISIONS.md` are CRLF). `text.split(a).join(b)` is safe; `text.replace(a, () => b)` needs the function; never give `replace` the new text itself.
- Write a commit message to its own file, then `git commit -F`. Lines after a heredoc's `EOF` run even if the chain before it failed.
- Never run two test runs, or a test run and a browser check, at the same time (the browser check plays by the clock).
- `gh` is not installed. Runs: `https://api.github.com/repos/bphaena/DaoTower/actions/runs?per_page=2` (a push to `alpha` is "Alpha tests", then "Build and publish", about 5 to 10 minutes). A failed test's name: `.../check-runs/<job id>/annotations`. After a push, confirm the alpha serves the new build (find the `assets/index-*.js` name, look for a string only the new build has).
- A new world takes about 350 ms to make, and GitHub's machine is three times slower (a test's limit is 40 seconds). GitHub runs Node 22 on Linux: to play a failure of its here, WSL has a copy at `/tmp/dao` (`npx -y -p node@22 node node_modules/vitest/vitest.mjs run`).
- `npm run check:browser` takes about 10 minutes: run it in the background and **read the last lines of its output**. It prints its world seed; `DST_SEED=<n>` plays that world again (seeds run to ten digits). `DST_ONLY=<part>` plays one part (a wrong name prints the list). Each run clears `scripts/shots/`.
- The browser check fails on text over text or off the screen, but cannot see text over a picture or out of its panel: **look at the pictures of every screen you changed, set up with the fullest content it can hold.**
- To try a rule of the world: a throwaway test file that prints, run with `--silent=false`, deleted after. After a change to the world's rules: `npm run world:report` (read one) and `npm run world:soak`. After a change to drops, tiers, the forge, the machine or guardians: `npm run list:strongest`.
- When the automated player (`tests/bot.ts`) fails after a balance change, find out whether the map or the player is at fault before loosening its test.

## Commands

| What | Command |
|---|---|
| Play locally | `npm run dev`, then http://localhost:5173/DaoTower/ |
| Tests (about a minute) | `npm test` |
| Build (also type-checks) | `npm run build` |
| Browser check (about 10 minutes; pictures in `scripts/shots/`) | `npm run check:browser` |
| Check the testers' guide | `npm run check:guide` |
| Print the strongest thing on each floor | `npm run list:strongest` |
| Print worlds to read (`docs/worlds/`) | `npm run world:report` |
| Two worlds over 10,000 years (about 40 seconds) | `npm run world:soak` |
| Check the published game | `node scripts/live-check.mjs alpha` (or `main`, or nothing for the beta) |
| Build the whole published site | `npm run build:site` |

**Which checks before a push (the owner, N123):** to the alpha: the tests, the build, and the parts of the browser check for the screens that changed, with their pictures looked at. The whole browser check before the alpha moves to the beta, before a release, and at a phase's end. Documents only: none. Say in the report which checks were run.

## Publishing

- Repo: https://github.com/bphaena/DaoTower (public). Alpha (branch `alpha`): https://bphaena.github.io/DaoTower/alpha/ . Beta (branch `main`): `/DaoTower/beta/`. Main game: `/DaoTower/` (changes only when the owner says "release it": a new entry at the top of `versions.json`). Old versions: `/DaoTower/versions/`.
- **All new work is committed and pushed to `alpha`**, in small working steps with plain-English messages. The beta moves only when the owner says so (merge `alpha` into `main`, push). `pages.yml` and `scripts/build-site.mjs` are always read from `main`.
- Each place has a save slot of its own in the browser (`CHANNEL` in `src/game/storage.ts`).
- Never force-push. Never commit secrets. **Never touch the owner's LOOT LOOT SPINN folder or repo.**

## How the code is organized (four layers, keep them apart)

- `src/data/`: every number and content table. Lands are data (a `ThemeDef` in `THEMES`).
- `src/sim/`: all rules, with no screen, keyboard or sound code. `createWorld()` and `step(world, inputs)`; it must stay able to run on a server and never assume one player. `sim.ts` conducts, and is the one file the rest of the game imports from. `save.ts` turns a world into a versioned save and back.
- `src/assets/`: the manifest and the painters that draw every picture and make every sound in code.
- `src/game/`: Phaser scenes that draw the sim and read the keyboard and mouse. No rules. Every menu is its own function in `src/game/menus/`, given the scene as a `MenuHost`; `hud.ts`, `camera.ts`; `storage.ts` is the only file that touches the browser's storage.
- `tests/`: one file per subject, shared helpers in `helpers.ts`, the automated player in `bot.ts`.

## Standing rules for overworld, economy and social work (the owner's; whole in `docs/V3_PLAN.md`, section 10)

- **A. Architecture.** (1) A day / season / year clock; never run the economy or people on the year alone. (2) Nothing lasting on a `Floor`. (3) A graph of places (48) apart from the tile maps: only the place the party stands in is drawn, everything else ticks on the graph. (4) The same actor on and off the screen: one id, faction, weapon and inventory. (5) Layers only look down: graph and clock → settlements and economy → events and traces → NPCs, beliefs, schemes, prayers → dialogue, info hubs, UI. (6) The home always has a clean way to the Tower Gate: `tests/bot.ts` and the browser check stay green on every commit.
- **B. Guardrails.** (1) Thin slices first, each proven fun before it widens: four resource buckets; 15 to 25 named movers a world over a light tier of residents and grunts (N141); schemes as one stack of three layers (six world-state mutations, missions and parties, scored Action Cards), **never an open-ended GOAP solver**; transit logs and combat marks first, **never handmade clues**. (2) A dev-only World Sim Inspector: step time, a plain ticker, one click to any place or party. (3) Health tests in Vitest: 20 seeds over 50 to 100 years, failing on a world that is dead, collapsed, soft-locked, boring, too deadly, too slow to make, or over 500 KB saved. (4) Worldgen bounded: two cities across a contested belt, 150 to 250 years, capitals cannot die in the pre-run. (5) Prune the save from day one, behind named constants. (6) Every text-heavy screen behind `MenuHost`; **before Phase 4, ask the owner about web-page panels with both sides laid out.**
- **C. Hard stops.** Always write `docs/OVERWORLD_PHASE<N>.md` first and pause ONCE for the owner's approval of it; never build a piece of a phase whose plan is not approved. Era 1 only (single player, before ascension). One question at a time. Tell the player about the world in the world, not with more HUD.

## How a phase is run (the owner, N135 and N139)

- **Plan, one stop for the owner's go, then the pieces straight through on autopilot.** Each piece is pushed to the alpha with its checks, then the next begins. A choice the plan leaves open is a "Fable's pick": written in `docs/DECISIONS.md` and the plan, and said at the end. Stop early only for a real blocker or for two things the owner said that cannot both hold.
- **The end-of-phase self-audit**, by a fresh reviewer (a sub-agent given the code, not the conclusions): (1) new sums, exploits (endless money, `NaN`, soft-locks), the 1,000-year and soak lines; (2) save migrations, layer boundaries, `w.players[0]` leaks; (3) every new or changed picture for text overlaps or clipping at 1280 by 720. Mend Medium and High faults before reporting; write what was found, mended and left in `docs/REVIEW_LOG.md`.
- **The owner plays the Soul Milestones** (live road combat, ambushes, sieges; named NPCs and sects; schemes, romance, betrayal, honor). A phase that holds one ends with the owner playing it; a plumbing phase ends with the audit and a report, and the next plan is the stop.
- Say how long a step should take before starting it; `/cost` shows the spend.

## Documents, and when to read them

- `GAME_BRIEF.md`: the design and how to work with the owner. Read at the start.
- **`IDEAS_6.md`: the short list of ideas not built yet. READ ON DEMAND ONLY: when writing a new phase plan, NOT during autopilot coding of an approved phase (the owner, N142).** Add a short entry for each new idea.
- `docs/IDEAS_ARCHIVE.md` (CRLF): everything the owner has said, word for word, as N1, N2, ... A new message goes at the bottom as the next N. Never reword it. Read the sections you need.
- `docs/OVERWORLD_PHASE3.md`: **the plan being built. Read it at the start of every Phase 3 session**, and keep it current. `docs/OVERWORLD_PHASE1.md`, `docs/OVERWORLD_PHASE2.md`: the closed plans.
- `docs/V3_PLAN.md`: the six phases (9.3), the blueprint of Phases 4 and 5 (9.14 to 9.16), the open questions (9.5), the standing rules whole (10). Read when planning.
- `docs/ROADMAP.md`: what is next, and the queue after the Heart Check. `docs/DECISIONS.md` (CRLF): every pick and judgment call.
- `docs/HOW_IT_WORKS.md`: every mechanic and number in plain language. Read the part you are about to change; update it with every change.
- `docs/REVIEW_LOG.md`: an entry for every finished piece (what changed, how it was checked, what was not).
- **`docs/HISTORY_LOG.md`: archive only, never read at a session's start.** The build diary up to 2026-12-26. Search it for a file's name before changing that system.
- `public/guide/index.html`: the testers' guide. Update it whenever a change alters what a tester sees or presses (and its date in two places), then `npm run check:guide`.
- `docs/STRONGEST_BY_FLOOR.md` and `docs/worlds/`: written by the game; never edit them by hand.
- `docs/CHECKLIST.md` (design items D1 to D76 and their status), `docs/CUT_IDEAS.md` (only what the owner cut; not read at the start), `docs/HANDOFF_TASKS.md` (for another model picking this up).
