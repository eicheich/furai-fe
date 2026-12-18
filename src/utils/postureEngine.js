// Camera feedback is a comfort cue, not a medical assessment.
export const POSTURE_CONSTANTS = {
  CALIBRATION_MS: 5000,
  MIN_VISIBILITY: 0.6,
  LOST_GRACE_MS: 1500,
  ALERT_AFTER_MS: 3000,
  ALERT_COOLDOWN_MS: 12000,
};

const visible = (point) => point && (point.visibility ?? 1) >= POSTURE_CONSTANTS.MIN_VISIBILITY;
const average = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;

export function extractPostureFeatures(landmarks, width, height) {
  if (!landmarks || landmarks.length < 13 || !width || !height) return null;
  const leftShoulder = landmarks[11];
  const rightShoulder = landmarks[12];
  const ears = [landmarks[7], landmarks[8]].filter(visible);
  if (!visible(leftShoulder) || !visible(rightShoulder) || ears.length === 0) return null;
  const shoulderWidth = Math.hypot((leftShoulder.x - rightShoulder.x) * width, (leftShoulder.y - rightShoulder.y) * height);
  if (shoulderWidth < width * 0.08) return null;
  const shoulderY = (leftShoulder.y + rightShoulder.y) * height / 2;
  const earY = average(ears.map((ear) => ear.y * height));
  const headHeight = (shoulderY - earY) / shoulderWidth;
  if (!Number.isFinite(headHeight) || headHeight < -0.1 || headHeight > 2) return null;
  return {
    headHeight,
    shoulderWidth: shoulderWidth / width,
    tilt: Math.abs(leftShoulder.y - rightShoulder.y) * height / shoulderWidth,
    coords: {
      earMid: { x: average(ears.map((ear) => ear.x * width)), y: earY },
      shoulderMid: { x: (leftShoulder.x + rightShoulder.x) * width / 2, y: shoulderY },
      shoulderLeft: { x: leftShoulder.x * width, y: leftShoulder.y * height },
      shoulderRight: { x: rightShoulder.x * width, y: rightShoulder.y * height },
    },
  };
}

export class CalibratedPostureDetector {
  constructor({ sensitivity = 'medium', baseline = null } = {}) {
    this.sensitivity = sensitivity;
    this.baseline = baseline;
    this.resetTracking();
    this.calibrating = false;
  }
  resetTracking() {
    this.smoothed = null;
    this.state = 'out_of_frame';
    this.missingSince = null;
    this.slouchSince = null;
    this.lastAlertAt = -Infinity;
  }
  setSensitivity(value) { this.sensitivity = value; }
  startCalibration(now = Date.now()) {
    this.calibrating = true;
    this.calibrationStartedAt = now;
    this.calibrationSamples = [];
    this.resetTracking();
  }
  processFrame(features, now = Date.now()) {
    if (!features) {
      this.missingSince ??= now;
      if (this.calibrating) {
        this.calibrationStartedAt = now;
        this.calibrationSamples = [];
      }
      if (now - this.missingSince >= POSTURE_CONSTANTS.LOST_GRACE_MS) {
        this.state = 'out_of_frame';
        this.smoothed = null;
        this.slouchSince = null;
      }
      return { state: this.state, alertActive: false, progress: 0, coords: null };
    }
    this.missingSince = null;
    if (this.calibrating) {
      this.calibrationSamples.push(features);
      const elapsed = now - this.calibrationStartedAt;
      const progress = Math.min(100, elapsed / POSTURE_CONSTANTS.CALIBRATION_MS * 100);
      if (elapsed < POSTURE_CONSTANTS.CALIBRATION_MS) return { state: 'calibrating', progress, alertActive: false, coords: features.coords };
      const samples = this.calibrationSamples;
      const heights = samples.map((item) => item.headHeight);
      const mean = average(heights);
      const variance = average(heights.map((value) => (value - mean) ** 2));
      if (samples.length < 20 || variance > 0.015) {
        this.calibrationStartedAt = now;
        this.calibrationSamples = [];
        return { state: 'calibrating', progress: 0, retryCalibration: true, alertActive: false, coords: features.coords };
      }
      this.baseline = { headHeight: mean, shoulderWidth: average(samples.map((item) => item.shoulderWidth)) };
      this.calibrating = false;
      this.state = 'aligned';
      return { state: 'aligned', progress: 100, justFinishedCalibration: true, baseline: this.baseline, alertActive: false, coords: features.coords };
    }
    this.smoothed = this.smoothed === null ? features.headHeight : this.smoothed * 0.75 + features.headHeight * 0.25;
    const baseline = this.baseline?.headHeight ?? 0.48;
    const threshold = { low: 0.14, medium: 0.11, high: 0.08 }[this.sensitivity] ?? 0.11;
    const drop = baseline - this.smoothed;
    const slouch = drop > threshold || (this.state === 'slouching' && drop > threshold * 0.65);
    if (slouch) { this.slouchSince ??= now; this.state = 'slouching'; }
    else { this.slouchSince = null; this.state = 'aligned'; }
    const alertActive = this.state === 'slouching' && now - this.slouchSince >= POSTURE_CONSTANTS.ALERT_AFTER_MS && now - this.lastAlertAt >= POSTURE_CONSTANTS.ALERT_COOLDOWN_MS;
    if (alertActive) this.lastAlertAt = now;
    return { state: this.state, alertActive, coords: features.coords, drop };
  }
}

let loader;
export function ensureMediaPipeLoaded() {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Pose) return Promise.resolve(true);
  if (!loader) loader = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/@mediapipe/pose@0.5.1675469404/pose.js';
    script.onload = () => { if (!window.Pose) loader = null; resolve(Boolean(window.Pose)); };
    script.onerror = () => { loader = null; resolve(false); };
    document.head.appendChild(script);
  });
  return loader;
}
