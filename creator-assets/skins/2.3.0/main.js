// Builds the drawn screens from the input the renderer hands over and exposes the clip to it:
// window.assetFlow.setTime(seconds) puts every moving part where it is at that time.
import { renderApp, calloutTexts } from './screens.js';
import { buildTimeline, stateAt } from './timeline.js';
import { createOverlay } from './callouts.js';
import { createLiquid, lightTick } from './liquid.js';

const ICONS = ['layout-grid', 'settings', 'plus', 'gift', 'check', 'x', 'sparkle', 'arrow-right', 'smile', 'mic', 'repeat', 'badge', 'square-play', 'video', 'music',
  'delete', 'arrow-big-up', 'corner-down-left'];
/** The Latin face stands in for the iPhone's system font; each East Asian language adds its own face behind it. */
const EXTRA_FONT = { ja: 'noto-sans-jp', ko: 'noto-sans-kr', 'zh-hans': 'noto-sans-sc' };
const FAMILY = { 'noto-sans-jp': 'Noto Sans JP', 'noto-sans-kr': 'Noto Sans KR', 'noto-sans-sc': 'Noto Sans SC' };
const WEIGHTS = [400, 500, 600, 700];

const stylesheet = (href) => new Promise((resolve, reject) => {
  const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href });
  link.onload = resolve;
  link.onerror = () => reject(new Error(`Could not load ${href}`));
  document.head.append(link);
});

