// THE PORTRAIT BUILDER'S DATA CONTRACT. A portrait is a bust of one person, put together from layers like a paper
// doll: who he is (`PortraitDNA`, worked out from his seed and sex alone), how old he is, the marks his life has left
// on him, what he wears, the mood he is in, and what has just happened to him (blood, mud, a drunkard's flush).
//
// Nothing here knows the game: no rule, no Phaser, no screen. A screen (talkBox, metBox, rosterBox, and Act 2's
// drag-and-drop equipment) builds a `PortraitState`, most easily with `portraitFromNpc` (fromNpc.ts), and hands it to
// the compositor (compose.ts). Everything is plain JSON: a state can be saved, sent, compared and used as a cache key.

/** 0 a man, 1 a woman: the same numbers as `Person.sex` in src/sim/cast.ts. */
export type Sex = 0 | 1;

// ------------------------------------------------------------------ who he is: the DNA
export const FACES = ['oval', 'heart', 'round', 'square', 'long', 'diamond'] as const;
export type FaceId = (typeof FACES)[number];
export const EYES = ['almond', 'round', 'sharp', 'droopy', 'narrow', 'wide'] as const;
export type EyeId = (typeof EYES)[number];
export const BROWS = ['straight', 'arched', 'sword', 'soft', 'thick', 'thin'] as const;
export type BrowId = (typeof BROWS)[number];
export const NOSES = ['dot', 'line', 'button', 'strong', 'aquiline'] as const;
export type NoseId = (typeof NOSES)[number];
export const HAIR_BACKS = ['short', 'bob', 'long_straight', 'long_wavy', 'ponytail', 'topknot', 'half_up', 'twin_buns', 'low_tail', 'wild'] as const;
export type HairBackId = (typeof HAIR_BACKS)[number];
/** The hair in front of the ears: none (the ears show), short, to the jaw, or long locks that frame the face. */
export const HAIR_FRONTS = ['bare', 'short', 'jaw', 'framing'] as const;
export type HairFrontId = (typeof HAIR_FRONTS)[number];
export const BANGS = ['full_fringe', 'parted_center', 'side_swept', 'slicked_back', 'spiky', 'wispy', 'cropped'] as const;
export type BangsId = (typeof BANGS)[number];
export const BUILDS = ['slight', 'average', 'broad'] as const;
export type BuildId = (typeof BUILDS)[number];
export const BEARDS = ['none', 'stubble', 'moustache', 'goatee', 'full'] as const;
export type BeardId = (typeof BEARDS)[number];
/** What old age adds, if anything: a long beard (a man), or the hair gathered into a braid over one shoulder. */
export const ELDER_STYLES = ['none', 'beard', 'braid'] as const;
export type ElderStyle = (typeof ELDER_STYLES)[number];

/**
 * WHO A PERSON IS, FOR LIFE. Worked out from `seed` and `sex` alone (dna.ts: `dnaFromSeed`), never from dice that
 * change between two looks at him. Age, mood, clothes and dirt never touch it: the same DNA at 18 and at 80 is the
 * same person. Colours are '#rrggbb'. The numbers lean a shape one way or the other and run from -1 to 1.
 */
export interface PortraitDNA {
  // the face and the jaw
  face: FaceId; jaw: number; chin: number; cheek: number;
  skin: string;
  // the eyes
  eyes: EyeId; eyeSize: number; eyeTilt: number; eyeGap: number; iris: string;
  brows: BrowId; browWeight: number;
  nose: NoseId;
  mouth: number; // how wide (-1 small, 1 wide)
  lips: number; // how full (-1 thin, 1 full)
  // the hair
  hairBack: HairBackId; hairFront: HairFrontId; bangs: BangsId; hairColor: string;
  hairVolume: number; // -1 flat, 1 full
  part: number; // where the hair parts (-1 far to the picture's left, 1 far to its right)
  // the body
  build: BuildId; neck: number; shoulders: number;
  // what comes with the years
  beard: BeardId; // a man's, from his twenties on
  elder: ElderStyle;
  greyAt: number; // how early (-1) or late (1) the hair greys
  recede: number; // how far the hairline draws back in old age (0 none, 1 far)
  blush: number; // how rosy the cheeks are (0 to 1)
  freckles: boolean;
}

// ------------------------------------------------------------------ what his life has left on him
export const MARKS = [
  'scar_brow', 'scar_cheek_left', 'scar_cheek_right', 'scar_nose_bridge', 'scar_chin', 'scar_eye_vertical',
  'burn_jaw', 'eyepatch_left', 'eyepatch_right', 'beauty_mark', 'forehead_talisman', 'warpaint_stripe',
] as const;
export type MarkKind = (typeof MARKS)[number];
/** The marks a blade or a fire leaves (what a war hero carries). */
export const BATTLE_MARKS: readonly MarkKind[] = ['scar_brow', 'scar_cheek_left', 'scar_cheek_right', 'scar_nose_bridge', 'scar_chin', 'scar_eye_vertical', 'burn_jaw', 'eyepatch_left', 'eyepatch_right'];
/**
 * ONE MARK ON ONE PERSON. `seed` decides where exactly it sits, its angle, its length, its bend and its small
 * details (marks.ts: `markGeometry`): the same mark with the same seed is drawn the same every time, and two people
 * with the same kind of scar never carry the same one. A mark is rolled with the person (`rollMarks`) or granted by
 * something that happened to him (`grantMark`), and is then kept with him. "Left" and "right" are the picture's.
 */
