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
assert.equal(Lib.orderText({}, games, { name: 'المحل' }, ''), '', 'empty cart gives empty text');

const order = Lib.orderText(cart, games, { name: 'المحل', currency: 'د.ع' }, ' علي ', ' 07701234567 ');
assert.ok(order.includes('الزبون: علي'));
assert.ok(order.includes('الهاتف: 07701234567'));
assert.ok(order.includes('GTA × 2 = 6,000 د.ع'));
assert.ok(order.includes('المجموع: 10,500 د.ع'));

const driveLine = Lib.orderText({ a: 1 }, [{ id: 'a', title: 'GTA', price: 3000, drive: 'A' }], { name: 'المحل' }, '');
assert.ok(driveLine.includes('GTA × 1 = 3,000 د.ع — A'), 'order shows the hard drive');

assert.equal(Lib.thumb(''), '');
assert.equal(Lib.thumb('https://wsrv.nl/?url=a'), 'https://wsrv.nl/?url=a', 'already proxied');
assert.ok(Lib.thumb('https://x/y.png').startsWith('https://wsrv.nl/?url=https%3A%2F%2Fx%2Fy.png&w=480'));

console.log('كل الفحوصات نجحت');
