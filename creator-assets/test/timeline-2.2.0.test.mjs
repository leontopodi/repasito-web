import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTimeline, stateAt } from '../skins/2.2.0/timeline.js';

const timeline = buildTimeline({ codeLength: 8 });

test('2.2.0: the clip goes from the Library pill to the plans, the code and the deal', () => {
  const first = stateAt(timeline, 0);
  assert.deepEqual([first.plans, first.popup, first.deal, first.typed], [0, 'none', false, 0]);
  const last = stateAt(timeline, timeline.duration);
  assert.deepEqual([last.plans, last.popup, last.deal, last.dim, last.keyboard], [1, 'none', true, 0, 0]);
  assert.equal(last.callout.step, 'deal');
  assert.deepEqual(timeline.taps.map((tap) => tap.target), ['pill', 'have-code', 'apply', 'done']);
});

test('2.2.0: every screenshot is taken on a settled screen with its label fully shown and no touch mark', () => {
  assert.deepEqual(Object.keys(timeline.stills), ['home', 'plans', 'code', 'deal']);
  for (const [step, time] of Object.entries(timeline.stills)) {
    const state = stateAt(timeline, time);
    assert.deepEqual(state.callout, { step, opacity: 1 }, step);
    assert.equal(state.tap, null, step);
    assert.ok([0, 1].includes(state.plans), step);
    assert.deepEqual(stateAt(timeline, time + 1 / 30), state, `${step} is still moving`);
  }
  assert.equal(stateAt(timeline, timeline.stills.home).plans, 0);
  assert.equal(stateAt(timeline, timeline.stills.code).typed, 8);
  assert.equal(stateAt(timeline, timeline.stills.plans).deal, false);
  assert.equal(stateAt(timeline, timeline.stills.deal).deal, true);
});

test('2.2.0: the pill is touched before the plans rise', () => {
  const [pill] = timeline.taps;
  assert.equal(stateAt(timeline, pill.at + 0.1).tap.target, 'pill');
  assert.equal(stateAt(timeline, pill.at + 0.1).plans, 0);
});
