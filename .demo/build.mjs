import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const out = '/home/claude/demo-artifact';
const icon = `data:image/webp;base64,${readFileSync('public/img/app-icon.webp').toString('base64')}`;
await build({
  entryPoints: ['.demo/entry.tsx'], bundle: true, format: 'iife', outfile: `${out}/app.js`, jsx: 'automatic', jsxImportSource: 'preact',
  define: { 'import.meta.env': JSON.stringify({ PUBLIC_CREATORS_DEMO: 'true', PUBLIC_CREATOR_LINKS_ENABLED: 'true', BASE_URL: '/' }), ICON_URL: JSON.stringify(icon) },
  plugins: [{ name: 'demo', setup(b) {
    b.onResolve({ filter: /^\.\/firebase$/ }, () => ({ path: new URL('./firebase-stub.ts', import.meta.url).pathname }));
    // The font comes from the CDN stylesheet in index.html.
    b.onResolve({ filter: /^@fontsource-variable\/archivo\/wdth\.css$/ }, () => ({ path: 'font', namespace: 'empty' }));
    b.onLoad({ filter: /.*/, namespace: 'empty' }, () => ({ contents: '', loader: 'css' }));
  } }],
  logLevel: 'warning',
});
writeFileSync(`${out}/index.html`, `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>RePasito creator pages (demo)</title>
<meta name="claude:search" content="Clickable demo of the RePasito creator page and admin page with sample data. Sign in with any email on the creator page (bob@example.com is a creator) or with the Google button on the admin page, then browse codes, follower numbers, earnings, adding a creator and recording a payout. A light dashboard with mint accents; nothing is saved or sent.">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource-variable/archivo@5.3.0/wdth.css">
<link rel="stylesheet" href="app.css">
<style>
.demo-bar{position:sticky;top:0;z-index:20;display:flex;flex-wrap:wrap;align-items:center;gap:.5rem .75rem;padding:.5rem .75rem;background:#0e1211;color:#fff;font-size:.8125rem}
.demo-tag{font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#2bd9a0}
.demo-tabs{display:flex;gap:.25rem;background:rgb(255 255 255/.1);border-radius:.6rem;padding:.2rem}
.demo-tabs button{min-height:2.25rem;padding:0 .75rem;border:0;border-radius:.45rem;background:transparent;color:#fff;font-weight:650}
.demo-tabs button[aria-pressed=true]{background:#fff;color:#0e1211}
.demo-lang select{min-height:2.25rem;border-radius:.45rem;border:1px solid rgb(255 255 255/.3);background:#0e1211;color:#fff;padding:0 .5rem}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
</style>
</head>
<body>
<div id="app"></div>
<script src="app.js"></script>
</body>
</html>
`);
