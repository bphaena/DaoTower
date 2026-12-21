# DAO! SPIRIT! TOWER! — Code & Plan Review (Post-V3 Stages 1–2 + Parts/Machine)

> **Reviewed at commit:** `2349dd1` (`e6b7da0..2349dd1`: 65 files changed, +7,990 lines).
> **Build & tests verified:** `npm run build` passes cleanly (618 ms); `tests/sim.test.ts` passes **168/168** (~27 s).
> **What's live on beta now:** V3 Stage 1 (key areas, two floor styles, hidden market, guardian twists), V3 Stage 2 (resources, pack, belt, crafting, way back down, monster blood & 5 forms + elder blood, 4 puzzle rooms + wardens, fruit on trees, rich ground, awareness zoom on `Z`), proficiency/affinity/12 weapon skills, weapon parts (steps 1–2), and Slot Machine V1.

---

## 1. Overall Verdict — What's Working Really Well

The velocity and engineering discipline over this sprint are legitimately impressive:
- **Clean modularization held under pressure:** Nearly 8,000 lines were added across 27 brand-new files (`areas.ts`, `layout.ts`, `trials.ts`, `hideout.ts`, `grove.ts`, `gather.ts`, `inventory.ts`, `belt.ts`, `crafting.ts`, `blood.ts`, `forms.ts`, `mastery.ts`, `skills.ts`, `machine.ts`, `testrules.ts`, etc.) while keeping the 4-layer split (`data` / `sim` / `assets` / `game`) clean and `sim.ts` small.
- **Deterministic seeded streams per feature** (`hideoutSeed`, `trialSeed`, `groveSeed`, `placeFruit`'s own RNG) mean adding new floor features doesn't scramble earlier layouts—great craft.
- **`docs/REVIEW_LOG.md` is gold:** Recording what changed, what was dropped, screenshot checks, and an honest *"what was not checked"* section makes multi-model handoffs (Fable / Opus / external review) 10× safer.
- **Dual-camera Awareness (`hudCam`) and the extended `ui.ts` toolkit** (tabs, wrapping, scrolling lists) are clean, pragmatic solutions.

That said, a fast 8,000-line sprint naturally left behind **several real bugs** (including three sneaky gameplay bugs that directly affect how loot, blood, and Fire Lotus feel!) plus **three scaling bottlenecks** to clear before Slot Machine V2 and V3 Stage 3.

---

## 2. Concrete Bugs Found in `2349dd1` (Fix Before Slot Machine V2)

### High Priority (Real Gameplay / Data-Loss Bugs)

1. **Belt / Form / Skill one-shot inputs are NOT cleared inside the fixed-step loop (`src/game/GameScene.ts:250`)**
   - **Bug:** `update()` clears `cmd.dash`, `cmd.parry`, `cmd.switchWeapon`, `cmd.reload`, `cmd.interact`, and `cmd.art` after the first physics step inside `while (this.acc >= STEP)`, **but forgets `cmd.belt = 0`, `cmd.form = false`, and `cmd.skill = false`!**
   - **Impact:** On *any* frame hitch > 33 ms (2+ sim steps in one frame), pressing `1`, `2`, or `3` fires `useBelt` multiple times. Worse: if you accidentally press a different land's monster blood potion, step 1 triggers the safety prompt (`"GIVE UP YOUR BLOOD?"`) and **step 2 (16 ms later) immediately confirms it and wipes your entire old monster blood & True Form in one keypress!**
   - **Fix:** Clear `cmd.belt = 0; cmd.form = cmd.skill = false;` on line 250 right beside the other one-shot edges, and add a multi-step input test if practical.

2. **Weapon Handle (melee) and Reload (ranged) part rarities do NOTHING (`src/sim/gear.ts:218, 224, 234`)**
   - **Bug:** `effectiveStats` computes `const mult = (line: StatLine) => RARITIES[lineRarity(g, line)].statMult;` and applies it to `damage`, `fireRate`, and `magSize`—**but never applies `mult(...)` to `reach` (line 234), `knockback` (line 224), or `reloadTime` (line 218)!**
   - **Impact:** On every melee weapon (`Iron Sword`, `Great Saber`, `Spear`, `Twin Daggers`), the entire 3rd part (**Handle**) carries `magSize` (Reach) and `reloadTime` (Force/Knockback), so **a Dark Matter Handle gives literally 0% more Reach and 0% more Knockback than a Grey Handle!** On ranged weapons, Grip rarity boosts `magSize` but never improves `reloadTime`.
   - **Fix:** Scale `reach`, `knockback`, and `reloadTime` by their part's `mult(...)` (with gentle scaling curves like `fireRate`/`magSize`, e.g., tuned in `src/data/weapons.ts`), and add a unit test in `tests/sim.test.ts` verifying that upgrading *every* part slot improves at least one combat stat for both melee and ranged weapons.

3. **Fire Lotus (`explode > 0`) can NEVER gain weapon proficiency, bond/affinity, or unlock its weapon skill—and ignores `Insight` & `Life Drain` (`src/sim/combat.ts:228, 268`, `src/sim/core.ts:144–153`)**
   - **Bug:** When a Fire Lotus projectile hits an enemy, `stepProjectiles` hits `if (pr.explode > 0) { endProjectile(w, pr, pr.x, pr.y); break; }` and exits **before** `practise(...)`, `critBonus`, and `lifesteal` run. `explodeAt(...)` calls `hurtEnemy(w, e, damage, by)` without calling `practise`, without passing `critBonus`, and without triggering `lifesteal`.
   - **Impact:** Fire Lotus is permanently stuck at Proficiency 1 / Bond 1 forever (can never unlock its level-3 skill, `Lotus Garden`), and `Insight` / `Life Drain` inscriptions on it do nothing!
   - **Fix:** Pass `{ critBonus, lifesteal, gearId }` (or the projectile's metadata) into `explodeAt` so every enemy hurt by the blast properly applies `critBonus`, `lifesteal`, and `practise(w, by, gear, e.dead)`. Add a Fire Lotus proficiency test!

4. **Slot machine spins in town NEVER trigger a save (`src/sim/interact.ts:249–264`)**
   - **Bug:** Every other overworld action calls `done()` (which pushes `{ type: 'save' }` when `w.floor.def.kind !== 'fight'`). `case 'spin'` mutates gems, parts, and breakthroughs and returns without pushing `{ type: 'save' }`.
   - **Impact:** Spinning in the overworld and refreshing/closing the tab loses your jackpots—or lets players save-scum spins infinitely for free!
   - **Fix:** Push `{ type: 'save' }` in `case 'spin'` when `w.floor.def.kind !== 'fight'` (just like `done()`), and add a test.

5. **`machineMenu.ts` polls `q.pulls` diffs & holds module-level state—will break in Slot Machine V2 (`src/game/menus/machineMenu.ts:17–19, 51–60`)**
   - **Bug:** `locks`, `pending`, and `fx` are module-level singletons (never cleared on New Game / scene restart, leaking across saves). Worse, line 53 detects spin outcomes by diffing `q.pulls` and `q.rarity` instead of reading the `{ type: 'spin' }` `SimEvent` that `interact.ts:262` already emits.
   - **Why fix now:** In **Slot Machine V2** (`docs/HANDOFF_TASKS.md` Part 3), the `pulls` counter goes away and regular spins only re-roll stats without changing rarity—so `machineMenu.ts`'s diff-polling will completely break!
   - **Fix:** Wire `GameScene.onEvent` `case 'spin'` directly into `machineMenu` (and reset menu state on scene `create()`), removing `pending` diff-polling before starting Slot Machine V2.

### Medium / Polish Bugs

6. **Demon Form burn kills credit `by = null` (`src/sim/forms.ts:112, 122`)**
   - **Bug:** Burn ticks pass `null` as the attacker to `hurtEnemy`, so enemies finished by Demon Form's burn give zero `p.kills`, zero Battle Momentum heal/stacks, and zero Fortune gem bonus.
   - **Fix:** Store `e.burnBy = p.id` in `formHit` and resolve the owner player in `stepBlood`.

7. **`echoOf` desyncs `c.rarity` from `overallRarity(c.parts)` and carries old bond/pull fatigue (`src/sim/gear.ts:154–168`)**
   - **Bug:** Reducing `c.rarity` by 2 and each `q.rarity` by 2 independently causes mismatches on mixed-part weapons (e.g., Grey/Red/Gold avg `2` -> `c.rarity` becomes `0`, parts become `0/1/2` avg `1`). Also `c.aff` and `q.pulls` aren't reset, so a new mortal incarnation inherits the previous life's weapon bond and pull fatigue.
   - **Fix:** After lowering part rarities, set `c.rarity = overallRarity(c.parts)` (when `c.parts` exists), reset `c.aff = 0`, and reset `q.pulls = 0`.

8. **Revisited floors give free Vault clear XP for empty vaults (`src/sim/world.ts:161–163`, `src/sim/areas.ts:223`)**
   - **Bug:** On `f.again = true` (walking back down), `world.ts` pre-opens all chests while leaving the vault area `'untouched'`. Walking up to the vault after killing the elite instantly triggers `clearArea` (full XP + `w.run.areas++`) for an already-emptied vault. *(Note: revisiting floors also lets `w.run.champions` be farmed infinitely for True Form score—worth confirming whether `f.again` champions should count toward True Form deeds or only first-visit ones!)*
   - **Fix:** When `f.again` is true, mark `vault` areas as already cleared/open (just like puzzle rooms do in `trials.ts:106`).

9. **Iron Leg kick range bonus not applied to fruit trees or puzzle stones (`src/sim/player.ts:182–184`)**
   - **Bug:** `meleeHit` uses `k.range * (iron ? ARMOR_TUNING.ironlegRange : 1)`, while `shakeScenery` and `kickStone` still pass bare `k.range`.
   - **Fix:** Reuse the computed `kickRange` for all three calls.

10. **Save validation doesn't check trait IDs (`src/sim/save.ts:155`)**
    - **Bug:** `validGear` checks `t === null || typeof t === 'string'` instead of `t === null || t in TRAITS`. An invalid or renamed trait ID crashes `TRAITS[t].name` in `machineMenu.ts:134` / `itemCard.ts`—especially risky when Slot Machine V2 introduces tiered/renamed traits!
    - **Fix:** Check `t === null || t in TRAITS` (or strip unknown traits safely in `migrate`).

---

## 3. Codebase & Test Scaling Check (Fix Before It Slows Everyone Down)

Three files are starting to creak under the rapid growth:

1. **`tests/sim.test.ts` is now 3,566 lines (~27 s sequential runtime)**
   - Already caused one GitHub Actions timeout (fixed temporarily with 30 s per-test timeouts in `2801cc2`).
   - **Fix:** Split `tests/sim.test.ts` into domain test files (`core.test.ts`, `floors.test.ts`, `gear-machine.test.ts`, `blood-mastery.test.ts`, `save.test.ts`). Vitest runs separate files in parallel, cutting local & CI test times dramatically and keeping diffs small.

2. **`scripts/browser-check.mjs` is 634 lines (~10 minutes per run)**
   - `docs/V3_PLAN.md` Section 4 already agreed to split this into runnable parts, but it hasn't happened yet—and every 2-line change now pays a 10-minute tax!
   - **Fix:** Add `--only=core|tower|stage2|machine` (or split helper modules under `scripts/checks/`) so focused work takes ~2 minutes, while full release/push checks still run everything.

3. **`src/game/GameScene.ts` crept back up to 1,280 lines (+278 lines since V2.1)**
   - Before **Book of the Dao** + **Slot Machine V2 Feature Screen** + **V3 Stage 3 Overworld** land, extract HUD drawing (`src/game/hud.ts`) and camera/awareness (`src/game/camera.ts`) so `GameScene.ts` stays under ~800 lines.

---

## 4. Plan & Roadmap Check (For Owner + Claude)

### Honest Read on Where V3 Stands
Right now, `docs/ROADMAP.md` has inserted a **substantial mini-milestone between V3 Stage 2 and V3 Stage 3**:
1. **Slot Machine V2** (6 sub-steps: stat-only spin + durability cost + tier drop at 0, spare weapons in pack, heat bar + weapon feeding + tier preference, full feature screen, tiered traits on their own reels + 3 new traits)
2. **Book of the Dao** (in-game encyclopedia with linked pages, tower tablets, townsfolk teachers)
3. **Elements** (Piece C)
4. *(New 2026-12-20 idea)* Signature craftable per land + robes/boots made of parts "soon"
5. **Then** V3 Stages 3–7 (the Stardew/CK3 multi-area overworld, economy, buildings, farming, hired NPCs/companions, wild segments, stories, Tribulation).

**Is this good?** **Actually, yes—IF you're doing it deliberately!** Fixing the loot loop ("loot hasn't really been satisfying in the way Borderlands is") and giving gathered resources real value (signature craftables per land + feeding the machine) makes the core dungeon game *far* more addictive before bolting on a big town simulation.

**Two small things to tighten in the plan before building Slot Machine V2:**
1. **Clean up doc drift:**
   - `docs/V3_PLAN.md:3` still says *"Stage 2 has its go; its questions come first"* even though Stage 2 is completely built and played.
   - `docs/ROADMAP.md:16–50` still carries a long outdated `"Earlier"` section saying *"Stage 2 is complete; the owner has not played any of it yet"*. Archive or trim that so future models (Opus/Fable) don't read contradictory status lines.
2. **Design check on Slot Machine V2 (one thing to watch):**
   - Look at `HANDOFF_TASKS.md` Part 3: **Regular spins cost gems + durability (risking tier drop at 0)**, **feeding spare weapons heats the bar**, and **a full bar triggers the Feature Screen where tiers upgrade**.
   - **Nice synergy with the owner's "gathering has no purpose" complaint:** Let players optionally spend **land resources** (or a crafted durability stone / tempering oil) to cool/protect durability or boost heat/element preference at the machine—that immediately links **Stage 2 gathering -> crafting -> Slot Machine V2** into one tight loop!
   - Also keep in mind: **Fix Bug #2 (Handle/Grip rarity scaling) first**, because upgrading a sword's Handle in Slot Machine V2's Feature Screen will feel terrible if a Dark Matter Handle still gives the exact same Reach and Knockback as a Grey Handle!

---

## 5. Suggested Order of Small Tasks Before Starting Slot Machine V2

1. **Bug-fix commit (high impact, small diff):** Fix Bugs #1–#10 above (`GameScene.ts:250` edge clear, `gear.ts` Handle/Reload rarity scaling, `Fire Lotus` `explodeAt` proficiency/crit/lifesteal, `spin` town save, `machineMenu.ts` consuming `spin` event + no module-level leaks, Demon burn `burnBy`, `echoOf` sync/reset, revisited empty-vault clear, Iron Leg range on trees/stones, `save.ts` trait ID validation) + add regression tests.
2. **Scaling hygiene commit (zero gameplay change):** Split `tests/sim.test.ts` into 4–5 parallel test files, add `--only` / modular suites to `scripts/browser-check.mjs`, and tidy the stale Stage 2 status headers in `docs/V3_PLAN.md` and `docs/ROADMAP.md`.
3. **Then proceed into Slot Machine V2** (Steps 1–5 in `docs/HANDOFF_TASKS.md` Part 3), knowing that every weapon part actually scales stats, the machine consumes real `spin` events, town spins save properly, and CI tests run fast!
