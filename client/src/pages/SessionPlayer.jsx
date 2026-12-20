import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useLang } from '../i18n.jsx';
import { GazeTracker, MouseGaze } from '../gaze/GazeTracker.js';
import ActivityRunner from '../activities/ActivityRunner.jsx';
import CalibrationScreen from '../activities/CalibrationScreen.jsx';
import { speak } from '../sound.js';

const BREAK_MS = 20000;
const GAP_MS = 1500;

/**
 * Session flow eka:
 *   setup  ->  (calibrating)  ->  running  ->  saving/gap  ->  running ... ->  done
 *                                     \-> break (AI eka "takeBreak" kiwwoth)
 */
export default function SessionPlayer() {
  const { childId } = useParams();
  const navigate = useNavigate();
  const { t, lang: uiLang } = useLang();

  const videoRef = useRef(null);
  const trackerRef = useRef(null);
  const sessionIdRef = useRef(null);
  const trialRef = useRef(0);
  const timersRef = useRef([]);

  const [child, setChild] = useState(null);
  const [familiarImage, setFamiliarImage] = useState(null);
  const [stage, setStage] = useState('setup');
  const [inputMode, setInputMode] = useState(null);
  const [starting, setStarting] = useState(false);
  const [err, setErr] = useState('');
  const [face, setFace] = useState(false);
  const [fps, setFps] = useState(0);
  const [activity, setActivity] = useState(null);
  const [trialNo, setTrialNo] = useState(0);
  const [status, setStatus] = useState({ reward: null, engagement: 'unknown' });
  const [maxTrials, setMaxTrials] = useState(8);
  const [showGaze, setShowGaze] = useState(false);
  const [calibrated, setCalibrated] = useState(false);
  const [breakLeft, setBreakLeft] = useState(0);
  const [pendingNext, setPendingNext] = useState(null);

  const lang = child?.language || uiLang;
  const later = (fn, ms) => timersRef.current.push(setTimeout(fn, ms));

  // ---- Lamayage profile eka load karanawa ----
  useEffect(() => {
    api(`/children/${childId}`)
      .then((c) => {
        setChild(c);
        if (c.familiarImageUrl) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => setFamiliarImage(img);
          img.src = c.familiarImageUrl;
        }
      })
      .catch((e) => setErr(e.message));
    return () => {
      timersRef.current.forEach(clearTimeout);
      trackerRef.current?.stop();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, [childId]);

  // ---- Setup screen eke muna hambuneda kiyala pennanna ----
  useEffect(() => {
    if (stage !== 'setup') return undefined;
    const iv = setInterval(() => {
      setFace(!!trackerRef.current?.latest.face);
      setFps(trackerRef.current?.fps || 0);
    }, 250);
    return () => clearInterval(iv);
  }, [stage]);

  const startInput = async (mode) => {
    setErr('');
    setStarting(true);
    try {
      trackerRef.current?.stop();
      const tracker = mode === 'mouse' ? new MouseGaze() : new GazeTracker();
      await tracker.start(videoRef.current);
      trackerRef.current = tracker;
      setInputMode(mode);
    } catch (e) {
      setErr(`Camera / model error: ${e.message}. Try "Mouse demo mode".`);
    } finally {
      setStarting(false);
    }
  };

  const enterFullscreen = () => document.documentElement.requestFullscreen?.().catch(() => {});

  const beginSession = async (wasCalibrated) => {
    try {
      setStage('saving');
      const r = await api('/sessions', { method: 'POST', body: { childId, calibrated: wasCalibrated } });
      sessionIdRef.current = r.sessionId;
      trialRef.current = 1;
      setTrialNo(1);
      setActivity(r.next);
      setStage('running');
    } catch (e) {
      setErr(e.message);
      setStage('setup');
    }
  };

  const finish = useCallback(async () => {
    timersRef.current.forEach(clearTimeout);
    setStage('done');
    speak(lang, 'done');
    if (sessionIdRef.current) await api(`/sessions/${sessionIdRef.current}/end`, { method: 'POST' }).catch(() => {});
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }, [lang]);

  const goNext = (next) => {
    trialRef.current += 1;
    setTrialNo(trialRef.current);
    setActivity(next);
    setStage('running');
  };

  // ---- Ekka activity ekak iwara unama ----
  const handleTrialDone = async (metrics) => {
    setStage('saving');
    try {
      const r = await api(`/sessions/${sessionIdRef.current}/trials`, {
        method: 'POST',
        body: { activity, metrics },
      });
      setStatus({ reward: r.reward, engagement: r.engagement });

      if (trialRef.current >= maxTrials) return finish();

      if (r.takeBreak) {
        api(`/sessions/${sessionIdRef.current}/break`, { method: 'POST' }).catch(() => {});
        speak(lang, 'break');
        setPendingNext(r.next);
        setStage('break');
        const end = Date.now() + BREAK_MS;
        setBreakLeft(Math.ceil(BREAK_MS / 1000));
        const tick = () => {
          const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
          setBreakLeft(left);
          if (left > 0) later(tick, 500);
          else goNext(r.next);
        };
        later(tick, 500);
        return;
      }
      later(() => goNext(r.next), GAP_MS);
    } catch (e) {
      setErr(e.message);
      finish();
    }
  };

  // Esc = session eka iwara karanawa
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && ['running', 'saving', 'break', 'calibrating'].includes(stage)) finish();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage, finish]);

  const fullScreenStage = ['calibrating', 'running', 'saving', 'break'].includes(stage);

  return (
    <div className={fullScreenStage ? 'player dark' : 'player'}>
      {/* Video eka hama welawema thiyenna ona (gaze tracking walata). Run wenakota hide karanawa. */}
      <video ref={videoRef} className={stage === 'setup' && inputMode === 'webcam' ? 'preview' : 'video-hidden'} />

      {stage === 'setup' && (
        <div className="container">
          <button className="btn btn-ghost" onClick={() => navigate(`/children/${childId}`)}>
            ← {t('backToChild')}
          </button>
          <div className="card setup-card">
            <h2>{child ? child.name : t('loading')}</h2>
            <p className="muted">{t('setupHelp')}</p>
            <div className="actions">
              <button className="btn" disabled={starting} onClick={() => startInput('webcam')}>
                📷 {t('useWebcam')}
              </button>
              <button className="btn btn-ghost" disabled={starting} onClick={() => startInput('mouse')}>
                🖱 {t('useMouse')}
              </button>
            </div>
            {starting && <p className="muted">{t('loading')} (MediaPipe model)</p>}
            {inputMode && (
              <p className={face ? 'ok' : 'warn'}>
                {inputMode === 'mouse' ? 'Mouse mode ✓' : face ? t('faceFound') : t('faceNotFound')} · {fps} fps
              </p>
            )}
            <div className="settings">
              <label>
                {t('trials')}
                <input type="number" min="1" max="30" value={maxTrials} onChange={(e) => setMaxTrials(Math.max(1, Number(e.target.value) || 1))} />
              </label>
              <label className="check">
                <input type="checkbox" checked={showGaze} onChange={(e) => setShowGaze(e.target.checked)} />
                Show gaze zone (therapist)
              </label>
            </div>
            {inputMode && (
              <div className="actions">
                {inputMode === 'webcam' && (
                  <button
                    className="btn btn-big"
                    disabled={!child}
                    onClick={() => {
                      enterFullscreen();
                      setStage('calibrating');
                    }}
                  >
                    🎯 {t('calibrate')}
                  </button>
                )}
                <button
                  className="btn btn-ghost"
                  disabled={!child}
                  onClick={() => {
                    enterFullscreen();
                    beginSession(false);
                  }}
                >
                  {inputMode === 'webcam' ? t('skipCalibration') : `▶ ${t('startSession')}`}
                </button>
              </div>
            )}
            {err && <p className="error">{err}</p>}
          </div>
        </div>
      )}

      {stage === 'calibrating' && (
        <CalibrationScreen
          tracker={trackerRef.current}
          color={child?.preferredColor}
          onDone={(ok) => {
            setCalibrated(ok);
            beginSession(ok);
          }}
        />
      )}

      {stage === 'running' && activity && (
        <ActivityRunner
          key={trialNo}
          activity={activity}
          tracker={trackerRef.current}
          lang={lang}
          familiarImage={familiarImage}
          showGaze={showGaze}
          onDone={handleTrialDone}
        />
      )}

      {stage === 'break' && (
        <div className="break-screen">
          <p>
            {t('breakTime')} · {breakLeft}s
          </p>
          <button className="btn btn-ghost" onClick={() => { timersRef.current.forEach(clearTimeout); goNext(pendingNext); }}>
            ▶
          </button>
        </div>
      )}

      {/* Therapist overlay — adu contrast, lamayage awadhanaya ganna epa */}
      {fullScreenStage && stage !== 'calibrating' && (
        <div className="therapist-overlay">
          {t('trials')} {trialNo}/{maxTrials}
          {status.reward !== null && status.reward !== undefined && ` · score ${status.reward}`}
          {` · ${status.engagement}`}
          {calibrated ? ' · calibrated' : ''}
          <button onClick={finish}>{t('end')} (Esc)</button>
        </div>
      )}

      {stage === 'done' && (
        <div className="container">
          <div className="card setup-card">
            <h2>🎉 {t('finished')}</h2>
            <p className="muted">
              {trialRef.current} {t('trials')}
            </p>
            {err && <p className="error">{err}</p>}
            <button className="btn btn-big" onClick={() => navigate(`/children/${childId}`)}>
              📊 {t('progress')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
