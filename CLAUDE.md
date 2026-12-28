# DAO! SPIRIT! TOWER!

A cultivation-themed tower-climbing action game for the browser. The owner (GitHub `bphaena`) designs it and cannot code: Claude writes all code, art and sound. **At the start of a session read this file and `GAME_BRIEF.md`** (its section 0 says how to work with the owner: plain language, exact steps, one question at a time, never ask them to edit files). Everything else is read on demand (index at the bottom). **Before designing or building an idea, read the N sections of `docs/IDEAS_ARCHIVE.md` its entry names.**

**Keep this file strictly under 15 KB (the owner, N142, N143).** "Where things stand" is about ten lines. When a phase closes, its summary moves to `docs/HISTORY_LOG.md`, and nothing is ever deleted.

## Where things stand (2026-12-28)

- **Three places to play.** Main (open testing): V2.5. Beta (friends): moved 2026-12-23. **Alpha: all new work. Do NOT move alpha to beta without the owner's word.**
- **THE RESET (N153): the owner found the overworld "a dry tech demo". Phase 5's Utility AI is PAUSED (never cut: Act 4). Era 1 is 5 Acts (`docs/ROADMAP.md`): ONE Act built to fun before the next.**
- **NOW: RESET PASS 1 (`docs/ACT1_RESET_PLAN.md`; all picks approved, N154). PIECE 1 (1A, 1B) IS BEING BUILT. Then PLAYTEST STOP #1: do NOT start piece 2 before the owner's word.**
- **Never create or touch `src/game/portraits/*`** (branch `portrait-builder`, N154).
- **"ANY Two Villages":** no special starter village: every Act 1 system takes any settlement or pair of neighbours (the next settlement along each road), tested on all.
- QUEUED: the fight pass, horn calls, the siege, the Technique Table. Parley is LEFT ALT (N152), never `T` or `V`. A hand changes only by `src/sim/hire.ts`.
- **Decided rules of the world:** the Tower admits three cultivators (players, companions, co-op; not summoned skeletons). What is put off is QUEUED, never cut; nothing goes to `docs/CUT_IDEAS.md` without the owner's word "cut".
- **Never settle a contradiction between two things the owner said: ask, one at a time.** Never lock in an "[AGY proposal]" unasked.

## Code rules that bite (each cost a bug once)

- **Before changing a built system, read its part of `docs/HOW_IT_WORKS.md`, and search `docs/HISTORY_LOG.md` for its file name:** the entry names the functions everything must go through.
- `src/sim/nodes.ts` is the only file that turns a place into a `Floor`. Nothing lasting lives on a `Floor`: lasting state is plain JSON with the world (`World.overworld`) or the life (`Run`), by place.
- **On the land `w.floor` is the whole map round the party** (laid only by `layWindow`, `src/sim/window.ts`): a place's rule asks `hereFloor(w)`; a tile is read by `tileAt`; the wilds' memory is written by `noteLand`.
- New saved fields are optional and cleaned on load (`cleanWorlds` in `src/sim/worlds.ts`); the save version is 15 and stays unless that is impossible. `WORLDGEN.version` is 8: raise it when the pre-run's numbers move.
- Never ask "kingdom A or B": `isKingdom`, `kingdomsOf`, `feudOf`, `enemies`, `warring`. Walk seasons with `nextSeason`, never `seasonCount`.
- A reason the game tells (`Why`, `priceParts`) is only ever a term the rule weighed. Never invent one afterwards.
- The roads move only by `stepRoads`; a party is made only by `sendParty`; word travels only by `carryWord`; a season is run by `tickSeason` (`src/sim/seasons.ts`); a shelved world is rested by `restRoads`.
- Never work out a price, a bed, a shop or a name yourself: `serviceMult`, `wareOf`, `shopStock(w)`, `bedOf(w)`, `storageCap(run)`, `partyName(o)`, `plotView`, `needCount` / `needName`; a settlement's buildings change only through `fallTo`.
- A line that belongs to no spot in the world is the event `notice`. Any name or number goes through `Ui.fit`. A text box stills the scene's keys. Players read "high", never "dear"; "lands", never "themes".
- A host, a siege and the clock's stop ask `sightOf` / `watched` ("in sight of"), never "stands in". A host is sent only by `launchHost`, settled only by `settleSiege`; the clock jumps only by `passTime` (it stops on a host's day); a battle is `w.battle`, never saved.
- A party's bodies come and go only by `src/sim/muster.ts`; steel only by `drawSteel`; a meeting is written back only by `settleMeet`; a load only by `takeLoad`; a price only by `setPrice`; a test walks a clear road (`w.cheats.roads`). A camp is kept, emptied and left only by `keepCamp`, `takeMine`, `giveUpCamp`.
- **No `Math.pow` in a rule: `pow` of `src/sim/steady.ts`** (machines differ in its last digit).
- A web-page screen is `showScreen` / `openScreen` of `src/game/dom.ts`: words set as text only, and its `sig` names all it shows. Checks read the save by `__dst.saveText()`.
- A person changes only by `src/sim/acts.ts` (`raise` alone names a resident); links by `makeKin` / `makeTie`; people never write to the world. Where one is: `whereOf`, never stored; a body with `who`: `syncPresence`; talk: `say`.
- No new `w.players[0]`. All dice from the world's seed. Every new system gets its own file.
- Phases 3 to 5: a party, a battle, a person or a scheme is handed the graph, factions and chronicle it lives in; nothing is keyed to "the 48 places" or "two kingdoms"; kinds are rows of tables in `src/data` (N140: a land of the Tower may reuse them later).

