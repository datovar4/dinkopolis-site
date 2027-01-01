// What a gym's desk keeps: who plays, the ladders, who visited, and the tournaments. Only the rules are here. The page shows them, and a server can use the same ones.
// Nothing here changes what it's given: every change gives back a new gym.

export const MOST = { people: 400, ladders: 6, places: 60, visits: 600, events: 80, name: 14, label: 40, ladder: 24, event: 40, note: 160, from: 24 };
const copy = gym => structuredClone(gym), fail = why => { throw new Error(why); };
export const key = who => who.join('+');
const line = (text, most) => String(text ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, most).trim();
const isDay = d => /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d + 'T12:00:00Z')) && new Date(d + 'T12:00:00Z').toISOString().startsWith(d);
const days = (from, to) => Math.round((Date.parse(to + 'T12:00:00Z') - Date.parse(from + 'T12:00:00Z')) / 864e5);
const fresh = all => { for (;;) { const id = [...crypto.getRandomValues(new Uint8Array(6))].map(b => b.toString(16).padStart(2, '0')).join(''); if (!(id in all)) return id; } };

export const empty = (id, name) => ({ v: 1, gym: id, name, people: {}, ladders: [], results: [], visits: [], events: [], sent: null });

// People

/** FNV-1a, as the game writes it at the end of a card. */
export function check(body) { let s = 2166136261; for (const b of new TextEncoder().encode(body)) s = Math.imul(s ^ b, 16777619) >>> 0; return s.toString(16).padStart(8, '0'); }
/** A Legend's card out of whatever it was sent in. Null if there isn't one, or if part of it got lost. */
export function card(text) {
  const found = String(text).replace(/\s+/g, '').match(/DINKME1\|(([a-z0-9-]{1,16})\|(me1[0-9a-z]*)\|([\w-]*)\|([a-z-]*))\|([0-9a-f]{8})/); if (!found || check(found[1]) !== found[6]) return null;
  let name; try { name = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(found[4].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))); } catch { return null; }
  name = line(name, MOST.name); return name ? { id: found[2], looks: found[3], name, style: found[5] } : null;
}
/** Somebody new, by the card they sent or only by name. A card from somebody who's here already changes how they look and nothing else. */
export function addPerson(gym, { text = '', label = '', isVisitor = false, from = '' }) {
  const next = copy(gym), got = card(text); if (!got && /DINKME1/.test(text)) fail('That card isn’t whole. Ask them to send it again.'); label = line(label || (got ? got.name : text), MOST.label); if (!label) fail('Type a name, or paste the card they sent.');
  if (got && next.people[got.id]) { Object.assign(next.people[got.id], { name: got.name, looks: got.looks, style: got.style }); return { gym: next, id: got.id }; }
  if (Object.keys(next.people).length >= MOST.people) fail(`That’s ${MOST.people} people, which is as many as fit.`); const id = got ? got.id : fresh(next.people);
  next.people[id] = { label, name: got ? got.name : '', looks: got ? got.looks : '', style: got ? got.style : '', from: line(from, MOST.from), isVisitor, yes: false, isYoung: false, parent: false }; return { gym: next, id };
}
/** A card that came later, for somebody who was only a name. They keep their place, and everything they've won. */
export function giveCard(gym, id, text) {
  const got = card(text); if (!got) fail('That isn’t a whole card. Ask them to send it again.'); if (!gym.people[id]) fail('Nobody here has that name.'); if (got.id !== id && gym.people[got.id]) fail(`That card is ${gym.people[got.id].label}’s.`);
  let next = copy(gym); const was = next.people[id]; delete next.people[id]; next = rename(next, id, got.id); next.people[got.id] = { ...was, name: got.name, looks: got.looks, style: got.style }; return { gym: next, id: got.id };
}
function rename(gym, from, to) {
  const one = id => id === from ? to : id, side = who => who && who.map(one); for (const l of gym.ladders) for (const p of l.places) p.who = side(p.who); for (const r of gym.results) { r.won = side(r.won); r.lost = side(r.lost); }
  for (const v of gym.visits) { v.who = one(v.who); v.beat = side(v.beat); } for (const e of gym.events) { e.first = side(e.first); e.second = side(e.second); for (const r of e.run) r.against = side(r.against); }
  if (gym.sent) for (const o of [gym.sent.order, gym.sent.before]) if (o) for (const l in o) o[l] = o[l].map(k => key(k.split('+').map(one))); return gym;
}
export function setPerson(gym, id, what) {
  const next = copy(gym), p = next.people[id] ?? fail('Nobody here has that name.'); if ('label' in what) p.label = line(what.label, MOST.label) || p.label; if ('from' in what) p.from = line(what.from, MOST.from);
  for (const k of ['yes', 'isYoung', 'parent', 'isVisitor']) if (k in what) p[k] = !!what[k]; if (!p.isYoung) p.parent = false; return next;
}
/** What's still missing before the game may show somebody. Empty when nothing is. */
export const missing = p => !p ? 'Left' : !p.looks ? 'Waiting for their Legend' : p.isYoung && !p.parent ? 'Needs a parent’s yes' : !p.yes ? 'Needs their yes' : '';
/** Somebody leaves, and everything that says who they are goes with them. What they won stays won, by "a member". */
export function forget(gym, id) { const next = copy(gym); delete next.people[id]; for (const l of next.ladders) l.places = l.places.filter(p => !p.who.includes(id)); return next; }

