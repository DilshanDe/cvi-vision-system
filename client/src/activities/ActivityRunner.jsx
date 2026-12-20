import { useEffect, useRef } from 'react';
import { createScene } from './scenes.js';
import { chime, speak } from '../sound.js';
import { zoneCenter } from '../gaze/features.js';

/**
 * Ekka activity ekak (trial ekak) run karala metrics calculate karanawa:
 *
 *   latencyMs     — activity eka pennala lamaya target eka palamu paara baluwe kochchara welawakin da
 *   fixationMs    — target eka balan hitiya mulu kalaya
 *   lookAwayCount — target eken ain wela giya paara gana
 *   faceMissingMs — camera eke muna nopeni hitiya kalaya
 *   zoneHeatmap   — screen eke zones 9 balapu kalaye pratishathaya
 */
export default function ActivityRunner({ activity, tracker, lang, familiarImage, showGaze, onDone }) {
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

    const params = activity.params || {};
    const duration = params.durationMs || 12000;
    const scene = createScene(activity.type, params, w, h, { familiarImage });

    const m = { latencyMs: null, fixationMs: 0, lookAwayCount: 0, faceMissingMs: 0, zoneMs: Array(9).fill(0) };
    let start = null;
    let last = null;
    let wasOn = false;
    let lastCue = -Infinity;
    let raf;
    let finished = false;

    speak(lang, 'look');

    const finish = () => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(raf);
      const total = m.zoneMs.reduce((a, b) => a + b, 0) || 1;
      onDoneRef.current({
        latencyMs: m.latencyMs,
        fixationMs: Math.round(m.fixationMs),
        lookAwayCount: m.lookAwayCount,
        faceMissingMs: Math.round(m.faceMissingMs),
        durationMs: duration,
        zoneHeatmap: m.zoneMs.map((v) => +(v / total).toFixed(3)),
      });
    };

    const loop = (now) => {
      if (start === null) {
        start = now;
        last = now;
      }
      const dt = Math.min(100, now - last); // tab switch walin loku dt enna epa
      last = now;
      const t = now - start;

      const g = tracker?.latest || { face: false, zone: -1 };
      const targetZones = scene.targetZones();
      const onTarget = g.face && g.zone >= 0 && targetZones.includes(g.zone);

      if (!g.face) m.faceMissingMs += dt;
      else if (g.zone >= 0) m.zoneMs[g.zone] += dt;

      if (onTarget) {
        if (m.latencyMs === null) m.latencyMs = Math.round(t);
        m.fixationMs += dt;
        if (t - lastCue > 4000) {
          chime();
          speak(lang, 'good');
          lastCue = t;
        }
      }
      if (wasOn && !onTarget) m.lookAwayCount += 1;
      wasOn = onTarget;

      scene.update(t, onTarget, dt);
      scene.draw(ctx, t);

      // Therapist debug view: lamaya balana zone eka (lamayata penne na tharam mridu)
      if (showGaze && g.zone >= 0) {
        const c = zoneCenter(g.zone, w, h);
        ctx.strokeStyle = 'rgba(120,120,120,0.5)';
        ctx.lineWidth = 2;
        ctx.strokeRect(c.x - w / 6 + 4, c.y - h / 6 + 4, w / 3 - 8, h / 3 - 8);
      }

      if (t >= duration) return finish();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      finished = true;
      cancelAnimationFrame(raf);
    };
    // activity eka wenas unoth witharak aluthin patan gannawa
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activity]);

  return <canvas ref={canvasRef} className="activity-canvas" />;
}
