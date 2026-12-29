# Creator assets

Draws the screenshots and the screen recording a creator shows their followers: where to enter the creator's code in RePasito, with that creator's code and name on screen. Nothing is captured from a phone. The screens are redrawn here from the app's own layout, colours and wording, and rendered with headless Chrome and ffmpeg on any Linux or Mac.

## Private by design

This repository, its workflow logs and the site are public. A creator's code and name are not, and neither are their pictures:

- The backend holds the list of creators and gives it to the **Creator assets** workflow on `main` alone. The workflow proves itself with GitHub's identity token (`id-token: write`), so there is no secret to keep or renew.
- Drawn sets go to the backend and stay nowhere here: no release, no artifact, no page of the site. A creator sees their own on their creator page after sign-in.
- The workflow prints numbers and never a code or a name, takes no inputs (GitHub shows those to everyone), and blanks both out of error messages. Keep it that way.
- Example codes in this repository are invented: SALSABOB, TANGOMIA. Never write a real creator's code or name into a file, a commit message or a pull request.

## Run it

The **Creator assets** workflow draws the set of every creator, and of every login to the example page, whose stored set is missing or out of date, up to 40 per run. It is started:

- by the backend, when a creator or an example login is added, or when a creator's name, state or a setting changes. This uses the backend's `CREATOR_SITE_TOKEN` (see `firebase/CREATORS.md` in the app repository);
- by a merge to `main` that changes `art/`, `data/`, `skins/` or `src/`;
- by hand: `gh workflow run creator-assets.yml -R leontopodi/repasito-web`.

There is no timer. If the backend's start is ever refused (its GitHub token expired or was revoked), sets stay as they are until the next start: run the workflow by hand to catch up, and renew the token.

A set is on the creator's page as soon as it is drawn, which takes about a minute and a half per creator.

Each creator has three settings, kept on the creator record in the backend:

| Setting | Decides | Values |
| --- | --- | --- |
| `style` | the three songs on the home screen | a style in `data/songs.json` |
| `language` | the language of the app on screen | a language in `skins/<app version>/strings/` |
| `priceCountry` | the prices and the currency on the plans screen | a country in `data/prices.json` |

When a creator is added, the backend fills settings the admin left on "Automatic" from the creator database, by Instagram handle. The admin can change them on the admin page and the creator on their own page. A value this generator does not know is drawn as the default (`mixed`, `en`, `US`).

A set is out of date when the creator's name or a setting changed, or when what it is drawn from changed in this repository: the skin, a picture in `art/`, the style's songs or the country's prices. Each set carries a mark of all that (`drawnFrom`); the workflow compares it. So after you replace a picture or a song and merge, every affected set is redrawn by the run that merge starts.

Locally (needs Node 22, Google Chrome and ffmpeg):

```sh
cd creator-assets && npm ci
npm run render -- --code SALSABOB --name Bob --style salsa --lang es --country ES --out out
```

From the repository root the same command is `npm run creator-assets -- --code …`. `--help` lists the options. `CHROME_PATH` and `FFMPEG_PATH` point at other binaries. With `--out ../public/creator-media` the set shows up in `npm run dev:demo`.

## What comes out

```
out/salsabob/
  manifest.json                 code, name, style, price country, skin, app version, drawnFrom, every file with its size
  2.3.0/<language>/
    01-home.jpg … 04-deal.jpg   one screenshot per step, with a numbered label and an arrow
    01-home-clean.jpg …         the same without anything drawn over
    flow.mp4, flow-clean.mp4    the recording, 1206 × 2622, 30 fps, no sound
```

The steps: the home screen with three songs, the plans screen, the code typed in, the plans screen with the creator's deal. No purchase is shown.

The same input gives the same pictures: everything on screen is a function of the input and of the time in the clip.

## What is where