async function loadIcons() {
  const entries = await Promise.all(ICONS.map(async (name) => {
    const response = await fetch(`/node_modules/lucide-static/icons/${name}.svg`);
    if (!response.ok) throw new Error(`Icon "${name}" is missing.`);
    // Drop the license comment (the package's LICENSE stays in node_modules) and the root's fixed size; CSS sizes the icon.
    const svg = (await response.text()).replace(/<!--[\s\S]*?-->/g, '').trim()
      .replace(/^<svg[^>]*>/, (tag) => tag.replace(/\s(width|height|class)="[^"]*"/g, ''));
    return [name, svg];
  }));
  const icons = new Map(entries);
  return (name, style) => {
    if (!icons.has(name)) throw new Error(`Icon "${name}" was not loaded.`);
    const svg = style === 'fill' ? icons.get(name).replace('fill="none"', 'fill="currentColor"') : icons.get(name);
    return `<span class="icon">${svg}</span>`;
  };
}

async function loadFonts(lang) {
  const extra = EXTRA_FONT[lang];
  await stylesheet('/node_modules/@fontsource-variable/inter/index.css');
  if (extra) await Promise.all(WEIGHTS.map((weight) => stylesheet(`/node_modules/@fontsource/${extra}/${weight}.css`)));
  const families = ['"Inter Variable"', ...(extra ? [`"${FAMILY[extra]}"`] : [])];
  document.documentElement.style.setProperty('--font', [...families, 'sans-serif'].join(', '));
  return families;
}

/** Fonts load when text first needs them. Ask for every weight with the page's own text, then wait. */
async function settleFonts(families) {
  const text = document.body.innerText;
  await Promise.all(families.flatMap((family) => WEIGHTS.map((weight) => document.fonts.load(`${weight} 16px ${family}`, text))));
  await document.fonts.ready;
}

function createApply(root, input, timeline, overlay) {
  const $ = (selector) => root.querySelector(selector);
  const phone = $('#phone');
  const parts = {
    plans: $('#plans'), checkout: $('#plans .checkout'), dim: $('#dim'), entry: $('#popup-entry'), done: $('#popup-done'),
    keyboard: $('#keyboard'), typed: $('#typed'), placeholder: $('#placeholder'), apply: $('#apply'), spinner: $('#spinner'),
  };
  const keys = new Map([...root.querySelectorAll('[data-key]')].map((key) => [key.dataset.key, key]));
  const liquid = createLiquid(root);
  const keyboardHeight = parts.keyboard.offsetHeight;
  const safeBottom = 34;

  return (time) => {
    const state = stateAt(timeline, time);
    phone.dataset.deal = state.deal ? 'after' : 'before';
    parts.plans.style.transform = `translateY(${(1 - state.plans) * 100}%)`;
    parts.dim.style.opacity = String(state.dim);

    const lift = state.keyboard * (keyboardHeight - safeBottom);
    parts.keyboard.style.transform = `translateY(${(1 - state.keyboard) * 100}%)`;
    // As in the app, the keyboard lifts the plans' pinned button and terms above it.
    parts.checkout.style.bottom = `${17 + lift}px`;
    parts.entry.style.display = state.popup === 'entry' ? '' : 'none';
    parts.entry.style.bottom = `${safeBottom + lift}px`;
    parts.entry.style.opacity = String(state.popupOpacity);
    parts.done.style.display = state.popup === 'done' ? '' : 'none';
    parts.done.style.bottom = `${safeBottom}px`;
    parts.done.style.opacity = String(state.popupOpacity);

    parts.typed.textContent = input.code.slice(0, state.typed);
    parts.placeholder.style.display = state.typed ? 'none' : '';
    parts.apply.style.display = state.sending ? 'none' : '';
    parts.apply.style.opacity = state.typed ? '1' : '0.45';
    parts.spinner.style.display = state.sending ? '' : 'none';
    parts.spinner.firstElementChild.style.transform = `rotate(${Math.round(time * 720) % 360}deg)`;
    const down = state.keyDown >= 0 ? input.code[state.keyDown] : null;
    for (const [letter, key] of keys) key.classList.toggle('is-down', letter === down);

    liquid.showAt(time);
    overlay.showCallout(state.callout);
    overlay.showTap(state.tap);
    return state;
  };
}

/** Shrinks each [data-fit] text until it fits the box around it, down to its factor, like minimumScaleFactor. */
function fitText(root) {
  for (const node of root.querySelectorAll('[data-fit]')) {
    const box = node.parentElement;
    const room = box.clientWidth - parseFloat(getComputedStyle(box).paddingLeft) - parseFloat(getComputedStyle(box).paddingRight);
    const width = node.scrollWidth;
    if (width <= room) continue;
    const size = parseFloat(getComputedStyle(node).fontSize);
    node.style.fontSize = `${(size * Math.max(Number(node.dataset.fit), room / width)).toFixed(2)}px`;
  }
}

/** The code line stays on one line when it fits; otherwise Change goes under it. Measured while it shows. */
function stackCodeLine(root) {
  const phone = root.querySelector('#phone');
  const line = root.querySelector('.code-line');
  const before = phone.dataset.deal;
  phone.dataset.deal = 'after';
  const text = line.querySelector(':scope > span');
  text.style.whiteSpace = 'nowrap';
  const overflows = text.scrollWidth > text.clientWidth || line.scrollWidth > line.clientWidth;
  text.style.whiteSpace = '';
  line.classList.toggle('is-stacked', overflows);
  phone.dataset.deal = before;
}

async function start() {
  const input = window.__ASSET_INPUT__;
  if (!input) throw new Error('No input. This page is opened by the renderer (src/render.mjs), which hands it the creator.');
  document.documentElement.lang = input.lang;
  const [families, icon] = await Promise.all([loadFonts(input.lang), loadIcons()]);
  const root = document.getElementById('root');
  root.innerHTML = renderApp(input, icon);
  await Promise.all([...root.querySelectorAll('img')].map((image) => image.decode()));
  await settleFonts(families);
  fitText(root);
  stackCodeLine(root);

  const timeline = buildTimeline({ codeLength: input.code.length });
  const overlay = createOverlay(root, calloutTexts(input), input.steps);
  const apply = createApply(root, input, timeline, overlay);
  apply(0);
  window.assetFlow = {
    duration: timeline.duration,
    stills: timeline.stills,
    setTime: (time) => { apply(time); },
    /** Two times with the same key draw the same picture, so the renderer can reuse a frame. */
    frameKey: (time) => {
      const state = stateAt(timeline, time);
      return JSON.stringify([state, state.sending ? Math.round(time * 720) % 360 : 0, lightTick(time)]);
    },
  };
}

start().catch((error) => { window.assetFlowError = String(error?.stack ?? error); });
