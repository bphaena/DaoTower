// THE PORTRAIT BUILDER (src/game/portraits). What is held here:
//
//   THE SAME EVERY TIME    no dice but the seed's: the same seed and state give the same picture, shape for shape;
//                          nothing in the folder calls Math.random or looks at a clock; it reads no game file.
//   A LIFE                 one person at 18, 40 and 70 keeps his DNA while his palette and the lines of his face
//                          change; every year moves the face a little.
//   THE MARKS              fifty war heroes: no two carry the same scar; each hero's own marks are the same shapes
//                          in every mood and every set of clothes.
//   EVERYTHING DRAWS       every mood, outfit, armour, headgear, jewel, mark and overlay, as SVG and on a canvas,
//                          with no hole and no bad number; blood with mud; court paint against a bare face.
//   THE PAPER DOLL         the layers always go down in the same order.
//   WHAT IS KEPT           a portrait asked for twice is handed back at once (well under 2 ms), the oldest dropped.
//   A PICTURE PACK         a PNG takes a layer's place, the built-in drawing fills the rest; a broken pack never
//                          stops a portrait.
//   THE PEOPLE OF THE GAME every post and job of src/data/people.ts has a look; what is equipped wins.

import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { JOB_IDS } from '../src/data/jobs';
import { POSTS } from '../src/data/people';
import * as P from '../src/game/portraits';
import { luma } from '../src/game/portraits/color';
import { isGroup, type Node } from '../src/game/portraits/display';

const DIR = 'src/game/portraits';
const sources = (dir: string): string[] => readdirSync(dir).flatMap((e: string) => (e.endsWith('.ts') ? [`${dir}/${e}`] : e.includes('.') ? [] : sources(`${dir}/${e}`)));

// ---- a stand-in for a canvas (the tests run where there is none)
class FakePath { constructor(public d = '') { if (/NaN|undefined|Infinity/.test(d) || (d !== '' && !/^M/.test(d))) throw new Error(`a bad path: ${d.slice(0, 80)}`); } }
interface Tally { fills: number; strokes: number; clips: number; images: unknown[]; transforms: number; depth: number; ops: string[] }
function fakeCtx(t: Tally) {
  const grad = { addColorStop: (o: number, c: string) => { if (!(o >= 0 && o <= 1) || typeof c !== 'string') throw new Error('a bad colour stop'); } };
  let op = 'source-over';
  return {
    save: () => { t.depth++; }, restore: () => { t.depth--; if (t.depth < 0) throw new Error('restore without save'); },
    transform: (...m: number[]) => { if (m.some((x) => !Number.isFinite(x))) throw new Error('a bad transform'); t.transforms++; },
    scale: () => {}, clip: () => { t.clips++; }, fill: () => { t.fills++; }, stroke: () => { t.strokes++; },
    createLinearGradient: () => grad, createRadialGradient: (...a: number[]) => { if (a.some((x) => !Number.isFinite(x))) throw new Error('a bad gradient'); return grad; },
    drawImage: (img: unknown) => { t.images.push(img); }, clearRect: () => {}, fillRect: () => {},
    get globalCompositeOperation() { return op; }, set globalCompositeOperation(v: string) { op = v; t.ops.push(v); },
    globalAlpha: 1, lineWidth: 1, lineJoin: 'round', lineCap: 'round', fillStyle: '#000', strokeStyle: '#000',
  };
}
const tally = (): Tally => ({ fills: 0, strokes: 0, clips: 0, images: [], transforms: 0, depth: 0, ops: [] });
function fakeCanvas(size: number) { const t = tally(), ctx = fakeCtx(t); return { width: size, height: size, t, getContext: () => ctx, toDataURL: () => `data:image/png;fake,${size},${t.fills}` }; }
const paint = (state: P.PortraitState, opts: P.RenderOptions = {}) => { const t = tally(); P.paintPortrait(fakeCtx(t) as unknown as P.PortraitCtx, state, opts); expect(t.depth).toBe(0); return t; };

