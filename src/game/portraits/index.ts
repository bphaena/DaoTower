// THE PORTRAIT BUILDER: everything the rest of the game needs, from one door. See README.md beside this file.
export * from './types';
export * from './rand';
export { dnaFromSeed, ageProfile, markGeometry, grantMark, rollMarks, fullState, AGE_MIN, AGE_MAX, SKINS, HAIRS, IRISES } from './dna';
export type { AgeProfile, MarkGeometry } from './dna';
export * from './compose';
export * from './pack';
export { VIEW } from './display';
export * from './fromNpc';
