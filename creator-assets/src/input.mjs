// Reads and checks what one run is asked to draw.
import { parseArgs } from 'node:util';
import path from 'node:path';

/** The same rule as the backend and the admin form: 4 to 16 capitals and digits. */
const CODE = /^[A-Z0-9]{4,16}$/;
const VARIANTS = ['arrows', 'clean'];
const STILL_FORMATS = ['jpg', 'png'];

export const USAGE = `Usage: creator-assets --code <CODE> --name <name> --style <style> [options]

  --code     The creator's code, e.g. SALSABOB
  --name     The creator's name as the app shows it, e.g. Bob
  --style    Dance style for the songs on the home screen: bachata, salsa, mixed
  --lang     Languages, comma-separated, or "all" (default: all)
  --out      Output folder (default: out)
  --skin     App look to draw (default: the newest)
  --variant  arrows, clean, or both (default: both)
  --stills   Screenshot format: jpg or png (default: jpg)
  --no-video Screenshots only`;

export class UsageError extends Error {}

const list = (value) => value.split(',').map((item) => item.trim().toLowerCase()).filter(Boolean);

export function parseInput(argv, { languages, styles, defaultSkin }) {
  const { values } = parseArgs({
    args: argv,
    options: {
      code: { type: 'string' }, name: { type: 'string' }, style: { type: 'string' },
      lang: { type: 'string', default: 'all' }, out: { type: 'string', default: 'out' },
      skin: { type: 'string', default: defaultSkin }, variant: { type: 'string', default: 'both' },
      stills: { type: 'string', default: 'jpg' }, 'no-video': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (values.help) return { help: true };

  const code = (values.code ?? '').trim().toUpperCase();
  const name = (values.name ?? '').trim();
  if (!CODE.test(code)) throw new UsageError('--code must be 4 to 16 letters and digits.');
  if (!name || name.length > 40) throw new UsageError('--name is needed, at most 40 characters.');
  if (!styles.includes(values.style)) throw new UsageError(`--style must be one of: ${styles.join(', ')}.`);
  if (!STILL_FORMATS.includes(values.stills)) throw new UsageError(`--stills must be one of: ${STILL_FORMATS.join(', ')}.`);

  const wanted = values.lang === 'all' ? languages : list(values.lang);
  const unknown = wanted.filter((language) => !languages.includes(language));
  if (!wanted.length || unknown.length) throw new UsageError(`--lang: unknown ${unknown.join(', ') || 'value'}. Languages: ${languages.join(', ')}.`);
  const variants = values.variant === 'both' ? VARIANTS : list(values.variant);
  if (!variants.length || variants.some((variant) => !VARIANTS.includes(variant))) throw new UsageError('--variant must be arrows, clean or both.');

  return {
    code, name, style: values.style, languages: wanted, variants, skin: values.skin,
    out: path.resolve(values.out), stillFormat: values.stills, video: !values['no-video'],
  };
}
