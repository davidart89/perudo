// Perudo bidding rules and scorekeeping. Pure functions, no page access.
(function (root) {
  const NAMES = ['', 'ones', 'twos', 'threes', 'fours', 'fives', 'sixes'];
  const say = (q, f) => q + ' ' + (q === 1 ? ['', 'one', 'two', 'three', 'four', 'five', 'six'][f] : NAMES[f]);
  // cur / next: {q: number of dice, f: face 1-6}
  // opts: {strict, palifico, free} and the two house rules a table can switch off:
  //   free: in a palifico round, this bidder may change the face (the table lets one-die players do that, and they are down to one die).
  //         Ones aren't wild then, so there is no halving or doubling: more dice on any face, or the same number with a higher face where the table allows that.
  //   ones: true = bids on ones are allowed (half the dice, rounded up, to switch to ones; double plus one to switch back)
  //   same: true = the same number of dice is allowed when the face is higher
  // Left out, both are the house rules: nobody bids on ones, and every bid needs more dice.
  function checkBid(cur, next, opts) {
    const o = opts || {}, no = why => ({ ok: false, why }), yes = why => ({ ok: true, why });
    if (next.f === 1 && !o.ones) return no('Ones are wild, so nobody bids on them.'); // house rule
    const more = o.same ? 'You need more dice, or the same number with a higher face.' : 'Every bid needs more dice than the last: at least ' + (cur.q + 1) + '.';
    if (o.palifico && o.free && next.f !== cur.f) return next.q > cur.q ? o.strict && next.f < cur.f ? no('Strict faces is on, so the face can’t go down.') : yes('With one die left you can change the face.') : next.q === cur.q && o.same ? next.f > cur.f ? yes('With one die left you can change the face.') : no('With the same number of dice, the face has to go up.') : no(more);
    if (o.palifico) return next.f !== cur.f ? no('It’s a palifico round, so the face stays on ' + NAMES[cur.f] + '.') : next.q > cur.q ? yes('More dice, same face.') : no('You need at least ' + say(cur.q + 1, cur.f) + '.');
    if (cur.f !== 1 && next.f === 1) { const m = Math.ceil(cur.q / 2); return next.q >= m ? yes('Switching to ones takes half the dice, rounded up: ' + m + '.') : no('Switching to ones takes at least ' + say(m, 1) + '.'); }
    if (cur.f === 1 && next.f !== 1 && o.ones) { const m = cur.q * 2 + 1; return next.q >= m ? yes('Switching back from ones takes double plus one: ' + m + '.') : no('Switching back from ones takes at least ' + say(m, next.f) + '.'); }
    if (next.q < cur.q) return no(more);
    if (next.q === cur.q) return !o.same ? no(more) : next.f > cur.f ? yes('Same number of dice, higher face.') : no('With the same number of dice, the face has to go up.');
    if (o.strict && next.f < cur.f) return no('Strict faces is on, so the face can’t go down.');
    return yes(next.f === cur.f ? 'More dice, same face.' : 'More dice, so you can switch face.');
  }
  // Everything a tapped bid must pass. last is null when opening the round.
  function canBid(last, next, o) {
    if (next.q > o.total) return { ok: false, why: 'There are only ' + o.total + ' dice in play.' };
    if (last) return checkBid(last, next, o);
    if (next.f !== 1) return { ok: true, why: '' };
    return !o.ones ? { ok: false, why: 'Ones are wild, so nobody bids on them.' } : o.palifico ? { ok: true, why: '' } : { ok: false, why: 'You can’t open on ones.' };
  }
  // The faces a table bids on, in the order the picker shows them: ones last, and only when they can be bid on.
  const faces = o => o && o.ones ? [2, 3, 4, 5, 6, 1] : [2, 3, 4, 5, 6];
  // The fewest dice that make a legal bid on this face (null: this face can't be bid at all right now).
  function least(last, f, o) { for (let q = 1; q <= o.total; q++) if (canBid(last, { q, f }, o).ok) return q; return null; }
  // The bid to offer first, or null if nothing higher is possible.
  // To open: one of the face you hold most (twos to sixes, the higher face on a tie). After a bid: the smallest step up,
  // which is one more of the same face, or the same number of the next face up at a table that allows it.
  function suggest(last, o, hand) {
    if (!last) { let f = 2; for (let k = 3; k <= 6; k++) if ((hand || []).filter(d => d === k).length >= (hand || []).filter(d => d === f).length && (hand || []).includes(k)) f = k; return { q: 1, f }; }
    const tries = [{ q: last.q + 1, f: last.f }]; if (o.same && last.f > 1 && last.f < 6) tries.unshift({ q: last.q, f: last.f + 1 });
    for (let q = 1; q <= o.total; q++) for (const f of faces(o)) tries.push({ q, f });
    return tries.find(b => canBid(last, b, o).ok) || null;
  }
  const count = (dice, f, palifico) => dice.filter(d => d === f || (d === 1 && !palifico)).length;
  const nextAlive = (left, i) => { for (let k = 1; k <= left.length; k++) { const j = (i + k) % left.length; if (left[j] > 0) return j; } return i; };
  // A game is just its players (in seat order) and the list of who lost each die. A die won back with a correct Calza is in the same list
  // as won(p), a negative number: that player has one more die, never more than they started with, and starts the next round.
  // opts.duel: play palifico even when only two players are left (off by default: it is skipped, and skip says so)
  // Palifico comes at most once per player: someone who wins a die back and drops to one again gets no second one (again says so).
  const won = p => -1 - p;
  function gameState(players, losses, dice, opts) {
    const start = dice || 5, left = players.map(() => start), had = players.map(() => false);
    let starter = null, palifico = false, skip = false, again = false; const duel = !!(opts && opts.duel);
    const out = [];
    for (const p of losses) {
      if (p < 0) { const w = -1 - p; if (left[w] > 0 && left[w] < start) left[w]++; palifico = skip = again = false; starter = w; continue; }
      left[p]--;
      const alive = left.filter(n => n > 0).length, due = left[p] === 1 && (alive > 2 || (duel && alive === 2));
      palifico = due && !had[p]; again = due && had[p]; skip = left[p] === 1 && alive === 2 && !duel; if (palifico) had[p] = true;
      starter = p;
      if (left[p] === 0) {
        out.push(p);
        do starter = (starter + 1) % players.length; while (left[starter] === 0 && alive > 0);
      }
    }
    const alive = left.map((n, i) => n > 0 ? i : -1).filter(i => i >= 0);
    return { left, starter, palifico, skip, again, out, total: left.reduce((a, b) => a + b, 0), winner: alive.length === 1 ? alive[0] : null };
  }
  // Calza (the exact call) is for three players or more, and never in a palifico round.
  const canCalza = g => !g.palifico && g.winner == null && g.left.filter(n => n > 0).length > 2;
  const api = { checkBid, canBid, suggest, faces, least, count, nextAlive, gameState, won, canCalza, say, NAMES };
  if (typeof module !== 'undefined') module.exports = api; else root.Rules = api;
})(this);
