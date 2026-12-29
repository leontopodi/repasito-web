// Markup of the drawn screens. Layout follows the app's SwiftUI sources at main 7476db3d (TestFlight 96, 2.3.0):
// LibraryView, LibrarySubscriptionViews (LibraryProPill), PaywallView, PaywallComparison, PaywallPlanRow, LiquidSurface,
// MediaSetupSpeedGauge, ReceiveReferralView (ReferralCodePopup).
// The flow a follower takes: Library's "Try Pro free" pill, the plans, "Have a code?", the code, the creator's deal.
import { fill } from '/src/strings.mjs';
import { dividePrice } from '/src/money.mjs';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (value) => String(value).replace(/[&<>"']/g, (char) => ESCAPES[char]);

/** The app's own source icons (LibrarySourceGlyph): the shapes of SF Symbols play.rectangle.fill and video, and Apple's
    published Apple Music icon in the app's gold (docs/design/media-source-assets.md in the app repository). */
const SOURCE_ICON = {
  youtube: '<span class="icon"><svg aria-hidden="true" viewBox="0 0 77 77" fill="currentColor"><path fill-rule="evenodd" d="M10 8.5H67a10 10 0 0 1 10 10V58.5a10 10 0 0 1-10 10H10a10 10 0 0 1-10-10V18.5a10 10 0 0 1 10-10ZM29 28.1V48.7a3 3 0 0 0 4.5 2.6L51.3 41a3 3 0 0 0 0-5.2L33.5 25.5a3 3 0 0 0-4.5 2.6Z"/></svg></span>',
  video: '<span class="icon"><svg aria-hidden="true" viewBox="0 0 77 77" fill="none" stroke="currentColor" stroke-width="5.3" stroke-linejoin="round"><rect x="2.7" y="15.4" width="50.8" height="46.1" rx="9"/><path d="M53.5 34 L68.6 21.3 Q74.2 17.2 74.2 23.6 V53.3 Q74.2 59.7 68.6 55.6 L53.5 43"/></svg></span>',
  appleMusic: '<img class="icon" src="/skins/2.3.0/apple-music.png" alt="">',
};
/** Letter rows of the iPhone keyboard in the app's language (the Simulator shows QWERTZ for German, AZERTY for French). */
const KEY_ROWS = {
  de: ['QWERTZUIOPÜ', 'ASDFGHJKLÖÄ', 'YXCVBNM'],
  fr: ['AZERTYUIOP', 'QSDFGHJKLM', 'WXCVBN'],
  default: ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'],
};
/** The app writes a discount as "%lld%%" in every language: "20%", never "20 %". */
const percent = (value) => `${value}%`;
/** The app's Speed dial (MediaSetupSpeedGauge) on the 24 pt grid: an arc over the top and a needle. */
const SPEED_GAUGE = '<span class="icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.34 19A10 10 0 1 1 20.66 19"/><path d="M12 14L16 10"/></svg></span>';

export function renderApp(input, icon) {
  const s = input.strings;
  return `
<div class="phone" id="phone" data-deal="before" data-variant="${esc(input.variant)}">
  <div class="backdrop"></div>
  <section class="screen" id="library">${library(input, icon)}</section>
  ${bar(s, icon)}
  <section class="screen cover" id="plans"><div class="backdrop"></div>${plans(input, icon)}</section>
  <div class="dim" id="dim"></div>
  ${popups(input)}
  ${keyboard(icon, input.lang)}
  ${statusBar()}
  <div class="overlay" id="overlay"><svg class="arrows" id="arrows"></svg><div class="callout" id="callout"><i></i><span></span></div><div class="tap" id="tap"></div></div>
</div>`;
}

/** The text of each step's numbered label: the app's own words for the thing to tap, and for the deal. */
export function calloutTexts(input) {
  const s = input.strings;
  return {
    home: s.tryProFree,
    plans: s.haveCode,
    code: s.apply,
    deal: fill(s.offFirstYear, percent(input.discountPercent)),
  };
}

function statusBar() {
  return `<div class="statusbar"><span>9:41</span><span class="statusbar__right">
    <svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>
    <svg width="17" height="12" viewBox="0 0 17 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M1.5 4.2a10 10 0 0 1 14 0"/><path d="M4.2 7a6.2 6.2 0 0 1 8.6 0"/><circle cx="8.5" cy="10" r="1" fill="currentColor" stroke="none"/></svg>
    <svg width="27" height="13" viewBox="0 0 27 13" fill="none"><rect x="0.5" y="0.5" width="23" height="12" rx="3.8" stroke="currentColor" opacity="0.4"/><rect x="2" y="2" width="20" height="9" rx="2.5" fill="currentColor"/><path d="M25 4.5v4a2.2 2.2 0 0 0 0-4z" fill="currentColor" opacity="0.45"/></svg>
  </span></div>`;
}

function library({ strings: s, songs }, icon) {
  // The Apple Music song comes last, so that the first label does not lie over Apple's icon.
  const ordered = [...songs].sort((a, b) => (a.source === 'appleMusic') - (b.source === 'appleMusic'));
  const tiles = ordered.map((song) => {
    const glyph = SOURCE_ICON[song.source];
    // As in the app: a video shows a picture with a small source badge; a song shows the source glyph alone.
    const picture = song.source === 'appleMusic' ? glyph : `<img class="art" src="${esc(song.picture)}" alt=""><span class="tile__badge">${glyph}</span>`;
    return `<div class="tile"><div class="tile__picture">${picture}</div><div class="tile__title">${esc(song.title)} · ${esc(song.artist)}</div></div>`;
  }).join('');
  // The pill shows once Practice has opened, which a follower who has a song in the Library has done.
  return `<div class="title-row"><h1>${esc(s.library)}</h1><span class="pill" data-target="pill">${icon('sparkle')}<span class="pill__text"><span data-fit="0.7">${esc(s.tryProFree)}</span></span></span></div>
  <div class="grid">${tiles}</div>`;
}

function bar(s, icon) {
  return `<div class="bar" id="bar">
    <div class="tabs surface"><div class="tabs__on"></div>
      <div class="tab is-on">${icon('layout-grid', 'fill')}<span>${esc(s.library)}</span></div>
      <div class="tab">${icon('settings')}<span>${esc(s.settings)}</span></div>
    </div>
    <div class="add" data-liquid>${icon('plus')}</div>
  </div>`;
}

function comparison(s, icon) {
  const no = `<span class="no">${icon('x')}</span>`;
  const yes = `<span class="yes">${icon('check')}</span>`;
  // As in the app, text that does not fit its column shrinks: headers to 60%, values to 55%.
  const head = (glyph, label, wide = '') => `<span class="cell ${wide}">${glyph}<small data-fit="0.6">${esc(label).replace(/\n/g, '<br>')}</small></span>`;
  const value = (text) => `<span data-fit="0.55">${esc(text)}</span>`;
  return `<div class="compare">
    <div class="compare__row compare__head"><span class="label"></span>${head(icon('repeat'), s.loop, 'cell--narrow')}${head(SPEED_GAUGE, s.speed)}${head(icon('video'), s.video, 'cell--wide')}${head(icon('badge'), s.removeWatermark)}</div>
    <div class="compare__row compare__free"><span class="label">${value(s.free)}</span><span class="cell cell--narrow">${no}</span><span class="cell">1×</span><span class="cell cell--wide">1080p</span><span class="cell">${no}</span></div>
    <div class="compare__row compare__pro" data-liquid><span class="label">${value(s.pro)}</span><span class="cell cell--narrow">${yes}</span><span class="cell">${value(s.speedRange)}</span><span class="cell cell--wide">${value(s.videoPro)}</span><span class="cell">${yes}</span></div>
  </div>`;
}

function plans({ strings: s, prices, code, name, lang, discountPercent }, icon) {
  const selected = `<span class="selected">${icon('check')}</span>`;
  const radio = '<span class="radio"></span>';
  const badge = `<span class="badge">${esc(s.freeWeekBadge)}</span>`;
  const equivalent = (price) => `<b class="equivalent">${esc(fill(s.monthlyEquivalent, dividePrice(price, 12)))}</b>`;
  const perYear = esc(fill(s.perYearEquivalent, '\u0000')).replace('\u0000', equivalent(prices.yearly));
  const yearly = `<div class="offer is-on" data-when="before"><span class="offer__lead">${selected}<span class="offer__name">${esc(s.yearly)}${badge}</span></span>
    <span class="offer__price"><b>${esc(prices.yearly)}</b><small>${perYear}</small></span></div>`;
  const creatorYearly = `<div class="offer is-on" data-when="after" data-target="deal"><span class="offer__lead">${selected}<span class="offer__name">${esc(s.yearly)}${badge}</span></span>
    <span class="offer__price"><span class="offer__deal"><s>${esc(prices.yearly)}</s><b>${esc(prices.creatorFirstYear)}</b></span>
    <small><s>${esc(dividePrice(prices.yearly, 12))}</s>${equivalent(prices.creatorFirstYear)}</small></span></div>`;
  const monthly = `<div class="offer"><span class="offer__lead">${radio}<span class="offer__name">${esc(s.monthly)}</span></span>
    <span class="offer__price"><b>${esc(prices.monthly)}</b><small>${esc(s.perMonth)}</small></span></div>`;
  const line = esc(fill(s.creatorLine, name, percent(discountPercent), '\u0000')).replace('\u0000', `<strong>${esc(code)}</strong>`);
  return `<div class="close">${icon('x')}</div><div class="eyebrow">${esc(s.proTitle)}</div>
  <div class="plans">
    <h1><span data-fit="0.65">${esc(s.paywallTitle)}</span></h1>
    ${comparison(s, icon)}
    <div class="offers">${yearly}${creatorYearly}${monthly}</div>
    <div class="have-code" data-when="before"><span data-target="have-code">${icon('gift')}${esc(s.haveCode)}</span></div>
    <div class="code-line" data-when="after"><i class="tick">${icon('check')}</i><span>${line}</span><em>${esc(s.change)}</em></div>
  </div>
  <div class="checkout">
    <div class="primary" data-liquid>${esc(s.tryFreeWeek)}</div>
    <div class="terms" data-when="before">${esc(fill(s.termsFreeWeek, prices.yearly))}</div>
    <div class="terms" data-when="after">${esc(fill(s.termsCreatorFreeWeek, prices.creatorFirstYear, prices.yearly))}</div>
    <div class="footer"><span>${esc(s.restore)}</span><span>${esc(s.terms)}</span><span>${esc(s.privacy)}</span></div>
  </div>`;
}

function popups({ strings: s, code, name }) {
  // The app sets the creator's name in bold inside its sentence.
  const added = esc(fill(s.codeAdded, '\u0000')).replace('\u0000', `<b>${esc(name)}</b>`);
  const spinner = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 3a9 9 0 1 0 9 9" opacity="0.9"/></svg>';
  return `<div class="popup" id="popup-entry"><div class="card">
      <h2>${esc(s.addCode)}</h2><p>${esc(s.addCodeBody)}</p>
      <div class="field"><label>${esc(s.code)}</label><div class="field__box" data-target="code"><span id="typed"></span><span class="caret"></span><span class="placeholder" id="placeholder">${esc(s.code)}</span></div></div>
      <div class="primary" data-liquid id="apply" data-target="apply">${esc(s.apply)}</div><div class="spinner" id="spinner">${spinner}</div>
      <div class="text-button">${esc(s.cancel)}</div>
    </div></div>
  <div class="popup" id="popup-done"><div class="card">
      <div class="added"><span>${added}</span><strong>${esc(code)}</strong></div>
      <div class="primary" data-liquid data-target="done">${esc(s.done)}</div>
    </div></div>`;
}

function keyboard(icon, lang) {
  const rows = KEY_ROWS[lang] ?? KEY_ROWS.default;
  const letters = (row) => [...row].map((letter) => `<span class="key" data-key="${letter}">${letter}</span>`).join('');
  return `<div class="keyboard" id="keyboard">
    <div class="suggestions"><span></span><span></span></div>
    <div class="keys">${letters(rows[0])}</div>
    <div class="keys">${letters(rows[1])}</div>
    <div class="keys"><span class="key key--wide key--shift">${icon('arrow-big-up', 'fill')}</span>${letters(rows[2])}<span class="key key--wide key--delete">${icon('delete')}</span></div>
    <div class="keys keys--bottom"><span class="key key--mode">123</span><span class="key key--space"></span><span class="key key--go">${icon('arrow-right')}</span></div>
    <div class="keyboard__extras">${icon('smile')}${icon('mic')}</div>
  </div>`;
}
