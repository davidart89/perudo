'use strict';
// Learning the game. Three parts: the offer a new phone gets once, the swipe cards, and the coach in a practice game against Rookie.
// The practice game is an ordinary game against one bot (Table.versus) with `practice` set on the table: nothing about it is saved
// as a past game, and the coach here only ever reads what the player can see: their own dice, the dice counts and the bids.
const Learn = (() => {
  const ROOKIE = 'tourist', rookie = () => Brain.BOTS[ROOKIE], N = Rules.NAMES, FACE = ['', 'one', 'two', 'three', 'four', 'five', 'six'], say = Rules.say, el = $('#learn');
  const asked = () => store.get('learn', '') === 'ask', answer = a => { if (asked()) store.set('learn', a); };
  const practising = () => Table.on && Table.local && !!Table.t.practice;

  /* ---------- the cards ---------- */
  // One idea each, shown with the app's own cup, dice and bid display. They teach Standard rules, with one card for bidding on ones.
  const die = (f, c) => `<img class="ldie ${c || ''}" src="${myDie(f)}" alt="${FACE[f]}">`;
  const bidArt = (q, f) => pluralDie(q, f);
  function scene(dice) { // the cup over its dice, drawn like the real table
    const me = Table.me, pose = [0, 3, 1, 2, 3], turn = [-6, 4, -3, 7, -5];
    return `<svg class="scene" viewBox="-30 -150 420 590" aria-hidden="true"><ellipse class="sshade" cx="184" cy="372" rx="204" ry="78" fill="url(#soft)" opacity=".6"/>
      <g class="sdice">${dice.map((f, i) => { const [x, y] = SLOTS[dice.length][i]; return `<image href="${Looks.die(me.bones, f, pose[i])}" x="${x - DIE / 2}" y="${y - DIE / 2}" width="${DIE}" height="${DIE}" transform="rotate(${turn[i]} ${x} ${y})"/>`; }).join('')}</g>
      <g class="slift"><image href="${Looks.cups[Looks.cup(me.cup)].art}" x="-20" y="50" width="400" height="400"/><g transform="translate(-20 50)">${Looks.mark(Looks.cup(me.cup), me.mark)}</g></g></svg>`;
  }
  const SHOW = { you: [1, 3, 5, 5, 6], them: [2, 2, 4, 5, 6], bid: { q: 5, f: 5 } }; // the hand on the Dudo card
  function cards() {
    const me = Table.me, r = rookie(), g = Brain.BOTS.granny, seat = (k, m, n) => `<div>${Looks.art(k, m)}<span>${n}</span></div>`;
    const c = [0, 0, 0, 0, 0, 0, 0]; [...SHOW.you, ...SHOW.them].forEach(f => c[f]++); const sum = sumUp(c, SHOW.bid, false), hit = f => f === SHOW.bid.f ? 'hit' : f === 1 ? 'hit ace' : 'miss';
    const row = (n, k, m, d) => `<div class="lrow">${Looks.art(k, m)}<span>${n}</span><div>${d.map(f => die(f, hit(f))).join('')}</div></div>`;
    return [
      { h: 'A cup and five dice', p: 'Everyone has a cup with five dice under it. You can peek at yours. Nobody else can.', cls: 'c-cup',
        art: `<button class="lpeek" data-a="peek" aria-label="Your cup. Under it: ${[2, 3, 3, 5, 1].map(f => FACE[f]).join(', ')}">${scene([2, 3, 3, 5, 1])}</button>` },
      { h: 'Bid on all the dice', p: 'Take turns to bid: how many of one face are under <b>all</b> the cups. “4 fives” says there are at least four fives.', cls: 'c-bid',
        art: `<div class="lcups">${seat(me.cup, me.mark, 'You')}${seat(r.cup, r.mark, r.name)}${seat(g.cup, g.mark, g.name)}</div><div class="lbid">${bidArt(4, 5)}<em class="lcap">15 dice in play</em></div>` },
      { h: 'Ones are wild', p: 'A one counts as any face, so it helps every bid. Two fives and a one make three fives.', cls: 'c-wild',
        art: `<div class="lwild">${die(5)}${die(5)}<span class="flip">${die(1)}${die(5, 'as')}<i>wild</i></span></div><p class="lsum">2 fives + 1 wild one = 3</p>` },
      { h: 'Every bid goes up', p: 'Bid more dice on any face, or the same number on a higher face.', small: 'These are Standard rules. Tables can pick others in Table rules.', cls: 'c-up',
        art: `<div class="lladder">${bidArt(2, 4)}${bidArt(2, 6)}${bidArt(3, 2)}</div><em class="lcap">More dice, or a higher face</em>` },
      { h: 'You can bid on ones', p: 'Ones are rarer, so switching to ones takes half the dice, rounded up. Switching back takes double plus one.', small: 'The app only offers bids that are allowed.', cls: 'c-up c-ones',
        art: `<div class="lladder">${bidArt(5, 4)}${bidArt(3, 1)}${bidArt(7, 2)}</div><em class="lcap">Half to ones, double plus one back</em>` },
      { h: 'Don’t believe it? Call Dudo!', p: 'On your turn, call instead of bidding. All the cups lift. Enough dice: the caller loses a die. Too few: the bidder loses one.', cls: 'c-call',
        art: `<p class="lshout">Dudo!</p><div class="lrows">${row('You', me.cup, me.mark, SHOW.you)}${row(r.name, r.cup, r.mark, SHOW.them)}</div><p class="lsum">${r.name} bid ${sum.text}</p><p class="lverdict">${sum.n >= SHOW.bid.q ? 'You lose a die' : r.name + ' loses a die'}</p>` },
      { h: 'Last one with dice wins', p: 'No dice left and you’re out. When someone is down to one die the app tells you what changes. That round is called palifico.', cls: 'c-win',
        art: Looks.art(me.cup, me.mark, 'lking', true) }
    ];
  }
  let at = 0, count = 0, opener = null, pushed = false;
  const track = () => el.querySelector('.ltrack'), behave = () => still() ? 'auto' : 'smooth';
  function open(from) {
    Sound.init(); Sound.tap(); answer('yes'); const list = cards(); count = list.length; at = 0; opener = document.activeElement; $('#sheet').hidden = true;
    el.innerHTML = `<div class="ltop"><button class="icon" data-a="prev" aria-label="Back">${svg('back')}</button><div class="ldots" aria-hidden="true">${list.map(() => '<i></i>').join('')}</div><button class="exit" data-a="skip">Skip</button></div>
      <div class="ltrack" tabindex="-1">${list.map((c, i) => `<div class="lcard ${c.cls}" role="group" aria-roledescription="card" aria-label="${i + 1} of ${count}"><div class="lart">${c.art}</div><div class="ltext"><h2>${c.h}</h2><p>${c.p}</p>${c.small ? `<small>${c.small}</small>` : ''}</div></div>`).join('')}</div>
      <div class="lfoot"><button class="btn main" data-a="next"></button><button class="link" data-a="done">I’ve got it</button></div>`;
    el.hidden = false; track().scrollLeft = 0; track().addEventListener('scroll', onScroll, { passive: true }); mark();
    try { if (history.state && history.state.how) history.replaceState({ learn: 1 }, ''); else history.pushState({ learn: 1 }, ''); pushed = true; } catch (e) { pushed = false; } // the back button or a back swipe steps back through the cards, never out of the app (opened from How to play, the cards take over its step)
    try { el.querySelector('[data-a=next]').focus({ preventScroll: true }); } catch (e) {}
  }
  function mark() { // which card is up: the dots, the buttons and the card's own small show
    const last = at === count - 1, next = el.querySelector('[data-a=next]'), done = el.querySelector('[data-a=done]'), here = inGame();
    el.querySelectorAll('.ldots i').forEach((d, i) => d.classList.toggle('on', i === at));
    el.querySelectorAll('.lcard').forEach((c, i) => { c.classList.toggle('show', i === at); if (i !== at) c.classList.remove('peeked'); c.setAttribute('aria-hidden', i !== at); });
    el.querySelector('[data-a=prev]').style.visibility = at ? '' : 'hidden';
    next.textContent = !last ? 'Next' : here ? 'Back to the game' : 'Play a practice game'; next.dataset.go = !last ? 'next' : here ? 'close' : 'practice';
    done.style.visibility = last && !here ? '' : 'hidden';
  }
  let raf = 0;
  function onScroll() { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const t = track(); if (!t) return; const i = Math.max(0, Math.min(count - 1, Math.round(t.scrollLeft / t.clientWidth))); if (i !== at) { at = i; mark(); } }); }
  function show(i) { const t = track(); i = Math.max(0, Math.min(count - 1, i)); t.scrollTo({ left: i * t.clientWidth, behavior: behave() }); if (still()) { at = i; mark(); } }
  function close(back) { // back: the browser already stepped back
    if (el.hidden) return; el.hidden = true; el.innerHTML = '';
    if (pushed && !back) { pushed = false; try { if (history.state && history.state.learn) history.back(); } catch (e) {} } pushed = false;
    if (opener && opener.isConnected) try { opener.focus({ preventScroll: true }); } catch (e) {} opener = null; tick();
  }
  addEventListener('popstate', () => { if (el.hidden) return; if (at > 0) { try { history.pushState({ learn: 1 }, ''); } catch (e) {} return show(at - 1); } pushed = false; close(true); });
  el.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a;
    if (a === 'peek') return void b.closest('.lcard').classList.toggle('peeked');
    Sound.tap();
    if (a === 'prev') return show(at - 1);
    if (a === 'skip' || a === 'done') return close();
    if (a === 'next') { const go = b.dataset.go; if (go === 'next') return show(at + 1); close(); if (go === 'practice') practice(); }
  };
  document.addEventListener('keydown', e => { if (el.hidden) return; if (e.key === 'Escape') { e.preventDefault(); close(); } if (e.key === 'ArrowRight') show(at + 1); if (e.key === 'ArrowLeft') show(at - 1); });
  addEventListener('resize', () => { if (!el.hidden) track().scrollLeft = at * track().clientWidth; });

  /* ---------- the practice game ---------- */
  // You against Rookie, Standard rules. Two players keeps every bid aimed at you and every count small.
  function practice() {
    if (inGame()) return; answer('yes'); Sound.init(); arm(); plan = { key: '' }; quip = ''; const o = rookie(); C = null; cur = null;
    Table.versus(null, [{ id: 'bot-' + ROOKIE, name: o.name, cup: o.cup, bones: o.bones, mark: o.mark }], Object.assign({ look: store.get('look', 'rosewood') }, BOOK));
    Table.set({ practice: 1 }); closeHow(); if (tab !== 'cup') go('cup'); tick();
  }

  /* ---------- the coach ---------- */
  // C: what the coach has said in this game, kept on the phone so a restart carries on. seen: how often each kind of hint has come up.
  // lv: the level each hint was given at. done: hints put away. cur: the hint on screen.
  let C = null, cur = null; const log = [];
  const fresh = game => ({ game, seen: {}, lv: {}, done: {}, at: {}, look: '', cnt: '', calls: 0, right: 0, ended: false });
  const keep = () => store.set('coach', C);
  const ONCE = ['roll', 'peek', 'wait', 'skip', 'ilost', 'theylost', 'doubt', 'wild', 'ones', 'back'], WAITS = ['peek', 'hand', 'skip', 'reveal', 'wild'], PATIENCE = 20000;
  // Each kind of hint is full the first time it comes up, lighter until the end of round four, then silent.
  function level(kind, round) { const n = C.seen[kind] || 0; return !n ? 'full' : ONCE.includes(kind) ? null : round <= (kind === 'hand' ? 3 : 4) ? 'light' : null; }
  // What the player can work out from their own dice.
  // Ones are wild for every face but their own, so a bid on ones (or any bid in palifico) has one die in six behind it, not one in three.
  const P = (pal, f) => pal || f === 1 ? 1 / 6 : 1 / 3, chance = (unseen, need, pal, f) => Brain.tail(unseen, P(pal, f), need);
  const best = (hand, pal) => { let f = 2; for (let k = 3; k <= 6; k++) if (Rules.count(hand, k, pal) >= Rules.count(hand, f, pal)) f = k; return f; }; // the face they hold most, wild ones counted; the higher face on a tie
  const about = (n, pal, f) => { const x = n * P(pal, f), lo = Math.floor(x + 1e-9), hi = Math.ceil(x - 1e-9); return lo === hi ? 'about ' + lo : `${lo} or ${hi}`; };
  const dice = n => n === 1 ? '1 die' : n + ' dice', ones = n => `${n} wild ${n === 1 ? 'one' : 'ones'}`, word = p => p >= .6 ? 'likely' : p <= .3 ? 'unlikely' : 'a toss-up';
  function view() { // the table as the player sees it
    const t = Table.t, g = tableGame(), i = seatNo(), hand = cup.rid === t.rid ? cup.dice.map(d => d.f) : [], total = g.total, k = total - (g.left[i] || 0), last = lastBid();
    return { t, g, i, hand, total, k, last, pal: g.palifico, rules: bidRules(g), round: t.ev.length + 1, him: t.players.findIndex((p, n) => n !== i), name: rookie().name };
  }
  function start(v) { // a good bid to open with: the face they hold most, as many as are more likely there than not
    const f = best(v.hand, v.pal), n = Rules.count(v.hand, f, v.pal); let q = Math.max(1, n); while (q < v.total && chance(v.k, q + 1 - n, v.pal) >= .65) q++;
    return { f, n, q };
  }
  // The Hint button asks a bot's brain what it would do in your seat: a steady one that never bluffs or guesses, given only your dice, the dice counts and the bids.
  const COACH = { fear: 1, doubt: 0, noise: 0, trust: 0, bluff: 0, butt: 0 };
  const move = v => Brain.decide({ me: v.i, dice: v.hand, left: v.g.left, bids: v.t.bids, strict: !!v.t.strict, palifico: v.pal, turn: true, ones: !!v.t.ones, same: !!v.t.same }, COACH, () => .5);
  const floor = v => { const m = Rules.faces(v.rules).map(f => Rules.least(v.last, f, v.rules)).filter(q => q != null); return m.length ? Math.min(...m) : null; }; // the fewest dice any higher bid needs
  function weigh(v) { const l = v.last, n = Rules.count(v.hand, l.f, v.pal), need = l.q - n; return { n, need, p: chance(v.k, need, v.pal, l.f), bid: `<b>${say(l.q, l.f)}</b>` }; }
  const wilds = (v, f) => !v.pal && v.hand.includes(1) && f !== 1 ? ', counting wild ones' : '';
  const holding = (v, n, f, self) => n ? `You hold ${say(n, f)}${self ? ' yourself' : ''}${wilds(v, f)}` : `You hold no ${N[f]}${v.pal || f === 1 ? '' : ' or ones'}`;
  // The ways up from the last bid, each with the fewest dice it takes, read off rules.js for the table's own rules:
  // "4 of any face, 3 of a higher face or 2 ones" under Standard rules, "at least 4 dice" where every bid needs more dice.
  function raise(v) {
    const l = v.last, R = v.rules, q = f => Rules.least(l, f, R), plain = Rules.faces(R).filter(f => f !== 1 && q(f) != null), one = R.ones ? q(1) : null, out = [];
    if (v.pal && !R.free) return q(l.f) == null ? '' : `at least ${say(q(l.f), l.f)}`;
    const lo = plain.length ? Math.max(...plain.map(q)) : null, hi = plain.length ? Math.min(...plain.map(q)) : null, all = plain.length === 5 && lo === hi;
    if (l.f === 1) { if (one != null) out.push(say(one, 1)); if (hi != null) out.push(`${hi} of another face`); return out.join(' or '); }
    if (one == null && all) return `at least ${dice(hi)}`;
    if (hi != null && hi < lo) out.push(`${hi} of a higher face`); if (lo != null && (all || plain.some(f => f <= l.f))) out.push(`${lo} of any face`); else if (hi != null && hi === lo) out.push(`${hi} of a higher face`);
    if (one != null) out.push(say(one, 1));
    return out.length > 1 ? out.slice(0, -1).join(', ') + ' or ' + out[out.length - 1] : out[0] || '';
  }
  function counted(v) { // the count after a call, in the words the screen uses
    const l = v.last, all = shown(), c = [0, 0, 0, 0, 0, 0, 0]; Object.values(all).flat().forEach(f => c[f]++); const own = c[l.f], wild = v.pal || l.f === 1 ? 0 : c[1], n = own + wild, vd = verdict(v.g);
    return { own, wild, n, held: n >= l.q, me: vd.loser === v.i, mine: l.i === v.i, called: v.t.by === Table.me.id, sum: v.pal || l.f === 1 ? `${say(own, l.f)}${v.pal ? ', and ones aren’t wild in palifico' : ', with nothing wild for a bid on ones'}` : `${say(own, l.f)} + ${ones(wild)} = ${n}` };
  }
  // Every hint: its words (one bubble each) and what it points at. Numbers always come from the view, never from a script.
  const TEXT = {
    roll: v => ({ ring: '[data-a=roll]', say: [`This is a practice game against ${v.name}, five dice each.${Table.me.name ? '' : ' You are Guest.'} Roll your dice to start.`] }),
    peek: () => ({ ring: '#peek', say: ['Your dice are under the cup, and only you can see them. Press and hold <b>Hold to peek</b>.'] }),
    hand(v, lv) {
      const f = best(v.hand, v.pal), own = v.hand.filter(d => d === f).length, w = v.pal ? 0 : v.hand.filter(d => d === 1).length, n = own + w, full = lv === 'full';
      if (!own) return { say: [full ? `These are your dice. You hold ${say(w, 1)}. Ones are wild: they count as any face you like.` : `All ones: ${say(w, 1)}, wild for any face.`] };
      if (!w) return { say: [full ? `These are your dice. Your best face is ${N[f]}: you hold ${say(own, f)}. Ones are wild, but you have none this round.` : `Your best face: ${say(own, f)}. No wild ones this round.`] };
      return { say: [full ? `These are your dice. Ones are wild: they count as any face. So you hold ${say(own, f)} + ${ones(w)} = ${say(n, f)}.` : `Your best face: ${say(own, f)} + ${ones(w)} = ${say(n, f)}.`] };
    },
    skip(v) { const who = v.g.left[v.i] === 1 ? 'You are' : v.name + ' is'; return { ring: '.paltag', say: [`${who} down to one die. At a table of three or more, this round would be palifico: ones not wild, face locked. With two players it is skipped.`] }; },
    open(v, lv) {
      const s = start(v), b = `<b>${say(s.q, s.f)}</b>`, hold = holding(v, s.n, s.f);
      if (lv !== 'full') return { ring: '.picker', say: [`You start. ${hold}. ${b} is a ${s.q > s.n ? 'good' : 'safe'} start.`] };
      return { ring: '.picker', say: [`You start this round. Pick a number and a face, then tap Bid.`, s.q > s.n ? `${hold}, and ${v.name}’s ${dice(v.k)} should add ${about(v.k, v.pal)} more. ${b} is a good start.` : `${hold}. ${b} is a safe start.`] };
    },
    judge(v, lv) {
      const w = weigh(v), l = v.last, m = floor(v), fits = w.need > v.k ? 'no' : w.need <= 0 ? 'yes' : word(w.p), ring = fits === 'no' || fits === 'unlikely' ? '.btn.call' : fits === 'a toss-up' ? '' : '.picker';
      const tail = fits === 'no' ? `${holding(v, w.n, l.f)} and ${v.name} has only ${dice(v.k)}, so the bid can’t be true. Call Dudo!`
        : fits === 'yes' ? `${holding(v, w.n, l.f, true)}, so the bid is true. ${m == null ? 'No higher bid is possible.' : `Bid higher: ${raise(v)}.`}`
        : `${holding(v, w.n, l.f)}, so ${v.name} needs ${w.need} more from ${dice(v.k)}. That is ${fits}. ${fits === 'unlikely' ? 'Good time to call Dudo!' : m == null ? 'No higher bid is possible, so you have to call Dudo!' : fits === 'likely' ? `Bid higher: ${raise(v)}.` : 'Your choice: bid higher, or call Dudo!'}`;
      if (lv !== 'full') return { ring, say: [`${v.name} bid ${w.bid}. ${fits === 'no' || fits === 'yes' ? tail : `${holding(v, w.n, l.f)}, so ${v.name} needs ${w.need} more from ${dice(v.k)}: ${fits}.${fits === 'unlikely' ? ' Good time to call Dudo!' : ''}`}`] };
      return { ring, say: [`${v.name} bid ${w.bid}. That means at least ${say(l.q, l.f)} under ${v.t.players.length === 2 ? 'both' : 'all the'} cups${v.pal ? '' : l.f === 1 ? '. Ones aren’t wild for a bid on ones: only the ones count' : ', counting wild ones'}. With ${v.total} dice in play, ${about(v.total, v.pal, l.f)} ${l.f === 1 ? 'ones' : 'of any face'} is normal.`, tail] };
    },
    doubt: v => TEXT.judge(v, 'light'),
    // Bidding on ones, the one hard part of Standard rules: said once, the first time it matters, with the numbers for the bid on the table.
    back(v) {
      const l = v.last, R = v.rules, up = Rules.least(l, 1, R), back = Rules.least(l, 6, R);
      return { ring: '.picker', say: [`${v.name} bid on ones. To stay on ones, bid more of them${up == null ? '' : `: at least ${say(up, 1)}`}. Switching back to another face takes double plus one: ${back == null ? `${l.q * 2 + 1}, more than the ${v.total} dice in play` : `at least ${back} of any face`}.`] };
    },
    ones(v) {
      const l = v.last, R = v.rules, m = Rules.least(l, 1, R); return { ring: '.picker', say: [`You can bid on ones too. Ones aren’t wild for a bid on ones, so there are fewer of them. Switching to ones takes half the dice, rounded up: after ${say(l.q, l.f)}, that is ${say(m, 1)}.`] };
    },
    wait: v => ({ say: [`Your bid is in. Now ${v.name} has to bid higher or call Dudo!`] }),
    reveal(v, lv) {
      const c = counted(v), l = v.last, loses = c.me ? 'you lose a die' : `${v.name} loses a die`;
      if (lv !== 'full') return { ring: '.totals', say: [`${c.sum}. The bid was ${say(l.q, l.f)}, so ${loses}.`] };
      return { ring: '.totals', say: [`${c.called ? 'You' : v.name} called Dudo! on ${c.mine ? 'your' : v.name + '’s'} bid of <b>${say(l.q, l.f)}</b>. All the dice are counted: ${c.sum}.`, c.held ? `That is at least ${l.q}, so the bid was true and ${loses}.` : `That is fewer than ${l.q}, so the bid was false and ${loses}.`] };
    },
    wild(v) { const c = counted(v); return { ring: '.totals', say: [`Wild ones made the bid true: ${c.sum}. So ${c.me ? 'you lose a die' : `${v.name} loses a die`}.`] }; },
    ilost: v => ({ ring: '[data-a=roll]', say: [`You lost a die, so you roll ${v.g.left[v.i]} now. Whoever loses a die starts the next round, so you open the bidding.`] }),
    theylost: v => ({ ring: '[data-a=roll]', say: [`${v.name} lost a die and has ${v.g.left[v.him]} left. Whoever loses a die starts the next round, so ${v.name} opens the bidding.`] })
  };
  function moments() { // what could be said right now, most pressing first
    const v = view(), { t, g, i } = v, out = []; if (g.winner != null || i < 0 || !g.left[i]) return out;
    const add = (kind, key) => { key = kind + ':' + key; const lv = C.lv[key] || level(kind, v.round); if (lv && !C.done[key]) out.push({ kind, key, lv }); };
    if (t.phase === 'open') {
      if (viewed !== t.rid || !holdUp().full || !v.last || !verdict(g) || !tallyDone()) return out; const c = counted(v); // the coach waits for the count to finish
      add('reveal', t.rid); if (!C.lv['reveal:' + t.rid] && !out.length && c.wild && c.own < v.last.q && c.held) add('wild', t.rid); return out;
    }
    if (t.phase !== 'roll' || shaking) return out;
    if (cup.rid !== t.rid || cup.phase === 'ready') { const lost = t.ev.length ? t.ev[t.ev.length - 1] : null; add(!lost ? 'roll' : lost[0] === i ? 'ilost' : 'theylost', t.rid); return out; }
    const mine = t.bids.some(b => b.i === i), n = t.bids.length, my = !waiting().length && turn(g) === i;
    if (!mine) { if (C.look !== t.rid) add('peek', t.rid); else add('hand', t.rid); }
    if (g.skip && !n) add('skip', t.rid);
    if (my && !v.last) add('open', t.rid);
    if (my && v.last) { add('judge', t.rid + ':' + n); if (!out.some(m => m.kind === 'judge') && !C.lv['judge:' + t.rid + ':' + n]) { const w = weigh(v); if (w.need > 0 && w.p <= .3) add('doubt', t.rid + ':' + n); } }
    if (my && v.last && v.rules.ones && !v.pal) { if (v.last.f === 1) add('back', t.rid + ':' + n); else if (Rules.least(v.last, 1, v.rules) != null) add('ones', t.rid + ':' + n); } // after the bid itself has been weighed
    if (!my && v.last && v.last.i === i) add('wait', t.rid);
    return out;
  }
  const snap = () => { const v = view(); return { cup: cup.rid === v.t.rid ? cup.phase : 'ready', turn: v.t.phase === 'roll' ? turn(v.g) : null, waiting: v.t.phase === 'roll' ? waiting().length : 0, round: v.round, phase: v.t.phase, hand: v.hand, left: v.g.left, me: v.i, total: v.total, bids: v.t.bids, by: v.t.phase === 'open' ? v.t.players.findIndex(p => p.id === v.t.by) : null, all: v.t.phase === 'open' ? shown() : null, skip: v.g.skip, pal: v.pal, lost: v.t.ev.length ? v.t.ev[v.t.ev.length - 1][0] : null, names: v.t.players.map(p => p.name), peeking }; };
  function put(m) { // a new hint goes up
    const v = view(), x = TEXT[m.kind](v, m.lv); cur = { kind: m.kind, key: m.key, lv: m.lv, say: x.say, ring: x.ring || '', part: 0 };
    if (!C.lv[m.key]) { C.lv[m.key] = m.lv; C.seen[m.kind] = (C.seen[m.kind] || 0) + 1; C.at[m.key] = Date.now(); keep(); }
    log.push({ kind: m.kind, key: m.key, lv: m.lv, text: x.say.join(' ').replace(/<[^>]+>/g, ''), snap: snap() }); Sound.pop();
  }
  function hint() { // the Hint button: what should I do? Same odds the bots use, from your own dice alone
    const v = view(), { t, g, i } = v; let s, ring = ''; if (cur && cur.kind !== 'hint') { C.done[cur.key] = 1; keep(); } // asking takes the place of whatever the coach was saying
    if (t.phase === 'open') s = v.last && verdict(g) && holdUp().full && tallyDone() ? TEXT.reveal(v, 'light').say[0] : 'The dice are being counted.';
    else if (cup.rid !== t.rid || cup.phase === 'ready') { s = 'Roll your dice: tap Roll or shake the phone.'; ring = '[data-a=roll]'; }
    else if (waiting().length) s = `Wait for ${v.name} to roll.`;
    else if (turn(g) !== i) s = v.last ? `Your bid is in. Wait for ${v.name} to bid higher or call Dudo!` : `${v.name} opens this round. Peek at your dice while you wait.`;
    else if (!v.last) { const x = TEXT.open(v, 'light'); s = x.say[0]; ring = x.ring; }
    else {
      const w = weigh(v), d = move(v), b = d.bid, often = Math.round(w.p * 10), held = b ? Rules.count(v.hand, b.f, v.pal) : 0, up = b ? `bid <b>${say(b.q, b.f)}</b>${held ? `. You hold ${held} of them` : ''}.` : '';
      if (w.need > v.k) { s = `${v.name} bid ${w.bid}. ${holding(v, w.n, v.last.f)} and ${v.name} has only ${dice(v.k)}, so it can’t be true. Your best move: call Dudo!`; ring = '.btn.call'; }
      else if (w.need <= 0) { s = `${v.name} bid ${w.bid}. ${holding(v, w.n, v.last.f, true)}, so it is true. ${b ? 'Your best move: ' + up : 'No higher bid is possible.'}`; ring = '.picker'; }
      else {
        const call = !b;
        s = `${v.name} bid ${w.bid}. ${holding(v, w.n, v.last.f)}, so ${v.name} needs ${w.need} more from ${dice(v.k)}. That works out ${often <= 0 ? 'almost never' : often >= 10 ? 'almost always' : `about ${often} times in 10`}. ${call && w.p >= .5 ? 'No higher bid looks safe, so your best move: call Dudo!' : `Your best move: ${call ? 'call Dudo!' : up}`}`; ring = call ? '.btn.call' : '.picker';
      }
    }
    cur = { kind: 'hint', key: 'hint', say: [s], ring, part: 0, sig: sig() }; log.push({ kind: 'hint', lv: 'ask', text: s.replace(/<[^>]+>/g, ''), snap: snap() }); Sound.tap(); paint();
  }
  const sig = () => { const t = Table.t; return [t.rid, t.phase, t.bids.length, cup.phase, viewed === t.rid].join(); };
  const box = $('#coach');
  function paint() {
    const on = !!cur && practising() && tab === 'cup' && $('#sheet').hidden && $('#call').hidden && el.hidden && !reading() && !shaking, ring = on ? cur.ring : '';
    document.querySelectorAll('.coached').forEach(x => { if (!ring || !x.matches(ring)) x.classList.remove('coached'); }); if (ring) document.querySelectorAll('#cup ' + ring).forEach(x => x.classList.add('coached'));
    if (!on) { box.hidden = true; $('#toasts').style.top = $('#toasts').style.visibility = ''; return; }
    const more = cur.part < cur.say.length - 1, html = `<p>${cur.say[cur.part]}</p><div><span>Coach${cur.say.length > 1 ? ` · ${cur.part + 1} of ${cur.say.length}` : ''}</span><button>${more ? 'Next' : 'Got it'}</button></div>`;
    if (box.dataset.h !== html) { box.dataset.h = html; box.innerHTML = html; box.hidden = true; void box.offsetWidth; } // hidden for a moment, so each new hint arrives with the same small pop
    const high = stage.classList.contains('peek') || stage.classList.contains('open'); box.classList.toggle('high', high); // dice on show: keep clear of them
    if (high) { box.style.top = '4px'; box.style.bottom = 'auto'; } else { box.style.top = 'auto'; box.style.bottom = Math.round($('#cup').getBoundingClientRect().bottom - $('#say').getBoundingClientRect().top + 10) + 'px'; }
    box.hidden = false; const ts = $('#toasts').style; ts.top = high ? Math.round(box.getBoundingClientRect().bottom + 8) + 'px' : ''; ts.visibility = high && innerHeight < 700 ? 'hidden' : ''; // table talk goes under the bubble, not over it; on a short phone it waits
  }
  box.onclick = () => { // Next, Got it, or a tap anywhere on the bubble
    if (!cur) return; Sound.init(); Sound.tap(); if (cur.part < cur.say.length - 1) { cur.part++; return paint(); }
    if (cur.kind !== 'hint') { C.done[cur.key] = 1; keep(); } cur = null; tick();
  };
  $('#hint').onclick = () => { Sound.init(); if (practising()) hint(); };
  // The game waits for the coach: Rookie holds its bid while your dice are being explained, and a reveal stays up until you have read it.
  coachWait = () => {
    if (!practising() || !C || C.game !== Table.t.game) return practising(); if (counting()) return true; const m = moments()[0]; if (!m || !WAITS.includes(m.kind)) return false;
    return Table.t.phase === 'open' || !C.at[m.key] || Date.now() - C.at[m.key] < PATIENCE; // someone who ignores the coach isn't left waiting for ever
  };
  function ended() { // the practice game is over: a short summary and the four ways on
    const v = view(), won = v.g.winner === v.i, n = v.t.ev.length, c = C.calls, r = C.right, s = $('#sheet');
    const calls = !c ? '' : c === 1 ? ` You called Dudo! once and were ${r ? 'right' : 'wrong'}.` : ` You called Dudo! ${c} times and got ${r} right.`;
    const way = (a, icon, t, d) => `<button data-a="${a}">${svg(icon)}<span>${t}<small>${d}</small></span></button>`;
    s.innerHTML = `<div class="pane lend" role="dialog" aria-modal="true" aria-label="Practice game over">${sheetTop(won ? 'You beat ' + v.name + '!' : v.name + ' won this one')}<p class="dim">${won ? `${n} rounds, and you kept ${dice(v.g.left[v.i])}.` : `${n} rounds, and ${v.name} kept ${dice(v.g.left[v.him])}. It happens to everyone.`}${calls}</p><p class="dim">You know the game now. Pick a way to play.</p>
      <div class="lways" role="group" aria-label="Ways to play">${way('endbots', 'bot', 'Play the bots', 'On your own. Nothing leaves this phone.')}${way('endonline', 'people', 'Play online', 'Friends, bots or both. Share the table code.')}${way('endmine', 'cup', 'Just my dice', 'In person. This phone is only your cup.')}${way('endkeep', 'score', 'Keep score', 'One phone, a game in person.')}</div>
      <div class="row lquiet"><button class="link" data-a="endagain">Practice again</button><button class="link" data-a="endhome">Back to home</button></div></div>`;
    s.classList.remove('look', 'high'); $('#toasts').textContent = ''; s.hidden = false;
  }
  $('#sheet').addEventListener('click', e => {
    const b = e.target.closest('button'), a = b && b.dataset.a; if (!a || !a.startsWith('end') || !['endbots', 'endonline', 'endmine', 'endkeep', 'endagain', 'endhome'].includes(a)) return; Sound.init(); Sound.tap(); $('#sheet').hidden = true;
    if (a === 'endagain') { if (practising()) { go('cup'); Table.deal(); } return; }
    if (practising()) quitBots(); if (a === 'endbots') chooseBots(false); if (a === 'endonline') openOnline(); if (a === 'endmine') $('#mine').onclick(); if (a === 'endkeep') openKeep();
  });
  function tick() { // keeps the offer, the Hint button and the coach in step with the game
    const home = !inGame(), pr = practising(), offer = home && asked();
    if (!home && !pr) answer('no'); // sat down at a table without answering: they know how to play
    $('#newhere').hidden = !offer; $('#hint').hidden = !pr || tableGame().winner != null;
    if (!el.hidden && Table.on && Table.t.phase === 'open' && viewed !== Table.t.rid) close(); // a Dudo call comes first
    if (!pr) { cur = null; return paint(); }
    const t = Table.t; if (!C || C.game !== t.game) { const was = store.get('coach', null); C = was && was.game === t.game ? was : fresh(t.game); cur = null; keep(); }
    if (peeking && cup.rid === t.rid && C.look !== t.rid) { C.look = t.rid; keep(); }
    const g = tableGame();
    if (t.phase === 'open' && C.cnt !== t.rid && viewed === t.rid && holdUp().full) { const vd = verdict(g); if (vd) { C.cnt = t.rid; if (t.by === Table.me.id) { C.calls++; if (vd.loser !== seatNo()) C.right++; } keep(); } }
    if (g.winner == null && C.ended) { C.ended = false; keep(); } // the last die was given back
    if (g.winner != null) { cur = null; paint(); if (!C.ended) { C.ended = true; keep(); setTimeout(() => { if (practising() && tableGame().winner != null && $('#sheet').hidden) ended(); }, 2400); } return; }
    if (cur && cur.kind === 'hint') { if (cur.sig !== sig()) cur = null; else return paint(); }
    const m = moments()[0]; if (!m) cur = null; else if (!cur || cur.key !== m.key) put(m);
    paint();
  }
  setInterval(tick, 100); document.querySelector('nav').addEventListener('click', () => setTimeout(tick, 0)); // and at once when the tab changes

  /* ---------- the ways in ---------- */
  $('#newhere').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a === 'learn') return open(); Sound.init(); Sound.tap(); answer('no'); tick(); };
  // The How to play screen opens with these two at its top.
  learnButtons = () => inGame() ? '' : `<div class="stack learnrow"><button class="btn main" data-a="cards">Learn in two minutes</button><button class="btn" data-a="practice">Practice game against ${rookie().name}</button></div>`; // not in a game: the sheet there is for looking a rule up
  $('#rules').addEventListener('click', e => { const b = e.target.closest('button'), a = b && b.dataset.a; if (a === 'cards') { closeHow(false, true); open(); } if (a === 'practice') practice(); }); // either one closes the sheet and takes the whole screen; leaving it lands on home
  tick();
  return { open, close, practice, hint, log, COACH, get card() { return at; }, get cur() { return cur; }, get state() { return C; } };
})();
