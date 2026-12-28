import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { readPrice, dividePrice } from '../src/money.mjs';

test('reads the number of a price however Apple writes it', () => {
  assert.equal(readPrice('CHF\u00a074.00').value, 74);
  assert.equal(readPrice('69,99\u00a0€').value, 69.99);
  assert.equal(readPrice('¥7,200').value, 7200);
  assert.equal(readPrice('$99.999').value, 99999);
  assert.equal(readPrice('9\u00a0999,99\u00a0₽').value, 9999.99);
  assert.equal(readPrice('$9,999.99').value, 9999.99);
  assert.equal(readPrice('₺1.299,99').value, 1299.99);
  assert.throws(() => readPrice('free'));
});

test('a monthly equivalent is written like the yearly price it comes from', () => {
  assert.equal(dividePrice('CHF\u00a074.00', 12), 'CHF\u00a06.17');
  assert.equal(dividePrice('CHF\u00a059.00', 12), 'CHF\u00a04.92');
  assert.equal(dividePrice('$59.99', 12), '$5.00');
  assert.equal(dividePrice('$47.99', 12), '$4.00');
  assert.equal(dividePrice('69,99\u00a0€', 12), '5,83\u00a0€');
  assert.equal(dividePrice('¥7,200', 12), '¥600');
  assert.equal(dividePrice('￦99,000', 12), '￦8,250');
  assert.equal(dividePrice('$99.999', 12), '$8.333');
  assert.equal(dividePrice('₹\u00a02,249', 12), '₹\u00a0187');
  assert.equal(dividePrice('9\u00a0999,99\u00a0₽', 12), '833,33\u00a0₽');
});

test('every price in the catalog can be divided', async () => {
  const { countries } = JSON.parse(await readFile(new URL('../data/prices.json', import.meta.url), 'utf8'));
  for (const [country, entry] of Object.entries(countries)) {
    for (const field of ['yearly', 'creatorFirstYear']) {
      const monthly = dividePrice(entry[field], 12);
      assert.ok(readPrice(monthly).value > 0, `${country} ${field}: ${monthly}`);
      assert.ok(readPrice(monthly).value <= readPrice(entry.monthly).value * 1.01 || field === 'creatorFirstYear', `${country}: ${monthly} vs ${entry.monthly}`);
    }
  }
});
