// How the bots think. Pure functions, no page access: a bot is given only what a player at the table could know,
// its own dice, how many dice everyone has, and the bids so far.
(function (root) {
  const R = typeof module !== 'undefined' ? require('./rules.js') : root.Rules;
  // fear: how much losing a die puts them off a shaky bid. doubt: lean towards calling. noise: how often they misjudge.
  // trust: how much they believe other people's bids. bluff: pull towards faces they don't hold. butt: calls out of turn.
  // jump: likes raising by more than one (below zero: the smallest raise). follow: pull towards the last bid's face.
  // fav, favor: a favourite face and how hard they lean on it. tilt: bolder and crosser with every die they have lost.
  // since: 2 marks the bots added in 2.7, since: 3 the Beginners added in 3.8. A phone on an older version can't play them, so it is never left to run them (table.js).
  // soft: one of the gentler Mediums, fit for an "Easy table".
  // aim: out of turn they call a bid they give less than this chance (left out: .16 + butt * .3), and butt is how often they then do.
  // exact: how keen they are on Calza, the call that a bid is exactly right (above zero: calls it on thinner odds; below: hardly ever). Left out, 0.
  // say.calza: what they say when they call it (left out: CALZA below).
  const BOTS = {
    accountant: { name: 'Accountant', cup: 'tan', bones: 'bone', mark: 'ACC', level: 'Tough', trait: 'Rarely bluffs', about: 'Plays the odds and rarely bluffs.', fear: 1.0, doubt: 0, noise: 0.04, trust: 0.2, bluff: 0, butt: .05, pace: 1.15, exact: -.12,
      say: { calza: ['Calza. The sum is exact.', 'Precisely that many.'], bid: ['The numbers support this.', 'Statistically sound.'], call: ['That does not add up.', 'I’ve checked. No.'], lose: ['An outlier.', 'Within the margin of error.'], gloat: ['As forecast.'], win: ['Exactly as projected.'] } },
    liar: { name: 'Liar', cup: 'black', bones: 'red', mark: 'LIE', level: 'Medium', soft: true, trait: 'Lies a lot', about: 'Lies a lot. Don’t be shy about calling Dudo.', fear: .42, doubt: -.12, noise: .07, trust: .15, bluff: .3, butt: .03, pace: .85,
      say: { calza: ['Calza. Trust me.', 'Exactly right. For once.'], bid: ['Honest to God.', 'Would I lie to you?', 'Look at this face.'], call: ['Takes one to know one.', 'Nice try.'], lose: ['I was misquoted.', 'Worth it.'], gloat: ['You believed me?'], win: ['And I told the truth once.'] } },
    hothead: { name: 'Hothead', cup: 'oxblood', bones: 'black', mark: 'HOT', level: 'Medium', trait: 'Calls too early', about: 'Calls Dudo too early. Bid what you really have.', fear: .6, doubt: 0.16, noise: 0.08, trust: 0.2, bluff: .05, butt: 0.25, pace: .6, exact: .06,
      say: { calza: ['CALZA!', 'EXACTLY THAT. Lift them!'], bid: ['Come on then!', 'Keep up!'], call: ['RUBBISH.', 'No way. NO WAY.', 'Lift them. Now.'], lose: ['This table is rigged.', 'Who shook these?!'], gloat: ['HA!'], win: ['SIT DOWN.'] } },
    granny: { name: 'Granny', cup: 'wood', bones: 'sea', mark: 'GRN', level: 'Toughest', trait: 'Hard to fool', about: 'The one to beat. Picks her moments.', fear: 1.15, doubt: .03, noise: 0, trust: 0.5, bluff: 0.04, butt: 0.06, pace: 1,
      say: { calza: ['Calza, dear. On the nose.', 'That’s it exactly, love.'], bid: ['Only if you’re sure, dear.', 'Ooh, I’ll have a go.'], call: ['Oh sweetheart, no.', 'Let’s see them, love.'], lose: ['Silly me.', 'You’re getting good, dear.'], gloat: ['Biscuit?'], win: ['Same time next week?'] } },
    tourist: { name: 'Rookie', cup: 'copper', bones: 'brass', mark: 'RKE', level: 'Easy', trait: 'Makes mistakes', about: 'New to the game. Good to learn on.', fear: .6, doubt: .02, noise: 0.48, trust: 0.3, bluff: .08, butt: .02, pace: 1.3,
      say: { calza: ['Calza? Is that the exact one?', 'I say Calza! Correct?'], bid: ['Is this how you do it?', 'A big number, yes?'], call: ['I say the word now? Dudo!', 'Dudo! Correct?'], lose: ['Is that good?', 'So I have fewer. Good?'], gloat: ['I did a thing!'], win: ['What did I win?'] } },
    gambler: { since: 2, name: 'Gambler', cup: 'oxblood', bones: 'red', mark: 'GMB', level: 'Medium', trait: 'Raises big', about: 'Raises big and hopes. Call the jumps.', fear: .55, doubt: -.1, noise: .08, trust: .2, bluff: .1, butt: .02, pace: .7, jump: .08, exact: .2,
      say: { calza: ['Calza. All in.', 'Dead on. I can feel it.'], bid: ['Double it.', 'Fortune favours me.', 'Let it ride.', 'I’ve got a feeling.', 'Go big or go home.', 'The dice owe me.'], call: ['Even I wouldn’t.', 'Too rich for me.', 'I’ll take those odds.', 'No one’s that lucky.', 'I’m calling that.'], lose: ['Easy come.', 'Next one’s mine.', 'That was the warm-up.', 'Can’t win them all.', 'A minor setback.'], gloat: ['Pays to play.', 'House wins.', 'Never in doubt.', 'I’ll take that.', 'Luck? Skill.'], win: ['Told you I was due.', 'Cash me out.', 'Always bet on me.', 'And they said quit while ahead.', 'Same again tomorrow?'] } },
    sheep: { since: 2, name: 'Sheep', cup: 'wood', bones: 'bone', mark: 'SHP', level: 'Easy', trait: 'Follows the face', about: 'Follows the last face and hardly ever calls.', fear: .65, doubt: -.06, noise: .1, trust: 1.1, bluff: 0, butt: 0, pace: 1.1, follow: .12, exact: -.1,
      say: { calza: ['Um. Calza? Sorry.', 'I think that’s exactly it.'], bid: ['What they said, plus one.', 'Same again, please.', 'I’ll go with that.', 'If everyone else thinks so.', 'Sounds right to me.', 'Me too. One more.'], call: ['Sorry. Dudo. Sorry.', 'I think I have to. Dudo?', 'Is it rude to call?', 'Um. No?', 'Nobody else was going to.'], lose: ['I knew I shouldn’t have.', 'That’s what I get.', 'I should have followed.', 'Oh dear.', 'Back in line.'], gloat: ['Oh. I was right?', 'I didn’t mean to.', 'Sorry about that.', 'Was that all right?', 'Lucky guess.'], win: ['Oh! Was that me?', 'I just went along with it.', 'Everyone else left.', 'Does this mean I lead now?', 'I’d like to thank the others.'] } },
    sniper: { since: 2, name: 'Sniper', cup: 'black', bones: 'black', mark: 'SNP', level: 'Tough', trait: 'Calls out of turn', about: 'Quiet until you slip, then calls out of turn.', fear: 1.0, doubt: -.08, noise: .02, trust: .6, bluff: 0, butt: .95, aim: .24, pace: 1.2,
      say: { calza: ['Calza.', 'Exact.'], bid: ['Hm.', 'Fine.', 'Go on.', 'Noted.', 'Carry on.', 'Mm-hm.'], call: ['There it is.', 'Now.', 'Got you.', 'Too far.', 'That one.', 'I’ve been waiting.'], lose: ['Wind.', 'Missed.', 'Misjudged.', 'Rare.', 'Reloading.'], gloat: ['One shot.', 'Called it.', 'Patience.', 'As expected.', 'Next.'], win: ['Clean.', 'Done.', 'Job finished.', 'Pack it up.', 'No wasted words.'] } },
    mouse: { since: 2, name: 'Mouse', cup: 'tan', bones: 'brass', mark: 'MSE', level: 'Medium', soft: true, trait: 'Smallest raises', about: 'Smallest raise every time. Calls a lot.', fear: 1.5, doubt: .34, noise: .05, trust: .5, bluff: 0, butt: 0, pace: 1.25, jump: -.08, exact: -.3,
      say: { calza: ['Oh dear. Calza?', 'Exactly that, I think.'], bid: ['Just one more, if that’s all right.', 'Only a little one.', 'One more. That’s plenty.', 'Nothing rash.', 'A small step.', 'I’ll just nudge it.'], call: ['I really don’t think so.', 'That’s too many for me.', 'Oh, that can’t be right.', 'I’d rather see them.', 'No. Sorry, no.', 'Much too high.'], lose: ['Oh no.', 'I knew it was too much.', 'Oh dear, oh dear.', 'That’ll teach me.', 'I should have stayed home.'], gloat: ['Oh! I was right.', 'I did say.', 'Careful pays.', 'Well, goodness.', 'Phew.'], win: ['Goodness.', 'Little by little.', 'I hardly dared.', 'Me? Really?', 'Slow and careful.'] } },
    sore: { since: 2, name: 'Sore Loser', cup: 'tan', bones: 'red', mark: 'SOR', level: 'Medium', trait: 'Wilder as dice go', about: 'Steady at five dice. Wilder with every one lost.', fear: 1.0, doubt: -.04, noise: .05, trust: .2, bluff: .02, butt: .04, pace: .9, tilt: .3,
      say: { calza: ['Calza. And I’m right.', 'Exactly that. Watch.'], bid: ['Fine.', 'Whatever.', 'Happy now?', 'There. Bid.', 'Don’t rush me.', 'If I must.'], call: ['Oh, come ON.', 'No. Absolutely not.', 'You’re making that up.', 'Prove it.', 'As if.', 'Show me. Now.'], lose: ['That’s not fair.', 'I wasn’t ready.', 'These dice are broken.', 'That doesn’t count.', 'Someone nudged the table.', 'Best of three.'], gloat: ['See? SEE?', 'Not so clever now.', 'About time.', 'Told you.', 'Write that down.'], win: ['Finally, justice.', 'As it should be.', 'I’d like that noted.', 'And nobody cheated this time.', 'Fair at last.'] } },
    salt: { since: 2, name: 'Old Salt', cup: 'copper', bones: 'sea', mark: 'SLT', level: 'Tough', trait: 'Swears by sixes', about: 'Swears by sixes. Believe about two in three.', fear: .9, doubt: 0, noise: .02, trust: .5, bluff: 0, butt: .05, pace: 1, fav: 6, favor: .18,
      say: { calza: ['Calza. Dead reckoning.', 'On the mark, that one.'], bid: ['Sixes. Always sixes.', 'Steady as she goes.', 'I’ve seen this tide before.', 'Trust an old hand.', 'A fair wind, this one.', 'Aye, that’ll hold.'], call: ['Not in these waters.', 'That won’t float.', 'I smell a squall.', 'You’re all at sea.', 'Belay that.', 'Never seen it. Never will.'], lose: ['The sea gives, the sea takes.', 'Rough crossing.', 'Lost worse off the Cape.', 'A leak, nothing more.', 'Man overboard. Me.'], gloat: ['Old hands know.', 'Read you like a chart.', 'Calm seas.', 'Seen it a hundred times.', 'That’s experience, that.'], win: ['Forty years of this.', 'Home and dry.', 'Still seaworthy.', 'Drinks are on the losers.', 'Fair winds, all.'] } },
    // The three Beginners (since: 3, added in 3.8) are plainly bad, each in one obvious way, for a first game or an easy win.
    dreamer: { since: 3, name: 'Daydreamer', cup: 'wood', bones: 'sea', mark: 'DAY', level: 'Beginner', trait: 'Bids far too high', about: 'Bids far too high and hardly ever calls. Call Dudo.', fear: .3, doubt: -.12, noise: .12, trust: 1.2, bluff: .25, butt: 0, pace: 1.2, jump: .05, exact: -.4,
      say: { calza: ['Calza? Why not.', 'Exactly that many. Probably.'], bid: ['Imagine if it’s true.', 'There could be loads.', 'I can see it now.', 'Let’s say lots.', 'Think big.', 'More. Definitely more.'], call: ['Even I can’t picture that.', 'No. That’s a dream too far.', 'Dudo. I think.'], lose: ['Oh. I was miles away.', 'It felt true.', 'Hm? What happened?', 'I had such hopes.'], gloat: ['Told you there were loads.', 'Dreams come true.'], win: ['Is this real?', 'I knew it. Sort of.'] } },
    jumpy: { since: 3, name: 'Jumpy', cup: 'black', bones: 'bone', mark: 'JMP', level: 'Beginner', trait: 'Calls nearly everything', about: 'Calls Dudo on nearly everything. Bid safe.', fear: 1.6, doubt: .42, noise: .15, trust: 0, bluff: 0, butt: .25, aim: .35, pace: .55, jump: -.08, exact: -.4,
      say: { calza: ['Calza! No, wait. Yes. Calza!', 'Exactly! I think!'], bid: ['Fine, fine, a tiny one.', 'Don’t look at me.', 'One. Just one more.', 'Quick, before I change my mind.'], call: ['DUDO! Sorry. Dudo.', 'No no no. Dudo!', 'I don’t believe any of it!', 'Dudo! Was that too soon?', 'Can’t be. Can’t be!', 'Lift them, lift them!'], lose: ['Again?!', 'I knew I’d jump.', 'Oh no oh no.', 'Too soon. Always too soon.'], gloat: ['HA! I mean. Ha.', 'See! It wasn’t there!'], win: ['I won? I WON!', 'Nobody move.'] } },
    goldfish: { since: 3, name: 'Goldfish', cup: 'copper', bones: 'red', mark: 'GLD', level: 'Beginner', trait: 'Bids at random', about: 'Bids at random, whatever its dice say.', fear: .3, doubt: -.1, noise: .7, trust: 0, bluff: .1, butt: .04, pace: 1.35, exact: 0,
      say: { calza: ['Calza. What’s Calza?', 'Exactly! Exactly what?'], bid: ['What were we bidding?', 'Threes? I like threes.', 'Whose go is it? Mine?', 'That one. No, that one.', 'I’ve forgotten my dice.', 'Ooh, a number.'], call: ['Dudo. Wait, who bid?', 'I forget why, but no.', 'Dudo! I think that’s the word.'], lose: ['Did I have more before?', 'Oh. Where did it go?', 'Was that me?', 'I’d forgotten I was playing.'], gloat: ['I did that? Lovely.', 'What did I do right?'], win: ['Have we started?', 'I won. Won what?'] } },
  };
  const tail = (n, p, k) => { // chance of at least k out of n
    if (k <= 0) return 1; if (k > n) return 0; let t = Math.pow(1 - p, n), s = 0;
    for (let i = 0; i <= n; i++) { if (i >= k) s += t; t *= (n - i) / (i + 1) * p / (1 - p); } return Math.min(1, s);
  };
  const smooth = (n, p, k) => { const a = Math.floor(k), f = k - a; return f ? tail(n, p, a) * (1 - f) + tail(n, p, a + 1) * f : tail(n, p, a); };
  // v: { me, dice, left, bids, strict, palifico, turn, ones, same, flip, calza }, o: one of BOTS, rnd: random 0..1
  // ones, same: the table allows bids on ones, and the same number of dice with a higher face (rules.js). Left out, the house rules.
  // flip: the table lets a player on their last die change the face in a palifico round. calza: Calza can be called on the last bid right now.
  const CALZA = ['Calza!', 'Exactly that.', 'Not one more, not one less.'];
  function exact(v, last) { // how likely the last bid is to be exactly right, from this bot's own dice
    const total = v.left.reduce((a, n) => a + n, 0), unseen = total - v.dice.length, need = last.q - R.count(v.dice, last.f, v.palifico), p = v.palifico || last.f === 1 ? 1 / 6 : 1 / 3;
    return need < 0 ? 0 : tail(unseen, p, need) - tail(unseen, p, need + 1);
  }
  function truth(v, o, b) { // how likely this bid is to hold, from where the bot sits
    const total = v.left.reduce((a, n) => a + n, 0), unseen = total - v.dice.length, own = R.count(v.dice, b.f, v.palifico), p = v.palifico || b.f === 1 ? 1 / 6 : 1 / 3;
    const believers = new Set(v.bids.filter(x => x.f === b.f && x.i !== v.me).map(x => x.i)).size;
    return smooth(unseen, p, Math.max(0, b.q - own - believers * o.trust * .8));
  }
  function decide(v, o, rnd) {
    const total = v.left.reduce((a, n) => a + n, 0), last = v.bids[v.bids.length - 1] || null, rules = { strict: v.strict, palifico: v.palifico, total, ones: !!v.ones, same: !!v.same, free: !!v.flip && !!v.palifico && v.dice.length === 1 }, shake = () => (rnd() + rnd() - 1) * o.noise;
    const hot = (o.tilt || 0) * Math.max(0, 5 - v.dice.length), fear = Math.max(.15, o.fear - hot), doubt = o.doubt + hot * .15, bluff = o.bluff + hot * .3; // tilt: counts only their own lost dice
    const pLast = last ? truth(v, o, last) : 1, call = last ? .7 * (1 - pLast) - pLast + doubt + shake() : -9;
    // Calza: a die back if the bid is exactly right, a die gone if not. With five dice there is nothing to win back but the start of the next round.
    const pE = v.calza && last && last.i !== v.me ? exact(v, last) : 0, cz = pE ? pE * (v.dice.length < 5 ? .9 : .1) - (1 - pE) + .08 + (o.exact || 0) + hot * .1 + shake() : -9;
    if (!v.turn) { const c = !!last && last.i !== v.me && pLast < (o.aim || .16 + o.butt * .3) && rnd() < o.butt; return { call: c, calza: !c && cz > .04 && rnd() < .5, close: false }; } // out of turn, only when it looks better than sitting still
    // worth: a bid on ones counts double, so a raise is measured the same way whichever side of the ones it lands on
    const worth = b => b.f === 1 && !v.palifico ? b.q * 2 : b.q, reach = o.jump > 0 ? 3 : 2;
    let best = null, score = -99; const top = !last ? Math.min(total, Math.ceil(total / 2) + 1) : Math.min(total, (last.f === 1 && rules.ones && !v.palifico ? last.q * 2 : last.q) + reach);
    for (let q = 1; q <= top; q++) for (const f of R.faces(rules)) { // only ever a bid the table's rules allow: at a house-rules table that means never on ones
      const b = { q, f }; if (!R.canBid(last, b, rules).ok || (last && worth(b) > worth(last) + reach + 1)) continue; // and never a wild leap onto the ones
      const pT = truth(v, o, b), p = v.palifico || f === 1 ? 1 / 6 : 1 / 3, c = Math.min(.95, Math.max(.04, 1 - smooth(total, p, q - .4))); // c: how likely someone is to call it
      let s = c * pT * .5 - c * (1 - pT) * fear - .05 + shake();
      if (!last) s -= .05 * Math.abs(q - Math.max(1, Math.round(total * p * .7))); // open somewhere interesting
      if (bluff && !v.dice.includes(f) && f !== 1) s += bluff * (.3 + .4 * rnd());
      if (o.jump && last) s += o.jump * Math.max(-1, Math.min(reach - 1, worth(b) - worth(last) - 1)); if (o.follow && last && f === last.f) s += o.follow; if (o.favor && f === o.fav) s += o.favor; // only ever added to a bid the rules allow
      if (s > score) { score = s; best = b; }
    }
    if (cz > Math.max(call, best ? score : -9) + .05) return { calza: true, close: false };
    if (!best) return { call: !!last, close: false };
    return call > score ? { call: true, close: call - score < .12 } : { bid: best, close: last ? score - call < .12 : false };
  }
  const api = { BOTS, decide, truth, tail, exact, CALZA }; if (typeof module !== 'undefined') module.exports = api; else root.Brain = api;
})(this);
