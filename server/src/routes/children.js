import { Router } from 'express';
import mongoose from 'mongoose';
import Child from '../models/Child.js';
import Session from '../models/Session.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { rewardFromMetrics } from '../services/adaptive.js';

const router = Router();
router.use(requireAuth);

const EDITABLE = ['name', 'ageYears', 'cviPhase', 'preferredColor', 'preferredField', 'language', 'familiarImageUrl', 'notes', 'parentEmails'];

function pick(body) {
  const out = {};
  for (const k of EDITABLE) if (body[k] !== undefined) out[k] = body[k];
  if (typeof out.parentEmails === 'string') {
    out.parentEmails = out.parentEmails.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  }
  return out;
}

// Therapist = thamange lamayin, Parent = parentEmails eke thamange email eka thiyena lamayin
export function canAccess(child, user) {
  if (!child) return false;
  if (user.role === 'therapist') return child.therapist.toString() === user.id;
  return (child.parentEmails || []).includes(user.email);
}

export async function loadChild(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ message: 'Invalid id' });
    return null;
  }
  const child = await Child.findById(req.params.id);
  if (!canAccess(child, req.user)) {
    res.status(404).json({ message: 'Child not found' });
    return null;
  }
  return child;
}

// GET /api/children
router.get('/', async (req, res, next) => {
  try {
    const q = req.user.role === 'therapist' ? { therapist: req.user.id } : { parentEmails: req.user.email };
    res.json(await Child.find(q).sort({ createdAt: -1 }));
  } catch (e) {
    next(e);
  }
});

// POST /api/children  (therapist witharai)
router.post('/', requireRole('therapist'), async (req, res, next) => {
  try {
    const data = pick(req.body);
    if (!data.name) return res.status(400).json({ message: 'Name required' });
    res.status(201).json(await Child.create({ ...data, therapist: req.user.id }));
  } catch (e) {
    next(e);
  }
});

// GET /api/children/:id
router.get('/:id', async (req, res, next) => {
  try {
    const child = await loadChild(req, res);
    if (child) res.json(child);
  } catch (e) {
    next(e);
  }
});

// PUT /api/children/:id
router.put('/:id', requireRole('therapist'), async (req, res, next) => {
  try {
    const child = await loadChild(req, res);
    if (!child) return;
    Object.assign(child, pick(req.body));
    await child.save();
    res.json(child);
  } catch (e) {
    next(e);
  }
});

// DELETE /api/children/:id
router.delete('/:id', requireRole('therapist'), async (req, res, next) => {
  try {
    const child = await loadChild(req, res);
    if (!child) return;
    await Session.deleteMany({ child: child._id });
    await child.deleteOne();
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

// GET /api/children/:id/progress  -> Dashboard graphs walata
router.get('/:id/progress', async (req, res, next) => {
  try {
    const child = await loadChild(req, res);
    if (!child) return;
    const sessions = await Session.find({ child: child._id }).sort({ startedAt: 1 }).lean();

    const heatmap = Array(9).fill(0);
    const rows = sessions
      .filter((s) => s.trials?.length)
      .map((s, i) => {
        const lats = s.trials.map((t) => t.metrics?.latencyMs).filter((v) => v !== null && v !== undefined);
        const fixes = s.trials.map((t) => t.metrics?.fixationMs || 0);
        s.trials.forEach((t) => (t.metrics?.zoneHeatmap || []).forEach((v, z) => (heatmap[z] += v || 0)));
        const rewards = s.trials.map((t) => t.reward ?? rewardFromMetrics(t.metrics));
        return {
          session: i + 1,
          sessionId: s._id,
          date: s.startedAt,
          trials: s.trials.length,
          avgLatencyS: lats.length ? +(lats.reduce((a, b) => a + b, 0) / lats.length / 1000).toFixed(2) : null,
          avgFixationS: +(fixes.reduce((a, b) => a + b, 0) / fixes.length / 1000).toFixed(2),
          lookedRatio: +(lats.length / s.trials.length).toFixed(2),
          avgReward: +(rewards.reduce((a, b) => a + b, 0) / rewards.length).toFixed(3),
          engagedRatio: +(s.trials.filter((t) => t.engagement === 'engaged').length / s.trials.length).toFixed(2),
          breaks: s.breaks || 0,
        };
      });

    const total = heatmap.reduce((a, b) => a + b, 0) || 1;
    res.json({
      child,
      sessions: rows,
      heatmap: heatmap.map((v) => +(v / total).toFixed(3)),
    });
  } catch (e) {
    next(e);
  }
});

export default router;
