// THE PEOPLE, IN WORDS (Phase 4 of the overworld, piece 1). What the cast's facts, people and gravestones say, for
// the World Sim Inspector's THE PEOPLE and for `npm run people:report`. Nothing here changes anything.
//
// THE OWNER'S RULE (archive N117, and the code rule that came of it): a reason the game tells is only ever a term
// the rule weighed. Every sentence below is made from an `Annal`'s own `why`, which the six changes wrote at the
// moment they acted (src/sim/acts.ts); none is worked out afterwards.

import { JOBS } from '../data/jobs';
import { YEAR_DAYS } from '../data/overworld';
import { PEOPLE, POSTS, SLIDERS, SLIDER_WORDS, TAG_WORDS, TIES, WANT_WORDS } from '../data/people';
import { HIRES } from '../data/jobs';
import { RANKS } from '../data/schools';
import { type Annal, type Cast, NOBODY, PARTY_ID, type Person, type Stone, anyOf, folkView, fullName, nameById, personOf, placeName, postWords, schoolKind, stoneOf, yearsOld } from './cast';
import { dateOf } from './clock';
import { type FactKind, type Overworld, kingdomsOf, nameOf, settlementOf } from './overworld';

const he = (p: Person | undefined): string => (!p ? 'they' : p.sex ? 'she' : 'he');
const his = (p: Person | undefined): string => (!p ? 'their' : p.sex ? 'her' : 'his');
/** What befell a place, as the end of a sentence about it. */
const BEFELL: Partial<Record<FactKind, string>> = { sacked: 'was sacked', took: 'was taken', struck: 'was struck', abandoned: 'was abandoned', overrun: 'was overrun by bandits', famine: 'starved', cleared: 'was cleared', withered: 'withered away' };
const befell = (f: FactKind | undefined): string => (f && BEFELL[f]) || 'fell';
const yearOf = (day: number): number => dateOf(day).year;
/** What one person is to another, in a word, if they are kin ("his father", "her daughter"). */
function kinWord(c: Cast, of: Person | undefined, otherIn: Person | undefined, otherId: number): string {
  const k = of?.kin.find((x) => x.id === otherId);
  if (!k || !of) return '';
  // (the other may be a gravestone by now: it still says whether it is a man's or a woman's)
  const st = otherIn ? undefined : stoneOf(c, otherId), other = otherIn ?? (st ? { sex: st.x ? 1 : 0 } : undefined);
  const female = other?.sex === 1;
  const word = k.r === 'parent' ? (other ? (female ? 'mother' : 'father') : 'parent') : k.r === 'child' ? (other ? (female ? 'daughter' : 'son') : 'child') : k.r === 'concubine' ? 'concubine' : other ? (female ? 'wife' : 'husband') : 'spouse';
  return `${his(of)} ${word}`;
}
/** "Lin Shu", or "you". */
const who = (c: Cast, id: number): string => nameById(c, id);

