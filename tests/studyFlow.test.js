import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceStudyFlow, BREAK_MS, createStudyFlow, FOCUS_MS } from '../src/utils/studyFlow.js';

const step = (flow, now, present = true, ready = true) => advanceStudyFlow(flow, { now, present, ready });

test('focus starts only after camera and posture are ready', () => {
  let flow = createStudyFlow(0);
  flow = step(flow, 1000, true, false);
  assert.equal(flow.phase, 'ready');
  flow = step(flow, 2000, true);
  assert.equal(flow.phase, 'focus');
});

test('short tracking loss does not start a break; sustained absence does', () => {
  let flow = step(createStudyFlow(0), 0);
  flow = step(flow, 1000);
  assert.equal(flow.remainingMs, FOCUS_MS - 1000);
  flow = step(flow, 2000, false);
  flow = step(flow, 3200, false);
  assert.equal(flow.phase, 'focus');
  flow = step(flow, 3600, false);
  assert.equal(flow.phase, 'break');
  assert.equal(flow.remainingMs, BREAK_MS);
  assert.equal(flow.breakReason, 'away');
});

test('break counts down unattended and focus resumes when user returns', () => {
  let flow = step(createStudyFlow(0), 0);
  flow = step(flow, 1000, false);
  flow = step(flow, 2600, false);
  flow = step(flow, 2600 + BREAK_MS, false);
  assert.equal(flow.phase, 'waiting');
  flow = step(flow, 2600 + BREAK_MS + 1000, false);
  assert.equal(flow.phase, 'waiting');
  flow = step(flow, 2600 + BREAK_MS + 2000, true);
  assert.equal(flow.phase, 'focus');
  assert.equal(flow.remainingMs, FOCUS_MS);
  assert.equal(flow.sprint, 1);
});

test('25 minutes of detected focus starts a timed break', () => {
  let flow = step(createStudyFlow(0), 0);
  flow = step(flow, FOCUS_MS, true);
  assert.equal(flow.phase, 'break');
  assert.equal(flow.breakReason, 'completed');
});

test('away preserves custom focus and resumes immediately, even after break expiry', () => {
  let f = step(createStudyFlow(0, 60000, 10000), 0);
  f = step(f, 12000);
  f = step(step(f, 13000, false), 15000, false);
  assert.equal(f.remainingMs, 10000);
  for (const back of [step(f, 16000), step(step(f, 26000, false), 27000)]) {
    assert.equal(back.phase, 'focus');
    assert.equal(back.remainingMs, 48000);
    assert.equal(back.sprint, 1);
  }
  const rest = step(step(f, 16000), 64000);
  assert.equal(step(rest, 65000).phase, 'break');
  assert.equal(step(rest, 74000).sprint, 2);
});
