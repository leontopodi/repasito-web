# Creator assets

Draws the screenshots and the screen recording a creator shows their followers: where to enter the creator's code in RePasito, with that creator's code and name on screen. Nothing is captured from a phone. The screens are redrawn here from the app's own layout, colours and wording, and rendered with headless Chrome and ffmpeg on any Linux or Mac.

## Run it

It runs by itself. Every hour the **Creator assets** workflow reads the backend's public creator directory (code, name, dance style) and draws the set of every creator whose set on the site is missing, or was drawn for another name, style or app look. A new creator's set is on their creator page within about an hour and a half.

To draw one creator now, in the cloud (any agent with `gh`; about 10 minutes for all languages):

```sh
gh workflow run creator-assets.yml -R leontopodi/repasito-web -f code=SALSABOB -f name=Bob -f style=salsa
```

Without `code` the same command draws whatever is missing, as the hourly run does.

Either way the workflow stores each set with the `creator-assets` release as `<code>.tar` and starts the site deploy, which serves it under `https://repasito.app/creator-media/<code>/`. The creator sees it on their creator page under "Show your followers".

Locally (needs Node 22, Google Chrome and ffmpeg):

```sh
cd creator-assets && npm ci
npm run render -- --code SALSABOB --name Bob --style salsa --lang en,es --out out
```

From the repository root the same command is `npm run creator-assets -- --code …`. `--help` lists the options. `CHROME_PATH` and `FFMPEG_PATH` point at other binaries. `node bin/sync.mjs --directory <url> --site https://repasito.app --plan` prints who is pending.

## What comes out

```
out/salsabob/
  manifest.json                 code, name, style, skin, app version, every file with its size
  2.1.2/<language>/
    01-home.jpg … 05-deal.jpg   one screenshot per step, with a numbered label and an arrow
    01-home-clean.jpg …         the same without anything drawn over
    flow.mp4, flow-clean.mp4    the recording, 1206 × 2622, 30 fps, no sound
```

The steps: the home screen with three songs, Settings, the plans screen, the code typed in, the plans screen with the creator's deal. No purchase is shown.

The same input gives the same pictures: everything on screen is a function of the input and of the time in the clip.

## What is where

| Path | Holds |
| --- | --- |
| `skins/<app version>/` | One look of the app: `skin.json` (prices, discount, steps), the drawn page (`index.html`, `skin.css`, `screens.js`), the clip (`timeline.js`), the labels and arrows (`callouts.js`), `keys.json` and `strings/` |
| `data/songs.json` | Three songs per dance style: real titles and artists, one per source |
| `src/` | The renderer: input checks, local file server, browser, video writer; `sync.mjs` finds whose set is missing |
| `scripts/extract-strings.mjs` | Copies the app's wording into a skin |
| `test/` | `npm test` |

Song tiles show drawn pictures, not covers and not video thumbnails. The Latin typeface is Inter, standing in for the iPhone's system font, which cannot be used here; Japanese, Korean and Chinese use Noto Sans. Icons are Lucide.

## After an app release that changes these screens

The plans screen, the code popup, Settings or the Library changed: the assets must change with them.

1. Copy the newest skin folder to `skins/<new version>/` and set `id` and `appVersion` in `skin.json`.
2. Redraw what changed in `screens.js` and `skin.css` from the app's SwiftUI sources (the header of `screens.js` names them). Adjust `timeline.js` if the flow has other steps.
3. Refresh the wording from a checkout of the app at the release tag: `npm run strings -- --app <path to dance-app> --skin <new version>`. The app repository is private, so this runs wherever a checkout exists; commit the result.
4. Set `DEFAULT_SKIN` in `src/catalog.mjs`, run `npm test`, render one language and look at it.
5. Merge. The next hourly run redraws every creator in the directory, four per run, because their sets carry the old skin.

## Limits

- Prices are shown in US dollars in every language.
- The keyboard is a plain QWERTY in every language.
- The site holds every creator's set; GitHub Pages allows about 1 GB in total. A full set is about 75 MB.
