# repasito-web

Marketing website for RePasito, served at https://repasito.app from GitHub Pages.

Static [Astro](https://astro.build) site with one page per App Store listing: 11 languages, with Spanish split into Latin America (`/es/`) and Spain (`/es-es/`). It sets no cookies and stores nothing in the browser. Visits are counted with Cloudflare Web Analytics, which is cookieless.

## Develop

```sh
npm ci
npm run dev       # http://localhost:4321
npm test          # unit tests (store links, platform routing, screenshot files, privacy policy translations)
npm run check     # type check
npm run build     # static output in dist/
```

## Configuration

Deployment values are environment variables (`.env.example`). In CI they come from
`.github/workflows/deploy.yml` and the repository's **Actions variables**:

| Variable | Source | Effect |
| --- | --- | --- |
| `SITE_URL`, `BASE_PATH` | `deploy.yml` | Canonical URLs, hreflang, sitemap |
| `APPLE_PROVIDER_TOKEN` | Actions variable (default in `src/config/site.ts`) | `pt` for App Store campaign links |
| `CF_BEACON_TOKEN` | Actions variable (default in `src/config/site.ts`) | Cloudflare Web Analytics (cookieless page views, referrers, countries) |
| `GA_MEASUREMENT_ID` | Actions variable | Loads GA4 (sets cookies, which needs a consent banner; leave unset) |
| `FIREBASE_API_KEY` | Actions variable | The Firebase web key. Without it the site is built without the creator and admin pages |
| `PLAY_ENABLED` | Actions variable, default `true` | Shows the Google Play badge and Android copy |

To change the domain, set it under **Settings → Pages → Custom domain** and in `deploy.yml`.

## Tracked links

Every store badge carries a campaign:

- **App Store:** `pt=128847862&ct=web_<placement>`. Reported in App Store Connect → Analytics → Acquisition → Campaigns. Safari visits also show up as *Web Referrer: repasito.app*.
- **Google Play:** `referrer=utm_source=…&utm_campaign=web_<placement>`. Reported in Play Console acquisition reports and in Firebase as the `first_open` campaign.

Visitors who arrive through a tracked link (`?c=<token>` or `utm_campaign`) keep that token on the store badges.

`/get/?c=<token>` is the link to use off-site, e.g. in social bios. It sends iPhone and iPad visitors to the App Store and Android visitors to Google Play, and shows both badges on desktop.

Channels are registered in `src/config/campaigns.ts`. To print every link:

```sh
npm run links          # readable list
npm run links -- --csv # spreadsheet
```

Token convention: `<channel>_<placement>`, lowercase, at most 40 characters (Apple's limit), e.g. `ig_bio` or `cr_ana` for a creator.

## App Store screenshots

Each home page shows that language's App Store screenshots below the hero: five across on wide screens, a strip that scrolls sideways on narrow ones.

The WebP files in `public/screens/<set>/` are generated from the store originals. After the store screenshots change:

```sh
npm run screenshots -- "<path to the folder of store originals, e.g. v231-function-set>"
```

The captions printed on the screenshots are the `screens` strings of each language in `src/i18n/locales/`; they are the images' alt text and their captions in the structured data. Panels, widths and file paths are defined in `src/config/screenshots.ts`, and each locale names its set in `src/i18n/locales.ts`.

## Search engines and AI agents

- `robots.txt` allows every crawler, including AI search, AI assistants and AI training crawlers, and says so in a `Content-Signal` line. `/get/` is crawlable so its `noindex` can be seen.
- `/llms.txt` is a plain-language summary of the app with the store links, generated from the English copy. Its store links use the campaign `llms_txt`, so installs that start there are visible in App Store Connect and Play Console.
- Every page carries JSON-LD: Organization, founder, WebSite, WebPage and, on the home pages, MobileApplication (one free offer per store, feature list, captioned screenshots, store listings in `sameAs`) and FAQPage.
- Store links have accessible names with the product and platform, e.g. "Download on the App Store: RePasito (iPhone)".
- Google Search Console has the property `https://repasito.app/`, verified by `public/googlebc2201f44e4bc777.html` (the file must stay), with `sitemap-index.xml` submitted.
- After each deploy, `scripts/indexnow.mjs` submits the sitemap URLs to IndexNow (Bing, Yandex, Naver, Seznam, Yep). The key is the 32-character `.txt` file in `public/`.
- The sitemap's `lastmod` and each page's `dateModified` are the date of the commit being built.
- Share images: `npm run og` renders one 1200×630 image per language into `public/og/` with the localized headline. Run it after changing a hero title; it needs Chrome plus Inter and Noto Sans CJK fonts.
- Colours: `src/styles/global.css` (site) and `src/creators/console.css` (creator pages) hold the app's palette since 2.3.0: cream page, jade for what you press, gold for the section you repeat. The dancer on its dark stage is the app's launch screen.

## Content

- Copy: `src/i18n/locales/<locale>.ts`. The `Dict` type makes the compiler reject a locale with a missing key.
  Each language is written in the voice of its App Store listing, not translated from English: informal address (du, tu, ty, ты) and dancers' own words (Achter, ósemka, 8 tiempos, восьмёрка, 8カウント). `meta.storeName` is the app name exactly as on that store listing.
- Japanese and Chinese headings are split into phrases at build time (BudouX) so they never wrap mid-word.
- Privacy policy: one HTML file per language in `src/content/privacy/`, served at `/privacy/` and `/<locale>/privacy/`. `en.html` is the authoritative text; the others are translations and say so in a note at the top. When the English policy changes, update its `<time datetime>` and every translation: a test fails while a translation's date, sections or links differ from the English file.
- Support page: `src/components/SupportPage.astro`, served at `/support/` and `/<locale>/support/`, with its copy under `support` in each locale file. The apps' Support links and the store listings' support URLs point to it.
- Store badges: CI downloads the official localized artwork (`npm run badges`). If a download fails, the badge falls back to a text button.
- Icons come from the app's asset catalog (`dance-app/RePasito/Resources/Assets.xcassets`).

## Invites

`/i/?c=RP-7K2M9` and each localized `/<locale>/i/` show the invitation, a copyable code,
tracked store buttons, and installation instructions. With a creator's code (`/i/?c=SALSABOB`)
the same page shows the follower deal and three steps instead; see *Creator pages*. Invalid or
absent codes show only the heading and store buttons. Switching languages keeps the validated invite and public media
fields (`c`, `src`, `id`, and an optional `s`/`e` pair in milliseconds).

Invite buttons always use campaign `invite`, a creator's page `cr_<code>`; the `c` value here is
a code, never an acquisition campaign. Google Play's nested, encoded `referrer` includes the validated link
fields alongside its UTM fields. App Store links carry no code or media fields: iOS users
must reopen the friend's link after installing or enter the code in View plans. The page
loads no page-view analytics and sends no referrer header, so codes and media identifiers
do not become analytics page URLs. Nothing is stored in the browser.

Terms for the invite program are at `/terms/#invites` and the corresponding localized
routes. Their copy and landing-page copy live in `src/i18n/referrals.ts`. The privacy data
list is updated in all policy translations.

Association output:

- `/.well-known/apple-app-site-association` is prerendered from the production iOS app ID
  in `src/config/apple-app-site-association.json`. The endpoint uses a static path parameter
  because Astro ignores source folders whose names start with a dot. Page URLs still use
  directory output; `trailingSlash: ignore` allows the required extensionless endpoint.
- `/.well-known/assetlinks.json` uses only the production Play app-signing certificate,
  not the upload or debug certificate. Android 15+ dynamic rules restrict it to `/i/`;
  earlier Android versions also need `/i/` restricted in the app's manifest.

Before launch, check both exact HTTPS URLs on the deployed custom domain: they must return
200 without redirects, JSON bodies, and `Content-Type: application/json`. Static build files
cannot configure GitHub Pages response headers; Astro preview serves extensionless AASA
without a JSON content type. Confirm the production host's behavior and, if needed, arrange
a JSON response-header rule at the serving layer. Domain association and store install
handoff need validation with the signed apps after an authorized deployment. A local
website build does not establish that those production associations are active.

## Creator pages

Two signed-in pages for the creator program, plus an invite page for creators' followers. The signed-in pages are off unless the build is configured for them, so the default build contains none of their routes.

| Page | Who | What |
| --- | --- | --- |
| `/creators/` (all languages) | Creators | Sign in with an emailed link, then see their code, their money, and month by month what they earned, their videos with RePasito, new subscribers and countries. Under "Show your followers where to enter it" are their own screenshots and screen recording. Only an email set up on the admin page gets a link; the page says the same for every email |
| `/creators/demo/` (all languages) | Creators without a code yet | The same page with invented numbers, behind a demo login of their own (made on `/admin/` or by the outreach job, sent in a message). The numbers come from the backend, because they follow the program's terms. `?user=SALSABOB` fills in the username. The pictures are drawn for the example code, as for a creator |
| `/admin/` | RePasito | Sign in with Google, then add and manage creators, record payouts, and manage the logins of the example page |
| `/i/?c=<code>` (all languages) | Followers | The link for a creator's bio: the deal, then install, add the code (read from the address), practice. Store badges carry the campaign token `cr_<code>`. The address is the one of friends' invites because the installed apps open it themselves and read the code from `c`; in a longer path (`/i/name`) they take the path for the code |

The pages are Preact apps under `src/creators/` and talk to the callables of the app repository's backend (`firebase/CREATORS.md` there). This repository, its logs and the built site are public, so they hold no creator: no list, no code, no name, no email, and no terms of the program: the numbers per subscriber and the sentence that states when money is paid come from the backend after sign-in, in the page's language. A creator's screenshots and recordings are drawn by `creator-assets/` (its own README), stored in the backend, and shown to that creator after sign-in. No other page loads their scripts. They are never indexed and load no analytics.

| Variable | Effect |
| --- | --- |
| `PUBLIC_CREATORS_ENABLED=true` | Builds `/creators/` and `/admin/`. Needs the four `PUBLIC_FIREBASE_*` values |
| `PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY` | App Check for these pages |
| `PUBLIC_FIREBASE_EMULATORS=true` | Local work against the Firebase emulators |
| `PUBLIC_CREATORS_DEMO=true` | Sample data and a stand-in sign-in, no backend. The build refuses this together with a Firebase configuration |

The deploy workflow sets them for the live site. The Firebase web key is the repository variable `FIREBASE_API_KEY`; without it the site is built without these pages.

```sh
npm run dev:demo   # all three pages with sample data: /creators/ (any email; bob@example.com is a creator), /creators/demo/ (any code, password "demo") and /admin/
```