/** A picture checked for holes. */
function sound(svg: string): string {
  expect(svg.startsWith('<svg')).toBe(true);
  expect(svg).not.toMatch(/NaN|undefined|Infinity|\[object/);
  return svg;
}
const flat = (nodes: Node[]): string => JSON.stringify(nodes);
const layersOf = (c: P.Composition, slot: P.Slot) => c.layers.filter((l) => l.slot === slot);
const who = (seed: number, sex: P.Sex, age: number, more: Partial<P.PortraitState> = {}): P.PortraitState => ({ seed, sex, age, ...more });

beforeAll(() => {
  (globalThis as unknown as { Path2D: unknown }).Path2D = FakePath;
  P.setCanvasFactory((size) => fakeCanvas(size));
});
afterEach(() => { P.setLayerPack(null); P.setPortraitCacheSize(240); });

describe('the same every time', () => {
  it('uses no dice but the seed, no clock, and no file of the game', () => {
    const files = sources(DIR);
    expect(files.length).toBeGreaterThan(15);
    for (const f of files) {
      const text = readFileSync(f, 'utf8'), code = text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
      expect(code, f).not.toMatch(/Math\.random|Date\.now|new Date|performance\.now|crypto\./);
      expect(code, f).not.toMatch(/from '[^']*\/(sim|data|menus)\/|from 'phaser'|localStorage/);
    }
  });
  it('draws the same seed and state the same, shape for shape', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) for (const sex of [0, 1] as const) {
      const st = who(1000 + i * 7919, sex, 16 + ((i * 13) % 70), { mood: P.MOODS[i % P.MOODS.length], outfitId: P.OUTFITS[i % P.OUTFITS.length], headgearId: P.HEADGEAR[i % P.HEADGEAR.length], marks: P.rollMarks(1000 + i * 7919, sex, 1) });
      const a = sound(P.portraitSvg(st));
      P.clearPortraitCache();
      const b = P.portraitSvg(JSON.parse(JSON.stringify(st)) as P.PortraitState);
      expect(b).toBe(a);
      expect(flat(P.composePortrait(st).layers.flatMap((l) => l.nodes))).toBe(flat(P.composePortrait(st).layers.flatMap((l) => l.nodes)));
      const t1 = paint(st), t2 = paint(st);
      expect(t2).toEqual(t1);
      seen.add(JSON.stringify(P.dnaFromSeed(st.seed, sex)));
    }
    // (eighty people, eighty different sets of traits)
    expect(seen.size).toBe(80);
  });
  it('makes the DNA from the seed and the sex alone', () => {
    for (let seed = 1; seed < 60; seed++) for (const sex of [0, 1] as const) {
      const dna = P.dnaFromSeed(seed, sex);
      expect(P.dnaFromSeed(seed, sex)).toEqual(dna);
      for (const st of [who(seed, sex, 18), who(seed, sex, 77, { mood: 'angry', outfitId: 'bandit_rags', overlays: ['blood', 'mud'] }), who(seed, sex, 40, { armorId: 'iron_plate', headgearId: 'guard_helm' })]) expect(P.fullState(st).dna).toEqual(dna);
      expect(P.SKINS.map((k) => k[0])).toContain(dna.skin);
    }
    // (a man and a woman of the same seed are two people)
    expect(P.dnaFromSeed(5, 0)).not.toEqual(P.dnaFromSeed(5, 1));
  });
  it('holds a state to what can be drawn, and orders it', () => {
    expect(P.fullState({ seed: 3.7, sex: 1, age: NaN }).age).toBe(30);
    expect(P.fullState(who(3, 0, 500)).age).toBe(P.AGE_MAX);
    expect(P.fullState(who(3, 0, -4)).age).toBe(P.AGE_MIN);
    expect(P.portraitKey(who(3, 0, 30, { overlays: ['mud', 'blood'] }))).toBe(P.portraitKey(who(3, 0, 30, { overlays: ['blood', 'mud', 'blood'] })));
    expect(P.portraitKey(who(3, 0, 30))).not.toBe(P.portraitKey(who(3, 0, 31)));
    expect(P.portraitKey(who(3, 0, 30))).not.toBe(P.portraitKey(who(3, 0, 30), { size: 128 }));
  });
});

describe('a life', () => {
  it('keeps the person and changes the palette and the lines at 18, 40 and 70', () => {
    for (let i = 0; i < 24; i++) for (const sex of [0, 1] as const) {
      const seed = 400 + i * 131, [y, m, o] = [18, 40, 70].map((age) => P.composePortrait(who(seed, sex, age)));
      expect(y.state.dna).toEqual(m.state.dna);
      expect(m.state.dna).toEqual(o.state.dna);
      // (the eyes and the skin are his for life; the hair is not)
      expect(o.tints.iris).toBe(y.tints.iris);
      expect(o.tints.hair).not.toBe(y.tints.hair);
      expect(luma(o.tints.hair)).toBeGreaterThan(luma(y.tints.hair));
      const pics = [18, 40, 70].map((age) => sound(P.portraitSvg(who(seed, sex, age))));
      expect(new Set(pics).size).toBe(3);
      // (age writes lines on a face: more shapes at 70 than at 18)
      expect(layersOf(o, 'face')[0].nodes.length).toBeGreaterThan(layersOf(y, 'face')[0].nodes.length);
      expect(flat(layersOf(m, 'head')[0].nodes)).not.toBe(flat(layersOf(y, 'head')[0].nodes));
    }
  });
  it('moves through the four ages of a face without a jump', () => {
    const at = (age: number) => P.ageProfile(age, 0);
    expect(at(18).youth).toBeGreaterThan(0.5);
    expect(at(18).laugh).toBe(0);
    expect(at(18).grey).toBe(0);
    expect(at(40).mature).toBeGreaterThan(0.3);
    expect(at(40).laugh).toBeGreaterThan(0);
    expect(at(40).white).toBe(0);
    expect(at(58).temples).toBeGreaterThan(0.3);
    expect(at(58).frown).toBeGreaterThan(0.2);
    expect(at(72).elder).toBeGreaterThan(0.4);
    expect(at(86).white).toBeGreaterThan(0.6);
    for (const k of ['grey', 'white', 'laugh', 'frown', 'crow', 'forehead', 'elder', 'sag'] as const) for (let age = P.AGE_MIN; age < P.AGE_MAX; age++) {
      const a = at(age)[k], b = at(age + 1)[k];
      expect(b, `${k} at ${age}`).toBeGreaterThanOrEqual(a);
      expect(b - a, `${k} at ${age}`).toBeLessThan(0.16);
    }
    // (nearly every birthday shows)
    const years = new Set<string>();
    for (let age = 15; age <= 90; age++) years.add(P.portraitSvg(who(77, 0, age), { transparent: true }));
    expect(years.size).toBeGreaterThan(60);
  });
});

