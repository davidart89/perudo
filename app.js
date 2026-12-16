'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem('perudo.' + k)); return v == null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('perudo.' + k, JSON.stringify(v)); } catch (e) {} }
};
const URL_ = 'https://davidart89.github.io/perudo/';
const svg = (n, c) => `<svg${c ? ` class="${c}"` : ''} aria-hidden="true"><use href="#i-${n}"/></svg>`;
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
const pick = a => a[Math.floor(Math.random() * a.length)];
function rand(n) { // fair whole number 0..n-1
  const b = new Uint32Array(1), top = Math.floor(4294967296 / n) * n;
  do crypto.getRandomValues(b); while (b[0] >= top);
  return b[0] % n;
}
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- tabs ---------- */
let tab = 'cup', typed = false;
function go(t) {
  // iPhones offer "Undo Typing" when shaken after typing. A quick reload clears that.
  if (typed) { try { sessionStorage.setItem('tab', t); sessionStorage.setItem('browser', '1'); } catch (e) {} location.reload(); return; }
  tab = t; peek(false); $('#confetti').hidden = true;
  for (const s of ['cup', 'score', 'rules']) $('#' + s).hidden = s !== t;
  document.querySelectorAll('nav button').forEach(b => b.dataset.tab === t ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  ({ cup: drawCup, score: drawScore, rules: drawRules })[t]();
}
document.querySelectorAll('nav button').forEach(b => b.onclick = () => { Sound.init(); if (b.dataset.tab !== tab) { Sound.tap(); go(b.dataset.tab); } });

/* ---------- cup ---------- */
// phase: ready (waiting for a shake) > hidden (rolled, under the cup) > open (revealed)
let cup = store.get('cup', { phase: 'ready', n: 5, dice: [] });
let armed = false, motion = 'unknown', shaking = false, peeking = false, sure = 0, line = '';
const stage = $('#stage');
const SLOTS = { 1: [[180, 330]], 2: [[122, 328], [238, 332]], 3: [[92, 322], [180, 346], [268, 322]], 4: [[118, 284], [242, 284], [118, 376], [242, 376]], 5: [[92, 284], [180, 284], [268, 284], [134, 374], [226, 374]] };
const save = () => store.set('cup', cup);

function roll() {
  const faces = Array.from({ length: cup.n }, () => 1 + rand(6)).sort((a, b) => a - b);
  cup.dice = faces.map((f, i) => { const [x, y] = SLOTS[cup.n][i]; return { f, y: y + rand(13) - 6, x: x + rand(13) - 6, v: rand(4), r: rand(13) - 6 }; });
  cup.phase = 'hidden'; line = ''; save();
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
  if (tab !== 'cup' || cup.phase !== 'ready' || document.hidden || !$('#install').hidden || !$('#sheet').hidden) return;
  const a = e.acceleration, g = e.accelerationIncludingGravity; let m = 0;
  if (a && a.x != null) m = Math.hypot(a.x, a.y, a.z); else if (g && g.x != null) m = Math.abs(Math.hypot(g.x, g.y, g.z) - 9.8);
  const now = performance.now();
  if (m > 11) {
    if (now - lastHit > 600) hits = 0;
    if (now - lastHit > 45 || !hits) { hits++; lastHit = now; }
    if (!shaking && hits >= 3) startShake();
  }
  if (shaking && m > 7) {
    if (now - lastRattle > 55) { lastRattle = now; Sound.rattle(Math.min(1, m / 34), cup.n); buzz(12); }
    clearTimeout(settle); settle = setTimeout(endShake, Math.max(420, 700 - (now - began)));
  }
}
function startShake() { shaking = true; began = performance.now(); clearTimeout(settle); settle = setTimeout(endShake, 700); drawCup(); }
function endShake() {
  if (!shaking) return; shaking = false; hits = 0; roll(); Sound.slam(cup.n); buzz([45, 40, 18, 30, 10]); drawCup();
  stage.classList.add('landed'); setTimeout(() => stage.classList.remove('landed'), 320);
}
function rollForMe() {
  if (shaking || cup.phase !== 'ready') return;
  shaking = true; drawCup(); let t = 0;
  const tick = setInterval(() => { Sound.rattle(.5 + .4 * Math.random(), cup.n); buzz(10); if (++t > 12) { clearInterval(tick); endShake(); } }, 75);
}
function peek(on) {
  if (on === peeking || (on && (cup.phase !== 'hidden' || shaking))) return;
  peeking = on; stage.classList.toggle('peek', on); Sound[on ? 'peek' : 'cover']();
  const b = $('#peek'); if (b) b.textContent = on ? 'Let go to cover' : 'Hold to peek';
}
function remark() {
  const c = [0, 0, 0, 0, 0, 0, 0]; cup.dice.forEach(d => c[d.f]++);
  const best = Math.max(...c.slice(2)), n = cup.n, N = Rules.NAMES;
  if (n === 1) return c[1] ? 'A lone ace. Respect.' : 'One die and a dream.';
  if (c[1] === n) return 'All aces. Absolutely filthy.';
  if (c[1] >= 3) return c[1] + ' aces. Filthy.';
  if (n >= 4 && best + c[1] === n) return pick(['Every die counts. Nobody will believe it.', 'The perfect hand. Frame it.']);
  if (best >= 3) return pick([best + ' ' + N[c.lastIndexOf(best)] + '. Strong.', 'A proper hand, that.']);
  if (n >= 4 && best === 1 && !c[1]) return pick(['Absolute rubbish.', 'Bluffing it was, then.']);
  return pick(['Cups up!', 'The truth comes out.', 'Count them up.']);
}
function drawCup() {
  const p = cup.phase, out = cup.n === 0;
  stage.classList.toggle('open', p === 'open'); stage.classList.toggle('peek', peeking);
  stage.classList.toggle('shaking', shaking); stage.classList.toggle('idle', p === 'ready' && !shaking && !out);
  $('#dice').innerHTML = p === 'ready' ? '' : cup.dice.map((d, i) => `<g transform="translate(${d.x} ${d.y}) rotate(${d.r})"><image class="die" style="animation-delay:${.1 + i * .07}s" href="art/d${d.f}${d.v}.webp" x="-92" y="-92" width="184" height="184"/></g>`).join('');
  $('#dice').setAttribute('aria-label', p === 'open' || peeking ? cup.dice.map(d => d.f).join(', ') : '');
  $('#cupimg').setAttribute('aria-label', 'Dice cup');
  let say, b;
  const steps = `<div class="row"><span class="lbl">Your dice</span><div class="step"><button data-a="less" aria-label="One fewer die" ${cup.n <= 1 ? 'disabled' : ''}>−</button><b>${cup.n}</b><button data-a="more" aria-label="One more die" ${cup.n >= 5 ? 'disabled' : ''}>+</button></div>${cup.n < 5 ? '<button class="btn" data-a="fresh" style="flex:none">New game</button>' : ''}</div>`;
  if (out) { say = 'You’re out.<small>You’re now in charge of drinks and loud opinions.</small>'; b = '<button class="btn main" data-a="fresh">New game, five dice</button><button class="btn" data-a="oops">I’m not out, give me one back</button>'; }
  else if (shaking) { say = pick(['Shake it!', 'Give it some!', 'Wake them up!']); b = ''; }
  else if (p === 'ready') {
    say = !armed ? 'Tap the cup to pick it up' : motion === 'ok' ? (cup.n === 1 ? 'Last die. Shake for your life.' : 'Shake to roll') : motion === 'denied' ? 'Tap Roll to play<small>To shake instead, close the app fully, reopen it and allow motion.</small>' : 'Tap Roll to play';
    b = steps + `<button class="btn ${armed ? 'main' : ''}" data-a="roll">Roll</button>`;
  } else if (p === 'hidden') { say = 'No peeking, you lot'; b = `<button class="btn main" id="peek">${peeking ? 'Let go to cover' : 'Hold to peek'}</button><button class="btn ${sure ? 'hot' : ''}" data-a="reveal">${sure ? 'Tap again to show everyone' : 'Dudo! Lift the cup'}</button>`; }
  else { if (!line) line = remark(); say = line; b = '<button class="btn main" data-a="kept">Next round</button><button class="btn" data-a="lost">I lost a die</button>'; }
  $('#say').innerHTML = say; $('#buttons').innerHTML = b;
  const pk = $('#peek'); if (pk) holdToPeek(pk);
}
function holdToPeek(el) {
  el.onpointerdown = e => { if (e.button) return; Sound.init(); try { el.setPointerCapture(e.pointerId); } catch (x) {} peek(true); };
  el.onpointerup = el.onpointercancel = el.onlostpointercapture = () => peek(false);
  el.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); peek(true); } };
  el.onkeyup = () => peek(false);
}
holdToPeek($('#cupimg'));
$('#cupimg').addEventListener('click', () => { if (cup.phase === 'ready') { if (!armed) { arm(); Sound.tap(); } } else arm(); });
$('#buttons').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a;
  arm(); if (!a) return;
  if (a === 'roll') return rollForMe();
  if (a === 'reveal') {
    if (!sure) { sure = setTimeout(() => { sure = 0; if (cup.phase === 'hidden') drawCup(); }, 2600); Sound.tap(); return drawCup(); }
    clearTimeout(sure); sure = 0; cup.phase = 'open'; save(); Sound.reveal(cup.n); buzz(40); return drawCup();
  }
  if (a === 'less') cup.n--; if (a === 'more') cup.n++; if (a === 'fresh') cup.n = 5; if (a === 'oops') cup.n = 1;
  if (a === 'kept' || a === 'lost') { cup.phase = 'ready'; cup.dice = []; if (a === 'lost') cup.n--; }
  if (a === 'lost') cup.n ? Sound.lose() : Sound.gone(); else Sound.tap();
  line = ''; hits = 0; save(); drawCup();
};
document.addEventListener('contextmenu', e => { if (!e.target.closest('input')) e.preventDefault(); });

