import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseInput, UsageError } from '../src/input.mjs';

const known = { languages: ['de', 'en', 'es', 'es-es', 'ja'], styles: ['bachata', 'salsa', 'mixed'], defaultSkin: '2.1.2' };
const parse = (...args) => parseInput(args, known);

test('reads a full request', () => {
  const input = parse('--code', 'salsabob', '--name', ' Bob ', '--style', 'salsa', '--lang', 'en,JA', '--variant', 'clean', '--no-video');
  assert.deepEqual({ ...input, out: null }, {
    code: 'SALSABOB', name: 'Bob', style: 'salsa', languages: ['en', 'ja'], variants: ['clean'], skin: '2.1.2', out: null, stillFormat: 'jpg', video: false,
  });
});

test('draws every language and both variants unless told otherwise', () => {
  const input = parse('--code', 'SALSABOB', '--name', 'Bob', '--style', 'bachata');
  assert.deepEqual(input.languages, known.languages);
  assert.deepEqual(input.variants, ['arrows', 'clean']);
  assert.equal(input.video, true);
});

test('refuses what the app would refuse', () => {
  for (const args of [
    ['--code', 'BOB', '--name', 'Bob', '--style', 'salsa'],
    ['--code', 'SALSA BOB', '--name', 'Bob', '--style', 'salsa'],
    ['--code', 'SALSABOB', '--style', 'salsa'],
    ['--code', 'SALSABOB', '--name', 'Bob', '--style', 'tango'],
    ['--code', 'SALSABOB', '--name', 'Bob', '--style', 'salsa', '--lang', 'xx'],
    ['--code', 'SALSABOB', '--name', 'Bob', '--style', 'salsa', '--variant', 'fancy'],
    ['--code', 'SALSABOB', '--name', 'Bob', '--style', 'salsa', '--stills', 'gif'],
  ]) assert.throws(() => parse(...args), UsageError, args.join(' '));
});
