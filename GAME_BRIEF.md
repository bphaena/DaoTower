> **A word that changed (the owner, 2026-12-23, archive N120): "themes" are out and "lands" are in** (*Land of Demons*, *Land of the Undead*, *Land of Silk / Spiders*). Where this brief says "theme" it means a land. It is reworded section by section as each is next touched; the owner's own words quoted here stay as they were said. The code's names (`ThemeDef`, `THEMES`) stay until those files are touched for another reason.
>
> **What is read at the start (the owner, 2026-12-26, archive N142):** this brief and `CLAUDE.md`. `IDEAS_6.md` is read on demand only: when a new phase plan is written, not while an approved phase is being built.

# DAO! SPIRIT! TOWER! — Game Brief

You are building a game called **DAO! SPIRIT! TOWER!** for me. Read this whole file, then `IDEAS_6.md`, before doing anything. Together they hold every idea I have had for this game. Nothing in them is cut. Things are either scheduled into a version (V1 to V5) or parked in "#6", and the code you write now must leave room for all of it.

The appendix at the bottom is everything I said about this game, word for word, oldest first. If the organized sections disagree with the appendix, or leave something from it out, the appendix wins. Tell me when that happens.

Some of my own statements contradict each other because the idea changed over a few days. Section 7 lists every contradiction I know of and which statement is newer. **Do not resolve those yourself. Ask me when one blocks you.**

How to read the labels in this file:

- No label: I said it.
- **(agreed)**: Claude suggested it during the design chat and I said yes.
- **(default)**: a proposed default so building is not blocked. I have not confirmed it. Record it in `docs/DECISIONS.md` and ask me about it later.

---

## 0. How to work with me

