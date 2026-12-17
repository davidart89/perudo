// How the bots think. Pure functions, no page access: a bot is given only what a player at the table could know,
// its own dice, how many dice everyone has, and the bids so far.
(function (root) {
  const R = typeof module !== 'undefined' ? require('./rules.js') : root.Rules;
  // fear: how much losing a die puts them off a shaky bid. doubt: lean towards calling. noise: how often they misjudge.
  // trust: how much they believe other people's bids. bluff: pull towards faces they don't hold. butt: calls out of turn.
  const BOTS = {
    accountant: { name: 'Accountant', cup: 'tan', bones: 'bone', mark: 'ACC', level: 'Tough', trait: 'Rarely bluffs', about: 'Plays the odds and rarely bluffs. Their bids are usually good.', fear: 1.0, doubt: 0, noise: 0.04, trust: 0.1, bluff: 0, butt: .05, pace: 1.15,
      say: { bid: ['The numbers support this.', 'Statistically sound.'], call: ['That does not add up.', 'I’ve checked. No.'], lose: ['An outlier.', 'Within the margin of error.'], gloat: ['As forecast.'], win: ['Exactly as projected.'] } },
    liar: { name: 'Liar', cup: 'black', bones: 'red', mark: 'LIE', level: 'Medium', trait: 'Lies a lot', about: 'Lies a lot. Don’t be shy about calling Perudo.', fear: .42, doubt: -.12, noise: .07, trust: .15, bluff: .3, butt: .03, pace: .85,
      say: { bid: ['Honest to God.', 'Would I lie to you?', 'Look at this face.'], call: ['Takes one to know one.', 'Nice try.'], lose: ['I was misquoted.', 'Worth it.'], gloat: ['You believed me?'], win: ['And I told the truth once.'] } },
    hothead: { name: 'Hothead', cup: 'oxblood', bones: 'black', mark: 'HOT', level: 'Medium', trait: 'Calls too early', about: 'Calls Perudo too early. Bid what you really have.', fear: .8, doubt: 0.2, noise: 0.06, trust: 0.2, bluff: .05, butt: 0.16, pace: .6,
      say: { bid: ['Come on then!', 'Keep up!'], call: ['RUBBISH.', 'No way. NO WAY.', 'Lift them. Now.'], lose: ['This table is rigged.', 'Who shook these?!'], gloat: ['HA!'], win: ['SIT DOWN.'] } },
    granny: { name: 'Granny', cup: 'wood', bones: 'sea', mark: 'GRN', level: 'Toughest', trait: 'Hard to fool', about: 'The one to beat. Reads your bids and picks her moments.', fear: 1.15, doubt: .03, noise: 0, trust: 0.5, bluff: 0.04, butt: 0.06, pace: 1,
      say: { bid: ['Only if you’re sure, dear.', 'Ooh, I’ll have a go.'], call: ['Oh sweetheart, no.', 'Let’s see them, love.'], lose: ['Silly me.', 'You’re getting good, dear.'], gloat: ['Biscuit?'], win: ['Same time next week?'] } },
    tourist: { name: 'Rookie', cup: 'copper', bones: 'brass', mark: 'RKE', level: 'Easy', trait: 'Makes mistakes', about: 'New to the game and makes mistakes. Good to learn on.', fear: .6, doubt: .02, noise: 0.42, trust: 0.3, bluff: .08, butt: .02, pace: 1.3,
      say: { bid: ['Is this how you do it?', 'A big number, yes?'], call: ['I say the word now? Perudo!', 'Perudo! Correct?'], lose: ['Is that good?', 'So I have fewer. Good?'], gloat: ['I did a thing!'], win: ['What did I win?'] } }
  };
  const tail = (n, p, k) => { // chance of at least k out of n
    if (k <= 0) return 1; if (k > n) return 0; let t = Math.pow(1 - p, n), s = 0;
    for (let i = 0; i <= n; i++) { if (i >= k) s += t; t *= (n - i) / (i + 1) * p / (1 - p); } return Math.min(1, s);
  };
  const smooth = (n, p, k) => { const a = Math.floor(k), f = k - a; return f ? tail(n, p, a) * (1 - f) + tail(n, p, a + 1) * f : tail(n, p, a); };
  // v: { me, dice, left, bids, strict, palifico, turn }, o: one of BOTS, rnd: random 0..1
  function truth(v, o, b) { // how likely this bid is to hold, from where the bot sits
    const total = v.left.reduce((a, n) => a + n, 0), unseen = total - v.dice.length, own = R.count(v.dice, b.f, v.palifico), p = v.palifico || b.f === 1 ? 1 / 6 : 1 / 3;
    const believers = new Set(v.bids.filter(x => x.f === b.f && x.i !== v.me).map(x => x.i)).size;
    return smooth(unseen, p, Math.max(0, b.q - own - believers * o.trust * .8));
  }
  function decide(v, o, rnd) {
    const total = v.left.reduce((a, n) => a + n, 0), last = v.bids[v.bids.length - 1] || null, rules = { strict: v.strict, palifico: v.palifico, total }, shake = () => (rnd() + rnd() - 1) * o.noise;
    const pLast = last ? truth(v, o, last) : 1, call = last ? .7 * (1 - pLast) - pLast + o.doubt + shake() : -9;
    if (!v.turn) return { call: !!last && last.i !== v.me && pLast < .16 + o.butt * .3 && rnd() < o.butt, close: false };
    let best = null, score = -99; const top = last ? Math.min(total, last.f === 1 ? last.q * 2 + 2 : last.q + 2) : Math.min(total, Math.ceil(total / 2) + 1);
    for (let q = 1; q <= top; q++) for (let f = 1; f <= 6; f++) {
      const b = { q, f }; if (!R.canBid(last, b, rules).ok) continue;
      const pT = truth(v, o, b), p = v.palifico || f === 1 ? 1 / 6 : 1 / 3, c = Math.min(.95, Math.max(.04, 1 - smooth(total, p, q - .4))); // c: how likely someone is to call it
      let s = c * pT * .5 - c * (1 - pT) * o.fear - .05 + shake();
      if (!last) s -= .05 * Math.abs(q - Math.max(1, Math.round(total * p * .7))); // open somewhere interesting
      if (o.bluff && !v.dice.includes(f) && f !== 1) s += o.bluff * (.3 + .4 * rnd());
      if (s > score) { score = s; best = b; }
    }
    if (!best) return { call: !!last, close: false };
    return call > score ? { call: true, close: call - score < .12 } : { bid: best, close: last ? score - call < .12 : false };
  }
  const api = { BOTS, decide, truth, tail }; if (typeof module !== 'undefined') module.exports = api; else root.Brain = api;
})(this);