/* ---------- score ---------- */
// Finished games are kept in "games" so lifetime wins can be added later.
let game = store.get('game', null), names = store.get('names', ['', '', '']), quip = '', sureEnd = 0;
const LOSE = ['{} drops one. Tragic.', '{} pays the price.', 'One less for {}.', '{} got caught.', 'The table thanks {}.', '{} will be quiet for a minute.'];
const OUT = ['{} is out. Get the drinks in.', 'Goodbye, {}.', '{} is gone. Say something nice.'];
const WIN = ['Everyone else buys.', 'Insufferable until next time.', 'Liar of the night.', 'Never in doubt. Allegedly.'];
const fill = (a, n) => pick(a).replace('{}', n);
function record(done) {
  const all = store.get('games', []).filter(g => g.id !== game.id);
  if (done) { const s = Rules.gameState(game.players, game.losses); all.push({ id: game.id, ended: new Date().toISOString(), players: game.players, winner: game.players[s.winner], order: [s.winner, ...[...s.out].reverse()].map(i => game.players[i]) }); }
  store.set('games', all);
}
function drawScore(hit) {
  const el = $('#score');
  if (!game) {
    el.innerHTML = `<div class="card"><h2>Who’s playing?</h2><p class="dim">One phone keeps score. Enter names in the order you’re sitting.</p><div style="margin-top:10px">${names.map((n, i) => `<div class="name"><span>${i + 1}</span><input value="${esc(n)}" data-i="${i}" placeholder="Name" maxlength="16" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="next" aria-label="Player ${i + 1}">${names.length > 2 ? `<button class="icon" data-a="del" data-i="${i}" aria-label="Remove player ${i + 1}">${svg('x')}</button>` : ''}</div>`).join('')}</div>
    <div class="stack">${names.length < 8 ? '<button class="btn" data-a="add">Add player</button>' : ''}<button class="btn main" data-a="start">Start game</button><p class="center" id="err" role="alert">${esc(quip)}</p></div></div>`;
    return;
  }
  const s = Rules.gameState(game.players, game.losses), P = game.players;
  if (s.winner != null) {
    el.innerHTML = `<div class="card winner"><h3>Winner</h3><div class="big">${esc(P[s.winner])}</div><p class="dim">${esc(quip || WIN[0])}</p><ol class="places">${[...s.out].reverse().map((p, i) => `<li>${i + 2}. ${esc(P[p])}</li>`).join('')}</ol></div>
    <div class="stack"><button class="btn main" data-a="again">Play again</button><button class="btn" data-a="players">Change players</button><button class="btn" data-a="undo">Undo last die</button></div>`;
    return;
  }
  el.innerHTML = `<div class="card status ${s.palifico ? 'pal' : ''}"><b>${s.total}</b><div><strong>${s.palifico ? 'Palifico! Ones aren’t wild.' : 'dice in play'}</strong>${s.starter == null ? 'Tap whoever loses a die.' : esc(P[s.starter]) + ' starts' + (s.palifico ? ' and sets the face.' : '. ') + (s.palifico ? '' : esc(quip))}</div></div>
  ${P.map((n, i) => `<button class="player ${s.starter === i ? 'next' : ''} ${hit === i ? 'hit' : ''}" data-p="${i}" ${s.left[i] ? '' : 'disabled'} aria-label="${esc(n)}, ${s.left[i]} dice. Tap to lose one."><span class="n">${esc(n)}</span><span class="pips">${s.left[i] ? [0, 1, 2, 3, 4].map(k => `<i class="${k < s.left[i] ? '' : 'off'}"></i>`).join('') : 'Out'}</span></button>`).join('')}
  <div class="row" style="margin-top:14px"><button class="btn" data-a="undo" ${game.losses.length ? '' : 'disabled'}>Undo</button><button class="btn ${sureEnd ? 'hot' : ''}" data-a="end">${sureEnd ? 'Tap again to end' : 'End game'}</button></div>`;
}
$('#score').addEventListener('input', e => { if (e.target.dataset.i) { names[e.target.dataset.i] = e.target.value; typed = true; store.set('names', names); } });
$('#score').addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return; e.preventDefault();
  const all = [...document.querySelectorAll('.name input')], nx = all[all.indexOf(e.target) + 1]; nx ? nx.focus() : e.target.blur();
});
function begin(players) { game = { id: Date.now(), players, losses: [] }; quip = ''; store.set('game', game); }
$('#score').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; Sound.init(); wake();
  if (b.dataset.p) {
    const p = +b.dataset.p, n = game.players[p]; game.losses.push(p); store.set('game', game);
    const s = Rules.gameState(game.players, game.losses); buzz(30);
    if (s.winner != null) { record(true); quip = pick(WIN); Sound.win(); party(); }
    else if (!s.left[p]) { quip = fill(OUT, n); Sound.gone(); }
    else if (s.palifico) { quip = ''; Sound.palifico(); }
    else { quip = fill(LOSE, n); Sound.lose(); }
    if (s.winner != null) $('#score').scrollTop = 0;
    return drawScore(p);
  }
  const a = b.dataset.a; Sound.tap();
  if (a === 'add') { names.push(''); store.set('names', names); drawScore(); const i = document.querySelectorAll('.name input'); return i[i.length - 1].focus(); }
  if (a === 'del') { names.splice(+b.dataset.i, 1); store.set('names', names); }
  if (a === 'start') {
    const ok = names.map(n => n.trim()).filter(Boolean);
    if (ok.length < 2) { $('#err').textContent = 'You need at least two players.'; return; }
    if (new Set(ok.map(n => n.toLowerCase())).size < ok.length) { $('#err').textContent = 'Two players share a name. Change one so the scores stay straight.'; return; }
    names = ok; store.set('names', names); begin(ok); return go('score');
  }
  if (a === 'undo') { const won = Rules.gameState(game.players, game.losses).winner != null; if (won) record(false); game.losses.pop(); quip = ''; store.set('game', game); }
  if (a === 'again') begin(game.players);
  if (a === 'players') { game = null; quip = ''; store.set('game', null); }
  if (a === 'end') {
    if (!sureEnd) sureEnd = setTimeout(() => { sureEnd = 0; if (tab === 'score' && game) drawScore(); }, 2600);
    else { clearTimeout(sureEnd); sureEnd = 0; game = null; quip = ''; store.set('game', null); }
  }
  drawScore();
};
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

