import test from 'node:test';
import assert from 'node:assert/strict';
import { weekSummary, restoreFocus } from '../src/utils/progress.js';
import { createStudyFlow, advanceStudyFlow } from '../src/utils/studyFlow.js';

test('daily focus rolls over at local midnight, counting partial time but only completed rounds', () => {
  const session = (day, status) => ({
    created_at: new Date(2026, 0, day, 23, 59).toISOString(),
    status,
    actual_duration_sec: 300,
  });
  const week = weekSummary(
    [session(1, 'completed'), session(1, 'skipped'), session(0, 'completed'), session(-6, 'completed')],
    new Date(2026, 0, 1, 23, 59),
  );
  assert.equal(week.at(-1).seconds, 600);
  assert.equal(week.at(-1).count, 1);
  assert.equal(week.at(-2).seconds, 300);
  assert.equal(
    week.reduce((sum, d) => sum + d.seconds, 0),
    900,
  );
});

test('recovery waits for presence, preserves progress and ignores time offline', () => {
  const snapshot = {
    flow: { ...createStudyFlow(0), phase: 'break', breakReason: 'away', focusElapsedMs: 60000 },
    stats: { alerts: 2 },
    plan: { focus: 25, rest: 5 },
    savedAt: 80000,
  };
  const saved = restoreFocus(snapshot, 900000);
  assert.equal(saved.flow.remainingMs, 1440000);
  assert.equal(saved.stats.alerts, 2);
  const waiting = advanceStudyFlow(saved.flow, { now: 950000, ready: true, present: false });
  assert.equal(waiting.phase, 'ready');
  assert.equal(advanceStudyFlow(waiting, { now: 960000, ready: true, present: true }).remainingMs, 1440000);
  assert.equal(restoreFocus(snapshot, 90000000), null);
});
