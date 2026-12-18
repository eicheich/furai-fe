import test from 'node:test';
import assert from 'node:assert/strict';
import { CalibratedPostureDetector, extractPostureFeatures } from '../src/utils/postureEngine.js';

const feature = (headHeight) => ({ headHeight, shoulderWidth: 0.3, tilt: 0, coords: {} });

test('low-confidence landmarks are treated as absent', () => {
  const landmarks = Array.from({ length: 13 }, () => ({ x: 0.5, y: 0.5, visibility: 0.2 }));
  assert.equal(extractPostureFeatures(landmarks, 640, 480), null);
});

test('calibration needs stable visible samples', () => {
  const detector = new CalibratedPostureDetector();
  detector.startCalibration(0);
  for (let i = 0; i < 25; i++) detector.processFrame(feature(0.5), i * 200);
  const result = detector.processFrame(feature(0.5), 5000);
  assert.equal(result.justFinishedCalibration, true);
  assert.equal(result.baseline.headHeight, 0.5);
});

test('slouch alert waits three seconds and has a cooldown', () => {
  const detector = new CalibratedPostureDetector({ baseline: { headHeight: 0.5, shoulderWidth: 0.3 } });
  detector.processFrame(feature(0.5), 0);
  for (let time = 100; time <= 1000; time += 100) detector.processFrame(feature(0.3), time);
  const early = detector.processFrame(feature(0.3), 3000);
  assert.equal(early.alertActive, false);
  const alert = detector.processFrame(feature(0.3), 4200);
  assert.equal(alert.alertActive, true);
  assert.equal(detector.processFrame(feature(0.3), 4500).alertActive, false);
});

test('brief missing frames preserve posture, then mark away', () => {
  const detector = new CalibratedPostureDetector({ baseline: { headHeight: 0.5, shoulderWidth: 0.3 } });
  detector.processFrame(feature(0.5), 0);
  assert.equal(detector.processFrame(null, 1000).state, 'aligned');
  assert.equal(detector.processFrame(null, 2600).state, 'out_of_frame');
});

test('medium notices a small sustained drop, resists jitter and recovers', () => {
  const d = new CalibratedPostureDetector({ baseline: feature(0.5) });
  for (let i = 0; i < 40; i++)
    assert.equal(d.processFrame(feature(i % 2 ? 0.49 : 0.51), i * 100).state, 'aligned');
  for (let i = 40; i < 60; i++) d.processFrame(feature(0.46), i * 100);
  assert.equal(d.state, 'slouching');
  for (let i = 60; i < 80; i++) d.processFrame(feature(0.5), i * 100);
  assert.equal(d.state, 'aligned');
});
