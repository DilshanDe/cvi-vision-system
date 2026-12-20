/**
 * CVI-friendly activity scenes (Canvas 2D).
 *
 * CVI Design Rules (hama scene ekakatama):
 *   ✔ Kalu background (visual complexity adu)
 *   ✔ Lamayage kamathi pata (rathu / kaha ...) target ekata
 *   ✔ Hemin chalanaya (movement attract karanawa)
 *   ✔ Glow pulse 0.8 Hz witharai — FLASH NA (seizure safety: < 3 Hz)
 *   ✔ Lamaya baluwama target eka loku wela "prathichara" denawa
 *
 * Scene types:
 *   ball   (Phase I)   — eka dilisena object ekak
 *   choose (Phase II)  — hurupurudu (familiar) target eka + adu salience distractors
 *   find   (Phase III) — complex background ekaka target eka hoyanna
 */
import { zonesForCircle } from '../gaze/features.js';

export const COLORS = {
  red: '#ff2a2a',
  yellow: '#ffd400',
  green: '#22dd55',
  blue: '#2f7bff',
  pink: '#ff4fb8',
  orange: '#ff8a00',
};

const PULSE_HZ = 0.8;
const fieldX = (field, w) => (field === 'left' ? w / 6 : field === 'right' ? (5 * w) / 6 : w / 2);
const clear = (ctx, w, h) => {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
};

function drawShinyCircle(ctx, x, y, r, color, glow = 1) {
  const halo = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 2.2);
  halo.addColorStop(0, color + 'aa');
  halo.addColorStop(1, color + '00');
  ctx.globalAlpha = 0.6 * glow;
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  const body = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.25, color);
  body.addColorStop(1, color);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawStar(ctx, x, y, r, color, rotation = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = r * 0.6;
  ctx.fill();
  ctx.restore();
}

function drawSparkles(ctx, x, y, r, t, color) {
  for (let i = 0; i < 6; i++) {
    const a = t * 0.0008 + (i * Math.PI) / 3;
    drawStar(ctx, x + Math.cos(a) * r * 1.7, y + Math.sin(a) * r * 1.7, r * 0.15, color, a);
  }
}

function drawFamiliarImage(ctx, img, x, y, r, color) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  const s = Math.max((2 * r) / img.width, (2 * r) / img.height);
  ctx.drawImage(img, x - (img.width * s) / 2, y - (img.height * s) / 2, img.width * s, img.height * s);
  ctx.restore();
  ctx.lineWidth = r * 0.12;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
}

// ---------------------------------------------------------------- Phase I: Shiny Ball
function ballScene(p, w, h) {
  const color = COLORS[p.color] || COLORS.red;
  const baseR = Math.min(w, h) * 0.12 * (p.size || 1);
  const speed = p.speed || 0.3;
  const cx = fieldX(p.field, w);
  let x = cx;
  let y = h / 2;
  let gazed = 0;

  return {
    update(t, onTarget, dt) {
      if (p.complexity >= 3 || p.field === 'any') {
        // Loku path ekak — screen eka purama hemin yanawa (tracking practice)
        x = w / 2 + Math.sin(t * 0.001 * speed) * w * 0.36;
        y = h / 2 + Math.sin(t * 0.0014 * speed) * h * 0.28;
      } else {
        // Kamathi field eka athule podi chalanayak
        const amp = (p.complexity >= 2 ? 0.1 : 0.04) * w;
        x = cx + Math.sin(t * 0.0012 * speed) * amp;
        y = h / 2 + Math.cos(t * 0.0009 * speed) * amp * 0.7;
      }
      gazed += ((onTarget ? 1 : 0) - gazed) * Math.min(1, dt / 250);
    },
    draw(ctx, t) {
      clear(ctx, w, h);
      const pulse = 1 + 0.06 * Math.sin((t / 1000) * 2 * Math.PI * PULSE_HZ);
      const r = baseR * pulse * (1 + 0.4 * gazed);
      drawShinyCircle(ctx, x, y, r, color, 1 + gazed);
      if (gazed > 0.5) drawSparkles(ctx, x, y, r, t, '#ffffff');
    },
    targetZones() {
      return zonesForCircle(x, y, baseR * 1.2, w, h);
    },
  };
}

