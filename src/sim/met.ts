// PEOPLE (Phase 4 of the overworld, piece 3): everyone the party has met, in words. A named person is met when the
// party has spoken with him (`Mind.met`); a resident is here while the party's bond with him is more than nothing.
// What a page tells is what the party has LEARNED: his kin and ties once he has told them, what he wants and his
// temper as far as the party's Perception reads him. Numbers are the inspector's (src/sim/peoplewords.ts).

import { PILLARS, TAG_SAID } from '../data/lines';
import { SLIDERS, WANT_WORDS } from '../data/people';
import { anyOf, type Cast, folkView, fullName, nameById, PARTY_ID, type Person, personOf, placeName, postWords, stoneOf, yearsOld } from './cast';
import { moodOf, MOOD_WORDS, subjectOf } from './dialogue';
import type { Overworld } from './overworld';
import { sliderWord } from './peoplewords';
import { pillarsNow } from './pillars';
import { RANKS } from '../data/schools';
import { patronLink, rankIn, schoolOfPerson, standingWords } from './schools';
import { fateLine } from './prelude';
import type { World } from './types';

/** A narrator's sentence about a person, with the he and she filled in. */
const said = (p: Person, t: string): string => { const f = p.sex === 1; return t.replace(/\{He\}/g, f ? 'She' : 'He').replace(/\{he\}/g, f ? 'she' : 'he').replace(/\{his\}/g, f ? 'her' : 'his').replace(/\{him\}/g, f ? 'her' : 'him'); };

export interface MetRow { key: string; name: string; what: string; where: string; mood: string; dead?: boolean }

const moodWord = (o: Overworld, key: string): string => { const s = subjectOf(o, key); return s ? MOOD_WORDS[moodOf(o, s)] : ''; };

/** Everyone the party has met: the living named (the last met first), the residents it has a bond with, then the dead it knew. */
export function metRows(o: Overworld): MetRow[] {
  const c = o.cast;
  if (!c) return [];
  const rows: MetRow[] = [];
  for (const p of [...c.people].filter((x) => x.mind?.met !== undefined).sort((a, b) => b.mind!.met! - a.mind!.met! || a.id - b.id)) rows.push({ key: `p${p.id}`, name: fullName(p), what: postWords(o, c, p.post), where: placeName(o, c, p.node), mood: moodWord(o, `p${p.id}`) });
  for (const s of o.settlements) (c.folk[s.id] ?? []).forEach((f, i) => { if ((c.bonds?.[f[0]] ?? 0) > 0) { const v = folkView(f); rows.push({ key: `f${s.id}:${i}`, name: `${v.clan} ${v.name}`, what: `a ${v.jobName.toLowerCase()}`, where: s.name, mood: moodWord(o, `f${s.id}:${i}`) }); } });
  for (const p of c.dead.filter((x) => x.mind?.met !== undefined)) rows.push({ key: `d${p.id}`, name: fullName(p), what: postWords(o, c, p.post), where: placeName(o, c, p.node), mood: 'dead', dead: true });
  return rows;
}

function kinLines(c: Cast, p: Person): string[] {
  const out: string[] = [];
  for (const k of p.kin) {
    const q = anyOf(c, k.id), st = q ? undefined : stoneOf(c, k.id), dead = !personOf(c, k.id), woman = q ? q.sex === 1 : !!st?.x;
    const word = k.r === 'parent' ? (woman ? 'mother' : 'father') : k.r === 'child' ? (woman ? 'daughter' : 'son') : k.r === 'concubine' ? 'concubine' : woman ? 'wife' : 'husband';
    out.push(`${word[0].toUpperCase()}${word.slice(1)}: ${nameById(c, k.id)}${dead ? ' (dead)' : ''}.`);
  }
  for (const t of p.ties) {
    const n = t.id === PARTY_ID ? 'you' : nameById(c, t.id);
    out.push(t.k === 'master' ? `Taught by ${n}.` : t.k === 'disciple' ? `Teaches ${n}.` : t.k === 'patron' ? `Serves ${n}.` : t.k === 'client' ? `Followed by ${n}.` : t.k === 'rival' ? `A rival of ${n}.` : t.k === 'friend' ? `A friend of ${n}.` : `Holds a grudge against ${n}.`);
  }
  return out;
}

/** One person's page: what the party knows of him, in words. */
export function metCard(w: World, key: string): string[] {
  const o = w.overworld, c = o.cast, per = pillarsNow(w.run).per;
  if (!c) return [];
  if (key[0] === 'f') {
    const s = subjectOf(o, key);
    if (!s || !s.folk) return ['Gone with the season.'];
    return [`${s.seen.name}, ${s.seen.age}: a ${s.folk.job.toLowerCase()} of ${s.folk.s.name}.`, `${s.seen.sex ? 'She' : 'He'} is ${s.aff >= PILLARS.most * 4 ? 'coming to like you' : 'someone you have passed the time with'}.`, 'One of the many: not yet somebody to you.'];
  }
  const id = Number(key.slice(1)), p = key[0] === 'd' ? c.dead.find((x) => x.id === id) : personOf(c, id);
  if (!p) return ['Nothing is remembered of them now.'];
  const He = p.sex ? 'She' : 'He', out: string[] = [];
  out.push(`${fullName(p)}, ${yearsOld(p, o.day)}: ${postWords(o, c, p.post)}${p.died !== undefined ? '. Dead' : ''}.`);
  // (his school, and where it stands with the kingdoms; your own rank in it)
  const sc = schoolOfPerson(c, p);
  if (sc && p.died === undefined) out.push(`${sc.name.charAt(0).toUpperCase()}${sc.name.slice(1)}. ${standingWords(o, sc)}${rankIn(o, sc) ? ` You are a ${RANKS[rankIn(o, sc)].name} of it.` : ''}`);
  if (p.died === undefined && patronLink(o, p)) out.push(patronLink(o, p));
  if (fateLine(o, p)) out.push(fateLine(o, p)); // (a tie from before the road: src/sim/prelude.ts)
  if (p.died === undefined) {
    const s = subjectOf(o, key);
    if (s) { const mood = moodOf(o, s); out.push(`${He} ${mood === 'hostile' || mood === 'plain' ? '' : 'is '}${MOOD_WORDS[mood]}.`); }
    if (p.mind?.lies) out.push(`${He} caught you in a lie${p.mind.lies > 1 ? `, ${p.mind.lies} times` : ''}.`);
  }
  if (p.mind?.self || per >= PILLARS.seesWants) out.push(`${He} wants ${p.want.map((x) => WANT_WORDS[x]).join(', and ')}.`);
  else out.push(`What ${p.sex ? 'she' : 'he'} wants, you have not learned.`);
  if (per >= PILLARS.seesTemper) out.push(`${He} is ${SLIDERS.map((_, i) => sliderWord(i, p.sl[i] ?? 0)).join(', ')}.`, ...p.tags.map((t) => said(p, TAG_SAID[t].of)));
  else if (p.mind?.self && p.tags[0]) out.push(said(p, TAG_SAID[p.tags[0]].of));
  if (p.mind?.told) { const k = kinLines(c, p); out.push(...(k.length ? k : [`${He} has nobody.`])); }
  else out.push(`Of ${p.sex ? 'her' : 'his'} family and friends you know nothing yet: ask.`);
  return out;
}