## Working notes

- Long shell commands fail here (Windows): run a patch script from a file. A patch keeps line endings (`git ls-files --eol <file>`; the archive and `docs/DECISIONS.md` are CRLF), and swaps with `text.split(a).join(b)`, never `replace` with the new text itself.
- Commit with `git commit -F <file>`. Lines after a heredoc's `EOF` run even if the chain failed.
- Never run two test runs, or a test run and a browser check, at once.
- `gh` is not installed. Runs: `https://api.github.com/repos/bphaena/DaoTower/actions/runs?per_page=2` (a push to `alpha` is "Alpha tests", then "Build and publish", 5 to 10 minutes). A failed test's name: `.../check-runs/<job id>/annotations`. After a push, confirm the alpha serves the new build (a string only it has, in `assets/index-*.js`).
- GitHub's machine is three times slower (a test's limit is 40 seconds), Node 22 on Linux: WSL has a copy at `/tmp/dao` (`npx -y -p node@22 node node_modules/vitest/vitest.mjs run`).
- `npm run check:browser` plays a build of its own: **read the last lines of its output**. It prints its world seed; `DST_SEED=<n>` replays it; `DST_ONLY=<part>` plays one part. Each run clears `scripts/shots/`.
- **Have every changed screen's pictures looked at, with the fullest content it can hold** (the check is blind to text over a picture).
- To try a rule: a throwaway test that prints (`--silent=false`), deleted after. After a change to the world's rules: `npm run world:report` (read one) and `npm run world:soak`. After a change to drops, tiers, the forge, the machine or guardians: `npm run list:strongest`.
- When the bot (`tests/bot.ts`) fails after a balance change, find whether map or player is at fault before loosening it.

## Commands

| What | Command |
|---|---|
| Play locally | `npm run dev`, then http://localhost:5173/DaoTower/ |
| Tests (3 minutes) | `npm test` |
| Build (also type-checks) | `npm run build` |
| Browser check (15 minutes; `scripts/shots/`) | `npm run check:browser` |
| Check the testers' guide | `npm run check:guide` |
| Print worlds to read (`docs/worlds/`) | `npm run world:report` |
| Two worlds over 10,000 years | `npm run world:soak` |
| Check the published game | `node scripts/live-check.mjs alpha` (or `main`; nothing: the beta) |

**Checks before a push (the owner, N123):** to the alpha: the tests, the build, and the browser check's parts for the screens that changed, their pictures looked at. The whole browser check before the alpha moves to the beta, before a release, and at a phase's end. Documents only: none. Say which checks were run.

## Publishing

- Repo: https://github.com/bphaena/DaoTower (public). Alpha (branch `alpha`): https://bphaena.github.io/DaoTower/alpha/ . Beta (branch `main`): `/DaoTower/beta/`. Main game: `/DaoTower/` (changes only when the owner says "release it": a new entry at the top of `versions.json`). Old versions: `/DaoTower/versions/`.
- **All new work is committed and pushed to `alpha`**, in small working steps with plain-English messages. The beta moves only when the owner says so (merge `alpha` into `main`, push). `pages.yml` and `scripts/build-site.mjs` are always read from `main`.
- Each place has its own save slot (`CHANNEL`, `src/game/storage.ts`).
- Never force-push. Never commit secrets. **Never touch the owner's LOOT LOOT SPINN folder or repo.**

## How the code is organized (four layers, keep them apart)

- `src/data/`: every number and content table. Lands are data (a `ThemeDef` in `THEMES`).
- `src/sim/`: all rules, with no screen, keyboard or sound code. `createWorld()` and `step(world, inputs)`; it must stay able to run on a server and never assume one player. `sim.ts` conducts, and is the one file the rest of the game imports from. `save.ts` turns a world into a versioned save and back.
- `src/assets/`: the manifest and the painters that draw every picture and make every sound in code.
- `src/game/`: Phaser scenes that draw the sim and read the keyboard and mouse. No rules. Every menu is its own function in `src/game/menus/`, given the scene as a `MenuHost`; `hud.ts`, `camera.ts`; `storage.ts` is the only file that touches the browser's storage.
- `tests/`: one file per subject, shared helpers in `helpers.ts`, the automated player in `bot.ts`.

## Standing rules for overworld, economy and social work (the owner's; whole in `docs/V3_PLAN.md`, section 10)