// Ladders

export function addLadder(gym, { name, isPairs = false, rule = 'take' }) {
  const next = copy(gym); name = line(name, MOST.ladder); if (!name) fail('Give the ladder a name.'); if (next.ladders.some(l => l.name.toLowerCase() === name.toLowerCase())) fail('There’s a ladder with that name already.'); if (next.ladders.length >= MOST.ladders) fail(`${MOST.ladders} ladders is as many as fit.`);
  const id = fresh(Object.fromEntries(next.ladders.map(l => [l.id, 1]))); next.ladders.push({ id, name, isPairs: !!isPairs, rule: rule === 'swap' ? 'swap' : 'take', places: [] }); return { gym: next, id };
}
const find = (gym, id) => gym.ladders.find(l => l.id === id) ?? fail('There’s no ladder like that.'), at = (l, who) => l.places.findIndex(p => key(p.who) === key(who));
export function setLadder(gym, id, what) { const next = copy(gym), l = find(next, id); if (what.name !== undefined) l.name = line(what.name, MOST.ladder) || l.name; if (what.rule) l.rule = what.rule === 'swap' ? 'swap' : 'take'; if (what.isFirst) next.ladders = [l, ...next.ladders.filter(x => x !== l)]; return next; }
export function dropLadder(gym, id) { const next = copy(gym); next.ladders = next.ladders.filter(l => l.id !== id); next.results = next.results.filter(r => r.ladder !== id); return next; }
/** Everybody new starts at the bottom. */
export function join(gym, id, who, day) {
  const next = copy(gym), l = find(next, id); if (who.length !== (l.isPairs ? 2 : 1) || new Set(who).size !== who.length) fail(l.isPairs ? 'A pair is two different people.' : 'One person at a time.'); if (who.some(w => !next.people[w])) fail('Nobody here has that name.');
  if (l.places.some(p => p.who.some(w => who.includes(w)))) fail(l.isPairs ? 'One of them is on this ladder already.' : 'They’re on this ladder already.'); if (l.places.length >= MOST.places) fail(`${MOST.places} places is as many as fit.`); if (!isDay(day)) fail('Pick a day.'); l.places.push({ who: [...who], since: day }); return next;
}
export function leave(gym, id, who) { const next = copy(gym), l = find(next, id); l.places = l.places.filter(p => key(p.who) !== key(who)); return next; }
/** Put somebody where they belong, for the day a ladder starts or for putting a mistake right. */
export function place(gym, id, who, to, day) { const next = copy(gym), l = find(next, id), from = at(l, who); if (from < 0) fail('They aren’t on this ladder.'); const was = l.places.map(p => key(p.who)), [one] = l.places.splice(from, 1); l.places.splice(Math.max(0, Math.min(l.places.length, to - 1)), 0, one); moved(l, was, day); return next; }
function moved(l, was, day) { l.places.forEach((p, i) => { if (was[i] !== key(p.who)) p.since = day; }); }

