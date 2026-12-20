/**
 * Calibration — "Nearest Centroid" classifier eka.
 *
 * Calibration eke di ball eka zones 9 ta yawanawa. Lamaya ball eka balana
 * welawe features ekathu karala, ekka zone ekakatama "average feature" (centroid) ekak hadanawa.
 * Passe aluth feature ekak awama, ethata langama centroid eke zone eka thamai gaze zone eka.
 *
 * Centroid walin godak durin nam -> lamaya screen eka balanne na (-1).
 */
export class Calibration {
  constructor() {
    this.samples = Array.from({ length: 9 }, () => []);
    this.centroids = null;
    this.mean = null;
    this.std = null;
    this.threshold = Infinity;
  }

  addSample(zone, features) {
    if (features && zone >= 0 && zone < 9) this.samples[zone].push(features);
  }

  /** returns true if calibration eka hari */
  fit() {
    const all = this.samples.flat();
    const goodZones = this.samples.filter((s) => s.length >= 5).length;
    if (all.length < 40 || goodZones < 6) return false;

    const dim = all[0].length;
    this.mean = Array.from({ length: dim }, (_, d) => all.reduce((a, f) => a + f[d], 0) / all.length);
    this.std = Array.from({ length: dim }, (_, d) => {
      const v = all.reduce((a, f) => a + (f[d] - this.mean[d]) ** 2, 0) / all.length;
      return Math.sqrt(v) || 1e-3;
    });

    this.centroids = this.samples.map((s) => {
      if (s.length < 5) return null;
      const z = s.map((f) => this.norm(f));
      return Array.from({ length: dim }, (_, d) => z.reduce((a, f) => a + f[d], 0) / z.length);
    });

    // Looking-away threshold: own-centroid distances wala 95th percentile x 2
    const dists = [];
    this.samples.forEach((s, zone) => {
      if (!this.centroids[zone]) return;
      s.forEach((f) => dists.push(this.dist(this.norm(f), this.centroids[zone])));
    });
    dists.sort((a, b) => a - b);
    this.threshold = (dists[Math.floor(dists.length * 0.95)] || 1) * 2;
    return true;
  }

  norm(f) {
    return f.map((v, d) => (v - this.mean[d]) / this.std[d]);
  }

  dist(a, b) {
    return Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0));
  }

  classify(features) {
    if (!this.centroids || !features) return -1;
    const z = this.norm(features);
    let best = -1;
    let bestD = Infinity;
    this.centroids.forEach((c, zone) => {
      if (!c) return;
      const d = this.dist(z, c);
      if (d < bestD) {
        bestD = d;
        best = zone;
      }
    });
    return bestD > this.threshold ? -1 : best;
  }
}
