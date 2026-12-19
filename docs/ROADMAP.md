# Roadmap

What gets built next, and in what order. The order of the versions is the owner's (brief, section 4).
**No version starts until the one before it is playable, pushed, live, and the owner has said go.** Everything lands on the beta link first.

## Now: building V3 stage 1, floors worth exploring (go given 2026-12-18)

- **Main game link:** V2.1 (V2 plus the code review fixes, the parry chain, bigger floors, double boss health and the pause-screen test switches). V1 and the first V2 are still playable at `/DaoTower/v1/` and `/DaoTower/v2/`.
- **Beta link:** the same as main until new work lands.
- **`docs/V3_PLAN.md` is the plan for V3.** The outside review came back and is worked into it (its section 8 says what changed). **Nothing in V3 is built, and nothing starts until the owner says go.**

Next:

1. Ask the last question before stage 1 (question 3, harder bosses). Questions 1, 2 and 7 are answered: the stage order stays; floors are built in two styles for the owner to compare; menus stay in the game's own toolkit, built to be swappable.
2. On "go", start stage 1 of the plan.
3. Still open and unanswered: should there be a way out of a land partway, or should the difficulty settings mean something else? (Question 22 in the plan.)

Small things the owner said to come back to: parry is "still a bit broken" (not game-breaking); bosses "could be a bit harder"; nobody has tried a run that leans on a robe art to see how fast the robe wears.

## V2 — The full incarnation (built)

All five themes. A house you can decorate (D10). The Heavenly Realm lets you revisit the world you left or enter a new one (D48, D50). True form and incarnation (D46). Copy one item per successful incarnation (D51). The power model (D52 to D56). Plus what the owner added: robes and boots with arts, choosing how you look, a more detailed player character, floors with different shapes, chests, champions.

Every judgment call is in `DECISIONS.md` under "V2".

Known rough edges in V2:

- **Maps (owner, 2026-12-18):** first "It still felt like a box that I was hunting for inside another box"; then, after the undead floors, "much better map, but I want them all a LOT bigger". They are now two to nearly four times bigger. The goal on each floor (find the sealed chamber) is still the same everywhere.
- Bigger floors give more experience, gems and gear than before; nothing was rebalanced for that.
- Owner, not yet placed: the difficulty settings make less sense with no way out of a land; house furniture feels useless; a real inventory (see many drops at once, take without equipping, break things down for materials) and a pause screen redesign to go with it. All in `IDEAS_6.md`.
- **Balance is untested by a person.** 22 floors is a much longer climb than V1's 9. The automated player, which plays carelessly, died about 80 times on Normal before ascending and could not finish Hard.
- The three new lands reuse the ten enemy behaviours from V1 with new looks and numbers. No new attack patterns.
- Only the player character got the nicer art. Weapons, enemies, buildings and floors are as before. There is still no music.
- The true form's numbers (what a life is worth, how fast it levels, how big the boon is) are a first guess.
- A "new world" is the same five lands in another order. Floor layouts differ, the lands do not.
- There are no skills, so only items can be copied to the true form.
- Robes and boots cannot be refined at the furnace.
- The house is one room and furniture is only for looks (the bed heals).
- Continuing mid-floor restarts that floor. Keyboard and mouse only.

Still open from the design:

- **C13**: do later incarnations count by order or by quality? Both are kept for now (ranked by quality; the first ascension never counts below 50%).
- **C2**: how different should a new world be?
- The other open questions: floors per land (Q2), classes (Q7), levelling (Q8), and the rest of Q3 to Q13.

Asked for but not placed in a version yet (see `IDEAS_6.md`):

- More to do on a floor; enemies gathered in a few key areas instead of scattered; "get stuck on walls".
- Going back to cleared floors mid-climb; people inside the tower (demon blacksmiths, skeleton traders).
- A way out of a land, or a rethink of what difficulty means.
- A real inventory, and furniture that does something.
- Nicer art for the weapons, then the rest of the game.
- Resources unique to each floor, consumables, the ultimate recipe.
- Loot built from parts, replacing the furnace.

## V3 — The overworld and its people

The proposed plan, in seven stages, with every open question, is in **`docs/V3_PLAN.md`**. In short: the floor overhaul (key areas with things to do), resources and crafting, a multi-area overworld, an economy with town growth and buildings, hired people and companions, wild segments, then stories and the tribulation. Families stay out.

## V4 — Online

Servers and accounts, the multiplayer hub (D60), flat-stat PvP (D62), summons (D44), tinkering with invades (D69). Saves move to the server; this is also when Hardcore's quit loophole closes.

Questions: **C7** (PvP stats), hosting and cost.

## V5 — Stakes

Dao dives (D67, D68), invasions (D69, D70), the talented child as a real player (D31), heavenly gear (D64 to D66), the player-driven economy (D71).

Questions: **C4**, **C5** (heavenly gear and the forge), **C6** (invading a cleared world), and the design-review worries in section 8 of the brief.

## The social simulation (no version number)

Owner, 2026-12-18: "The first little bit of social simulation can be added in whenever we add families and generations."

Families, marriage, bloodlines, aging, a lifetime and heirs (D29 to D33). Ask the owner where it goes when V3 is done. **C9**, **C10**.

## #6 — Everything else

Content, and every idea without a clear place. See `IDEAS_6.md`.
