# The portrait builder

Draws a 256 by 256 anime-style bust of any person of the world, in code, from a small plain-JSON `PortraitState`.
Nothing in the game uses it yet: this folder, `tests/portraits.test.ts` and `scripts/portrait-sheet.mjs` are the whole
of it, and no other file was touched. This page says how to wire it in later.

## What it promises

- **The same person is the same face, always.** The face (`PortraitDNA`) comes from `seed` and `sex` alone. No
  `Math.random` anywhere: every die is `diceOf(seed, what)` of `rand.ts`.
- **A life shows.** `age` is a number of years, and every year moves the picture a little: 15 to 28 youthful, 29 to 48
  a sharper jaw, 49 to 64 greying temples and the first lines, 65 and over silver hair, wrinkles, and for some an
  elder's long beard or a plait.
- **A scar is one person's own.** A `PortraitMark` is `{ kind, seed }`. The seed fixes where exactly it lies, its
  angle, length and shape (`markGeometry`), so a war hero has the same scar in every mood and outfit, and twenty
  war heroes have twenty different ones.
- **A paper doll.** Outfit, armour, headgear and jewelry are four ids in the state. Change one and only that layer
  changes: this is where Act 2's drag-and-drop equipment plugs in.
- **Fast.** Pictures are kept in a small LRU cache keyed by the whole state; a cached one costs well under 2 ms.

## The files

| File | What it holds |
|---|---|
| `types.ts` | `PortraitState`, `PortraitDNA`, `PortraitMark`, every id list (`OUTFITS`, `ARMORS`, `HEADGEAR`, `JEWELRY`, `MOODS`, `OVERLAYS`, `MARKS`). No code: safe to import from the sim's side as types. |
| `dna.ts` | `dnaFromSeed`, `ageProfile`, `markGeometry`, `grantMark`, `rollMarks`, `fullState`. |
| `fromNpc.ts` | `portraitFromNpc`, `portraitSeed`, `battleOf`, `withLook`, and the tables `POST_GARB` / `JOB_GARB`. |
| `compose.ts` | The layer order, the cache, and every way to get a picture out. |
| `pack.ts` | The optional PNG layer pack. |
| `rig.ts`, `layers/*` | The drawing itself: one file per layer. |
| `display.ts`, `color.ts`, `rand.ts` | The vector display list (it paints to SVG text and to a Canvas 2D), colour maths, the seeded dice. |

Import everything from `src/game/portraits` (the `index.ts`).

## Wiring it in

### 1. A person of the world to a state

```ts
import { portraitFromNpc, portraitSeed } from '../portraits';

const state = portraitFromNpc({
  seed: portraitSeed(world.seed, person.id), // the person's own lasting number
  sex: person.sex,
  age: yearNow - person.born,                // the builder wants years
  post: person.post,                         // 'ruler', 'marshal', ... or the post object with `k`
  job: person.job,                           // a resident's work: 'guard', 'farmer', ...
  tags: person.tags,                         // 'drunkard', 'vain', 'pious', 'bloodthirsty', ...
  might: person.might,
  factionColor: '#2f6fb0',                   // the kingdom's, school's or gang's colour
});
```

Only `seed`, `sex` and `age` are needed. The post or job picks what such a person wears by default and how much
fighting the life has seen (which rolls the scars). To change a default, edit one row of `POST_GARB` or `JOB_GARB`.

### 2. A state to a picture

- **An HTML screen** (`talkBox.ts`, `metBox.ts`, `rosterBox.ts`: the DOM overlays): `img.src = portraitUrl(state)`
  (a PNG data URL from a canvas), or `portraitSvgUrl(state)` (an SVG data URL: sharp at any size, needs no canvas).
- **Phaser**: `scene.textures.addCanvas(key, portraitCanvas(state) as HTMLCanvasElement)`, with `portraitKey(state)`
  as a ready-made texture key.
- **Your own canvas**: `paintPortrait(ctx, state, { size })`.

Options (`RenderOptions`): `size` (default 256), `transparent: true` (no backdrop), `backdrop: '#rrggbb'`.

### 3. The moment: mood and overlays

```ts
import { withLook } from '../portraits';
const angry = withLook(state, { mood: 'angry' });               // for one line of talk
const afterFight = withLook(state, { overlays: ['blood', 'mud'] });
```

Moods: `calm`, `pleased`, `smug`, `angry`, `afraid`, `hurt`, `grieving`, `flustered`.
Overlays: `blood`, `mud`, `bruised`, `sweat`, `drunkenFlush`, `formalMakeup`, `bareFace` (takes the court's paint off).
A princess going about in disguise is `portraitFromNpc({ ...princess, disguised: true })`: plain clothes, bare face,
the same DNA, so the player can recognise her.

### 4. Equipment (Act 2)

What is really worn is handed in as `equipped`, and wins over the post's defaults slot by slot:

```ts
portraitFromNpc({ ...person, equipped: { armorId: 'iron_plate', headgearId: 'none' } });
```

A drop on a slot is `withLook(state, { headgearId: 'straw_hat' })`. To add a new item: add its id to the list in
`types.ts` and draw it in the matching file of `layers/` (the tests then demand it draws).

### 5. A scar the player saw happen

```ts
import { grantMark } from '../portraits';
person.marks.push(grantMark(portraitSeed(world.seed, person.id), 'scar_cheek_left', duelId));
// later: portraitFromNpc({ ...person, moreMarks: person.marks })
```

Keep the marks with the person (plain JSON: `{ kind, seed }`). Left out, a person's marks are rolled from the seed
and the fighting life, the same every time, so nothing needs saving until something new happens to a face.

## Painted layers instead of drawn ones (optional)

Any layer can be replaced by a PNG without touching code. Put files at
`public/portraits/<slot>/<id>.png` (320 by 320, drawn for the middle of the face at x 160), list them in
`public/portraits/manifest.json`, and call once at start-up:

```ts
import { loadLayerPack, setLayerPack } from '../portraits';
loadLayerPack('portraits/').then(setLayerPack).catch(() => {}); // no pack: the drawn layers stay
```

```json
{ "version": 1, "layers": { "outfit/royal_court_silk": {}, "hair_front/full_fringe": { "tint": "hair" } } }
```

A layer the pack has no picture for is drawn in code as before. A layer with `tint` is coloured by the person's own
hair, skin, iris or the outfit's colours. A mark's picture is moved and turned to this person's own place and angle;
a mark's part that lies over the hair is the id `<kind>_over`. The slots, in the order they are laid:
backdrop, hair_back, headgear_back, outfit, armor, jewelry, head, face, makeup, mark, overlay, hair_front,
(earrings), (marks over the hair), headgear.

## The cache

`clearPortraitCache()`, `setPortraitCacheSize(n)`, `portraitCacheStats()`. A new layer pack clears it.

## Checking it

- `npx vitest run tests/portraits.test.ts`: determinism, ageing, the marks, every id draws, the layer order, the
  cache, the pack, every post and job of the game.
- `node scripts/portrait-sheet.mjs`: writes `tmp/portrait-sheet.png` (the whole gallery), one PNG per section, and
  `tmp/portrait-preview.html`, a page to play with every setting. `tmp/` is never committed.