/** "11-7, 9-11, 11-8", the winner's points first. Null if it isn't a score anybody could have won by. */
export function games(text) {
  const all = String(text).split(/[,;]+/).map(g => g.trim()).filter(Boolean).map(g => g.match(/^(\d{1,2})\s*[-–—:]\s*(\d{1,2})$/)); if (!all.length || all.length > 5 || all.some(g => !g)) return null; const won = all.map(g => [+g[1], +g[2]]);
  const ours = won.filter(g => g[0] > g[1]).length; return won.some(g => g[0] === g[1]) || ours * 2 <= won.length || won[won.length - 1][0] < won[won.length - 1][1] ? null : won;
}
/** A real match between two sides on a ladder. Beating somebody above you moves you up: into their place, with everybody between moving down one, or by trading places. */
export function result(gym, { ladder, won, lost, score = '', day }) {
  const next = copy(gym), l = find(next, ladder), up = at(l, won), down = at(l, lost); if (up < 0 || down < 0) fail('Both have to be on the ladder.'); if (up === down) fail('Nobody plays themselves.'); if (!isDay(day)) fail('Pick the day it was played.'); if (score && !games(score)) fail('Write the score with the winner’s points first, like 11-7, 9-11, 11-8.');
  const was = l.places.map(p => key(p.who)); if (up > down) { if (l.rule === 'swap') [l.places[down], l.places[up]] = [l.places[up], l.places[down]]; else { const [one] = l.places.splice(up, 1); l.places.splice(down, 0, one); } moved(l, was, day); }
  next.results.unshift({ ladder, won: [...won], lost: [...lost], score: score ? games(score).map(g => g.join('–')).join(', ') : '', day, from: up + 1, to: Math.min(up, down) + 1 }); next.results = next.results.slice(0, 500); return next;
}

// Visitors and tournaments

/** Somebody from out of town came and beat somebody on a ladder. It's the place that counts, as it was that day. */
export function visit(gym, { who, ladder, beat, day }) {
  const next = copy(gym), l = find(next, ladder), i = at(l, beat), p = next.people[who]; if (!p) fail('Nobody here has that name.'); if (l.places.some(x => x.who.includes(who))) fail('They’re on the ladder here, so they aren’t visiting. Put it in as a result.'); if (i < 0) fail('Whoever they beat has to be on the ladder.'); if (!isDay(day)) fail('Pick the day it was played.');
  p.isVisitor = true; next.visits.unshift({ who, ladder, place: i + 1, beat: [...beat], day }); next.visits = next.visits.slice(0, MOST.visits); return next;
}
export function dropVisit(gym, i) { const next = copy(gym); next.visits.splice(i, 1); return next; }
/** A tournament that was played. `run` is the champions' way through it, the final last: who they met, and the score with the champions' points first. */
export function saveEvent(gym, e) {
  const next = copy(gym), name = line(e.name, MOST.event), sides = [e.first, e.second, ...(e.run ?? []).map(r => r.against)].filter(Boolean); if (!name) fail('Give the tournament a name.'); if (!isDay(e.day)) fail('Pick the day it was played.'); if (!e.first) fail('Pick who won it.');
  for (const s of sides) if (![1, 2].includes(s.length) || new Set(s).size !== s.length || s.length !== e.first.length) fail('Everybody in it plays alone, or everybody plays in pairs.'); if (sides.slice(1).some(s => s.some(w => e.first.includes(w)))) fail('The champions can’t have played themselves.');
  const run = (e.run ?? []).map(r => ({ round: line(r.round, 24), against: [...r.against], games: games(r.score) ?? fail(`Write the ${line(r.round, 24).toLowerCase() || 'score'} with the champions’ points first, like 11-7, 9-11, 11-8.`) })); if (run.length > 12) fail('Twelve matches is as many as fit.');
  const one = { id: e.id || fresh(Object.fromEntries(next.events.map(x => [x.id, 1]))), name, day: e.day, kind: line(e.kind, 24), field: Math.max(0, Math.min(999, e.field | 0)), seed: Math.max(0, Math.min(999, e.seed | 0)), first: [...e.first], second: e.second ? [...e.second] : run.length ? [...run[run.length - 1].against] : null, run, note: line(e.note, MOST.note) };
  next.events = [one, ...next.events.filter(x => x.id !== one.id)].sort((a, b) => b.day.localeCompare(a.day)); if (next.events.length > MOST.events) fail(`${MOST.events} tournaments is as many as fit.`); return { gym: next, id: one.id };
}
export function dropEvent(gym, id) { const next = copy(gym); next.events = next.events.filter(e => e.id !== id); return next; }