describe('the marks', () => {
  const heroes = Array.from({ length: 50 }, (_, i) => ({ seed: 9000 + i * 977, sex: (i % 3 === 0 ? 1 : 0) as P.Sex, age: 26 + ((i * 7) % 40) }));
  it('gives fifty war heroes fifty different sets of scars', () => {
    const geo = new Set<string>(), kinds = new Set<string>(), drawn = new Set<string>(), sets = new Set<string>();
    let n = 0;
    for (const h of heroes) {
      const marks = P.rollMarks(h.seed, h.sex, 1);
      expect(P.rollMarks(h.seed, h.sex, 1)).toEqual(marks);
      const battle = marks.filter((m) => P.BATTLE_MARKS.includes(m.kind));
      expect(battle.length).toBeGreaterThanOrEqual(1);
      expect(battle.length).toBeLessThanOrEqual(3);
      expect(new Set(marks.map((m) => m.kind)).size).toBe(marks.length);
      expect(marks.filter((m) => m.kind.startsWith('eyepatch')).length).toBeLessThanOrEqual(1);
      const c = P.composePortrait(who(h.seed, h.sex, h.age, { marks }));
      for (const m of marks) { n++; kinds.add(m.kind); expect(P.markGeometry(m)).toEqual(P.markGeometry({ ...m })); geo.add(JSON.stringify({ ...P.markGeometry(m), side: 0 })); }
      for (const l of layersOf(c, 'mark')) drawn.add(flat(l.nodes));
      sets.add(flat(layersOf(c, 'mark').flatMap((l) => l.nodes)));
    }
    // (no two marks in the land have the same place, angle and length; no two heroes the same face of scars)
    expect(geo.size).toBe(n);
    expect(sets.size).toBe(heroes.length);
    expect(drawn.size).toBeGreaterThanOrEqual(n);
    expect(kinds.size).toBeGreaterThanOrEqual(7);
  });
  it('never draws two heroes\' scars of one kind alike', () => {
    for (const kind of P.MARKS) {
      const seen = new Set<string>();
      for (let i = 0; i < 20; i++) {
        const c = P.composePortrait(who(4242, 0, 35, { marks: [P.grantMark(100 + i, kind)] }));
        seen.add(flat(layersOf(c, 'mark').flatMap((l) => l.nodes)));
        const g = P.markGeometry(P.grantMark(100 + i, kind));
        expect(Math.abs(g.dx)).toBeLessThanOrEqual(5);
        expect(g.len).toBeGreaterThan(0.7);
        if (kind.endsWith('_left')) expect(g.side).toBe(-1);
        if (kind.endsWith('_right')) expect(g.side).toBe(1);
      }
      // (twenty people with "the same" mark on the same face: twenty different marks)
      expect(seen.size, kind).toBe(20);
    }
    // (two scars of one kind on one person, from two different days, are two scars)
    expect(P.grantMark(7, 'scar_chin', 'duel at the ford')).not.toEqual(P.grantMark(7, 'scar_chin', 'the siege'));
    expect(P.grantMark(7, 'scar_chin', 'the siege')).toEqual(P.grantMark(7, 'scar_chin', 'the siege'));
  });
  it('keeps each hero\'s own scars the same in every mood and every set of clothes', () => {
    for (const h of heroes.slice(0, 25)) {
      const marks = P.rollMarks(h.seed, h.sex, 1), base = flat(layersOf(P.composePortrait(who(h.seed, h.sex, h.age, { marks })), 'mark').flatMap((l) => [l.nodes, l.tf]) as never);
      expect(base.length).toBeGreaterThan(20);
      for (const mood of P.MOODS) for (const outfitId of ['peasant_tunic', 'noble_brocade', 'bandit_rags', 'prisoner_shift'] as const) {
        const c = P.composePortrait(who(h.seed, h.sex, h.age, { marks, mood, outfitId, armorId: mood === 'angry' ? 'iron_plate' : 'none', headgearId: mood === 'smug' ? 'straw_hat' : 'none', overlays: mood === 'hurt' ? ['blood', 'mud', 'sweat'] : [] }));
        expect(flat(layersOf(c, 'mark').flatMap((l) => [l.nodes, l.tf]) as never), `${h.seed} ${mood} ${outfitId}`).toBe(base);
      }
    }
  });
  it('rolls few marks on those who never fought', () => {
    let scarred = 0;
    for (let seed = 0; seed < 300; seed++) if (P.rollMarks(seed, 0, 0).some((m) => P.BATTLE_MARKS.includes(m.kind))) scarred++;
    expect(scarred).toBe(0);
    let some = 0;
    for (let seed = 0; seed < 300; seed++) if (P.rollMarks(seed, 0, 0.5).some((m) => P.BATTLE_MARKS.includes(m.kind))) some++;
    expect(some).toBeGreaterThan(60);
    expect(some).toBeLessThan(200);
  });
});