/* ---------- rules ---------- */
let strict = store.get('strict', false), bidPal = false, A = { q: 3, f: 4 }, B = { q: 4, f: 3 };
function drawRules() {
  const bid = (k, v, l) => `<div class="bid" role="group" aria-label="${l}"><span class="dim" style="width:100%">${l}</span><div class="step"><button data-k="${k}" data-d="-1" aria-label="Fewer" ${v.q <= 1 ? 'disabled' : ''}>−</button><b>${v.q}</b><button data-k="${k}" data-d="1" aria-label="More" ${v.q >= 40 ? 'disabled' : ''}>+</button></div><div class="faces">${[1, 2, 3, 4, 5, 6].map(f => `<button data-k="${k}" data-f="${f}" aria-pressed="${v.f === f}" aria-label="${Rules.NAMES[f]}">${f}</button>`).join('')}</div></div>`;
  const r = Rules.checkBid(A, B, { strict, palifico: bidPal });
  const sw = (a, on, t, s) => `<button class="switch" role="switch" aria-checked="${on}" data-a="${a}"><span>${t}<small>${s}</small></span><i></i></button>`;
  $('#rules').innerHTML = `
  <div class="card"><h2>Is that bid legal?</h2>${bid('A', A, 'Last bid')}${bid('B', B, 'New bid')}
    <div class="verdict ${r.ok ? '' : 'no'}" aria-live="polite"><b>${Rules.say(A.q, A.f)} → ${Rules.say(B.q, B.f)}: ${r.ok ? 'legal' : 'not legal'}</b>${r.why}</div>
    <div style="margin-top:12px">${sw('pal', bidPal, 'Palifico round', 'Ones aren’t wild and the face is locked.')}</div></div>
  <div class="card">${sw('strict', strict, 'Strict faces', strict ? 'On: the face can never go down, except to or from ones.' : 'Off, our house rule: raise the number of dice and you can switch to any face.')}</div>
  <div class="card"><h2>How to play</h2><ul>
    <li>Everyone starts with five dice. Shake, slam, and peek at your own.</li>
    <li>Bid on how many dice of one face there are <b>under all the cups</b>, like “six fours”. Ones are wild, so they count as any face.</li>
    <li>Going round the table, raise the bid or call <b>dudo</b> (“I doubt it”).</li>
    <li>On dudo, all cups lift. If there are at least as many as the bid, the doubter loses a die. If there are fewer, the bidder does.</li>
    <li>Whoever lost the die starts the next round. If that knocked them out, the next player round starts.</li>
    <li>Last one with dice wins.</li></ul></div>
  <div class="card"><h2>Raising a bid</h2><ul>
    <li><b>More dice:</b> ${strict ? 'same face or higher. Three fours → four fives.' : 'any face you like. Three fours → four threes is fine.'}</li>
    <li><b>Same number of dice:</b> the face must go up. Three fours → three fives.</li>
    <li><b>Switching to ones:</b> halve the number and round up. Five fours → three ones.</li>
    <li><b>Switching back from ones:</b> double it and add one. Three ones → seven of anything.</li>
    <li>You can’t open a round on ones, unless it’s palifico.</li></ul></div>
  <div class="card"><h2>Palifico</h2><p>The first time someone drops to one die, the next round is palifico. They start and choose the face. Nobody can change it, only raise the number, and ones aren’t wild. Skip it when only two players are left.</p></div>`;
}
$('#rules').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; Sound.init(); const d = b.dataset, was = Rules.checkBid(A, B, { strict, palifico: bidPal }).ok;
  if (d.k) { const v = d.k === 'A' ? A : B; if (d.d) v.q += +d.d; if (d.f) v.f = +d.f; }
  if (d.a === 'pal') bidPal = !bidPal; if (d.a === 'strict') { strict = !strict; store.set('strict', strict); }
  const now = Rules.checkBid(A, B, { strict, palifico: bidPal }).ok; Sound[now === was ? 'tap' : now ? 'good' : 'bad'](); drawRules();
};