- **A. Architecture.** (1) A day / season / year clock; never run the economy or people on the year alone. (2) Nothing lasting on a `Floor`. (3) Two scales (N145): the world ticks on the graph of places alone; the screen streams a small ring of seeded chunks, never a whole-continent map. (4) The same actor on and off the screen: one id, faction, weapon and inventory. (5) Layers only look down: graph and clock → settlements and economy → events and traces → NPCs, beliefs, schemes, prayers → dialogue, info hubs, UI. (6) The home always has a clean way to the Tower Gate: `tests/bot.ts` and the browser check stay green on every commit.
- **B. Guardrails.** (1) Thin slices first, each proven fun before it widens: four resource buckets; a cast that scales (N143: 30 to 60 continent movers, local notables by place, never all pairs) over a light tier of residents and grunts; schemes as one stack of three layers (six world-state mutations, missions and parties, scored Action Cards), **never an open-ended GOAP solver**; transit logs and combat marks first, **never handmade clues**. (2) A dev-only World Sim Inspector. (3) Health tests in Vitest (20 seeds, 50 to 100 years): fail a world that is dead, collapsed, soft-locked, boring, too deadly, too slow to make, or over the save's lines (`HEALTH`). (4) Worldgen bounded: two cities across a contested belt, 150 to 250 years, capitals cannot die in the pre-run (a deeper, slower one is wanted: question 81). (5) Prune the save from day one, behind named constants. (6) Text-heavy screens behind `MenuHost`, **as HTML/DOM overlays (Hybrid, N143)**; the world stays in Phaser.
- **C. Hard stops.** `docs/OVERWORLD_PHASE<N>.md` first, then ONE pause for the owner's approval of it; never build a piece of an unapproved plan. Era 1 only (single player, before ascension). One question at a time. Tell the player about the world in the world, not with more HUD.
- **D. The combat bar (LOCKED, N144).** "Overworld combat (road ambushes, tolls, sieges, camp raids, duels) MUST be as good as a Tower floor — if not better." No flat rectangles with frozen placeholder people: every such fight passes the five lines of `docs/OVERWORLD_CONTINUOUS.md`, section 5.

## Quota and context efficiency (the owner, N147)

- **The main session NEVER opens a `.png`** (it is sent again every turn after). A short, throwaway sub-agent (`model: "sonnet"`) views the changed pictures for text overlaps, clipping, HUD collisions and layout bugs, lists them and exits.
- Sonnet also does mechanical doc sweeps. The self-audit gets Fable or Opus, never Sonnet.
- **Never read in full** `HISTORY_LOG`, `IDEAS_ARCHIVE`, `V3_PLAN`, `DECISIONS` or `IDEAS_6`: search, then read those lines. Print only what failed.
- **At every piece's commit, make "Where things stand" true**.

## How a phase is run (the owner, N135 and N139)

- **Plan, one stop for the owner's go, then the pieces straight through on autopilot.** Each piece is pushed to the alpha with its checks, then the next begins. A choice the plan leaves open is a "Fable's pick": written in `docs/DECISIONS.md` and the plan, and said at the end. Stop early only for a real blocker or for two things the owner said that cannot both hold.
- **The end-of-phase self-audit**, by a fresh reviewer (a sub-agent given the code, not the conclusions): (1) new sums, exploits (endless money, `NaN`, soft-locks), the 1,000-year and soak lines; (2) save migrations, layer boundaries, `w.players[0]` leaks; (3) every new or changed picture at 1280 by 720 (the Sonnet picture check); (4) every overworld fight against rule D. Mend Medium and High faults before reporting; write what was found, mended and left in `docs/REVIEW_LOG.md`.
- **The owner plays the Soul Milestones** (live road combat, ambushes, sieges; named NPCs and sects; schemes, romance, betrayal, honor). A phase that holds one ends with the owner playing it; a plumbing phase ends with the audit and a report, and the next plan is the stop.
- Say how long a step takes first; `/cost` shows the spend.

## Documents, and when to read them

- `GAME_BRIEF.md`: the design, and working with the owner.
- **`IDEAS_6.md`: ideas not built yet. Only for writing a new phase plan, never during autopilot coding (N142).** Add each new idea, short.
- `docs/IDEAS_ARCHIVE.md`: the owner's words, verbatim, as N1, N2, ... A new message goes at the bottom. Never reword.
- `docs/ACT1_RESET_PLAN.md`: the plan in hand. `docs/OVERWORLD_PHASE3.md`: built; **section 12 is still owed.**
- `docs/V3_PLAN.md`: the six phases (9.3), open questions (9.5), the standing rules whole (10).
- `docs/ROADMAP.md`: the 5 Acts, what is next, the queue. `docs/DECISIONS.md`: every pick.
- `docs/HOW_IT_WORKS.md`: every mechanic and number in plain words; updated with every change.
- `docs/REVIEW_LOG.md`: each finished piece (changed, checked, not checked).
- `docs/HISTORY_LOG.md`: the diary.
- `public/guide/index.html`: the testers' guide. Update it whenever a change alters what a tester sees or presses (and its date in two places), then `npm run check:guide`.
- `docs/STRONGEST_BY_FLOOR.md`, `docs/worlds/`: written by the game, never by hand.
- `docs/CHECKLIST.md` (D1 to D76), `docs/CUT_IDEAS.md` (only the owner's cuts), `docs/HANDOFF_TASKS.md` (for another model).