// ---------------------------------------------------------------- Phase II: Choose the familiar
function chooseScene(p, w, h, opts) {
  const color = COLORS[p.color] || COLORS.red;
  const slots = p.complexity >= 2 ? 3 : 2;
  const xs = slots === 3 ? [w / 6, w / 2, (5 * w) / 6] : [w * 0.25, w * 0.75];
  const targetIdx = Math.floor(Math.random() * slots);
  const r = Math.min(w, h) * 0.13 * (p.size || 1);
  const speed = p.speed || 0.3;
  const img = opts.familiarImage;
  let gazed = 0;
  let ty = h / 2;

  return {
    update(t, onTarget, dt) {
      ty = h / 2 + Math.sin(t * 0.0015 * speed) * h * 0.05;
      gazed += ((onTarget ? 1 : 0) - gazed) * Math.min(1, dt / 250);
    },
    draw(ctx, t) {
      clear(ctx, w, h);
      xs.forEach((x, i) => {
        if (i === targetIdx) {
          const pulse = 1 + 0.05 * Math.sin((t / 1000) * 2 * Math.PI * PULSE_HZ);
          const rr = r * pulse * (1 + 0.3 * gazed);
          if (img) drawFamiliarImage(ctx, img, x, ty, rr, color);
          else drawStar(ctx, x, ty, rr * 1.2, color, Math.sin(t * 0.0005) * 0.2);
          if (gazed > 0.5) drawSparkles(ctx, x, ty, rr, t, color);
        } else {
          // Distractor — adu salience (alu pata, glow na)
          ctx.fillStyle = p.complexity >= 2 ? '#6b6b6b' : '#444';
          ctx.beginPath();
          ctx.arc(x, h / 2, r * 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    },
    targetZones() {
      return zonesForCircle(xs[targetIdx], ty, r * 1.1, w, h);
    },
  };
}

// ---------------------------------------------------------------- Phase III: Find in complexity
function findScene(p, w, h) {
  const color = COLORS[p.color] || COLORS.red;
  const others = Object.values(COLORS).filter((c) => c !== color);
  const r = Math.min(w, h) * 0.08 * (p.size || 1);
  const speed = p.speed || 0.3;
  const margin = r * 2;
  const rand = (a, b) => a + Math.random() * (b - a);

  const target = { x: rand(margin, w - margin), y: rand(margin, h - margin) };
  const distractors = [];
  const count = p.complexity * 4;
  let tries = 0;
  while (distractors.length < count && tries++ < 500) {
    const d = { x: rand(margin, w - margin), y: rand(margin, h - margin) };
    const far = [target, ...distractors].every((o) => Math.hypot(o.x - d.x, o.y - d.y) > r * 3);
    if (far) distractors.push({ ...d, c: others[distractors.length % others.length], shape: distractors.length % 3 });
  }
  let gazed = 0;
  let tx = target.x;
  let ty = target.y;

  function drawBackground(ctx) {
    clear(ctx, w, h);
    if (p.complexity >= 2) {
      ctx.strokeStyle = '#1e1e1e';
      ctx.lineWidth = 2;
      for (let x = 0; x < w; x += 60) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 60) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    }
    if (p.complexity >= 3) {
      ctx.globalAlpha = 0.08;
      others.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect((i * w) / others.length, 0, w / others.length, h);
      });
      ctx.globalAlpha = 1;
    }
  }

  return {
    update(t, onTarget, dt) {
      tx = target.x + Math.sin(t * 0.0012 * speed) * r * 0.6;
      ty = target.y + Math.cos(t * 0.001 * speed) * r * 0.6;
      gazed += ((onTarget ? 1 : 0) - gazed) * Math.min(1, dt / 250);
    },
    draw(ctx, t) {
      drawBackground(ctx);
      distractors.forEach((d) => {
        ctx.fillStyle = d.c;
        ctx.globalAlpha = 0.75;
        if (d.shape === 0) {
          ctx.beginPath();
          ctx.arc(d.x, d.y, r * 0.8, 0, Math.PI * 2);
          ctx.fill();
        } else if (d.shape === 1) ctx.fillRect(d.x - r * 0.7, d.y - r * 0.7, r * 1.4, r * 1.4);
        else {
          ctx.beginPath();
          ctx.moveTo(d.x, d.y - r * 0.9);
          ctx.lineTo(d.x + r * 0.8, d.y + r * 0.7);
          ctx.lineTo(d.x - r * 0.8, d.y + r * 0.7);
          ctx.closePath();
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      });
      const pulse = 1 + 0.06 * Math.sin((t / 1000) * 2 * Math.PI * PULSE_HZ);
      drawStar(ctx, tx, ty, r * 1.3 * pulse * (1 + 0.35 * gazed), color, t * 0.0003);
      if (gazed > 0.5) drawSparkles(ctx, tx, ty, r * 1.2, t, color);
    },
    targetZones() {
      return zonesForCircle(tx, ty, r * 1.3, w, h);
    },
  };
}

export function createScene(type, params, w, h, opts = {}) {
  if (type === 'choose') return chooseScene(params, w, h, opts);
  if (type === 'find') return findScene(params, w, h);
  return ballScene(params, w, h);
}
