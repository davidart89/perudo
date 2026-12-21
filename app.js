'use strict';
/* ---------- home, and the two tabs of a game ---------- */
// Home is a screen of its own: the cup, four ways to play and one quiet row, with no tab bar. A game of any kind (a linked table, the bots,
// a practice game, or this phone keeping score) has two tabs, Play and Table, and its header holds the Leave pill and a "?" for help.
// In the code the tabs are still `cup` and `score`; `rules` is the How to play screen, which opens over either.
let tab = 'cup', typed = false;
const inGame = () => Table.on || !!game, reading = () => !$('#rules').hidden; // reading: How to play is up
function frame() {
  const g = inGame(), sc = $('#score'); $('nav').hidden = !g; $('#more').hidden = g; $('#pill').hidden = !g; $('#help').hidden = !g;
  if (!g && sc.innerHTML) { sc.innerHTML = ''; delete sc.dataset.k; } // home has no Table tab: nothing of the last game stays behind in it
}
function go(t) {
  if (t !== 'score' || !inGame()) t = 'cup'; // home has the one screen
  // iPhones offer "Undo Typing" when shaken after typing. A quick reload clears that.
  if (typed) { try { sessionStorage.setItem('tab', t); sessionStorage.setItem('browser', '1'); } catch (e) {} location.reload(); return; }
  tab = t; peek(false); $('#confetti').hidden = true; ruleNote = ''; frame();
  for (const s of ['cup', 'score']) $('#' + s).hidden = s !== t;
  document.querySelectorAll('nav button').forEach(b => b.dataset.tab === t ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  ({ cup: drawCup, score: drawScore })[t](); placePops();
}
document.querySelectorAll('nav button').forEach(b => b.onclick = () => { Sound.init(); if (b.dataset.tab !== tab) { Sound.tap(); go(b.dataset.tab); } });

/* ---------- cup ---------- */
// phase: ready (waiting for a shake) > hidden (rolled, under the cup) > open (revealed)
let peekEnd = 0; // a tap just after peeking is probably a slip
let cup = Table.on ? store.get('mcup', { phase: 'ready', n: 5, dice: [] }) : store.get('cup', { phase: 'ready', n: 5, dice: [] });
let armed = false, motion = 'unknown', shaking = false, peeking = false, line = '';
const stage = $('#stage');
const SLOTS = { 1: [[180, 330]], 2: [[122, 328], [238, 332]], 3: [[84, 320], [180, 346], [276, 320]], 4: [[122, 276], [238, 278], [124, 376], [236, 374]], 5: [[84, 278], [180, 272], [276, 278], [130, 374], [230, 374]] };
const DIE = 169, BODY = [[40, 46], [45, 51], [44, 49], [39, 44]].map(b => b.map(n => n * DIE / 184)); // drawn size, and half the solid body of each of the four poses
const touching = ds => ds.some((a, i) => ds.some((b, j) => j > i && Math.abs(a.x - b.x) < BODY[a.v][0] + BODY[b.v][0] + 5 && Math.abs(a.y - b.y) < BODY[a.v][1] + BODY[b.v][1] + 5));
const save = () => store.set(Table.on ? 'mcup' : 'cup', cup);
const canRoll = () => cup.phase === 'ready' && cup.n > 0 && (!Table.on || Table.t.phase === 'roll');

function roll() {
  const faces = Array.from({ length: cup.n }, () => 1 + rand(6)).sort((a, b) => a - b);
  const scatter = tight => faces.map((f, i) => { const [x, y] = SLOTS[cup.n][i], j = tight ? 1 : 13; return { f, y: y + rand(j) - (j >> 1), x: x + rand(j) - (j >> 1), v: tight ? 3 : rand(4), r: rand(17) - 8 }; });
  let tries = 0; do cup.dice = scatter(tries >= 60); while (touching(cup.dice) && tries++ < 60); // scattered, but no two dice ever touch
  cup.phase = 'hidden'; delete cup.seen; line = ''; if (Table.on) { cup.rid = Table.t.rid; Table.rolled(cup.rid); } save();
}
async function arm() {
  Sound.init(); wake();
  if (armed) return; armed = true;
  const M = window.DeviceMotionEvent;
  if (!M) { motion = 'none'; return drawCup(); }
  if (M.requestPermission) { try { motion = await M.requestPermission() === 'granted' ? 'ok' : 'denied'; } catch (e) { motion = 'denied'; } }
  else motion = 'ok';
  if (motion === 'ok') addEventListener('devicemotion', onMotion);
  if (cup.phase === 'ready') drawCup();
}
let lastHit = 0, hits = 0, lastRattle = 0, began = 0, settle;
function onMotion(e) {
  if (tab !== 'cup' || !canRoll() || document.hidden || !$('#install').hidden || !$('#sheet').hidden || !$('#learn').hidden || reading()) return;
  const a = e.acceleration, g = e.accelerationIncludingGravity; let m = 0;
  if (a && a.x != null) m = Math.hypot(a.x, a.y, a.z); else if (g && g.x != null) m = Math.abs(Math.hypot(g.x, g.y, g.z) - 9.8);
  const now = performance.now();
  if (m > 11) {
    if (now - lastHit > 600) hits = 0;
    if (now - lastHit > 45 || !hits) { hits++; lastHit = now; }
    if (!shaking && hits >= 3) startShake();
  }
  if (shaking && m > 7) {
    if (now - lastRattle > 55) { lastRattle = now; const force = Math.min(1, m / 34); Sound.rattle(force, cup.n); buzz(Math.round(12 + force * 26)); swing(.6 + .7 * force); }
    clearTimeout(settle); settle = setTimeout(endShake, Math.max(420, 700 - (now - began)));
  }
}
function startShake() { shaking = true; began = performance.now(); clearTimeout(settle); settle = setTimeout(endShake, 700); swing(1, true); drawCup(); }
function endShake() {
  if (!shaking) return; shaking = false; hits = 0; if (!canRoll()) return drawCup(); roll(); Sound.slam(cup.n); buzz([80, 45, 30, 35, 18]); drawCup();
  stage.classList.add('landed'); clearTimeout(landing); landing = setTimeout(() => stage.classList.remove('landed'), 540); thump();
}
function rollForMe() {
  if (shaking || !canRoll()) return;
  shaking = true; swing(.85, true); drawCup(); let t = 0;
  const tick = setInterval(() => { Sound.rattle(.5 + .4 * Math.random(), cup.n); buzz(18); swing(.85 + .35 * Math.sin(Math.PI * t / 12)); if (++t > 12) { clearInterval(tick); endShake(); } }, 75); // the shake swells and eases off
}
function peek(on) {
  if (on === peeking || (on && (cup.phase !== 'hidden' || shaking))) return;
  peeking = on; if (!on) peekEnd = Date.now(); stage.classList.toggle('peek', on); pose(); Sound[on ? 'peek' : 'cover']();
  const b = $('#peek'); if (b) b.textContent = on ? 'Let go to cover' : 'Hold to peek';
  if (!on && Table.on && tab === 'cup') drawCup(); // catch up on anything that happened mid-peek
}
function remark() {
  const c = [0, 0, 0, 0, 0, 0, 0]; cup.dice.forEach(d => c[d.f]++);
  const best = Math.max(...c.slice(2)), n = cup.n, N = Rules.NAMES;
  if (n === 1) return c[1] ? 'A single one. Respect.' : 'One die and a dream.';
  if (c[1] === n) return 'All ones. Absolutely filthy.';
  if (c[1] >= 3) return c[1] + ' ones. Filthy.';
  if (n >= 4 && best + c[1] === n) return pick(['Every die counts. Nobody will believe it.', 'The perfect roll. Frame it.']);
  if (best >= 3) return pick([best + ' ' + N[c.lastIndexOf(best)] + '. Strong.', 'A proper roll, that.']);
  if (n >= 4 && best === 1 && !c[1]) return pick(['Absolute rubbish.', 'Bluffing it was, then.']);
  return pick(['Cups up!', 'The truth comes out.', 'Count them up.']);
}
let drawnDice = '';
// ---- How the cup and dice move. Every move starts from a change of pose (down, peek, open) or a roll, never from a redraw. ----
const lift = $('#lift'), jig = $('#jig'), still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const POSE = { down: [0, 0, 0], peek: [21, -249, -5], open: [-25, -300, 11] }, at = ([x, y, r]) => `translate(${x}px,${y}px) rotate(${r}deg)`, sq = (x, y) => `scale(${x},${y})`;
const DOWN = 'cubic-bezier(.11,0,.5,0)', UP = 'cubic-bezier(.5,1,.89,1)'; // falling, rising
const KNOCK = 240, GAP = 45, G = 1664; // ms from the lift to the first die knocking the table, and between dice: Sound.reveal clicks at the same moments (sound.js). G: how fast dice fall, in table units a second, squared
let posed = null, sweep = 0, landing = 0, amp = 1, lifting = null, squash = null, settled = '', flips = 0;
function swing(a, now) { amp = now ? a : amp * .55 + a * .45; stage.style.setProperty('--amp', amp.toFixed(2)); } // how hard the cup is being shaken
function thump() { // the table takes the slam: a jolt down and a small bounce back, harder after a harder shake
  const a = Math.max(.7, Math.min(1.3, amp)), y = n => `translateY(${(n * a).toFixed(1)}px)`; if (still() || !document.body.animate) return;
  document.body.animate([{ transform: 'none' }, { transform: y(6.5), offset: .22 }, { transform: y(-2.6), offset: .55 }, { transform: y(1), offset: .8 }, { transform: 'none' }], { duration: 280, delay: 88, easing: 'ease-out' });
}
function press(frames, ms, delay) { if (squash) squash.cancel(); squash = jig.animate(frames.map(([o, x, y]) => ({ offset: o, transform: sq(x, y), transformOrigin: '180px 432px' })), { duration: ms, delay: delay || 0, easing: 'ease-out' }); }
function pose() {
  const c = stage.classList, to = c.contains('open') ? 'open' : c.contains('peek') ? 'peek' : 'down', from = posed; posed = to;
  if (from !== null && from !== to && lift.animate) try { move(from, to); } catch (e) { } // an old browser just shows the new pose
}
function move(from, to) {
  const moving = lifting && lifting.playState === 'running', start = moving ? getComputedStyle(lift).transform : at(POSE[from]), end = at(POSE[to]);
  if (lifting) lifting.cancel(); if (squash) { squash.cancel(); squash = null; }
  if (still()) { // no travel: one fades out, the other fades in
    if (to !== 'down') strewn();
    lifting = lift.animate([{ transform: start, opacity: 1 }, { transform: start, opacity: 0, offset: .49 }, { transform: end, opacity: 0, offset: .5 }, { transform: end, opacity: 1 }], 150);
    return;
  }
  if (to === 'open') {
    // a hand whipping the cup away: press down, then up along an arc, the tilt swinging past and back
    const f = [{ transform: start, easing: 'ease-out' }], A = moving || from !== 'down' ? 0 : 80, T = 480, N = 14, [x0, y0, r0] = moving ? [0, 0, 0] : POSE[from], rise = [[0, 0]];
    if (A) f.push({ transform: at([x0 - 1, y0 + 5, r0 - 1.5]), offset: A / (A + T) });
    if (!moving) for (let k = 1; k <= N; k++) {
      const u = k / N, s = 1 - Math.pow(1 - Math.pow(u, 1.2), 3), q = 1 - s, bx = x0 + 34, by = y0 + (POSE.open[1] - y0) * .62;
      const x = q * q * x0 + 2 * q * s * bx + s * s * POSE.open[0], y = q * q * (y0 + (A ? 5 : 0)) + 2 * q * s * by + s * s * POSE.open[1];
      const r = r0 + (POSE.open[2] - r0) * s + 4.2 * Math.sin(Math.PI * Math.pow(u, 1.6)) - (A ? 1.5 * q * q : 0);
      f.push({ transform: at([x.toFixed(1), y.toFixed(1), r.toFixed(2)]), offset: (A + T * u) / (A + T) }); rise.push([A + T * u, y]);
    } else f.push({ transform: end });
    lifting = lift.animate(f, A + T);
    if (A) press([[0, 1, 1], [.3, 1.02, .968], [.62, .988, 1.02], [1, 1, 1]], 270);
    if (A) { const lay = strewn(); tumble(rise, lay); if (lay) tidy(lay, 1150); } // seen for the first time on the call: they land scattered, and are straightened once they lie still
  } else if (to === 'peek') {
    lifting = lift.animate([{ transform: start, easing: 'cubic-bezier(.3,.45,.35,1)' }, { transform: at([25, -263, -6.8]), offset: .62, easing: 'ease-in-out' }, { transform: end }], 240);
    const lay = from === 'down' ? strewn() : null; if (lay) tidy(lay, 520);
    if (from === 'down' && settled !== drawnDice) { // the first look after a roll: the dice are still rocking
      settled = drawnDice;
      [...document.querySelectorAll('#dice .tum')].forEach((g, i) => { const d = cup.dice[i]; if (!d) return; const w = (i % 2 ? 1 : -1) * (2.2 + Math.random() * 1.6), k = a => `translate(0,${a < 0 ? -1.2 : 0}px) rotate(${d.r + a}deg)`; g.animate([{ transform: k(w), easing: 'ease-in-out' }, { transform: k(-w * .55), easing: 'ease-in-out' }, { transform: k(w * .22), easing: 'ease-in-out' }, { transform: k(0) }], { duration: 300 + i * 12, delay: 40 + i * 22, fill: 'backwards' }); });
    }
  } else { // back down over the dice: a quick drop and a soft thud
    const ms = from === 'open' ? 170 : 130, hold = stay; stay = 0; // hold: a lost die is on its way out first
    lifting = lift.animate([{ transform: start }, { transform: end }], { duration: ms, delay: hold, fill: 'backwards', easing: 'cubic-bezier(.45,0,.85,.55)' });
    press([[0, 1, 1], [.28, 1.02, .97], [.62, .996, 1.007], [1, 1, 1]], 190, hold + ms - 10);
  }
}
// A lost die leaves. When the round ends and this player has one die fewer, one of the dice lying open (the one nearest an edge) is flicked off the
// side of the table, and the cup waits PART ms before it comes down over the rest. Nothing in the game waits for it: the next round has already begun,
// and a roll started meanwhile brings the cup straight down (`parted`). The knocks of Sound.lose (or gone, or palifico) play at this moment already.
const PART = 200, AWAY = 430; // ms the cup waits, and the die takes to go
let parting = 0, stay = 0, drawnFor = '';
const parted = () => { clearTimeout(parting); parting = 0; stage.classList.remove('parting'); };
const leave = () => { try { return part(); } catch (e) { return false; } }; // an old browser: the die is simply gone
function part() {
  const gs = [...$('#dice').children], far = g => Math.abs(g.transform.baseVal.getItem(0).matrix.e - 180), most = Math.max(...gs.map(far)), g = pick(gs.filter(x => far(x) > most - 15)), m = $('#table').getScreenCTM(); if (!g || !g.animate || !m) return false;
  const { e: x, f: y } = g.transform.baseVal.getItem(0).matrix, dir = x === 180 ? pick([-1, 1]) : Math.sign(x - 180), px = m.e + m.a * x, go = Math.min(900, (dir > 0 ? innerWidth - px : px) / m.a + 100), to = x + dir * go, turn = dir * (50 + Math.random() * 30), drift = Math.random() * 30 - 12;
  const at = (u, o) => ({ transform: `translate(${(x + (to - x) * u).toFixed(1)}px,${(y + drift * u).toFixed(1)}px) rotate(${(turn * u).toFixed(1)}deg)`, opacity: o });
  g.getAnimations().forEach(a => a.cancel()); $('#away').replaceChildren(g);
  g.animate([{ ...at(0, 1), easing: 'cubic-bezier(.3,0,.75,.45)' }, { ...at(.3, 1), offset: .4, easing: 'linear' }, { ...at(.86, 1), offset: .88, easing: 'linear' }, at(1, 0)], { duration: AWAY, fill: 'forwards' }).onfinish = () => g.remove();
  stage.classList.add('parting'); clearTimeout(parting); parting = setTimeout(parted, PART); stay = PART;
  return true;
}
// Scatter, then sort. The first time a roll is seen the dice lie where they fell: anywhere on their patch of table, at odd angles, in no order,
// never touching and never outside the picture. About half a second later they are straightened into their sorted places (the same dice all along:
// only where they lie changes). Once per roll (`cup.seen`); every later look finds them tidy. Reduce Motion: tidy from the start.
const LOOSE = { 4: [[[84, 300], [180, 288], [276, 300], [180, 384]], [[180, 274], [84, 362], [180, 374], [276, 362]]], 5: [[[130, 278], [230, 276], [84, 374], [180, 380], [276, 374]]] }; // other ways four or five dice fall when there is no room to throw them anywhere
const GLIDE = 380, STEP = 35; // ms each die takes to its place, and between one die setting off and the next
const corners = (p, v) => { const [w, h] = BODY[v], a = p.r * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => [p.x + x * c - y * s, p.y + x * s + y * c]); };
const apart = (A, B, gap) => [A, B].some(P => P.some((q, k) => { const r = P[(k + 1) % 4], nx = r[1] - q[1], ny = q[0] - r[0], L = Math.hypot(nx, ny), on = Q => Q.map(v => (v[0] * nx + v[1] * ny) / L), a = on(A), b = on(B); return Math.min(...a) > Math.max(...b) + gap || Math.min(...b) > Math.max(...a) + gap; })); // two turned dice with clear table between them
function strew() {
  const ds = cup.dice, n = ds.length, top = Math.min(...ds.map(d => d.y)) - 58, low = Math.max(...ds.map(d => d.y)), R = (a, b) => a + Math.random() * (b - a); // no higher than the tidy dice reach: the chat lines keep clear of that
  for (let t = 0; t < 200; t++) {
    const k = 1 - t / 200, free = n < 4 && t < 110, slots = pick([SLOTS[n], ...(LOOSE[n] || [])]), order = slots.map((s, i) => i).sort(() => Math.random() - .5);
    if (!free && n > 1 && slots === SLOTS[n] && order.filter((s, i) => s === i).length > n - 3) continue; // in the tidy rows at least three dice lie out of place
    const lay = ds.map((d, i) => { const r = d.r + (Math.random() < .5 ? -1 : 1) * R(7, 9 + 15 * k); if (free) return { x: R(52, 308), y: R(top + 58, Math.max(low, 372) + 10), r }; const [x, y] = slots[order[i]], j = 5 + 21 * k; return { x: x + R(-j, j), y: y + R(-j, j), r }; });
    const cs = lay.map((p, i) => corners(p, ds[i].v));
    if (cs.some(c => c.some(([x, y]) => x < 6 || x > 354 || y < top || y > 437))) continue;
    if (cs.some((a, i) => cs.some((b, j) => j > i && !apart(a, b, 5)))) continue;
    if (n === 1 && Math.abs(lay[0].x - ds[0].x) < 40) continue; // a single die should visibly lie somewhere else
    return lay;
  }
  return null;
}
function strewn() { // where the dice lie on first sight, or null when they have been seen (or can't be scattered)
  if (cup.seen || !cup.dice.length) return null; cup.seen = 1; save();
  if (still() || document.querySelectorAll('#dice .tum').length !== cup.dice.length) return null;
  try { return strew(); } catch (e) { return null; }
}
function tidy(lay, hold) {
  [...document.querySelectorAll('#dice .tum')].forEach((el, i) => {
    const d = cup.dice[i], p = lay[i], g = el.parentNode, wait = hold + i * STEP, T = wait + GLIDE, from = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) rotate(${(p.r - d.r).toFixed(1)}deg)`; if (!g.animate) return;
    g.animate([{ transform: from }, { transform: from, offset: wait / T, easing: 'cubic-bezier(.5,0,.2,1)' }, { transform: `translate(${d.x}px,${d.y}px) rotate(0deg)` }], { duration: T, fill: 'backwards' });
  });
}
// The dice come out from under the cup: each drops, knocks the table twice and settles, turning and skidding less each time.
function tumble(rise, lay) {
  const els = [...document.querySelectorAll('#dice .tum')], shown = [], run = ++flips, style = Table.me.bones;
  if (els.length !== cup.dice.length) return;
  const where = i => lay ? lay[i] : cup.dice[i], order = els.map((g, i) => i).sort((a, b) => where(b).y - where(a).y || a - b); // the nearest dice are out from under the rim first
  const clear = y => { for (let k = 1; k < rise.length; k++) if (rise[k][1] <= y) { const [t0, y0] = rise[k - 1], [t1, y1] = rise[k]; return t0 + (t1 - t0) * (y - y0) / (y1 - y0); } return 0; }; // when the rim of the cup has risen this far
  els.forEach((g, i) => {
    const d = cup.dice[i], img = g.firstChild; if (!g.animate) return;
    // each die lets go while the cup still hides it, and lands on its click: a longer fall starts higher, a short one is thrown down
    const land = KNOCK + order.indexOf(i) * GAP, wait = Math.max(land - 230, Math.min(land - 110, clear(where(i).y - 34 + 44 - 425) - 10)), t1 = land - wait, own = G / 2 * t1 * t1 / 1e6, high = Math.min(46, Math.max(own, 31 + Math.random() * 7)), p = Math.min(1, own / high);
    const FALL = `cubic-bezier(.333,${((1 - p) / 3).toFixed(3)},.667,${(1 - (1 + p) / 3).toFixed(3)})`;
    const turn = (Math.random() < .5 ? -1 : 1) * (14 + Math.random() * 8), slide = Math.max(-7, Math.min(7, (180 - where(i).x) * .06)) + Math.random() * 2 - 1, k = .94 + Math.random() * .13, h1 = 13.5 + Math.random() * 2, h2 = 3.6 + Math.random();
    const key = (x, y, r, sx, sy) => `translate(${x.toFixed(2)}px,${(y + (1 - sy) * 40).toFixed(2)}px) scale(${sx},${sy}) rotate(${(d.r + r).toFixed(2)}deg)`; // squashed against the table, not about its middle
    const a = 22 * k, b = 112 * k, c = 20 * k, e = 62 * k, T = t1 + a + 2 * b + c + 2 * e + 46 * k;
    let t = 0; const f = [], add = (ms, tf, easing) => { t += ms; f.push({ offset: Math.min(1, t / T), transform: tf, easing: easing || 'linear' }); };
    add(0, key(slide, -high, turn, 1, 1), FALL); f[0].opacity = 0;
    f.push({ offset: 1 / T, opacity: 1 });
    add(t1, key(slide * .42, 0, turn * .44, 1, 1), 'ease-out');                 // first knock
    add(a * .5, key(slide * .38, 0, turn * .4, 1.035, .945), 'ease-in');
    add(a * .5, key(slide * .34, 0, turn * .36, 1, 1), UP);
    add(b, key(slide * .2, -h1, turn * .18, .99, 1.01), DOWN);
    add(b, key(slide * .08, 0, turn * .05, 1, 1), 'ease-out');                  // second knock
    add(c * .5, key(slide * .06, 0, turn * .04, 1.016, .975), 'ease-in');
    add(c * .5, key(slide * .04, 0, turn * .03, 1, 1), UP);
    add(e, key(slide * .02, -h2, -turn * .03, 1, 1), DOWN);
    add(e, key(0, 0, -turn * .012, 1.008, .99), 'ease-out');                    // and it settles
    add(46 * k, key(0, 0, 0, 1, 1));
    const an = g.animate(f, { duration: T, delay: wait, fill: 'backwards' });
    // while it is in the air the die turns through its other poses, always the same face up (a number that changed in mid-air would look like a cheat); its own pose is back before it lands
    const real = img.getAttribute('href'), turns = [1, 2].map(n => Looks.die(style, d.f, (d.v + n + (turn > 0 ? 0 : 1)) % 4)), set = h => { if (img.getAttribute('href') !== h) img.setAttribute('href', h); }, last = wait + t1 - 34, half = wait + (t1 - 34) / 2;
    shown.push(() => { const ct = an.currentTime, on = an.playState === 'running' || an.playState === 'paused'; if (!on || ct == null || ct >= last) { set(real); return true; } if (ct >= wait) set(turns[ct < half ? 0 : 1]); });
    set(turns[0]); an.onfinish = an.oncancel = () => set(real);
  });
  const watch = () => { if (run !== flips) return shown.forEach(f => f()); if (shown.map(f => f()).some(done => !done)) requestAnimationFrame(watch); }; if (shown.length) requestAnimationFrame(watch);
}
const myDie = f => Looks.die(Table.me.bones, f, 3);
const preload = () => { for (let f = 1; f <= 6; f++) for (let i = 0; i < 4; i++) new Image().src = Looks.die(Table.me.bones, f, i); };
function drawCup() {
  $('#ways').hidden = inGame(); // the four ways to play stay on the home screen whatever the cup is doing
  const p = cup.phase, out = cup.n === 0;
  $('#style').hidden = !inGame() || (Table.on && (p !== 'ready' || shaking || ['open', 'pick'].includes(Table.t.phase))); // Style, in a game; on home it is in the quiet row
  const rc = $('#ruleschip'), rn = Table.on && Table.t.phase !== 'lobby' ? rulesName(rulesNow()) : ''; rc.hidden = !rn; if (rn && rc.textContent !== rn) { rc.textContent = rn; rc.setAttribute('aria-label', `Table rules: ${rn}`); } // which rules this table plays, in view all game
  stage.classList.toggle('open', p === 'open' && !(Table.on && Table.t.phase === 'open' && viewed !== Table.t.rid)); stage.classList.toggle('peek', peeking);
  const was = posed; stage.classList.toggle('shaking', shaking); stage.classList.toggle('idle', p === 'ready' && !shaking && !out);
  $('#cup').classList.toggle('reveal', Table.on && ['open', 'pick'].includes(Table.t.phase));
  const dice = p === 'ready' ? '' : cup.dice.map(d => `<g transform="translate(${d.x} ${d.y})"><g class="tum" transform="rotate(${d.r})"><image class="die" href="${Looks.die(Table.me.bones, d.f, d.v)}" x="${-DIE / 2}" y="${-DIE / 2}" width="${DIE}" height="${DIE}"/></g></g>`).join('');
  const mine = Table.on ? Table.t.room + ' ' + Table.t.game : '';
  if (parting && (dice || shaking)) { parted(); if (lifting && lifting.currentTime < PART) lifting.currentTime = PART; } // rolling again already: the cup doesn't wait
  if (dice !== drawnDice) { // only ever rewritten when the dice change, so a redraw can't set them moving again
    clearTimeout(sweep); drawnDice = dice;
    const lost = !dice && was === 'open' && !still() && tab === 'cup' && drawnFor === mine && $('#dice').children.length === cup.n + 1 && leave(); // one die fewer than lay here: it leaves before the cup comes down
    if (!dice && was !== 'down' && was && !still()) sweep = setTimeout(() => { if (!drawnDice) $('#dice').innerHTML = ''; }, 200 + (lost ? PART : 0)); // the cup comes down over them first
    else $('#dice').innerHTML = dice;
    drawnFor = mine;
  }
  pose();
  $('#dice').setAttribute('aria-label', p === 'open' || peeking ? cup.dice.map(d => d.f).join(', ') : '');
  $('#cupimg').setAttribute('aria-label', 'Dice cup');
  if (Table.on) return drawTableCup(); drawBoard(null);
  let say, b;
  const steps = `<div class="row"><span class="lbl">Your dice</span><div class="step"><button data-a="less" aria-label="One fewer die" ${cup.n <= 1 ? 'disabled' : ''}>−</button><b>${cup.n}</b><button data-a="more" aria-label="One more die" ${cup.n >= 5 ? 'disabled' : ''}>+</button></div>${cup.n < 5 ? '<button class="btn" data-a="fresh" style="flex:none">New game</button>' : ''}</div>`;
  if (out) { say = 'You’re out.<small>You’re now in charge of drinks and loud opinions.</small>'; b = '<button class="btn main" data-a="fresh">New game, five dice</button><button class="btn" data-a="oops">I’m not out, give me one back</button>'; }
  else if (shaking) { say = pick(['Shake it!', 'Give it some!', 'Wake them up!']); b = ''; }
  else if (p === 'ready') {
    say = !armed ? 'Tap the cup to pick it up' : motion === 'ok' ? (cup.n === 1 ? 'Last die. Shake for your life.' : 'Shake to roll') : motion === 'denied' ? 'Tap Roll to play<small>To shake instead, close the app fully, reopen it and allow motion.</small>' : 'Tap Roll to play';
    b = steps + `<button class="btn main" data-a="roll">Roll</button>`;
  } else if (p === 'hidden') { say = 'No peeking, you lot'; b = `<button class="btn main" id="peek">${peeking ? 'Let go to cover' : 'Hold to peek'}</button><button class="btn hot call" data-a="reveal">Dudo! Lift the cup</button>`; }
  else { if (!line) line = remark(); say = line; b = '<button class="btn main" data-a="kept">Next round</button><button class="btn" data-a="lost">I lost a die</button>'; }
  $('#say').innerHTML = say; $('#buttons').innerHTML = b;
  drawn = {};
  const pk = $('#peek'); if (pk) holdToPeek(pk); feel($('#buttons .call'));
}
function holdToPeek(el) {
  el.onpointerdown = e => { if (e.button) return; Sound.init(); try { el.setPointerCapture(e.pointerId); } catch (x) {} peek(true); };
  el.onpointerup = el.onpointercancel = el.onlostpointercapture = () => peek(false);
  el.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); peek(true); } };
  el.onkeyup = () => peek(false);
}
/* ---------- style: your own cup, everyone's table ---------- */
let musicOn = store.get('music', true);
const lookNow = () => Looks.table(Table.on ? Table.t.look : store.get('look', 'rosewood'));
const tableFree = () => !Table.on || Table.t.phase === 'lobby' || tableGame().winner != null; // a shared table only changes between games
let drawnTop = null;
function dress() { // put the chosen cup and table on screen
  const me = Table.me, k = Looks.cup(me.cup), l = lookNow(), c = $('#cupimg'); Sound.cup(k);
  if (c.getAttribute('href') !== Looks.cups[k].art) c.setAttribute('href', Looks.cups[k].art);
  const top = Looks.mark(k, me.mark) + (Table.on && isKing(me) ? Looks.crown : ''); if (top !== drawnTop) $('#mark').innerHTML = drawnTop = top;
  document.documentElement.dataset.look = l; drawPhoto(); Sound.music(musicOn ? l : ''); drawStyle();
}
// Your own photo as the table: kept on this phone only, never sent anywhere.
let photo = store.get('photo', ''), photoOn = !!photo && store.get('photoOn', false), photoUrl = '';
function photoSrc() {
  if (photo && !photoUrl) try { const b = atob(photo.split(',')[1]), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); photoUrl = URL.createObjectURL(new Blob([a], { type: 'image/jpeg' })); } catch (e) { photo = ''; photoOn = false; }
  return photoUrl;
}
function drawPhoto() { photoSrc();
  const r = document.documentElement; if (!photoOn) { delete r.dataset.photo; r.style.removeProperty('--wood'); } else if (!r.dataset.photo) { r.dataset.photo = 1; r.style.setProperty('--wood', `url(${photoUrl})`); }
  /* the phone's own bars take the table's base colour, which the top of the screen fades into */
  const m = document.querySelector('meta[name=theme-color]'), c = getComputedStyle(r).getPropertyValue('--base').trim(); if (m && c) m.content = c;
}
const usePhoto = on => { photoOn = on && !!photo; store.set('photoOn', photoOn); drawPhoto(); };
function choosePhoto() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.hidden = true; document.body.append(i); i.addEventListener('cancel', () => i.remove());
  i.onchange = () => {
    const f = i.files[0]; i.remove(); if (!f) return; const u = URL.createObjectURL(f), im = new Image(), oops = () => { const w = $('#who-table'); if (w) w.textContent = 'That photo didn’t work. Try another.'; Sound.bad(); };
    im.onerror = () => { URL.revokeObjectURL(u); oops(); };
    im.onload = () => {
      const k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      const d = c.toDataURL('image/jpeg', .8); store.set('photo', d); if (store.get('photo', '') !== d) return oops(); // no room left on this phone
      if (photoUrl) URL.revokeObjectURL(photoUrl); photo = d; photoUrl = ''; delete document.documentElement.dataset.photo; usePhoto(true); Sound.good(); dress();
    }; im.src = u;
  }; i.click();
}
const styling = () => !$('#sheet').hidden && $('#sheet').classList.contains('look');
function drawStyle() { // update in place, so the rows keep their scroll position
  if (!styling()) return; const s = $('#sheet'), me = Table.me, m = Looks.initials(me.mark), free = tableFree(), l = lookNow();
  s.querySelectorAll('[data-cup]').forEach(b => { b.setAttribute('aria-checked', b.dataset.cup === Looks.cup(me.cup)); b.firstElementChild.outerHTML = Looks.art(b.dataset.cup, m); });
  s.querySelectorAll('[data-bones]').forEach(b => b.setAttribute('aria-checked', b.dataset.bones === Looks.bones(me.bones)));
  s.querySelectorAll('[data-set]').forEach(b => { const x = Looks.sets[b.dataset.set]; b.setAttribute('aria-checked', x.cup === Looks.cup(me.cup) && x.dice === Looks.bones(me.bones) && ((x.table === l && !photoOn) || !free)); });
  s.querySelectorAll('[data-look]').forEach(b => { const now = b.dataset.look === l; b.setAttribute('aria-checked', now && !photoOn); b.disabled = !free && !(now && photoOn); });
  const ph = s.querySelector('[data-a=photo]'); ph.setAttribute('aria-checked', photoOn); ph.firstElementChild.style.backgroundImage = photo && photoUrl ? `url(${photoUrl})` : ''; ph.firstElementChild.innerHTML = photo ? '' : svg('add'); ph.lastChild.textContent = photoOn ? 'Change it' : 'Your photo';
  s.querySelectorAll('[data-letter]').forEach(b => b.disabled = m.length > 2); s.querySelector('.rub').disabled = !m;
  $('#who-table').textContent = photoOn ? 'Only you see your photo' : !Table.on || Table.local ? '' : free ? 'Changes for everyone' : 'Change it between games';
}
// One Style sheet. Opened from another sheet (from), closing it goes back there.
let styleFrom = null, draftName = null, draftCode = '';
const lookRow = () => { const me = Table.me; return `<button class="lookrow" data-a="look" aria-label="Your look: ${Looks.cups[Looks.cup(me.cup)].name} cup, ${Looks.dice[Looks.bones(me.bones)]} dice, ${photoOn ? 'your photo' : Looks.tables[lookNow()]} table. Change"><span>Your look</span>${Looks.art(me.cup, me.mark)}<u><img src="${Looks.die(me.bones, 5, 0)}" alt=""></u><i style="background-image:url(${photoOn && photoSrc() ? photoUrl : `art/mini-${lookNow()}.webp`})"></i><b>Change</b></button>`; };
function shut() { const back = styling() ? styleFrom : ruling() ? rulesFrom : sharing() ? shareFrom : null; styleFrom = rulesFrom = shareFrom = null; if (back) back(); else $('#sheet').hidden = true; } // close the sheet, or step back from Style, Table rules or Share to the sheet it came from
function openStyle(from) {
  Sound.init(); Sound.tap(); const s = $('#sheet'); s.classList.remove('high'); s.classList.add('look'); styleFrom = from || null;
  s.innerHTML = `<div class="pane" role="dialog" aria-modal="true" aria-label="Style"><div class="top">${from ? `<button class="icon" data-a="close" aria-label="Back" style="margin-left:-10px">${svg('back')}</button>` : ''}<h2>Style</h2>${from ? '<button class="exit" data-a="close">Done</button>' : `<button class="icon" data-a="close" aria-label="Close">${svg('x')}</button>`}</div>
    <div class="sub"><h3>Sets</h3><span>Or mix your own below</span></div><div class="swipe sets" role="radiogroup" aria-label="Sets">${Object.keys(Looks.sets).map(k => { const x = Looks.sets[k]; return `<button role="radio" data-set="${k}"><div style="background-image:url(art/mini-${x.table}.webp)">${Looks.art(x.cup, '')}<img src="${Looks.die(x.dice, 5, 0)}" alt=""></div>${x.name}</button>`; }).join('')}</div>
    <div class="sub"><h3>Your cup</h3></div><div class="swipe" role="radiogroup" aria-label="Your cup">${Object.keys(Looks.cups).map(k => `<button role="radio" data-cup="${k}"><svg></svg>${Looks.cups[k].name}</button>`).join('')}</div>
    <div class="sub"><h3>Your dice</h3></div><div class="swipe bones" role="radiogroup" aria-label="Your dice">${Object.keys(Looks.dice).map(k => `<button role="radio" data-bones="${k}"><img src="${Looks.die(k, 5, 0)}" alt="">${Looks.dice[k]}</button>`).join('')}</div>
    <div class="sub"><h3>Table</h3><span id="who-table"></span></div><div class="swipe" role="radiogroup" aria-label="Table">${Object.keys(Looks.tables).map(k => `<button role="radio" data-look="${k}"><img src="art/mini-${k}.webp" alt="">${Looks.tables[k]}</button>`).join('')}<button role="radio" data-a="photo"><div class="ph"></div>Your photo</button></div>
    <div class="sub"><h3>Initials on your cup</h3><span>Up to three</span></div><div class="pad"><div class="letters">${[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(c => `<button data-letter="${c}">${c}</button>`).join('')}<button class="rub" data-a="rub" aria-label="Delete last letter">${svg('back')}</button></div></div></div>`;
  s.hidden = false; drawStyle(); s.querySelectorAll('[aria-checked=true]').forEach(b => { b.parentNode.scrollLeft = b.offsetLeft - b.parentNode.offsetLeft - 130; });
}
$('#style').onclick = $('#mystyle').onclick = () => openStyle(null);
function restyle(b) { // a tap inside the Style sheet
  const d = b.dataset, m = Looks.initials(Table.me.mark);
  if (d.set) {
    const x = Looks.sets[d.set]; Table.style({ cup: x.cup, bones: x.dice }); preload(); Sound.cup(x.cup); Sound.slam(3); buzz(30);
    if (tableFree()) { usePhoto(false); store.set('look', x.table); if (Table.on && Table.t.look !== x.table) Table.set({ look: x.table }); }
  } else if (d.bones) { Table.style({ bones: d.bones }); preload(); Sound.rattle(.7, 3); }
  else if (d.cup) { Table.style({ cup: d.cup }); Sound.cup(d.cup); Sound.slam(0); buzz(30); }
  else if (d.letter && m.length < 3) { Table.style({ mark: m + d.letter }); Sound.tap(); }
  else if (d.a === 'rub') { Table.style({ mark: m.slice(0, -1) }); Sound.tap(); }
  else if (d.a === 'photo') { Sound.tap(); if (photoOn || !photo) return choosePhoto(); usePhoto(true); }
  else if (d.look && photoOn && d.look === lookNow()) { Sound.tap(); usePhoto(false); }
  else if (d.look && tableFree()) { usePhoto(false); store.set('look', d.look); Sound.tap(); if (Table.on && Table.t.look !== d.look) return Table.set({ look: d.look }); }
  dress(); if (!Table.on && tab === 'cup' && cup.phase !== 'ready' && !shaking) drawCup(); // dice on the table change with it
}
holdToPeek($('#cupimg'));
$('#cupimg').addEventListener('click', () => { if (cup.phase === 'ready') { if (!armed) { arm(); Sound.tap(); } } else arm(); });
$('#buttons').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a;
  arm(); if (!a || b.disabled) return;
  if (Table.on && a !== 'roll') return tableAction(a, b);
  if (a === 'roll') return rollForMe();
  if (a === 'reveal') {
    if (Date.now() - peekEnd < 450) return;
    cup.phase = 'open'; save(); Sound.reveal(cup.n); buzz(40); return drawCup();
  }
  if (a === 'less') cup.n--; if (a === 'more') cup.n++; if (a === 'fresh') cup.n = 5; if (a === 'oops') cup.n = 1;
  if (a === 'kept' || a === 'lost') { cup.phase = 'ready'; cup.dice = []; if (a === 'lost') cup.n--; }
  if (a === 'lost') cup.n ? Sound.lose() : Sound.gone(); else Sound.tap();
  line = ''; hits = 0; save(); drawCup();
};
document.addEventListener('contextmenu', e => { if (!e.target.closest('input')) e.preventDefault(); });

/* ---------- score ---------- */
// Finished games are kept in "games" so lifetime wins can be added later.
let game = store.get('game', null), names = store.get('names', ['', '', '']), quip = '';
const LOSE = ['{} drops one. Tragic.', '{} pays the price.', 'One less for {}.', '{} got caught.', 'The table thanks {}.', '{} will be quiet for a minute.'];
const OUT = ['{} is out. Get the drinks in.', 'Goodbye, {}.', '{} is gone. Say something nice.'];
const WIN = ['Everyone else buys.', 'Insufferable until next time.', 'Liar of the night.', 'Never in doubt. Allegedly.'];
const fill = (a, n) => pick(a).replace('{}', n);
let games = store.get('games', []), allPast = false; if (!Array.isArray(games)) games = [];
const setGames = g => { games = g; store.set('games', g); };
const inRoom = x => x.linked && (Table.t.club ? x.club === Table.t.club || x.room === Table.t.room : x.room === Table.t.room);
const past = () => (Table.on ? games.filter(inRoom) : games.filter(x => !x.linked)).sort((a, b) => a.ended < b.ended ? 1 : -1); // newest first
// The king is whoever won the last finished game, here or at this table.
const isKing = p => { const t = Table.t, g = t.phase === 'lobby' ? null : tableGame(); if (g && g.winner != null) return t.players[g.winner].id === p.id; const l = past().find(x => x.id !== t.game); return !!l && (l.wid ? l.wid === p.id : l.winner === p.name); };
const soloKing = () => { const l = past().find(x => !game || x.id !== game.id); return l ? l.winner : ''; };
const crownBy = on => on ? svg('crown', 'king') : '';
function wins(list) { // everyone's total, from every game this phone knows about. Goes by phone, so a new name keeps its wins
  const name = {}, n = {}; for (const x of list || past()) { const k = x.wid || x.winner; name[k] = name[k] || x.winner; n[name[k]] = (n[name[k]] || 0) + 1; } return Object.entries(n).sort((a, b) => b[1] - a[1]);
}
function pastCard(p) { // one tight line per game. p: the games to list; left out, the ones that belong to this table or room
  const all = !!p; p = p || past(); if (!p.length) return ''; const show = allPast ? p : p.slice(0, 8);
  return `<div class="card past">${p.length > 1 ? `<h3>Wins</h3><div class="tally">${wins(all ? p : null).map(([n, k]) => `<span>${esc(n)}<b>${k}</b></span>`).join('')}</div>` : ''}<h3>Past games</h3>${show.map(x => { const d = new Date(x.ended); return `<p><time>${d.toLocaleDateString([], { day: 'numeric', month: 'short' })} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time><span>${esc(x.players.join(', '))}</span><b>${crownBy(true)}${esc(x.winner)}</b></p>`; }).join('')}${p.length > 8 ? `<button class="link" data-a="past">${allPast ? 'Show fewer' : `Show all ${p.length}`}</button>` : ''}</div>`;
}
function takeGames(list) { // merge games another phone remembers; returns true if it is missing some of ours
  const had = new Map(games.map(x => [x.id, x])), theirs = new Set(), word = (s, n) => typeof s === 'string' && s.length > 0 && s.length <= n, fresh = [];
  for (const x of list.slice(0, 40)) {
    if (!x || typeof x.id !== 'number' || !Array.isArray(x.players) || x.players.length < 2 || x.players.length > 8 || !x.players.every(n => word(n, 20)) || !x.players.includes(x.winner) || !word(x.ended, 30) || isNaN(new Date(x.ended)) || new Date(x.ended) > Date.now() + 864e5) continue;
    theirs.add(x.id); if (had.has(x.id) || unfinished(x.id)) continue; had.set(x.id, x);
    fresh.push({ id: x.id, ended: new Date(x.ended).toISOString(), players: x.players, winner: x.winner, order: Array.isArray(x.order) ? x.order.filter(n => x.players.includes(n)) : [], wid: word(x.wid, 40) ? x.wid : '', room: word(x.room, 40) ? x.room : '', club: Table.t.club || null, linked: true });
  }
  if (fresh.length) { setGames([...games, ...fresh]); onTable(Table.t); }
  return giveGames().some(x => !theirs.has(x.id));
}
const unfinished = id => id === Table.t.game && tableGame().winner == null; // its last die may have been undone
// Past games, from home: every finished game this phone knows about, newest first, whichever way it was played.
function openPast(keep) {
  if (!keep) { Sound.init(); Sound.tap(); allPast = false; } const s = $('#sheet'), all = [...games].sort((a, b) => a.ended < b.ended ? 1 : -1);
  s.innerHTML = `<div class="pane" id="pastsheet" role="dialog" aria-modal="true" aria-label="Past games">${sheetTop('Past games')}${all.length ? pastCard(all).replace('<h3>Past games</h3>', '') : '<p class="dim" style="margin-top:6px">No games yet. Every game you finish is listed here: the date, who played and who won.</p>'}</div>`;
  s.classList.remove('look', 'high'); s.hidden = false;
}
const giveGames = () => past().filter(x => !unfinished(x.id)).slice(0, 40).map(({ id, ended, players, winner, order, wid, room }) => ({ id, ended, players, winner, order, wid, room }));
// Saved rooms: a code your group always uses. Everyone at the table gets it.
let rooms = store.get('rooms', []);
function saveRoom() {
  const t = Table.t, was = rooms.find(r => r.club === t.club), names = [...new Set([...(was ? was.names : []), ...Table.here().filter(p => !Table.isBot(p.id)).map(p => p.name)])].slice(-8);
  if (games.some(x => x.room === t.room && x.club !== t.club)) setGames(games.map(x => x.room === t.room ? Object.assign({}, x, { club: t.club }) : x)); // tonight's earlier games join the room
  if (was && was.code === Table.code && was.room === t.room && String(was.names) === String(names)) return;
  rooms = [{ code: Table.code, club: t.club, room: t.room, names }, ...rooms.filter(r => r.club !== t.club && !(r.code === Table.code && r.room === t.room))].slice(0, 6); store.set('rooms', rooms);
}
function record(done) {
  const all = games.filter(g => g.id !== game.id);
  if (done) { const s = soloGame(); all.push({ id: game.id, ended: new Date().toISOString(), players: game.players, winner: game.players[s.winner], order: [s.winner, ...[...s.out].reverse()].map(i => game.players[i]) }); }
  setGames(all);
}
function drawScore(hit) {
  const el = $('#score');
  if (Table.on) return drawTableScore(); delete el.dataset.k; if (!game) return void (el.innerHTML = '');
  const s = soloGame(), P = game.players;
  if (s.winner != null) {
    el.innerHTML = `<div class="card winner"><h3>Winner</h3><div class="big">${esc(P[s.winner])}</div><p class="dim">${esc(quip || WIN[0])}</p><ol class="places">${[...s.out].reverse().map((p, i) => `<li>${i + 2}. ${esc(P[p])}</li>`).join('')}</ol></div>
    <div class="stack"><button class="btn main" data-a="again">Play again</button><button class="btn" data-a="players">Change players</button>${giveBack()}</div>${pastCard()}`;
    return;
  }
  const king = soloKing(), cz = soloCalza(s); if (!cz) gaining = false; // gaining: the next tap gives a die back (a Calza that was exactly right)
  el.innerHTML = `<div class="card status ${s.palifico ? 'pal' : ''}"><b>${s.total}</b><div><strong>${s.palifico ? 'Palifico! Ones aren’t wild.' : 'dice in play'}</strong>${gaining ? 'Tap whoever called Calza and was exactly right.' : `${noPal(s) ? noPal(s) + '. ' : ''}${s.starter == null ? 'Tap whoever loses a die.' : esc(P[s.starter]) + ' starts' + (s.palifico ? ' and sets the face.' : '.')} ${esc(quip)}`}</div></div>
  ${P.map((n, i) => `<button class="player ${s.starter === i ? 'next' : ''} ${hit === i ? 'hit' : ''}" data-p="${i}" ${s.left[i] ? '' : 'disabled'} aria-label="${esc(n)}, ${s.left[i]} dice. ${gaining ? 'Tap to give one back.' : 'Tap to lose one.'}"><span class="n">${esc(n)}${crownBy(n === king)}</span><span class="pips">${s.left[i] ? [0, 1, 2, 3, 4].map(k => `<i class="${k < s.left[i] ? '' : 'off'}"></i>`).join('') : 'Out'}</span></button>`).join('')}
  ${cz || game.losses.length ? `<div class="stack" style="margin-top:14px">${cz ? `<button class="btn" data-a="won" aria-pressed="${gaining}">${gaining ? 'Cancel' : 'Calza: someone won a die back'}</button>` : ''}${game.losses.length && !gaining ? giveBack() : ''}</div>` : ''}`;
}
let gaining = false;
const soloCalza = s => !!(game.calza != null ? game.calza : myRules.calza) && Rules.canCalza(s); // Calza is on for this game and can be called this round
const giveBack = () => { const l = game.losses[game.losses.length - 1], n = esc(game.players[l < 0 ? -1 - l : l]); return `<button class="btn giveback" data-a="undo">${l < 0 ? `Undo <i>${n}</i>’s Calza` : `Give <i>${n}</i>’s die back`}</button>`; }; // the phone that keeps score can always take the last tap back, and the button says whose
const keepGame = () => { if (game) game.at = Date.now(); store.set('game', game); }; // at: the last tap, so a game left unfinished days ago doesn't keep the phone off the home screen (see the start-up line at the foot)
function begin(players) { game = { id: Date.now(), players, losses: [], duel: myRules.duel, calza: myRules.calza }; quip = ''; gaining = false; keepGame(); }
// Keep score, the fourth way to play: one phone, a game in person. It asks who is playing, in a sheet like the other ways in.
function openKeep(keep) {
  if (!keep) { Sound.init(); Sound.tap(); } const s = $('#sheet');
  s.innerHTML = `<div class="pane" id="keepsheet" role="dialog" aria-modal="true" aria-label="Keep score">${sheetTop('Who’s playing?')}<p class="dim">A game in person, with this phone keeping score. Enter names in the order you’re sitting.</p><div style="margin-top:6px">${names.map((n, i) => `<div class="name"><span>${i + 1}</span><input value="${esc(n)}" data-i="${i}" placeholder="Name" maxlength="16" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="next" aria-label="Player ${i + 1}">${names.length > 2 ? `<button class="icon" data-a="del" data-i="${i}" aria-label="Remove player ${i + 1}">${svg('x')}</button>` : ''}</div>`).join('')}</div>
    ${rulesRow('Change', myRules)}<div class="stack">${names.length < 8 ? '<button class="btn" data-a="add">Add player</button>' : ''}<button class="btn main" data-a="start">Start game</button><p class="center" id="err" role="alert"></p></div></div>`;
  s.classList.remove('look'); s.classList.add('high'); s.hidden = false;
}
function keepTap(a, b) { // a tap inside that sheet
  Sound.tap();
  if (a === 'add') { names.push(''); store.set('names', names); openKeep(true); const i = document.querySelectorAll('.name input'); return i[i.length - 1].focus(); }
  if (a === 'del') { names.splice(+b.dataset.i, 1); store.set('names', names); return openKeep(true); }
  if (a === 'start') {
    const ok = names.map(n => n.trim()).filter(Boolean);
    if (ok.length < 2) { $('#err').textContent = 'You need at least two players.'; return; }
    if (new Set(ok.map(n => n.toLowerCase())).size < ok.length) { $('#err').textContent = 'Two players share a name. Change one so the scores stay straight.'; return; }
    names = ok; store.set('names', names); begin(ok); $('#sheet').hidden = true; return go('score');
  }
}
$('#score').addEventListener('scroll', e => e.currentTarget.classList.toggle('scrolled', e.currentTarget.scrollTop > 1), { passive: true }); // the top edge fades only once something has scrolled under the header
$('#score').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; Sound.init(); wake();
  if (b.dataset.rule) return ruleTap(b.dataset.rule);
  if (Table.on) return tableAction(b.dataset.a, b);
  if (b.dataset.p) {
    const p = +b.dataset.p, n = game.players[p];
    if (gaining) { const full = soloGame().left[p] >= 5; gaining = false; game.losses.push(Rules.won(p)); keepGame(); buzz(30); Sound.good(); quip = full ? `${n} was exactly right, and already has five dice.` : `${n} takes a die back.`; return drawScore(); }
    game.losses.push(p); keepGame();
    const s = soloGame(); buzz(30);
    if (s.winner != null) { record(true); quip = pick(WIN); Sound.win(); party(); }
    else if (!s.left[p]) { quip = fill(OUT, n); Sound.gone(); }
    else if (s.palifico) { quip = ''; Sound.palifico(); }
    else { quip = fill(LOSE, n); Sound.lose(); }
    if (s.winner != null) $('#score').scrollTop = 0;
    return drawScore(p);
  }
  const a = b.dataset.a; Sound.tap(); if (a === 'past') allPast = !allPast;
  if (a === 'won') { gaining = !gaining; return drawScore(); } gaining = false;
  if (a === 'undo') { if (!game.losses.length) return; const won = soloGame().winner != null; if (won) record(false); const l = game.losses.pop(); quip = l < 0 ? `${game.players[-1 - l]}’s Calza is undone.` : game.players[l] + ' has the die back.'; keepGame(); }
  if (a === 'again') begin(game.players);
  if (a === 'players') { endKeep(); return openKeep(true); } // home again, with the names up to change
  drawScore();
};
function endKeep() { game = null; quip = ''; gaining = false; store.set('game', null); drawPill(); go('cup'); } // the score game is over: back to the home screen
function party() {
  if (calm) return; const c = $('#confetti'), x = c.getContext('2d'), d = Math.min(2, devicePixelRatio || 1);
  c.hidden = false; const W = c.width = innerWidth * d, H = c.height = innerHeight * d;
  const cols = ['#f3e8d2', '#b3331f', '#e0a04a', '#2f7f79', '#d9c5a0', '#7d2a4d'];
  const ps = Array.from({ length: 170 }, (_, i) => { const l = i % 2, v = (9 + Math.random() * 15) * d, t = (l ? -.5 : -2.64) + (Math.random() - .5) * .9 - (l ? .55 : -.55); return { x: l ? 0 : W, y: H * .75, vx: Math.cos(t) * v, vy: Math.sin(t) * v * 1.35, r: Math.random() * 6, s: (5 + Math.random() * 6) * d, c: cols[i % 6], w: .1 + Math.random() * .2 }; });
  let f = 0; (function step() {
    x.clearRect(0, 0, W, H);
    for (const p of ps) { p.vy += .33 * d; p.vx *= .985; p.vy *= .985; p.x += p.vx + Math.sin(f * p.w) * d; p.y += p.vy; p.r += p.w; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.scale(1, Math.cos(f * p.w)); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .66); x.restore(); }
    if (++f < 260 && !c.hidden) requestAnimationFrame(step); else c.hidden = true;
  })();
}

/* ---------- linked table ---------- */
let sel = null;
const tableGame = () => Table.game(); // dice left, starter and palifico, from who lost each die and who won one back (table.js)
const soloGame = () => Rules.gameState(game.players, game.losses, 5, { duel: game.duel != null ? game.duel : myRules.duel });
const seatNo = () => Table.t.players.findIndex(p => p.id === Table.me.id);
const starter = g => g.starter == null ? Table.t.first : g.starter;
const lastBid = () => Table.t.bids[Table.t.bids.length - 1] || null;
const bidRules = g => ({ strict: !!Table.t.strict, palifico: g.palifico, total: g.total, ones: !!Table.t.ones, same: !!Table.t.same, free: !!Table.t.flip && g.palifico && g.left[seatNo()] === 1 }); // free: on my last die, at a table that lets me change the face in palifico
const turn = g => { const l = lastBid(); return l ? Rules.nextAlive(g.left, l.i) : starter(g); };
const pluralDie = (q, f) => `<span class="bidbig" aria-label="${Rules.say(q, f)}">${q}<em>×</em><img src="${myDie(f)}" alt=""></span>`;
// "Bid in the app" is how a table plays, not a rule, so it keeps its own switch beside the Table rules.
const tapSwitch = short => Table.local ? '' : `<button class="switch box${short ? ' one' : ''}" role="switch" aria-checked="${!!Table.t.tap}" data-a="tap" ${Table.bots.length ? 'disabled' : ''}><span>Bid in the app<small>${Table.bots.length ? short ? 'On while bots play.' : 'Stays on while bots are playing.' : Table.t.tap ? short ? 'Tap your bids, from anywhere.' : 'Tap your bids. Works from anywhere.' : short ? 'Off: bid out loud.' : 'Off: bid out loud, in the same room or over the phone.'}</small></span><i></i></button>`;
const anyone = () => Table.t.anyone !== false;
const mayCall = (g, i) => { const l = lastBid(); return !waiting().length && g.left[i] > 0 && (!Table.t.tap || (!!l && l.i !== i && (anyone() || turn(g) === i))); };
// Whoever lost can move on straight away; otherwise the next round starts by itself after 3 seconds. After 15, anyone can, in case a phone has gone.
const HOLD = window.PERUDO_HOLD || 3000;
let up = { rid: '', at: 0, full: 0, due: 0 }, choice = null, coachWait = () => false; // coachWait: in a practice game the coach is explaining something, so the game waits (learn.js)
function verdict(g) { // tapped bids only: did the bid hold, and who pays?
  const t = Table.t, l = lastBid(), c = t.players.findIndex(p => p.id === t.by); if (!t.tap || t.phase !== 'open' || !l || c < 0) return null;
  const all = shown(); if (t.players.some((p, k) => g.left[k] && !all[p.id])) return null;
  const n = Rules.count(Object.values(all).flat(), l.f, g.palifico), loser = Table.czCall ? c : n >= l.q ? c : l.i;
  if (Table.czCall && n === l.q) return { n, cz: true, exact: true, gain: c, full: g.left[c] >= 5, loser: -1, next: c }; // Calza, exactly right: the caller takes a die back and starts
  return { n, cz: Table.czCall, loser, next: g.left[loser] > 1 ? loser : Rules.nextAlive(g.left, loser) }; // a Calza that isn't exact costs the caller a die
}
const payUp = v => v.exact ? Table.gain(v.gain) : Table.lose(v.loser); // end the round the way the count came out
// What a call came to, for the Last round card (nm: seat to name).
const fate = (v, nm) => !v.cz ? `${nm(v.loser)} lost a die.` : !v.exact ? `Not exact: ${nm(v.loser)} lost a die.` : v.full ? `Exactly right. ${nm(v.gain)} already had five dice.` : `Exactly right: ${nm(v.gain)} took a die back.`;
function holdUp() {
  const t = Table.t, now = Date.now(); if (t.phase !== 'open') return { left: 0, any: true };
  if (up.rid !== t.rid) up = { rid: t.rid, at: now, full: 0, due: 0 };
  const g = tableGame(), all = shown(); if (!up.full && viewed === t.rid && !t.players.some((p, k) => g.left[k] && !all[p.id])) { up.full = now; up.due = Math.max(now, up.at + 2500) + HOLD; } // give phones still on the Dudo screen their 3 seconds too
  return { left: up.full ? Math.max(0, Math.ceil((up.due - now) / 1000)) : HOLD / 1000, ms: up.due - up.full, full: !!up.full, any: now - up.at > 15000 };
}
function keepHand() { // the round just called, for the Last round card on the Table tab and the winner screen
  const t = Table.on && Table.t; if (!t || t.phase !== 'open' || (lastHand && lastHand.rid === t.rid) || !holdUp().full) return;
  const g = tableGame(), all = shown(), v = verdict(g), l = lastBid(), c = [0, 0, 0, 0, 0, 0, 0], nm = k => esc(t.players[k].name); Object.values(all).flat().forEach(f => c[f]++);
  lastHand = { rid: t.rid, n: t.n, pal: g.palifico, text: v && l ? `${nm(l.i)} bid ${sumUp(c, l, g.palifico).text}` : '', lost: v ? fate(v, nm) : '', cz: Table.czCall, by: esc((t.players.find(p => p.id === t.by) || {}).name || ''), bids: t.bids.map(x => [t.players[x.i].name, Rules.say(x.q, x.f)]), rows: t.players.map(p => [p.name, all[p.id]]).filter(x => x[1]) };
}
setInterval(() => {
  keepHand(); if (!Table.on || Table.t.phase !== 'open' || tab !== 'cup' || shaking) return; drawCup();
  const h = holdUp(), v = h.full && !h.left && $('#sheet').hidden && !reading() && !document.hidden && !coachWait() ? verdict(tableGame()) : null; if (v && v.next === seatNo()) payUp(v); // looking at the score, the help or the chat holds it
}, 400);
// Keep the game moving: a tap on the shoulder for whoever everyone is waiting for.
let slow = { key: '', at: 0, n: 0 };
setInterval(() => {
  if (!Table.on || Table.t.phase !== 'roll' || document.hidden || Table.t.practice) return; const g = tableGame(), i = seatNo(); // nobody is hurried in a practice game if (i < 0 || !g.left[i] || g.winner != null) return;
  const w = waiting(), roll = w.length === 1 && w[0].id === Table.me.id, bid = Table.t.tap && !w.length && turn(g) === i, key = roll || bid ? Table.t.rid + roll + Table.t.bids.length : '';
  if (key !== slow.key) slow = { key, at: Date.now(), n: 0 }; if (!key || shaking || peeking) return;
  if (Date.now() - slow.at > [roll ? 4000 : 10000, 25000][slow.n]) { slow.n++; Sound.nudge(); buzz([40, 70, 40]); const c = $('#controls'); c.classList.remove('nudge'); void c.offsetWidth; c.classList.add('nudge'); }
}, 500);
// Dudo! Every phone stops on this screen; the only way on is to see the dice.
let viewed = Table.on && Table.t.phase === 'open' ? Table.t.rid : '', callTimer = 0, lastHand = null;
// ---- The counted reveal (4.0). Once the cups are up and the app knows the bid, the dice that count for it light up one by one, seat by seat,
// and a number climbs towards the bid; then the verdict, the strip and the sum appear as before. Each phone runs this by itself from the dice it
// was shown: nothing is sent, and the holds before the next round run as they always did (holdUp). The count is paced to end TAIL ms before this
// phone's hold does, so the verdict is always seen; with no time for that (or with Reduce Motion) the end state is shown at once.
const LEAD = 700, EACH = 250, CAP = 3000, BEAT = 350, TAIL = 1200; // ms: dice land and the board arrives; one die; the whole count at most; the last number stands; verdict in view before the hold ends
let tl = { rid: viewed, n: 0, seq: [], done: true, late: 0, timer: 0 }; // a reveal already up when the app opens isn't counted again
const counting = () => Table.on && Table.t.phase === 'open' && tl.rid === Table.t.rid && !tl.done, tallyDone = () => Table.on && tl.rid === Table.t.rid && tl.done;
// The dice that count for the bid, in seat order. Rules.count decides each die, so palifico and every table rule are the same here as in the verdict.
const matches = (all, l, pal) => { const out = []; Table.t.players.forEach(p => (all[p.id] || []).forEach((f, k) => { if (Rules.count([f], l.f, pal)) out.push({ id: p.id, k, wild: f !== l.f }); })); return out; };
// How long this reveal stays up on this phone: the hold, or 6 s when a bot starts the next round while a person is still in.
const stayMs = (g, h, v) => botOf(Table.t.players[v.next].id) && Table.t.players.some((p, k) => g.left[k] && !botOf(p.id)) ? Math.max(h.ms, 6000) : h.ms;
function tally(g, v, h) { // on every draw of an open table: starts the count once per call, and says where it stands
  const t = Table.t; if (!v || !h.full || viewed !== t.rid) return null;
  if (tl.rid !== t.rid) {
    clearTimeout(tl.timer); const seq = matches(shown(), lastBid(), g.palifico), room = up.full + stayMs(g, h, v) - Date.now() - LEAD - TAIL;
    tl = { rid: t.rid, n: 0, seq, done: still() || seq.length !== v.n || room < 600, late: 0, timer: 0, step: Math.max(40, Math.min(EACH, Math.min(CAP, room) / Math.max(1, seq.length))) };
    if (!tl.done) tl.timer = setTimeout(tallyTick, LEAD + (seq.length ? 0 : BEAT)); // no dice to count: the 0 stands a little longer
  }
  return tl;
}
function tallyTick() {
  if (!counting()) return; if (tab !== 'cup' || tl.n >= tl.seq.length) return tallyEnd();
  const d = tl.seq[tl.n++], l = lastBid(); Sound.tick(tl.n, d.wild, !!l && tl.n === l.q);
  tl.timer = setTimeout(tallyTick, tl.n < tl.seq.length ? tl.step : BEAT); drawCup();
}
function tallyEnd() { // the count is over, or a tap skipped it: the verdict lands
  if (!counting()) return; clearTimeout(tl.timer); tl.done = true; tl.n = tl.seq.length; tl.late = Math.max(1, Date.now() - up.full);
  const b = $('#buttons'); b.classList.add('verd'); setTimeout(() => b.classList.remove('verd'), 700); if (tab === 'cup') drawCup();
}
// The count itself: the number so far beside the bid it has to reach.
function tallyBox(cn, l) {
  const cz = Table.czCall, met = cz ? cn.n === l.q : cn.n >= l.q, d = cn.n ? cn.seq[cn.n - 1] : null;
  return `<div class="tcount${met ? ' met' : ''}${cz && cn.n > l.q ? ' over' : ''}" aria-label="${cn.n} counted so far. The bid is ${Rules.say(l.q, l.f)}"><div class="tn${d && d.wild ? ' w' : ''}"><b>${cn.n}</b><small>${d && d.wild ? 'wild one' : 'counted'}</small></div><div class="tg">${pluralDie(l.q, l.f)}<small>the bid</small></div><i class="tbar"><i style="transform:scaleX(${Math.min(1, cn.n / l.q).toFixed(3)})"></i></i></div>`;
}
// Everyone's dice, on the Play tab while a call is counted and until the next round: the dice that count are lit, the rest stay dim.
function drawBoard(cn) {
  const el = $('#board'); stage.classList.toggle('tallied', !!cn);
  if (!cn) { if (!el.hidden) { el.hidden = true; el.innerHTML = ''; el.dataset.k = ''; stage.classList.remove('fresh'); } return; }
  const t = Table.t, all = shown(), l = lastBid(), pal = tableGame().palifico, P = t.players.filter(p => all[p.id]), key = t.rid + JSON.stringify(P.map(p => all[p.id]));
  if (el.dataset.k !== key) { // built once a reveal, so the dice are never drawn again mid-count
    el.dataset.k = key; const fresh = !cn.done && !cn.n; el.className = (P.length > 3 ? 'two' : 'one') + (fresh ? ' fresh' : ''); stage.classList.toggle('fresh', fresh); /* fresh: the cup has only just lifted, so the big dice are seen landing first */
    el.innerHTML = P.map(p => { const me = p.id === Table.me.id, n = me ? Table.me : Table.note(p.id) || {}; return `<div class="seat" aria-label="${esc(p.name)}: ${all[p.id].join(', ')}"><span>${me ? 'You' : esc(p.name)}</span><div class="bds">${all[p.id].map(f => `<i class="bd${Rules.count([f], l.f, pal) ? f !== l.f ? ' m w' : ' m' : ''}"><img src="${Looks.die(n.bones, f, 3)}" alt=""></i>`).join('')}</div></div>`; }).join('');
    el.hidden = false;
  }
  if (cn.n || cn.done) { el.classList.remove('fresh'); stage.classList.remove('fresh'); }
  el.querySelectorAll('.m').forEach((x, j) => { x.classList.toggle('lit', cn.done || j < cn.n); x.classList.toggle('hop', !cn.done && j === cn.n - 1); });
}
// A tap anywhere on the reveal while it counts only skips to the end: nothing under the finger is pressed.
$('#cup').addEventListener('click', e => { if (!counting() || e.target.closest('.float,#coach,#ruleschip')) return; e.stopPropagation(); e.preventDefault(); Sound.init(); tallyEnd(); }, true);
function drawCall() {
  const el = $('#call'), t = Table.on ? Table.t : null;
  if (!t || t.phase !== 'open' || viewed === t.rid) { el.hidden = true; clearTimeout(callTimer); callTimer = 0; return; }
  if (!el.hidden) return;
  const by = t.players.find(p => p.id === t.by), l = t.tap ? lastBid() : null, me = t.by === Table.me.id, cz = Table.czCall; el.setAttribute('aria-label', cz ? 'Calza called' : 'Dudo called');
  const n = by && (me ? Table.me : Table.note(by.id)) || {};
  el.innerHTML = `<div>${Looks.art(n.cup, n.mark, 'callcup', !!by && isKing(by))}<p class="who-called">${me ? 'You called' : by ? esc(by.name) + ' called' : 'Someone called'}</p><p class="shout">${cz ? 'Calza!' : 'Dudo!'}</p>${l ? `<p class="on-bid">${cz ? '' : 'on '}${t.players[l.i].id === Table.me.id ? 'your bid' : esc(t.players[l.i].name) + '’s bid'}${cz ? ' is exactly right' : ''}</p>${pluralDie(l.q, l.f)}` : cz ? '<p class="on-bid">the bid is exactly right</p>' : ''}</div><button class="btn main">See the dice</button>${undoB(true)}`;
  feel(el.querySelector('.btn')); $('#sheet').hidden = true; closeHow(); el.hidden = false; clearTimeout(callTimer); callTimer = setTimeout(callOver, 2500); // opens by itself so nobody misses the count
}
function callOver() { if (asking()) { callTimer = setTimeout(callOver, 250); return; } seeDice(); } // the caller's own dice wait while they answer the undo question
function trimCall() { const u = $('#call .undo'); if (u && !undoNow()) u.remove(); } // the undo on the Dudo screen goes the moment it can't be used
function seeDice() {
  clearTimeout(callTimer); callTimer = 0; if (!Table.on || Table.t.phase !== 'open' || viewed === Table.t.rid) return drawCall();
  viewed = Table.t.rid; $('#call').hidden = true; Sound.reveal(cup.n || 5); buzz(40); if (tab === 'cup') drawCup(); else go('cup');
}
$('#call').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a === 'undo') return tableAction('undo', b); Sound.init(); seeDice(); };
const backTo = (a, label) => `<button class="back" data-a="${a}">${svg('back')}${label}</button>`;
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
function drawPill() {
  const p = $('#pill'), at = Table.on && !Table.local, html = Table.local ? 'Leave game' : at ? `<span class="pc"><i class="${Table.up ? 'ok' : ''}"></i>${Table.code} ·</span><span class="pl"> Leave</span>` : 'End game';
  if (p.innerHTML !== html) p.innerHTML = html; p.classList.toggle('at', at); // the code half opens the table sheet, the Leave half asks to leave
  p.setAttribute('aria-label', Table.local ? Table.t.practice ? 'Leave the practice game' : 'Leave the game against the bots' : at ? `Table ${Table.code}, ${Table.up ? 'connected' : 'connecting'}. Share the code or leave the table` : 'End the game this phone is keeping score for');
}
function waiting() { // who still has to roll
  const g = tableGame(); return Table.t.players.filter((p, i) => { if (!g.left[i]) return false; if (p.id === Table.me.id) return cup.rid !== Table.t.rid || cup.phase === 'ready'; const n = Table.note(p.id); return !n || n.rid !== Table.t.rid || !n.rolled; });
}
function shown() { // dice on the table once the cups are up
  const g = tableGame(), res = {}; Table.t.players.forEach((p, i) => {
    if (!g.left[i]) return; if (p.id === Table.me.id) { if (cup.rid === Table.t.rid && cup.dice.length) res[p.id] = cup.dice.map(d => d.f); return; }
    const n = Table.note(p.id); if (n && n.rid === Table.t.rid && Array.isArray(n.dice)) res[p.id] = n.dice.map(Number).filter(f => f >= 1 && f <= 6).slice(0, 5);
  }); return res;
}
function syncCup() { // make this phone's cup match the shared table
  const t = Table.t, g = tableGame(), i = seatNo(), n = t.phase === 'lobby' ? 5 : i < 0 ? 0 : g.left[i];
  if (cup.rid !== t.rid) { if (cup.phase !== 'ready' || cup.n !== n) cup = { phase: 'ready', n, dice: [] }; peek(false); }
  else if (t.phase === 'open' && cup.phase === 'hidden') { peek(false); cup.phase = 'open'; }
  if (t.phase === 'open' && cup.phase === 'open' && cup.rid === t.rid) { const me = Table.note(Table.me.id); if (!me || !me.dice || me.rid !== t.rid) Table.show(t.rid, cup.dice.map(d => d.f)); }
  if (cup.phase === 'hidden' && cup.rid === t.rid) { const me = Table.note(Table.me.id); if (!me || me.rid !== t.rid || !me.rolled) Table.rolled(t.rid); } // after a restart, say we’ve rolled
  save();
}
function onTable(old) {
  drawPill(); drawChat(); const t = Table.t;
  if (!Table.on) {
    drawCall(); cup = store.get('cup', { phase: 'ready', n: 5, dice: [] }); shaking = false; line = ''; sel = null; game = store.get('game', null); $('#sheet').hidden = true; dress(); go('cup'); // back on the home screen, with the four ways to play
    if (Table.lost) $('#say').textContent = Table.lost; return;
  }
  if (t.club) saveRoom(); if (old && old !== t && old.room === t.room && t.game !== old.game) Table.sendLog();
  syncCup(); drawCall(); let hop = null;
  if (old && old !== t && old.room === t.room) {
    sel = null; if (t.rid !== old.rid) choice = null;
    const g = tableGame(), name = i => t.players[i].name, U = t.und && (!old.und || old.und.k !== t.und.k) && t.und.rid === t.rid && t.und.b === t.bids.length && t.und.e === t.ev.length ? t.und : null;
    const plain = t.plain && (!old.plain || old.plain.k !== t.plain.k);
    if (plain) tell(`${t.plain.who} needs the latest version for those rules, so bids are back to the house rules.`); // an older phone sat down (table.js)
    else if (t.plain2 && (!old.plain2 || old.plain2.k !== t.plain2.k)) tell(`${t.plain2.who} needs the latest version for Calza and the one-die face change, so those are off.`);
    else if (t.w !== Table.me.id && JSON.stringify(cleanRules(t)) !== JSON.stringify(cleanRules(old))) { customOn = false; tell(`${(Table.note(t.w) || {}).name || 'Someone'} changed the table rules: ${rulesName(cleanRules(t))}.`); }
    if (U) { // someone just used their undo: every phone says who, and what was taken back
      tell(undoNote(U)); Sound.pop(); buzz(30); choice = null; plan = { key: '' }; // the bots think again
      if (U.kind !== 'bid') { quip = 'Undone. Everyone rolls again.'; lastHand = null; hop = 'cup'; }
    } else if (t.game !== old.game) { if (styling() || $('#sitdown')) $('#sheet').hidden = true; quip = ''; Sound.slam(5); hop = 'cup'; }
    else if (t.phase === 'open' && old.phase !== 'open') { Sound.call(); buzz([120, 50, 120, 70, 380]); hop = 'cup'; }
    else if (t.phase === 'roll' && t.rid === old.rid && t.bids.length > old.bids.length) { choice = null; if (turn(g) === seatNo() && g.left[seatNo()]) { Sound.good(); buzz([30, 60, 30]); } else Sound.tap(); }
    else if (t.phase === 'roll' && t.rid !== old.rid && t.ev.length === old.ev.length && old.phase !== 'pick') { quip = 'The bots moved to another phone, so everyone rolls again.'; hop = 'cup'; }
    else if (t.ev.length > old.ev.length) {
      const p = t.ev[t.ev.length - 1][0], w = p == null && t.won && t.won.game === t.game ? t.won.at[t.ev.length - 1] : null; buzz(30);
      if (w != null && t.players[w]) { quip = `${name(w)} called it exactly.`; Sound.good(); } // Calza, exactly right: a die back
      else if (p == null) quip = '';
      else if (g.winner != null) { quip = pick(WIN); Sound.win(); party(); hop = 'score'; }
      else if (!g.left[p]) { quip = fill(OUT, name(p)); Sound.gone(); }
      else if (g.palifico) { quip = ''; Sound.palifico(); } else { quip = fill(LOSE, name(p)); Sound.lose(); }
      if (g.winner == null && tab === 'score') hop = 'cup';
    } else if (t.ev.length < old.ev.length) { quip = ''; hop = 'cup'; }
    // everyone keeps the result, ready for lifetime wins
    if (t.game && !t.practice) { const all = games, rest = all.filter(x => x.id !== t.game), was = all.find(x => x.id === t.game); if (g.winner != null) rest.push({ id: t.game, wid: t.players[g.winner].id, room: t.room, club: t.club || null, ended: was && was.winner === name(g.winner) ? was.ended : new Date().toISOString(), players: t.players.map(p => p.name), winner: name(g.winner), order: [g.winner, ...[...g.out].reverse()].map(name), linked: true }); if (g.winner != null || rest.length !== all.length) setGames(rest); }
  }
  dress(); trimCall(); if (asking() && !sameUndo(undoNow(), undoing)) lateUndo(); // the game moved on while the question was up
  if (hop && hop !== tab && !typed) { drawRuleCards(); const keep = !$('#confetti').hidden; go(hop); if (keep) $('#confetti').hidden = false; return; }
  frame(); if (tab === 'cup' && !peeking && !shaking) drawCup(); if (tab === 'score') drawScore(); if (reading()) drawRules(); if (helping()) drawHelp(); drawRuleCards();
}
const botsB = () => `<button class="btn" style="flex:none" data-a="bots">${Table.bots.length ? Table.bots.length === 1 ? '1 bot' : Table.bots.length + ' bots' : 'Add bots'}</button>`;
function stuckOn(g) { // everyone is waiting for a phone that has gone: offer a way on
  const w = waiting(), p = w.length ? w.find(x => Table.away(x.id)) : Table.t.tap && Table.away(Table.t.players[turn(g)].id) ? Table.t.players[turn(g)] : null;
  return p && p.id !== Table.me.id ? `<button class="link" data-a="skip" data-id="${esc(p.id)}">Play on without ${esc(p.name)}</button>` : '';
}
function drawTableCup() {
  const t = Table.t, g = tableGame(), i = seatNo(), P = t.players, off = Table.up ? '' : '<small>Connecting…</small>'; let say = '', b = '', cn = null;
  const name = k => esc(P[k].name), big = (a, l, c) => `<button class="btn ${c || ''}" data-a="${a}">${l}</button>`;
  if (t.phase === 'lobby') {
    const h = Table.here(); say = `<span class="code" aria-label="Table code ${Table.code}">${Table.code}</span><small>${h.length > 1 ? 'At the table: ' + esc(list(h.map(p => p.name))) : 'Tell everyone the code. They tap Play online to join.'}</small>` + off;
    b = tapSwitch(true) + rulesRow('Change') + `<div class="row">${botsB()}${h.length > 1 ? `<button class="btn main" data-a="deal">Start with ${Math.min(8, h.length)} players</button>` : '<button class="btn main" data-a="invite">Invite friends</button>'}</div>`;
  } else if (g.winner != null) { const H = lastHand && lastHand.n === t.n - 1 ? lastHand : null; say = `${P[g.winner].name.trim().toLowerCase() === 'dart' ? `<span class="holy"><i></i>${svg('crown', 'king')}</span>` : ''}${name(g.winner)} wins!<small>${H ? 'The last round. ' + H.text : esc(quip)}</small>`;
    b = backTo('standings', 'Table') + (H ? `<div class="hand">${H.rows.map(([n, d]) => `<p><span>${esc(n)}</span><span class="pips">${d.map(f => `<i class="f ${f === 1 ? 'ace' : ''}">${f}</i>`).join('')}</span></p>`).join('')}</div>` : '') + (Table.local ? big('deal', 'Play again', 'main') : `<div class="row">${botsB()}${big('deal', 'Play again', 'main')}</div>`) + undoB(); }
  else if (t.phase === 'open' || t.phase === 'pick') {
    const all = shown(), miss = P.filter((p, k) => g.left[k] && !all[p.id]).map(p => p.name), c = [0, 0, 0, 0, 0, 0, 0]; Object.values(all).flat().forEach(f => c[f]++);
    const by = P.find(p => p.id === t.by);
    const h = holdUp(), v = verdict(g), l = t.tap ? lastBid() : null, grid = t.phase === 'pick' || (h.any && !v); if (t.phase === 'open') cn = tally(g, v, h); const busy = !!cn && !cn.done; // busy: the dice are still being counted, so the sum and the verdict wait
    say = t.phase === 'pick' ? 'Who lost the die?' : `${by ? esc(by.name) + (Table.czCall ? ' called Calza' : ' called Dudo') : Table.czCall ? 'Calza!' : 'Dudo!'}<small>${miss.length ? 'Waiting for dice from ' + esc(list(miss)) : busy ? `${name(l.i)} bid ${Rules.say(l.q, l.f)}. ${l.f === 1 ? 'Ones only count as ones here.' : g.palifico ? 'Palifico, so ones don’t count.' : 'Ones are wild.'}` : verdict(g) ? `${name(lastBid().i)} bid ${sumUp(c, lastBid(), g.palifico).text}` : g.palifico ? 'Palifico, so ones aren’t wild.' : 'Ones are wild: add them to any face.'}</small>`;
    keepHand();
    b = busy ? tallyBox(cn, l) + '<div class="row"><button class="btn" data-a="faces">Everyone’s dice</button><p class="wait">Counting…</p></div>' : (t.phase === 'open' ? `<div class="totals">${[1, 2, 3, 4, 5, 6].map(f => `<div class="${l && l.f === f ? 'on' : ''} ${f === 1 ? 'wild' + (g.palifico || l && l.f === 1 ? ' off' : '') : ''}" aria-label="${Rules.say(c[f], f)}${f === 1 ? (g.palifico ? ', not wild this round' : l && l.f === 1 ? '' : ', wild') : ''}"><b>${c[f]}</b><img src="${myDie(f)}" alt="">${f === 1 ? `<i>${g.palifico ? 'not wild' : l && l.f === 1 ? '' : 'wild'}</i>` : ''}</div>`).join('')}</div>` + (v ? `<p class="ask big">${v.exact ? `Exactly right${v.full ? '. ' : ': '}${v.gain === i ? (v.full ? 'You already have five dice' : 'you take a die back') : name(v.gain) + (v.full ? ' already has five dice' : ' takes a die back')}` : (v.cz ? 'Not exact: ' : '') + (v.loser === i ? (v.cz ? 'you lose a die' : 'You lose a die') : name(v.loser) + ' loses a die')}</p>` : grid ? '<p class="ask">Tap whoever lost a die</p>' : '') : '') +
      (!grid ? openButtons(g, i, h, v) : (Table.czCall && by ? `<button class="btn" style="width:100%;margin-bottom:8px" data-a="gain" data-i="${P.indexOf(by)}" data-rid="${t.rid}">Exactly right: ${esc(by.name)} takes a die back</button>` : '') + `<div class="who ${P.length > 4 || P.length === 3 ? 'many' : ''}">${P.map((p, k) => g.left[k] ? `<button class="btn" data-a="lose" data-i="${k}" data-rid="${t.rid}">${esc(p.name)}</button>` : '').join('')}</div>`);
  } else if (Table.local && i >= 0 && !g.left[i]) { say = (bidLine(g) || 'You’re out.') + `<small>${lastBid() ? `${name(lastBid().i)}’s bid. ${name(turn(g))} is next.` : 'Watch them finish, or start a new game.'}</small>`; b = big('deal', 'New game', 'main'); }
  else if (i < 0) { const late = t.phase === 'roll' && !t.ev.length && !t.bids.length && P.length < 8; say = (bidLine(g) || (late ? 'They’ve just started' : 'Game in progress')) + `<small>${late ? 'You can still get in.' : 'You’re in the next one. Follow along on the Table tab.'}</small>` + off; if (late) b = big('dealin', 'Deal me in', 'main'); }
  else if (!g.left[i]) { say = (bidLine(g) || 'You’re out.') + `<small>${lastBid() ? `${name(lastBid().i)}’s bid. ${name(turn(g))} is next.` : esc(quip) || 'You’re now in charge of drinks and loud opinions.'}</small>` + off; b = stuckOn(g); }
  else if (shaking) say = pick(['Shake it!', 'Give it some!', 'Wake them up!']);
  else {
    const start = g.starter == null ? `${esc(quip)} ${name(t.first)} starts.` : g.palifico ? `Palifico! ${name(g.starter)} sets the face. Ones aren’t wild.` : `${esc(quip)} ${name(g.starter)} starts.`;
    if (cup.phase === 'ready') { say = (!armed ? 'Tap the cup to pick it up' : motion === 'ok' ? (cup.n === 1 ? 'Last die. Shake for your life.' : 'Shake to roll') : 'Tap Roll to play') + (off || (start ? `<small>${start}</small>` : '')); b = `<button class="btn main" data-a="roll">Roll ${cup.n === 1 ? 'your die' : cup.n + ' dice'}</button>`; }
    else {
      const w = waiting(), l = t.tap ? lastBid() : null, mine = t.tap && !w.length && turn(g) === i; say = l ? bidLine(g) + (off || `<small>${l.i === i ? 'Your bid' : name(l.i) + '’s bid'}. ${mine ? '<b>Your turn.</b>' : name(turn(g)) + ' is next.'}</small>`) : mine ? `You open the bidding${off || `<small>${g.palifico ? 'Palifico: you set the face and ones aren’t wild.' : g.total + ' dice in play.'}</small>`}` : (g.palifico ? 'Palifico' : g.total + ' dice in play') + (off || (start ? `<small>${start}</small>` : '')); if (!l && noPal(g)) say = palTag(g) + say;
      const peekB = `<button class="btn ${mine ? '' : 'main'}" id="peek">Hold to peek</button>`, noCall = !mayCall(g, i);
      const hold = w.length ? (w.length < 3 ? 'Waiting for ' + esc(list(w.map(p => p.name + (Table.away(p.id) ? ' (away)' : '')))) : `Waiting for ${w.length} to roll`) : t.tap && !l ? 'Waiting for ' + name(turn(g)) + ' to open' : t.tap && l.i === i ? 'Waiting for the others' : noCall ? 'Waiting for ' + name(turn(g)) : ''; // nothing to tap yet: say so in plain words, not on a dead button
      // Calza sits beside the Dudo call, quieter: any player but the bidder, whoever's turn it is, once everyone has rolled
      const cz = !w.length && Table.calzaOk(i) ? '<button class="btn calza" data-a="calza">Calza<small>exactly right</small></button>' : '', calls = mine && !l ? '' : hold ? `<p class="wait">${hold}</p>` : `<button class="btn hot call" data-a="dudo">${cz ? 'Dudo!' : 'Dudo! Lift all the cups'}</button>`;
      b = (mine ? bidPicker(g, peekB) : peekB) + (cz && calls ? `<div class="row calls">${calls}${cz}</div>` : calls) + stuckOn(g);
    }
  }
  if (!shaking && t.phase !== 'lobby' && g.winner == null) b = undoB() + b; // the one Undo sits right under the line that says what just happened
  // only touch the page when something changed, so a tap is never lost to a redraw
  if (drawn.say !== say || !$('#say').innerHTML) $('#say').innerHTML = say;
  if (drawn.b !== b || !$('#buttons').innerHTML) { $('#buttons').innerHTML = b; const pk = $('#peek'); if (pk) holdToPeek(pk); feel($('#buttons .call')); }
  drawBoard(cn); drawn = { say, b }; placePops();
}
let drawn = {};
const noPal = g => g.skip ? 'No palifico: only two players left' : g.again ? 'No palifico: only once per player' : ''; // why a player on one die gets no palifico round
const palTag = g => g.palifico ? `<b class="paltag">Palifico: ones aren’t wild, ${Table.on && Table.t.flip && g.left[seatNo()] === 1 ? 'you can change the face' : 'face locked'}</b>` : noPal(g) ? `<b class="paltag">${noPal(g)}</b>` : '';
// The count after a call, spelled out so anyone can check it: the real dice of that face, plus the wild ones.
function sumUp(c, l, pal) {
  const own = c[l.f], wild = pal || l.f === 1 ? 0 : c[1], n = own + wild;
  return { n, text: `${Rules.say(l.q, l.f)}: ${l.f === 1 ? `${Rules.say(own, 1)}${pal ? '.' : '. Ones only count as ones here.'}` : pal ? `${Rules.say(own, l.f)}. Palifico, so ones don’t count.` : `${Rules.say(own, l.f)} + ${wild} wild ${wild === 1 ? 'one' : 'ones'} = ${n}.`}` };
}
const bidLine = g => { const l = Table.t.tap && Table.t.phase === 'roll' && lastBid(); return l ? palTag(g) + pluralDie(l.q, l.f) + `<em class="inplay">${g.total} dice in play</em>` : ''; };
function openButtons(g, i, h, v) {
  const t = Table.t, faces = '<button class="btn" data-a="faces">Everyone’s dice</button>', wait = l => `<p class="wait">${l}</p>`; let main;
  const c = Table.czCall ? t.players.findIndex(p => p.id === t.by) : -1;
  if (c >= 0 && !v && h.full) // Calza where bids are out loud: the app can't know the bid, so the caller says how it came out
    return `<p class="ask">${c === i ? 'Was the bid exactly right? Right, you take a die back. If not, you lose one.' : `Exactly right, ${esc(t.players[c].name)} takes a die back. If not, ${esc(t.players[c].name)} loses one.`}</p><div class="row">${faces}${c === i ? '' : wait(`Waiting for ${esc(t.players[c].name)}`)}</div>${c === i ? `<div class="row"><button class="btn main" data-a="gain" data-i="${i}" data-rid="${t.rid}">Exactly right</button><button class="btn" data-a="lose" data-i="${i}" data-rid="${t.rid}">Not exact</button></div>` : ''}`;
  if (!h.full) main = wait('Counting…');
  else if (v) {
    const over = g.left[v.loser] === 1 && g.left.filter(n => n).length === 2, go = over ? 'Finish' : 'Next round';
    // a bot starts the next round by itself, 6 s after the dice are shown while a person is still in: the bar counts that down too
    const bot = !!botOf(t.players[v.next].id), ms = stayMs(g, h, v);
    const late = tl.rid === t.rid && tl.late ? `;--late:-${Math.min(tl.late, ms)}ms` : ''; // the bar started when the dice were shown, not when the count ended
    main = v.next !== i && !h.any && !Table.local ? `<p class="wait${bot ? ' auto' : ''}" style="--ms:${ms}ms${late}">Waiting for ${esc(t.players[v.next].name)}</p>` : `<button class="btn main ${coachWait() ? '' : 'auto'}" style="--ms:${ms}ms${late}" data-a="${v.exact ? 'gain' : 'lose'}" data-i="${v.exact ? v.gain : v.loser}" data-rid="${t.rid}">${go}</button>`;
  } else main = i < 0 || !g.left[i] ? wait('Waiting for the loser') : `<button class="btn main" data-a="lose" data-i="${i}" data-rid="${t.rid}">I lost a die</button>`;
  return (v ? '' : '<p class="ask">Whoever lost taps to start the next round</p>') + `<div class="row">${faces}${main}</div>`;
}
// A bid on ones can follow a bigger number, which looks like a mistake until you know why: say so, and what beats it.
function wildNote(l, o) {
  if (!l || l.f !== 1 || o.palifico) return ''; const a = Rules.least(l, 1, o), b = Math.min(...[2, 3, 4, 5, 6].map(f => Rules.least(l, f, o)).filter(n => n != null)), ways = [a != null ? Rules.say(a, 1) : '', isFinite(b) ? `${b} of another face` : ''].filter(Boolean);
  return `<p class="ask wildnote">Ones are wild, so they count double.${ways.length ? ` Beat it with ${ways.join(' or ')}.` : ''}</p>`;
}
function bidPicker(g, peekB) {
  const l = lastBid(), o = bidRules(g), fs = l && o.palifico && !o.free ? [l.f] : [...Rules.faces(o)].sort((a, b) => a - b); /* shown in counting order, ones first */ if (l && o.palifico && !o.free && choice && choice.f !== l.f) choice = null; if (!choice) choice = Rules.suggest(l, o, cup.dice.map(d => d.f));
  if (!choice) return peekB + '<p class="ask">No higher bid is possible. Call Dudo!</p>';
  const r = Rules.canBid(l, choice, o), low = lowest(l, choice.f, o); // minus stops at the fewest dice this table's rules allow on that face
  return `<div class="picker ${fs.length > 5 ? 'six' : ''}"><div class="step"><button data-a="q" data-d="-1" aria-label="Fewer dice" ${choice.q <= low ? 'disabled' : ''}>−</button><b>${choice.q}</b><button data-a="q" data-d="1" aria-label="More dice" ${choice.q >= g.total ? 'disabled' : ''}>+</button></div><div class="dfaces">${fs.map(f => `<button data-a="f" data-f="${f}" aria-pressed="${choice.f === f}" aria-label="${Rules.NAMES[f]}"><img src="${myDie(f)}" alt=""></button>`).join('')}</div></div>${r.ok ? wildNote(l, o) : `<p class="ask">${r.why}</p>`}
    <div class="row">${peekB}<button class="btn main" data-a="bid" data-rid="${Table.t.rid}" data-n="${Table.t.bids.length}" ${r.ok ? '' : 'disabled'}>Bid ${Rules.say(choice.q, choice.f)}</button></div>`;
}
// The fewest dice for a bid on this face; for a face that can't be bid at all right now, the fewest on any face.
function lowest(l, f, o) { const m = Rules.least(l, f, o); return m != null ? m : Math.min(o.total, ...Rules.faces(o).map(k => Rules.least(l, k, o)).filter(n => n != null)); }
let drawnScore = '';
const keepRoom = s => Table.t.club ? `<p class="dim center" style="${s}">${Table.code} is your saved room. It’s under Play online on everyone’s phone.</p>` : `<button class="btn" style="width:100%;${s}" data-a="keep">Keep ${Table.code} as our room</button>`;
function drawTableScore() {
  const t = Table.t, g = tableGame(), el = $('#score'), all = t.phase === 'open' ? shown() : {}, w = t.phase === 'roll' ? waiting() : [];
  const foot = `${Table.local ? '' : '<p class="dim center" style="margin-top:14px">Someone stuck or gone? Tap their name to remove them.</p>'}`;
  const rows = t.phase === 'lobby' ? Table.here().map(p => ({ id: p.id, name: p.name, right: p.id === Table.me.id ? 'You' : botOf(p.id) ? 'Bot' : Table.away(p.id) ? 'Away' : 'Here', sub: botOf(p.id) ? `${botOf(p.id).level}. ${botOf(p.id).trait}` : '' })) : t.players.map((p, i) => {
    const d = all[p.id], right = !g.left[i] ? 'Out' : d ? d.map(f => `<i class="f ${f === 1 ? 'ace' : ''}">${f}</i>`).join('') : [0, 1, 2, 3, 4].map(k => `<i class="${k < g.left[i] ? '' : 'off'}"></i>`).join('');
    return { id: p.id, name: p.name, next: g.starter === i, out: !g.left[i], right, sub: botOf(p.id) ? botOf(p.id).trait : g.left[i] && g.winner == null ? Table.away(p.id) ? 'Away' : w.includes(p) ? 'Not rolled yet' : t.phase === 'roll' ? 'Rolled' : '' : '' };
  });
  const top = t.phase === 'lobby' ? `<div class="card status"><b>${Table.code}</b><div><strong>Your table code</strong>Start the game on the Play tab.</div></div>` : g.winner != null ? `<div class="card winner"><h3>Winner</h3><div class="big">${esc(t.players[g.winner].name)}</div><p class="dim">${esc(quip || WIN[0])}</p><button class="btn main" style="width:100%;margin-top:18px" data-a="deal">Play again</button>${undoB()}</div>` : `<div class="card status ${g.palifico ? 'pal' : ''}"><b>${g.total}</b><div><strong>${g.palifico ? 'Palifico! Ones aren’t wild.' : 'dice in play'}</strong>${noPal(g) ? noPal(g) + '. ' : ''}${g.starter == null ? esc(t.players[t.first].name) + ' starts.' : esc(t.players[g.starter].name) + (g.palifico ? ' starts and sets the face.' : ' starts. ' + esc(quip))}</div></div>`;
  if (t.phase !== 'lobby' && g.winner != null) { // standings, best first
    const order = [g.winner, ...[...g.out].reverse()].map(i => t.players[i].id); rows.sort((x, y) => order.indexOf(x.id) - order.indexOf(y.id)); rows.forEach((r, k) => { r.right = `<b class="place">${['1st', '2nd', '3rd'][k] || k + 1 + 'th'}</b>`; r.out = false; });
  }
  const H = t.phase === 'roll' && g.winner == null && lastHand && lastHand.n === t.n - 1 ? lastHand : null, pips = d => `<span class="pips">${d.map(f => `<i class="f ${f === 1 ? 'ace' : ''}">${f}</i>`).join('')}</span>`;
  const last = H ? `<div class="card bids last"><h3>Last round</h3>${H.bids.map(([n, b]) => `<p><span>${esc(n)}</span>${b}</p>`).join('')}${H.by ? `<p><span>${H.by}</span><b>${H.cz ? 'Calza!' : 'Dudo!'}</b></p>` : ''}<p class="sum">${H.text} ${H.lost}</p><div class="hand">${H.rows.map(([n, d]) => `<p><span>${esc(n)}</span>${pips(d)}</p>`).join('')}</div></div>` : '';
  const bids = t.tap && t.bids.length ? `<div class="card bids"><h3>This round</h3>${t.bids.slice(-8).map(x => `<p><span>${esc(t.players[x.i].name)}</span>${Rules.say(x.q, x.f)}</p>`).join('')}${t.phase === 'open' && t.by ? `<p><span>${esc((t.players.find(p => p.id === t.by) || {}).name || '')}</span><b>${Table.czCall ? 'Calza!' : 'Dudo!'}</b></p>` : ''}</div>` : '';
  const html = `<div class="toprow"><button class="exit" data-a="leave">${Table.local ? 'Leave game' : 'Leave table'}</button></div>` + top + rows.map(r => `<button class="player ${r.next && g.winner == null ? 'next' : ''} ${r.out ? 'faded' : ''}" data-a="sel" data-id="${esc(r.id)}">${Looks.small(r.id === Table.me.id ? Table.me.cup : (Table.note(r.id) || {}).cup)}<span class="n">${esc(r.name)}${crownBy(isKing(r))}${r.sub ? `<small>${r.sub}</small>` : ''}</span><span class="pips b-${Looks.bones(r.id === Table.me.id ? Table.me.bones : (Table.note(r.id) || {}).bones)}">${r.right}</span></button>${sel === r.id && r.id !== Table.me.id && !Table.local ? `<button class="btn hot" style="width:100%;margin-bottom:7px" data-a="kick" data-id="${esc(r.id)}">Remove ${esc(r.name)} from the table</button>` : ''}`).join('') + bids + last + (t.phase === 'open' || t.phase === 'pick' ? '' : `<div class="stack" style="margin-top:12px">${tapSwitch()}${tableFree() ? '' : rulesRow('See')}</div>`) + (tableFree() && !t.practice ? `<div class="card rcard"><h3>Table rules</h3>${rulesCard()}</div>` : '') + (tableFree() && !Table.local ? keepRoom('margin:12px 0 0') : '') + pastCard().replace('card past', 'card past gap') + foot;
  if (el.dataset.k !== 'table' || drawnScore !== html) { el.innerHTML = html; el.dataset.k = 'table'; } drawnScore = html;
}
function tableAction(a, b) {
  const t = Table.t; if (!a) return;
  if (a === 'deal') { if (Table.here().length > 1) Table.deal(); else { $('#say').innerHTML = 'You need someone to play with<small>Waiting for the others to reconnect.</small>'; } return; }
  if (a === 'dudo') {
    if (t.phase !== 'roll' || !mayCall(tableGame(), seatNo())) return;
    if (Date.now() - peekEnd < 450) return;
    return Table.dudo();
  }
  if (a === 'calza') { if (t.phase !== 'roll' || waiting().length || Date.now() - peekEnd < 450) return; if (!Table.callCalza()) { Sound.bad(); drawCup(); } return; }
  if (a === 'gain') { if (b.dataset.rid === t.rid) Table.gain(+b.dataset.i); return; } // Calza, exactly right
  if (a === 'dealin') { Sound.good(); return Table.dealIn(); }
  if (a === 'lose') { if (b.dataset.rid === t.rid) Table.lose(+b.dataset.i, !verdict(tableGame())); return; } // tapped by hand when the app has no verdict of its own: that tap can be taken back
  if (a === 'bid') {
    const g = tableGame(), i = seatNo(); if (b.dataset.rid !== t.rid || +b.dataset.n !== t.bids.length || t.phase !== 'roll' || turn(g) !== i || waiting().length || !choice || !Rules.canBid(lastBid(), choice, bidRules(g)).ok) return;
    const c = choice; choice = null; if (!Table.bid(i, c.q, c.f)) { Sound.bad(); drawCup(); } return;
  }
  if (a === 'undo') { const u = undoNow(), d = b.dataset; if (u && sameUndo(u, { kind: d.k, rid: d.rid, b: +d.n, e: +d.e })) return undoSheet(u); trimCall(); return tab === 'score' ? drawScore() : drawCup(); } // the button was out of date: show what's true now
  if (a === 'leave') return leaveSheet();
  if (a === 'look') return openStyle(null);
  if (a === 'rules') return rulesSheet(null);
  if (a === 'invite') return tableSheet();
  Sound.tap();
  if (a === 'past') { allPast = !allPast; return drawScore(); }
  if (a === 'keep') { if (tableFree()) { Sound.good(); Table.keep(); } return; }
  if (a === 'standings') return go('score');
  if (a === 'cup') return go('cup');
  if (a === 'q') { choice.q += +b.dataset.d; return drawCup(); }
  if (a === 'f') { choice.f = +b.dataset.f; const m = Rules.least(lastBid(), choice.f, bidRules(tableGame())); if (m != null && choice.q < m) choice.q = m; return drawCup(); } // a face that needs more dice (coming off ones) starts at its minimum
  if (a === 'faces') return go('score');
  if (a === 'bots') { if (tableFree()) chooseBots(true); return; }
  if (a === 'skip') { sel = b.dataset.id; return go('score'); }
  if (a === 'tap') { if (Table.bots.length) return; store.set('tap', !t.tap); return Table.set({ tap: !t.tap, bids: [] }); }
  if (a === 'sel') { sel = sel === b.dataset.id ? null : b.dataset.id; return drawScore(); }
  if (a === 'kick') { sel = null; Table.remove(b.dataset.id); return; }
}
const roomList = () => !rooms.length ? '' : `<div class="field">Your rooms${rooms.map(r => { const l = games.filter(x => x.club === r.club).sort((a, b) => a.ended < b.ended ? 1 : -1)[0]; return `<div class="row"><button class="btn room" data-a="room" data-club="${esc(r.club)}"><b>${esc(r.code)}</b><span>${esc((l ? l.players : r.names).join(', '))}${l ? `<small>${crownBy(true)}${esc(l.winner)} is king</small>` : ''}</span></button><button class="icon" data-a="forget" data-club="${esc(r.club)}" aria-label="Forget room ${esc(r.code)}">${svg('x')}</button></div>`; }).join('')}</div>`;
const sheetTop = h => `<div class="top"><h2>${h}</h2><button class="icon" data-a="close" aria-label="Close">${svg('x')}</button></div>`;
const nameField = hint => `<label class="field">Your name<input id="myname" maxlength="16" value="${esc(draftName == null ? Table.me.name : draftName)}" placeholder="${hint || ''}" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="done"></label>`;
// The pill up top, in a game only. At a table its code half opens the table sheet and its Leave half asks to leave;
// against the bots it reads "Leave game", and on the phone that keeps score "End game".
$('#pill').onclick = e => {
  if (!Table.on) return game ? leaveSheet(true) : undefined; if (Table.local) return leaveSheet();
  if (e && e.target.closest && e.target.closest('.pl')) return leaveSheet();
  tableSheet();
};
// The table sheet is where inviting happens: the code, a way to send it, and the app itself for friends who don't have it yet.
function tableSheet() {
  Sound.init(); Sound.tap(); const s = $('#sheet'); if (!Table.on || Table.local) return;
  s.innerHTML = `<div class="pane center" id="tablesheet" role="dialog" aria-modal="true" aria-label="Table ${Table.code}">${sheetTop('Your table')}<div class="code">${Table.code}</div><p class="dim">Friends open Dudo, tap <b>Play online</b> and type this code.</p><p class="dim" style="margin:10px 0 16px">At the table: ${esc(list((Table.here().length ? Table.here() : [Table.me]).map(p => p.name)))}</p><div class="stack">${navigator.share ? '<button class="btn main" data-a="sendcode">Send the code</button>' : ''}<button class="btn" data-a="getapp">They don’t have the app yet</button>${tableFree() ? keepRoom('') : ''}<button class="btn" data-a="leave">Leave table</button></div></div>`;
  s.classList.remove('look', 'high'); s.hidden = false;
}
// The one place that asks before leaving, and says what it costs. solo: ending the game on the phone that keeps score.
function leaveSheet(solo) {
  Sound.init(); Sound.tap(); const s = $('#sheet'); let h, why = '', act, label;
  if (solo) { if (!game) return; const over = soloGame().winner != null; h = 'End this game?'; why = over ? 'It’s in Past games, on the home screen.' : 'The score so far won’t be saved.'; act = 'endgame'; label = 'End game'; }
  else if (!Table.on) return;
  else if (Table.local) { h = Table.t.practice ? 'Leave the practice game?' : 'Leave the bots to it?'; why = Table.t.practice ? 'You can start another from How to play.' : 'This game won’t be saved.'; act = 'leavebots'; label = 'Leave game'; }
  else {
    const g = Table.t.phase === 'lobby' ? null : tableGame(), i = seatNo(), last = Table.here().filter(p => !Table.isBot(p.id)).length < 2;
    h = `Leave table ${Table.code}?`; act = 'leavetable'; label = 'Leave table';
    why = last ? 'You’re the last one here, so the table closes.' : g && g.winner == null && i >= 0 && g.left[i] ? 'You’ll be out of this game.' : '';
  }
  s.innerHTML = `<div class="pane center" role="dialog" aria-modal="true" aria-label="${label}">${sheetTop(h)}${why ? `<p class="dim" style="margin-top:6px">${why}</p>` : ''}<div class="stack"><button class="btn hot" data-a="${act}">${label}</button><button class="btn" data-a="close">Keep playing</button></div></div>`;
  s.classList.remove('look', 'high'); s.hidden = false;
}
/* ---------- undo: a slip of the hand ---------- */
// For a wrong button press, and only your own: your latest bid until the next player bids or calls, your Dudo call until your phone shows
// the dice, or your own tap on who lost a die (where the app did not work it out) until the next round is rolled. One undo a game each.
// The table decides what that is (Table.undoable); here it gets its words. The button, the question and the note all name the same thing.
let undoing = null;
const sameUndo = (a, b) => !!a && !!b && a.kind === b.kind && a.rid === b.rid && a.b === b.b && a.e === b.e;
const asking = () => !!undoing && !!$('#undoit') && !$('#sheet').hidden; // the undo question is up
function undoNow() { // what my Undo would take back right now, if I still have it
  const u = Table.on ? Table.undoable() : null; if (!u || seatNo() < 0 || Table.undid) return null;
  if (u.kind === 'call' && viewed === u.rid) return null; // the dice are up on this phone: the round stands
  if (u.kind === 'die' && tableGame().winner == null && !waiting().length) return null; // everyone has rolled again: the next round is on
  return u;
}
function undoWords(u) { // pre + name + post, so a long name can be cut short and the action never is
  const p = Table.t.players.find(x => x.id === u.who), mine = u.who === Table.me.id, nm = p && !mine ? esc(p.name) : '';
  const w = u.kind === 'bid' ? { pre: `Undo your bid of ${Rules.say(u.q, u.f)}`, post: '', then: 'Everyone keeps their dice and it is your turn again.' }
    : u.kind === 'call' ? { pre: `Undo your ${u.cz ? 'Calza' : 'Dudo'} call`, post: '', then: 'Everyone rolls again. Nobody loses a die.' }
    : { pre: mine ? 'Undo: get your die back' : 'Undo: give ', post: mine ? '' : '’s die back', then: `${tableGame().winner != null ? 'The game carries on. ' : ''}${mine ? 'You get' : nm + ' gets'} the die back and everyone rolls again.` };
  return Object.assign(w, { nm, text: w.pre + nm + w.post });
}
function undoB(called) { // slim, and only there while this player's own slip can still be taken back and they still have their undo. A call's undo sits on the Dudo screen (called), the others on the Play tab
  const u = undoNow(); if (!u || (u.kind === 'call') !== !!called) return ''; const w = undoWords(u);
  return `<button class="undo" data-a="undo" data-k="${u.kind}" data-rid="${esc(u.rid)}" data-n="${u.b}" data-e="${u.e}" aria-label="${w.text}">${svg('undo')}<span>${w.pre}</span>${w.nm ? `<i>${w.nm}</i>` : ''}<span>${w.post}</span></button>`;
}
function undoSheet(u) {
  Sound.init(); Sound.tap(); const s = $('#sheet'), w = undoWords(u); undoing = u;
  s.innerHTML = `<div class="pane center" role="dialog" aria-modal="true" aria-label="Undo">${sheetTop(w.text + '?')}<p class="dim" style="margin-top:6px">${w.then}</p><p class="dim" style="margin-top:4px">This is your one undo for this game.</p><div class="stack"><button class="btn main" id="undoit" data-a="undoit">Undo</button><button class="btn" data-a="close">Never mind</button></div></div>`;
  s.classList.remove('look', 'high'); s.classList.toggle('over', !$('#call').hidden); s.hidden = false; // over the Dudo screen, when the question is about a call
}
function lateUndo() { // someone bid, called or moved on first
  undoing = null; const s = $('#sheet'); Sound.bad();
  s.innerHTML = `<div class="pane center" role="dialog" aria-modal="true" aria-label="Too late to undo">${sheetTop('Too late to undo')}<p class="dim" style="margin-top:6px">The game has moved on. You still have your undo.</p><div class="stack"><button class="btn main" data-a="close">OK</button></div></div>`;
  s.classList.remove('look', 'high', 'over'); s.hidden = false;
}
new MutationObserver(() => { const s = $('#sheet'); if (s.hidden) s.classList.remove('over'); }).observe($('#sheet'), { attributes: true, attributeFilter: ['hidden'] });
function undoNote(u) { // what every phone says after an undo
  const me = Table.me.id, nm = id => (Table.t.players.find(p => p.id === id) || {}).name || 'Someone', I = u.by === me, own = u.who === u.by, whose = u.who === me ? 'your' : own ? 'their own' : nm(u.who) + '’s';
  if (u.kind === 'bid') return `${I ? 'You' : nm(u.by)} undid ${whose} bid of ${Rules.say(u.q, u.f)}.${I && own ? '' : u.who === me ? ' Your turn again.' : ''}`;
  if (u.kind === 'call') return `${I ? 'You' : nm(u.by)} undid ${whose} ${u.cz ? 'Calza' : 'Dudo'} call. Everyone rolls again.`;
  return `${I ? 'You' : nm(u.by)} ${own ? 'took' : 'gave'} ${u.who === me ? 'your' : own ? 'their' : nm(u.who) + '’s'} die back. Everyone rolls again.`;
}
function tell(text) { const t = document.createElement('p'); t.className = 'note'; t.textContent = text; $('#toasts').append(t); while ($('#toasts').children.length > 2) $('#toasts').firstChild.remove(); placePops(); setTimeout(() => t.remove(), 5000); } // a note from the table itself
function openOnline() {
  Sound.init(); Sound.tap(); const s = $('#sheet'); newRules = cleanRules(myRules); // a new table starts from the rules this player chose last (a change on this sheet is saved at once, so this is always up to date)
  s.innerHTML = `<div class="pane" role="dialog" aria-modal="true" aria-label="Play online">${sheetTop('Play online')}<p class="dim">Everyone’s phone joins one table, in the same room or miles apart. The app counts the dice and keeps score. You can add bots once you’re in.</p>
    ${nameField()}${lookRow()}
    ${roomList()}
    <div class="field">Got a code?<div class="row"><input id="code" inputmode="numeric" pattern="[0-9]*" maxlength="4" placeholder="0000" autocomplete="off" aria-label="Table code"><button class="btn main" data-a="join">Join</button></div></div>
    <p id="joinerr" role="alert"></p><button class="btn main" id="openit" style="width:100%;margin-bottom:8px" data-a="open" hidden></button>${rulesRow('Change', newRules)}<button class="btn" style="width:100%;margin-top:8px" data-a="create">Start a new table</button></div>`;
  $('#code').value = draftCode; s.classList.remove('look'); s.classList.add('high'); s.hidden = false;
}
$('#online').onclick = openOnline; $('#keep').onclick = () => openKeep(); $('#past').onclick = () => openPast();
$('#mine').onclick = () => { // already on screen: put any sheet away and pick the cup up
  $('#sheet').hidden = true; if (!armed) Sound.tap(); arm(); const el = $('#say'); el.classList.remove('hey'); void el.offsetWidth; el.classList.add('hey');
};
// A sheet takes the focus when it opens and hands it back when it closes. Escape closes it.
let opener = null, sheetUp = false;
new MutationObserver(() => {
  const s = $('#sheet'), p = s.querySelector('.pane'), now = document.activeElement;
  if (s.hidden) { if (sheetUp && opener && opener.isConnected && opener !== document.body) try { opener.focus({ preventScroll: true }); } catch (e) {} sheetUp = false; opener = null; return; }
  if (!sheetUp) { sheetUp = true; opener = now; }
  if (p && !p.contains(now)) { p.tabIndex = -1; try { p.focus({ preventScroll: true }); } catch (e) {} }
}).observe($('#sheet'), { attributes: true, attributeFilter: ['hidden'], childList: true });
// The layer a sheet sits in never scrolls, only the sheet itself does: an iPhone can leave a layer scrolled after the keyboard has come and
// gone, which once hid the title and the X of a tall sheet. Put back whenever a sheet opens and whenever typing ends.
const unscroll = () => { for (const el of [$('#sheet'), $('#rules'), document.scrollingElement]) if (el && el.scrollTop) el.scrollTop = 0; };
new MutationObserver(unscroll).observe($('#sheet'), { attributes: true, attributeFilter: ['hidden'], childList: true });
document.addEventListener('focusout', e => { if (e.target.closest && e.target.closest('#sheet') && e.target.matches('input')) setTimeout(() => { const n = document.activeElement; if (!n || !n.matches || !n.matches('input,iframe')) unscroll(); }, 60); });
/* ---------- pull a sheet down ---------- */
// Any sheet with an X (or a back arrow or Done, where it was opened from another sheet) can be pulled down to close. The pull starts on the
// header, or anywhere once the sheet and whatever scrolls inside it are at the top, so it never fights scrolling; it must be mostly downward,
// so the rows that scroll sideways keep working. The sheet follows the finger and closes past a quarter of its height or on a quick flick;
// otherwise it springs back. Closing is a tap on the sheet's own close button, so it does exactly what that does (shut(), closeHow()).
// With Reduce Motion the sheet doesn't follow; it just closes.
let pull = null;
const pullEnd = () => { if (!pull) return; const { pane, x, dy, t0, on } = pull; pull = null; if (!on) return;
  const fast = dy > 30 && dy / Math.max(1, Date.now() - t0) > .45, far = dy > Math.max(60, pane.getBoundingClientRect().height / 4); pane.classList.remove('pull');
  if (!(fast || far) || !x.isConnected) { pane.classList.add('back'); pane.style.transform = ''; return void setTimeout(() => pane.classList.remove('back'), 220); }
  const close = () => { pane.classList.remove('away'); pane.style.transform = ''; if (x.isConnected && pane.getClientRects().length) x.click(); };
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return close(); pane.classList.add('away'); pane.style.transform = 'translateY(100%)'; setTimeout(close, 180);
};
for (const layer of [$('#sheet'), $('#rules')]) {
  layer.addEventListener('touchstart', e => {
    pull = null; if (e.touches.length !== 1) return; const pane = e.target.closest && e.target.closest('.pane'), x = pane && pane.querySelector('.top [data-a=close]'); if (!x || e.target.closest('input,iframe')) return;
    let ok = !!e.target.closest('.top,.htop'); if (!ok) { ok = true; for (let el = e.target; el && ok; el = el === pane ? null : el.parentNode) if (el.scrollTop > 0) ok = false; } // header, or everything under the finger is scrolled to its top
    if (ok) pull = { pane, x, x0: e.touches[0].clientX, y0: e.touches[0].clientY, dy: 0, t0: Date.now(), on: false };
  }, { passive: true });
  layer.addEventListener('touchmove', e => {
    if (!pull) return; const t = e.touches[0], dy = t.clientY - pull.y0, dx = t.clientX - pull.x0;
    if (!pull.on) { if (dy < -6 || Math.abs(dx) > 12 && Math.abs(dx) > dy) return void (pull = null); if (dy < 10 || dy < Math.abs(dx) * 1.5) return; pull.on = true; pull.pane.classList.add('pull'); }
    if (e.cancelable) e.preventDefault(); pull.dy = Math.max(0, dy); if (!matchMedia('(prefers-reduced-motion:reduce)').matches) pull.pane.style.transform = `translateY(${pull.dy}px)`;
  }, { passive: false });
  layer.addEventListener('touchend', pullEnd); layer.addEventListener('touchcancel', () => { if (pull) { pull.dy = 0; pullEnd(); } });
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) { e.preventDefault(); shut(); } });
// Closing the sheet part-way through joining calls it off.
new MutationObserver(() => { if ($('#sheet').hidden && busy) Table.cancel(); }).observe($('#sheet'), { attributes: true, attributeFilter: ['hidden'] });
$('#sheet').addEventListener('input', e => { typed = true; if (e.target.dataset.i) { names[e.target.dataset.i] = e.target.value; store.set('names', names); } if (e.target.id === 'code') draftCode = e.target.value = e.target.value.replace(/\D/g, ''); if (e.target.id === 'myname') draftName = e.target.value; });
$('#sheet').addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return; e.preventDefault(); if (e.target.id === 'code') return seatMe('join');
  const all = [...document.querySelectorAll('.name input')], nx = all[all.indexOf(e.target) + 1]; nx ? nx.focus() : e.target.blur(); // down the list of names
});
let busy = false;
async function seatMe(how, saved) {
  if (busy) return; const name = $('#myname').value.trim(), err = $('#joinerr'), code = saved ? saved.code : how === 'open' ? $('#openit').dataset.code : $('#code').value; $('#openit').hidden = true;
  if (!name) { err.textContent = 'Add your name first.'; return $('#myname').focus(); }
  if (how === 'join' && !/^\d{3,4}$/.test(code)) { err.textContent = 'The code is 3 or 4 digits.'; return $('#code').focus(); }
  // Typing leaves iPhone's shake-to-undo armed. Clear it with a quick reload now, before connecting, not after.
  if (typed) { let ok = false; try { sessionStorage.setItem('seat', JSON.stringify({ how, name, code, saved, rules: newRules })); sessionStorage.setItem('browser', '1'); ok = true; } catch (e) {} if (ok) return location.reload(); }
  Sound.init(); busy = true; document.querySelectorAll('#sheet .btn').forEach(b => b.disabled = true); err.textContent = how === 'join' ? `Finding table ${code}…` : how === 'open' ? `Opening ${code}…` : 'Setting the table…';
  const slow = setTimeout(() => { if (busy) err.textContent = 'Still looking. Slow connection…'; }, 6000);
  const rules = Object.assign({ tap: store.get('tap', false), look: store.get('look', 'rosewood') }, newRules || cleanRules(myRules));
  let bad; try { bad = how === 'join' ? await Table.join(name, code) : how === 'open' ? await Table.enter(name, code, (saved || rooms.find(r => r.code === code) || {}).club, rules) : await Table.create(name, rules); } catch (e) { bad = 'That didn’t work. Try again.'; }
  clearTimeout(slow); busy = false; if (bad === 'cancel') return; document.querySelectorAll('#sheet .btn').forEach(b => b.disabled = false);
  if (bad) { Sound.bad(); err.textContent = bad; if (how === 'join' && bad.startsWith('No table')) { const o = $('#openit'); o.textContent = `Open ${code} as our room`; o.dataset.code = code; o.hidden = false; } return; }
  Sound.good(); draftName = null; draftCode = ''; newRules = null; $('#sheet').hidden = true; go('cup');
}

/* ---------- chat ---------- */
// Lives in memory for this table only. The Chat button opens a small tray (openTray): a face or a quick line takes one tap and you are back in the game.
// The full chat (openChat) is one more tap away, for reading back and for typing the longer insults. What anyone says pops up on every phone for a moment (pop).
const QUICK = ['Liar!', 'No chance', 'Nice one', 'Hurry up', 'Easy', 'Good game', 'Prove it', 'Drink!'], FACES = ['😂', '🤥', '🔥', '💀', '👑', '🍻'];
let chat = { room: '', list: [] }, unread = 0, draft = ''; try { chat = JSON.parse(sessionStorage.getItem('chat')) || chat; } catch (e) {}
const chatting = () => !$('#sheet').hidden && !!$('#chatlog');
function heardSay(m, mine, bot) { // bot: table talk from a bot, kept in the chat but never counted as unread
  if (chat.room !== Table.t.room) chat = { room: Table.t.room, list: [] };
  chat.list = [...chat.list, { name: m.name, text: m.text, mine: !!mine, bot: !!bot }].slice(-60); try { sessionStorage.setItem('chat', JSON.stringify(chat)); } catch (e) {}
  if (chatting()) drawLog(); if (mine) return;
  Sound.pop(); if (chatting()) return; if (!bot) { unread++; drawChat(); } pop(m, bot);
}
// A line someone just said, shown for a moment on whatever tab is up: their cup, their name and the line; a face on its own is drawn large.
// It never takes a tap (the whole #toasts layer lets them through), at most three show at once, and placePops keeps them off the dice, the bid and the buttons.
// mine: the quiet "Sent" after your own quick line.
const LONE = (() => { try { return new RegExp('^(?:[\\p{Extended_Pictographic}\\p{Emoji_Modifier}\\u200d\\ufe0f\\u{1f1e6}-\\u{1f1ff}]|\\s){1,12}$', 'u'); } catch (e) { return /^\b$/; } })(), POP = 2800;
function pop(m, bot, mine) {
  const box = $('#toasts'), t = document.createElement('p'), n = !bot && !mine && m.id && Table.on ? Table.note(m.id) : null;
  t.className = 'pop' + (mine ? ' mine' : '') + (LONE.test(m.text) ? ' big' : '');
  t.innerHTML = (mine ? '<b>Sent</b>' : `<i>${bot ? svg('bot') : n ? Looks.art(n.cup, n.mark) : ''}</i><b>${esc(m.name)}</b>`) + `<span>${esc(m.text)}</span>`;
  box.append(t); while (box.querySelectorAll('.pop').length > 3) box.querySelector('.pop').remove(); placePops();
  setTimeout(() => { if (matchMedia('(prefers-reduced-motion:reduce)').matches) return t.remove(); t.classList.add('gone'); setTimeout(() => t.remove(), 260); }, mine ? 1300 : POP);
}
// Under the Chat button when three short lines fit there; on a short phone, where the dice come up close to it, along the very top instead, one line each.
// Either way the oldest lines go first until nothing reaches the dice or the line with the bid.
function placePops() {
  const box = $('#toasts'); box.classList.remove('top'); if (!box.firstChild) return; let lim = innerHeight;
  if (tab === 'cup' && Table.on && $('#call').hidden) {
    lim = $('#say').getBoundingClientRect().top;
    const bd = $('#board'); if (!bd.hidden) lim = Math.min(lim, bd.getBoundingClientRect().top);
    if (cup.phase !== 'ready' && cup.dice.length) { const m = $('#table').getScreenCTM(); if (m) lim = Math.min(lim, m.f + m.d * (Math.min(...cup.dice.map(d => d.y)) - 58)); } // where the highest die begins, whether or not the cup is up
  }
  const over = () => box.getBoundingClientRect().bottom > lim - 4;
  if (box.getBoundingClientRect().top + 112 > lim - 4) box.classList.add('top');
  for (let p; over() && (p = [...box.children].find(c => c !== box.lastChild && c.classList.contains('pop')));) p.remove();
}
if (window.ResizeObserver) new ResizeObserver(placePops).observe(stage);
function drawChat() { // the button, with a dot when there’s something new
  const b = $('#chat'); b.hidden = !Table.on || Table.local; if (!Table.on) { unread = 0; $('#toasts').textContent = ''; if (chat.list.length) { chat = { room: '', list: [] }; try { sessionStorage.removeItem('chat'); } catch (e) {} } }
  for (const i of [b.lastChild, $('.tochat i')]) if (i) { i.hidden = !unread; i.textContent = unread > 9 ? '9+' : unread || ''; }
  b.setAttribute('aria-label', unread ? `Chat, ${unread} new` : 'Chat');
}
function drawLog() {
  const l = $('#chatlog'), list = Table.on && chat.room === Table.t.room ? chat.list : [];
  l.innerHTML = list.length ? list.map(m => `<p class="${m.mine ? 'mine' : ''}">${m.mine ? '' : `<b>${esc(m.name)}${m.bot ? ' <i>bot</i>' : ''}</b>`}<span>${esc(m.text)}</span></p>`).join('') : '<p class="dim">Say something. Everyone at the table sees it.</p>'; l.scrollTop = l.scrollHeight;
}
function say(text) { const t = Table.say(text); if (t) { heardSay({ name: Table.me.name, text: t }, true); Sound.tap(); } return !!t; }
// The text box sits in its own small frame. Throwing the frame away afterwards forgets the typing,
// so shaking an iPhone for the next roll shouldn’t bring up its “Undo Typing” box.
function typeBox() {
  const f = document.createElement('iframe'); f.title = 'Message'; f.srcdoc = '<!DOCTYPE html><meta charset="utf-8"><style>*{box-sizing:border-box;margin:0}body{background:transparent}input{width:100%;height:50px;border:0;border-radius:14px;padding:0 14px;background:#0006;color:#f3e8d2;font:400 17px -apple-system,system-ui,Roboto,sans-serif;outline:0;box-shadow:inset 0 0 0 1px #f3e8d226;-webkit-appearance:none}input:focus{box-shadow:inset 0 0 0 2px #f3e8d2}input::placeholder{color:#cdb69899}</style><input maxlength="120" placeholder="Message" aria-label="Message" autocomplete="off" enterkeyhint="send">';
  f.onload = () => { const i = f.contentDocument.querySelector('input'); i.value = draft; i.oninput = () => { draft = i.value; }; i.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); sendTyped(); } }; };
  $('#typebox').append(f);
}
function sendTyped() { if (!say(draft)) return; draft = ''; const f = $('#typebox iframe'), i = f && f.contentDocument.querySelector('input'); if (i) i.value = ''; }
const quickRows = () => `<div class="quick faces">${FACES.map(q => `<button data-a="quick">${q}</button>`).join('')}</div><div class="quick">${QUICK.map(q => `<button data-a="quick">${q}</button>`).join('')}</div>`;
function openTray() { // the Chat button: a small tray at the foot of the screen, with the game still in view above it
  Sound.init(); Sound.tap(); if (!Table.on || Table.local) return; const s = $('#sheet'); s.classList.remove('look', 'high'); s.classList.add('tray'); unread = 0; // opening the tray counts as having looked
  s.innerHTML = `<div class="pane" role="dialog" aria-modal="true" aria-label="Quick chat">${quickRows()}<button class="tochat" data-a="fullchat" aria-label="Open the chat to read or type"><span>Type a message</span>${svg('chat')}Chat<i hidden></i></button></div>`;
  s.hidden = false; drawChat();
}
function openChat() { // the whole chat: what was said, the same quick lines, and the box to type in
  Sound.tap(); if (!Table.on) return; const s = $('#sheet'); s.classList.remove('look', 'tray'); s.classList.add('high'); unread = 0; $('#toasts').textContent = '';
  s.innerHTML = `<div class="pane" role="dialog" aria-modal="true" aria-label="Chat"><div class="top"><h2>Chat</h2><button class="icon" data-a="close" aria-label="Close">${svg('x')}</button></div><div id="chatlog"></div>
    ${quickRows()}<div class="row"><div id="typebox"></div><button class="btn main" style="flex:none" data-a="sendtyped">Send</button></div></div>`;
  s.hidden = false; typeBox(); drawLog(); drawChat();
}
$('#chat').onclick = openTray;
new MutationObserver(() => { const s = $('#sheet'), f = $('#typebox iframe'); if (s.hidden) { s.classList.remove('tray'); if (f) f.remove(); } }).observe($('#sheet'), { attributes: true, attributeFilter: ['hidden'] });

/* ---------- table rules ---------- */
// The rules a table plays. One card (rulesCard) with a three-way choice at the top: Standard rules (the published ones, where a new phone
// starts), House rules (ours) and Custom rules. The two sets each show a short summary and no switches; Custom shows a switch for every
// rule, starting from the set the table was on. The card is shown
// wherever a game is set up: the bots chooser, Play online, the lobby and the Table tab between games. In the shared table the rules are
// plain fields, so a phone on any version reads the ones it knows:
//   ones: bids on ones allowed. same: same number of dice with a higher face allowed. (both off = house rules; table.js keeps them off around older phones)
//   anyone: anyone can call, not only the next player. strict: the face can't go down. duel: palifico even with two players left.
//   flip: in a palifico round a player on their last die can change the face. calza: the exact call. (Both since 3.0, kept off around older phones too.)
//   book: the seven spell the standard rules exactly. Worked out from them, and sent along because phones on 2.8 and 2.9 go by it.
const RK = ['ones', 'same', 'anyone', 'strict', 'duel', 'flip', 'calza'], HOUSE = { book: false, ones: false, same: false, anyone: true, strict: false, duel: false, flip: false, calza: false }, BOOK = { book: true, ones: true, same: true, anyone: false, strict: false, duel: false, flip: true, calza: false };
const cleanRules = r => { r = r || {}; const x = { ones: !!r.ones, same: !!r.same, anyone: r.anyone !== false, strict: !!r.strict, duel: !!r.duel, flip: !!r.flip, calza: !!r.calza }; x.book = RK.every(k => x[k] === BOOK[k]); return x; };
// Each switch: field, name, the line when on, the line when off. The first two are on when their field is off. Always in this order.
const RULES = [['ones', 'No bids on ones', 'Ones are wild, so nobody bids on them.', 'Off: you can bid on ones. Half the dice to switch to ones, double plus one to switch back.'],
  ['same', 'Every bid needs more dice', 'The number of dice always goes up, on any face.', 'Off: the same number of dice is fine if the face is higher.'],
  ['anyone', 'Anyone can call', 'Anyone can call Dudo, except on their own bid.', 'Off: only the next player can call Dudo.'],
  ['strict', 'Strict faces', 'The face can never go down.', 'Off: raise the number of dice and pick any face.'],
  ['duel', 'Palifico with two left', 'Palifico even when only two players are left.', 'Off: no palifico once only two players are left.'],
  ['flip', 'One-die players can change the face', 'In a palifico round, a player on their last die can change the face.', 'Off: in a palifico round the face is locked for everyone.'],
  ['calza', 'Calza', 'Call Calza when a bid is exactly right. Right, you take a die back. Wrong, you lose one.', 'Off: nobody can call Calza, the call that a bid is exactly right.']];
// What the card says for each set: one line, then the set in four plain lines.
const SETS = { 'Standard rules': ['The published rules.', ['Ones are wild, and you can bid on them: half the dice to switch to ones, double plus one to switch back.', 'Raise the number of dice, or keep it and raise the face.', 'Only the next player can call Dudo.', 'Palifico when someone drops to one die.']],
  'House rules': ['Faster and simpler.', ['Ones are wild and nobody bids on them.', 'Every bid needs more dice than the last, on any face.', 'Anyone can call Dudo, not only the next player.', 'Palifico when someone drops to one die.']] };
const ruleOn = (r, k) => k === 'ones' || k === 'same' ? !r[k] : !!r[k];
const rulesName = r => RK.every(k => !!r[k] === BOOK[k]) ? 'Standard rules' : RK.every(k => !!r[k] === HOUSE[k]) ? 'House rules' : 'Custom rules';
const rulesBase = r => RK.filter(k => !!r[k] !== BOOK[k]).length < RK.filter(k => !!r[k] !== HOUSE[k]).length ? 'Standard rules' : 'House rules'; // the set a custom table is nearest to
// myRules: the rules this player chose last, on this phone. Every new game or table starts from them: the bots, a new online table, the
// one-phone score game. newRules: the table about to be started online.
// A phone that has never opened the app starts on Standard rules, saved at once so it is still on them next time. A phone that already had
// anything saved keeps its last choice, and with no choice saved it stays on House rules, as it was before 3.5.
const savedRules = store.get('rules', null); if (savedRules && savedRules.book && savedRules.flip == null) savedRules.flip = true; // Standard rules chosen on 2.8 or 2.9 stay Standard rules: the set now has the one-die rule in it
let myRules = cleanRules(savedRules || (newPhone ? BOOK : { anyone: store.get('anyone', true), strict: store.get('strict', false), duel: store.get('duel', false) })), newRules = null, rulesFrom = null, rulesFor = 'mine', ruleNote = '';
if (newPhone && !savedRules) store.set('rules', myRules);
// customOn: this phone has the Custom switches open. The name shown everywhere else (the row, the chip, the "?" sheet, the note to the table)
// is worked out from the rules alone, so every phone agrees: switches that spell a set exactly are named as that set.
let customOn = false;
const ruling = () => !$('#sheet').hidden && !!$('#sheet .trules');
const drafting = () => !Table.on && !!newRules && !$('#sheet').hidden && (!!$('#code') || (ruling() && rulesFor === 'new')); // setting up a new online table
const rulesNow = () => Table.on ? cleanRules(Table.t) : drafting() ? newRules : myRules;
const rulesFree = () => !Table.on || tableFree(); // at a table the rules only change between games
const rulesRow = (verb, r) => { const n = rulesName(r || rulesNow()); return `<button class="lookrow rulesrow" data-a="rules" aria-label="Table rules: ${n}. ${verb}"><span>Table rules</span><em>${n}</em><b>${verb}</b></button>`; };
function rulesCard(r) {
  r = r || rulesNow(); const free = rulesFree(), n = rulesName(r), dis = free ? '' : 'disabled', sw = (k, on, t, line) => `<button class="switch" role="switch" aria-checked="${on}" data-rule="${k}" ${dis}><span>${t}<small>${line}</small></span><i></i></button>`;
  if (!free) customOn = false; const at = customOn ? 'Custom rules' : n; // during a game the card is read-only and shows what is being played
  const seg = (k, t) => `<button role="radio" aria-checked="${at === t}" aria-label="${t}" data-rule="${k}" ${dis}>${t.split(' ')[0]}</button>`;
  const body = SETS[at] ? `<div class="setsum"><p><b>${at}.</b> ${SETS[at][0]}</p><ul>${SETS[at][1].map(l => `<li>${l}</li>`).join('')}</ul></div>`
    : `<p class="setline">${n === 'Custom rules' ? `Changed from ${rulesBase(r)}.` : `The same as ${n} so far. Change any switch.`}</p><div class="subs">${RULES.map(([k, t, on, off]) => sw(k, ruleOn(r, k), t, ruleOn(r, k) ? on : off)).join('')}</div>`;
  return `<div class="trules"><div class="seg three" role="radiogroup" aria-label="Rule set">${seg('book', 'Standard rules')}${seg('house', 'House rules')}${seg('custom', 'Custom rules')}</div>${body}<p class="rnote" role="alert">${free ? ruleNote : 'The rules can change between games.'}</p></div>`;
}
function drawRuleCards(r) { // in place, keeping the switch that was tapped in focus
  document.querySelectorAll('.trules').forEach(el => { const at = document.activeElement, k = at && el.contains(at) ? at.dataset.rule : '', box = el.parentNode; el.outerHTML = rulesCard(r); const b = k && box.querySelector(`[data-rule="${k}"]`); if (b) try { b.focus({ preventScroll: true }); } catch (e) {} });
  if (tab === 'cup' && Table.on) { const c = $('#ruleschip'), n = rulesName(rulesNow()); if (!c.hidden && c.textContent !== n) c.textContent = n; }
}
// Table rules as their own sheet, like Style: opened from another sheet (from), Done goes back there.
function rulesSheet(from, set) {
  Sound.init(); Sound.tap(); const s = $('#sheet'); s.classList.remove('high', 'look'); rulesFrom = from || null; rulesFor = set || 'mine'; ruleNote = ''; customOn = false;
  const r = Table.on ? cleanRules(Table.t) : rulesFor === 'new' && newRules ? newRules : myRules;
  const why = Table.on ? Table.local ? rulesFree() ? 'For your games against the bots.' : '' : rulesFree() ? 'For everyone at this table. Anyone here can change them between games.' : Table.t.tap ? '' : 'Bids are out loud at this table, so the app uses these for palifico, Calza and the bid checker.'
    : rulesFor === 'new' ? 'For the table you start. Anyone there can change them between games.' : $('#sitdown') ? 'For your games against the bots.' : 'With one phone keeping score the bids are out loud, so the app uses these for palifico, Calza and the bid checker.';
  s.innerHTML = `<div class="pane" role="dialog" aria-modal="true" aria-label="Table rules"><div class="top">${from ? `<button class="icon" data-a="close" aria-label="Back" style="margin-left:-10px">${svg('back')}</button>` : ''}<h2>Table rules</h2>${from ? '<button class="exit" data-a="close">Done</button>' : `<button class="icon" data-a="close" aria-label="Close">${svg('x')}</button>`}</div>${why ? `<p class="dim">${why}</p>` : ''}${rulesCard(r)}</div>`;
  s.hidden = false;
}
function ruleTap(k) { // a tap on the card: one of the two sets, Custom, or one rule's switch
  const r = rulesNow(); if (!rulesFree()) return;
  if (k === 'custom') { customOn = true; ruleNote = ''; Sound.tap(); return drawRuleCards(); } // the switches open on the set the table is on; nothing changes until one is tapped
  customOn = !(k === 'house' || k === 'book'); let next = cleanRules(k === 'house' ? HOUSE : k === 'book' ? BOOK : Object.assign({}, r, { [k]: !r[k] })); ruleNote = '';
  const keep = () => { myRules = next; store.set('rules', myRules); }; // whatever this player picks, anywhere, is where their next game or table starts
  if (Table.on) { // the table tells every phone, and this one redraws when it hears itself (onTable)
    if (Table.lacks(next)) { // someone here is on a version that doesn't know one of these rules (table.js)
      const less = cleanRules(Object.assign({}, next, { flip: false }));
      if (k === 'book' && !Table.lacks(less)) { next = less; ruleNote = 'Everyone needs the latest version for “One-die players can change the face”, so that one stays off.'; } // the rest of the standard rules still go on
      else { Sound.bad(); ruleNote = 'Everyone needs the latest version for this rule.'; return drawRuleCards(); }
    }
    Table.rules(next); Sound.tap(); keep(); return drawRuleCards();
  }
  if (drafting()) newRules = next; keep(); Sound.tap(); drawRuleCards(rulesNow()); drawChecker();
}
$('#ruleschip').onclick = () => rulesSheet(null);

/* ---------- how to play, and help in a game ---------- */
// How to play (`#rules`) is instruction only, and teaches one rule set at a time: the tutorial's two buttons, a Standard | House switch
// (howSet), how to play under that set, then Palifico, Calza and the bid checker folded away until tapped (howOpen). It is a sheet like
// Style, Past games and Share: brown, with an X, about nine tenths of the screen, its title, X and set switch pinned while the rest scrolls.
// It lives in its own layer (#rules) so the "?" sheet of a game can swap to it and back (howBack) without a sheet on a sheet.
// The switches live on the Table rules card.
let learnButtons = () => '', version = '', bidPal = false, bidOne = false, A = { q: 3, f: 4 }, B = { q: 4, f: 3 };
let howSet = 'book', howCustom = false, howOpen = {}, howHtml = '', howHead = '', howBack = false;
const howRules = () => cleanRules(howSet === 'house' ? HOUSE : BOOK), checkBase = () => reading() ? howRules() : rulesNow(); // How to play checks against the set being read, the "?" sheet against the table
const checkerRules = () => { const r = checkBase(); return { strict: r.strict, palifico: bidPal, ones: r.ones, same: r.same, free: bidPal && r.flip && bidOne }; };
// "Is that bid legal?", checked against the rules of the table you are at, or your own Table rules. On the How to play screen and in the "?" sheet of a game.
function checker(using) {
  const R = checkBase(), o = checkerRules(), fs = Rules.faces(o); if (!R.ones) { if (A.f === 1) A.f = 2; if (B.f === 1) B.f = 2; }
  const bid = (k, v, l) => `<div class="bid" role="group" aria-label="${l}"><span class="dim">${l}</span><div class="step"><button data-k="${k}" data-d="-1" aria-label="Fewer" ${v.q <= 1 ? 'disabled' : ''}>−</button><b>${v.q}</b><button data-k="${k}" data-d="1" aria-label="More" ${v.q >= 40 ? 'disabled' : ''}>+</button></div><div class="faces">${fs.map(f => `<button data-k="${k}" data-f="${f}" aria-pressed="${v.f === f}" aria-label="${Rules.NAMES[f]}">${f}</button>`).join('')}</div></div>`;
  const r = Rules.checkBid(A, B, o);
  const sw = (a, on, t, s) => `<button class="switch" role="switch" aria-checked="${on}" data-a="${a}"><span>${t}<small>${s}</small></span><i></i></button>`;
  return `${using ? `<p class="dim using">Checked against <b>${rulesName(R)}</b>.</p>` : ''}${bid('A', A, 'Last bid')}${bid('B', B, 'New bid')}
    <div class="verdict ${r.ok ? '' : 'no'}" aria-live="polite"><b>${Rules.say(A.q, A.f)} → ${Rules.say(B.q, B.f)}: ${r.ok ? 'legal' : 'not legal'}</b>${r.why}</div>
    <div class="cswitch">${sw('pal', bidPal, 'Palifico round', 'Ones aren’t wild and the face is locked.')}${bidPal && R.flip ? sw('one', bidOne, 'The bidder is on their last die', 'At this table they can change the face.') : ''}</div>`;
}
function drawChecker() { // in place, keeping the button that was tapped in focus
  document.querySelectorAll('.checker').forEach(el => {
    const at = document.activeElement, d = at && el.contains(at) ? at.dataset : null, q = !d ? '' : d.a ? `[data-a="${d.a}"]` : d.k ? `[data-k="${d.k}"]` + (d.d ? `[data-d="${d.d}"]` : `[data-f="${d.f}"]`) : '';
    el.innerHTML = checker(!!el.dataset.using); const b = q && el.querySelector(q); if (b) try { b.focus({ preventScroll: true }); } catch (e) {}
  });
}
function checkTap(b) { // a tap inside a bid checker
  const d = b.dataset, was = Rules.checkBid(A, B, checkerRules()).ok;
  if (d.k) { const v = d.k === 'A' ? A : B; if (d.d) v.q += +d.d; if (d.f) v.f = +d.f; }
  if (d.a === 'pal') bidPal = !bidPal; if (d.a === 'one') bidOne = !bidOne;
  const now = Rules.checkBid(A, B, checkerRules()).ok; Sound[now === was ? 'tap' : now ? 'good' : 'bad'](); drawChecker();
}
function drawRules() {
  const house = howSet === 'house', set = house ? 'House rules' : 'Standard rules', li = a => a.map(l => `<li>${l}</li>`).join('');
  const seg = (k, t) => `<button role="radio" aria-checked="${howSet === k}" data-a="set" data-set="${k}">${t}</button>`;
  const fold = (k, h, body) => `<details class="card fold" data-k="${k}" ${howOpen[k] ? 'open' : ''}><summary><h2>${h}</h2></summary>${body}</details>`;
  const head = `<div class="top">${howBack ? `<button class="icon" data-a="tohelp" aria-label="Back to the bid checker" style="margin-left:-10px">${svg('back')}</button>` : ''}<h2>How to play</h2><button class="icon" data-a="close" aria-label="Close">${svg('x')}</button></div>
    <div class="seg two" role="radiogroup" aria-label="Rules to read">${seg('book', 'Standard rules')}${seg('house', 'House rules')}</div>`;
  if (head !== howHead || !$('#rules .htop').firstChild) { const at = document.activeElement, k = at && $('#rules .htop').contains(at) && at.dataset.set; $('#rules .htop').innerHTML = howHead = head; const b = k && $(`#rules [data-set="${k}"]`); if (b) try { b.focus({ preventScroll: true }); } catch (e) {} }
  const html = `
  <div class="card">${learnButtons()}
    ${howCustom ? `<p class="dim howcustom">${Table.on ? 'This table plays <b>Custom rules</b>. The “?” in the game lists them.' : 'Your Table rules are <b>Custom rules</b>. The Table rules card lists them.'}</p>` : ''}
    <ul id="howlist">${li(['Everyone starts with five dice. Shake, slam, and peek at your own.',
      'Bid on how many dice of one face there are <b>under all the cups</b>, like “six fours”. Ones are wild: they count as any face.',
      house ? 'Going round the table, raise the bid or call <b>Dudo</b> if you don’t believe it. <b>Anyone can call</b> at any time, except on their own bid.' : 'On your turn, raise the bid or call <b>Dudo</b> if you don’t believe it. Only the next player can call.',
      ...(house ? ['<b>Every bid needs more dice</b> than the last, on any face. Three fours → four threes is fine. Three fours → three fives is not.', '<b>No bids on ones.</b> Ones are wild, so nobody bids on them.']
        : ['To raise, bid more dice on any face, or the same number on a higher face. Three fours → three fives, or four twos.', 'You can bid on ones too. Switching to ones takes half the dice, rounded up: six fours → three ones. Switching back takes double plus one: three ones → seven of any face. Nobody opens on ones.']),
      'Dudo is Spanish for “I doubt it”. On Dudo, all cups lift. If there are at least as many as the bid, the caller loses a die. If there are fewer, the bidder does.',
      'Whoever lost the die starts the next round. If that knocked them out, the next player starts.',
      'Last one with dice wins.'])}</ul>
    <p class="dim howfoot">To play ${house ? 'Standard rules' : 'House rules'} or your own mix, open <b>Table rules</b> where you start a game.</p></div>
  ${fold('pal', 'Palifico', `<p>The first time someone drops to one die, the next round is palifico. They start and choose the face, and ones aren’t wild. ${house ? 'Nobody can change the face, only raise the number of dice.' : 'Everyone raises the number of dice on that face. Only a player on their last die can change the face.'} The app shows it all round. It’s skipped when only two players are left, and the app says so. Each player gets it once: someone who wins a die back and drops to one again gets no second palifico.</p>`)}
  ${fold('calza', 'Calza, an extra call', `<p>Off in Standard rules and in House rules. To play it, pick Custom in <b>Table rules</b> and switch it on. Calza says the last bid is <b>exactly right</b>.</p><ul>${li(['Any player except the bidder can call it, whoever’s turn it is, before the next bid or call.',
      'All cups lift. If the count is exactly the bid, the caller takes a die back, never more than five. If not, the caller loses a die.',
      'Either way the caller starts the next round.',
      'No Calza in a palifico round, or when only two players are left.'])}</ul>`)}
  ${fold('check', 'Is that bid legal?', `<div class="checker" data-using="1">${checker(true)}</div>`)}
  <p class="dim center" style="font-size:13px;padding:4px 10px;-webkit-user-select:text;user-select:text">Music by Kevin MacLeod (incompetech.com), shortened to loop: Bossa Antigua, Backbay Lounge, Cool Vibes, Fiddles McGinty, Tiki Bar Mixer, Mister Exposition, Del Rio Bravo, Ishikari Lore, Chill Wave. Licensed under Creative Commons: By Attribution 4.0, creativecommons.org/licenses/by/4.0</p>
  <p class="dim center" id="about" style="font-size:13px;padding:4px 10px"></p>`;
  if (html !== howHtml || !$('#about')) { // only when something changed, so a table note arriving underneath doesn't shut a section someone is reading
    $('#how').innerHTML = howHtml = html;
  }
  const about = v => { const el = $('#about'); if (el) el.textContent = `${v ? `Dudo version ${v}. ` : ''}${Sound.repairs()}`; }; about(version);
  if (!version && window.caches) caches.keys().then(ks => { const top = ks.map(k => k.match(/^perudo-(\d+)(?:-v([\d.]+))?/)).filter(Boolean).sort((a, b) => b[1] - a[1])[0]; version = top ? top[2] || top[1] : ''; about(version); }).catch(() => {});
}
// Back, or the phone's own back button or back swipe, returns to whatever was underneath: home, or the game exactly as it was left.
let howFrom = null, howPushed = false;
function openHow(fromHelp) { // fromHelp: swapped in from the "?" sheet of a game, so there is an arrow back to it
  Sound.init(); Sound.tap(); const el = $('#rules'); if (!el.hidden) return; howFrom = fromHelp === true ? $('#help') : document.activeElement; howBack = fromHelp === true; $('#sheet').hidden = true; peek(false);
  const n = rulesName(rulesNow()); howSet = n === 'House rules' ? 'house' : 'book'; howCustom = n === 'Custom rules'; howOpen = {}; howHtml = howHead = ''; // the set this table plays, or the one this phone chose last; Custom reads as Standard, with a line saying so
  el.classList.toggle('swap', howBack); el.hidden = false; drawRules(); el.firstElementChild.scrollTop = 0;
  try { history.pushState({ how: 1 }, ''); howPushed = true; } catch (e) { howPushed = false; }
  try { el.querySelector('[data-a=close]').focus({ preventScroll: true }); } catch (e) {}
}
function closeHow(back, keep) { // back: the browser already stepped back. keep: the tutorial cards are opening and take over this step of the phone's back button (learn.js)
  const el = $('#rules'); if (el.hidden) return; el.hidden = true; $('#how').innerHTML = ''; $('#rules .htop').innerHTML = ''; howHtml = howHead = '';
  if (howPushed && !back && !keep) try { if (history.state && history.state.how) { howGone = Date.now(); history.back(); } } catch (e) {} howPushed = false; // howGone: our own step back, which must not close a sheet opened straight after it
  if (!keep && howFrom && howFrom.isConnected) try { howFrom.focus({ preventScroll: true }); } catch (e) {} howFrom = null;
}
let howGone = 0;
addEventListener('popstate', () => { if (Date.now() - howGone < 400) return void (howGone = 0); if (reading() && !(history.state && (history.state.how || history.state.learn))) closeHow(true); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && reading() && $('#learn').hidden) { e.preventDefault(); closeHow(); } });
$('#rules').onclick = e => {
  const f = e.target.closest('summary'); if (f) { Sound.init(); Sound.tap(); const d = f.parentNode; return void setTimeout(() => { howOpen[d.dataset.k] = d.open; howHtml = ''; }, 0); } // a folded section: remember it is open
  if (e.target === $('#rules')) return closeHow(); // a tap outside the sheet closes it, as with every sheet
  const b = e.target.closest('button'); if (!b) return; Sound.init();
  if (b.dataset.a === 'close') { Sound.tap(); return closeHow(); }
  if (b.dataset.a === 'tohelp') { closeHow(); openHelp(); const p = $('#helpsheet'); if (p) p.style.animation = 'none'; return; } // back to the bid checker, in the same place on screen
  if (b.dataset.a === 'set') { Sound.tap(); howSet = b.dataset.set === 'house' ? 'house' : 'book'; return drawRules(); }
  if (b.closest('.checker')) checkTap(b);
};
$('#howto').onclick = () => openHow();
// "?" in a game: is that bid legal, this table's rules in a few plain lines, and the way to the whole of How to play.
// The lines are worked out from the table's own rule fields, so a Custom table reads right, and they use each rule's one name.
const rulesLines = r => [
  r.ones ? 'Ones are wild, and you can bid on them: half the dice to switch to ones, double plus one to switch back.' : '<b>No bids on ones.</b> Ones are wild, so nobody bids on them.',
  (r.same ? 'Raise the number of dice, or keep it and raise the face.' : '<b>Every bid needs more dice</b> than the last, on any face.') + (r.strict ? ' <b>Strict faces:</b> the face can never go down.' : ''),
  r.anyone ? '<b>Anyone can call</b> Dudo, except on their own bid.' : 'Only the next player can call Dudo.',
  'Palifico when someone drops to one die: ones aren’t wild and the face is locked' + (r.flip ? ', except for a player on their last die' : '') + (r.duel ? '. <b>Palifico with two left</b> is on.' : '. Not with two players left.'),
  ...(r.calza ? ['<b>Calza</b> is on: call it when a bid is exactly right. Right, you take a die back. Wrong, you lose one.'] : [])];
const helping = () => !$('#sheet').hidden && !!$('#helpsheet');
const helpRules = () => { const r = rulesNow(); return `<p>This table: <b>${rulesName(r)}</b>.</p><ul>${rulesLines(r).map(l => `<li>${l}</li>`).join('')}</ul>`; };
function drawHelp() { const el = $('#helprules'); if (el && el.innerHTML !== helpRules()) { el.innerHTML = helpRules(); drawChecker(); } } // someone changed the table rules while it was up
function openHelp() {
  Sound.init(); Sound.tap(); if (!inGame()) return; const s = $('#sheet');
  if (Table.on && Table.t.phase === 'roll' && tableGame().winner == null) { // start from the round being played: its last bid, and the smallest raise on it
    const g = tableGame(), l = Table.t.tap ? lastBid() : null, o = bidRules(g); bidPal = g.palifico; bidOne = o.free;
    if (l) { A = { q: l.q, f: l.f }; B = Rules.suggest(l, o, []) || { q: l.q + 1, f: l.f }; }
  }
  s.innerHTML = `<div class="pane" id="helpsheet" role="dialog" aria-modal="true" aria-label="Help">${sheetTop('Is that bid legal?')}<div class="checker">${checker()}</div><div class="hrules" id="helprules">${helpRules()}</div><button class="btn" style="width:100%" data-a="allrules">All the rules</button></div>`;
  s.classList.remove('look', 'high'); s.hidden = false;
}
$('#help').onclick = openHelp;

/* ---------- header, share, install ---------- */
let soundOn = store.get('sound', true); Sound.set(soundOn);
const drawSound = () => { $('#sound').innerHTML = svg(soundOn ? 'on' : 'off'); $('#sound').setAttribute('aria-label', soundOn ? 'Turn sound off' : 'Turn sound on'); const m = musicOn && soundOn; $('#music').innerHTML = svg(m ? 'note' : 'noteoff'); $('#music').setAttribute('aria-label', m ? 'Turn music off' : 'Turn music on'); };
$('#music').onclick = () => { // music needs sound, so turning it on turns both on
  musicOn = !(musicOn && soundOn); store.set('music', musicOn); if (musicOn && !soundOn) { soundOn = true; store.set('sound', true); Sound.set(true); } Sound.init(); Sound.music(musicOn ? lookNow() : ''); Sound.tap(); drawSound();
};
$('#sound').onclick = () => { soundOn = !soundOn; Sound.set(soundOn); store.set('sound', soundOn); Sound.init(); Sound.tap(); drawSound(); };
const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const inApp = /FBAN|FBAV|Instagram|Line\/|MicroMessenger|Snapchat|TikTok|musical_ly/i.test(ua);
async function copy(b) {
  try { await navigator.clipboard.writeText(URL_); b.textContent = 'Link copied'; } catch (e) { b.textContent = URL_.replace('https://', ''); }
}
// Share: the app itself, as a code to scan and a link to send. On home, and from the table sheet for a friend who doesn't have it yet (from).
let shareFrom = null;
const sharing = () => !$('#sheet').hidden && !!$('#sharesheet');
function openShare(from) {
  Sound.init(); Sound.tap(); const s = $('#sheet'); s.classList.remove('high', 'look'); shareFrom = from || null;
  s.innerHTML = `<div class="pane" id="sharesheet" role="dialog" aria-modal="true" aria-label="Deal them in"><div class="top">${from ? `<button class="icon" data-a="close" aria-label="Back" style="margin-left:-10px">${svg('back')}</button>` : ''}<h2>Deal them in</h2>${from ? '<button class="exit" data-a="close">Done</button>' : `<button class="icon" data-a="close" aria-label="Close">${svg('x')}</button>`}</div><p class="dim">Friends scan this with their camera. The page shows them how to add the app.</p><img class="qr" src="art/qr.svg" alt="QR code for ${URL_}"><div class="stack">${navigator.share ? '<button class="btn main" data-a="send">Send the link</button>' : ''}<button class="btn" data-a="copy">Copy link</button>${installed ? '' : '<button class="btn" data-a="how">Add to this phone</button>'}</div><p class="dim center" style="margin-top:14px">No sound? Check the speaker button at the top and your volume.</p></div>`;
  s.hidden = false;
}
$('#share').onclick = () => openShare(null);
$('#sheet').onclick = e => {
  const s = $('#sheet'), b = e.target.closest('button'); if (b && ['create', 'join', 'open'].includes(b.dataset.a)) return seatMe(b.dataset.a);
  if (b && b.dataset.a === 'room') return seatMe('open', rooms.find(r => r.club === b.dataset.club));
  if (b && b.dataset.a === 'forget') { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Sure?'; return; } rooms = rooms.filter(r => r.club !== b.dataset.club); store.set('rooms', rooms); b.closest('.row').remove(); return; }
  if (b && b.dataset.a === 'keep') { if (Table.on && tableFree()) { Sound.good(); Table.keep(); tableSheet(); } return; }
  if (e.target === s) return shut(); if (!b) return; const a = b.dataset.a; if (styling() && a !== 'close') return restyle(b);
  if (b.dataset.rule) return ruleTap(b.dataset.rule);
  if (b.closest('.checker')) return checkTap(b);
  if (a === 'allrules') { s.innerHTML = ''; return openHow(true); } // the same sheet goes on to How to play; its arrow comes back here
  if (a === 'getapp') return openShare(tableSheet);
  if (a === 'past') { Sound.tap(); allPast = !allPast; return openPast(true); }
  if ($('#keepsheet')) { if (a === 'rules') return rulesSheet(() => openKeep(true), 'mine'); if (a !== 'close') return keepTap(a, b); }
  if (a === 'rules') { if (busy) return; return $('#sitdown') ? rulesSheet(() => chooseBots(false), 'mine') : rulesSheet(openOnline, 'new'); } // Table rules, from the bots chooser or Play online
  if (a === 'look') { if (busy) return; return openStyle($('#sitdown') ? () => chooseBots(false) : openOnline); } // Your look, from the bots chooser or Play online
  if (a === 'leave') return leaveSheet();
  if (a === 'undoit') { const u = undoing; undoing = null; s.hidden = true; if (!Table.on || !sameUndo(undoNow(), u) || !Table.undo(u)) lateUndo(); return; } // the table has the last word
  if (a === 'leavebots') { s.hidden = true; return quitBots(); }
  if (a === 'endgame') { s.hidden = true; return endKeep(); }
  if (a === 'quick') { const q = b.textContent; if (say(q)) { s.hidden = true; pop({ text: q }, false, true); } return; } if (a === 'sendtyped') return sendTyped(); // a quick line drops you straight back in the game, with a brief "Sent"
  if (a === 'fullchat') return openChat();
  if (a === 'sendcode') navigator.share({ text: `Dudo table ${Table.code}. Open Dudo, tap Play online and type ${Table.code}. Don’t have it yet? ${URL_}` }).catch(() => {});
  if (a === 'leavetable') { customOn = false; b.disabled = true; b.textContent = 'Leaving…'; quip = ''; Table.leave(); }
  if (a === 'close') shut(); if (a === 'copy') copy(b); if (a === 'how') { s.hidden = true; showInstall(); }
  if (a === 'send') navigator.share({ title: 'Dudo', text: 'Dudo night. Your phone is the cup:', url: URL_ }).catch(() => {});
};
let prompt_ = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt_ = e; if (!$('#install').hidden) showInstall(); });
addEventListener('appinstalled', () => { prompt_ = null; $('#install').hidden = true; });
function showInstall() {
  const el = $('#install'), li = (ic, t, s) => `<li>${ic}<div>${t}${s ? `<small>${s}</small>` : ''}</div></li>`, img = '<img src="art/icon-192.png" alt="">';
  let body, play = 'Skip and play in the browser';
  if (!ios && !android) { body = `<p>Scan this with your phone to add the app.</p><img class="qr" src="art/qr.svg" alt="QR code for ${URL_}">`; play = 'Try it on this computer'; }
  else if (inApp) body = `<p>First, open this page in ${ios ? 'Safari' : 'Chrome'}.</p><ol class="steps">${li(svg('dots'), `Open this app’s menu and choose <b>Open in ${ios ? 'Safari' : 'browser'}</b>`, `No such option? Copy the link and paste it into ${ios ? 'Safari' : 'Chrome'}.`)}</ol><button class="btn main" style="width:100%" data-a="copy">Copy link</button>`;
  else if (ios) body = `<p>Three taps and it’s an app. No App Store.</p><ol class="steps">${li(svg('share'), 'Tap <b>Share</b>', `Can’t see it? Tap ${svg('dots', 'in')} first, then Share.`)}${li(svg('add'), 'Tap <b>Add to Home Screen</b>', 'Scroll down the list, or tap View More, to find it.')}${li(img, 'Tap <b>Add</b>, then open Dudo from your home screen', 'Leave “Open as Web App” on if you see it.')}</ol><p class="dim">When it asks about motion, tap <b>Allow</b> so you can shake.</p>`;
  else if (prompt_) body = `<p>One tap and it’s an app. No Play Store.</p><div class="stack"><button class="btn main" data-a="add">Install Dudo</button></div>`;
  else body = `<p>Three taps and it’s an app. No Play Store.</p><ol class="steps">${li(svg('vdots'), 'Tap the <b>menu</b> in your browser', 'In Chrome it’s at the top right.')}${li(svg('add'), 'Tap <b>Add to home screen</b> or <b>Install app</b>')}${li(img, 'Tap <b>Install</b>, then open Dudo from your home screen')}</ol>`;
  el.innerHTML = `<div class="inner"><img class="app" src="apple-touch-icon.png" alt=""><h2>${ios || android ? 'Put Dudo on your phone' : 'Dudo lives on your phone'}</h2>${body}<button class="link" data-a="play" style="margin-top:12px">${play}</button></div>`;
  el.hidden = false;
}
$('#install').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.a === 'copy') copy(b);
  if (b.dataset.a === 'add' && prompt_) { const p = prompt_; prompt_ = null; p.prompt(); await p.userChoice; showInstall(); }
  if (b.dataset.a === 'play') { Sound.init(); $('#install').hidden = true; try { sessionStorage.setItem('browser', '1'); } catch (x) {} }
};