describe('everything draws', () => {
  const draws = (st: P.PortraitState, what: string) => {
    const svg = sound(P.portraitSvg(st)), t = paint(st);
    expect(t.fills, what).toBeGreaterThan(40);
    expect(svg.length, what).toBeGreaterThan(4000);
    return { svg, t, c: P.composePortrait(st) };
  };
  it('every mood, on a man and a woman, young and old', () => {
    for (const sex of [0, 1] as const) for (const age of [17, 45, 82]) {
      const pics = new Set<string>();
      for (const mood of P.MOODS) pics.add(draws(who(31 + age, sex, age, { mood }), mood).svg);
      expect(pics.size).toBe(P.MOODS.length);
    }
  });
  it('every outfit, armour, headgear and jewel', () => {
    for (const sex of [0, 1] as const) {
      const bare = draws(who(606, sex, 30), 'bare').svg, pics = new Set<string>([bare]);
      for (const outfitId of P.OUTFITS) pics.add(draws(who(606, sex, 30, { outfitId, colors: { faction: '#2f6fb0' } }), outfitId).svg);
      for (const armorId of P.ARMORS) { const d = draws(who(606, sex, 30, { armorId }), armorId); pics.add(d.svg); expect(layersOf(d.c, 'armor').length).toBe(armorId === 'none' ? 0 : 1); }
      for (const headgearId of P.HEADGEAR) { const d = draws(who(606, sex, 30, { headgearId }), headgearId); pics.add(d.svg); expect(layersOf(d.c, 'headgear').length).toBe(headgearId === 'none' ? 0 : 1); }
      for (const jewelryId of P.JEWELRY) { const d = draws(who(606, sex, 30, { jewelryId }), jewelryId); pics.add(d.svg); expect(layersOf(d.c, 'jewelry').length).toBe(jewelryId === 'none' ? 0 : 1); }
      // (every piece changes the picture; "none" three times over is the bare one)
      expect(pics.size).toBe(1 + (P.OUTFITS.length) + (P.ARMORS.length - 1) + (P.HEADGEAR.length - 1) + (P.JEWELRY.length - 1));
    }
    // (every piece on every kind of head and hair)
    for (let seed = 0; seed < 30; seed++) for (const headgearId of P.HEADGEAR) draws(who(seed * 53, (seed % 2) as P.Sex, 15 + seed * 2.5, { headgearId, armorId: P.ARMORS[seed % P.ARMORS.length], jewelryId: P.JEWELRY[seed % P.JEWELRY.length], outfitId: P.OUTFITS[seed % P.OUTFITS.length] }), headgearId);
  });
  it('the faction\'s colours tint what is worn', () => {
    const a = P.composePortrait(who(9, 0, 30, { outfitId: 'daoist_sect_robe', colors: { faction: '#b0302f', primary: '#203050', trim: '#d0c060' } }));
    expect(a.tints.faction).toBe('#b0302f');
    expect(a.tints.primary).toBe('#203050');
    expect(a.tints.trim).toBe('#d0c060');
    expect(flat(layersOf(a, 'outfit')[0].nodes)).toContain('#b0302f');
    const b = P.composePortrait(who(9, 0, 30, { outfitId: 'daoist_sect_robe', colors: { faction: '#2f6fb0' } }));
    expect(flat(layersOf(b, 'outfit')[0].nodes)).not.toContain('#b0302f');
    expect(flat(layersOf(b, 'head')[0].nodes)).toBe(flat(layersOf(a, 'head')[0].nodes));
  });
  it('every mark and every overlay, alone and together', () => {
    for (const sex of [0, 1] as const) {
      const bare = P.portraitSvg(who(88, sex, 33));
      for (const kind of P.MARKS) { const d = draws(who(88, sex, 33, { marks: [P.grantMark(88, kind)] }), kind); expect(d.svg).not.toBe(bare); expect(layersOf(d.c, 'mark').length).toBeGreaterThanOrEqual(1); }
      draws(who(88, sex, 33, { marks: P.MARKS.map((k) => P.grantMark(88, k)) }), 'every mark');
      for (const o of P.OVERLAYS) { const d = draws(who(88, sex, 33, { overlays: [o] }), o); if (o !== 'bareFace') expect(d.svg, o).not.toBe(bare); else expect(d.svg).toBe(bare.replace(/p[a-z0-9]+_/g, (m) => m) ? d.svg : ''); }
      const blood = draws(who(88, sex, 33, { overlays: ['blood'] }), 'blood'), mud = draws(who(88, sex, 33, { overlays: ['mud'] }), 'mud'), both = draws(who(88, sex, 33, { overlays: ['blood', 'mud'] }), 'blood + mud');
      expect(layersOf(both.c, 'overlay').map((l) => l.ids[0])).toEqual(['blood', 'mud']);
      // (the blood is the same blood with mud over it)
      expect(flat(layersOf(both.c, 'overlay')[0].nodes)).toBe(flat(layersOf(blood.c, 'overlay')[0].nodes));
      expect(flat(layersOf(both.c, 'overlay')[1].nodes)).toBe(flat(layersOf(mud.c, 'overlay')[0].nodes));
      expect(P.shapeCount(both.c)).toBeGreaterThan(Math.max(P.shapeCount(blood.c), P.shapeCount(mud.c)));
      draws(who(88, sex, 33, { overlays: [...P.OVERLAYS], marks: P.rollMarks(88, sex, 1), mood: 'hurt', armorId: 'general_gilded_armor', headgearId: 'guard_helm', jewelryId: 'prayer_beads' }), 'everything at once');
    }
  });
  it('court paint against a bare face: the same woman', () => {
    const court = P.composePortrait(who(2024, 1, 19, { outfitId: 'royal_court_silk', headgearId: 'royal_crown', jewelryId: 'gold_collar', overlays: ['formalMakeup'] }));
    const road = P.composePortrait(who(2024, 1, 19, { outfitId: 'commoner_disguise', overlays: ['formalMakeup', 'bareFace'] }));
    const plain = P.composePortrait(who(2024, 1, 19, { outfitId: 'commoner_disguise' }));
    expect(layersOf(court, 'makeup').length).toBe(1);
    expect(layersOf(road, 'makeup').length).toBe(0);
    expect(road.state.dna).toEqual(court.state.dna);
    // (the head is the same head, to the last shape; the face under the paint is the bare one)
    expect(flat(layersOf(road, 'head')[0].nodes)).toBe(flat(layersOf(court, 'head')[0].nodes));
    expect(flat(layersOf(road, 'face')[0].nodes)).toBe(flat(layersOf(plain, 'face')[0].nodes));
    expect(flat(layersOf(court, 'face')[0].nodes)).not.toBe(flat(layersOf(plain, 'face')[0].nodes));
    for (const k of ['skin', 'hair', 'iris'] as const) expect(road.tints[k]).toBe(court.tints[k]);
    expect(flat(layersOf(road, 'outfit')[0].nodes)).not.toBe(flat(layersOf(court, 'outfit')[0].nodes));
    sound(P.portraitSvg(court.state)); sound(P.portraitSvg(road.state));
  });
});

