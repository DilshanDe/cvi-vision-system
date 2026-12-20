/**
 * MediaPipe Face Landmarker eken ena landmarks 478 walin
 * "gaze features" 4k hadanawa:
 *
 *   hRatio : iris eka eye corners deka athara thiyena thana (0 = eka kone, 1 = anith kone)
 *   vRatio : iris eka upper/lower eyelid athara thiyena thana
 *   headX  : nose eka muna mada indan kochchara wam/dakunata harila da (head turn)
 *   headY  : nose eka udata/pahalata (head tilt)
 *
 * Landmark index (MediaPipe face mesh):
 *   Image eke wam pethe eye (subject ge dakunu eye): outer 33, inner 133, top 159, bottom 145, iris 468
 *   Image eke dakunu pethe eye (subject ge wam eye): inner 362, outer 263, top 386, bottom 374, iris 473
 *   Nose tip 1, cheeks 234 / 454, forehead 10, chin 152
 */

const safeDiv = (a, b) => (Math.abs(b) < 1e-6 ? 0.5 : a / b);

export function extractFeatures(lm) {
  if (!lm || lm.length < 478) return null;
  const p = (i) => lm[i];

  const hRight = safeDiv(p(468).x - p(33).x, p(133).x - p(33).x);
  const hLeft = safeDiv(p(473).x - p(362).x, p(263).x - p(362).x);
  const vRight = safeDiv(p(468).y - p(159).y, p(145).y - p(159).y);
  const vLeft = safeDiv(p(473).y - p(386).y, p(374).y - p(386).y);

  const faceW = p(454).x - p(234).x;
  const faceH = p(152).y - p(10).y;
  const cx = (p(454).x + p(234).x) / 2;
  const cy = (p(152).y + p(10).y) / 2;

  return [
    (hRight + hLeft) / 2, // hRatio
    (vRight + vLeft) / 2, // vRatio
    safeDiv(p(1).x - cx, faceW), // headX
    safeDiv(p(1).y - cy, faceH), // headY
  ];
}

/**
 * Calibration na nam use karana approximate zone eka (3x3 grid).
 * Note: camera image eka mirror nathi nisa, lamaya screen eke DAKUNU pethata
 * baladdi iris eka image eke WAM pethata yanawa (hRatio adu wenawa).
 */
export function fallbackZone(f) {
  if (!f) return -1;
  const [hR, vR, headX, headY] = f;
  const h = hR - 0.5 + headX * 1.5;
  const v = (vR - 0.5) * 0.6 + headY * 1.5;
  const col = h < -0.06 ? 2 : h > 0.06 ? 0 : 1;
  const row = v < -0.05 ? 0 : v > 0.07 ? 2 : 1;
  return row * 3 + col;
}

/** Screen position -> zone index (0..8) */
export function zoneOf(x, y, w, h) {
  const col = Math.min(2, Math.max(0, Math.floor((x / w) * 3)));
  const row = Math.min(2, Math.max(0, Math.floor((y / h) * 3)));
  return row * 3 + col;
}

/** Zone index -> zone eke center point eka */
export function zoneCenter(zone, w, h) {
  const col = zone % 3;
  const row = Math.floor(zone / 3);
  return { x: (col + 0.5) * (w / 3), y: (row + 0.5) * (h / 3) };
}

/** Circle ekak touch karana zones okkoma (target eka zones dekaka athara thiyenna puluwan) */
export function zonesForCircle(x, y, r, w, h) {
  const zones = new Set();
  for (const [dx, dy] of [[0, 0], [-r, 0], [r, 0], [0, -r], [0, r]]) {
    const px = x + dx;
    const py = y + dy;
    if (px >= 0 && px <= w && py >= 0 && py <= h) zones.add(zoneOf(px, py, w, h));
  }
  return [...zones];
}
