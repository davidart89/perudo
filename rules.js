// Perudo bidding rules and scorekeeping. Pure functions, no page access.
(function (root) {
  const NAMES = ['', 'ones', 'twos', 'threes', 'fours', 'fives', 'sixes'];
  const say = (q, f) => q + ' ' + (q === 1 ? ['', 'one', 'two', 'three', 'four', 'five', 'six'][f] : NAMES[f]);
  // cur / next: {q: number of dice, f: face 1-6}; opts: {strict, palifico}
  function checkBid(cur, next, opts) {
    const o = opts || {}, no = why => ({ ok: false, why }), yes = why => ({ ok: true, why });
    if (o.palifico) {
      if (next.f !== cur.f) return no('It’s a palifico round, so the face stays on ' + NAMES[cur.f] + '.');
      return next.q > cur.q ? yes('More dice, same face.') : no('You need at least ' + say(cur.q + 1, cur.f) + '.');
    }
    if (cur.f !== 1 && next.f === 1) {
      const m = Math.ceil(cur.q / 2);
      return next.q >= m ? yes('Switching to ones takes at least half, rounded up: ' + m + '.') : no('Switching to ones takes at least ' + say(m, 1) + '.');
    }
    if (cur.f === 1 && next.f !== 1) {
      const m = cur.q * 2 + 1;
      return next.q >= m ? yes('Coming off ones takes double plus one: ' + m + '.') : no('Coming off ones takes at least ' + say(m, next.f) + '.');
    }
    if (next.q < cur.q) return no('You can’t bid fewer dice.');
    if (next.q === cur.q) return next.f > cur.f ? yes('Same number of dice, higher face.') : no('With the same number of dice, the face has to go up.');
    if (o.strict && next.f < cur.f) return no('The strict rule is on, so the face can’t go down.');
    return yes(next.f === cur.f ? 'More dice, same face.' : 'More dice, so you can switch face.');
  }
  // Everything a tapped bid must pass. last is null when opening the round.
  function canBid(last, next, o) {
    if (next.q > o.total) return { ok: false, why: 'There are only ' + o.total + ' dice in play.' };
    if (last) return checkBid(last, next, o);
    return next.f === 1 && !o.palifico ? { ok: false, why: 'You can\u2019t open on ones.' } : { ok: true, why: '' };
  }
  // The smallest sensible raise to offer first, or null if nothing higher is possible.
  function suggest(last, o) {
    if (!last) return { q: Math.max(1, Math.round(o.total / 4)), f: 2 };
    const tries = [{ q: last.q + 1, f: last.f }];
    for (let q = 1; q <= o.total; q++) for (let f = 2; f <= 7; f++) tries.push({ q, f: f === 7 ? 1 : f });
    return tries.find(b => canBid(last, b, o).ok) || null;
  }
  const count = (dice, f, palifico) => dice.filter(d => d === f || (d === 1 && !palifico)).length;
  const nextAlive = (left, i) => { for (let k = 1; k <= left.length; k++) { const j = (i + k) % left.length; if (left[j] > 0) return j; } return i; };
  // A game is just its players (in seat order) and the list of who lost each die.
  function gameState(players, losses, dice) {
    const start = dice || 5, left = players.map(() => start);
    let starter = null, palifico = false;
    const out = [];
    for (const p of losses) {
      left[p]--;
      const alive = left.filter(n => n > 0).length;
      palifico = left[p] === 1 && alive > 2;
      starter = p;
      if (left[p] === 0) {
        out.push(p);
        do starter = (starter + 1) % players.length; while (left[starter] === 0 && alive > 0);
      }
    }
    const alive = left.map((n, i) => n > 0 ? i : -1).filter(i => i >= 0);
    return { left, starter, palifico, out, total: left.reduce((a, b) => a + b, 0), winner: alive.length === 1 ? alive[0] : null };
  }
  const api = { checkBid, canBid, suggest, count, nextAlive, gameState, say, NAMES };
  if (typeof module !== 'undefined') module.exports = api; else root.Rules = api;
})(this);
