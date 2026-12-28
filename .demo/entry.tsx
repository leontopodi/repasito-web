import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import '../src/creators/console.css';
import AdminApp from '../src/creators/ui/AdminApp';
import CreatorApp from '../src/creators/ui/CreatorApp';
import { CREATORS } from '../src/creators/config';
import { CREATOR_COPY } from '../src/creators/i18n';
import { LOCALES, type LocaleSlug } from '../src/i18n/locales';

declare const ICON_URL: string;
type View = 'creator' | 'admin';

function remembered<T extends string>(key: string, fallback: T, allowed: readonly string[]): T {
  try {
    const value = window.sessionStorage.getItem(key);
    return value && allowed.includes(value) ? (value as T) : fallback;
  } catch {
    return fallback;
  }
}

function remember(key: string, value: string): void {
  try { window.sessionStorage.setItem(key, value); } catch { /* the choice simply does not persist */ }
}

function Demo() {
  const [view, setView] = useState<View>(() => remembered('demo.view', 'creator', ['creator', 'admin']));
  const [locale, setLocale] = useState<LocaleSlug>(() => remembered('demo.locale', 'en', LOCALES.map((l) => l.slug)));
  useEffect(() => remember('demo.view', view), [view]);
  useEffect(() => remember('demo.locale', locale), [locale]);
  const def = LOCALES.find((l) => l.slug === locale) ?? LOCALES[0];
  const shell = { config: CREATORS, htmlLang: def.htmlLang, iconUrl: ICON_URL, basePath: '' };
  return (
    <>
      <div class="demo-bar">
        <span class="demo-tag">Sample data</span>
        <div class="demo-tabs" role="group" aria-label="Page">
          <button type="button" aria-pressed={view === 'creator'} onClick={() => setView('creator')}>Creator page</button>
          <button type="button" aria-pressed={view === 'admin'} onClick={() => setView('admin')}>Admin page</button>
        </div>
        {view === 'creator' && (
          <label class="demo-lang">
            <span class="cx-hidden">Language</span>
            <select value={locale} onChange={(event) => setLocale(event.currentTarget.value as LocaleSlug)}>
              {LOCALES.map((l) => <option value={l.slug} key={l.slug}>{l.nativeName}</option>)}
            </select>
          </label>
        )}
      </div>
      {view === 'creator'
        ? <CreatorApp key={locale} {...shell} copy={CREATOR_COPY[locale]} pagePath="#creator-page" />
        : <AdminApp {...shell} creatorCopy={CREATOR_COPY.en} pagePath="#/" creatorsPath="/creators/" />}
    </>
  );
}

render(<Demo />, document.getElementById('app')!);
