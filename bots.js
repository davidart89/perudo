'use strict';
// Seats the bots and plays their turns. They use the same table as linked phones, so every screen works the same.
let rivals = store.get('rivals', ['accountant', 'liar', 'hothead']).filter(k => Brain.BOTS[k]), plan = { key: '' }, talked = 0;
function chatter(id, kind, odds) { // a bit of table talk, never two at once
  const o = botOf(id); if (!o || coachWait() || Date.now() - talked < 2600 || Math.random() > odds) return; talked = Date.now(); const m = { id, name: o.name, text: pick(o.say[kind] || Brain.CALZA) }; if (!Table.local) { Table.botSays(id, m.text); return heardSay(m, false, true); } Sound.pop(); $('#toasts').textContent = ''; pop(m, true);
}
// The same list picks who to play alone, and who fills the empty seats at a table with friends.
$('#versus').onclick = () => chooseBots(false);
const NUM = ['no', 'one', 'two', 'three', 'four', 'five'], cap1 = w => w[0].toUpperCase() + w.slice(1), deck = a => a.map(k => [Math.random(), k]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
function chooseBots(linked) {
  Sound.init(); Sound.tap(); const s = $('#sheet'); s.classList.remove('high', 'look'); const RANK = ['Beginner', 'Easy', 'Medium', 'Tough', 'Toughest'], rank = k => RANK.indexOf(Brain.BOTS[k].level), K = Object.keys(Brain.BOTS).map((k, i) => [rank(k), i, k]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]), byRank = a => K.filter(k => a.includes(k)), cap = linked ? Table.botRoom : Table.BOTS; // five bots at most, and eight seats with friends first
  let picked = byRank((linked ? Table.bots : rivals).filter(k => Brain.BOTS[k]).slice(0, cap)), // the list runs from the easiest bot to the hardest, with whoever is picked on top in the same order
    chip = ''; const low = linked ? 0 : 1; // the counter is the number of bots sitting down, however they were picked
  const row = k => { const o = Brain.BOTS[k]; return `<button class="rival" role="checkbox" data-rival="${k}">${Looks.art(o.cup, o.mark)}<span>${o.name}<i>${o.level}</i><small>${o.about}</small></span></button>`; };
  s.innerHTML = `<div class="pane pick" role="dialog" aria-modal="true" aria-label="${linked ? 'Add bots' : 'Play the bots'}"><div class="top"><h2>${linked ? 'Add bots' : 'Play the bots'}</h2><button class="icon" data-a="close" aria-label="Close">${svg('x')}</button></div>${linked ? '' : nameField('Guest') + lookRow() + rulesRow('Change', myRules)}${linked ? '<p class="dim">Everyone taps their bids when bots play.</p>' : ''}
    <div class="lucky"><span id="manyl">Bots</span><div class="step" role="group" aria-label="How many bots"><button data-n="-1" aria-label="One fewer bot">−</button><b id="many" aria-live="polite"></b><button data-n="1" aria-label="One more bot">+</button></div></div>
    <div class="quick" role="group" aria-label="Set a table">${[['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard'], ['surprise', 'Surprise']].map(([k, l]) => `<button data-set="${k}" ${k === 'surprise' ? 'id="surprise"' : ''} aria-pressed="false">${l}</button>`).join('')}</div>
    <div class="rivals">${[...picked, ...K.filter(k => !picked.includes(k))].map(row).join('')}</div><div class="foot"><p id="botnote" aria-live="polite"></p><button class="btn main" id="sitdown"></button></div></div>`;
  const pane = s.querySelector('.pane'), list = s.querySelector('.rivals'), el = k => list.querySelector(`[data-rival="${k}"]`);
  const FAIR = 'Fair dice. Bots can’t see yours.', draw = () => { const n = picked.length, go = $('#sitdown'), more = cap - n;
    s.querySelectorAll('.rival').forEach(b => { const on = picked.includes(b.dataset.rival); b.setAttribute('aria-checked', on); b.disabled = !on && n >= cap; });
    s.querySelectorAll('[data-set]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.set === chip); b.disabled = !cap; }); $('#many').textContent = n; s.querySelector('[data-n="-1"]').disabled = n <= low; s.querySelector('[data-n="1"]').disabled = n >= cap;
    $('#botnote').textContent = !cap ? 'The table is full. Friends get the seats first.' : more > 0 ? cap < Table.BOTS ? `Room for ${NUM[cap]} ${cap === 1 ? 'bot' : 'bots'}. Friends get the seats first.` : n ? FAIR : 'Up to five bots.' : cap < Table.BOTS ? `Eight seats, friends first: room for ${NUM[cap]} ${cap === 1 ? 'bot' : 'bots'}.` : 'Five bots is the limit.';
    if (linked) { go.disabled = !n && !Table.bots.length; go.textContent = n ? `Play with ${n === 1 ? Brain.BOTS[picked[0]].name : n + ' bots'}` : Table.bots.length ? 'Play without bots' : 'Pick at least one'; }
    else { go.disabled = !n; go.textContent = n ? n === 1 ? `Play ${Brain.BOTS[picked[0]].name}` : `Play these ${n}` : 'Pick at least one'; } };
  const keep = () => { if (!linked) store.set('rivals', rivals = picked); };
  // One tap sets a table. Whoever sat down goes to the top of the list, lit up, so their level and habit are in view before Play.
  // Each kind of table is an order to fill seats in, shuffled within a level: an Easy table takes the beginners and easy bots, then the gentlest of the
  // rest; a Hard one starts from the top; a Medium one takes a medium, an easy and a tough in turn. The counter says how many sit down.
  const lv = (...l) => deck(K.filter(k => l.includes(Brain.BOTS[k].level))), uniq = a => [...new Set(a)], turns = (...p) => { const o = []; while (p.some(a => a.length)) p.forEach(a => { if (a.length) o.push(a.shift()); }); return o; }, sets = {
    easy: () => uniq([...lv('Beginner', 'Easy'), ...deck(K.filter(k => Brain.BOTS[k].soft)), ...lv('Medium'), ...lv('Tough'), ...lv('Toughest')]), medium: () => uniq([...turns(lv('Medium'), lv('Easy'), lv('Tough')), ...lv('Toughest'), ...lv('Beginner')]),
    hard: () => uniq([...lv('Tough', 'Toughest'), ...lv('Medium'), ...lv('Easy'), ...lv('Beginner')]), surprise: () => deck(K) };
  const want = () => Math.max(1, Math.min(cap, picked.length || store.get('surprise', 3))), flash = a => a.forEach(k => { const b = el(k); b.classList.remove('sat'); void b.offsetWidth; b.classList.add('sat'); });
  const seat = kind => { const was = [...picked].sort().join(), n = want(); let next = picked; for (let i = 0; i < 8; i++) { next = sets[kind]().slice(0, n); if ([...next].sort().join() !== was) break; } // a second tap brings someone new where it can
    picked = byRank(next); chip = kind; keep(); Sound.tap(); list.prepend(...picked.map(el)); list.scrollTop = 0; draw();
    flash(picked);
    if (pane.scrollHeight > pane.clientHeight + 4) pane.scrollTo({ top: s.querySelector('.quick').offsetTop - 10, behavior: calm ? 'auto' : 'smooth' }); }; // a short phone scrolls the whole sheet: bring the list up
  s.querySelectorAll('[data-set]').forEach(b => { b.onclick = () => seat(b.dataset.set); });
  // Plus seats one more of the chosen kind (anyone, where the table was picked by hand); minus sends the last one to sit down away.
  s.querySelectorAll('[data-n]').forEach(b => { b.onclick = () => { if (+b.dataset.n > 0) { const k = (chip ? sets[chip]() : deck(K)).find(k => !picked.includes(k)); if (!k || picked.length >= cap) return; picked = byRank([...picked, k]); list.prepend(...picked.map(el)); flash([k]); } else { if (picked.length <= low) return; picked = picked.slice(0, -1); }
    if (picked.length) store.set('surprise', picked.length); keep(); Sound.tap(); draw(); }; });
  s.querySelectorAll('.rival').forEach(b => { b.onclick = () => { const k = b.dataset.rival; picked = byRank(picked.includes(k) ? picked.filter(x => x !== k) : [...picked, k].slice(0, cap)); chip = ''; keep(); Sound.tap(); draw(); }; });
  $('#sitdown').onclick = e => {
    e.stopPropagation(); s.hidden = true; if (linked) { if (Table.on && tableFree()) { Sound.good(); Table.seatBots(picked); } return; }
    const name = $('#myname').value.trim().slice(0, 16); draftName = null;
    // Typing leaves iPhone's shake-to-undo armed. Clear it with a quick reload, then sit down.
    if (typed) { let ok = false; try { sessionStorage.setItem('versus', name); sessionStorage.setItem('browser', '1'); ok = true; } catch (x) {} if (ok) return location.reload(); }
    arm(); sitBots(name);
  };
  draw(); s.hidden = false;
}
function sitBots(name) { // name: yours, the same one Play online uses; left empty you are Guest
    plan = { key: '' }; quip = ''; const seats = rivals.filter(k => Brain.BOTS[k]).slice(0, Table.BOTS).map(k => [Math.random(), k]).sort((a, b) => a[0] - b[0]).map(x => x[1]); // a new seating order each time
    Table.versus(name, seats.map(k => { const o = Brain.BOTS[k]; return { id: 'bot-' + k, name: o.name, cup: o.cup, bones: o.bones, mark: o.mark }; }), Object.assign({ look: store.get('look', 'rosewood') }, myRules)); // the Table rules chosen on the way in
}
function quitBots() { quip = ''; plan = { key: '' }; Table.leave(); } // after the Leave game sheet (leaveSheet in app.js)
const after = (key, ms, act) => { plan = { key, at: Date.now() + ms, act }; };
const holds = id => { const n = Table.note(id); return !!n && n.rid === Table.t.rid && Array.isArray(n.hand); }; // this phone has the bot's dice for this round
const thrown = n => Array.from({ length: n }, () => 1 + rand(6));
let ticked = 0, steady = 0; // steady: awake and connected since
function botsTurn() {
  const now = Date.now(); if (document.hidden || !Table.on || !Table.up || now - ticked > 2000) steady = now; ticked = now;
  if (!Table.on || document.hidden || !$('#install').hidden) return; const linked = !Table.local; if (linked && !Table.keeps(now - steady)) return; if (!linked && $('#undoit') && !$('#sheet').hidden) return; // on your own, the bots wait while you decide about an undo
  const t = Table.t, g = tableGame(), P = t.players, quick = P.some((p, i) => g.left[i] && !botOf(p.id)) ? 1 : .45;
  if (t.phase === 'lobby') return;
  if (g.winner != null) { if (plan.key !== 'won' + t.rid) { plan = { key: 'won' + t.rid }; talked = 0; chatter(P[g.winner].id, 'win', 1); } return; }
  if (t.phase === 'roll') {
    const idle = P.findIndex((p, i) => g.left[i] && botOf(p.id) && !holds(p.id));
    if (idle >= 0 && t.bids.length) return Table.again(); // took over mid-round without their dice
    if (idle >= 0) { // each shakes in turn; the dice stay in their own cup until a call
      const key = 'roll' + t.rid + idle; if (plan.key !== key) return after(key, (250 + Math.random() * 350) * quick); if (Date.now() < plan.at) return;
      plan = { key: '' }; return Table.bot(P[idle].id, { rid: t.rid, rolled: true, dice: null, hand: thrown(g.left[idle]) });
    }
    if (waiting().length || (shaking && !linked)) return;
    const key = 'bid' + t.rid + t.bids.length, seat = turn(g);
    if (plan.key !== key) {
      const last = lastBid(), see = i => ({ me: i, dice: Table.note(P[i].id).hand, left: g.left, bids: t.bids, strict: !!t.strict, palifico: g.palifico, turn: i === seat, ones: !!t.ones, same: !!t.same, flip: !!t.flip, calza: Table.calzaOk(i) });
      if (last && (anyone() || t.calza)) for (let i = 0; i < P.length; i++) { // someone out of turn may jump in: with Dudo where anyone can call, with Calza wherever it is on
        const o = botOf(P[i].id); if (!o || i === seat || i === last.i || !g.left[i]) continue; const d = Brain.decide(see(i), o, Math.random);
        if (d.call && anyone()) return after(key, (1000 + Math.random() * 1200) * quick, () => Table.botCalls(P[i].id));
        if (d.calza) return after(key, (1400 + Math.random() * 1200) * quick, () => Table.botCalls(P[i].id, true));
      }
      const o = botOf(P[seat].id); if (!o) { plan = { key }; return; } // your turn
      const d = Brain.decide(see(seat), o, Math.random), ms = Math.max(last && quick === 1 ? 2000 : 0, (1100 + Math.random() * 1300 + (d.close ? 900 : 0)) * o.pace * quick); // close calls take a little longer; while a person is in, at least 2 s to call Dudo first
      return after(key, ms, d.calza ? () => Table.botCalls(P[seat].id, true) : d.call ? () => Table.botCalls(P[seat].id) : () => { if (Table.bid(seat, d.bid.q, d.bid.f)) chatter(P[seat].id, 'bid', last ? .22 : .12); else plan = { key: '' }; }); // refused: the table moved on, think again
    }
    if (plan.act && Date.now() >= plan.at && (linked || (!peeking && !coachWait()))) { const act = plan.act; plan.act = null; act(); }
    return;
  }
  if (t.phase !== 'open') return;
  if (plan.key !== 'open' + t.rid) { plan = { key: 'open' + t.rid }; chatter(t.by, Table.czCall ? 'calza' : 'call', .6); return; }
  for (let i = 0; i < P.length; i++) if (g.left[i] && botOf(P[i].id)) { const n = Table.note(P[i].id); if (n && n.rid === t.rid && n.dice) continue; if (!holds(P[i].id)) return Table.again(); Table.bot(P[i].id, { dice: n.hand }); }
  const h = holdUp(), v = verdict(g); if (!v || !h.full) return;
  if (!plan.said) { plan.said = true; const lb = lastBid(), other = v.loser === lb.i ? t.by : P[lb.i].id; v.exact ? chatter(t.by, 'gloat', .6) : Math.random() < .5 || v.cz ? chatter(P[v.loser].id, 'lose', .6) : chatter(other, 'gloat', .4); }
  if (!botOf(P[v.next].id)) return; // a person starts the next one, from their own phone
  if (!h.left && !coachWait() && (quick !== 1 || Date.now() - up.full >= 6000) && ((tab === 'cup' && $('#sheet').hidden && !reading()) || (linked && h.any))) payUp(v); // 6 s to take in the dice when a bot starts the next round
}
setInterval(botsTurn, 120);
try { const n = sessionStorage.getItem('versus'); sessionStorage.removeItem('versus'); if (n != null && !Table.on && rivals.length) sitBots(n); } catch (e) {} // carry on sitting down after the quick reload
