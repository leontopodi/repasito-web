import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTimeline, stateAt } from '../skins/2.1.2/timeline.js';

const timeline = buildTimeline({ codeLength: 8 });

test('the clip starts on the home screen and ends on the plans screen with the deal', () => {
  const first = stateAt(timeline, 0);
  assert.deepEqual([first.tab, first.plans, first.popup, first.deal, first.typed], [0, 0, 'none', false, 0]);
  const last = stateAt(timeline, timeline.duration);
  assert.deepEqual([last.tab, last.plans, last.popup, last.deal, last.dim, last.keyboard], [1, 1, 'none', true, 0, 0]);
  assert.equal(last.callout.step, 'deal');
});

test('a longer code only lengthens the typing', () => {
  assert.equal(Math.round((buildTimeline({ codeLength: 16 }).duration - timeline.duration) * 100), Math.round(8 * 0.17 * 100));
  assert.throws(() => buildTimeline({ codeLength: 0 }));
});

test('the code is typed one character at a time and stays', () => {
  let previous = 0;
  for (let time = timeline.at.typing; time < timeline.at.added; time += 1 / 30) {
    const { typed } = stateAt(timeline, time);
    assert.ok(typed === previous || typed === previous + 1, `jumped from ${previous} to ${typed}`);
    previous = typed;
  }
  assert.equal(previous, 8);
});

test('every screenshot is taken on a settled screen with its label fully shown and no touch mark', () => {
  for (const [step, time] of Object.entries(timeline.stills)) {
    const state = stateAt(timeline, time);
    assert.deepEqual(state.callout, { step, opacity: 1 }, step);
    assert.equal(state.tap, null, step);
    assert.ok([0, 1].includes(state.tab) && [0, 1].includes(state.plans), step);
    assert.deepEqual(stateAt(timeline, time + 1 / 30), state, `${step} is still moving`);
  }
  assert.equal(stateAt(timeline, timeline.stills.code).typed, 8);
  assert.equal(stateAt(timeline, timeline.stills.plans).deal, false);
  assert.equal(stateAt(timeline, timeline.stills.deal).deal, true);
});

test('each tap is shown before the screen reacts', () => {
  const [toSettings] = timeline.taps;
  assert.equal(stateAt(timeline, toSettings.at + 0.1).tap.target, 'tab-settings');
  assert.equal(stateAt(timeline, toSettings.at + 0.1).tab, 0);
});
