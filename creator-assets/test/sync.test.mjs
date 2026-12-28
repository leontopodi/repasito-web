import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { anonymous, backend, parseDirectory, upToDate } from '../src/sync.mjs';

const KNOWN = { styles: ['bachata', 'salsa', 'kpop', 'mixed'], defaultStyle: 'mixed', languages: ['en', 'es', 'ja'], defaultLanguage: 'en',
  countries: ['US', 'ES', 'JP'], defaultCountry: 'US' };
const TARGET = { skin: '2.1.2', drawnFrom: (creator) => `mark-${creator.style}-${creator.priceCountry}` };
const drawn = (over = {}) => ({ name: 'Bob', style: 'salsa', priceCountry: 'ES', drawnFrom: 'mark-salsa-ES', skin: '2.1.2', languages: ['es'], ...over });
const BOB = { code: 'SALSABOB', name: 'Bob', style: 'salsa', language: 'es', priceCountry: 'ES', drawn: null };
const ENV = { ACTIONS_ID_TOKEN_REQUEST_URL: 'https://github.test/token?v=1', ACTIONS_ID_TOKEN_REQUEST_TOKEN: 'job' };

test('reads the list and skips what cannot be drawn', () => {
  assert.deepEqual(parseDirectory({ creators: [
    { code: 'tangomia', name: ' Mia ', style: 'tango', language: 'xx', priceCountry: 'ZZ' },
    { ...BOB, drawn: drawn() },
    { code: 'MINADANCE', name: 'Mina', style: 'kpop' },
    { code: 'NONAME' }, { code: 'BAD CODE', name: 'X' }, { code: 'ABC', name: 'Short' }, null, 'text',
  ] }, KNOWN), [
    { code: 'MINADANCE', name: 'Mina', style: 'kpop', language: 'en', priceCountry: 'US', drawn: null },
    { ...BOB, drawn: drawn() },
    { code: 'TANGOMIA', name: 'Mia', style: 'mixed', language: 'en', priceCountry: 'US', drawn: null },
  ]);
  assert.throws(() => parseDirectory({}, KNOWN), /no list/);
});

test('a set is up to date only when it was drawn for the same name and settings, from what is in the repository now', () => {
  assert.equal(upToDate({ ...BOB, drawn: drawn() }, TARGET), true);
  for (const stale of [null, drawn({ name: 'Bobby' }), drawn({ style: 'bachata' }), drawn({ skin: '2.1.0' }), drawn({ priceCountry: 'US' }), drawn({ languages: ['en'] }),
    drawn({ languages: ['en', 'es'] }), drawn({ languages: undefined }), drawn({ drawnFrom: 'older-mark' }), drawn({ drawnFrom: undefined })]) {
    assert.equal(upToDate({ ...BOB, drawn: stale }, TARGET), false, JSON.stringify(stale));
  }
  // A new look, or a creator who changed a setting: drawn again.
  assert.equal(upToDate({ ...BOB, drawn: drawn() }, { ...TARGET, skin: '2.2.0' }), false);
  assert.equal(upToDate({ ...BOB, language: 'ja', drawn: drawn() }, TARGET), false);
});

test('asks the backend with GitHub\'s identity token, a new one each time', async (t) => {
  const calls = [];
  let tokens = 0;
  const fetcher = async (url, { method = 'GET', headers, body }) => {
    calls.push({ url, method, authorization: headers.authorization, body: body && JSON.parse(body) });
    return { ok: true, status: 200, json: async () => (url.startsWith('https://github.test') ? { value: `token-${++tokens}` } : method === 'GET' ? { creators: [BOB] } : { files: 1 }) };
  };
  const dir = await mkdtemp(path.join(tmpdir(), 'sync-test-'));
  t.after(() => rm(dir, { recursive: true }));
  await mkdir(path.join(dir, '2.1.2/es'), { recursive: true });
  await writeFile(path.join(dir, '2.1.2/es/01-home.jpg'), 'picture');
  const store = backend('https://backend.test/', ENV, fetcher), languages = { es: { arrows: [{ file: '2.1.2/es/01-home.jpg', bytes: 7 }] } };
  assert.deepEqual(await store.creators(KNOWN), [BOB]);
  await store.store({ code: 'SALSABOB', name: 'Bob', languages, dir });
  assert.deepEqual(calls.map(({ url, method, authorization }) => [url, method, authorization]), [
    ['https://github.test/token?v=1&audience=https%3A%2F%2Frepasito.app%2Fcreator-media', 'GET', 'Bearer job'], ['https://backend.test/', 'GET', 'Bearer token-1'],
    ['https://github.test/token?v=1&audience=https%3A%2F%2Frepasito.app%2Fcreator-media', 'GET', 'Bearer job'], ['https://backend.test/', 'POST', 'Bearer token-2'],
  ]);
  assert.deepEqual(calls.at(-1).body, { code: 'SALSABOB', manifest: { code: 'SALSABOB', name: 'Bob', languages },
    files: { '2.1.2/es/01-home.jpg': Buffer.from('picture').toString('base64') } });
});

test('fails with a plain reason when it may not ask or is refused', async () => {
  assert.throws(() => backend('https://backend.test/', {}), /id-token: write/);
  const answering = (status) => async (url) => (url.startsWith('https://github.test') ? { ok: true, json: async () => ({ value: 't' }) } : { ok: false, status });
  await assert.rejects(backend('https://backend.test/', ENV, answering(401)).creators(KNOWN), /^Error: The backend answered 401\.$/);
});

test('an error names no creator', () => {
  assert.equal(anonymous('No picture in /tmp/salsabob for SALSABOB (Bob)', [BOB]), 'No picture in /tmp/… for … (…)');
  assert.equal(anonymous('The backend answered 503.', []), 'The backend answered 503.');
});
