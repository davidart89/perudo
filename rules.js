// Perudo bidding rules and scorekeeping. Pure functions, no page access.
(function (root) {
  const NAMES = ['', 'ones', 'twos', 'threes', 'fours', 'fives', 'sixes'];
  const say = (q, f) => q + ' ' + (q === 1 ? ['', 'one', 'two', 'three', 'four', 'five', 'six'][f] : NAMES[f]);
  // cur / next: {q: number of dice, f: face 1-6}; opts: {strict, palifico}
  function checkBid(cur, next, opts) {
    const o = opts || {}, no = why => ({ ok: false, why }), yes = why => ({ ok: true, why });
    if (next.f === 1) return no('Ones are wild, so nobody bids on them.'); // house rule
    if (next.q <= cur.q) return no('Every bid needs more dice than the last: at least ' + (cur.q + 1) + '.'); // house rule: the number always goes up
    if (o.palifico) return next.f === cur.f ? yes('More dice, same face.') : no('It’s a palifico round, so the face stays on ' + NAMES[cur.f] + '.');
    if (o.strict && next.f < cur.f) return no('The strict rule is on, so the face can’t go down.');
    return yes(next.f === cur.f ? 'More dice, same face.' : 'More dice, so you can switch face.');
  }
  // Everything a tapped bid must pass. last is null when opening the round.
  function canBid(last, next, o) {
    if (next.q > o.total) return { ok: false, why: 'There are only ' + o.total + ' dice in play.' };
    if (last) return checkBid(last, next, o);
    return next.f === 1 ? { ok: false, why: 'Ones are wild, so nobody bids on them.' } : { ok: true, why: '' };
  }
  // The smallest sensible raise to offer first, or null if nothing higher is possible.
  // The lowest legal bid. To open: one of the face you hold most (twos to sixes, the higher face on a tie).
  function suggest(last, o, hand) {
    if (!last) { let f = 2; for (let k = 3; k <= 6; k++) if ((hand || []).filter(d => d === k).length >= (hand || []).filter(d => d === f).length && (hand || []).includes(k)) f = k; return { q: 1, f }; }
    const tries = [{ q: last.q + 1, f: last.f }];
    for (let q = 1; q <= o.total; q++) for (let f = 2; f <= 6; f++) tries.push({ q, f });
    return tries.find(b => canBid(last, b, o).ok) || null;
  }
  const count = (dice, f, palifico) => dice.filter(d => d === f || (d === 1 && !palifico)).length;
  const nextAlive = (left, i) => { for (let k = 1; k <= left.length; k++) { const j = (i + k) % left.length; if (left[j] > 0) return j; } return i; };
  // A game is just its players (in seat order) and the list of who lost each die.
  // opts.duel: play palifico even when only two players are left (off by default: it is skipped, and skip says so)
  function gameState(players, losses, dice, opts) {
    const start = dice || 5, left = players.map(() => start);
    let starter = null, palifico = false, skip = false; const duel = !!(opts && opts.duel);
    const out = [];
    for (const p of losses) {
      left[p]--;
      const alive = left.filter(n => n > 0).length;
      palifico = left[p] === 1 && (alive > 2 || (duel && alive === 2)); skip = left[p] === 1 && alive === 2 && !duel;
      starter = p;
      if (left[p] === 0) {
        out.push(p);
        do starter = (starter + 1) % players.length; while (left[starter] === 0 && alive > 0);
      }
    }
    const alive = left.map((n, i) => n > 0 ? i : -1).filter(i => i >= 0);
    return { left, starter, palifico, skip, out, total: left.reduce((a, b) => a + b, 0), winner: alive.length === 1 ? alive[0] : null };
  }
  const api = { checkBid, canBid, suggest, count, nextAlive, gameState, say, NAMES };
  if (typeof module !== 'undefined') module.exports = api; else root.Rules = api;
})(this);
