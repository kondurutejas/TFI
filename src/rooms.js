// Room keys and validation. All rooms are derived from the roster in src/data/heroes.js.
import { HERO_BY_SLUG, TOPIC_BY_SLUG, ADDA_ROOMS } from './data/heroes.js';

const ADDA = new Map(ADDA_ROOMS.map(r => [r.slug, r]));

/** Canonical pair order so Ram Charan↔Jr NTR and Jr NTR↔Ram Charan share one room. */
export const sortPair = (a, b) => (a < b ? [a, b] : [b, a]);
export const fightPath = (a, b, topic) => { const [x, y] = sortPair(a, b); return `/fight/${x}-vs-${y}/${topic}`; };
export const fightRoomKey = (a, b, topic) => { const [x, y] = sortPair(a, b); return `fight:${x}~${y}:${topic}`; };

/** Parses a "a-vs-b" URL segment. Slugs contain hyphens, so try every split. */
export function parsePair(seg) {
  const parts = String(seg).split('-vs-');
  for (let i = 1; i < parts.length; i++) {
    const a = parts.slice(0, i).join('-vs-'), b = parts.slice(i).join('-vs-');
    if (HERO_BY_SLUG.has(a) && HERO_BY_SLUG.has(b) && a !== b) return [a, b];
  }
  return null;
}

/** Returns a descriptor for a valid room key, or null. */
export function parseRoom(key) {
  if (typeof key !== 'string' || key.length > 120) return null;
  let m;
  if ((m = /^club:([a-z0-9-]+)$/.exec(key))) {
    const hero = HERO_BY_SLUG.get(m[1]);
    return hero ? { kind: 'club', key, hero, sides: null } : null;
  }
  if ((m = /^fight:([a-z0-9-]+)~([a-z0-9-]+):([a-z0-9-]+)$/.exec(key))) {
    const [a, b, t] = [m[1], m[2], m[3]];
    if (a >= b || !HERO_BY_SLUG.has(a) || !HERO_BY_SLUG.has(b) || !TOPIC_BY_SLUG.has(t)) return null;
    return { kind: 'fight', key, sides: [a, b], topic: TOPIC_BY_SLUG.get(t) };
  }
  if ((m = /^adda:([a-z0-9-]+)$/.exec(key))) {
    const r = ADDA.get(m[1]);
    return r ? { kind: 'adda', key, adda: r, sides: null } : null;
  }
  return null;
}
