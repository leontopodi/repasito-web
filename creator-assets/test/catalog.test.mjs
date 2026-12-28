import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { DEFAULT_SKIN, TILES_DIR, loadSkin, songCatalog, priceCatalog, loadSongs, loadPrices, songSlug, pickTilePictures } from '../src/catalog.mjs';
import { fingerprinter } from '../src/fingerprint.mjs';

test('every dance style has three songs: one from YouTube, one from Apple Music, one local video', async () => {
  const { default: fallback, styles } = await songCatalog();
  assert.ok(styles[fallback], 'the default style exists');
  for (const [id, style] of Object.entries(styles)) {
    assert.match(id, /^[a-z]{2,20}$/);
    assert.ok(style.label, `${id} has a label`);
    assert.deepEqual(style.songs.map((song) => song.source).sort(), ['appleMusic', 'video', 'youtube'], id);
    for (const song of style.songs) assert.ok(song.title && song.artist, `${id}: title and artist`);
  }
  await assert.rejects(loadSongs('tango'), /no dance style "tango"/);
});

test('every price country has the three prices in one currency and a discount', async () => {
  const { default: fallback, countries } = await priceCatalog();
  assert.ok(countries[fallback], 'the default country exists');
  assert.ok(Object.keys(countries).length > 150);
  for (const [country, prices] of Object.entries(countries)) {
    assert.match(country, /^[A-Z]{2}$/);
    assert.match(prices.currency, /^[A-Z]{3}$/, country);
    for (const key of ['monthly', 'yearly', 'creatorFirstYear']) assert.match(prices[key], /\d/, `${country} ${key}`);
    assert.notEqual(prices.creatorFirstYear, prices.yearly, country);
    assert.ok(prices.discountPercent > 0 && prices.discountPercent < 100, country);
  }
  assert.deepEqual(await loadPrices('US'), { currency: 'USD', monthly: '$9.99', yearly: '$59.99', creatorFirstYear: '$47.99', discountPercent: 20 });
  await assert.rejects(loadPrices('ZZ'), /no prices for the country "ZZ"/);
});

test('a tile shows the song\'s own picture when there is one, else a default that stays the same', () => {
  assert.deepEqual(['Die With A Smile (Salsa)', 'Vaivén', 'BAILE INoLVIDABLE', '夜に駆ける'].map(songSlug), ['die-with-a-smile-salsa', 'vaiven', 'baile-inolvidable', '夜に駆ける']);
  const files = ['default-1.svg', 'default-2.svg', 'default-10.png', 'vaiven.webp', 'README.md', 'notes.txt'];
  const picked = pickTilePictures(['Vaivén', 'Dardos', 'REDRED', 'Amnesia'], files);
  assert.equal(picked[0], 'vaiven.webp');
  assert.equal(new Set(picked.slice(1)).size, 3, 'titles drawn together get different defaults');
  assert.ok(picked.slice(1).every((file) => file.startsWith('default-')));
  assert.deepEqual(pickTilePictures(['Vaivén', 'Dardos', 'REDRED', 'Amnesia'], files), picked);
  // More titles than defaults: pictures repeat.
  assert.equal(pickTilePictures(['A', 'B', 'C'], ['default-1.svg']).join(), 'default-1.svg,default-1.svg,default-1.svg');
  assert.throws(() => pickTilePictures(['Dardos'], ['vaiven.webp']), /at least one default/);
});

test('the repository has default tile pictures', async () => {
  assert.ok(pickTilePictures(['Dardos'], await readdir(TILES_DIR))[0].startsWith('default-'));
});

test('the mark of a set changes with its songs or prices and with nothing else', async () => {
  const mark = await fingerprinter((await loadSkin(DEFAULT_SKIN)).id);
  const songs = await loadSongs('salsa'), prices = await loadPrices('ES');
  assert.match(mark({ songs, prices }), /^[0-9a-f]{16}$/);
  assert.equal(mark({ songs, prices }), mark({ songs: structuredClone(songs), prices: structuredClone(prices) }));
  assert.notEqual(mark({ songs, prices }), mark({ songs: await loadSongs('bachata'), prices }));
  assert.notEqual(mark({ songs, prices }), mark({ songs, prices: await loadPrices('PT') }));
});
