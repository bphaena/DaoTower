# Roadmap

What gets built next, and in what order. The order of the versions is the owner's (brief, section 4).
**No version starts until the one before it is playable, pushed, live, and the owner has said go.** Everything lands on the beta link first.

## Now: V1 is built, waiting for the owner

1. The owner plays the beta and says what feels wrong.
2. Claude asks open questions Q1 to Q13 **one at a time** (they are listed with what V1 currently does in `DECISIONS.md`). Start with Q1.
3. Fix what the owner reports. Polish the Undead floors only after the owner has seen them (Q3).
4. When the owner says **"release it"**: add V1 to `versions.json` so the main link serves it.

Known rough edges in V1 (candidates for step 3):

- Balance is a first pass. An automated player that plays carelessly died 21 times on Normal before ascending; a real player has not tuned it yet.
- The Undead enemies and guardians reuse the Demons' attack patterns with different looks and numbers.
- All art and sound are simple generated placeholders. There is no music.
- The overworld is one screen-and-a-half with four stalls. The townsfolk only say one line.
- The Heavenly Realm is one room with two things in it.
- Continuing mid-floor restarts that floor (see `DECISIONS.md`, Saving).
- Keyboard and mouse only. No controller, no phone, no settings screen, no key rebinding.

## V2 — The full incarnation

All five themes. A house you can decorate (D10). The Heavenly Realm lets you revisit the world you left or enter a new one under the "haven't ascended yet" rules (D48, D50). True form and incarnation (D46). Copy one skill or item per successful incarnation (D51). The power model (D52 to D56).

Questions to settle before or during V2:

- What are the other three themes, and what are their floors?
- **C13**: do later incarnations count by order or by quality? (Both statements stand; not settled.)
- **C18**: is the house V1 or V2? (Q13 default says V2.)
- **C2**: a "new world" is the same world in a different order "for now". How different?
- What exactly can be copied to the true form: any weapon, a skill (there are no skills yet), a level?
- What does difficulty multiply (D42)?
- The other casino-free questions left from V1: classes (Q7), levelling (Q8).

## V3 — The overworld and its people

The scaled-back overworld (D11), economy (D12), town growth (D13), owning buildings (D14), crafting and farming (D15), hireable NPCs as companions and employees (D26 to D28), the first wild segments (D17, D18), basic overworld changes between crawls (D19), a handful of handmade stories (D23), simple time (D25), the tribulation (D20). Families stay out.

Questions: Q12 (what "player demand" means), **C14** (what opens ascension: tribulation, supporters, faith?), **C12** (time).

## V4 — Online

Servers and accounts, the multiplayer hub (D60), flat-stat PvP (D62), summons (D44), tinkering with invades (D69). Saves move to the server; this is also when Hardcore's quit loophole closes.

Questions: **C7** (PvP stats), hosting and cost.

## V5 — Stakes

Dao dives (D67, D68), invasions (D69, D70), the talented child as a real player (D31), heavenly gear (D64 to D66), the player-driven economy (D71).

Questions: **C4**, **C5** (heavenly gear and the forge), **C6** (invading a cleared world), and the design-review worries in section 8 of the brief.

## The social simulation (no version number)

Families, marriage, bloodlines, aging, a lifetime and heirs (D29 to D33). Ask the owner where it goes when V3 is done. **C9**, **C10**.

## #6 — Everything else

Content, and every idea without a clear place. See `IDEAS_6.md`.
