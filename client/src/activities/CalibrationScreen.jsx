import { useEffect, useRef } from 'react';
import { Calibration } from '../gaze/Calibration.js';
import { zoneCenter } from '../gaze/features.js';
import { COLORS } from './scenes.js';
import { chime } from '../sound.js';

// Center eken patan gannawa (lamayata lesi), passe wate
const ORDER = [4, 0, 1, 2, 5, 8, 7, 6, 3];
const HOLD_MS = 2200; // ekka point ekaka hitina kalaya
const MOVE_MS = 500; // point deka athara yana kalaya
const SKIP_MS = 700; // lamayage eye eka ball ekata yanna welawa denawa

/**
 * "Implicit" calibration: lamayata "calibrate" kiyala kiyanna ona na.
 * Lamayage kamathi pata thiyena ball ekak zones 9ta hemin yanawa,
 * lamaya eka follow karana gaman features ekathu wenawa.
 */
export default function CalibrationScreen({ tracker, color = 'red', onDone }) {
  const canvasRef = useRef(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cal = new Calibration();
    const fill = COLORS[color] || COLORS.red;
    const per = HOLD_MS + MOVE_MS;
    let start = null;
    let raf;
    let lastIdx = -1;

    const loop = (now) => {
      if (start === null) start = now;
      const t = now - start;
      const idx = Math.floor(t / per);

      if (idx >= ORDER.length) {
        const ok = cal.fit();
        if (ok) tracker.setCalibration(cal);
        onDoneRef.current(ok);
        return;
      }
      if (idx !== lastIdx) {
        lastIdx = idx;
        chime();
      }

      const within = t - idx * per;
      const to = zoneCenter(ORDER[idx], w, h);
      const from = idx === 0 ? to : zoneCenter(ORDER[idx - 1], w, h);
      const k = Math.min(1, within / MOVE_MS);
      const ease = k * k * (3 - 2 * k);
      const x = from.x + (to.x - from.x) * ease;
      const y = from.y + (to.y - from.y) * ease;

      if (within > MOVE_MS + SKIP_MS && tracker.latest.face && tracker.latest.features) {
        cal.addSample(ORDER[idx], tracker.latest.features);
      }

      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);
      const r = Math.min(w, h) * 0.06 * (1 + 0.08 * Math.sin((t / 1000) * 2 * Math.PI * 0.8));
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
      g.addColorStop(0, '#fff');
      g.addColorStop(0.3, fill);
      g.addColorStop(1, fill);
      ctx.fillStyle = g;
      ctx.shadowColor = fill;
      ctx.shadowBlur = r;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // progress (therapist ta, podi alu text)
      ctx.fillStyle = '#444';
      ctx.font = '14px Inter, sans-serif';
      ctx.fillText(`Calibrating ${idx + 1}/9`, 16, h - 16);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [tracker, color]);

  return <canvas ref={canvasRef} className="activity-canvas" />;
}