| Path | Holds |
| --- | --- |
| `skins/<app version>/` | One look of the app: `skin.json` (size, steps), the drawn page (`index.html`, `skin.css`, `screens.js`), the clip (`timeline.js`), the labels and arrows (`callouts.js`), `keys.json` and `strings/` |
| `data/songs.json` | Three songs per dance style: real titles and artists, one per source |
| `data/prices.json` | Per App Store country: monthly, yearly and the creator deal's first-year price as Apple writes them, the currency, and the rounded discount the app shows |
| `art/tiles/` | The pictures on the home screen's video tiles: plain files, used as they are (see `art/README.md`) |
| `src/` | The renderer: input checks, local file server, browser, video writer; `sync.mjs` reaches the backend and finds whose set is missing or out of date; `fingerprint.mjs` makes the `drawnFrom` mark |
| `scripts/extract-strings.mjs` | Copies the app's wording into a skin |
| `scripts/build-prices.py` | Builds `data/prices.json` |
| `test/` | `npm test` |

Nothing on screen is drawn by code that could be a file instead: to change a tile picture, replace its file in `art/tiles/`. The pictures are not covers and not video thumbnails. The Latin typeface is Inter, standing in for the iPhone's system font, which cannot be used here; Japanese, Korean and Chinese use Noto Sans. Icons are Lucide.

## Add or change a dance style

Edit `data/songs.json`: a style is an id (lower-case letters), a `label`, and three songs, one each from `youtube`, `appleMusic` and `video`. For a new style, also add its id to `STYLES` in the backend (`firebase/functions/src/creator-assets.js` in the app repository); the pages take their list from `songs.json`. A song gets its own tile picture when `art/tiles/` has a file named after its title.

## When prices change

`data/prices.json` is built from two of Apple's own sources: the app's public App Store page of each country (monthly and yearly, as Apple writes them) and the pricing tool's applied plan for the creator product (the first-year price), which lives with the private app repository's evidence. A country is kept only when both give the same yearly price.

```sh
pip install pycountry
python3 scripts/build-prices.py --plan <section-3.1-apply-plan.csv>
```

Run it after a price change in App Store Connect, look at the diff, commit. The sets of the countries that changed are redrawn by the next runs.

## After an app release that changes these screens

The plans screen, the code popup, Settings or the Library changed: the assets must change with them.

1. Copy the newest skin folder to `skins/<new version>/` and set `id` and `appVersion` in `skin.json`.
2. Redraw what changed in `screens.js` and `skin.css` from the app's SwiftUI sources (the header of `screens.js` names them). Adjust `timeline.js` if the flow has other steps.
3. Refresh the wording from a checkout of the app at the release tag: `npm run strings -- --app <path to dance-app> --skin <new version>`. The app repository is private, so this runs wherever a checkout exists; commit the result.
4. Set `DEFAULT_SKIN` in `src/catalog.mjs`, run `npm test`, render one language and look at it.
5. Merge. The run it starts redraws every creator, because their sets carry the old skin.

**2.2.0, prepared on 27 Dec 2026, default since 28 Dec 2026.** `skins/2.2.0/` is drawn from the app's `main` at `13043803`, the code of the App Store build 91. It became the default on the day Apple approved 2.2.0, together with the release and the App Store free week on Yearly, because the 2.2.0 pictures show "7 DAYS FREE" and "Try 7 days free". To draw an older set, add `--skin 2.1.2` to the render command.

The 2.2.0 flow has four steps instead of five: Library's "Try Pro free" pill, the plans with "Have a code?", the code, the plans with the creator's deal (free week, then the first-year price). Settings is no longer on the way, because 2.2.0 puts the pill on the Library. Monthly equivalents ("CHF 6.17/mo") are worked out from the written prices by `src/money.mjs`.

**2.3.0, the new look, default from the day 2.3.0 is live on the App Store.** `skins/2.3.0/` is drawn from the app's `main` at `7476db3d`. Same four steps and the same wording as 2.2.0; cream page, jade buttons, gold for what is chosen, the light keyboard, and dark labels and arrows, which show on cream. The jade buttons' slow light is drawn too (`liquid.js`, 15 steps a second as in the app), so the clip has no still stretches any more and takes about 1.7 times as long to draw.

## Limits

- Prices are the App Store's (iPhone). Google Play's can differ by a little.
- Prices are written as Apple's web page of the country writes them, in the country's main language.
- The keyboard is a plain QWERTY in every language.
- A set has one language and is about 6 MB. The backend refuses one over 24 MB.