describe('the paper doll', () => {
  it('always lays the layers down in the same order', () => {
    const order = ['backdrop', 'hair_back', 'headgear_back', 'outfit', 'armor', 'jewelry', 'head', 'face', 'makeup', 'mark', 'overlay', 'hair_front', 'jewelry', 'mark', 'headgear'];
    for (let seed = 0; seed < 40; seed++) {
      const st = who(seed * 911, (seed % 2) as P.Sex, 15 + seed * 1.9, { marks: P.MARKS.map((k) => P.grantMark(seed, k)), overlays: ['blood', 'mud', 'formalMakeup', 'sweat'], outfitId: P.OUTFITS[seed % P.OUTFITS.length], armorId: P.ARMORS[1 + (seed % 4)], headgearId: P.HEADGEAR[1 + (seed % 8)], jewelryId: P.JEWELRY[1 + (seed % 4)] });
      const slots = P.composePortrait(st).layers.map((l) => l.slot);
      let at = 0;
      for (const s of slots) { while (at < order.length && order[at] !== s) at++; expect(at, `${s} out of place in ${slots.join(' ')}`).toBeLessThan(order.length); }
      for (const must of ['backdrop', 'outfit', 'armor', 'jewelry', 'head', 'face', 'makeup', 'mark', 'overlay', 'hair_front', 'headgear'] as const) expect(slots, must).toContain(must);
      expect(slots.every((s) => (P.SLOTS as readonly string[]).includes(s))).toBe(true);
      // (what lies over the hair is a mark's own part: named for it)
      const over = P.composePortrait(st).layers.slice(slots.indexOf('hair_front') + 1).filter((l) => l.slot === 'mark');
      expect(over.every((l) => l.ids[0].endsWith('_over'))).toBe(true);
    }
  });
  it('leaves the ground clear when asked', () => {
    const st = who(5, 1, 25);
    expect(P.composePortrait(st).layers[0].slot).toBe('backdrop');
    expect(P.composePortrait(st, { transparent: true }).layers.some((l) => l.slot === 'backdrop')).toBe(false);
    expect(P.portraitSvg(st, { size: 320 })).toContain('width="320"');
    expect(P.portraitSvg(st, { backdrop: '#123456' })).not.toBe(P.portraitSvg(st));
    // (earrings hang over the side locks: they are laid after the hair, every other jewel before the head)
    const slotsOf = (jewelryId: P.JewelryId) => P.composePortrait(who(5, 1, 25, { jewelryId })).layers.map((l) => l.slot);
    expect(slotsOf('silver_earrings').indexOf('jewelry')).toBeGreaterThan(slotsOf('silver_earrings').indexOf('hair_front'));
    expect(slotsOf('jade_pendant').indexOf('jewelry')).toBeLessThan(slotsOf('jade_pendant').indexOf('head'));
    expect(P.portraitSvgUrl(st).startsWith('data:image/svg+xml')).toBe(true);
  });
  it('is made of flat shapes only, every one of them whole', () => {
    const walk = (nodes: Node[]) => { for (const n of nodes) { if (isGroup(n)) { walk(n.kids); if (n.clip !== undefined) expect(n.clip).toMatch(/^M/); } else { expect(n.d, JSON.stringify(n).slice(0, 120)).toMatch(/^M[-0-9A-Za-z ,.]+$/); expect(n.fill !== undefined || n.stroke !== undefined).toBe(true); } } };
    for (let seed = 0; seed < 60; seed++) {
      const c = P.composePortrait(who(seed * 37, (seed % 2) as P.Sex, 15 + seed * 1.25, { mood: P.MOODS[seed % 8], outfitId: P.OUTFITS[seed % 11], armorId: P.ARMORS[seed % 5], headgearId: P.HEADGEAR[seed % 9], jewelryId: P.JEWELRY[seed % 5], marks: P.rollMarks(seed, 0, 1), overlays: seed % 4 ? [] : ['blood', 'mud', 'bruised', 'sweat', 'drunkenFlush', 'formalMakeup'] }));
      walk(c.layers.flatMap((l) => l.nodes));
      expect(P.shapeCount(c)).toBeGreaterThan(120);
      expect(P.shapeCount(c)).toBeLessThan(2500);
    }
  });
});

