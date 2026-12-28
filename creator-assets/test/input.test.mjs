import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseInput, UsageError, usage } from '../src/input.mjs';

const known = { languages: ['de', 'en', 'es', 'ja'], styles: ['bachata', 'salsa', 'mixed'], countries: ['US', 'ES', 'JP'],
  defaultSkin: '2.1.2', defaultLanguage: 'en', defaultCountry: 'US' };
const parse = (...args) => parseInput(args, known);

test('reads a full request', () => {
  const input = parse('--code', 'salsabob', '--name', ' Bob ', '--style', 'salsa', '--lang', 'en,JA', '--country', 'es', '--variant', 'clean', '--no-video');
  assert.deepEqual({ ...input, out: null }, {
    code: 'SALSABOB', name: 'Bob', style: 'salsa', priceCountry: 'ES', languages: ['en', 'ja'], variants: ['clean'], skin: '2.1.2', out: null, stillFormat: 'jpg', video: false,
  });
});

test('draws English with United States prices and both variants unless told otherwise', () => {
  const input = parse('--code', 'SALSABOB', '--name', 'Bob', '--style', 'bachata');
  assert.deepEqual([input.languages, input.priceCountry, input.variants, input.video], [['en'], 'US', ['arrows', 'clean'], true]);
  assert.deepEqual(parse('--code', 'SALSABOB', '--name', 'Bob', '--style', 'bachata', '--lang', 'all').languages, known.languages);
});

test('refuses what the app would refuse', () => {
  for (const args of [
    ['--code', 'BOB', '--name', 'Bob', '--style', 'salsa'],
    ['--code', 'SALSA BOB', '--name', 'Bob', '--style', 'salsa'],
    ['--code', 'SALSABOB', '--style', 'salsa'],
    ['--code', 'SALSABOB', '--name', 'Bob', '--style', 'tango'],
    ['--code', 'SALSABOB', '--name', 'Bob', '--style', 'salsa', '--lang', 'xx'],
    ['--code', 'SALSABOB', '--name', 'Bob', '--style', 'salsa', '--country', 'ZZ'],
    ['--code', 'SALSABOB', '--name', 'Bob', '--style', 'salsa', '--variant', 'fancy'],
    ['--code', 'SALSABOB', '--name', 'Bob', '--style', 'salsa', '--stills', 'gif'],
  ]) assert.throws(() => parse(...args), UsageError, args.join(' '));
});

test('the usage text names the styles and defaults in use', () => {
  assert.match(usage(known), /bachata, salsa, mixed[\s\S]*default: en[\s\S]*default: US/);
});
