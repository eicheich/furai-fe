import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Camera, CameraOff, ShieldCheck, Volume2, VolumeX, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { changeLanguage } from '../i18n';
import { CalibratedPostureDetector, ensureMediaPipeLoaded, extractPostureFeatures } from '../utils/postureEngine';
import { advanceStudyFlow, createStudyFlow, formatClock } from '../utils/studyFlow';
import { saveCalibrationToDb, saveStudySessionToDb } from '../utils/db';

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
  } catch { /* Browsers may block sound without interaction. */ }
}

function storedBaseline() {
  try {
    const value = JSON.parse(localStorage.getItem('furai_posture_baseline') || 'null');
    return Number.isFinite(value?.headHeight) && value.headHeight > 0 && Number.isFinite(value?.shoulderWidth) ? value : null;
  } catch { return null; }
}

export default function StudyPage({ user, onBackToHome, onOpenProfile }) {
  const { t, i18n } = useTranslation();
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const poseRef = useRef(null);
  const frameRef = useRef(null);
  const detectorRef = useRef(null);
  const postureRef = useRef('out_of_frame');
  const cameraRef = useRef(false);
  const statsRef = useRef({ uprightMs: 0, detectedMs: 0, alerts: 0 });
  const flowRef = useRef(createStudyFlow());
  const soundRef = useRef(localStorage.getItem('furai_pref_sound') !== 'false');
  const [cameraState, setCameraState] = useState('off');
  const [posture, setPosture] = useState('out_of_frame');
  const [calibrating, setCalibrating] = useState(false);
  const [calibrationProgress, setCalibrationProgress] = useState(0);
  const [calibrated, setCalibrated] = useState(Boolean(storedBaseline()));
  const [notice, setNotice] = useState('');
  const [flow, setFlow] = useState(flowRef.current);
  const [stats, setStats] = useState(statsRef.current);
  const [sound, setSound] = useState(soundRef.current);

  const saveFocus = (snapshot, reason) => {
    if (!user?.id || snapshot.focusElapsedMs < 1000) return;
    const actual = Math.min(1500, Math.floor(snapshot.focusElapsedMs / 1000));
    const upright = Math.min(actual, Math.floor(statsRef.current.uprightMs / 1000));
    const detected = Math.min(actual, Math.floor(statsRef.current.detectedMs / 1000));
    saveStudySessionToDb({
      mode: 'focus', status: reason === 'completed' ? 'completed' : 'skipped',
      sprintNumber: snapshot.sprint, plannedDurationSec: 1500, actualDurationSec: actual,
      uprightSeconds: upright, slouchSeconds: Math.max(0, detected - upright),
      slouchAlertCount: statsRef.current.alerts,
    }).catch((error) => console.warn('Session save failed:', error));
    statsRef.current = { uprightMs: 0, detectedMs: 0, alerts: 0 };
    setStats(statsRef.current);
  };

  useEffect(() => {
    const timer = setInterval(() => {
      const previous = flowRef.current;
      const now = Date.now();
      const present = !document.hidden && (postureRef.current === 'aligned' || postureRef.current === 'slouching');
      const next = advanceStudyFlow(previous, { now, present, ready: cameraRef.current && !detectorRef.current?.calibrating });
      if (previous.phase === 'focus' && next.phase === 'break') {
        saveFocus(next, next.breakReason);
        if (soundRef.current) cue();
      }
      if (previous.phase === 'waiting' && next.phase === 'focus' && soundRef.current) cue();
      if (previous.phase === 'focus' && next.phase === 'focus' && present) {
        const elapsed = Math.max(0, next.focusElapsedMs - previous.focusElapsedMs);
        statsRef.current.detectedMs += elapsed;
        if (postureRef.current === 'aligned') statsRef.current.uprightMs += elapsed;
        setStats({ ...statsRef.current });
      }
      flowRef.current = next;
      setFlow(next);
    }, 250);
    return () => clearInterval(timer);
  }, [user?.id]);

  const stopCamera = () => {
    cameraRef.current = false;
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    if (poseRef.current) { try { poseRef.current.close(); } catch {} }
    poseRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    if (flowRef.current.phase === 'focus') saveFocus(flowRef.current, 'away');
    flowRef.current = createStudyFlow();
    setFlow(flowRef.current);
    postureRef.current = 'out_of_frame';
    setPosture('out_of_frame');
    setCalibrating(false);
    setCameraState('off');
  };

  useEffect(() => () => {
    if (flowRef.current.phase === 'focus') saveFocus(flowRef.current, 'away');
    cameraRef.current = false;
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    if (poseRef.current) { try { poseRef.current.close(); } catch {} }
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const startCamera = async () => {
    if (cameraRef.current || cameraState === 'loading') return;
    setCameraState('loading');
    setNotice('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false });
      streamRef.current = stream;
      const loaded = await ensureMediaPipeLoaded();
      if (!loaded) { stream.getTracks().forEach((track) => track.stop()); streamRef.current = null; setCameraState('model-error'); return; }
      const video = videoRef.current;
      video.srcObject = stream;
      await video.play();
      const baseline = storedBaseline();
      const detector = new CalibratedPostureDetector({ baseline, sensitivity: localStorage.getItem('furai_pref_sens') || 'medium' });
      detectorRef.current = detector;
      if (!baseline) { detector.startCalibration(); setCalibrating(true); }
      const pose = new window.Pose({ locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose@0.5.1675469404/${file}` });
      pose.setOptions({ modelComplexity: 1, smoothLandmarks: true, minDetectionConfidence: 0.65, minTrackingConfidence: 0.65 });
      pose.onResults((results) => {
        if (!cameraRef.current) return;
        const features = extractPostureFeatures(results.poseLandmarks, video.videoWidth, video.videoHeight);
        const result = detector.processFrame(features);
        if (result.state !== postureRef.current) { postureRef.current = result.state; setPosture(result.state); }
        if (result.state === 'calibrating') {
          setCalibrationProgress(result.progress);
          if (result.retryCalibration) setNotice('calibrationRetry');
        }
        if (result.justFinishedCalibration) {
          localStorage.setItem('furai_posture_baseline', JSON.stringify(result.baseline));
          setCalibrated(true);
          setCalibrating(false);
          setNotice('calibrationDone');
          saveCalibrationToDb({ ratio: result.baseline.headHeight, widthRel: result.baseline.shoulderWidth, tilt: features.tilt }).catch((error) => console.warn('Calibration save failed:', error));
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
      cameraRef.current = true;
      setCameraState('on');
      let lastFrame = 0;
      let busy = false;
      let failedFrames = 0;
      const loop = async (now) => {
        if (!cameraRef.current) return;
        if (!busy && video.readyState >= 2 && now - lastFrame >= 100) {
          busy = true;
          lastFrame = now;
          try { await pose.send({ image: video }); failedFrames = 0; }
          catch (error) {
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
        frameRef.current = requestAnimationFrame(loop);
      };
      frameRef.current = requestAnimationFrame(loop);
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
  const score = stats.detectedMs ? Math.round(stats.uprightMs / stats.detectedMs * 100) : 0;
  const status = cameraState === 'camera-error' ? t('study.cameraError')
    : cameraState === 'model-error' ? t('study.modelError')
    : cameraState === 'loading' ? t('study.loading')
    : cameraState === 'off' ? t('study.ready')
    : calibrating ? t('study.calibrationHelp')
    : flow.phase === 'ready' ? t('study.moveIntoFrame')
    : flow.phase === 'waiting' ? t('study.waiting')
    : flow.phase === 'break' ? t(flow.breakReason === 'away' ? 'study.breakAway' : 'study.breakDone')
    : flow.absentSince ? t('study.absentPending') : t('study.focusStatus');

  return <div className="workspace">
    <header className="workspace-bar"><div className="workspace-wrap workspace-bar__inner">
      <button className="workspace-back" onClick={() => { stopCamera(); onBackToHome(); }} title={t('study.leaveHome')}><ArrowLeft size={17} /> {t('study.back')}</button>
      <strong className="workspace-brand">Furai<span>.</span></strong>
      <div className="workspace-bar__actions">
        <select className="simple-language" aria-label={t('nav.language')} value={i18n.language} onChange={(event) => changeLanguage(event.target.value)}><option value="en">EN</option><option value="id">ID</option></select>
        <button className="workspace-profile" onClick={() => { stopCamera(); onOpenProfile(); }} aria-label={t('study.leaveProfile')} title={t('study.leaveProfile')}>{(user?.name || 'U').trim().charAt(0).toUpperCase()}</button>
      </div>
    </div></header>
    <main className="workspace-wrap workspace-main">
      <div className="workspace-heading"><div><span className="simple-eyebrow">{t('study.title').toUpperCase()}</span><h1>{t('study.posture')}</h1></div><span className={`workspace-phase workspace-phase--${phase}`}>{t(`study.${phase}`)}</span></div>
      <div className="workspace-grid">
        <section className="workspace-camera" aria-label={t('study.posture')}>
          <div className="workspace-camera__stage">
            <video ref={videoRef} autoPlay playsInline muted className="workspace-video" hidden={cameraState !== 'on'} />
            {cameraState !== 'on' && <div className="workspace-camera__empty"><CameraOff size={40} /><p>{t('study.cameraOff')}</p><button className="workspace-start" onClick={startCamera} disabled={cameraState === 'loading'}><Camera size={18} /> {t('study.startCamera')}</button></div>}
            <span className={`workspace-posture workspace-posture--${posture}`}>{cameraState !== 'on' ? t('study.cameraOff') : t(`study.${posture === 'out_of_frame' ? 'away' : posture}`)}</span>
          </div>
          {calibrating && <div className="workspace-calibration"><span>{t('study.calibrating')} {Math.round(calibrationProgress)}%</span><div><i style={{ width: `${calibrationProgress}%` }} /></div><p>{t('study.calibrationHelp')}</p></div>}
          {notice && <p className={`workspace-notice ${notice === 'nudge' ? 'workspace-notice--alert' : ''}`} role="status">{t(`study.${notice}`)}</p>}
          <div className="workspace-camera__footer"><span><ShieldCheck size={16} /> {t('study.local')}</span><div>
            <button className="workspace-icon" onClick={toggleSound} aria-label={t(sound ? 'study.soundOn' : 'study.soundOff')}>{sound ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>
            {cameraState === 'on' && <button className="workspace-secondary" onClick={recalibrate}><RotateCcw size={15} /> {t(calibrated ? 'study.recalibrate' : 'study.calibrate')}</button>}
          </div></div>
        </section>
        <section className="workspace-timer" aria-label={t('study.auto')}>
          <div className="workspace-timer__top"><span className="simple-eyebrow">{t('study.auto').toUpperCase()}</span><span>{t('study.session', { count: flow.sprint })}</span></div>
          <div className="workspace-timer__clock"><span>{t(`study.${phase}`)}</span><strong>{formatClock(flow.remainingMs)}</strong><p aria-live="polite">{status}</p></div>
          {cameraState === 'on' && <div className="workspace-timer__action"><button className="workspace-end" onClick={stopCamera}><CameraOff size={18} /> {t('study.end')}</button></div>}
          <div className="workspace-timer__rule"><strong>{t('study.autoDesc')}</strong><span>{t('study.noManual')}</span></div>
        </section>
      </div>
      <section className="workspace-metrics" aria-label={t('profile.sessions')}>
        <div><span>{t('study.score')}</span><strong>{score}%</strong></div>
        <div><span>{t('study.reminders')}</span><strong>{stats.alerts}</strong></div>
        <div><span>{t('study.active')}</span><strong>{formatClock(stats.detectedMs)}</strong></div>
        <div><span>{t('study.baseline')}</span><strong>{calibrated ? '✓' : '—'}</strong></div>
      </section>
      <p className="workspace-disclaimer">{t('study.notMedical')}</p>
    </main>
  </div>;
}
