// node test.js
const assert = require('assert'), { checkBid, canBid, suggest, count, nextAlive, gameState } = require('./rules.js');
const t = (q, f, Q, F, want, o) => assert.equal(checkBid({ q, f }, { q: Q, f: F }, o).ok, want, `${q}x${f} > ${Q}x${F} ${JSON.stringify(o || {})}`);
const S = { strict: true }, P = { palifico: true };
t(3, 4, 4, 3, true); t(3, 4, 4, 3, false, S); t(3, 4, 4, 5, true, S); t(3, 4, 4, 4, true, S);
t(3, 4, 3, 5, true); t(3, 4, 3, 3, false); t(3, 4, 3, 4, false); t(3, 4, 2, 6, false);
t(5, 4, 3, 1, true); t(5, 4, 2, 1, false); t(4, 4, 2, 1, true, S);
t(3, 1, 7, 2, true, S); t(3, 1, 6, 6, false); t(3, 1, 4, 1, true); t(3, 1, 3, 1, false);
t(2, 3, 3, 3, true, P); t(2, 3, 3, 4, false, P); t(2, 1, 3, 1, true, P); t(2, 4, 1, 1, false, P);
let g = gameState(['a', 'b', 'c'], [0, 0, 0, 0]); assert(g.palifico && g.starter === 0 && g.total === 11);
g = gameState(['a', 'b', 'c'], [0, 0, 0, 0, 1]); assert(!g.palifico && g.starter === 1);
g = gameState(['a', 'b', 'c'], [2, 2, 2, 2, 2]); assert(g.starter === 0 && g.out[0] === 2 && g.winner === null);
g = gameState(['a', 'b', 'c'], [2, 2, 2, 2, 2, 0, 0, 0, 0]); assert(!g.palifico, 'no palifico with two left');
g = gameState(['a', 'b'], [0, 0, 0, 0, 0]); assert(g.winner === 1);
const O = { total: 10 };
assert(!canBid(null, { q: 2, f: 1 }, O).ok); assert(canBid(null, { q: 2, f: 1 }, { total: 10, palifico: true }).ok); assert(!canBid({ q: 10, f: 3 }, { q: 11, f: 3 }, O).ok);
assert.deepEqual(suggest({ q: 3, f: 4 }, O), { q: 4, f: 4 }); assert.deepEqual(suggest({ q: 10, f: 6 }, O), { q: 5, f: 1 }); assert.equal(suggest({ q: 10, f: 1 }, O), null);
for (let q = 1; q <= 10; q++) for (let f = 1; f <= 6; f++) for (const strict of [true, false]) { const s = suggest({ q, f }, { total: 10, strict }); assert(!s || canBid({ q, f }, s, { total: 10, strict }).ok); }
assert.equal(count([1, 1, 4, 4, 5], 4), 4); assert.equal(count([1, 1, 4, 4, 5], 4, true), 2); assert.equal(count([1, 1, 4], 1), 2);
assert.equal(nextAlive([5, 0, 2], 0), 2); assert.equal(nextAlive([5, 0, 2], 2), 0);
console.log('All rules tests pass');
