import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDirectory, pendingCreators, upToDate, loadDirectory, loadManifests } from '../src/sync.mjs';

const STYLES = ['bachata', 'salsa', 'mixed'];
const TARGET = { skin: '2.1.2', languages: ['en', 'es'] };
const BOB = { slug: 'salsabob', code: 'SALSABOB', name: 'Bob', style: 'salsa' };
const manifest = (over = {}) => ({ code: 'SALSABOB', name: 'Bob', style: 'salsa', skin: '2.1.2', languages: { en: {}, es: {} }, ...over });

test('reads the directory and skips what cannot be drawn', () => {
  assert.deepEqual(parseDirectory({ creators: [
    { slug: 'x', code: 'tangomia', name: ' Mia ', style: 'tango' },
    BOB,
    { slug: 'old', code: 'OLDENTRY' },
    { code: 'BAD CODE', name: 'X' }, { code: 'ABC', name: 'Short' }, null, 'text',
  ] }, STYLES), [BOB, { slug: 'tangomia', code: 'TANGOMIA', name: 'Mia', style: 'mixed' }]);
  assert.throws(() => parseDirectory({}, STYLES), /no `creators` list/);
});

test('a set is up to date only when it was drawn for the same creator, style, skin and languages', () => {
  assert.equal(upToDate(BOB, manifest(), TARGET), true);
  for (const stale of [null, manifest({ name: 'Bobby' }), manifest({ style: 'bachata' }), manifest({ skin: '2.1.0' }),
    manifest({ languages: { en: {} } }), manifest({ code: 'OTHERCODE' }), manifest({ languages: undefined })]) {
    assert.equal(upToDate(BOB, stale, TARGET), false, JSON.stringify(stale));
  }
});

test('lists who is pending', () => {
  const mia = { slug: 'tangomia', code: 'TANGOMIA', name: 'Mia', style: 'mixed' };
  assert.deepEqual(pendingCreators([BOB, mia], new Map([['salsabob', manifest()]]), TARGET), [mia]);
  assert.deepEqual(pendingCreators([BOB], new Map([['salsabob', manifest()]]), { ...TARGET, skin: '2.2.0' }), [BOB]);
});

test('reads the directory and the site over HTTP: no set is not an error, a broken site is', async () => {
  const answers = { 'https://d/': [200, { creators: [BOB] }], 'https://s/creator-media/salsabob/manifest.json': [404, null] };
  const fetcher = async (url) => { const [status, body] = answers[url]; return { status, ok: status === 200, json: async () => body }; };
  assert.deepEqual(await loadDirectory('https://d/', STYLES, fetcher), [BOB]);
  assert.deepEqual([...(await loadManifests('https://s/', [BOB], fetcher))], [['salsabob', null]]);
  answers['https://s/creator-media/salsabob/manifest.json'] = [200, manifest()];
  assert.equal((await loadManifests('https://s', [BOB], fetcher)).get('salsabob').name, 'Bob');
  answers['https://s/creator-media/salsabob/manifest.json'] = [503, null];
  await assert.rejects(loadManifests('https://s', [BOB], fetcher), /answered 503/);
  answers['https://d/'] = [404, null];
  await assert.rejects(loadDirectory('https://d/', STYLES, fetcher), /no creator directory/);
});
