// Stand-in pictures for video tiles, in the app's own style. Not covers and not video thumbnails:
// the generator ships no third-party artwork.

const PALETTES = [
  ['#7A1F3D', '#E0527A', '#F7B267'],
  ['#12355B', '#2F7CF6', '#7CE0D3'],
  ['#3B1F6B', '#8F5BF0', '#F29CC8'],
  ['#0C4A3A', '#1CBB86', '#E9D36B'],
];

/** A small deterministic number from a title, so a song keeps its picture between runs. */
function seedOf(text) {
  let hash = 2166136261;
  for (const char of text) hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
  return hash >>> 0;
}

export function tileArt(index, title) {
  const seed = seedOf(title);
  const [deep, mid, light] = PALETTES[(index + seed) % PALETTES.length];
  const id = `art-${index}`;
  // A row of sound bars: the app's waveform, used here as the picture's subject.
  const bars = Array.from({ length: 23 }, (_, bar) => {
    const wave = Math.sin((bar + (seed % 7)) * 0.9) * 0.5 + Math.sin((bar * 1.7 + (seed % 11)) * 0.6) * 0.5;
    const height = 12 + Math.round(Math.abs(wave) * 46);
    return `<rect x="${12 + bar * 6.7}" y="${62 - height / 2}" width="3.6" height="${height}" rx="1.8" fill="#fff" opacity="${(0.55 + 0.4 * Math.abs(wave)).toFixed(2)}"/>`;
  }).join('');
  return `<svg class="art" viewBox="0 0 175 104" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="${id}-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${deep}"/><stop offset="1" stop-color="${mid}"/></linearGradient>
      <radialGradient id="${id}-r" cx="0.82" cy="0.12" r="0.75"><stop offset="0" stop-color="${light}" stop-opacity="0.85"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="175" height="104" fill="url(#${id}-g)"/><rect width="175" height="104" fill="url(#${id}-r)"/>${bars}
  </svg>`;
}