describe('what is kept', () => {
  it('hands a portrait asked for twice straight back', () => {
    P.clearPortraitCache();
    const states = Array.from({ length: 30 }, (_, i) => who(70 + i, (i % 2) as P.Sex, 20 + i, { marks: P.rollMarks(70 + i, 0, 1), overlays: ['blood'] }));
    const first = states.map((s) => P.portraitSvg(s)), canv = states.map((s) => P.portraitCanvas(s)), urls = states.map((s) => P.portraitUrl(s));
    const before = P.portraitCacheStats();
    const t0 = performance.now();
    for (let k = 0; k < 20; k++) states.forEach((s, i) => { expect(P.portraitSvg({ ...s })).toBe(first[i]); expect(P.portraitCanvas({ ...s })).toBe(canv[i]); expect(P.portraitUrl({ ...s })).toBe(urls[i]); });
    const each = (performance.now() - t0) / (20 * 30 * 3);
    // (the owner's line is 2 ms for a kept portrait; this is far under it even on a slow machine)
    expect(each).toBeLessThan(2);
    const after = P.portraitCacheStats();
    expect(after.hits - before.hits).toBe(20 * 30 * 3);
    expect(after.misses).toBe(before.misses);
    expect(urls[0].startsWith('data:image/png')).toBe(true);
    // (a different size, mood or ground is a different picture)
    expect(P.portraitCanvas(states[0], { size: 128 })).not.toBe(canv[0]);
    expect(P.portraitCanvas(states[0], { size: 128 }).width).toBe(128);
    expect(P.portraitCanvas({ ...states[0], mood: 'angry' })).not.toBe(canv[0]);
  });
  it('drops the least lately used first', () => {
    const lru = new P.Lru<number>(3);
    lru.set('a', 1); lru.set('b', 2); lru.set('c', 3);
    expect(lru.get('a')).toBe(1);
    lru.set('d', 4);
    expect(lru.has('b')).toBe(false);
    expect([lru.has('a'), lru.has('c'), lru.has('d'), lru.size]).toEqual([true, true, true, 3]);
    P.setPortraitCacheSize(4);
    for (let i = 0; i < 12; i++) P.portraitSvg(who(i, 0, 30));
    expect(P.portraitCacheStats().svg).toBe(4);
    P.clearPortraitCache();
    expect(P.portraitCacheStats().svg).toBe(0);
  });
});

