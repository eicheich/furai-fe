import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, ShieldCheck, Volume2, VolumeX, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Reflection } from './Journal';
import {
  CalibratedPostureDetector,
  ensureMediaPipeLoaded,
  extractPostureFeatures,
} from '../utils/postureEngine';
import { advanceStudyFlow, createStudyFlow, formatClock } from '../utils/studyFlow';
import { Progress, useSessionSync } from './Progress';
import { restoreFocus } from '../utils/progress';
import { saveCalibrationToDb } from '../utils/db';

function cue() {
  try {
    const context = new AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.frequency.value = 640;
    gain.gain.setValueAtTime(0.07, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.22);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.23);
    oscillator.onended = () => context.close();
  } catch {
    /* Browsers may block sound without interaction. */
  }
}

function storedBaseline() {
  try {
    const value = JSON.parse(localStorage.getItem('furai_posture_baseline') || 'null');
    return Number.isFinite(value?.headHeight) && value.headHeight > 0 && Number.isFinite(value?.shoulderWidth)
      ? value
      : null;
  } catch {
    return null;
  }
}

export default function StudyPage({ user, visible, onLive }) {
  const { t } = useTranslation();
  const [plan, setPlan] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('furai_plan'));
      if (saved?.focus && saved?.rest) return saved;
    } catch {}
    return { topic: '', focus: 25, rest: 5, goal: '' };
  });
  const checkpointKey = 'furai_interrupted_' + user.id;
  const [resume, setResume] = useState(() => {
    try {
      return restoreFocus(JSON.parse(sessionStorage.getItem(checkpointKey)), Date.now());
    } catch {
      return null;
    }
  });
  const planRef = useRef(plan);
  planRef.current = plan;
  const [privateView, hidePreview] = useState(false);
  const [review, setReview] = useState(null);
  useEffect(() => {
    const clear = () => setReview(null);
    window.addEventListener('journal-saved', clear);
    return () => window.removeEventListener('journal-saved', clear);
  }, []);
  const { queue, pending, missing, flush, revision } = useSessionSync(user.id, setReview);
  const topicRef = useRef('');
  const generation = useRef(0);
  const lastResult = useRef(0);
  const valid =
    (!plan.goal || (+plan.goal > 0 && +plan.goal <= 24)) &&
    [plan.focus, plan.rest].every((v) => Number.isInteger(+v) && v >= 1 && v <= 240);
  const planned = () => createStudyFlow(Date.now(), plan.focus * 60000, plan.rest * 60000);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const poseRef = useRef(null);
  const frameRef = useRef(null);
  const detectorRef = useRef(null);
  const postureRef = useRef('out_of_frame');
  const cameraRef = useRef(false);
  const statsRef = useRef({ uprightMs: 0, detectedMs: 0, alerts: 0 });
  const flowRef = useRef(planned());
  const soundRef = useRef(localStorage.getItem('furai_pref_sound') !== 'false');
  const [cameraState, setCameraState] = useState('off');
  useEffect(() => {
    onLive(cameraState === 'on');
    return () => onLive(false);
  }, [cameraState, onLive]);
  const [posture, setPosture] = useState('out_of_frame');
  const [calibrating, setCalibrating] = useState(false);
  const [calibrationProgress, setCalibrationProgress] = useState(0);
  const [calibrated, setCalibrated] = useState(Boolean(storedBaseline()));
  const [notice, setNotice] = useState('');
  const [flow, setFlow] = useState(flowRef.current);
  const [stats, setStats] = useState(statsRef.current);
  const [sound, setSound] = useState(soundRef.current);

  useEffect(() => {
    if (!visible) return;
    soundRef.current = localStorage.getItem('furai_pref_sound') !== 'false';
    setSound(soundRef.current);
    detectorRef.current?.setSensitivity(localStorage.getItem('furai_pref_sens') || 'medium');
  }, [visible]);
  const saveFocus = (snapshot, reason) => {
    if (!user?.id || snapshot.focusElapsedMs < 1000) return;
    const actual = Math.min(snapshot.focusMs / 1000, Math.floor(snapshot.focusElapsedMs / 1000));
    const upright = Math.min(actual, Math.floor(statsRef.current.uprightMs / 1000));
    const detected = Math.min(actual, Math.floor(statsRef.current.detectedMs / 1000));
    const topic = topicRef.current;
    queue({
      mode: 'focus',
      status: reason === 'completed' ? 'completed' : 'skipped',
      sprintNumber: snapshot.sprint,
      topic,
      plannedDurationSec: snapshot.focusMs / 1000,
      actualDurationSec: actual,
      uprightSeconds: upright,
      slouchSeconds: Math.max(0, detected - upright),
      slouchAlertCount: statsRef.current.alerts,
    });
    try {
      sessionStorage.removeItem(checkpointKey);
    } catch {}
    statsRef.current = { uprightMs: 0, detectedMs: 0, alerts: 0 };
    setStats(statsRef.current);
  };

  useEffect(() => {
    let lastBackup = 0;
    function checkpoint() {
      const flow = flowRef.current;
      if (!cameraRef.current || flow.focusElapsedMs < 1000 || flow.breakReason === 'completed') return;
      try {
        sessionStorage.setItem(
          checkpointKey,
          JSON.stringify({ flow, plan: planRef.current, stats: statsRef.current, savedAt: Date.now() }),
        );
      } catch {}
    }
    window.addEventListener('pagehide', checkpoint);
    const timer = setInterval(() => {
      const previous = flowRef.current;
      const now = Date.now();
      if (!cameraRef.current) return;
      const fresh = now - lastResult.current < 2200;

      const present = fresh && (postureRef.current === 'aligned' || postureRef.current === 'slouching');
      const next = advanceStudyFlow(previous, {
        now,
        present,
        ready: (fresh || previous.phase === 'break') && !detectorRef.current?.calibrating,
      });
      if (previous.phase === 'focus' && present) {
        const elapsed = next.focusElapsedMs - previous.focusElapsedMs;
        statsRef.current.detectedMs += elapsed;
        if (postureRef.current === 'aligned') statsRef.current.uprightMs += elapsed;
        setStats({ ...statsRef.current });
      }
      if (previous.phase === 'focus' && next.breakReason === 'completed') saveFocus(next, 'completed');
      if (previous.phase !== next.phase) {
        setNotice('');
        if (soundRef.current) cue();
      }
      flowRef.current = next;
      setFlow(next);
      if (now - lastBackup >= 1000) {
        checkpoint();
        lastBackup = now;
      }
    }, 250);
    return () => {
      clearInterval(timer);
      window.removeEventListener('pagehide', checkpoint);
    };
  }, [user?.id]);

  const stopCamera = () => {
    generation.current++;
    cameraRef.current = false;
    if (frameRef.current) clearTimeout(frameRef.current);
    frameRef.current = null;
    if (poseRef.current) {
      try {
        poseRef.current.close();
      } catch {}
    }
    poseRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    if (flowRef.current.focusElapsedMs >= 1000 && flowRef.current.breakReason !== 'completed')
      saveFocus(flowRef.current, 'away');
    flowRef.current = planned();
    statsRef.current = { uprightMs: 0, detectedMs: 0, alerts: 0 };
    setStats(statsRef.current);
    setNotice('');
    setFlow(flowRef.current);
    postureRef.current = 'out_of_frame';
    setPosture('out_of_frame');
    setCalibrating(false);
    setCameraState('off');
  };

  useEffect(
    () => () => {
      if (flowRef.current.focusElapsedMs >= 1000 && flowRef.current.breakReason !== 'completed')
        saveFocus(flowRef.current, 'away');
      generation.current++;
      cameraRef.current = false;
      if (frameRef.current) clearTimeout(frameRef.current);
      if (poseRef.current) {
        try {
          poseRef.current.close();
        } catch {}
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
    },
    [],
  );

  const startCamera = async (recovery = null) => {
    if (cameraRef.current || cameraState === 'loading') return;
    if (!valid && !recovery) return;
    const token = ++generation.current;
    const selected = recovery?.plan ?? plan;
    setReview(null);
    topicRef.current = selected.topic.trim();
    lastResult.current = 0;
    setCameraState('loading');
    setNotice('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false,
      });
      if (token !== generation.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      const loaded = await ensureMediaPipeLoaded();
      if (token !== generation.current) return;
      if (!loaded) {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setCameraState('model-error');
        return;
      }
      const video = videoRef.current;
      video.srcObject = stream;
      await video.play();
      if (token !== generation.current) return;
      const baseline = storedBaseline();
      const detector = new CalibratedPostureDetector({
        baseline,
        sensitivity: localStorage.getItem('furai_pref_sens') || 'medium',
      });
      detectorRef.current = detector;
      if (!baseline) {
        detector.startCalibration();
        setCalibrating(true);
      }
      const pose = new window.Pose({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose@0.5.1675469404/${file}`,
      });
      pose.setOptions({
        modelComplexity: 1,
        smoothLandmarks: true,
        minDetectionConfidence: 0.65,
        minTrackingConfidence: 0.65,
      });
      pose.onResults((results) => {
        if (!cameraRef.current || token !== generation.current) return;
        lastResult.current = Date.now();
        const features = extractPostureFeatures(results.poseLandmarks, video.videoWidth, video.videoHeight);
        const result = detector.processFrame(features);
        if (result.state !== postureRef.current) {
          postureRef.current = result.state;
          setPosture(result.state);
        }
        if (result.state !== 'slouching') setNotice((old) => (old === 'nudge' ? '' : old));
        if (detector.calibrating) {
          setCalibrationProgress(result.progress);
          if (result.retryCalibration) setNotice('calibrationRetry');
        }
        if (result.justFinishedCalibration) {
          localStorage.setItem('furai_posture_baseline', JSON.stringify(result.baseline));
          setCalibrated(true);
          setCalibrating(false);
          setNotice('');
          saveCalibrationToDb({
            ratio: result.baseline.headHeight,
            widthRel: result.baseline.shoulderWidth,
            tilt: features.tilt,
          }).catch((error) => console.warn('Calibration save failed:', error));
          if (soundRef.current) cue();
        }
        if (result.alertActive && flowRef.current.phase === 'focus') {
          statsRef.current.alerts += 1;
          setStats({ ...statsRef.current });
          setNotice('nudge');
          if (soundRef.current) cue();
        }
      });
      poseRef.current = pose;
      setPlan(selected);
      localStorage.setItem('furai_plan', JSON.stringify({ ...selected, topic: '' }));
      flowRef.current = recovery ? { ...recovery.flow, lastTick: Date.now() } : planned();
      statsRef.current = recovery?.stats ?? { uprightMs: 0, detectedMs: 0, alerts: 0 };
      setStats(statsRef.current);
      setFlow(flowRef.current);
      setResume(null);
      cameraRef.current = true;
      setCameraState('on');
      let lastFrame = 0;
      let busy = false;
      let failedFrames = 0;
      const loop = async (now) => {
        if (!cameraRef.current || token !== generation.current) return;
        if (!busy && video.readyState >= 2 && now - lastFrame >= 80) {
          busy = true;
          lastFrame = now;
          try {
            await pose.send({ image: video });
            failedFrames = 0;
          } catch (error) {
            if (token !== generation.current) return;
            failedFrames += 1;
            if (failedFrames >= 3) {
              console.warn('Pose detection unavailable:', error);
              stopCamera();
              setCameraState('model-error');
              return;
            }
          }
          busy = false;
        }
        frameRef.current = setTimeout(() => loop(performance.now()), 100);
      };
      frameRef.current = setTimeout(() => loop(performance.now()), 100);
      stream.getVideoTracks()[0]?.addEventListener('ended', stopCamera, { once: true });
    } catch (error) {
      console.warn('Camera failed:', error);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setCameraState('camera-error');
    }
  };

  const recalibrate = () => {
    if (!cameraRef.current || !detectorRef.current) return;
    detectorRef.current.startCalibration();
    postureRef.current = 'out_of_frame';
    setPosture('out_of_frame');
    setCalibrating(true);
    setCalibrationProgress(0);
    setNotice('');
  };

  const toggleSound = () => {
    const next = !soundRef.current;
    soundRef.current = next;
    setSound(next);
    localStorage.setItem('furai_pref_sound', String(next));
  };

  const phase = flow.phase === 'ready' ? 'focus' : flow.phase === 'waiting' ? 'break' : flow.phase;
  const score = stats.detectedMs ? Math.round((stats.uprightMs / stats.detectedMs) * 100) : 0;
  const status =
    cameraState === 'camera-error'
      ? t('study.cameraError')
      : cameraState === 'model-error'
        ? t('study.modelError')
        : cameraState === 'loading'
          ? t('study.loading')
          : cameraState === 'off'
            ? t('study.ready')
            : calibrating
              ? t('study.calibrationHelp')
              : flow.phase === 'ready'
                ? t('study.moveIntoFrame')
                : flow.phase === 'waiting'
                  ? t('study.waiting')
                  : flow.phase === 'break'
                    ? t(flow.breakReason === 'away' ? 'study.breakAway' : 'study.breakDone')
                    : flow.absentSince
                      ? t('study.absentPending')
                      : t('study.focusStatus');

  return (
    <div className="workspace">
      <main className="workspace-wrap workspace-main">
        <div className="workspace-heading">
          <div>
            <span className="simple-eyebrow">{t('study.title')}</span>
            <h1>{(cameraState === 'on' && plan.topic.trim()) || t('journal.heading')}</h1>
          </div>
        </div>
        <Progress
          goal={resume?.plan.goal ?? plan.goal}
          elapsed={flow.breakReason === 'completed' ? 0 : flow.focusElapsedMs / 1000}
          active={cameraState === 'on' || !!resume}
          visible={visible}
          revision={revision}
          onRepeat={(row) => {
            setPlan({
              ...plan,
              topic: row.topic,
              focus: Math.max(1, Math.round(row.planned_duration_sec / 60)),
            });
            document.querySelector('.plan input')?.focus();
          }}
        />
        {resume && (
          <div className="restore">
            <b>
              {t('daily.interrupted')} · {resume.plan.topic} · {formatClock(resume.flow.remainingMs)}
            </b>
            <button
              disabled={cameraState === 'loading'}
              onClick={() => {
                sessionStorage.removeItem(checkpointKey);
                setResume(null);
              }}
            >
              {t('daily.discard')}
            </button>
          </div>
        )}
        {!resume && cameraState !== 'on' && (
          <fieldset className="plan" disabled={cameraState === 'loading'}>
            {['topic', 'focus', 'rest', 'goal'].map((k, i) => (
              <label key={k}>
                {t('journal.' + k)}
                <input
                  value={plan[k] ?? ''}
                  type={i ? 'number' : 'text'}
                  min={i === 3 ? 0.1 : 1}
                  max={i === 3 ? 24 : 240}
                  step={i === 3 ? 'any' : 1}
                  maxLength={120}
                  placeholder={i ? '' : t('journal.example')}
                  onChange={(e) => setPlan({ ...plan, [k]: e.target.value })}
                />
              </label>
            ))}
            {!valid && <p role="alert">{t('journal.range')}</p>}
          </fieldset>
        )}
        {pending && (
          <div className="restore" role="alert">
            {t('daily.pending')}
            <button onClick={flush}>{t('daily.retry')}</button>
          </div>
        )}
        {missing && <p role="alert">{t('daily.missing')}</p>}
        {review && (
          <details key={review.id} className="journal recap">
            <summary>{t('journal.recap')}</summary>
            <Reflection session={review} onDone={() => setReview(null)} />
          </details>
        )}
        <div className="workspace-grid">
          <section className="workspace-camera" aria-label={t('study.posture')}>
            <div className="workspace-camera__stage">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="workspace-video"
                style={{ opacity: privateView ? 0 : 1 }}
                hidden={cameraState !== 'on'}
              />
              {cameraState !== 'on' && (
                <div className="workspace-camera__empty">
                  <CameraOff size={40} />
                  <p>{t('study.cameraOff')}</p>
                  <button
                    className="workspace-start"
                    onClick={() => startCamera(resume)}
                    disabled={(!valid && !resume) || cameraState === 'loading'}
                  >
                    <Camera size={18} /> {t(resume ? 'daily.resume' : 'study.startCamera')}
                  </button>
                </div>
              )}
              {cameraState === 'on' && privateView && (
                <div className="workspace-camera__empty">
                  <ShieldCheck size={32} />
                  {t('daily.hidden')}
                </div>
              )}
              {cameraState === 'on' && (
                <span className={`workspace-posture workspace-posture--${posture}`}>
                  {cameraState !== 'on'
                    ? t('study.cameraOff')
                    : t(`study.${posture === 'out_of_frame' ? 'away' : posture}`)}
                </span>
              )}
            </div>
            {calibrating && (
              <div className="workspace-calibration">
                <span>
                  {t('study.calibrating')} {Math.round(calibrationProgress)}%
                </span>
                <div>
                  <i style={{ width: `${calibrationProgress}%` }} />
                </div>
                <p>{t('study.calibrationHelp')}</p>
              </div>
            )}
            {notice && (
              <p
                className={`workspace-notice ${notice === 'nudge' ? 'workspace-notice--alert' : ''}`}
                role="status"
              >
                {t(`study.${notice}`)}
              </p>
            )}
            <div className="workspace-camera__footer">
              <span>
                <ShieldCheck size={16} /> {t('study.local')}
              </span>
              <div>
                <button
                  className="workspace-icon"
                  onClick={toggleSound}
                  aria-label={t(sound ? 'study.soundOn' : 'study.soundOff')}
                >
                  {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
                </button>
                {cameraState === 'on' && (
                  <>
                    <button className="workspace-secondary" onClick={() => hidePreview(!privateView)}>
                      {t(privateView ? 'daily.show' : 'daily.hide')}
                    </button>
                    <button className="workspace-secondary" onClick={recalibrate}>
                      <RotateCcw size={15} /> {t(calibrated ? 'study.recalibrate' : 'study.calibrate')}
                    </button>
                  </>
                )}
              </div>
            </div>
          </section>
          <section className="workspace-timer" aria-label={t('study.auto')}>
            <div className="workspace-timer__top">
              <span className="simple-eyebrow">{t('study.auto').toUpperCase()}</span>
              <span>{t('study.session', { count: flow.sprint })}</span>
            </div>
            <div className="workspace-timer__clock">
              <span>{t(`study.${phase}`)}</span>
              <strong>
                {formatClock(
                  cameraState !== 'on'
                    ? (resume?.flow.remainingMs ?? (valid ? plan.focus * 60000 : 0))
                    : flow.remainingMs,
                )}
              </strong>
              <p aria-live="polite">{status}</p>
            </div>
            {cameraState === 'on' && (
              <div className="workspace-timer__action">
                <button className="workspace-end" onClick={stopCamera}>
                  <CameraOff size={18} /> {t('study.end')}
                </button>
              </div>
            )}
            <div className="workspace-timer__rule">
              <strong>{t('journal.schedule', resume?.plan ?? plan)}</strong>
              <span>{t('journal.resume')}</span>
            </div>
          </section>
        </div>
        {cameraState === 'on' && (
          <section className="workspace-metrics" aria-label={t('profile.sessions')}>
            <div>
              <span>{t('study.score')}</span>
              <strong>{stats.detectedMs ? score + '%' : '—'}</strong>
            </div>
            <div>
              <span>{t('study.reminders')}</span>
              <strong>{stats.alerts}</strong>
            </div>
            <div>
              <span>{t('study.active')}</span>
              <strong>{formatClock(stats.detectedMs)}</strong>
            </div>
            <div>
              <span>{t('study.baseline')}</span>
              <strong>{calibrated ? '✓' : '—'}</strong>
            </div>
          </section>
        )}
        <p className="workspace-disclaimer">{t('study.notMedical')}</p>
      </main>
    </div>
  );
}
