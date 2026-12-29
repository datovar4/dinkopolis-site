// Today's Point: five balls a day, the same five for everyone, here and in the game. The balls, the marks and the reasons come out of the game's own rules (`tools/export.sh`).
{
  const $ = (id) => document.getElementById(id);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const SIDES = ['left', 'middle', 'right'], TITLES = ['There’s a better one', 'That works', 'Smart!'], DOTS = ['🔴', '🟡', '🟢'];
  // How far over the net each one lands, and how high it goes on the way.
  const SHOTS = { dink: [.607, 30, 750], drop: [.633, 78, 1050], drive: [.83, 14, 520], lob: [.919, 190, 1400] };
  const nice = (s) => s.replace(/'/g, '’');
  const keyOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const dayBefore = (key) => { const [y, m, d] = key.split('-').map(Number); return keyOf(new Date(y, m - 1, d - 1)); };
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const dots = (marks) => marks.map((m) => DOTS[m]).join('');
  const inWords = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };

  // What's kept: today's marks and how many days in a row, on this device only.
  const kept = () => { try { return JSON.parse(localStorage.getItem('todaysPoint')) || {}; } catch { return {}; } };
  const keep = (it) => { try { localStorage.setItem('todaysPoint', JSON.stringify(it)); } catch { /* private browsing */ } };

  const today = keyOf(new Date());
  let friend = null, day = today, balls = [], words = [], at = 0, marks = [], aim = null, shot = null, isDone = false, flight = 0;

  // The court, seen from behind you.
  const NS = 'http://www.w3.org/2000/svg', court = $('court');
  const make = (name, attrs, parent) => { const e = document.createElementNS(NS, name); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.append(e); return e; };
  const K = .62, FLOOR = 318, DEEP = 256, HALF = 180;
  const size = (d) => 1 / (1 + K * d);
  const spot = (x, d, up = 0) => [200 + x * HALF * size(d), FLOOR - DEEP * (1 + K) * d * size(d) - up * size(d)];
  const shape = (...corners) => corners.map(([x, d]) => spot(x, d).map((n) => n.toFixed(1)).join(',')).join(' ');
  const line = (g, a, b, w = 3) => { const [x1, y1] = spot(...a), [x2, y2] = spot(...b); make('line', { x1, y1, x2, y2, stroke: '#fff', 'stroke-width': w, 'stroke-linecap': 'round' }, g); };

  const person = (g, x, d, shirt, isNear) => {
    const [px, py] = spot(x, d), k = size(d) * 1.18, p = make('g', { transform: `translate(${px.toFixed(1)} ${py.toFixed(1)}) scale(${k.toFixed(3)})` }, g);
    make('ellipse', { cx: 0, cy: 1, rx: 26, ry: 7, fill: '#0a3566', opacity: .45 }, p);
    for (const s of [-1, 1]) make('rect', { x: s * 8 - 5, y: -20, width: 10, height: 20, rx: 5, fill: '#2d1440' }, p);
    make('path', { d: 'M-16-15Q-18-48 0-48T16-15Z', fill: shirt }, p);
    const paddle = make('g', { transform: isNear ? 'translate(23 -30) rotate(18)' : 'translate(-23 -30) rotate(-18)' }, p);
    make('rect', { x: -2.5, y: 2, width: 5, height: 12, rx: 2.5, fill: '#2d1440' }, paddle); make('rect', { x: -9, y: -19, width: 18, height: 23, rx: 8, fill: '#ffd45c', stroke: '#2d1440', 'stroke-width': 2.5 }, paddle);
    make('circle', { cx: 0, cy: -65, r: 21, fill: isNear ? '#3a2418' : '#f0c39a' }, p);
    if (isNear) make('path', { d: 'M-15-51A21 21 0 0 0 15-51Q0-43-15-51Z', fill: '#8a5a3c' }, p);
    else { make('path', { d: 'M-21-66A21 21 0 0 1 21-66Q10-78 0-77T-21-66Z', fill: '#5b2f17' }, p); for (const s of [-1, 1]) make('circle', { cx: s * 7, cy: -62, r: 2.8, fill: '#2d1440' }, p); make('path', { d: 'M-5-53Q0-49 5-53', fill: 'none', stroke: '#2d1440', 'stroke-width': 2.4, 'stroke-linecap': 'round' }, p); }
  };
  const drawBall = (g, x, y, k) => { const b = make('g', { transform: `translate(${x} ${y}) scale(${k})` }, g); make('circle', { r: 11, fill: '#dcee2c', stroke: '#7f8f0a', 'stroke-width': 2 }, b); for (const [cx, cy] of [[-4, -4], [4, -3], [0, 3], [-5, 4], [5, 5]]) make('circle', { cx, cy, r: 1.8, fill: '#7f8f0a' }, b); return b; };

  let ballAt = null, ball = null, over = null;
  const draw = (q) => {
    court.replaceChildren(); cancelAnimationFrame(flight);
    make('polygon', { points: shape([-1.13, -.05], [1.13, -.05], [1.13, 1.06], [-1.13, 1.06]), fill: '#0b4a8b' }, court);
    make('polygon', { points: shape([-1, 0], [1, 0], [1, 1], [-1, 1]), fill: '#2f86d6' }, court);
    make('polygon', { points: shape([-1, .341], [1, .341], [1, .659], [-1, .659]), fill: '#5aa7ea' }, court);
    // Where it could go. The buttons underneath do the same.
    const zones = make('g', { id: 'zones' }, court);
    SIDES.forEach((name, i) => { const a = -1 + i * 2 / 3, b = a + 2 / 3, z = make('polygon', { points: shape([a, .5], [b, .5], [b, 1], [a, 1]), class: 'zone', 'data-side': i }, zones); z.addEventListener('click', () => pick(i, null)); });
    const lines = make('g', { 'pointer-events': 'none' }, court);
    for (const [a, b] of [[[-1, 0], [1, 0]], [[-1, 1], [1, 1]], [[-1, 0], [-1, 1]], [[1, 0], [1, 1]], [[-1, .341], [1, .341]], [[-1, .659], [1, .659]], [[0, 0], [0, .341]], [[0, .659], [0, 1]]]) line(lines, a, b);
    const people = make('g', { 'pointer-events': 'none' }, court);
    [...q.them].sort((a, b) => b[1] - a[1]).forEach(([x, d], i) => person(people, x, d, i ? '#b957d6' : '#e8553a', false));
    // The net, a little lower in the middle.
    const [lx, ly] = spot(-1.1, .5), [rx] = spot(1.1, .5), top = ly - 38;
    make('path', { d: `M${lx} ${ly}V${top}Q200 ${top + 6} ${rx} ${top}V${ly}Z`, fill: '#0a2f5c', opacity: .42 }, people); make('path', { d: `M${lx} ${top}Q200 ${top + 6} ${rx} ${top}`, fill: 'none', stroke: '#fff', 'stroke-width': 5, 'stroke-linecap': 'round' }, people);
    for (const x of [lx, rx]) make('line', { x1: x, y1: ly + 2, x2: x, y2: top - 2, stroke: '#2d1440', 'stroke-width': 5, 'stroke-linecap': 'round' }, people);
    over = make('g', { 'pointer-events': 'none' }, court);
    const near = make('g', { 'pointer-events': 'none' }, court), mates = [[...q.me, '#2fae66']]; if (q.mate) mates.push([...q.mate, '#f0a63c']);
    mates.sort((a, b) => b[1] - a[1]).forEach(([x, d, shirt]) => person(near, x, d, shirt, true));
    // The ball is in front of you, as high as it really is next to the net.
    const [x, d] = q.me, side = x > .6 ? -1 : 1, bx = x + side * .24, bd = d + .05, [gx, gy] = spot(bx, bd), [, by] = spot(bx, bd, q.high * 1.25);
    make('line', { x1: gx, y1: gy, x2: gx, y2: by, stroke: '#fff', 'stroke-width': 2, 'stroke-dasharray': '2 5' }, near); make('ellipse', { cx: gx, cy: gy, rx: 9, ry: 3, fill: '#0a3566', opacity: .55 }, near);
    ballAt = [bx, bd, gx, by]; ball = drawBall(near, gx, by, 1.05 * size(bd) + .1);
  };

  const fly = (name, side) => {
    const [deep, lift, time] = SHOTS[name], [bx, , x0, y0] = ballAt, d0 = ballAt[1], x1 = [-.72, 0, .72][side];
    const path = (t) => { const x = bx + (x1 - bx) * t, d = d0 + (deep - d0) * t, [, base] = spot(x, d); const start = y0 - spot(bx, d0)[1]; return [spot(x, d)[0], base + start * (1 - t) - lift * 4 * t * (1 - t) - (name === 'drive' ? 26 * Math.sin(Math.PI * t) : 0), size(d)]; };
    const trail = Array.from({ length: 41 }, (_, i) => path(i / 40)).map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
    make('path', { d: trail, fill: 'none', stroke: '#dcee2c', 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-dasharray': '1 10' }, over);
    const [ex, ey] = spot(x1, deep); make('ellipse', { cx: ex, cy: ey, rx: 15, ry: 6, fill: 'none', stroke: '#dcee2c', 'stroke-width': 3 }, over);
    const place = (t) => { const [x, y, k] = path(t); ball.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(1.05 * k + .1).toFixed(3)})`); };
    if (still.matches) return place(1);
    const began = performance.now(), step = (now) => { const t = Math.min(1, (now - began) / time); place(t); if (t < 1) flight = requestAnimationFrame(step); }; flight = requestAnimationFrame(step);
  };

  const tell = (parent, tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; parent.append(e); return e; };
  const row = (all) => { const p = document.createElement('p'); p.className = 'marks'; p.setAttribute('role', 'img'); p.setAttribute('aria-label', all.map((m) => ['missed', 'fair', 'smart'][m]).join(', ') || 'Nothing yet'); for (let i = 0; i < 5; i++) { const s = document.createElement('span'); s.className = `mark m${all[i] ?? ''}`; p.append(s); } return p; };

  // On a phone, whatever comes next has to be where you're looking.
  const see = (id, block) => { const r = $(id).getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) $(id).scrollIntoView({ block, behavior: still.matches ? 'auto' : 'smooth' }); };

  const next = () => {
    const q = balls[at]; aim = shot = null; isDone = false; draw(q);
    $('count').textContent = `Ball ${at + 1} of 5`; $('marks').replaceChildren(row(marks));
    $('say').textContent = nice(words[q.say]); $('height').textContent = nice(words[q.ball]); $('light').className = `light l${q.light}`;
    court.setAttribute('aria-label', `${nice(words[q.say])} ${nice(words[q.ball])}.`);
    const soft = $('soft'); soft.dataset.shot = q.soft; soft.textContent = q.soft === 'dink' ? 'Dink' : 'Drop';
    for (const b of document.querySelectorAll('#choose button')) b.setAttribute('aria-pressed', false);
    $('choose').hidden = false; $('verdict').hidden = true;
  };

  const pick = (side, name) => {
    if (isDone) return; if (side !== null) aim = side; if (name) shot = name;
    for (const b of document.querySelectorAll('#aims button')) b.setAttribute('aria-pressed', aim === +b.dataset.side);
    for (const b of document.querySelectorAll('#shots button')) b.setAttribute('aria-pressed', shot === b.dataset.shot);
    for (const z of document.querySelectorAll('.zone')) z.classList.toggle('on', aim === +z.dataset.side);
    if (aim !== null && shot) answer();
  };

  const answer = () => {
    const q = balls[at], names = [q.soft, 'drive', 'lob'], [mark, fault] = q.marks[names.indexOf(shot) * 3 + aim], [b, side] = q.best; isDone = true; marks.push(mark); fly(shot, aim);
    $('zones').classList.add('done'); $('marks').replaceChildren(row(marks)); $('choose').hidden = true;
    const v = $('words'); v.replaceChildren(); tell(v, 'h2', TITLES[mark], `v${mark}`);
    if (mark < 2) { if (fault >= 0) tell(v, 'p', nice(words[fault])); tell(v, 'p', `The coach would ${names[b]} it ${side === 1 ? 'down the middle' : `to the ${SIDES[side]}`}.`, 'coach'); }
    for (const why of q.why.slice(0, 2)) tell(v, 'p', nice(words[why])); if (q.from >= 0) tell(v, 'p', `The idea is from ${nice(words[q.from])}.`, 'from');
    $('on').textContent = at === 4 ? 'See your score' : 'Next ball'; $('verdict').hidden = false; $('on').focus({ preventScroll: true }); see('verdict', 'end');
  };

  const finish = (isAgain) => {
    let it = kept();
    if (day === today && !isAgain && it.day !== today) { const streak = it.day === dayBefore(today) ? (it.streak || 0) + 1 : 1; it = { day, marks, streak, best: Math.max(streak, it.best || 0) }; keep(it); }
    const score = sum(marks), r = $('result'); $('play').hidden = true; $('intro').hidden = true; $('over').hidden = false; r.replaceChildren();
    tell(r, 'h2', `${score} of 10`); r.append(row(marks));
    tell(r, 'p', isAgain ? 'That was today. Five new balls tomorrow.' : score >= 7 ? 'You’re seeing the court like a coach.' : score >= 5 ? 'Good eye. A few more days and it’ll be second nature.' : 'This is how it starts. Read the why each time, and come back tomorrow.');
    if (friend) { const gap = score - sum(friend.marks), f = document.createElement('div'); f.className = 'versus'; tell(f, 'b', 'Your friend'); f.append(row(friend.marks)); tell(f, 'p', gap === 0 ? 'Dead even.' : gap > 0 ? `You beat them by ${gap}.` : `They have you by ${-gap}.`); r.append(f); }
    if (day === today && it.streak > 1) tell(r, 'p', `🔥 ${it.streak} days in a row`, 'streak');
    $('send').textContent = friend ? 'Send yours back' : 'Send to a friend'; $('again').hidden = day === today; r.focus({ preventScroll: true }); see('title', 'start');
  };

  $('on').addEventListener('click', () => { if (++at < 5) { next(); $('count').focus({ preventScroll: true }); if (innerWidth < 860) see('play', 'start'); } else finish(false); });
  for (const b of document.querySelectorAll('#aims button')) b.addEventListener('click', () => pick(+b.dataset.side, null));
  for (const b of document.querySelectorAll('#shots button')) b.addEventListener('click', () => pick(null, b.dataset.shot));
  $('send').addEventListener('click', async () => {
    const text = `${friend ? 'Dinkopolis: my turn' : `Dinkopolis: Today’s Point, ${inWords(day)}`}\n${dots(marks)}\nSame five balls. Can you beat me?\n${location.origin}/today.html#${day}-${marks.join('')}`;
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); $('sent').textContent = 'Copied. Paste it to a friend.'; } } catch (e) { if (e.name !== 'AbortError') { $('sent').textContent = 'Couldn’t copy it. Here it is:'; $('plain').hidden = false; $('plain').textContent = text; } }
  });

  const start = async () => {
    const m = /^#(20\d\d-[01]\d-[0-3]\d)-([012]{5})$/.exec(location.hash); friend = null; day = today; at = 0; marks = [];
    if (m && m[1] <= today) { friend = { marks: [...m[2]].map(Number) }; day = m[1]; }
    if (friend) { $('open').href = `dinkopolis://five/${day}/${m[2]}`; $('open').hidden = !/iPhone|iPad|Macintosh.*Mobile/.test(navigator.userAgent); }
    $('over').hidden = true; $('play').hidden = false; $('intro').hidden = false; $('title').textContent = friend && day !== today ? 'Your friend’s five' : 'Today’s Point'; $('dare').hidden = !friend;
    try { const file = await (await fetch(`/points/${day.slice(0, 7)}.json`)).json(); words = file.words; balls = file.days[+day.slice(8) - 1]; if (!balls) throw 0; }
    catch { $('play').hidden = true; $('trouble').hidden = false; return; }
    const it = kept(); if (day === today && it.day === today && it.marks) { marks = it.marks; finish(true); } else next();
  };
  addEventListener('hashchange', start); $('again').addEventListener('click', () => { history.replaceState(null, '', location.pathname); start(); });
  start();
}