/* ---------- phone housekeeping ---------- */
let lock = null;
async function wake() { try { if (navigator.wakeLock && !document.hidden && (!lock || lock.released)) lock = await navigator.wakeLock.request('screen'); } catch (e) {} }
document.addEventListener('visibilitychange', () => { if (document.hidden) peek(false); else if (armed) wake(); });
addEventListener('blur', () => peek(false));
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
// New versions load by themselves: check whenever the app is opened, then refresh at a quiet moment.
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker, had = !!sw.controller; let reg = null, due = false;
  sw.register('sw.js').then(r => { reg = r; r.update().catch(() => {}); }).catch(() => {});
  document.addEventListener('visibilitychange', () => { if (!document.hidden && reg) reg.update().catch(() => {}); });
  sw.addEventListener('controllerchange', () => { due = had; });
  setInterval(() => {
    const playing = Table.on ? Table.t.phase !== 'lobby' && tableGame().winner == null : cup.phase !== 'ready';
    if (!due || playing || typed || busy || shaking || peeking || !$('#sheet').hidden || !$('#call').hidden || !$('#learn').hidden || reading()) return;
    due = false; try { sessionStorage.setItem('tab', tab); if ($('#install').hidden) sessionStorage.setItem('browser', '1'); } catch (e) {} location.reload();
  }, 1500);
}
let first = '', skip = false; try { first = sessionStorage.getItem('tab') || ''; skip = !!sessionStorage.getItem('browser'); sessionStorage.removeItem('tab'); } catch (e) {}
// A score game left unfinished long ago (12 hours since its last tap), or one that was finished and then left, mustn't keep the phone off the home screen.
if (game && !first && (Date.now() - (game.at || game.id) > 432e5 || soloGame().winner != null)) { game = null; store.set('game', null); }
if (!first && game && !Table.on) first = 'score'; // opening the app on the phone that keeps score: straight to the score
drawSound(); drawPill(); drawChat(); Table.onSay(m => heardSay(m, false, !!botOf(m.id))); Table.onChange(onTable); Table.history(() => Table.on ? giveGames() : [], takeGames); Table.resume(); if (Table.on) syncCup(); dress(); go(first); if (!installed && !skip) showInstall();
try { // carry on joining after the quick reload
  const p = JSON.parse(sessionStorage.getItem('seat') || 'null'); sessionStorage.removeItem('seat');
  if (p && !Table.on) { openOnline(); $('#myname').value = p.name; $('#code').value = p.code; if (p.how === 'open') $('#openit').dataset.code = p.code; seatMe(p.how, p.saved); }
} catch (e) {}
preload();
