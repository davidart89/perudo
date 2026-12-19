// node test.js
const assert = require('assert'), { checkBid, canBid, suggest, faces, least, count, nextAlive, gameState, won, canCalza } = require('./rules.js');
const t = (q, f, Q, F, want, o) => assert.equal(checkBid({ q, f }, { q: Q, f: F }, o).ok, want, `${q}x${f} > ${Q}x${F} ${JSON.stringify(o || {})}`);
const S = { strict: true }, P = { palifico: true };
t(3, 4, 4, 3, true); t(3, 4, 4, 3, false, S); t(3, 4, 4, 5, true, S); t(3, 4, 4, 4, true, S);
t(3, 4, 3, 5, false); t(3, 4, 3, 3, false); t(3, 4, 3, 6, false, S); t(3, 4, 3, 4, false); t(3, 4, 2, 6, false);
// house rule: nobody bids on ones, ever
t(5, 4, 3, 1, false); t(3, 2, 2, 1, false); t(3, 2, 9, 1, false); t(4, 4, 2, 1, false, S); t(2, 1, 3, 1, false, P);
t(2, 3, 3, 3, true, P); t(2, 3, 3, 4, false, P); t(3, 4, 3, 6, false); t(3, 4, 3, 6, false, P); t(4, 5, 3, 4, false); t(4, 5, 3, 4, false, S);
let g = gameState(['a', 'b', 'c'], [0, 0, 0, 0]); assert(g.palifico && g.starter === 0 && g.total === 11);
g = gameState(['a', 'b', 'c'], [0, 0, 0, 0, 1]); assert(!g.palifico && g.starter === 1);
g = gameState(['a', 'b', 'c'], [2, 2, 2, 2, 2]); assert(g.starter === 0 && g.out[0] === 2 && g.winner === null);
g = gameState(['a', 'b', 'c'], [2, 2, 2, 2, 2, 0, 0, 0, 0]); assert(!g.palifico, 'no palifico with two left');
assert(g.skip, 'and it says so');
g = gameState(['a', 'b', 'c'], [2, 2, 2, 2, 2, 0, 0, 0, 0], 5, { duel: true }); assert(g.palifico && !g.skip, 'palifico with two left when the switch is on');
g = gameState(['a', 'b', 'c'], [0, 0, 0, 0]); assert(!g.skip, 'no note when palifico is on');
g = gameState(['a', 'b'], [0, 0, 0, 0, 0]); assert(g.winner === 1);
const O = { total: 10 };
assert(!canBid(null, { q: 2, f: 1 }, O).ok); assert(!canBid(null, { q: 2, f: 1 }, { total: 10, palifico: true }).ok); assert(!canBid({ q: 10, f: 3 }, { q: 11, f: 3 }, O).ok);
assert.deepEqual(suggest({ q: 3, f: 4 }, O), { q: 4, f: 4 }); assert.equal(suggest({ q: 10, f: 6 }, O), null); assert.deepEqual(suggest({ q: 4, f: 6 }, O), { q: 5, f: 6 });
for (let q = 1; q <= 10; q++) for (let f = 2; f <= 6; f++) { const s = suggest({ q, f }, O); assert(!s || s.f !== 1); }
for (let q = 1; q <= 10; q++) for (let f = 1; f <= 6; f++) for (const strict of [true, false]) { const s = suggest({ q, f }, { total: 10, strict }); assert(!s || canBid({ q, f }, s, { total: 10, strict }).ok); }
assert.deepEqual(suggest(null, O), { q: 1, f: 2 }); assert.deepEqual(suggest(null, O, [1, 3, 3, 6]), { q: 1, f: 3 }); assert.deepEqual(suggest(null, O, [2, 2, 5, 5, 1]), { q: 1, f: 5 }); assert.deepEqual(suggest(null, O, [1, 1]), { q: 1, f: 2 });
assert.equal(count([1, 1, 4, 4, 5], 4), 4); assert.equal(count([1, 1, 4, 4, 5], 4, true), 2); assert.equal(count([1, 1, 4], 1), 2);
assert.equal(nextAlive([5, 0, 2], 0), 2); assert.equal(nextAlive([5, 0, 2], 2), 0);
// the number always goes up, whatever the face or rule
for (const o of [{}, S, P]) for (let q = 1; q <= 8; q++) for (let f = 2; f <= 6; f++) for (let Q = 1; Q <= q; Q++) for (let F = 1; F <= 6; F++) assert(!checkBid({ q, f }, { q: Q, f: F }, o).ok, `${q}x${f} > ${Q}x${F}`);
// ---- Table rules. A table can switch off two house rules: ones (bids on ones allowed) and same (same number, higher face allowed). ----
const ONES = { ones: true }, SAME = { same: true }, BOOK = { ones: true, same: true }, mix = (...a) => Object.assign({}, ...a);
// "Every bid needs more dice" off: the same number is fine when the face is higher, never when it is the same or lower
t(3, 4, 3, 5, true, SAME); t(3, 4, 3, 6, true, SAME); t(3, 4, 3, 4, false, SAME); t(3, 4, 3, 3, false, SAME); t(3, 4, 2, 6, false, SAME); t(3, 4, 4, 2, true, SAME); t(3, 6, 3, 2, false, SAME);
t(3, 4, 3, 5, true, mix(SAME, S)); t(3, 4, 4, 3, false, mix(SAME, S)); t(3, 4, 4, 4, true, mix(SAME, S)); t(3, 4, 4, 6, true, mix(SAME, S)); // strict faces still stops the face going down
t(3, 4, 3, 1, false, SAME); t(3, 4, 9, 1, false, SAME); // ones stay off the table unless that rule is off too
// "No bids on ones" off: half the dice (rounded up) to switch to ones, double plus one to switch back, more ones on ones
t(5, 4, 3, 1, true, ONES); t(5, 4, 2, 1, false, ONES); t(6, 4, 3, 1, true, ONES); t(6, 4, 2, 1, false, ONES); t(1, 2, 1, 1, true, ONES); t(7, 6, 4, 1, true, ONES); t(7, 6, 9, 1, true, ONES);
t(3, 1, 7, 2, true, ONES); t(3, 1, 6, 6, false, ONES); t(3, 1, 4, 5, false, ONES); t(3, 1, 4, 1, true, ONES); t(3, 1, 3, 1, false, ONES); t(3, 1, 2, 1, false, ONES); t(1, 1, 3, 2, true, ONES); t(1, 1, 2, 6, false, ONES);
t(3, 4, 3, 5, false, ONES); t(3, 4, 4, 3, true, ONES); // with only that rule off, ordinary faces still need more dice
t(5, 4, 3, 1, true, mix(ONES, S)); t(3, 1, 7, 2, true, mix(ONES, S)); t(3, 4, 4, 3, false, mix(ONES, S)); // strict faces is about twos to sixes only
// the standard rule book: both off
t(3, 4, 3, 5, true, BOOK); t(3, 4, 3, 3, false, BOOK); t(3, 4, 4, 2, true, BOOK); t(5, 4, 3, 1, true, BOOK); t(5, 4, 2, 1, false, BOOK); t(3, 1, 7, 2, true, BOOK); t(3, 1, 6, 6, false, BOOK); t(3, 1, 4, 1, true, BOOK); t(3, 1, 3, 1, false, BOOK);
// palifico under every mix: face locked, more dice; ones are just a face, and only a table that bids on ones can be locked on them
for (const o of [P, mix(P, SAME), mix(P, ONES), mix(P, BOOK), mix(P, BOOK, S)]) { t(2, 3, 3, 3, true, o); t(2, 3, 2, 3, false, o); t(2, 3, 3, 4, false, o); t(2, 3, 2, 4, false, o); t(2, 3, 1, 3, false, o); }
t(2, 1, 3, 1, false, mix(P, SAME)); t(2, 1, 3, 1, true, mix(P, ONES)); t(2, 1, 3, 1, true, mix(P, BOOK)); t(2, 1, 2, 1, false, mix(P, BOOK)); t(2, 1, 5, 3, false, mix(P, BOOK)); t(4, 3, 2, 1, false, mix(P, BOOK));
// opening: never on ones at a house-rules table; at a table that bids on ones, only in a palifico round
for (const o of [{}, S, SAME, P, mix(P, SAME)]) assert(!canBid(null, { q: 1, f: 1 }, mix(O, o)).ok);
assert(!canBid(null, { q: 2, f: 1 }, mix(O, ONES)).ok); assert(!canBid(null, { q: 2, f: 1 }, mix(O, BOOK)).ok); assert(canBid(null, { q: 2, f: 1 }, mix(O, ONES, P)).ok); assert(canBid(null, { q: 1, f: 1 }, mix(O, BOOK, P)).ok);
for (const o of [{}, ONES, SAME, BOOK, mix(BOOK, P)]) { assert(canBid(null, { q: 1, f: 2 }, mix(O, o)).ok); assert(!canBid(null, { q: 11, f: 2 }, mix(O, o)).ok); assert(!canBid({ q: 9, f: 2 }, { q: 11, f: 2 }, mix(O, o)).ok, 'never more than the dice in play'); }
// every mix, every pair of bids, against the rules written out longhand
const longhand = (c, n, o) => {
  if (n.f === 1 && !o.ones) return false; if (o.palifico && !(o.free && n.f !== c.f)) return n.f === c.f && n.q > c.q;
  if (o.palifico) return n.q > c.q ? !(o.strict && n.f < c.f) : n.q === c.q && !!o.same && n.f > c.f; // on their last die, at a table that allows it: a new face needs more dice (strict faces: never a lower face), or the same number with a higher face where that is allowed; ones aren't wild, so no halving or doubling
  if (o.ones && c.f !== 1 && n.f === 1) return n.q >= Math.ceil(c.q / 2); if (o.ones && c.f === 1 && n.f !== 1) return n.q >= c.q * 2 + 1;
  if (n.q === c.q) return !!o.same && n.f > c.f; if (n.q < c.q) return false; return !(o.strict && n.f < c.f);
};
let mixes = 0;
for (const ones of [false, true]) for (const same of [false, true]) for (const strict of [false, true]) for (const palifico of [false, true]) for (const free of palifico ? [false, true] : [false]) {
  const o = { ones, same, strict, palifico, free, total: 12 }; mixes++;
  for (let q = 1; q <= 9; q++) for (let f = ones ? 1 : 2; f <= 6; f++) {
    for (let Q = 1; Q <= 12; Q++) for (let F = 1; F <= 6; F++) assert.equal(checkBid({ q, f }, { q: Q, f: F }, o).ok, longhand({ q, f }, { q: Q, f: F }, o), `${q}x${f} > ${Q}x${F} ${JSON.stringify(o)}`);
    // the bid offered first is always legal, and when there is none, nothing is; the minus button's stop for each face is the true minimum
    const s = suggest({ q, f }, o), any = []; for (let Q = 1; Q <= 12; Q++) for (let F = 1; F <= 6; F++) if (canBid({ q, f }, { q: Q, f: F }, o).ok) any.push({ q: Q, f: F });
    assert(s ? canBid({ q, f }, s, o).ok : !any.length, `suggest after ${q}x${f} ${JSON.stringify(o)}`); if (s) assert(faces(o).includes(s.f));
    for (let F = 1; F <= 6; F++) { const m = least({ q, f }, F, o), mine = any.filter(b => b.f === F).map(b => b.q); assert.equal(m, mine.length ? Math.min(...mine) : null, `least ${F} after ${q}x${f} ${JSON.stringify(o)}`); }
  }
}
assert.equal(mixes, 24);
assert.deepEqual(faces({}), [2, 3, 4, 5, 6]); assert.deepEqual(faces(ONES), [2, 3, 4, 5, 6, 1]);
assert.deepEqual(suggest({ q: 3, f: 4 }, mix(O, SAME)), { q: 3, f: 5 }); assert.deepEqual(suggest({ q: 3, f: 6 }, mix(O, SAME)), { q: 4, f: 6 }); assert.deepEqual(suggest({ q: 3, f: 4 }, mix(O, SAME, P)), { q: 4, f: 4 });
assert.deepEqual(suggest({ q: 3, f: 4 }, mix(O, ONES)), { q: 4, f: 4 }); assert.deepEqual(suggest({ q: 10, f: 6 }, mix(O, ONES)), { q: 5, f: 1 }); assert.deepEqual(suggest({ q: 3, f: 1 }, mix(O, BOOK)), { q: 4, f: 1 }); assert.equal(suggest({ q: 10, f: 1 }, mix(O, BOOK)), null);
assert.equal(least({ q: 6, f: 5 }, 1, mix(O, BOOK)), 3); assert.equal(least({ q: 6, f: 5 }, 6, mix(O, BOOK)), 6); assert.equal(least({ q: 6, f: 5 }, 2, mix(O, BOOK)), 7); assert.equal(least({ q: 3, f: 1 }, 2, mix(O, BOOK)), 7); assert.equal(least({ q: 6, f: 5 }, 1, O), null); assert.equal(least(null, 1, mix(O, BOOK)), null); assert.equal(least(null, 4, O), 1);
// a called bid on ones counts only the ones
assert.equal(count([1, 1, 4, 4, 5], 1), 2); assert.equal(count([1, 1, 4, 4, 5], 1, true), 2);
// palifico with two left is its own switch, whatever the bidding rules
g = gameState(['a', 'b', 'c'], [0, 0, 0, 0], 5, { duel: true }); assert(g.palifico && !g.skip);
g = gameState(['a', 'b'], [0, 0, 0, 0]); assert(!g.palifico && g.skip); g = gameState(['a', 'b'], [0, 0, 0, 0], 5, { duel: true }); assert(g.palifico && !g.skip);
g = gameState(['a', 'b'], [0, 0, 0, 0, 1], 5, { duel: true }); assert(!g.palifico, 'one round only');
// ---- "One-die players can change the face": in a palifico round, only for the bidder on their last die (free), in every mix with strict faces ----
const F = { palifico: true, free: true };
t(2, 3, 3, 5, true, F); t(2, 3, 3, 2, true, F); t(2, 3, 2, 5, false, F); t(2, 3, 2, 3, false, F); t(2, 3, 3, 3, true, F); t(2, 3, 1, 6, false, F); t(2, 3, 3, 1, false, F); // more dice on any face; never ones at a house-rules table
t(2, 3, 3, 5, true, mix(F, S)); t(2, 3, 3, 2, false, mix(F, S)); t(2, 3, 3, 3, true, mix(F, S)); t(2, 3, 2, 5, false, mix(F, S)); // strict faces: the new face can't be lower
t(2, 3, 2, 5, true, mix(F, SAME)); t(2, 3, 2, 2, false, mix(F, SAME)); t(2, 3, 3, 2, true, mix(F, SAME)); t(2, 3, 3, 2, false, mix(F, SAME, S)); t(2, 3, 2, 5, true, mix(F, SAME, S)); // the same number with a higher face, where the table allows that
t(4, 3, 5, 1, true, mix(F, ONES)); t(4, 3, 2, 1, false, mix(F, ONES)); t(2, 1, 3, 4, true, mix(F, ONES)); t(2, 1, 5, 4, true, mix(F, ONES)); t(2, 1, 2, 4, false, mix(F, ONES)); t(4, 3, 5, 1, false, mix(F, ONES, S)); // ones aren't wild in palifico: just the lowest face, no halving or doubling
t(2, 3, 3, 5, false, P); t(3, 4, 3, 5, false, { free: true }); // without palifico, or without the last die, nothing changes
assert.deepEqual(suggest({ q: 2, f: 3 }, mix(O, F)), { q: 3, f: 3 }); assert.equal(least({ q: 2, f: 3 }, 6, mix(O, F)), 3); assert.equal(least({ q: 2, f: 3 }, 6, mix(O, P)), null); assert.equal(least({ q: 2, f: 3 }, 6, mix(O, F, SAME)), 2);
// ---- Calza: a die won back is won(seat) in the list of losses ----
const C3 = ['a', 'b', 'c']; assert.equal(won(0), -1); assert.equal(won(2), -3);
g = gameState(C3, [1, won(1)]); assert.deepEqual(g.left, [5, 5, 5]); assert.equal(g.starter, 1, 'exactly right: a die back, and the caller starts'); assert.equal(g.total, 15);
g = gameState(C3, [won(2)]); assert.deepEqual(g.left, [5, 5, 5], 'at five already: nothing changes'); assert.equal(g.starter, 2, 'but the caller still starts');
g = gameState(C3, [0, won(0), won(0), won(0)]); assert.deepEqual(g.left, [5, 5, 5], 'never above five');
g = gameState(C3, [1, 1]); assert.deepEqual(g.left, [5, 3, 5]); assert.equal(g.starter, 1, 'not exact (over or under): the caller loses a die like any loser, and starts');
g = gameState(C3, [1, 1, 1, 1, 1]); assert.equal(g.left[1], 0); assert.equal(g.starter, 2, 'the caller is out: the next player starts'); assert.deepEqual(g.out, [1]);
g = gameState(C3, [1, 1, 1, 1, 1, won(1)]); assert.equal(g.left[1], 0, 'nobody comes back from being out');
g = gameState(C3, [0, 0, 0, won(0)]); assert.deepEqual(g.left, [3, 5, 5]); assert(!g.palifico && !g.skip && !g.again);
assert(canCalza(gameState(C3, []))); assert(canCalza(gameState(C3, [0, 1, 2]))); assert(canCalza(gameState(['a', 'b', 'c', 'd'], [0, 0, 0, 0, 0])), 'three still in');
assert(!canCalza(gameState(C3, [0, 0, 0, 0])), 'not in a palifico round'); assert(!canCalza(gameState(C3, [0, 0, 0, 0, 0])), 'not with two players left'); assert(!canCalza(gameState(['a', 'b'], [])), 'not at a table of two');
assert(!canCalza(gameState(C3, [0, 0, 0, 0, 0, 1, 1, 1, 1], 5, { duel: true })), 'not in a palifico with two left either'); assert(canCalza(gameState(C3, [0, 0, 0, 0, 1])), 'the round after a palifico it is back');
// ---- palifico at most once per player ----
g = gameState(C3, [0, 0, 0, 0]); assert(g.palifico && !g.again);
g = gameState(C3, [0, 0, 0, 0, 1, won(0)]); assert.deepEqual(g.left, [2, 4, 5]); assert(!g.palifico);
g = gameState(C3, [0, 0, 0, 0, 1, won(0), 0]); assert.equal(g.left[0], 1); assert(!g.palifico, 'down to one die a second time: no second palifico'); assert(g.again, 'and it says why'); assert.equal(g.starter, 0); assert(canCalza(g), 'so Calza can be called that round');
g = gameState(C3, [0, 0, 0, 0, 1, won(0), 0, 1, 1, 1]); assert(g.palifico && !g.again && g.starter === 1, 'another player still gets theirs');
g = gameState(C3, [0, 0, 0, 0, 1, won(0), 0, 2]); assert(!g.palifico && !g.again, 'one round only');
g = gameState(['a', 'b', 'c', 'd'], [3, 3, 3, 3, 3, 2, 2, 2, 2, 2, 0, 0, 0, 0], 5, { duel: true }); assert(g.palifico, 'with two left and the switch on, a first time is still a palifico');
// the bots, under every mix: thousands of turns, never a bid the table would refuse
const Brain = require('./brain.js'); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, die = () => 1 + Math.floor(rnd() * 6);
let czs = 0, flips = 0;
for (const ones of [false, true]) for (const same of [false, true]) for (const strict of [false, true]) for (const palifico of [false, true]) for (const flip of [false, true]) for (const k of Object.keys(Brain.BOTS)) for (let n = 0; n < 40; n++) {
  const left = [1 + n % 5, 5, 3, 1 + (n >> 1) % 5], total = left.reduce((a, b) => a + b), o = { ones, same, strict, palifico, total, free: flip && palifico && left[0] === 1 }, dice = Array.from({ length: left[0] }, die), bids = [], calza = !palifico && n % 2 === 0;
  for (let step = 0; step < 12; step++) {
    const last = bids[bids.length - 1] || null, d = Brain.decide({ me: 0, dice, left, bids, strict, palifico, ones, same, flip, calza: calza && !!last && last.i !== 0, turn: true }, Brain.BOTS[k], rnd);
    if (d.calza) { assert(calza && last && last.i !== 0, `${k} called Calza when it isn't allowed`); czs++; break; }
    if (d.call) { assert(last, 'never calls before a bid'); break; }
    if (palifico && last && d.bid.f !== last.f) { assert(flip && left[0] === 1, `${k} changed the face in palifico`); flips++; }
    assert(canBid(last, d.bid, o).ok, `${k} bid ${JSON.stringify(d.bid)} after ${JSON.stringify(last)} under ${JSON.stringify(o)}`); bids.push({ i: step % 4, q: d.bid.q, f: d.bid.f });
  }
}
assert(flips > 0, 'a bot on its last die does change the face where the table allows it');
// Calza is only ever called when the table says it can be, never on a bot's own bid, and out of turn it is a choice of its own
for (const k of Object.keys(Brain.BOTS)) for (let n = 0; n < 300; n++) {
  const left = [1 + n % 5, 2, 1 + n % 3], dice = Array.from({ length: left[0] }, die), bids = [{ i: 1, q: 1 + n % 4, f: 2 + n % 5 }], v = { me: 0, dice, left, bids, turn: n % 2 === 0 };
  let d = Brain.decide(v, Brain.BOTS[k], rnd); assert(!d.calza, 'no Calza unless the table allows it'); d = Brain.decide(Object.assign({ calza: true }, v), Brain.BOTS[k], rnd); if (d.calza) { czs++; assert(!d.call && !d.bid); }
  d = Brain.decide(Object.assign({ calza: true }, v, { bids: [{ i: 0, q: 2, f: 3 }] }), Brain.BOTS[k], rnd); assert(!d.calza, 'never on their own bid');
}
assert(czs > 0, 'the bots do call Calza'); const pe = Brain.exact({ dice: [4, 4], left: [2, 3], palifico: false }, { q: 3, f: 4 }); assert(Math.abs(pe - 3 * (1 / 3) * (4 / 9)) < 1e-9, 'the odds of exactly right, from their own dice');
console.log('All rules tests pass');
