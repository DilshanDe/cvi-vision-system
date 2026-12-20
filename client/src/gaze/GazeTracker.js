import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { extractFeatures, fallbackZone } from './features.js';

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

/**
 * GazeTracker — Webcam + MediaPipe walin lamaya screen eke koi zone eka (0..8) balanawada kiyala hoyanawa.
 *
 * 🔒 PRIVACY: Video eka kohetawath yawanne na. Okkoma browser eka athule.
 *    Server ekata yanne numbers (latency, fixation, heatmap) witharai.
 *
 * Use:
 *   const tracker = new GazeTracker();
 *   await tracker.start(videoElement);
 *   tracker.latest  // { face: true, features: [...], zone: 4, t: 1234 }
 */
export class GazeTracker {
  constructor() {
    this.video = null;
    this.stream = null;
    this.landmarker = null;
    this.running = false;
    this.calibration = null;
    this.smoothed = null;
    this.latest = { face: false, features: null, zone: -1, t: 0 };
    this.fps = 0;
    this._frames = 0;
    this._fpsT = performance.now();
    this._lastVideoTime = -1;
    this.mode = 'webcam';
  }

  async start(videoEl) {
    this.video = videoEl;
    this.stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480, facingMode: 'user' },
      audio: false,
    });
    videoEl.srcObject = this.stream;
    videoEl.muted = true;
    videoEl.playsInline = true;
    await videoEl.play();

    const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
    const options = (delegate) => ({
      baseOptions: { modelAssetPath: MODEL_URL, delegate },
      runningMode: 'VIDEO',
      numFaces: 1,
    });
    try {
      this.landmarker = await FaceLandmarker.createFromOptions(fileset, options('GPU'));
    } catch {
      this.landmarker = await FaceLandmarker.createFromOptions(fileset, options('CPU'));
    }

    this.running = true;
    this._loop();
  }

  setCalibration(cal) {
    this.calibration = cal;
  }

  _loop = () => {
    if (!this.running) return;
    const v = this.video;
    if (v && v.readyState >= 2 && v.currentTime !== this._lastVideoTime) {
      this._lastVideoTime = v.currentTime;
      const now = performance.now();
      try {
        const res = this.landmarker.detectForVideo(v, now);
        this._process(res, now);
      } catch (e) {
        console.warn('Gaze frame error', e);
      }
      this._countFps(now);
    }
    this._raf = requestAnimationFrame(this._loop);
  };

  _process(res, t) {
    const lm = res?.faceLandmarks?.[0];
    if (!lm) {
      this.latest = { face: false, features: null, zone: -1, t };
      return;
    }
    const f = extractFeatures(lm);
    // Exponential moving average — gaze eka "hollana" eka adu karanna
    const alpha = 0.35;
    this.smoothed = this.smoothed ? this.smoothed.map((v, i) => v + alpha * (f[i] - v)) : f;
    const zone = this.calibration ? this.calibration.classify(this.smoothed) : fallbackZone(this.smoothed);
    this.latest = { face: true, features: this.smoothed, zone, t };
  }

  _countFps(now) {
    this._frames++;
    if (now - this._fpsT >= 1000) {
      this.fps = this._frames;
      this._frames = 0;
      this._fpsT = now;
    }
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this._raf);
    this.stream?.getTracks().forEach((tr) => tr.stop());
    try {
      this.landmarker?.close();
    } catch {
      /* ignore */
    }
  }
}

/**
 * MouseGaze — webcam nathuwa demo / testing karanna.
 * Mouse eka thiyena thana = lamaya balana thana kiyala hithanawa.
 * (Viva demo ekata saha development walata hondai.)
 */
export class MouseGaze {
  constructor() {
    this.mode = 'mouse';
    this.fps = 60;
    this.latest = { face: false, features: null, zone: -1, t: 0 };
    this.calibration = null;
    this._onMove = (e) => {
      const col = Math.min(2, Math.floor((e.clientX / window.innerWidth) * 3));
      const row = Math.min(2, Math.floor((e.clientY / window.innerHeight) * 3));
      this.latest = { face: true, features: null, zone: row * 3 + col, t: performance.now() };
    };
    this._onLeave = () => (this.latest = { face: false, features: null, zone: -1, t: performance.now() });
  }

  async start() {
    window.addEventListener('mousemove', this._onMove);
    document.addEventListener('mouseleave', this._onLeave);
  }

  setCalibration() {}

  stop() {
    window.removeEventListener('mousemove', this._onMove);
    document.removeEventListener('mouseleave', this._onLeave);
  }
}
