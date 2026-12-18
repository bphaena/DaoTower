// How your cultivator can look. Pure appearance: nothing here changes how you fight.
// (The robe and boots you wear show on top of this.)

export const HAIR_STYLES = ['Topknot', 'Long', 'Ponytail', 'Short', 'Shaved'] as const;
export const HAIR_COLORS: { name: string; color: number }[] = [
  { name: 'Black', color: 0x1a1420 }, { name: 'Brown', color: 0x5a3a1e }, { name: 'White', color: 0xe8e8f0 }, { name: 'Silver', color: 0x9aa4b8 },
  { name: 'Red', color: 0xb8301e }, { name: 'Blue', color: 0x2a4a9a }, { name: 'Violet', color: 0x7a3ab0 }, { name: 'Jade', color: 0x2a8a5a },
];
export const BAND_COLORS: { name: string; color: number | null }[] = [
  { name: 'Gold', color: 0xffd23e }, { name: 'Red', color: 0xd83a2e }, { name: 'Blue', color: 0x3a8aff }, { name: 'White', color: 0xf2f2f2 },
  { name: 'Black', color: 0x16161c }, { name: 'Jade', color: 0x35d48a }, { name: 'Violet', color: 0xb04dff }, { name: 'None', color: null },
];
export const SKIN_TONES: { name: string; color: number }[] = [
  { name: 'Fair', color: 0xf6d4b4 }, { name: 'Warm', color: 0xf0c8a0 }, { name: 'Tan', color: 0xd8a070 }, { name: 'Brown', color: 0xa86a42 }, { name: 'Dark', color: 0x6a4228 }, { name: 'Pale', color: 0xf4e4dc },
];
// the clothes you start in (shown until you put a robe on)
export const OUTFIT_COLORS: { name: string; color: number; trim: number }[] = [
  { name: 'White and blue', color: 0xf2f2f2, trim: 0x3a8aff }, { name: 'Black and red', color: 0x22202a, trim: 0xd83a2e }, { name: 'Jade', color: 0x2f8a5a, trim: 0xf2f2f2 },
  { name: 'Crimson', color: 0xa82a24, trim: 0xffd23e }, { name: 'Sky', color: 0x6ab0e8, trim: 0xf2f2f2 }, { name: 'Violet', color: 0x6a3a9a, trim: 0xffd23e }, { name: 'Sand', color: 0xc8a878, trim: 0x5a3a1e },
];

export const DEFAULT_LOOK = { hair: 0, hairColor: 0, band: 0, skin: 1, robe: 0 };
export const LOOK_SIZES = { hair: HAIR_STYLES.length, hairColor: HAIR_COLORS.length, band: BAND_COLORS.length, skin: SKIN_TONES.length, robe: OUTFIT_COLORS.length };
