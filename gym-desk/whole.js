// Whether what a gym sends may go out to everybody who plays. Nobody reads it first, so this is strict: only what the desk writes, no links or phone numbers, and nothing rude.
// The page asks before it sends, and the service asks again, because anybody can send it anything.
const isDay = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d), isId = w => typeof w === 'string' && /^[a-z0-9-]{1,16}$/.test(w), isWhole = (n, most) => Number.isInteger(n) && n >= 0 && n <= most, isMap = o => !!o && typeof o === 'object' && !Array.isArray(o);
const isSide = s => isId(s) || Array.isArray(s) && s.length === 2 && s.every(isId) && s[0] !== s[1], isText = (t, most) => typeof t === 'string' && t.length <= most && !/[\u0000-\u001f\u007f<>\u200b-\u200f\u202a-\u202e\u2066-\u2069]/.test(t), has = (o, ...only) => isMap(o) && Object.keys(o).every(k => only.includes(k)), isList = (l, most, good) => Array.isArray(l) && l.length <= most && l.every(good);

/** Turned thirteen letters round, so that nobody has to read them here. The first kind counts on its own only, and the second anywhere. */
const turned = t => t.replace(/[a-z]/g, c => String.fromCharCode((c.charCodeAt(0) - 84) % 26 + 97)), alone = new Set(turned('nff nffubyr onfgneq ovgpu ovgpurf pbpx phz penc qvpx qlxr snt shpx ubzb wrex wvmm juber encr encvfg frk frkl fuvg fcvp fyhg gvgf gheq jnax jnaxre ergneq anmv uvgyre cravf inqvan intvan nahf cbea').split(' ')), anywhere = turned('shpx fuvg avttre avttn snttbg phag ovgpu juber ergneq uvgyre cbea').split(' ');
export function isRude(text) {
  const plain = String(text).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[013457@$!]/g, c => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' })[c]); const words = plain.split(/[^a-z]+/).filter(w => w && !/^(scunthorpe|shii?take)s?$/.test(w));
  // "f u c k" and "fuuuck" are words too.
  const spelled = words.some(w => w.length === 1) ? words.map(w => w.length === 1 ? w : ' ' + w + ' ').join('') : '', every = [...words, ...spelled.split(' ')].flatMap(w => [w, w.replace(/(.)\1+/g, '$1')]); return every.some(w => alone.has(w) || anywhere.some(r => w.includes(r)));
}
export const isReachable = text => /https?:|www\.|\b[\w-]+\.(com|net|org|io|co|app|me|tv|gg|us)\b|\S@\S|(^|\s)@\w/i.test(text) || (String(text).match(/\d[\d\s().-]{7,}\d/g) ?? []).some(n => n.replace(/\D/g, '').length >= 9);

/** What's wrong with a week, in words for whoever sent it. Empty when nothing is. */
export function problem(week) {
  const odd = 'Something in it isn’t what the desk writes.'; try {
    if (!has(week, 'day', 'people', 'ladders', 'visits', 'events') || !isDay(week.day) || !isMap(week.people) || Object.keys(week.people).length > 400) return odd;
    for (const [id, p] of Object.entries(week.people)) if (!isId(id) || !has(p, 'name', 'looks', 'style', 'from') || !isText(p.name, 14) || !p.name.trim() || !/^me1[0-9a-z]{0,200}$/.test(p.looks) || !isText(p.style ?? '', 30) || !isText(p.from ?? '', 24)) return odd;
    if (!isList(week.ladders, 6, l => has(l, 'id', 'name', 'places') && isId(l.id) && isText(l.name, 24) && isList(l.places, 60, p => has(p, 'who', 'was', 'since') && isSide(p.who) && isWhole(p.was, 60) && isDay(p.since)))) return odd;
    if (!isList(week.visits, 600, v => has(v, 'who', 'ladder', 'place', 'beat', 'day') && isId(v.who) && isId(v.ladder) && isWhole(v.place, 60) && isSide(v.beat) && isDay(v.day))) return odd;
    if (!isList(week.events, 80, e => has(e, 'id', 'name', 'day', 'kind', 'field', 'seed', 'first', 'second', 'note', 'run') && isId(e.id) && isText(e.name, 40) && isDay(e.day) && isText(e.kind, 24) && isText(e.note, 160) && isWhole(e.field, 999) && isWhole(e.seed, 999) && isSide(e.first) && (e.second === undefined || isSide(e.second))
      && isList(e.run, 12, r => has(r, 'round', 'against', 'games') && isText(r.round, 24) && isSide(r.against) && r.games.length > 0 && isList(r.games, 5, g => Array.isArray(g) && g.length === 2 && g.every(n => isWhole(n, 99)))))) return odd;
    const words = [...Object.values(week.people).flatMap(p => [p.name, p.from ?? '', p.style ?? '']), ...week.ladders.map(l => l.name), ...week.events.flatMap(e => [e.name, e.kind, e.note, ...e.run.map(r => r.round)])]; let found;
    if ((found = words.find(isRude))) return `“${found}” can’t go in the game. Change it and try again.`; if ((found = words.find(isReachable))) return `“${found}” has a link, an address or a phone number in it. Everybody can read this, so leave it out.`; return '';
  } catch { return odd; }
}