export interface PortraitMark { kind: MarkKind; seed: number }

// ------------------------------------------------------------------ what he wears
export const OUTFITS = ['peasant_tunic', 'traveller_cloak', 'merchant_silk', 'innkeeper_apron', 'scholar_robe', 'daoist_sect_robe', 'noble_brocade', 'royal_court_silk', 'bandit_rags', 'commoner_disguise', 'prisoner_shift'] as const;
export type OutfitId = (typeof OUTFITS)[number];
export const ARMORS = ['none', 'leather_vest', 'lamellar_guard', 'iron_plate', 'general_gilded_armor'] as const;
export type ArmorId = (typeof ARMORS)[number];
export const HEADGEAR = ['none', 'straw_hat', 'hair_knot', 'jade_hairpin', 'scholar_cap', 'guard_helm', 'royal_crown', 'hood_up', 'bandit_bandana'] as const;
export type HeadgearId = (typeof HEADGEAR)[number];
export const JEWELRY = ['none', 'jade_pendant', 'gold_collar', 'prayer_beads', 'silver_earrings'] as const;
export type JewelryId = (typeof JEWELRY)[number];
/** The colours an outfit is tinted with ('#rrggbb'); what is left out is the outfit's own. `faction`: a kingdom's or a school's colour, worn as a sash, an emblem or lacing. */
export interface OutfitColors { primary?: string; trim?: string; faction?: string }

// ------------------------------------------------------------------ how he is right now
export const MOODS = ['calm', 'pleased', 'smug', 'angry', 'afraid', 'hurt', 'grieving', 'flustered'] as const;
export type Mood = (typeof MOODS)[number];
/**
 * What has just happened to him, any number at once. `bareFace` strips `formalMakeup` whatever else is set: a
 * princess who has slipped out to a village fair in a `commoner_disguise` is the same face, without the paint.
 */
export const OVERLAYS = ['blood', 'mud', 'bruised', 'sweat', 'drunkenFlush', 'formalMakeup', 'bareFace'] as const;
export type PortraitOverlay = (typeof OVERLAYS)[number];

/**
 * EVERYTHING A PORTRAIT IS DRAWN FROM. Only `seed`, `sex` and `age` are needed; the rest has a plain default
 * (a peasant's tunic, a calm face, nothing on it).
 */
export interface PortraitState {
  seed: number;
  sex: Sex;
  /** In years, any number: the face moves with it a little every year. */
  age: number;
  /** Single traits set by hand over what the seed gives (a haircut, a dyed head, a test). */
  dna?: Partial<PortraitDNA>;
  marks?: PortraitMark[];
  outfitId?: OutfitId;
  colors?: OutfitColors;
  armorId?: ArmorId;
  headgearId?: HeadgearId;
  jewelryId?: JewelryId;
  mood?: Mood;
  overlays?: PortraitOverlay[];
}

/** A state with nothing left out, its age held to the years a face is drawn for, its overlays in a fixed order: what the compositor draws and what the cache is keyed by. */
export interface FullPortraitState {
  seed: number; sex: Sex; age: number; dna: PortraitDNA; marks: PortraitMark[];
  outfitId: OutfitId; colors: OutfitColors; armorId: ArmorId; headgearId: HeadgearId; jewelryId: JewelryId;
  mood: Mood; overlays: PortraitOverlay[];
}

// ------------------------------------------------------------------ the layers
/**
 * THE LAYERS, BACK TO FRONT, in the order they are always put down (the paper doll's order). `headgear_back` is the
 * part of a hat or a hood that lies behind the head. A picture pack (pack.ts) can replace any of them with a PNG.
 */
export const SLOTS = ['backdrop', 'hair_back', 'headgear_back', 'outfit', 'armor', 'jewelry', 'head', 'face', 'makeup', 'mark', 'overlay', 'hair_front', 'headgear'] as const;
export type Slot = (typeof SLOTS)[number];

/** How a portrait is drawn. */
export interface RenderOptions {
  /** The side of the square picture, in pixels (256 by default; the drawing is made of curves, so any size is sharp). */
  size?: number;
  /** No backdrop: the bust alone on a clear ground, to lay over a dialogue box. */
  transparent?: boolean;
  /** The backdrop's colour ('#rrggbb'); left out, it is one of a few quiet tones, chosen by the person's seed. */
  backdrop?: string;
}
