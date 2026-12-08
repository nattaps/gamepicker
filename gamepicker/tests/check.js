// Run with: node tests/check.js
const assert = require('node:assert');
const Lib = require('../lib.js');

const games = [
  { id: 'a', title: 'GTA', price: 3000 },
  { id: 'b', title: 'FIFA', price: 4500 },
];
const cart = { a: 2, b: 1 };

assert.equal(Lib.cartTotal(cart, games), 10500);
assert.equal(Lib.cartTotal({ a: 1, missing: 5 }, games), 3000, 'unknown ids are ignored');
assert.equal(Lib.cartTotal({}, games), 0);

const lines = Lib.cartLines(cart, games);
assert.deepEqual(lines.map((line) => [line.id, line.qty, line.lineTotal]), [['a', 2, 6000], ['b', 1, 4500]]);

assert.equal(Lib.thumb(''), '');
assert.equal(Lib.thumb('https://wsrv.nl/?url=a'), 'https://wsrv.nl/?url=a', 'already proxied');
assert.ok(Lib.thumb('https://x/y.png').startsWith('https://wsrv.nl/?url=https%3A%2F%2Fx%2Fy.png&w=480'));
assert.equal(Lib.thumb('/api/image?id=x'), '/api/image?id=x', 'uploaded covers are already small');
assert.equal(Lib.thumb('data:image/webp;base64,abc'), 'data:image/webp;base64,abc');

console.log('كل الفحوصات نجحت');
