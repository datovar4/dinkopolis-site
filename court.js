// The four shots, seen from the side of the court. Nothing here is needed to read the page.
{
  const shots = {
    dink: { title: 'Soft and low', text: 'You’re both up at the net, and the ball is below it. Nobody can hit down on a good dink, so be patient. Sooner or later one of them floats, and that’s yours.', path: 'M322 262Q430 178 508 300', x: 296, time: 900 },
    drop: { title: 'Short, from the back', text: 'You’re stuck at the baseline and they’re already at the net. A ball that dies in the kitchen can’t be attacked, and it buys you the time to walk up.', path: 'M112 252Q372 56 520 300', x: 86, time: 1150 },
    drive: { title: 'Fast and flat', text: 'The ball is sitting up above the net. That’s the one to hit hard: at their feet, at their body, or through the gap.', path: 'M226 222Q490 200 772 300', x: 200, time: 620 },
    lob: { title: 'Up and over', text: 'They’re leaning in, waiting for another soft one. Send it over their heads. Just don’t do it twice in a row.', path: 'M322 262Q560 -66 792 300', x: 296, time: 1600 },
  };
  const $ = (id) => document.getElementById(id);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const arc = $('arc'), ball = $('ball'), me = $('me'), spot = $('spot'), buttons = document.querySelectorAll('.shots button');
  let now, began = 0, seen = false, frame = 0;

  const place = (part) => {
    const p = arc.getPointAtLength(arc.getTotalLength() * part);
    ball.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${part * 400})`);
  };
  const step = (time) => {
    frame = 0;
    if (!seen || still.matches) return;
    const part = (time - began) / now.time;
    if (part > 1 + 900 / now.time) began = time;
    place(Math.max(0, Math.min(1, part)));
    frame = requestAnimationFrame(step);
  };
  const show = (name) => {
    now = shots[name];
    for (const b of buttons) b.setAttribute('aria-pressed', b.dataset.shot === name);
    $('shot-title').textContent = now.title;
    $('shot-text').textContent = now.text;
    arc.setAttribute('d', now.path);
    me.setAttribute('transform', `translate(${now.x} 300)`);
    spot.setAttribute('cx', arc.getPointAtLength(arc.getTotalLength()).x);
    began = performance.now();
    place(still.matches ? .5 : 0);
    if (!frame) frame = requestAnimationFrame(step);
  };
  for (const b of buttons) b.addEventListener('click', () => show(b.dataset.shot));
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !frame) frame = requestAnimationFrame(step); }).observe($('side'));
  show('drop');

  // The trailer has sound, so it only starts when asked.
  const trailer = $('trailer-film');
  const start = $('trailer-button');
  trailer.controls = false;
  start.hidden = false;
  start.addEventListener('click', () => { start.hidden = true; trailer.controls = true; trailer.focus({ preventScroll: true }); trailer.play().catch(() => {}); });
  trailer.addEventListener('ended', () => { trailer.controls = false; trailer.load(); start.hidden = false; });

  // The clip plays while it's on the screen, unless you'd rather things kept still.
  const film = $('film');
  const button = $('film-button');
  let stopped = still.matches;
  film.controls = false;
  button.hidden = false;
  const play = () => film.play().catch(() => {});
  new IntersectionObserver(([e]) => { if (e.isIntersecting && !stopped) play(); else film.pause(); }, { threshold: .4 }).observe(film);
  button.addEventListener('click', () => { stopped = !film.paused; if (stopped) film.pause(); else play(); });
  for (const kind of ['play', 'pause']) film.addEventListener(kind, () => { button.textContent = film.paused ? 'Play' : 'Pause'; });
}
