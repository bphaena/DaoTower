// D10 — your house in the overworld, and what you can put in it. Every price is a tuning knob.

export interface FurnitureDef {
  id: string;
  name: string;
  price: number; // gems, paid when you place it
  solid: boolean; // true = you walk around it; false = you walk over it (rugs)
  rest?: boolean; // you can sleep on it
  tall?: boolean; // drawn two tiles high
  /** What it is for (Phase 2, piece 4; the owner: furniture "feels useless"). The rules are src/sim/farming.ts and src/sim/rest.ts; a piece with none is decoration. */
  use?: 'stove' | 'larder' | 'rack' | 'incense' | 'planter';
  about?: string; // its use, in a few words (the list you choose from, and its own screen)
}

const list: FurnitureDef[] = [
  { id: 'bed', name: 'Bed', price: 150, solid: true, rest: true, about: 'sleep to heal and wake rested' },
  { id: 'stove', name: 'Stove', price: 120, solid: true, use: 'stove', about: 'bake bread, make sandwiches' },
  { id: 'larder', name: 'Larder', price: 90, solid: true, tall: true, use: 'larder', about: 'keeps food out of your pack' },
  { id: 'planter', name: 'Planter', price: 80, solid: true, use: 'planter', about: 'one plot indoors, also in winter' },
  { id: 'table', name: 'Tea table', price: 60, solid: true },
  { id: 'cushion', name: 'Cushion', price: 20, solid: false },
  { id: 'rug', name: 'Rug', price: 40, solid: false },
  { id: 'plant', name: 'Potted bamboo', price: 30, solid: true, tall: true },
  { id: 'lantern', name: 'Paper lantern', price: 45, solid: true, tall: true },
  { id: 'shelf', name: 'Bookshelf', price: 90, solid: true, tall: true },
  { id: 'rack', name: 'Weapon rack', price: 110, solid: true, tall: true, use: 'rack', about: 'two more places in your Storage' },
  { id: 'incense', name: 'Incense burner', price: 70, solid: true, use: 'incense', about: 'rest lasts twice as long' },
  { id: 'screen', name: 'Painted screen', price: 130, solid: true, tall: true },
];
export const FURNITURE: Record<string, FurnitureDef> = Object.fromEntries(list.map((f) => [f.id, f]));
export const FURNITURE_IDS = list.map((f) => f.id);

export const HOUSE = {
  refund: 0.5, // share of the price you get back for taking a piece away
  maxPieces: 60,
};
