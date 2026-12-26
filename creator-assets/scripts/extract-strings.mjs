#!/usr/bin/env node
// Copies the app's own wording for the drawn screens out of the app's string catalog.
//   node scripts/extract-strings.mjs --app <checkout of dance-app> [--skin 2.1.2]
// The app repository is private, so this runs wherever a checkout exists; the result is committed here.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toTemplate } from '../src/strings.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const { values } = parseArgs({ options: { app: { type: 'string' }, skin: { type: 'string', default: '2.1.2' } } });
if (!values.app) {
  console.error('Usage: node scripts/extract-strings.mjs --app <checkout of dance-app> [--skin <id>]');
  process.exit(2);
}

const skinDir = path.join(root, 'skins', values.skin);
const keys = JSON.parse(await readFile(path.join(skinDir, 'keys.json'), 'utf8'));
const catalog = JSON.parse(await readFile(path.join(values.app, 'RePasito/Resources/Localizable.xcstrings'), 'utf8'));
const source = catalog.sourceLanguage;

const languages = new Set([source]);
for (const entry of Object.values(catalog.strings)) for (const language of Object.keys(entry.localizations ?? {})) languages.add(language);

const problems = [];
const out = Object.fromEntries([...languages].map((language) => [language, {}]));
for (const [id, key] of Object.entries(keys)) {
  const entry = catalog.strings[key];
  if (!entry) { problems.push(`${id}: the app has no string "${key}"`); continue; }
  for (const language of languages) {
    const unit = entry.localizations?.[language]?.stringUnit;
    if (language === source && !unit) { out[language][id] = toTemplate(key); continue; }
    if (!unit) { problems.push(`${id}: no plain ${language} wording for "${key}" (missing, or a plural form this tool does not read)`); continue; }
    if (unit.state !== 'translated') problems.push(`${id}: ${language} wording for "${key}" is marked ${unit.state}`);
    out[language][id] = toTemplate(unit.value);
  }
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}

await mkdir(path.join(skinDir, 'strings'), { recursive: true });
for (const [language, strings] of Object.entries(out)) {
  await writeFile(path.join(skinDir, 'strings', `${language.toLowerCase()}.json`), `${JSON.stringify(strings, null, 2)}\n`);
}
console.log(`Wrote ${Object.keys(keys).length} strings in ${languages.size} languages to skins/${values.skin}/strings/: ${[...languages].map((l) => l.toLowerCase()).sort().join(', ')}`);
