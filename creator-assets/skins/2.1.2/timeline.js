// The clip as a function of time. Pure: no DOM, no clock. The page applies a state; the tests read it.

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const easeInOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const easeOut = (p) => 1 - Math.pow(1 - p, 3);
const round = (value) => Math.round(value * 1000) / 1000;

const SECONDS_PER_KEY = 0.17;
const TAP_SECONDS = 0.4;
/** A tap starts this long before the scene it ends, so the touch is seen before the screen reacts. */
const TAP_LEAD = 0.5;
const CALLOUT_IN = 0.25;

/**
 * Scene start times in seconds. Every scene is a settled screen or the move to the next one.
 * @param {{ codeLength: number }} options
 */
export function buildTimeline({ codeLength }) {
  if (!Number.isInteger(codeLength) || codeLength < 1) throw new Error('The code needs at least one character.');
  const scenes = [
    ['home', 2.2], ['toSettings', 0.4], ['settings', 2.3], ['toPlans', 0.5], ['plans', 2.6],
    ['popupIn', 0.4], ['popupIdle', 0.9], ['typing', codeLength * SECONDS_PER_KEY], ['typed', 1.4],
    ['sending', 0.5], ['added', 1.9], ['popupOut', 0.35], ['deal', 3.4],
  ];
  const at = {};
  let clock = 0;
  for (const [name, seconds] of scenes) { at[name] = round(clock); clock += seconds; }
  const duration = round(clock);

  const taps = [
    { target: 'tab-settings', at: at.toSettings - TAP_LEAD },
    { target: 'plan-card', at: at.toPlans - TAP_LEAD },
    { target: 'have-code', at: at.popupIn - TAP_LEAD },
    { target: 'apply', at: at.sending - TAP_LEAD },
    { target: 'done', at: at.popupOut - TAP_LEAD },
  ].map((tap) => ({ ...tap, at: round(tap.at) }));

  // One numbered label per step: from when its screen has settled until the tap that leaves it.
  const callouts = [
    { step: 'home', from: at.home + 0.35, to: taps[0].at },
    { step: 'settings', from: at.settings + 0.2, to: taps[1].at },
    { step: 'plans', from: at.plans + 0.2, to: taps[2].at },
    // Typing explains itself; the label names the button once there is something to apply.
    { step: 'code', from: at.typed, to: taps[3].at },
    { step: 'deal', from: at.deal + 0.4, to: duration + 1 },
  ].map((callout) => ({ ...callout, from: round(callout.from), to: round(callout.to) }));

  // The moment each screenshot is taken: the screen is settled and its label fully shown.
  const stills = {
    home: at.home + 1.2,
    settings: at.settings + 1.2,
    plans: at.plans + 1.4,
    code: at.typed + 0.5,
    deal: at.deal + 1.6,
  };
  for (const step of Object.keys(stills)) stills[step] = round(stills[step]);

  return { at, duration, taps, callouts, stills, codeLength };
}

/** Everything that can differ between two frames, as plain values. */
export function stateAt(timeline, time) {
  const { at, duration, codeLength } = timeline;
  const t = Math.min(Math.max(time, 0), duration);
  const progress = (from, seconds) => clamp01((t - from) / seconds);

  const typedExact = t < at.typing ? 0 : Math.min(codeLength, Math.floor((t - at.typing) / SECONDS_PER_KEY) + 1);
  const typed = t >= at.typed ? codeLength : typedExact;
  // A key stays lit for the first 60% of its slot.
  const slot = t >= at.typing && t < at.typed ? (t - at.typing) / SECONDS_PER_KEY : -1;
  const keyDown = slot >= 0 && slot % 1 < 0.6 ? Math.floor(slot) : -1;

  const popupIn = easeOut(progress(at.popupIn, 0.4));
  const popupOut = easeInOut(progress(at.popupOut, 0.35));
  const keyboardDown = easeInOut(progress(at.added, 0.3));
  const popup = t < at.popupIn ? 'none' : t < at.added ? 'entry' : t < at.popupOut + 0.35 ? 'done' : 'none';

  const callout = timeline.callouts.find((entry) => t >= entry.from && t < entry.to);
  const tap = timeline.taps.find((entry) => t >= entry.at && t < entry.at + TAP_SECONDS);

  return {
    tab: round(easeInOut(progress(at.toSettings, 0.4))),
    plans: round(easeOut(progress(at.toPlans, 0.5))),
    popup,
    dim: round(popup === 'none' ? 0 : popupIn * (1 - popupOut)),
    popupOpacity: round(popup === 'done' ? 1 - popupOut : popupIn),
    keyboard: round(popup === 'entry' ? popupIn : popup === 'done' ? 1 - keyboardDown : 0),
    typed,
    keyDown,
    sending: t >= at.sending && t < at.added,
    deal: t >= at.added,
    callout: callout ? { step: callout.step, opacity: round(Math.min(clamp01((t - callout.from) / CALLOUT_IN), clamp01((callout.to - t) / 0.15))) } : null,
    tap: tap ? { target: tap.target, progress: round((t - tap.at) / TAP_SECONDS) } : null,
  };
}
