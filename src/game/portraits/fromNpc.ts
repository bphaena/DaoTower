// FROM A PERSON OF THE WORLD TO A PORTRAIT. `portraitFromNpc` takes what the game knows of someone (seed, sex, age,
// post or job, traits, might) and gives the `PortraitState` to draw: what such a person would wear by default, the
// marks a fighting life leaves, a drunkard's flush. Whatever is really equipped is handed in as `equipped` and always
// wins over the defaults, slot by slot: this is where Act 2's drag-and-drop equipment plugs in.
//
// It reads no game file: the caller passes plain values (the shapes match `Person` of src/sim/cast.ts and `Seen` of
// src/sim/presence.ts, so `portraitFromNpc({ ...person, age, seed })` works as it stands).

import { rollMarks } from './dna';
import { hash32 } from './rand';
import type { ArmorId, HeadgearId, JewelryId, Mood, OutfitColors, OutfitId, PortraitDNA, PortraitMark, PortraitOverlay, PortraitState, Sex } from './types';

/** What is really worn, slot by slot. A slot left out takes the default of the post; 'none' is a choice (the helm taken off). */
export interface Equipped { outfitId?: OutfitId; armorId?: ArmorId; headgearId?: HeadgearId; jewelryId?: JewelryId; colors?: OutfitColors }

/** What the game knows of a person. Only `seed`, `sex` and `age` are needed. */
export interface NpcLook {
  /** The person's own lasting number (see `portraitSeed`). */
  seed: number;
  sex: number;
  /** In years (the game keeps the year of birth: the caller subtracts). */
  age: number;
  /** A notable's post: its key ('ruler', 'marshal', ...), or the post itself as `Person.post` holds it. */
  post?: string | { k: string } | null;
  /** A resident's work ('guard', 'farmer', ...). */
  job?: string | null;
  /** Traits ('drunkard', 'vain', 'pious', 'bloodthirsty', ...). */
  tags?: readonly string[];
  /** How strong a fighter (the game's `might`: about 0 to 10). */
  might?: number;
  /** The colour of the kingdom, school or gang he belongs to. */
  factionColor?: string;
  /** What is really worn: wins over every default. */
  equipped?: Equipped;
  /** The marks kept with this person. Left out, they are rolled from his seed and his fighting life, the same every time. */
  marks?: PortraitMark[];
  /** Marks that happened to him since (a scar from a duel the player saw: `grantMark`), added to the others. */
  moreMarks?: PortraitMark[];
  mood?: Mood;
  overlays?: PortraitOverlay[];
  /** Going about as a commoner: plain clothes, no finery, no paint. The face is the same. */
  disguised?: boolean;
  dna?: Partial<PortraitDNA>;
}

interface Garb { outfit: OutfitId; armor?: ArmorId; head?: HeadgearId | [man: HeadgearId, woman: HeadgearId]; jewel?: JewelryId; battle?: number; paint?: boolean; colors?: OutfitColors }
/** What each post wears with nothing else said, and how much fighting such a life has seen (0 to 1). */
export const POST_GARB: Record<string, Garb> = {
  ruler: { outfit: 'royal_court_silk', head: 'royal_crown', jewel: 'gold_collar', paint: true },
  heir: { outfit: 'noble_brocade', head: 'jade_hairpin', jewel: 'jade_pendant', paint: true },
  marshal: { outfit: 'noble_brocade', armor: 'general_gilded_armor', head: 'hair_knot', battle: 1 },
  master: { outfit: 'daoist_sect_robe', head: 'hair_knot', jewel: 'prayer_beads', battle: 0.35 },
  disciple: { outfit: 'daoist_sect_robe', battle: 0.2 },
  magnate: { outfit: 'merchant_silk', jewel: 'gold_collar' },
  prodigy: { outfit: 'daoist_sect_robe', head: ['hair_knot', 'jade_hairpin'], battle: 0.3 },
  chief: { outfit: 'bandit_rags', armor: 'leather_vest', head: 'bandit_bandana', battle: 1 },
  head: { outfit: 'scholar_robe', head: ['hair_knot', 'none'] },
  innkeeper: { outfit: 'innkeeper_apron' },
  captain: { outfit: 'peasant_tunic', armor: 'lamellar_guard', head: 'guard_helm', battle: 0.8 },
  smith: { outfit: 'innkeeper_apron', head: ['bandit_bandana', 'none'], battle: 0.1, colors: { primary: '#4a4038', trim: '#2a2420' } },
  trader: { outfit: 'traveller_cloak', jewel: 'jade_pendant' },
  healer: { outfit: 'scholar_robe', head: ['hair_knot', 'jade_hairpin'] },
  priest: { outfit: 'daoist_sect_robe', head: 'hair_knot', jewel: 'prayer_beads' },
  scribe: { outfit: 'scholar_robe', head: ['scholar_cap', 'jade_hairpin'] },
  steward: { outfit: 'merchant_silk', head: ['scholar_cap', 'none'], colors: { primary: '#3d5a6e' } },
};
/** What each kind of work wears. */
export const JOB_GARB: Record<string, Garb> = {
  guard: { outfit: 'peasant_tunic', armor: 'lamellar_guard', head: 'guard_helm', battle: 0.5 },
  server: { outfit: 'innkeeper_apron' },
  porter: { outfit: 'peasant_tunic', head: ['bandit_bandana', 'none'], colors: { primary: '#7d8a6a' } },
  farmer: { outfit: 'peasant_tunic', head: 'straw_hat' },
  hand: { outfit: 'peasant_tunic', colors: { primary: '#8c7a9a' } },
  miner: { outfit: 'peasant_tunic', head: 'hood_up', colors: { primary: '#5e5a58' } },
  cutter: { outfit: 'peasant_tunic', armor: 'leather_vest', colors: { primary: '#6e7f5a' } },
  grunt: { outfit: 'bandit_rags', armor: 'leather_vest', battle: 0.45 },
};
const PLAIN: Garb = { outfit: 'peasant_tunic' };