/** One fact of people's lives, as a sentence. */
export function annalWords(o: Overworld, c: Cast, a: Annal): string {
  const p = anyOf(c, a.who), q = a.whom !== undefined ? anyOf(c, a.whom) : undefined, w = a.why ?? { k: '' };
  const at = a.at !== undefined ? placeName(o, c, a.at) : '', sName = w.s !== undefined ? nameOf(o, w.s) : w.name ?? '';
  const other = w.id !== undefined ? who(c, w.id) : '', rel = w.id !== undefined ? kinWord(c, p, anyOf(c, w.id), w.id) : '';
  const post = w.post ? POSTS[w.post]?.name ?? w.post : 'a post';
  switch (`${a.a}:${a.k}`) {
    case 'membership:post': {
      const held = p?.post?.k === w.post ? postWords(o, c, p!.post) : `${post}${at ? ` at ${at}` : ''}`;
      const why: Record<string, string> = {
        came: `, come from elsewhere to take it`,
        heir: other ? `, after ${rel ? `${rel} ` : ''}${other}` : `, as the heir`,
        idle: `, having held no post there`,
        risen: w.name && JOBS[w.name] ? `, raised from ${JOBS[w.name].name}` : `, raised to it`,
        proclaimed: `, when ${sName} proclaimed a kingdom of its own`,
        marshal: other ? `: the marshal took the crown of ${other}, who left no heir` : `: the marshal took the crown, there being no heir`,
        vacant: `, there being nobody else to take it`,
        acclaimed: `, acclaimed in ${sName}`,
        placed: `, put there by ${sName || 'its new masters'}`,
        born: `, child of the ruler ${other}`,
        kinsman: `, a kinsman of the ruler ${other}`,
        rich: `, the richest trader there was`,
        chosen: `, chosen by ${other}`,
        rose: w.name ? `, when the bandits there named their hold ${w.name}` : '',
      };
      return `${who(c, a.who)} became ${held}${why[w.k] ?? ''}.`;
    }
    case 'membership:lost': {
      const why: Record<string, string> = {
        fell: `when ${w.name ?? 'the kingdom'} fell`, gone: `when ${sName || 'the place'} ${befell(w.fact)}`, ousted: `turned out when ${sName || 'another'} took the place`,
        shrank: `when ${sName || 'the place'} grew too small to keep one`, withered: `when ${w.name ?? 'the stronghold'} withered away`,
      };
      return `${who(c, a.who)} was ${post} no longer, ${why[w.k] ?? 'for no reason that was written'}.`;
    }
    case 'membership:raised': {
      const job = w.name && JOBS[w.name] ? JOBS[w.name].name : 'resident';
      const why: Record<string, string> = { post: 'was raised to a post', hired: 'was taken into your service', bond: 'became your friend', kin: 'was taken into a great house', ruined: `lived through what you did to ${sName || 'the place'}, and will not forget it` };
      return `${who(c, a.who)}, a ${job} of ${sName || at}, ${why[w.k] ?? 'became someone of note'}.`;
    }
    case 'membership:hired': return `${q ? who(c, q.id) : w.name ?? 'Someone'}${sName && !q ? ` of ${nameOf(o, w.s!)}` : ''} entered your service as a ${HIRES[w.k]?.name ?? 'hand'}.`;
    case 'membership:left': {
      const name = p ? who(c, p.id) : w.name ?? 'A hand', job = HIRES[w.post ?? '']?.name ?? 'hand';
      const why: Record<string, string> = { dismissed: 'was let go by you', unpaid: 'left, unpaid', restless: 'left your service, restless', old: 'grew too old for the work, and went home', robbed: `robbed you${a.n ? ` of ${a.n} gems' worth` : ''} and ran`, slain: 'was killed', gone: 'was lost with the place', moved: 'left the place, and your service with it', died: 'died' };
      return `${name}, your ${job}${at ? ` at ${at}` : ''}, ${why[w.k] ?? 'left your service'}.`;
    }
    case 'membership:wed': return `${who(c, a.who)} wed ${who(c, a.whom ?? NOBODY)}${w.k === 'match' ? ', a match between two places' : ''}.`;
    case 'membership:concubine': return `${who(c, a.who)} took ${who(c, a.whom ?? NOBODY)} as a concubine.`;
    case 'membership:parted': return `${who(c, a.who)} and ${who(c, a.whom ?? NOBODY)} parted.`;
    case 'position:moved': {
      const why: Record<string, string> = { fled: sName ? `, fleeing ${sName}, which ${befell(w.fact)}` : `, with nowhere left to stay`, wed: other ? `, to join ${rel ? `${rel} ` : ''}${other}` : '', court: `, with the court`, drifted: `, with nowhere else to go` };
      return `${who(c, a.who)} went to live in ${at}${why[w.k] ?? ''}.`;
    }
    case 'body:died': {
      const age = a.n !== undefined ? `, at ${a.n}` : '';
      const what = w.post ? `, ${POSTS[w.post]?.name ?? w.post},` : '';
      if (w.k === 'age') return `${who(c, a.who)}${what} died of old age${age}.`;
      if (w.k === 'slain') return `${w.name ?? who(c, a.who)}${what} was found dead${at ? ` in ${at}` : ''}${age}: nobody saw whose hand it was.`;
      if (w.k === 'lair') return `${who(c, a.who)}${what} died when ${w.name ?? 'the stronghold'} was cleared${w.s !== undefined ? ` by ${nameOf(o, w.s)}` : ''}.`;
      return `${who(c, a.who)}${what} died when ${sName || at} ${befell(w.fact)}${age}.`;
    }
    case 'body:slew': return `${a.who === PARTY_ID ? 'You' : who(c, a.who)} killed ${a.whom === undefined && w.name ? w.name : who(c, a.whom ?? NOBODY)}${w.post ? `, ${POSTS[w.post]?.name ?? w.post}` : ''}${at ? `, at ${at}` : ''}.`;
    case 'minds:swayed': return `${q ? fullName(q) : 'Someone'} thinks ${(a.n ?? 0) >= 0 ? 'better' : 'worse'} of you.`;
    case 'minds:caught': return `${who(c, a.who)} caught you in a lie.`;
    case 'ownership:gave': return `${a.who === PARTY_ID ? 'You' : who(c, a.who)} gave ${a.whom === PARTY_ID ? 'you' : who(c, a.whom ?? NOBODY)} ${a.n ?? 0} gems.`;
    case 'structure:opened': {
      const why: Record<string, string> = { capital: `in ${sName}`, crown: `under ${w.name ? 'its crown' : 'a crown'}`, home: `at ${at}`, hermit: `at ${at}`, old: `at ${at}` };
      return `${w.name ?? 'A school'} opened its doors ${why[w.k] ?? `at ${at}`}.`;
    }
    case 'structure:closed': return `${w.name ?? 'A school'} closed its doors${w.k === 'fell' ? ', its kingdom fallen' : w.k === 'gone' ? ', the place it stood in gone' : w.k === 'court' ? `, ${sName || 'its town'} being no capital any more` : ''}.`;
    case 'membership:ranked': return `You became a ${RANKS[a.n ?? 1]?.name ?? 'student'} of ${w.post ?? 'a school'}${w.name ? `, by ${w.name}'s trial` : ''}.`;
    case 'membership:unranked': return `You left ${w.post ?? 'a school'}.`;
    case 'structure:reseated': return `${w.name ?? 'A school'} moved to ${at}.`;
    case 'structure:razed': return `You laid ${sName || at} waste.`;
    default: return `${who(c, a.who)}: ${a.a}, ${a.k}.`;
  }
}
/** Is this a fact the report tells in full (a crown, a school, a killing, a merchant prince, a concubine), not only counts? */
export function bigAnnal(a: Annal): boolean {
  if (a.a === 'structure' || a.k === 'slew' || a.k === 'concubine') return true;
  const post = a.why?.post;
  return (a.k === 'post' || a.k === 'lost' || a.k === 'died') && !!post && !!POSTS[post]?.mover;
}

/** "Lin Shu, 44, innkeeper of Crane Ford". */
export const personLine = (o: Overworld, c: Cast, p: Person): string => `${fullName(p)}, ${yearsOld(p, o.day)}, ${postWords(o, c, p.post)}`;
/** A slider, as its word. */
export const sliderWord = (i: number, v: number): string => SLIDER_WORDS[SLIDERS[i]][v < -60 ? 0 : v < -20 ? 1 : v <= 20 ? 2 : v <= 60 ? 3 : 4];
/** One of a person's kin or ties, in words: "wife: Bai Lan", "rival: Mo Hao (62)". */
function linkWords(o: Overworld, c: Cast, p: Person): string[] {
  const out: string[] = [];
  for (const k of p.kin) {
    const q = anyOf(c, k.id), st = q ? undefined : stoneOf(c, k.id);
    const word = kinWord(c, p, q, k.id).replace(/^(his|her|their) /, '');
    out.push(`${word}: ${who(c, k.id)}${q?.died !== undefined || st ? ' (dead)' : ''}`);
  }
  for (const t of p.ties) out.push(`${TIES[t.k].name}: ${who(c, t.id)} (${t.v})${t.over !== undefined ? `, over ${who(c, t.over)}` : ''}`);
  return out;
}
/** Everything about one person, a line a thing (the inspector's card; the report). */
export function personCard(o: Overworld, c: Cast, p: Person): string[] {
  const out = [
    `${fullName(p)}, ${p.sex ? 'a woman' : 'a man'} of ${yearsOld(p, o.day)}${p.mover ? ' (a mover of the continent)' : ''}${p.risen ? ' (once a resident)' : ''}`,
    `${postWords(o, c, p.post)}; lives in ${placeName(o, c, p.node)}${p.since !== undefined && p.post ? `; since the year ${yearOf(p.since)}` : ''}`,
    `Wants ${p.want.map((w) => WANT_WORDS[w]).join(', and ')}.`,
    `${SLIDERS.map((s, i) => `${s} ${p.sl[i]} (${sliderWord(i, p.sl[i])})`).join('; ')}`,
    `${p.tags.map((t) => TAG_WORDS[t]).join('; ')}`,
    `Might ${p.might} of the Tower's 100; purse ${p.gems} gems.`,
  ];
  const links = linkWords(o, c, p);
  out.push(links.length ? `${links.length} of ${PEOPLE.ties} ties: ${links.join('; ')}` : 'No kin and no ties.');
  if (p.mind) out.push(`Of you: trust ${p.mind.trust}, fear ${p.mind.fear}, affection ${p.mind.aff}${p.mind.lies ? `; caught you lying ${p.mind.lies} time${p.mind.lies === 1 ? '' : 's'}` : ''}.`);
  return out;
}
/** A gravestone, as a line: who, his years, his post, how he died, what he is remembered for. */
export function stoneWords(o: Overworld, c: Cast, s: Stone): string {
  const post = s.p ? `${POSTS[s.p]?.name ?? s.p}${s.f !== undefined ? ` of ${o.factions[s.f]?.name ?? 'a fallen kingdom'}` : ''}` : 'of no post';
  const how = s.w === 'age' ? 'died of old age' : s.w === 'slain' ? 'was killed' : s.w === 'lair' ? 'died with his stronghold' : `died when the place ${befell(s.w as FactKind)}`;
  let deed = '';
  if (s.deed) {
    const [what, id, year] = s.deed, cap = s.f !== undefined ? nameOf(o, o.factions[s.f]?.capital ?? -1) : 'his seat';
    deed = what === 'war' ? `; in whose reign the war with ${o.factions[id]?.name ?? 'a fallen kingdom'} began (year ${year})`
      : what === 'truce' ? `; in whose reign peace was made with ${o.factions[id]?.name ?? 'a fallen kingdom'} (year ${year})`
        : what === 'proclaimed' ? `; in whose reign the kingdom was proclaimed (year ${year})`
          : what === 'founded' ? `; in whose reign settlers of ${cap} founded ${nameOf(o, id)} (year ${year})`
            : `; in whose reign ${cap} ${what === 'took' ? 'took' : 'sacked'} ${nameOf(o, id)} (year ${year})`;
  }
  return `${s.n} (${s.b} to ${s.d}), ${post}, ${how}${deed}`;
}
/** A ruler's line back through the stones: his named forebears, the nearest first. */
export function forebears(c: Cast, p: Person): Stone[] {
  const out: Stone[] = [];
  let st = p.kin.filter((k) => k.r === 'parent').map((k) => stoneOf(c, k.id)).find((s) => s?.k);
  while (st && out.length < 8) { out.push(st); st = st.pa !== undefined ? stoneOf(c, st.pa) : undefined; }
  return out;
}

/** The cast in a few lines: how many of each tier, the dead, the schools. */
export function castLines(o: Overworld): string[] {
  const c = o.cast;
  if (!c) return ['This world has no people yet.'];
  const movers = c.people.filter((p) => p.mover).length, folk = Object.values(c.folk).reduce((n, l) => n + l.length, 0);
  return [
    `${c.people.length} named people: ${movers} movers of the continent and ${c.people.length - movers} notables of their places. ${folk} residents and grunts beside them.`,
    `${c.schools.length} schools; ${c.dead.length} dead still mourned; ${c.stones.length} gravestones.`,
  ];
}

/** THE PRINTED PEOPLE (`npm run people:report`): a world's people on its first day, to read. `later`: what the same world's annals tell over so many years after, if nobody acts in it (the caller runs the years and hands the facts over). */
export function peopleReport(o: Overworld): string {
  const c = o.cast;
  if (!c) return 'This world has no people.';
  const out: string[] = [`# The people of world ${o.seed}, in the year ${yearOf(o.day)}`, '', ...castLines(o), ''];
  const card = (p: Person): void => { const l = personCard(o, c, p); out.push(`- **${l[0]}**`, ...l.slice(1).map((x) => `  - ${x}`)); };
  out.push('## The crowns', '');
  for (const f of kingdomsOf(o)) {
    out.push(`### ${o.factions[f].name} (its capital: ${nameOf(o, o.factions[f].capital ?? -1)})`, '');
    for (const k of ['ruler', 'heir', 'marshal']) { const p = c.people.find((x) => x.post?.k === k && x.post.f === f); if (p) card(p); else out.push(`- NO ${k.toUpperCase()}`); }
    const ruler = c.people.find((x) => x.post?.k === 'ruler' && x.post.f === f), line = ruler ? forebears(c, ruler) : [];
    if (line.length) out.push('', 'Its rulers before, the nearest first:', ...line.map((s) => `- ${stoneWords(o, c, s)}`));
    out.push('');
  }
  out.push('## The schools', '');
  for (const sc of c.schools) {
    out.push(`### ${sc.name} (a ${schoolKind(sc)}, at ${placeName(o, undefined, sc.node)}${sc.f !== undefined ? `, sworn to ${o.factions[sc.f]?.name}` : ''})`, '');
    for (const k of ['master', 'disciple']) { const p = c.people.find((x) => x.post?.k === k && x.post.sc === sc.id); if (p) card(p); else out.push(`- NO ${k.toUpperCase()}`); }
    out.push('');
  }
  out.push('## The rich, the gifted and the outlawed', '');
  for (const p of c.people) if (p.post && (p.post.k === 'magnate' || p.post.k === 'prodigy' || p.post.k === 'chief')) card(p);
  out.push('', '## Every place', '');
  for (const s of [...o.settlements].sort((a, b) => b.people - a.people || a.id - b.id)) {
    out.push(`### ${s.name} (${s.people} people; ${o.factions[s.faction]?.name})`, '');
    for (const p of c.people) if (p.node === s.node && !(p.post && POSTS[p.post.k]?.seat !== 'place')) card(p);
    const folk = (c.folk[s.id] ?? []).map(folkView);
    out.push('', `Residents: ${folk.map((v) => `${v.clan} ${v.name} (${v.jobName}, ${Math.floor((o.day - v.born) / YEAR_DAYS)}; wage ${v.wage}, loyalty ${v.loyalty}, strength ${v.strength}; ${v.tags.map((t) => TAG_WORDS[t]).join(', ')})`).join('; ') || 'none'}`, '');
  }
  return out.join('\n');
}
/** What a stretch of annals tells, for the report: the big ones in full, each with its year, and the rest counted. */
export function annalsReport(o: Overworld, c: Cast, annals: readonly Annal[]): string[] {
  const out: string[] = [], small = new Map<string, number>();
  for (const a of annals) {
    if (bigAnnal(a)) out.push(`- Year ${yearOf(a.day)}: ${annalWords(o, c, a)}`);
    else { const k = a.k === 'post' ? 'posts taken in the places' : a.k === 'died' ? 'deaths in the places' : a.k === 'wed' ? 'weddings' : a.k === 'moved' ? 'people who moved' : a.k === 'raised' ? 'residents who rose' : a.k === 'lost' ? 'posts lost' : 'other things'; small.set(k, (small.get(k) ?? 0) + 1); }
  }
  const ONE: Record<string, string> = { 'posts taken in the places': 'post taken in the places', 'deaths in the places': 'death in the places', weddings: 'wedding', 'people who moved': 'person who moved', 'residents who rose': 'resident who rose', 'posts lost': 'post lost', 'other things': 'other thing' };
  if (small.size) out.push(`- And besides: ${[...small].map(([k, n]) => `${n} ${n === 1 ? ONE[k] ?? k : k}`).join(', ')}.`);
  return out;
}
/** Does a settlement still stand? (For a sentence that names one by id.) */
export const stands = (o: Overworld, id: number): boolean => !!settlementOf(o, id);

// ------------------------------------------------------------------ the inspector's THE PEOPLE
/** A line of the inspector's list of people. `tier`: 0 a mover of the continent, 1 a notable of his place, 2 a resident or a grunt. */
export interface PeopleRow { key: string; name: string; what: string; tier: 0 | 1 | 2 }
/** The people of one place, for the inspector's list. */
export interface PeoplePlace { name: string; sub: string; color: number; rows: PeopleRow[] }
/**
 * THE PEOPLE OF A WORLD, PLACE BY PLACE (the World Sim Inspector, the owner's rule B2): every settlement, the biggest
 * first, then whoever lives outside them (a cave's master, a stronghold's chief). In each: its movers, its notables,
 * its residents. A row's `key` opens its card (`peopleCard`).
 */
export function peopleByPlace(o: Overworld): PeoplePlace[] {
  const c = o.cast;
  if (!c) return [];
  const at = new Map<number, Person[]>();
  for (const p of c.people) { const l = at.get(p.node); if (l) l.push(p); else at.set(p.node, [p]); }
  const rowsOf = (node: number): PeopleRow[] => (at.get(node) ?? []).sort((a, b) => (b.mover ?? 0) - (a.mover ?? 0) || a.id - b.id)
    .map((p) => ({ key: `p${p.id}`, name: fullName(p), what: p.post ? POSTS[p.post.k]?.name ?? p.post.k : 'of no post', tier: p.mover ? 0 : 1 }));
  const out: PeoplePlace[] = [];
  for (const s of [...o.settlements].sort((a, b) => b.people - a.people || a.id - b.id)) {
    const rows = rowsOf(s.node);
    (c.folk[s.id] ?? []).forEach((f, i) => { const v = folkView(f); rows.push({ key: `f${s.id}:${i}`, name: `${v.clan} ${v.name}`, what: v.jobName, tier: 2 }); });
    at.delete(s.node);
    out.push({ name: s.name, sub: `${s.people} people; ${o.factions[s.faction]?.name ?? 'free'}`, color: o.factions[s.faction]?.color ?? 0x9a8ab0, rows });
  }
  for (const node of [...at.keys()].sort((a, b) => a - b)) out.push({ name: placeName(o, c, node), sub: 'outside every settlement', color: 0x9a8ab0, rows: rowsOf(node) });
  return out;
}
/** THE CARD OF ONE OF THEM, by the key of his row: every number the rules hold of him. Its first line is his name. */
export function peopleCard(o: Overworld, key: string): string[] {
  const c = o.cast;
  if (!c) return [];
  if (key[0] === 'p') { const p = personOf(c, Number(key.slice(1))); return p ? personCard(o, c, p) : []; }
  const [sid, i] = key.slice(1).split(':').map(Number), s = settlementOf(o, sid), f = c.folk[sid]?.[i];
  if (!s || !f) return [];
  const v = folkView(f);
  return [
    `${v.clan} ${v.name}, ${v.sex ? 'a woman' : 'a man'} of ${Math.floor((o.day - v.born) / YEAR_DAYS)} (a resident)`,
    'One of the many, with no story yet.',
    `${v.jobName} of ${s.name}${v.fights ? '; fights when the place is threatened' : ''}`,
    `Wage ${v.wage} gems a season; loyalty ${v.loyalty}; strength ${v.strength} of the Tower's 100.`,
    v.tags.length ? v.tags.map((t) => TAG_WORDS[t]).join('; ') : 'Nothing marks him out.',
    'A resident becomes a named person, with wants and ties of his own, in three ways only: raised to a post or hired; a deep bond with you; or a life you ruined.',
  ];
}