- I can't code. You write 99% of this, including the art and sound. Never ask me to edit code or files by hand.
- When you need me to do something (click a setting, run a command, playtest), give me exact steps: exact menu names, exact commands, exact addresses. One step at a time, then wait for me.
- Ask me questions instead of assuming. One question at a time. The exception is V1: for anything in section 5 (Open questions), use the listed default, record it in `docs/DECISIONS.md`, and keep building. Ask me about those after V1 is playable.
- Explain things in plain language. I can read a little code but I can't write it.
- Before you tell me something works, run the tests, the build and the browser check yourself.
- I will not pay for more content generation until the systems work. Build systems first with thin content. Content volume comes later (see #6).

### Files you must create and keep current

- `CLAUDE.md`: short project summary, the commands to run, build and test, and a pointer to this file, so any future session picks up where the last one left off.
- `docs/CHECKLIST.md`: every design item below (D1, D2, ...) with its version and a status of not started / in progress / done. Update it every time you finish something. This is how we make sure nothing gets dropped.
- `docs/DECISIONS.md`: every default or judgment call you make, one line each, so I can review and change them.
- `docs/ROADMAP.md`: what gets built next and in what order, with the open questions for each update.
- `docs/HOW_IT_WORKS.md`: a plain-language write-up of every mechanic and number in the current game, plus how the code is organized.
- `IDEAS_6.md`: already in this folder. Whenever I mention an idea with no clear place in the plan, add it there in my words with the date. (Since 2026-12-21, at my wish, it is two files: my words in full go into `docs/IDEAS_ARCHIVE.md`, and `IDEAS_6.md` is the short list that points into it. Read the short list at the start, and the archive's sections before building an idea.)

### GitHub and first-time setup

This session was started with `claude --chrome`, so you can use my Chrome.

1. The repo does not exist yet. In Chrome, create a **public** repository named `DaoTower` under my account `bphaena`, completely empty (no README, no .gitignore, no license). It is public because free GitHub accounts only get Pages on public repos.
2. In that repo go to Settings, then Pages, and under "Build and deployment" set Source to **GitHub Actions**.
3. If GitHub asks me to sign in or for a two-factor code, stop and tell me. Never type my password or a code.
4. In this folder: `git init`, use the branch `main`, add `https://github.com/bphaena/DaoTower.git` as the remote, and push.
5. Everything goes through that repo. Commit in small working steps with plain-English messages and push after each one. Never force-push. Never commit passwords, keys or tokens.
6. The game publishes to GitHub Pages on every push to `main`. Use the repo name exactly as spelled for the base path, and check the live address works before telling me it does.
7. Use the same release setup as LOOT LOOT SPINN: a **main game** link that only changes when I say "release it", a **beta** link that always has the newest code, and every old version kept playable at its own link.

---

## 1. Technical decisions

What I decided: reuse LOOT LOOT SPINN's art and control styles, skin it as a cultivator game, start single player and become multiplayer, and go 3D one day. The rest of this section is Claude's technical plan for doing that. Treat it as defaults I can change.

- **Starting point: the LOOT LOOT SPINN code.** I am reusing that game's art style and control style. Make a fresh, throwaway clone of `https://github.com/bphaena/loot-loot-spinn` outside this folder and copy its code, tests, scripts and publishing workflow in as the starting point. Do not copy its `.git` folder, its brief or its docs. Read its `CLAUDE.md` and `docs/HOW_IT_WORKS.md` first so you understand what you are copying. **Never change, pull into or push to my existing LOOT LOOT SPINN folder or repo.** Another session may be working in it.
- **Stack:** same as LOOT LOOT SPINN. TypeScript, Phaser, Vite, vitest. Runs in a desktop web browser with keyboard and mouse.
- **Layers:** keep the same four layers. `src/data/` holds every number and content table. `src/sim/` holds all rules with no screen, keyboard or sound code. `src/assets/` holds the asset manifest and the painters. `src/game/` draws the sim and holds no rules.
- **Skin:** a cultivator theme, like cultivation manga and tower-climbing anime and manga. No casino content should be visible anywhere in the finished V1.
- **2D now, 3D one day.** I want to expand into 3D far in the future once I know the full game. Keep rules, balance numbers and loot generation separate from the 2D drawing code so a 3D version can reuse them.
- **Art and sound:** you generate all of it in code, behind the single asset manifest, the same way LOOT LOOT SPINN does. Characters and enemies must be readable at a glance.
- **Themes are data.** The game will need a lot of content. Adding a theme (its floors, tiles, enemies, bosses, colors) must be a matter of adding data and art descriptions, not new code.
- **Saving is new.** LOOT LOOT SPINN saves nothing. This game needs saved progress from V1. **(default)** Save in the browser, with a version number in the save format so old saves can be upgraded. Beta, main and old versions share one web address, so give each its own save slot name. Design the save so it can move to a server in V4.
- **Multiplayer later.** The game starts single player, becomes multiplayer, and always keeps single-player options. Never assume exactly one player. Keep the sim able to run on a server.
- **Difficulty is a setting from V1** (D41).
- **Tuning:** every balance number lives in `src/data/`.
- **(default) Money:** gems and any other currency are in-game only. No real-money purchases unless I say otherwise.
- **(default) No AI inside the rules.** When AI dialog arrives, code decides what happens and the AI only writes the words. Nothing in V1 to V3 calls an AI while the game runs.

---

## 2. The concept

In my words: **it's basically Stardew Valley, then a cultivation-themed roguelite dungeon crawler, then Stardew again, and so on up the tower, then you ascend to the Heavenly Realm**, which is the multiplayer hub and the place where you access everything, including your "inner world".

You climb a magic tower in themed segments. Between segments you are in the overworld, living a town life with NPCs. Clearing the whole world and ascending establishes your **true form**. After that you **incarnate** into new worlds to gain more power, loot and fame. Each finished incarnation levels up your true form.

It starts as a single-player game that becomes a multiplayer game that still has single-player options. Player-driven economy and PvP come later.

---

## 3. Full design

Every item has a tag saying where it sits: **[V1]** to **[V5]**, **[#6]** for ideas with no clear place yet (detail in `IDEAS_6.md`), or **[social]** for things that arrive with the social simulation, which has no version number yet.

### A. The tower and its floors

- **D1. Tower climb. [V1]** You climb a tower floor by floor. Floors are completely different from each other but fundamentally: fight things, learn things, level up things, forge things, buy things, become the strongest, gain enough supporters or infamy, ascend, enter the Heavenly Realm with your inner world (player housing).
- **D2. Themed segments. [V1: two themes. V2: five themes]** The tower is made of themed segments. For now there are **5 themes averaging about 4 to 4.5 floors each**. The number of floors in a theme is whatever the theme and tempo call for ("could be 5 could be 3"). (Older plan: 50 floors. See section 7.)
- **D3. What a segment looks like. [V1]** Example, the "demons" theme: floor one is a whole demon overworld with animals, plants and other stuff. Floor two might be the demon kingdom outskirts. Floor three the demon capital. Floor four the demon palace. Floor five the demon throne room, where you fight the king **and can finally travel back to the overworld**. So you cannot return to the overworld until the segment's last floor is beaten.
- **D4. V1's two themes. [V1]** **Demons** (super red) and **Undead** (dark with glowing green).
- **D5. The tower is never explained.** "It's a magic tower no one knows how it works so stop asking." The game does not explain it either.
- **D6. Mystery themes. [#6]** Themes where you have to solve things. A "floor" might just be a symbolic scene you stumble into that says you followed the clues correctly. Plan: build one together first, then make a system for making them. It would be cool if they are callbacks to famous literary or anime works and mysteries.
- **D7. Free travel through cleared floors. [#6]** Once you ascend you can move freely through the floors, but you cannot take other cultivators with you until they clear the floor on their own. Travelling freely through a floor would look like time travel to someone who has cleared it but not ascended. Maybe the first time you clear it, you can only go in with other people who have not ascended. Once you clear it start to finish, you can go in with an ascended player and they can move you freely if they have cleared it (which should be easy).

### B. The overworld

- **D8. The overworld is the safe place between segments. [V1 basic]** It is how you keep up with your NPCs and city life between adventures and climbs. (Older wording: "Every 10 floors is THE overworld safe floor of the tower." See section 7.)
- **D9. V1's overworld. [V1] (default)** A small safe area with the tower entrance and the basic services the difficulty rules need: healing, storage, a shop and a walk-up blacksmith. I said we can start with basic population centers for basic loot, healing, storage, markets, crafting and random stuff, and expand as we go.
- **D10. A house you can decorate. [V2, if not in V1]** In the overworld.
- **D11. V3's overworld. [V3]** Not so dynamic and not so crazy: a basic overworld with a city I can enter with a castle, a few small villages and a few small resource plots.
- **D12. The inner-world economy. [V3]** Basic. Resources get farmed in the villages and refined in the city. If the player cares to look deep enough, they will see the castle is the ultimate final resource sink, aside from their own quest to ascend and raise descendants.
- **D13. Towns grow as you climb. [V3]** Cities and villages start small. As you climb, new plots open up, allowing more buildings. **Player demand is 50% of what decides what gets built. The other 50% is the market and the necessity of things.**
- **D14. Owning buildings. [V3]** The player can purchase buildings and destroy and rebuild them, or just redecorate and use them as they are.
- **D15. Crafting and farming. [V3]** Part of the fleshed-out overworld and Stardew loops. Crafting also arrives in small pieces throughout other versions.
- **D16. The blacksmith. [V1 walk-up. #6 mini game]** Starts as a walk-up: pay gems, get a repair. Eventually it becomes an option to play a mini game where you bring materials and do the repair yourself, which levels up your blacksmithing skill and your affinity with the blacksmith training you. Different trainers give different buffs. Finding a legendary trainer is the best way to level late-game craftsmanship.
- **D17. Wild segments. [V3, first versions]** After you clear a theme, the overworld grows a section modeled after it. It is "sealed off" so nothing can get out. It spawns enemies and other things (lootables, puzzles, traps and so on, but in a much smaller quantity and area) for you to return to and clear if you want, every overworld year. You can bring NPCs there to train them, or send them out to collect resources from either the actual floors or the overworld section.
- **D18. The starting wild segment. [V3]** The overworld has the tower when you want to climb, the wild segments, and one wild segment you start with for farming.
- **D19. The overworld changes between crawls. [V3 basic. #6 for more]** The overworld should change in lots of ways from theme 1 to theme 5. Example of a bigger change: an earthquake opening a hole in the ground to an ancient temple with suspiciously level-perfect loot. More mystical zones. More dynamic overworlds than D11 are saved for #6.
- **D20. The tribulation. [V3]** After the last theme, a tribulation opens the way to ascension.
- **D21. The final-form overworld. [#6]** "The top floor over world is the final form and what you get and what children are automatically born into."
- **D22. A bigger overworld. [#6]** A few villages, a kingdom or two at most, some caves, valleys, oceans and mountains to explore and get levels and loot in. (This was my first V3. D11 replaced it for V3. See section 7.)
- **D23. Overworld storylines. [V3: a handful of handmade stories. #6: the rest]** Storylines for exclusive loot and NPC rewards, companions, affiliations and positions. Example: as king you can collect taxes, and if you help the king you can marry his daughter and take over when he dies.
- **D24. Stories tied to the floors. [#6]** Like a dungeon break or a demon invasion. Maybe part of an incarnation is that the kingdom of the overworld is at war with the final floor where the demons live, and you have to go up there and help the kingdom defeat the demons.
- **D25. Time. [V3 simple. social: the full version]** For now, each cleared theme advances time. Wild segments refresh "every overworld year". The long-term idea is in D33.

### C. NPCs, families and stories

- **D26. NPCs are basic sprites you hire into a role. [V3]** You can hire them to do anything: be a companion in the climb, mine or collect resources, refine them, and eventually marry you and have kids (D29).
- **D27. Companions. [V3]** NPC companions can climb with you. The path to ascension opens only for the player. Companions can never out-scale the player, but can scale with them to an extent when given items and training or investment.
- **D28. Employees. [V3]** NPC employees mine, collect and refine. See also D17 for training them and sending them out.
- **D29. Marriage as a chore, for now. [social]** Families are basic. Attention can be a factor: coming back and clicking the "love" dialog option once a year progresses a relationship. A chore, basically, until we add NPC dialog. Families are not needed right now. They come when we do all the social stuff, which is also when time and aging become a thing.
- **D30. Bloodlines. [social]** NPCs can dual cultivate and even bear offspring, but none will have the "talent" to ascend. Your bloodlines continue and you can keep marrying.
- **D31. The talented child. [social, and V5 for the player part]** At random you get a prompt that a descendant of yours has given birth to the first "talented" child since yourself, but only if you consistently raise your bloodline in that world to be more and more powerful and talented. You choose whether to "cripple" the child by crushing their dantian. If you do not, the child becomes a player on a new character who needs to "clear" your world. There will also be more disasters and world events, and you could even lose the world or be killed by them in it. By accepting, you accept that risk, but also that you might get someone who becomes an in-game friend you can mentor, or a respawning player who wants a boost and is not really replaying a world. It is not guaranteed, it is all chosen randomly, and it would not be a bannable offense. I can see great stories coming out of this.
- **D32. Going back to a cleared world. [#6]** You can go back to an incarnation world once you have cleared it. You will have the upper hand in a 1v1 there. (My note also says people "can't" try and invade it, which may be a typo. See section 7.)
- **D33. A lifetime, and heirs. [social]** Long term, you have to complete the world in a lifetime, so time progresses naturally and you cannot wait too long in the overworld. If you do not succeed before the old-age debuffs knock you down too hard, you take up the controls as your descendant. The run only ends if you die heirless. An apprentice or student could also work as an heir.
- **D34. AI dialog. [#6]** At some point, full AI dialog for important NPCs. Not for shops or background NPCs. Background NPCs can have awakenings into full NPCs if something crazy happens.
- **D35. Economy plus society. [#6]** Families stay out until we are ready to merge the economic simulation with a social one, for AI dialog and story purposes. Then in #6 we make a story generation system out of the economic and social simulations. Ideally we borrow for both, ideally something that already does both.
- **D36. Dynamic civilizations. [#6]** My first V3 asked for NPCs with dynamic civilizations. Scaled back in D26 for V3.
- **D37. Faith and a sect. [#6]** Eventually part of ascending will be gathering faith and forming a sect of followers that can be anything from a doomsday cult to free-love hippies, using AI to help interpret and carry it out in the world.

### D. Combat, gear and death

- **D38. Controls. [V1]** The same control style as LOOT LOOT SPINN: WASD to move, mouse to aim, dash, parry, two weapon slots, pause.
- **D39. Weapons. [V1]** Reskinned guns, plus a few swords and melee options, some Dao-inspired stuff, "fists" which is just punches, and "legs" which is just kicks.
- **D40. Durability and repair. [V1]** Gear has durability. The blacksmith repairs it for gems (D16).
- **D41. Difficulty box. [V1]** Chosen when you start:
  - **Hardcore:** permadeath.
  - **Hard:** you drop all gear when you die. It is left behind where you died, but damaged.
  - **Normal:** all your gear takes lots of durability damage.
- **D42. Difficulty raises what an incarnation is worth. (agreed)** One day difficulty will be baked into the incarnation world you choose (D49).
- **D43. Currency. [V1]** I called it "gems".
- **D44. Summons. [V4]** You can temporarily summon friends or additional "true" powers. The point is to make it hard to wipe for stupid reasons and lose an incarnation in a world (fail it).
- **D45. Time slow and super speed. [#6]** A time-slow ability where players without compensating abilities (increased cognition, specific resistances or items) get input lag based on their speed stats. Super speed could work a similar way. It is important that these are expensive to use in the Heavenly Realm and in dives.

### E. True form and incarnations

- **D46. Two characters. [V2]** You have two characters at any one time: your **true form** and an **incarnation**. An incarnation is you in that Dao world.
- **D47. Establishing the true form. [V1 records the clear. V2 uses it]** Before you can hop worlds you have to clear one and establish the true form stage. Then you can enter multiplayer and a new incarnation to gain more power, loot and fame in a new world.
- **D48. Incarnation worlds. [V2 simple. #6 for the full idea]** My oldest note: procedurally generated worlds with realms and legendary treasures. For V2: the Heavenly Realm lets you either revisit the overworld and crawl you just left, or visit a new one, which for now is basically the exact same world in a different order maybe, because of lack of content.
- **D49. Harder starting worlds. [#6]** You can choose harder starting worlds, which may also make you come across other cultivators (players?). If you overcome one, your true form will have a higher ceiling than someone who clears an easy world.
- **D50. The "haven't ascended yet" ruleset. [V2]** In a new incarnation you have to clear the world and ascend. Your powers are nerfed, but you still start off stronger than your first time.
- **D51. Copy one thing. [V2] (default for the version)** Each time you succeed an incarnation you can copy one skill or item to the true body. (In my notes this happens at the inner-world forge, D63.)
- **D52. Incarnations are how the true form levels up. [V2]** Completing an incarnation world is basically how you "level up" your true form. The value of that incarnation is what makes your level-up reward. After ascending your second, third or whatever time, you might gain total power, or get a good item or skill, or just get some mid stuff and a tiny bump to your true form stats.
- **D53. Quality beats count. [V2]** You might beat higher-level people if you have better incarnations. If you are within 5x, you have a shot. A GREAT 5 incarnations could beat 20 below-average ones. Rushing through worlds will not necessarily power you up faster than staying in them and doing the storylines.
- **D54. The curve. [V2]** Once you hit a high enough level, number means next to nothing and it comes down to LEGENDARY incarnations that granted immense power. Your original base matters a lot in the high numbers. Your first few incarnations are the most important after the base. Then they taper off until only truly crazy feats or powers can move the needle.
- **D55. Rank by quality, and the base always counts. (agreed, with my condition)** Claude suggested ranking incarnations by quality instead of by order: the best counts in full, each one after counts less, and value comes from deeds done, not hours spent. I like that idea, but the base story should always count for something. (How this sits with D54 is in section 7.)
- **D56. Permadeath and the yearly rhythm.** A bad first run handicapping you is intentional. They are permadeath. It is not meant to be a game you are always playing for 6 months. It is a game you play for a few months every year. Some people will love it and constantly be either grinding to get strong or resetting and looking for the craziest start. There will be a rivalry between the higher-level players and the strongest via legendary incarnations and starting incarnations.
- **D57. Co-op incarnations. [#6]** Maybe you can incarnate with a team member at some point to clear a world co-op, scaled for two people. **(The owner, 2026-12-26, archive N141: three, not two. The Tower admits three cultivators at a time, for players, companions and co-op alike.)**
- **D58. Getting back in when you die. [#6]** There is a process for getting back into a world when you die, for example to retake it from a hostile child player or a world event you were not strong enough to handle. Invading uses pretty much the same process (D69).

### F. The Heavenly Realm

- **D59. V1's Heavenly Realm. [V1]** After ascension you arrive in the Heavenly Realm, where you can replay the world.
- **D60. The hub. [V4]** The Heavenly Realm is the multiplayer hub with games and modes. It is where you access the inner world (which is limited in incarnations), do multiplayer stuff, enter Dao dives, get summoned into incarnation worlds, or incarnate into a new one.
- **D61. Logging out.** When you log out after ascending, you go into the Heavenly Realm. Before ascending, you just sleep wherever you are.
- **D62. PvP and mini games. [V4]** PvP outside the incarnation worlds is hosted here with flattened stats. Also stat-leveled PvP "and non", and other mini games like parkour or shooting.
- **D63. The inner world. [#6]** Your inner world is player housing. It could have an inner-world forge. Later, the inner world can be opened from inside your other worlds where you completed the natural ascension, even allowing you to take NPCs or small parts of the world into it.
- **D64. The forge and heavenly gear. [V4 and V5, with PvP and dives]** If you are a blacksmith type and choose materials each time you succeed an incarnation, you can craft unique heavenly gear, which is the only way to really get to endgame+ in the dives. Heavenly gear is only for Heavenly Realm PvP and dungeon dives, so it comes with those.
- **D65. Heavenly materials. [V5]** Materials brought into the Heavenly Realm might become heavenly materials, depending on whether the Heavenly Realm has any way to get resources or not.
- **D66. Weapons stay based in the realm they came from. [V5]** If a heavenly weapon is used in an incarnation world, it is sealed to the power level of the one holding it. If an invader brings one, loses and drops it, the player who picks it up gets a big boon and unlocks its full power once they are back in the Heavenly Realm with it. Top-tier incarnation gear in its own world should beat invading heavenly gear, at least up to mid-tier heavenly gear.

### G. Dao dives

- **D67. Dao dives. [V5]** Procedurally generated dungeon caves, PvPvE. They unlock with the true form. A dive is just procedurally generated dungeon floor segments in one theme, balanced for heavenly abilities and loot. Dives are the only way to get heavenly abilities and loot outside the "one item or skill per ascension" rule. Dives are the only PvPvE with full, actual heavenly stats.
- **D68. Dying in a dive. [V5]** There is a chance to be full death, or it puts you on a crazy respawn timer like 90 days. When the timer is up you choose: take the character back nerfed a bit and abandon your new run, or lose it forever and keep going if you already started a new run.

### H. Other players in your world

- **D69. Invading. [V4: tinker. V5: real]** Invading another player's world takes real-world days and gives them a heads-up plus info on you. You cannot really do much in the meantime as the invading player.
- **D70. Invaders weaken. [V5]** Invaders get weaker the longer they are in the world. If they stay too long they may be forced to secretly start training back up and clear the world to escape, or face heavy punishment for invading and failing and daring to run without doing the full ascension properly or killing the ascended world owner. This way they will just come in and fight quickly or try to get out, and you do not have to worry about an invader killing you after hiding for three months.
- **D71. Player-driven economy. [V5 or later]** One of the buzzwords that can come later.
- **D72. PvP. [V4 flat-stat. V5 full]** I want PvP at some point.

### I. The project itself

- **D73. Content. [#6]** This game will need a lot of content. I will use my Claude subscription to the fullest to generate it, and upgrade the subscription only if what we make warrants it. I will keep content subdued in the testing phase. Once people are playing regularly, content is the next focus after the systems are done.
- **D74. What "#6" means.** A code word for anything that is an idea without a clear place in the plan: general content updates and maybe some new systems here and there. It is all in `IDEAS_6.md`.
- **D75. Who plays it.** Just me and my friends until I am ready to show it to a lawyer and a publisher. Because of that I am not worried about the Shadow of Mordor Nemesis patent for now.
- **D76. 3D. [#6]** Expand into 3D one day, far in the future.

---

## 4. Build order

Do not start a version until the one before it is playable, pushed, live, and I have said go. Everything lands on the beta link first.

### V1 — One small world, start to finish (do this now)

In my words: **overworld, theme segment floors, overworld, theme segment / ascension, Heavenly Realm where you can replay it.**

1. Title screen with the name DAO! SPIRIT! TOWER!, new game and continue, and the difficulty box (D41).
2. Saving (section 1).
3. The V1 overworld with tower entrance, healing, storage, a shop and the walk-up blacksmith (D8, D9, D16).
4. Combat with the LOOT LOOT SPINN controls, reskinned guns, a few swords and melee options, some Dao-inspired things, fists and legs (D38, D39). Durability and gems (D40, D43).
5. The **Demons** segment (super red), shaped like D3, ending in a boss. No returning to the overworld until that boss is beaten.
6. Back to the overworld. Time advances one step (D25).
7. The **Undead** segment (dark with glowing green), ending in a boss. Beating it opens ascension.
8. Ascension into a one-room, single-player Heavenly Realm where you can replay the world (D59). Record the finished incarnation, with its difficulty, in the save so V2 can use it (D47, D42).
9. Death follows the difficulty box (D41).
10. No casino content visible anywhere.

### V2 — The full incarnation

"Full incarnation": all 5 themes (full for now). A house you can decorate in the overworld, if not in V1 (D10). The Heavenly Realm lets you either revisit the overworld and crawl you just left, or visit a new one, with the "haven't ascended yet" ruleset (D48, D50). True form and incarnation (D46). Copy one skill or item per successful incarnation (D51). The power model (D52 to D56).

**Added 2026-12-18 (my words are in appendix A7):** small character customizations (hair, headband colour and so on); inventory slots for armour and gear; two new gear types, robes and boots, some with an active ability; a higher quality, more detailed player character. Also in V2 from what I said after V1 (`IDEAS_6.md`): the three new themes are the orc and goblin swamp, the spider cave and the dark wizard tower; the order of the themes is random; floors are not all boxes; mini bosses and chests.

### V3 — The overworld and its people

V2 plus the scaled-back overworld (D11), the economy (D12), town growth (D13), owning buildings (D14), crafting and farming (D15), hireable NPCs as companions and employees (D26 to D28), the first wild segments (D17, D18), basic overworld changes between crawls (D19), a handful of handmade stories (D23), simple time (D25) and the tribulation (D20). Families stay out.

### V4 — Online

Servers and accounts, the multiplayer hub (D60), flat-stat PvP (D62), summons (D44), and tinkering with invades (D69).

### V5 — Stakes

As written in the design review: Dao dives with real stakes (D67, D68), invasions (D69, D70), the talented child as a real player (D31), heavenly gear (D64 to D66) and the player-driven economy (D71). I suspect this will be a smaller piece than the others.

### #6 — Everything else

Content, and every idea without a clear place. See `IDEAS_6.md`. We add #6 content as we see fit.

### The social simulation (no version number yet)

Families, marriage, bloodlines, aging, a lifetime and heirs (D29 to D33). I said these come "when we do all the social stuff". Ask me where it goes when V3 is done.

---

## 5. Open questions

For V1, use the defaults and log them in `docs/DECISIONS.md`. After V1 is playable, ask me these one at a time.

- **Q1. Segment order in V1.** Default: Demons first, Undead second.
- **Q2. Floors per segment in V1.** Default: Demons has 5 floors exactly as in D3. Undead has 4, so the two average 4.5.
- **Q3. What the Undead floors are.** I only described the Demons floors. Default: follow the same shape (a wild undead land, an outskirts, a city of the dead, a final boss room) and show me before polishing.
- **Q4. The casino mechanics in the copied code.** The gear slot machine, the jackpot meter, throwing chips, blackjack, bathrooms and security. Default: remove blackjack, bathrooms and security. Keep the mechanics that are not casino-specific (rarity tiers, traits, durability, the kill reward) and reskin them. Reskin the gear slot machine as something a cultivator would use to refine gear, and tell me what you chose. Remove the jackpot meter and chip throwing unless a clean reskin is obvious.
- **Q5. The rarity ladder.** LOOT LOOT SPINN's is Grey, Blue, Orange, Red, Gold, Heavenly, Prismatic, Dark Matter, Chippy. "Heavenly" now clashes with heavenly gear (D64). Default: keep the colors, drop Chippy, and rename the Heavenly tier. Tell me the new name.
- **Q6. Ammo.** Default: reskinned guns keep magazines and reloads, called something that fits the theme. Melee, fists and legs use no ammo.
- **Q7. Player characters.** LOOT LOOT SPINN has three casino classes. My notes mention "a blacksmith type", so types exist in some form. Default for V1: one cultivator, no classes yet.
- **Q8. Levelling.** D1 says "learn things, level up things". LOOT LOOT SPINN has no player levels. Default: a simple cultivation level that rises from kills and boss clears and gives small stat gains.
- **Q9. Where you come back after dying on Normal or Hard.** Default: at the start of the floor you died on. On Hard your dropped, damaged gear is lying where you died.
- **Q10. What "replay" means in V1's Heavenly Realm.** Default: start the same world again from the beginning, with a record kept of every finished run.
- **Q11. How much the V1 overworld changes after the first segment.** Default: the shop's stock improves and nothing else.
- **Q12. What "player demand" means in D13.** Default: what I buy and use most, not a menu where I request buildings.
- **Q13. The house in V1.** Default: not in V1. It comes in V2.

---

## 6. Finish line for V1

You are done with V1 when all of this is true:

1. `npm install` then `npm run dev` starts the game locally with no errors.
2. All ten V1 items in section 4 work in a real playthrough, on all three difficulties.
3. Closing the browser and coming back continues from the save.
4. The tests, the build and the browser check all pass, including an automated player that climbs both segments and ascends.
5. Everything is committed and pushed, the GitHub Actions run is green, and the game loads at its Pages address.
6. `CLAUDE.md` and the four files in `docs/` exist and are current, and every D item is in `docs/CHECKLIST.md`.

Then tell me, in this order: the exact command to run it on my PC, the local address, the beta link, the controls, and a short list of what is rough or missing. Then ask me Open question Q1.

---

## 7. Where my statements contradict each other

Later statements are newer. The pasted notes were written over a couple of days before 2026-12-17, oldest at the top. Everything after them was said on 2026-12-17, in the order shown in the appendix. I will resolve these as needed.

| # | Topic | Older statement | Newer statement | Newest is |
|---|---|---|---|---|
| C1 | Floor count | 50 floors, with the overworld safe floor every 10 floors | 5 themes averaging 4 to 4.5 floors each, overworld between themes | The 5 themes, "for now" |
| C2 | What an incarnation world is | "proc gen worlds with realms and legendary treasures" | The tower-and-overworld world; in V2 a new world is "basically the exact same world ... in a different order maybe" | Same world reshuffled, "for now" |
| C3 | Where the game starts | Heavenly Realm, dives and incarnations described first | "Could also start as a tower climbing game" | The tower climb is the plan |
| C4 | Where heavenly gear comes from | Crafting at the forge is "the only way to really get to endgame+ in the dives" | Dives are the "only way to get it outside the one item or skill per ascension" | Newest of all: heavenly gear is only for Heavenly Realm PvP and dives and comes with those |
| C5 | The forge | An inner-world forge where you copy one skill or item and craft heavenly gear | "the forge? was that just the crafting system? that comes in small pieces" | "That's right I recall now": the forge is the heavenly gear part and comes with PvP and dives. Ordinary crafting is separate (D15) |
| C6 | Invading a cleared world | "you can go back to an incarnation world once cleared AND people can't try and invade, but you will have the upper hand in a 1v1" | Detailed invasion rules (D69, D70) | The invasion rules. "can't" may be a typo for "can" |
| C7 | PvP stats | "Stat leveled pvp and non" | Heavenly Realm PvP has flattened stats; dives are the only PvPvE with full stats | The flattened-stats rule |
| C8 | V3's overworld | A few villages, a kingdom or two, caves, valleys, oceans, mountains, dynamic civilizations, AI dialog | One city with a castle, a few small villages, a few resource plots, basic NPCs | The scaled-back one. The bigger one is #6 |
| C9 | Marriage and kids | Listed as something you can hire an NPC for | "For now we can keep families out"; then "Families aren't needed right now, they can come when we do all the social stuff" | Families wait for the social simulation |
| C10 | Dying | "make it hard to wipe for stupid reasons and lose an incarnation" | The difficulty box (D41) | Newest long-term idea: the run only ends if you die heirless (D33). The difficulty box is "for now" |
| C11 | Hard difficulty | "you drop all gear upon death" | "it's left behind but damaged" | Left behind but damaged |
| C12 | Time | "every overworld year"; a yearly "love" option | "For now, yes" to each cleared theme advancing time | Newest long-term idea: a lifetime with aging (D33) |
| C13 | How incarnations add up | First few incarnations matter most, by order; a bad first run is an intentional handicap | "I like that idea" to ranking by quality, "but the base story should always count for something" | Both stand. Whether later incarnations count by order or by quality is not settled |
| C14 | What opens ascension | "gain enough supporters or infamy, ascend" | "a tribulation that opens up the way to ascension" | Newest addition: eventually gathering faith and forming a sect (D37). These may all apply together |
| C15 | Difficulty | "choose harder starting worlds" | A difficulty box | "one day difficulty will be baked into the incarnation world you choose" |
| C16 | The kingdom-at-war story | Written inside my V3 paragraph | "this last little bit is likely more for the secrete #6 item than V3" | #6 |
| C17 | Overworld changes between crawls | In my first V3 (earthquake temple, mystical zones) | "More dynamic overworlds than this are saved for #6" | Basic changes in V3, the rest in #6 |
| C18 | The house | "a house you can decorate in the overworld (if not in V1)" under V2 | — | Not decided which version |
| C19 | What you fight with | Reuse LOOT LOOT SPINN's style (guns) | Reskinned guns plus swords, melee, Dao-inspired things, fists and legs | The longer list |

---

## 8. Notes from the design review (Claude's, not mine)

These were raised in the design chat. I have not acted on all of them. They are here so you know them, not as instructions.

- A 90-day respawn timer or permanent loss in dives (D68) means one disconnect or one cheater costs someone months. That clashes with "make it hard to wipe for stupid reasons" (D44).
- Invaders who "cannot really do much" for real-world days (D69) may mostly not invade.
- Invasions and the talented child (D31) need enough players. Build both with a computer-controlled rival first, and let a real player take the slot when one exists.
- Time slow as input lag (D45) is easy to build on input commands but can feel like a broken connection unless it is shown very clearly.
- Anything with real stakes needs rules running on a server so players cannot cheat. That is V4 work.
- Live AI dialog needs a paid key held on a server. Until V4, generate dialog ahead of time and ship it as data.
- Difficulty must raise an incarnation's value or everyone picks Normal (D42, agreed).
- Similar games exist for each part (a cultivation farm sim, cultivation tower roguelites, tower PvPvE). The two ideas not found elsewhere were finished worlds as ranked level-ups for a persistent true form, and a descendant becoming another player in a world you keep. Lead with those.

---

## Appendix — everything I said, word for word, oldest first

### A1. My notes, taken over a couple of days (oldest at the top)

> Inner world
>
> Dao dives (proc gen duengon caves, PvPvE)
>
> Dao incarnations (proc gen worlds with realms and legendary treasures)
>
> Heavenly realm - MP hub with games and modes
> True form and incarnation (two characters you have at any one time), an incarnation is you in that dao world, before you can hop you have to clear one and establish the true form stage. Then you can enter mp and a new incarnation to gain more power, loot, and fame in a new world.
> The heavenly realm is where you access the inner world (limited in incarnations) and do mp stuff and enter dao dives and get summoned into incarnation worlds or incarnate into a new one
>
> You can temporarily summon friends or additional “true” powers (make it hard to wipe for stupid reasons and lose an incarnation in a world aka fail it)
>
> Dao dives unlock with the true form
>
> You can choose harder starting worlds which may also make you come across other cultivators (players?) but if over come you’re true form will have a higher ceiling than someone who clears an easy world
> Could also start as a tower climbing game with lots of floors that are completely different but fundamentally fight things, learn things, level up things, forge things, buy things, become the strongest, gain enough supporters or infamy, ascend, enter heavenly realm with inner world (player housing),
>
> Could be cool to have an inner world forge where maybe each time you succeed an incarnation you can copy one skill or item to the true body and if you’re a blacksmith type and choose materials each time you can craft unique heavenly gear which is the only way to really get to endgame+ in the dives.
>
> Stat leveled pvp and non as well as other mini games like parkour or shooting
>
> Time slow ability where players without compensating abilities like increased cognition or specific resistances or items have input lag based on their speed stats. Super speed could also work a similar way, important we make the expensive to cost in the heavenly realm and dives.
> NPC companions and employees, you can go back to an incarnation world once cleared AND people can’t try and invade, but you will have the upper hand in a 1v1. NPCs can dual cultivate and even bare offspring but none will have “talent” to ascend, you blood lines will continue and you can keep marrying. At random, you will be given a prompt that a descendant of yours has given birth to the first “talented” child since yourself (but only if you consistently raise your blood line in that world to be more and more powerful/“talented”) you will be given the choice to “cripple” the child by crushing their dantian and if you do not it will become a player who’s on a new character and needs to “clear” your world. There will also be more disaster and world events, you could even lose the world or be killed by them in it. By accepting you accept that risk but also accept you might get someone who becomes and in game friend that you can mentor, or a respawning player who’s interested in a boost and not really replaying a world (not a gaurenteed thing and it’s all chosen randomly but it wouldn’t be a bannable offense or anything). Either way I can see some great stories coming out of this. When you are logged out after ascending you go into the heavenly realm. Before ascending you just sleep wherever you are.
>
> Invading a world is pretty much the same process as getting back in when you die, if you’re trying to do a retake on a hostile child player or world event you weren’t strong enough to handle. Invading another players world takes real world days and gives them a heads up + info on you. You cannot really do much in the mean time as the invading player.
> bphaena — 8:57 PM
> Every 10 floors is THE overworld safe floor of the tower. This is how you keep up with you NPCs and city life between adventures and climbs. The over world grows a section modeled after the theme of the 10 floors you just climbed (whatever could be 5 could be 3 how ever many the theme and tempo calls for) where it’s “sealed off” so nothing can get out and it spawns enemies and other shit (lootables, puzzles, traps, etc but in a much smaller quantity / area) for you to return to and clear if you want every in overworld year. You can also bring NPCs to train them or send them out to collect resources from either the actual floors or the overworld section
>
> The top floor over world is the final form and what you get and what children are automatically born into.
>
> It’s a magic fucking tower no one knows how it works so stop asking
>
> So it’s basically star dew valley then a cultivation themed rouge lite dungeon crawler then stardew dew for 50 floors then you ascend to the heavenly realm which is the mp hub and place where you now access everything including your “inner world” which can be opened from inside your other worlds where you completed the natural ascension too even allowing you to take NPCs or small parts of the world into it. (That last part can come later)
>
> Also there are dives which are just proc gen duengon floor segments (just one theme, balanced for heavenly ability’s and loot, only way to get it outside the “one item or skill per ascension)
> Over world has the tower when you want to climb, those segments from earlier and one you start with for farming called “wild segments”
>
> Floor themes can be like “demons” and floor one is a whole demon over world with animals, plants, and other stuff. “Floor two” of that theme might be the demon kingdom outskirts. then #3 the demon capital and #4 the demon palace, culminating in #5 the demon throne room where you fight the king and can finally travel back to the over world. Once you ascend you can freely move through the floors but you can not take other cultivators with you until they clear the floor on their own.
>
> There will also be mystery themes where you have to solve stuff and a “Floor” might just be a symbolic scene you stumble into that says you followed the clues correctly. Traveling “freely through the floor” would look like time travel to someone who has cleared it but not ascended. And maybe the first time you clear it, you can only go in with other people who haven’t ascended. Once you clear it start to finish you can go in with an ascended and they can move you freely if they’ve cleared it (which should be easy)
>
> Heavenly realms is where we host the PVP outside of the incarnation world with flattened stats. Dao dungeon dives are the only PvPvE with full actual heavenly stats and it’s got a chance to be full death or put you on a crazy respawn timer like 90 days and when it’s up you have to choose to either take it back nerfed a bit and abandoned your new run or lose it forever and keep going if you already started a new run.
>
> Invaders get weaker the longer they are in the world and if they stay too long they may be forced to secretly start training back up and clear the world to escape or face heavy punishment for invading and failing and daring to run without doing the full ascension properly or killing the ascended world owner. This way, they will just come in and fight quickly or try and get out and you don’t have to worry about an invader killing you after hiding for three months.

### A2. What I said when I shared the notes (2026-12-17)

> Okay, so this is for a game idea I had. I gave you a reference to another game I'm making because I think I can just reuse that game's art and like control styles and then expand it into 3D one day off in the future once I know the full game I want to build. But anyway, take a look at what I've got below. It's some notes I've been taking over the past couple days. And so from top to bottom, they get more recent, so keep that in mind. And I really just want to see if we can create these systems and then skin it all in like a cultivator style theme, kind of like from manga and that kind of thing. There's some tower claiming animes and manga I've read that inspired this, as well as some cultivator novels. Let me know what you think of like the systems and themes and whatnot, and if it's a realistic build. The point is to start off as a single player game that becomes a multiplayer game that still has single player options. And then, of course, all the buzzwords like player-driven economy, that can come later. I'd want PvP at some point too. You'll see all that in the brief below. All right, that's it from me. Just read it and report back.

### A3. The version plan and the power model (2026-12-17)

> We can scale back the floor count for now to 5 themes averaging 4-4.5ish floors each.
>
> Make V1 - overworld,  theme segment floors, overworld, them segment / ascension, Heavenly realm where you can replay it.
>
> V2 - "Full incarnation", full 5 themes (full for now, I will use my sub to the fullest to generate content for this game, I'll upgrade it if what we make warrents making that much more CONTENT (i'm not upgrading shit if the systems don't work)), a house you can decorate in the overworld (if not in V1), then the heavenly realm lets you either revist the over world and "Crawl" you just left OR visit a new one which for now would basically be the exact same world due to lack of content but in a different order maybe and of course you have the "haven't ascended yet" ruleset for the world (got to clear it and ascend, powers are nerfed but you still start of stronger than your first time),
>
> V3 is that + the fleshed out overworld and stardew loops and adding in crafting and farming as part of that and finally the full NPC system (can we "borrow" something here? NPCs should have dynamic civilizations and at some point full AI dialog for important ones (not shops or background npcs, background NPCs can have awkenings into full NPCs if something crazy happens) but mainly I want it so that the over world has a few villages maybe a kingdom or two at most some caves, vallys, oceans, and mountains to explore and get levels + loot in (and add more mystical zones or stuff that changes in the over world (like an earth quake opening up a hole in the ground to an ancient temple with suspiciously level perfect loot) between crawls so the overworld changes in lots of ways from theme floors 1 to 5 and then finally a tribulation that opens up the way to ascension.) The over world should also have story lines for exclusive loot and npc rewards/companions/affiliations/positions (like as king you can collect taxes, and if you help the king you can marry his daughter and take over when he dies) maybe even tie these stories into the floors like a duengon break or demon invasion, maybe part of an incarnation is that the kingdom of the overworld is at war with the final floor where the demons live and you have to go up there and help the kingdom defeat the demons. (this last little bit is likely more for the secrete #6 item than V3)
>
> V4 Servers and accounts and MP hub + flat stat pvp and summons (plus we tinker with invades)
>
> V5 as written though I suspect that it will be a smaller piece than the others.
>
> This next segment is more of an overall game design thought - after ascending your second, third, or whatever time, you might gain in total power and/or get a good item or skill. Or might just get some mid stuff and a tiny bump to your true form stats. Completing and "incarnation world" is basically how you "level" up your true form and the value of that incarnation is what makes your level up reward, you might be able to beat higher level people if you have better incarnations. But is you're within 5x, you've got a shot. so a GREAT 5 incarnations could beat 20 below averages ones. Which is why rushing through them won't necessarily let you power up super fast vs staying in them, doing the story lines,
> Once you hit a high enough level though number will start to mean next to nothing and it will instead come down to LEGANDY incarnation, ones that granted immense power and of course your original base matters a lot in the high numbers, your first few incarnations are the most important after the base, then they start to tapper off until only truly crazy feats or powers can move the needle for your power levels.
>
> I think the secrete #6 in the order is PUMP OUT CONTENT this game will need a lot of content and I'll try to keep it subdued in the testing phase but once we're having people play regularly content is naturally the next focus once the systems are done.
>
> What do you think? Realistic? Close to the original spec? Unique?

("V5 as written" refers to the last stage in Claude's proposed order from the design chat: "Dao dives with real stakes, invasions, child-as-player and the economy." V4 in that order was "Server and accounts: the Heavenly Realm hub, flattened-stat PvP and summoning friends.")

### A4. Scaling V3 back, and my replies to the review (2026-12-17)

Lines in quotation marks at the start of a paragraph are Claude's words that I was replying to.

> "this is four or five updates, not one. An open overworld with kingdoms and oceans is a different kind of map from anything in LOOT LOOT SPINN. Dynamic civilizations are the same ground JetJit kept breaking on." It doesn't have to be SO dynamic and the world doesn't need to be SO crazy, just a basic over world with a city I can enter with a castle, a few small villages, a few small resource plots. A basic inner world economy where the resources get farmed in villages and refined in the city and if the player even cares to look deep enough they'll see that the castle is the ultimate final resource sink aside from their own quest to ascend and raise decedents. Families are basic, NPCs are basic sprites you can hire to do anything from marry you and have kids (attention can be a factor too like just coming back and clicking the "love" dialog option once a year to progress a relationship, a chore basically until we add in npc dialog) to be a companion in the climb (the path to ascension opens only for the player, all companions can never out scale them but can to an extent scale with them when give items and training/investment) or to even mine/collect resources or refine them.
>
> Cities and villages will start off small and as they climb new plots will open up allowing more buildings to be built and the player will be able to purchase buildings and destroy and rebuild or just redecorate and use as is. Player demand will be 50% of what determines what gets built with the other 50% being the market and the necessity of things. For now we can keep families out until we are ready to merge the economic simulation with a social one (for llm dialog and story purposes) until we get there we can keep it to a handful of hand made stories. Then in #6 we can make a story generation system out of the economic and social simulations (Ideally we borrow for both of those, ideally something that already does both)
>
> More dynamic overworlds than this are saved for #6 I think.
>
> "Don't copy Shadow of Mordor's Nemesis system" I'm not worried about this, it will just be for me and my friends until I'm ready to show it to a lawyer and publisher.
>
> "Wild segments, bloodlines, the forge, mystery floors and time slow aren't placed in any version." The first versions of wild segments v3, bloodlines comes with the social simualtion, the forge? was that just the crafting system? that comes in small peices throughout various parts, mystery floors we can build one together and then make a system for making them I think it would be cool if they are call backs to famous litterary or anime works and mysteries, and time slow comes in #6
>
> From now on #6 is kind of a code word for anything that's an idea without a clear place in the plan, just general "content" updates and maybe some new systems here and there.
>
> "It holds together, with one problem. If your first few incarnations matter most by order, a bad first run handicaps you forever and people will restart accounts." Intentional, they are perma death It's not meant to be a game you're always playing for 6 months, it's a game you play for a few months every year. Some people will love it and constantly be either grinding to get strong or resetting and looking for the craziest start. There will be a rivalry between the higher level player and the strongest via legandary incarnations and starting incarnations.
>
> "Rank incarnations by quality instead: the best counts in full and each one after counts less. Five great ones still beat 20 average ones, and at high levels only a legendary one moves you. Value should come from deeds done, not hours spent." I like that idea but the base story should always count for something. Eventually part of ascending will be (using assistance from AI for interpreting and executing in the world) gathering faith and forming a sect of followers that can be anything from a doomsday cult to free love hippies.
>
> to answer your question, for now add a difficulty box, hardcore where it's perma death, Hard where you drop all gear upon death, normal where your gear all take lots of durability dmg (black smith to repair, can start as a walk up, pay gems, get repair and eventually become an option to play a mini game where YOU bring materials and do the repair and it levels up your blacksmithing skills and affinity with the blacksmith training you, different trainers give different buffs and finding a legandary trainer as the best way to level late game crafstmanship, but i'm getting ahead of myself that's more of a #6 type of deal)
>
> So what do you think? More better? How about on V3? Did I convey what I'm imagining clearly? We can start with basic population centers for basic loot, healing, storage, markets, crafting, random shit and expand as we go, adding in #6 content as we see fit.

### A5. Time, heirs, heavenly gear and Hard mode (2026-12-17)

> "I assumed each cleared theme advances time." For now, yes, however the long term idea is that you have to complete it in a lifetime so there will be a natural time progression to things, you won't be able to wait too long in the over world, but then again hopefully we can have a system where if you don't suceed before the old age debuffs knock you down too hard you can just take up the controls as your decendant, and the run only ends if you die heirless (an aprentice or student could also work)
>
> Familes aren't needed right now, they can come when we do all the social stuff, that's when time, aging, etc all become a thing. Those are imo more social elements than anything else.
>
> "The forge was more than crafting" That's right I recall now, the "heavenly gear" is only for heavenly realm pvp and duengon dives so it can come with those. and materials brought into the heavenly realm might become heavenly materials (depending on if heavenly realm has any way to get resources or not) but weapons always stay based in the realm they came from. If a heavenly weapon is used in an incarnation world, it would be sealed to the power level of the one holding it. If an invader brings one and then loses and drops it for example, that player gets a big boon in having it and unlocks it's full power once they're back in the heavenly realm with it. Top tier incarnation gear in it's own world should beat heavenly gear thats invading at least to mid tier heavenly gear.
>
> "Difficulty should raise an incarnation's value" agree, though one day difficulty will be baked into the incarnation world you choose. And maybe we can make it so you can incarnate with a team member at some point to clear a world co-op and make sure it's scaled for two people.
>
> Yeah sure it's left behind but damaged.
>
> Ok that's everything for now right? We should probably write up two docs one brief for the build and one #6 content list, I want EVERYTHING in there, every idea I've had, make sure nothing gets left out. So go back and read everything carefully, something may contradict and that's ok for now, just mark which statement is newer and I'll resolve as needed. Then give me the setup guide and kick off prompt and I'll get it started in a powershell terminal with claude --chrome for the activation!

### A6. Three answers (2026-12-17)

> What working name should the game and its GitHub repo use? — DAO! SPIRIT! TOWER! will be the name, the repo can be called DaoTower tho for simplicity
>
> What does the player fight with in V1? — Reskinned guns but throw in a few swords and melee options and maybe some dao inspired stuff and "fists" which is just punches and "legs" which are just kicks? I think that would be fun
>
> Which two themes should V1's two tower segments be? — Demons and undead! (demons are like super red, undead are dark with glowing green)

### A7. Asking for V2 (2026-12-18)

> Yeah push V1 to main and then build V2. Also add some small character customizations (hair, head band color, etc), inventory slots for armor/gear and two new gear types, robes and boots. Boots usually give a little armor, some speed, and sometimes have an active ability like an upgraded kick or extra dashes. Robes give armor and then another random stat like speed, health, damage, etc and will occasionally have an active like a spell that freezes all enemies in a radius (aside from bosses) for 2.5 seconds for example or the same thing but with a fire blast, or one that lets you summon a few friendly skeletons to help fight that scale with your level. We don't need to go too crazy here, just a natural progression of the loot system. If possible, I'd like the player character to look a bit higher quality and more detailed, and at some point I'd like the same for the weapons and eventually the rest of the game.