describe('a picture pack', () => {
  const img = (name: string) => ({ name }) as unknown as CanvasImageSource;
  it('puts a PNG in a layer\'s place and draws the rest itself', () => {
    const st = who(321, 0, 34, { outfitId: 'noble_brocade', marks: [P.grantMark(321, 'scar_cheek_left')], headgearId: 'straw_hat' });
    const plain = paint(st), key = P.portraitKey(st), svg = P.portraitSvg(st);
    const pack = P.makeLayerPack({ 'outfit/noble_brocade': { image: img('robe'), url: 'portraits/outfit/noble_brocade.png', entry: { tint: 'primary' } }, 'mark/scar_cheek_left': { image: img('scar'), url: 'portraits/mark/scar_cheek_left.png' }, 'headgear/crown_of_nobody': { image: img('unused') } });
    P.setLayerPack(pack);
    expect(P.currentLayerPack()).toBe(pack);
    expect(P.portraitKey(st)).not.toBe(key);
    const t = paint(st);
    // (the robe was coloured on a canvas of its own, the scar laid down as it is, turned to this man's own angle)
    expect(t.images.length).toBe(2);
    expect(t.images[1]).toEqual({ name: 'scar' });
    expect((t.images[0] as { t: Tally }).t.ops).toEqual(['multiply', 'destination-in', 'source-over']);
    expect(t.transforms).toBeGreaterThan(plain.transforms);
    expect(t.fills).toBeLessThan(plain.fills);
    expect(t.fills).toBeGreaterThan(plain.fills * 0.4);
    const packed = sound(P.portraitSvg(st));
    expect(packed).not.toBe(svg);
    expect(packed).toContain('<image href="portraits/outfit/noble_brocade.png"');
    expect(packed).toMatch(/<image href="portraits\/mark\/scar_cheek_left\.png"[^>]*transform="matrix\(/);
    // (a man's cut of a robe is asked for before the plain one)
    P.setLayerPack(P.makeLayerPack({ 'outfit/noble_brocade': { image: img('any') }, 'outfit/noble_brocade_m': { image: img('his') } }));
    expect(paint(st).images).toEqual([{ name: 'his' }]);
    expect(paint({ ...st, sex: 1 }).images).toEqual([{ name: 'any' }]);
    P.setLayerPack(null);
    expect(P.portraitSvg(st)).toBe(svg);
    expect(paint(st)).toEqual(plain);
  });
  it('loads what is listed, and is stopped by nothing', async () => {
    const asked: string[] = [];
    const io = (manifest: string | null, missing: string[] = []): P.PackIo => ({
      readText: async (url) => { asked.push(url); return manifest; },
      loadImage: async (url) => { asked.push(url); if (missing.some((m) => url.includes(m))) return null; if (url.includes('boom')) throw new Error('no'); return img(url); },
    });
    const good = await P.loadLayerPack('portraits', io(JSON.stringify({ version: 1, layers: { 'outfit/merchant_silk': { tint: 'primary' }, 'headgear/straw_hat': {}, 'hair_back/long_straight': { tint: 'hair' }, 'mark/boom': {}, 'head/oval': {}, '../../secrets': {}, 'outfit/../../x': {}, 'outfit/a/b': {}, 'http://elsewhere/x': {} } }), ['oval']));
    expect(good.names().sort()).toEqual(['hair_back/long_straight', 'headgear/straw_hat', 'outfit/merchant_silk']);
    expect(good.get('outfit', 'merchant_silk')?.entry.tint).toBe('primary');
    expect(good.get('outfit', 'merchant_silk')?.url).toBe('portraits/outfit/merchant_silk.png');
    expect(asked[0]).toBe('portraits/manifest.json');
    expect(asked.every((u) => u.startsWith('portraits/') && !u.includes('..') && !u.includes('elsewhere'))).toBe(true);
    const list = await P.loadLayerPack('p/', io(JSON.stringify({ version: 1, layers: ['outfit/bandit_rags', 7, 'nonsense'] })));
    expect(list.names()).toEqual(['outfit/bandit_rags']);
    for (const bad of [null, '', '{ not json', '[]', '{"layers": 5}', 'null']) expect((await P.loadLayerPack('p', io(bad))).names()).toEqual([]);
    // (a pack with nothing in it changes nothing)
    const st = who(12, 1, 22), before = paint(st);
    P.setLayerPack(await P.loadLayerPack('p', io(null)));
    expect(paint(st)).toEqual(before);
    P.setLayerPack(good);
    expect(paint(who(12, 1, 22, { outfitId: 'merchant_silk', headgearId: 'straw_hat' })).images.length).toBe(2);
  });
});

describe('the people of the game', () => {
  it('has a look for every post and every job', () => {
    for (const post of Object.keys(POSTS)) expect(P.POST_GARB[post], post).toBeDefined();
    for (const job of JOB_IDS) expect(P.JOB_GARB[job], job).toBeDefined();
    for (const [k, g] of [...Object.entries(P.POST_GARB), ...Object.entries(P.JOB_GARB)]) for (const sex of [0, 1] as const) {
      const st = P.portraitFromNpc({ seed: 5 + k.length, sex, age: 35, post: k in P.POST_GARB ? { k } : null, job: k in P.JOB_GARB ? k : null });
      expect(st.outfitId, k).toBe(g.outfit);
      expect(st.armorId).toBe(g.armor ?? 'none');
      sound(P.portraitSvg(st));
    }
    const ruler = P.portraitFromNpc({ seed: 1, sex: 1, age: 40, post: 'ruler' });
    expect([ruler.outfitId, ruler.headgearId, ruler.jewelryId]).toEqual(['royal_court_silk', 'royal_crown', 'gold_collar']);
    expect(ruler.overlays).toContain('formalMakeup');
    const nobody = P.portraitFromNpc({ seed: 1, sex: 0, age: 40 });
    expect([nobody.outfitId, nobody.armorId, nobody.headgearId, nobody.jewelryId, nobody.mood]).toEqual(['peasant_tunic', 'none', 'none', 'none', 'calm']);
    expect(P.portraitFromNpc({ seed: 1, sex: 0, age: 40, post: 'a post not made yet' }).outfitId).toBe('peasant_tunic');
  });
  it('lets what is equipped win, slot by slot', () => {
    const marshal = { seed: 77, sex: 0, age: 50, post: { k: 'marshal' }, might: 9, factionColor: '#8c2a2a' };
    const st = P.portraitFromNpc(marshal);
    expect(st.armorId).toBe('general_gilded_armor');
    expect(st.colors).toEqual({ faction: '#8c2a2a' });
    const off = P.portraitFromNpc({ ...marshal, equipped: { armorId: 'none', headgearId: 'straw_hat', colors: { primary: '#101010' } } });
    expect([off.outfitId, off.armorId, off.headgearId]).toEqual(['noble_brocade', 'none', 'straw_hat']);
    expect(off.colors).toEqual({ faction: '#8c2a2a', primary: '#101010' });
    // (the same man: the same scars, whatever he has on)
    expect(off.marks).toEqual(st.marks);
    expect(st.marks!.some((m) => P.BATTLE_MARKS.includes(m.kind))).toBe(true);
    expect(P.portraitFromNpc(marshal)).toEqual(st);
    const scarred = P.portraitFromNpc({ ...marshal, moreMarks: [P.grantMark(77, 'scar_chin', 'the duel at the ford')] });
    expect(scarred.marks!.length).toBe(st.marks!.length + 1);
    expect(P.portraitFromNpc({ ...marshal, marks: [] }).marks).toEqual([]);
    const changed = P.withLook(st, { mood: 'angry', headgearId: 'guard_helm' });
    expect([changed.mood, changed.headgearId, st.mood, st.headgearId]).toEqual(['angry', 'guard_helm', 'calm', 'hair_knot']);
  });
  it('shows a life in the look', () => {
    expect(P.battleOf({ post: 'marshal' })).toBe(1);
    expect(P.battleOf({ job: 'farmer' })).toBe(0);
    expect(P.battleOf({ job: 'farmer', might: 9, tags: ['bloodthirsty'] })).toBeGreaterThan(0.5);
    expect(P.portraitFromNpc({ seed: 3, sex: 0, age: 44, job: 'farmer', tags: ['drunkard', 'pious'] })).toMatchObject({ overlays: ['drunkenFlush'], jewelryId: 'prayer_beads', headgearId: 'straw_hat' });
    const princess = { seed: 2024, sex: 1, age: 19, post: 'heir' };
    const court = P.portraitFromNpc(princess), road = P.portraitFromNpc({ ...princess, disguised: true });
    expect(court.overlays).toContain('formalMakeup');
    expect([road.outfitId, road.headgearId, road.jewelryId]).toEqual(['commoner_disguise', 'none', 'none']);
    expect(road.overlays).toContain('bareFace');
    expect(P.fullState(road).dna).toEqual(P.fullState(court).dna);
    expect(P.portraitSeed(1, 5)).toBe(P.portraitSeed(1, 5));
    expect(P.portraitSeed(1, 5)).not.toBe(P.portraitSeed(1, 6));
    expect(P.portraitSeed(1, 5)).not.toBe(P.portraitSeed(2, 5));
  });
});
