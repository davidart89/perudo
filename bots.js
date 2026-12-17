'use strict';
// Seats the bots and plays their turns. They use the same table as linked phones, so every screen works the same.
let rivals = store.get('rivals', ['accountant', 'liar', 'hothead']).filter(k => Brain.BOTS[k]), plan = { key: '' }, talked = 0;
const botOf = id => Brain.BOTS[String(id).replace('bot-', '')];
function chatter(id, kind, odds) { // a bit of table talk, never two at once
  const o = botOf(id); if (!o || Date.now() - talked < 2600 || Math.random() > odds) return; talked = Date.now(); Sound.pop(); $('#toasts').textContent = ''; toast({ name: o.name, text: pick(o.say[kind]) });
}
$('#versus').onclick = () => {
  Sound.init(); Sound.tap(); const s = $('#sheet'); s.classList.remove('high', 'look');
  s.innerHTML = `<div class="pane" role="dialog" aria-modal="true" aria-label="Play the bots"><div class="top"><h2>Who’s at the table?</h2><button class="icon" data-a="close" aria-label="Close">${svg('x')}</button></div><p class="dim">Fair dice for everyone. Bots can’t see yours, and they play to type.</p>
    ${Object.keys(Brain.BOTS).map(k => { const o = Brain.BOTS[k]; return `<button class="rival" role="checkbox" data-rival="${k}">${Looks.art(o.cup, '')}<span>${o.name}<i>${o.level}</i><small>${o.about}</small></span></button>`; }).join('')}<button class="btn main" id="sitdown" style="width:100%;margin-top:14px"></button></div>`;
  const draw = () => { s.querySelectorAll('.rival').forEach(b => b.setAttribute('aria-checked', rivals.includes(b.dataset.rival))); const n = rivals.length; $('#sitdown').disabled = !n; $('#sitdown').textContent = n ? n === 1 ? `Play ${Brain.BOTS[rivals[0]].name}` : `Play all ${n}` : 'Pick at least one'; };
  s.querySelectorAll('.rival').forEach(b => { b.onclick = () => { const k = b.dataset.rival; rivals = rivals.includes(k) ? rivals.filter(x => x !== k) : [...rivals, k]; store.set('rivals', rivals); Sound.tap(); draw(); }; });
  $('#sitdown').onclick = e => {
    e.stopPropagation(); s.hidden = true; arm(); plan = { key: '' }; quip = ''; const seats = rivals.map(k => [Math.random(), k]).sort((a, b) => a[0] - b[0]).map(x => x[1]); // a new seating order each time
    Table.versus(Table.me.name, seats.map(k => { const o = Brain.BOTS[k]; return { id: 'bot-' + k, name: o.name, cup: o.cup, bones: o.bones, mark: o.mark }; }), { anyone: store.get('anyone', true), strict: store.get('strict', false), look: store.get('look', 'rosewood') });
  };
  draw(); s.hidden = false;
};
function leaveBots() {
  Sound.init(); Sound.tap(); const s = $('#sheet'); s.classList.remove('high', 'look');
  s.innerHTML = `<div class="pane center" role="dialog" aria-modal="true" aria-label="Leave game"><div class="top"><h2>Leave the bots to it?</h2><button class="icon" data-a="close" aria-label="Close">${svg('x')}</button></div><p class="dim" style="margin:6px 0 16px">This game won’t be saved. Leave to play with friends instead.</p><div class="stack"><button class="btn hot" data-a="leavebots">Leave game</button><button class="btn" data-a="close">Keep playing</button></div></div>`;
  s.querySelector('[data-a=leavebots]').onclick = e => { e.stopPropagation(); s.hidden = true; quip = ''; plan = { key: '' }; Table.leave(); }; s.hidden = false;
}
const after = (key, ms, act) => { plan = { key, at: Date.now() + ms, act }; };
const thrown = n => Array.from({ length: n }, () => 1 + rand(6));
function botsTurn() {
  if (!Table.local || document.hidden || !$('#install').hidden) return; const t = Table.t, g = tableGame(), P = t.players, mine = seatNo(), out = mine < 0 || !g.left[mine], quick = out ? .45 : 1;
  if (t.phase === 'lobby') return;
  if (g.winner != null) { if (plan.key !== 'won' + t.rid) { plan = { key: 'won' + t.rid }; talked = 0; chatter(P[g.winner].id, 'win', 1); } return; }
  if (t.phase === 'roll') {
    const idle = P.findIndex((p, i) => g.left[i] && botOf(p.id) && (Table.note(p.id) || {}).rid !== t.rid);
    if (idle >= 0) { // each shakes in turn; the dice stay in their own cup until a call
      const key = 'roll' + t.rid + idle; if (plan.key !== key) return after(key, (250 + Math.random() * 350) * quick); if (Date.now() < plan.at) return;
      plan = { key: '' }; return Table.bot(P[idle].id, { rid: t.rid, rolled: true, dice: null, hand: thrown(g.left[idle]) });
    }
    if (waiting().length || shaking) return;
    const key = 'bid' + t.rid + t.bids.length, seat = turn(g);
    if (plan.key !== key) {
      const last = lastBid(), see = i => ({ me: i, dice: Table.note(P[i].id).hand, left: g.left, bids: t.bids, strict: !!t.strict, palifico: g.palifico, turn: i === seat });
      if (last && anyone()) for (let i = 0; i < P.length; i++) { // someone out of turn may jump in
        const o = botOf(P[i].id); if (!o || i === seat || i === last.i || !g.left[i]) continue;
        if (Brain.decide(see(i), o, Math.random).call) return after(key, (1000 + Math.random() * 1200) * quick, () => Table.botCalls(P[i].id));
      }
      const o = botOf(P[seat].id); if (!o) { plan = { key }; return; } // your turn
      const d = Brain.decide(see(seat), o, Math.random), ms = (1100 + Math.random() * 1300 + (d.close ? 900 : 0)) * o.pace * quick; // close calls take a little longer
      return after(key, ms, d.call ? () => Table.botCalls(P[seat].id) : () => { Table.bid(seat, d.bid.q, d.bid.f); chatter(P[seat].id, 'bid', last ? .22 : .12); });
    }
    if (plan.act && Date.now() >= plan.at && !peeking) { const act = plan.act; plan.act = null; act(); }
    return;
  }
  if (t.phase !== 'open') return;
  if (plan.key !== 'open' + t.rid) { plan = { key: 'open' + t.rid }; chatter(t.by, 'call', .6); P.forEach((p, i) => { const n = Table.note(p.id); if (g.left[i] && botOf(p.id) && n && n.hand) Table.bot(p.id, { dice: n.hand }); }); return; }
  const h = holdUp(), v = verdict(g); if (!v || !h.full) return;
  if (!plan.said) { plan.said = true; const lb = lastBid(), other = v.loser === lb.i ? t.by : P[lb.i].id; Math.random() < .5 ? chatter(P[v.loser].id, 'lose', .6) : chatter(other, 'gloat', .4); }
  if (v.next === mine && !out) return; // you lost it, you start the next one
  if (!h.left && tab === 'cup' && $('#sheet').hidden) Table.lose(v.loser);
}
setInterval(botsTurn, 120);
