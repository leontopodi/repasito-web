import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { toTemplate, fill, billingQualifier, percent } from '../src/strings.mjs';
import { loadSkin, loadStrings, priceCatalog } from '../src/catalog.mjs';

test('reads the app\'s format strings', () => {
  assert.equal(toTemplate('%@ per year'), '{0} per year');
  assert.equal(toTemplate('Code from %@: %@'), 'Code from {0}: {1}');
  assert.equal(toTemplate('無料体験 %2$lld日中%1$lld日目'), '無料体験 {1}日中{0}日目');
  assert.equal(toTemplate('%lld s'), '{0} s');
});

test('fills blanks and refuses a missing value', () => {
  assert.equal(fill('Code from {0}: {1}', 'Bob', 'SALSABOB'), 'Code from Bob: SALSABOB');
  assert.equal(fill('{1}日中{0}日目', 1, 3), '3日中1日目');
  assert.throws(() => fill('{0} and {1}', 'one'), /No value for \{1\}/);
});

test('words the price line and the percent as the language does', () => {
  assert.equal(billingQualifier('{0} per month', '$9.99'), 'per month');
  assert.equal(billingQualifier('月額{0}', '$9.99'), '月額');
  assert.equal(percent('en', 20), '20%');
  assert.match(percent('de', 20), /^20\s%$/);
});

for (const id of ['2.1.2', '2.2.0', '2.3.0']) test(`every language of skin ${id} has every string, with the same blanks as English`, async () => {
  const skin = await loadSkin(id);
  const keys = Object.keys(JSON.parse(await readFile(path.join(skin.dir, 'keys.json'), 'utf8'))).sort();
  const blanks = (text) => [...text.matchAll(/\{(\d+)\}/g)].map((match) => match[1]).sort().join();
  const english = await loadStrings(skin, 'en');
  assert.ok(skin.languages.length >= 11);
  for (const language of skin.languages) {
    const strings = await loadStrings(skin, language);
    assert.deepEqual(Object.keys(strings).sort(), keys, language);
    for (const key of keys) assert.equal(blanks(strings[key]), blanks(english[key]), `${language}.${key}`);
  }
  assert.deepEqual(await loadStrings(skin, 'es-es'), await loadStrings(skin, 'es'));
  await assert.rejects(loadStrings(skin, 'xx'), /no language "xx"/);
});

test('the discount shown matches the prices shown', async () => {
  const { countries } = await priceCatalog();
  // Countries whose prices are written with a decimal point and nothing else to read around.
  for (const country of ['US', 'GB', 'AU', 'CA', 'MX']) {
    const { yearly, creatorFirstYear, discountPercent } = countries[country];
    const amount = (price) => Number(price.replace(/[^0-9.]/g, ''));
    const actual = (1 - amount(creatorFirstYear) / amount(yearly)) * 100;
    assert.ok(Math.abs(actual - discountPercent) <= 0.5, `${country}: ${creatorFirstYear} is ${actual.toFixed(1)}% off ${yearly}, not ${discountPercent}%`);
  }
});
