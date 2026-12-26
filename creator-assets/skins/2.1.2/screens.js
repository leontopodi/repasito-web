// Markup of the drawn screens. Layout follows the app's SwiftUI sources at tag ios/v2.1.2-build.86:
// LibraryView, LibraryBar, SettingsView, SettingsComponents, PaywallView, SubscriptionComponents, ReceiveReferralView.
import { fill, billingQualifier, percent } from '/src/strings.mjs';
import { tileArt } from './artwork.js';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (value) => String(value).replace(/[&<>"']/g, (char) => ESCAPES[char]);

const TILE = { practice: '#17A879', videoAudio: '#2F7CF6', help: '#E8893A', invite: '#E0527A' };
/** Which glyph stands for a source. The app uses plain glyphs too, not the services' logos. */
const SOURCE_ICON = { youtube: 'square-play', video: 'video', appleMusic: 'music' };
const KEY_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

export function renderApp(input, icon) {
  const s = input.strings;
  const off = fill(s.off, percent(input.lang, input.discountPercent));
  return `
<div class="phone" id="phone" data-deal="before" data-variant="${esc(input.variant)}">
  <div class="backdrop"></div>
  <section class="screen" id="library">${library(input, icon)}</section>
  <section class="screen" id="settings">${settings(input, icon)}</section>
  ${bar(s, icon)}
  <section class="screen cover" id="plans"><div class="backdrop"></div>${plans(input, icon, off)}</section>
  <div class="dim" id="dim"></div>
  ${popups(input)}
  ${keyboard(icon)}
  ${statusBar()}
  <div class="home-indicator"></div>
  <div class="overlay" id="overlay"><svg class="arrows" id="arrows"></svg><div class="callout" id="callout"><i></i><span></span></div><div class="tap" id="tap"></div></div>
</div>`;
}

/** The text of each step's numbered label: the app's own word for the thing to tap. */
export function calloutTexts(input) {
  const s = input.strings;
  return {
    home: s.settings,
    settings: s.proTitle,
    plans: s.haveCode,
    code: s.apply,
    deal: fill(s.off, percent(input.lang, input.discountPercent)),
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
  const tiles = songs.map((song, index) => {
    const glyph = icon(SOURCE_ICON[song.source]);
    // As in the app: a video shows a picture with a small source badge; a song shows the source glyph alone.
    const picture = song.source === 'appleMusic' ? glyph : `${tileArt(index, song.title)}<span class="tile__badge">${glyph}</span>`;
    return `<div class="tile"><div class="tile__picture">${picture}</div><div class="tile__title">${esc(song.title)} · ${esc(song.artist)}</div></div>`;
  }).join('');
  return `<h1 class="large-title">${esc(s.library)}</h1><div class="grid">${tiles}</div>`;
}

function bar(s, icon) {
  return `<div class="bar" id="bar">
    <div class="tabs glass"><div class="tabs__on" id="tab-on"></div>
      <div class="tab is-on" id="tab-library">${icon('layout-grid', 'fill')}<span>${esc(s.library)}</span></div>
      <div class="tab" id="tab-settings" data-target="tab-settings">${icon('settings')}<span>${esc(s.settings)}</span></div>
    </div>
    <div class="add glass" id="add">${icon('plus')}</div>
  </div>`;
}

function row({ tile, glyph, label, sub = '', info = false, trailing }, icon) {
  return `<div class="row"><span class="row__tile" style="background:${tile}">${icon(glyph)}</span>
    <span class="row__label"><span>${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ''}</span>${info ? `<span class="row__info">${icon('info')}</span>` : ''}</span>${trailing}</div>`;
}

function settings({ strings: s, trial }, icon) {
  const chevron = `<span class="chev">${icon('chevron-right')}</span>`;
  const picker = (value) => `<span class="row__value">${value ? esc(value) : ''}<span class="chev">${icon('chevrons-up-down')}</span></span>`;
  const toggle = '<span class="switch"></span>';
  const bars = Array.from({ length: trial.days }, (_, index) => `<i class="${index < trial.day ? 'is-on' : ''}"></i>`).join('');
  return `<h1 class="large-title">${esc(s.settings)}</h1>
  <div class="settings">
    <div class="group plan" data-target="plan-card">
      <span class="plan__icon"><img src="/site/img/app-icon.webp" alt=""></span>
      <span class="plan__text"><div class="plan__title">${esc(s.proTitle)}</div><div class="plan__detail">${esc(fill(s.trialDay, trial.day, trial.days))}</div><div class="plan__bars">${bars}</div></span>
      ${chevron}
    </div>
    <div class="group" style="margin-top:18px">${row({ tile: TILE.invite, glyph: 'gift', label: s.inviteFriends, info: true, trailing: chevron }, icon)}</div>
    <div class="group-title">${esc(s.practice)}</div>
    <div class="group">
      ${row({ tile: TILE.practice, glyph: 'timer', label: s.countdown, info: true, trailing: picker(fill(s.seconds, 3)) }, icon)}
      ${row({ tile: TILE.practice, glyph: 'volume-2', label: s.countdownSounds, trailing: toggle }, icon)}
    </div>
    <div class="group-title">${esc(s.videoAudio)}</div>
    <div class="group">
      ${row({ tile: TILE.videoAudio, glyph: 'badge-check', label: s.watermark, trailing: toggle }, icon)}
      ${row({ tile: TILE.videoAudio, glyph: 'headphones', label: s.bluetooth, sub: s.askWhenConnected, info: true, trailing: picker('') }, icon)}
    </div>
    <div class="group-title">${esc(s.helpFeedback)}</div>
    <div class="group">
      ${row({ tile: TILE.help, glyph: 'rotate-ccw', label: s.replayTutorial, trailing: chevron }, icon)}
      ${row({ tile: TILE.help, glyph: 'send', label: s.sendFeedback, trailing: chevron }, icon)}
      ${row({ tile: TILE.help, glyph: 'circle-question-mark', label: s.support, trailing: `<span class="chev">${icon('arrow-up-right')}</span>` }, icon)}
    </div>
  </div>`;
}

function plans({ strings: s, prices, code, name }, icon, off) {
  const check = icon('check');
  const monthly = `<div class="offer"><span class="radio"></span><span class="offer__lead">${esc(s.monthly)}</span>
    <span class="offer__price"><b>${esc(prices.monthly)}</b><small>${esc(billingQualifier(s.perMonth, prices.monthly))}</small></span></div>`;
  const yearly = `<div class="offer is-on" data-when="before"><span class="radio is-on">${check}</span>
    <span class="offer__lead">${esc(s.yearly)}<span class="badge badge--solid">${esc(s.bestValue)}</span></span>
    <span class="offer__price"><b>${esc(prices.yearly)}</b><small>${esc(billingQualifier(s.perYear, prices.yearly))}</small></span></div>`;
  const creatorYearly = `<div class="offer is-on" data-when="after" data-target="deal"><span class="radio is-on">${check}</span>
    <span class="offer__lead">${esc(s.yearly)}<span class="badge badge--soft badge--large">${esc(off)}</span></span>
    <span class="offer__price"><b>${esc(prices.creatorFirstYear)}</b><s>${esc(prices.yearly)}</s><small>${esc(s.firstYear)}</small></span></div>`;
  return `<div class="close">${icon('x')}</div><div class="eyebrow">${esc(s.proTitle)}</div>
  <div class="plans">
    <h1>${esc(s.paywallTitle)}</h1>
    <div class="offers">${monthly}${yearly}${creatorYearly}</div>
    <div class="have-code" data-when="before"><span data-target="have-code">${icon('gift')}${esc(s.haveCode)}</span></div>
    <div class="code-line" data-when="after"><i class="dot">${check}</i><span>${esc(fill(s.codeFrom, name, code))}</span><em>${esc(s.change)}</em></div>
    <div class="features">${[s.featureLooping, s.featureQuality, s.featureSlow].map((feature) => `<div>${check}${esc(feature)}</div>`).join('')}</div>
    <div class="primary" data-when="before">${esc(fill(s.continue, prices.yearly))}</div>
    <div class="primary" data-when="after">${esc(fill(s.continue, prices.creatorFirstYear))}</div>
    <div class="legal">
      <div data-when="after">${esc(fill(s.legalFirstYear, prices.creatorFirstYear, prices.yearly))}</div>
      <div>${esc(s.legal)}</div><div class="link">${esc(s.restore)}</div>
      <div class="links link"><span>${esc(s.terms)}</span><span>${esc(s.privacy)}</span></div>
    </div>
  </div>`;
}

function popups({ strings: s, code, name }) {
  // The app sets the creator's name in bold inside its sentence.
  const added = esc(fill(s.codeAdded, '\u0000')).replace('\u0000', `<b>${esc(name)}</b>`);
  const spinner = '<svg viewBox="0 0 24 24" fill="none" stroke="#2BD9A0" stroke-width="2.6" stroke-linecap="round"><path d="M12 3a9 9 0 1 0 9 9" opacity="0.9"/></svg>';
  return `<div class="popup" id="popup-entry"><div class="card">
      <h2>${esc(s.addCode)}</h2><p>${esc(s.addCodeBody)}</p>
      <div class="field"><label>${esc(s.code)}</label><div class="field__box" data-target="code"><span id="typed"></span><span class="caret"></span><span class="placeholder" id="placeholder">${esc(s.code)}</span></div></div>
      <div class="primary" id="apply" data-target="apply">${esc(s.apply)}</div><div class="spinner" id="spinner">${spinner}</div>
      <div class="text-button">${esc(s.cancel)}</div>
    </div></div>
  <div class="popup" id="popup-done"><div class="card">
      <div class="added"><span>${added}</span><strong>${esc(code)}</strong></div>
      <div class="primary" data-target="done">${esc(s.done)}</div>
    </div></div>`;
}

function keyboard(icon) {
  const letters = (row) => [...row].map((letter) => `<span class="key" data-key="${letter}">${letter}</span>`).join('');
  return `<div class="keyboard" id="keyboard">
    <div class="keys">${letters(KEY_ROWS[0])}</div>
    <div class="keys">${letters(KEY_ROWS[1])}</div>
    <div class="keys"><span class="key key--wide key--shift">${icon('arrow-big-up', 'fill')}</span>${letters(KEY_ROWS[2])}<span class="key key--wide key--delete">${icon('delete')}</span></div>
    <div class="keys keys--bottom"><span class="key key--mode">123</span><span class="key key--space"></span><span class="key key--go">${icon('corner-down-left')}</span></div>
  </div>`;
}
