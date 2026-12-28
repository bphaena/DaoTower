// THE FATE PRELUDE's table (Phase 4 of the overworld, piece 7; the rules: src/sim/prelude.ts). Three cards of a
// life before the game begins, drawn from these eight patterns, each filled with a real person who lives at your
// home or a road from it. A choice gives one small thing and one real tie to that person; SKIP gives nothing.
// `{who}`: the person's name; `{post}`: what he is; `{place}`: where he lives; `{he}`, `{him}`, `{his}`: as fits.

export type FateTie = 'friend' | 'mentor' | 'grudge' | 'debt';
/** What a choice gives: a point of a pillar, or gems; and the tie. */
export interface FateChoice { label: string; told: string; per?: 1; pre?: 1; gems?: number; tie: FateTie }
export interface FatePattern {
  id: string;
  title: string;
  text: string;
  /** who it can be about: posts, in the order they are looked for (the first living holder nearest your home); '' is anybody with a name */
  who: string[];
  choices: [FateChoice, FateChoice];
}

export const PRELUDE = {
  cards: 3, // drawn of the eight
  roads: 1, // a card's person lives at your home, or within so many roads of it
  /** what a tie is, in how a person thinks of you (added to his trust, his liking and his fear of you: -100 to 100) */
  ties: {
    friend: { trust: 20, aff: 30, fear: 0 },
    mentor: { trust: 35, aff: 15, fear: 0 },
    grudge: { trust: -20, aff: -30, fear: 0 },
    debt: { trust: 10, aff: 5, fear: 0 }, // (and the debt itself is remembered with the lives you owe: src/sim/defeat.ts)
  } as Record<FateTie, { trust: number; aff: number; fear: number }>,
};

/** What a tie is called on a person's page: "{He} ...". */
export const FATE_TIE_LINES: Record<FateTie, string> = {
  friend: 'has been your friend since before you took the road',
  mentor: 'taught you before you took the road',
  grudge: 'has held a grudge against you since before you took the road',
  debt: 'is owed a debt by you, from before you took the road',
};

export const FATE_PATTERNS: FatePattern[] = [
  {
    id: 'court', title: 'THE SWEPT COURT', who: ['master', 'disciple', 'captain'],
    text: 'As a child you swept the practice yard of {who}, {post} of {place}, for a bowl of rice a day.',
    choices: [
      { label: 'You watched every form from behind the broom', told: 'You learned to see how a body means to move. {who} noticed, and let you watch.', per: 1, tie: 'mentor' },
      { label: 'You said, to {his} face, that the stance was wrong', told: 'You were thrown out of the yard. You did not look away first. {who} has not forgotten it.', pre: 1, tie: 'grudge' },
    ],
  },
  {
    id: 'granary', title: 'THE SHORT WINTER', who: ['head', 'steward', 'scribe'],
    text: 'The winter you were twelve the granary of {place} ran short, and {who}, its {post}, had to say who would eat less.',
    choices: [
      { label: 'You stood up and gave your share first', told: 'Others stood after you. {who} remembers who stood first.', pre: 1, tie: 'friend' },
      { label: 'You counted the sacks at night, and found some missing', told: 'You said what you had counted, in front of everyone. You were right, and {who} was shamed by it.', per: 1, tie: 'grudge' },
    ],
  },
  {
    id: 'blade', title: 'THE FIRST BLADE', who: ['smith', 'trader', 'innkeeper'],
    text: '{who}, the {post} of {place}, offered to pay for your first real blade, to be repaid when you had made something of yourself.',
    choices: [
      { label: 'You took the gems', told: 'You still have the gems, and {who} has your word that they will be repaid.', gems: 60, tie: 'debt' },
      { label: 'You would not owe: you worked a season for it instead', told: 'A season of carrying and fetching, under every eye in {place}. {who} came to like you for it.', pre: 1, tie: 'friend' },
    ],
  },
  {
    id: 'fever', title: 'THE FEVER', who: ['healer', 'priest', 'innkeeper'],
    text: 'One spring a fever took you, and {who}, the {post} of {place}, sat by you for nine nights.',
    choices: [
      { label: 'You swore you would repay it', told: 'You said it aloud, before witnesses. It is a debt, and {place} knows it.', pre: 1, tie: 'debt' },
      { label: 'You lay still and watched which herbs {he} chose', told: 'By the ninth night you knew them all by their smell. {who} let you carry the basket after.', per: 1, tie: 'mentor' },
    ],
  },
  {
    id: 'watch', title: 'THE NIGHT WATCH', who: ['captain', 'head', 'smith'],
    text: 'At fifteen you were sent to stand the night watch of {place} under {who}, its {post}.',
    choices: [
      { label: 'You kept your eyes on the dark, all night, every night', told: 'You saw the fox before the dogs did. {who} taught you what else to look for.', per: 1, tie: 'mentor' },
      { label: 'You said the watch was set wrong, and set it again yourself', told: 'It was better your way. {who} has never thanked you for it.', pre: 1, tie: 'grudge' },
    ],
  },
  {
    id: 'errands', title: 'THE ERRANDS', who: ['trader', 'innkeeper', 'steward', 'scribe'],
    text: 'For two summers you ran errands for {who}, the {post} of {place}, with {his} gems in your sleeve.',
    choices: [
      { label: 'Every gem came back counted', told: 'At the end {who} paid you more than was agreed, and has spoken well of you since.', gems: 40, tie: 'friend' },
      { label: 'You learned who cheated {him}, and said so', told: 'You learned what a liar\'s face does. {who} did not enjoy hearing how long {he} had been cheated.', per: 1, tie: 'grudge' },
    ],
  },
  {
    id: 'shrine', title: 'THE SHRINE STEPS', who: ['priest', 'healer', 'head'],
    text: 'You were left on the shrine steps of {place} more than once as a child, to be minded by {who}, its {post}.',
    choices: [
      { label: 'You listened to every story {he} told', told: 'You know how the old tales end, and what people leave out of them. {who} was glad of the ear.', per: 1, tie: 'friend' },
      { label: 'You told the stories back to the other children, better', told: 'They gathered round you, not {him}. {who} taught you how to hold a crowd, and how to let it go.', pre: 1, tie: 'mentor' },
    ],
  },
  {
    id: 'quarrel', title: 'THE QUARREL', who: ['disciple', 'captain', 'smith', ''],
    text: 'You and {who} of {place} came to blows once, over something neither of you would name now.',
    choices: [
      { label: 'You won, and made sure it was seen', told: 'It was seen. {who} has carried it since.', pre: 1, tie: 'grudge' },
      { label: 'You lost on purpose, and watched how {he} fought', told: 'You know how {he} moves now. {who} bought you a drink after, and the two of you have been easy since.', per: 1, tie: 'friend' },
    ],
  },
];