// What goes to the game

/** Puts it in the game as it is now. Moving up or down is counted from the last time, unless that was only a few days ago: then it's the same week, put right. */
export function send(gym, day) {
  if (!isDay(day)) fail('Pick a day.'); const next = copy(gym), order = Object.fromEntries(next.ladders.map(l => [l.id, l.places.map(p => key(p.who))])), last = next.sent, isNew = !last || days(last.day, day) >= 4;
  next.sent = { day: isNew ? day : last.day, on: day, order, before: isNew ? last?.order ?? null : last.before }; next.sent.said = JSON.stringify({ ...record(next), day: '' }); return next;
}
/** What the game gets, and nothing else: no names but the Legends' own, and nobody who hasn't said yes. */
export function record(gym) {
  const day = (gym.sent ?? fail('Nothing’s in the game yet.')).on ?? gym.sent.day, side = who => who.length === 1 ? who[0] : [...who], people = {}; for (const [id, p] of Object.entries(gym.people)) if (!missing(p)) people[id] = { name: p.name, looks: p.looks, ...(p.style && { style: p.style }), ...(p.from && { from: p.from }) };
  const was = (l, p, i) => { const before = gym.sent.before?.[l.id]; return before ? before.indexOf(key(p.who)) + 1 : i + 1; };
  const used = new Set(), use = who => (who ?? []).forEach(w => used.add(w)); for (const l of gym.ladders) l.places.forEach(p => use(p.who)); gym.visits.forEach(v => { used.add(v.who); use(v.beat); }); gym.events.forEach(e => { use(e.first); use(e.second); e.run.forEach(r => use(r.against)); });
  return { day, people: Object.fromEntries(Object.entries(people).filter(([id]) => used.has(id))), ladders: gym.ladders.filter(l => l.places.length).map(l => ({ id: l.id, name: l.name, places: l.places.map((p, i) => ({ who: side(p.who), was: was(l, p, i), since: p.since })) })),
    visits: gym.visits.map(v => ({ who: v.who, ladder: v.ladder, place: v.place, beat: side(v.beat), day: v.day })), events: gym.events.map(e => ({ id: e.id, name: e.name, day: e.day, kind: e.kind, field: e.field, seed: e.seed, first: side(e.first), ...(e.second && { second: side(e.second) }), note: e.note, run: e.run.map(r => ({ round: r.round, against: side(r.against), games: r.games })) })) };
}
/** Whether the game has everything that's here. */
export const isOut = gym => !!gym.sent && JSON.stringify({ ...record(gym), day: '' }) === gym.sent.said;
/** Who's written about by name without having said yes. What a tournament was like is in the gym's own words, and everybody can read them. */
export function unasked(gym) {
  for (const e of gym.events) for (const p of Object.values(gym.people)) if (missing(p)) { const first = p.label.split(' ')[0], said = `${e.name} ${e.note}`; if (said.toLowerCase().includes(p.label.toLowerCase()) && p.label.length > 2 || first.length > 1 && new RegExp(`(^|[^\\p{L}])${first.replace(/[^\p{L}\p{N}]/gu, '.')}($|[^\\p{L}])`, 'u').test(said)) return `${e.name} talks about ${first}, who hasn’t said yes to being in the game. Take the name out, or ask first.`; } return '';
}
/** A file from before, if that's what it is. */
export function opened(text, id) { let g; try { g = JSON.parse(text); } catch { fail('That isn’t a file from this page.'); } if (g?.v !== 1 || typeof g.people !== 'object' || ![g.ladders, g.results, g.visits, g.events].every(Array.isArray)) fail('That isn’t a file from this page.'); if (g.gym !== id) fail('That file is another gym’s.'); return g; }
