// Camera feedback is a comfort cue, not a medical assessment.
export const POSTURE_CONSTANTS = {
  CALIBRATION_MS: 5000,
  MIN_VISIBILITY: 0.6,
  LOST_GRACE_MS: 1500,
  ALERT_AFTER_MS: 3000,
  ALERT_COOLDOWN_MS: 12000,
};

const visible = (point) =>
  point &&
  [point.x, point.y].every((n) => n >= 0 && n <= 1) &&
  (point.visibility ?? 1) >= POSTURE_CONSTANTS.MIN_VISIBILITY;
const average = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;

export function extractPostureFeatures(landmarks, width, height) {
  if (!landmarks || landmarks.length < 13 || !width || !height) return null;
  const leftShoulder = landmarks[11];
  const rightShoulder = landmarks[12];
  const ears = [landmarks[7], landmarks[8]].filter(visible);
  if (!visible(leftShoulder) || !visible(rightShoulder) || ears.length === 0) return null;
  const shoulderWidth = Math.hypot(
    (leftShoulder.x - rightShoulder.x) * width,
    (leftShoulder.y - rightShoulder.y) * height,
  );
  if (shoulderWidth < width * 0.08) return null;
  const shoulderY = ((leftShoulder.y + rightShoulder.y) * height) / 2;
  const earY = average(ears.map((ear) => ear.y * height));
  const headHeight = (shoulderY - earY) / shoulderWidth;
  if (!Number.isFinite(headHeight) || headHeight < -0.1 || headHeight > 2) return null;
  return {
    headHeight,
    noseHeight: visible(landmarks[0]) ? (shoulderY - landmarks[0].y * height) / shoulderWidth : null,
    shoulderWidth: shoulderWidth / width,
    tilt: (Math.abs(leftShoulder.y - rightShoulder.y) * height) / shoulderWidth,
    coords: {
      earMid: { x: average(ears.map((ear) => ear.x * width)), y: earY },
      shoulderMid: { x: ((leftShoulder.x + rightShoulder.x) * width) / 2, y: shoulderY },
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
  setSensitivity(value) {
    this.sensitivity = value;
  }
  startCalibration(now = Date.now()) {
    this.calibrating = true;
    this.calibrationStartedAt = now;
    this.calibrationSamples = [];
    this.resetTracking();
  }
  processFrame(features, now = Date.now()) {
    if (!features || (this.calibrating && features.headHeight < 0.12)) {
      this.slouchSince = null;
      this.missingSince ??= now;
      if (this.calibrating) {
        this.calibrationStartedAt = null;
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
      if (!this.calibrationSamples.length || now - this.lastSample > 800) {
        this.calibrationStartedAt = now;
        this.calibrationSamples = [];
      }
      this.lastSample = now;
      this.calibrationSamples.push(features);
      const elapsed = now - this.calibrationStartedAt;
      const progress = Math.min(100, (elapsed / POSTURE_CONSTANTS.CALIBRATION_MS) * 100);
      if (elapsed < POSTURE_CONSTANTS.CALIBRATION_MS)
        return { state: 'calibrating', progress, alertActive: false, coords: features.coords };
      const samples = this.calibrationSamples;
      const heights = samples.map((item) => item.headHeight);
      const mean = average(heights);
      const variance = average(heights.map((value) => (value - mean) ** 2));
      if (samples.length < 20 || variance > 0.0016) {
        this.calibrationStartedAt = now;
        this.calibrationSamples = [];
        return {
          state: 'calibrating',
          progress: 0,
          retryCalibration: true,
          alertActive: false,
          coords: features.coords,
        };
      }
      const noses = samples.map((s) => s.noseHeight).filter(Number.isFinite);
      this.baseline = {
        noseHeight: noses.length >= 10 ? average(noses) : null,
        headHeight: mean,
        shoulderWidth: average(samples.map((item) => item.shoulderWidth)),
      };
      this.calibrating = false;
      this.state = 'aligned';
      return {
        state: 'aligned',
        progress: 100,
        justFinishedCalibration: true,
        baseline: this.baseline,
        alertActive: false,
        coords: features.coords,
      };
    }
    this.smoothed =
      this.smoothed === null ? features.headHeight : this.smoothed * 0.75 + features.headHeight * 0.25;
    const baseline = this.baseline?.headHeight ?? 0.48;
    const threshold = { low: 0.05, medium: 0.022, high: 0.013 }[this.sensitivity] ?? 0.11;
    const noseDrop =
      Number.isFinite(this.baseline?.noseHeight) && Number.isFinite(features.noseHeight)
        ? this.baseline.noseHeight - features.noseHeight
        : 0;
    const forward = features.shoulderWidth / this.baseline?.shoulderWidth > 1.05;
    const drop =
      (baseline - this.smoothed) * (forward ? 1.4 : 1) + Math.max(0, Math.min(0.02, noseDrop * 0.3));
    const slouch = drop > threshold || (this.state === 'slouching' && drop > threshold * 0.65);
    if (slouch) {
      this.slouchSince ??= now;
      this.state = 'slouching';
    } else {
      this.slouchSince = null;
      this.state = 'aligned';
    }
    const alertActive =
      this.state === 'slouching' &&
      now - this.slouchSince >= POSTURE_CONSTANTS.ALERT_AFTER_MS &&
      now - this.lastAlertAt >= POSTURE_CONSTANTS.ALERT_COOLDOWN_MS;
    if (alertActive) this.lastAlertAt = now;
    return { state: this.state, alertActive, coords: features.coords, drop };
  }
}

let loader;
export function ensureMediaPipeLoaded() {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Pose) return Promise.resolve(true);
  if (!loader)
    loader = new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/@mediapipe/pose@0.5.1675469404/pose.js';
      script.onload = () => {
        if (!window.Pose) loader = null;
        resolve(Boolean(window.Pose));
      };
      script.onerror = () => {
        loader = null;
        resolve(false);
      };
      document.head.appendChild(script);
    });
  return loader;
}
