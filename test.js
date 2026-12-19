// node test.js
const assert = require('assert'), { checkBid, canBid, suggest, count, nextAlive, gameState } = require('./rules.js');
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
console.log('All rules tests pass');