/* ---------- header, share, install ---------- */
let soundOn = store.get('sound', true); Sound.set(soundOn);
const drawSound = () => { $('#sound').innerHTML = svg(soundOn ? 'on' : 'off'); $('#sound').setAttribute('aria-label', soundOn ? 'Turn sound off' : 'Turn sound on'); };
$('#sound').onclick = () => { soundOn = !soundOn; Sound.set(soundOn); store.set('sound', soundOn); Sound.init(); Sound.tap(); drawSound(); };
const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const inApp = /FBAN|FBAV|Instagram|Line\/|MicroMessenger|Snapchat|TikTok|musical_ly/i.test(ua);
async function copy(b) {
  try { await navigator.clipboard.writeText(URL_); b.textContent = 'Link copied'; } catch (e) { b.textContent = URL_.replace('https://', ''); }
}
$('#share').onclick = () => {
  Sound.init(); Sound.tap(); const s = $('#sheet');
  s.innerHTML = `<div class="pane" role="dialog" aria-modal="true" aria-label="Deal them in"><div class="top"><h2>Deal them in</h2><button class="icon" data-a="close" aria-label="Close">${svg('x')}</button></div><p class="dim">Friends scan this with their camera. The page shows them how to add the app.</p><img class="qr" src="art/qr.svg" alt="QR code for ${URL_}"><div class="stack">${navigator.share ? '<button class="btn main" data-a="send">Send the link</button>' : ''}<button class="btn" data-a="copy">Copy link</button>${installed ? '' : '<button class="btn" data-a="how">Add to this phone</button>'}</div><p class="dim center" style="margin-top:14px">No sound on iPhone? Turn off silent mode.</p></div>`;
  s.hidden = false;
};
$('#sheet').onclick = e => {
  const s = $('#sheet'), b = e.target.closest('button'); if (e.target === s) s.hidden = true; if (!b) return; const a = b.dataset.a;
  if (a === 'close') s.hidden = true; if (a === 'copy') copy(b); if (a === 'how') { s.hidden = true; showInstall(); }
  if (a === 'send') navigator.share({ title: 'Perudo', text: 'Perudo night. Your phone is the cup:', url: URL_ }).catch(() => {});
};
let prompt_ = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt_ = e; if (!$('#install').hidden) showInstall(); });
addEventListener('appinstalled', () => { prompt_ = null; $('#install').hidden = true; });
function showInstall() {
  const el = $('#install'), li = (ic, t, s) => `<li>${ic}<div>${t}${s ? `<small>${s}</small>` : ''}</div></li>`, img = '<img src="art/icon-192.png" alt="">';
  let body, play = 'Skip and play in the browser';
  if (!ios && !android) { body = `<p>Scan this with your phone to add the app.</p><img class="qr" src="art/qr.svg" alt="QR code for ${URL_}">`; play = 'Try it on this computer'; }
  else if (inApp) body = `<p>First, open this page in ${ios ? 'Safari' : 'Chrome'}.</p><ol class="steps">${li(svg('dots'), `Open this app’s menu and choose <b>Open in ${ios ? 'Safari' : 'browser'}</b>`, `No such option? Copy the link and paste it into ${ios ? 'Safari' : 'Chrome'}.`)}</ol><button class="btn main" style="width:100%" data-a="copy">Copy link</button>`;
  else if (ios) body = `<p>Three taps and it’s an app. No App Store.</p><ol class="steps">${li(svg('share'), 'Tap <b>Share</b>', `Can’t see it? Tap ${svg('dots', 'in')} first, then Share.`)}${li(svg('add'), 'Tap <b>Add to Home Screen</b>', 'Scroll down the list, or tap View More, to find it.')}${li(img, 'Tap <b>Add</b>, then open Perudo from your home screen', 'Leave “Open as Web App” on if you see it.')}</ol><p class="dim">When it asks about motion, tap <b>Allow</b> so you can shake.</p>`;
  else if (prompt_) body = `<p>One tap and it’s an app. No Play Store.</p><div class="stack"><button class="btn main" data-a="add">Install Perudo</button></div>`;
  else body = `<p>Three taps and it’s an app. No Play Store.</p><ol class="steps">${li(svg('vdots'), 'Tap the <b>menu</b> in your browser', 'In Chrome it’s at the top right.')}${li(svg('add'), 'Tap <b>Add to home screen</b> or <b>Install app</b>')}${li(img, 'Tap <b>Install</b>, then open Perudo from your home screen')}</ol>`;
  el.innerHTML = `<div class="inner"><img class="app" src="art/icon-512.png" alt=""><h2>${ios || android ? 'Put Perudo on your phone' : 'Perudo lives on your phone'}</h2>${body}<button class="link" data-a="play" style="margin-top:12px">${play}</button></div>`;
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
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
let first = 'cup', skip = false; try { first = sessionStorage.getItem('tab') || 'cup'; skip = !!sessionStorage.getItem('browser'); sessionStorage.removeItem('tab'); } catch (e) {}
drawSound(); go(first); if (!installed && !skip) showInstall();
for (let f = 1; f <= 6; f++) for (let i = 0; i < 4; i++) new Image().src = `art/d${f}${i}.webp`;
