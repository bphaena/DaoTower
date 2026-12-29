// THE FIRST GLANCE (Phase 4 of the overworld, piece 2): what the party sees of one of a place's people as it steps
// up to him, told to "you". Every line is something the rules hold: his years, his post, his strength, what he
// thinks of the party (his mind, the grudges he holds, what his place has heard). What can be SAID to him is piece 3
// (src/sim/dialogue.ts).

import { POSTS } from '../data/people';
import { RANKS } from '../data/schools';
import { ROOMS } from '../data/rooms';
import { nameById, personOf, placeName } from './cast';
import { wordOfYou } from './people';
import { schoolOfPerson } from './schools';
import { type Seen, seenOf } from './presence';
import { settlementAt } from './overworld';
import { partyRung } from './spine';
import type { World } from './types';
import { priceAt } from './wanted';

export interface Glance { title: string; sub: string; lines: string[] }

const WHERE: Record<string, string> = { inn: 'behind the counter', hall: "at the steward's desk", school: 'at the head of the court', guild: 'behind the counter' };

/** What the party sees of this person, here and today. Null if he is nobody now (dead, or gone with the season). */
export function glanceOf(w: World, key: string): Glance | null {
  const o = w.overworld, c = o.cast, s = seenOf(o, key);
  if (!c || !s) return null;
  const room = w.loc.kind === 'room' ? w.loc.room : null, node = w.loc.kind === 'room' ? w.loc.node : w.loc.kind === 'overworld' ? w.loc.nodeId : -1;
  const p = key[0] === 'p' ? personOf(c, Number(key.slice(1))) : undefined;
  const He = s.sex ? 'She' : 'He', he = s.sex ? 'she' : 'he', his = s.sex ? 'her' : 'his', him = s.sex ? 'her' : 'him';
  const years = s.age < 20 ? 'A young' : s.age < 40 ? 'A' : s.age < 62 ? 'A greying' : 'An old';
  const keeps = !!room && !!p?.post && ROOMS[room]?.posts[0] === p.post.k;
  const where = keeps ? WHERE[room!] ?? 'here' : room === 'inn' ? 'at a table, a cup in hand' : room === 'school' ? 'on the mats of the court' : room ? 'in the hall' : s.fights && !s.named ? `at ${his} post` : 'in the street';
  const lines: string[] = [`${years} ${s.sex ? 'woman' : 'man'} ${where}.`];
  // how he carries himself: his strength, as the rules hold it
  if (s.level >= 15) lines.push(`The air about ${him} is heavy: a cultivator of real power.`);
  else if (s.level >= 7) lines.push(`${He} carries ${s.sex ? 'herself' : 'himself'} like one who has fought, and won.`);
  else if (s.fights) lines.push(`${He} wears a blade, and the look of one paid to use it.`);
  // THE SPINE: one who stands above you is told before the first blow (src/sim/spine.ts)
  const above = s.rung - partyRung(w);
  if (above > 0 && s.fights) lines.push(`${He} stands ${above >= 3 ? 'far' : 'a realm'} above you: ${above === 1 ? 'a floor' : `${above} floors`} of the Tower you have not cleared. Your blows would be worth little on ${him}.`);
  // who he is
  const place = node >= 0 ? placeName(o, c, node) : '';
  const post = p?.post ? POSTS[p.post.k]?.name ?? p.post.k : s.what.replace(/^(a|the) /, '');
  if (p) {
    const met = p.mind?.met !== undefined && p.mind.met < Math.floor(o.day);
    lines.push(met ? `You know ${him}: ${s.name}, ${p.post ? `${post}${place ? ` of ${place}` : ''}` : `of no post${place ? `, of ${place}` : ''}`}.` : `"${s.name}," ${he} says, when you ask. ${p.post ? `The ${post}${place ? ` of ${place}` : ''}.` : `${He} holds no post here.`}`);
  } else lines.push(`"${s.name}," ${he} says, when you ask. A ${post}${place ? ` of ${place}` : ''}: one of the many.`);
  // what he makes of you
  if (p) {
    const grudge = p.ties.find((t) => t.id === 0 && t.k === 'grudge'), m = p.mind, word = wordOfYou(o, p);
    // WHAT YOU ARE TO HIM TODAY (Reset Pass 1, piece 1A; the owner, archive N153: after a bout won he "still displayed
    // 'they don't know you'"): the one he faced on the mats today; a fellow of his school; one he has spoken with.
    const today = Math.floor(o.day), bout = c.bout && c.bout.who === p.id && Math.floor(c.bout.day) === today ? c.bout : undefined;
    const sc = schoolOfPerson(c, p), fellow = !!sc && c.member?.sc === sc.id;
    if (bout) lines.push(bout.won ? `You had the better of ${him} on the mats today, and ${he} has not forgotten it.` : `${He} had the better of you on the mats today.`);
    else if (fellow) lines.push(`You are a ${RANKS[c.member!.r].name} of ${his} school: ${he} gives you a fellow's nod.`);
    if (grudge) lines.push(`${He} looks at you with hatred that does not hide${grudge.over !== undefined ? `: ${he} holds you to account for the death of ${nameById(c, grudge.over)}` : ''}.`);
    else if (m && m.aff <= -40) lines.push(`${He} looks at you with open dislike.`);
    else if (m && m.fear >= 40) lines.push(`${He} will not meet your eye.`);
    else if (m && m.aff >= 40) lines.push(`${His(s.sex)} face opens when ${he} sees you.`);
    else if (word.threat >= 20 && word.threat > word.fame) lines.push(`${He} has heard what you have done, and keeps ${his} distance.`);
    else if (word.fame >= 20) lines.push(`${He} has heard of you, and is curious.`);
    // ("does not know you" is for before the first word only)
    else if (!bout && !fellow) lines.push(m?.met === undefined ? `${He} does not know you.` : m.met < today ? `${He} nods: ${he} remembers you.` : `${He} nods: you have spoken today.`);
  } else {
    const price = priceAt(o, settlementAt(o, node));
    lines.push(price > 0 ? `${His(s.sex)} eyes go to your face, and then to the notice by the gate: there is a price on your head here.` : `${He} gives you a nod, and waits to hear what you want.`);
  }
  return { title: s.name, sub: `${s.what.replace(/^./, (x) => x.toUpperCase())}${place ? ` · ${place}` : ''}`, lines };
}
const His = (sex: 0 | 1): string => (sex ? 'Her' : 'His');
export type { Seen };