/** A person's lasting portrait seed, from the world's seed and his id (so the same person is the same face in every screen and after every load). */
export const portraitSeed = (worldSeed: number, personId: number | string): number => hash32(worldSeed, personId, 'portrait');

/** How much of a fighting life this person has led (0 none, 1 a war hero): the post, then might and temper. */
export function battleOf(npc: Pick<NpcLook, 'post' | 'job' | 'tags' | 'might'>): number {
  const post = typeof npc.post === 'string' ? npc.post : npc.post?.k, g = (post && POST_GARB[post]) || (npc.job && JOB_GARB[npc.job]) || PLAIN, tags = npc.tags ?? [];
  const b = (g.battle ?? 0) + Math.max(0, (npc.might ?? 0) - 3) * 0.09 + (tags.includes('bloodthirsty') ? 0.25 : 0) + (tags.includes('martial_talent') ? 0.08 : 0);
  return Math.max(0, Math.min(1, b));
}

/** The portrait of a person of the world. Pure: the same person gives the same state, every time. */
export function portraitFromNpc(npc: NpcLook): PortraitState {
  const sex: Sex = npc.sex ? 1 : 0, tags = npc.tags ?? [], eq = npc.equipped ?? {};
  const post = typeof npc.post === 'string' ? npc.post : npc.post?.k;
  const g = (post && POST_GARB[post]) || (npc.job && JOB_GARB[npc.job]) || PLAIN;
  const headOf = (h: Garb['head']): HeadgearId => (h === undefined ? 'none' : typeof h === 'string' ? h : h[sex]);
  let outfitId = g.outfit, armorId: ArmorId = g.armor ?? 'none', headgearId = headOf(g.head), jewelryId: JewelryId = g.jewel ?? 'none';
  const over = new Set<PortraitOverlay>(npc.overlays ?? []);
  // (traits show)
  if (tags.includes('pious') && jewelryId === 'none') jewelryId = 'prayer_beads';
  if (tags.includes('vain') && jewelryId === 'none') jewelryId = 'silver_earrings';
  if (tags.includes('drunkard')) over.add('drunkenFlush');
  // (the paint of the court is a lady's by default: a lord who paints is given it as an overlay)
  if ((g.paint && sex === 1) || (tags.includes('vain') && sex === 1 && (g.outfit === 'merchant_silk' || g.outfit === 'noble_brocade'))) over.add('formalMakeup');
  // (a disguise: the plain clothes of the road, and the paint washed off)
  if (npc.disguised) { outfitId = 'commoner_disguise'; armorId = 'none'; headgearId = 'none'; jewelryId = 'none'; over.add('bareFace'); }
  // (what is really worn wins, slot by slot)
  if (eq.outfitId !== undefined) outfitId = eq.outfitId;
  if (eq.armorId !== undefined) armorId = eq.armorId;
  if (eq.headgearId !== undefined) headgearId = eq.headgearId;
  if (eq.jewelryId !== undefined) jewelryId = eq.jewelryId;
  const colors: OutfitColors = { ...(outfitId === g.outfit ? g.colors ?? {} : {}), ...(npc.factionColor ? { faction: npc.factionColor } : {}), ...(eq.colors ?? {}) };
  const marks = [...(npc.marks ?? rollMarks(npc.seed, sex, battleOf(npc))), ...(npc.moreMarks ?? [])];
  return {
    seed: npc.seed, sex, age: npc.age, marks, outfitId, colors, armorId, headgearId, jewelryId,
    mood: npc.mood ?? 'calm', overlays: [...over],
    ...(npc.dna ? { dna: npc.dna } : {}),
  };
}

/** The same portrait with something changed (a mood for one line of talk, a hat dragged onto the head): a new state, the old one untouched. */
export const withLook = (state: PortraitState, change: Partial<Omit<PortraitState, 'seed' | 'sex'>>): PortraitState => ({ ...state, ...change });
