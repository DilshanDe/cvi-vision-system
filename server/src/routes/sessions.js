import { Router } from 'express';
import mongoose from 'mongoose';
import Child from '../models/Child.js';
import Session from '../models/Session.js';
import { requireAuth } from '../middleware/auth.js';
import { canAccess } from './children.js';
import { getNextActivity } from '../services/adaptive.js';

const router = Router();
router.use(requireAuth);

async function loadSession(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ message: 'Invalid id' });
    return {};
  }
  const session = await Session.findById(req.params.id);
  const child = session ? await Child.findById(session.child) : null;
  if (!session || !canAccess(child, req.user)) {
    res.status(404).json({ message: 'Session not found' });
    return {};
  }
  return { session, child };
}

function cleanMetrics(m = {}) {
  const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
  return {
    latencyMs: m.latencyMs === null || m.latencyMs === undefined ? null : num(m.latencyMs),
    fixationMs: num(m.fixationMs),
    lookAwayCount: Math.round(num(m.lookAwayCount)),
    faceMissingMs: num(m.faceMissingMs),
    durationMs: num(m.durationMs, 12000),
    zoneHeatmap: Array.isArray(m.zoneHeatmap) && m.zoneHeatmap.length === 9 ? m.zoneHeatmap.map((v) => num(v)) : Array(9).fill(0),
  };
}

// POST /api/sessions  { childId, calibrated }  -> session eka patan gannawa + palamu activity eka
router.post('/', async (req, res, next) => {
  try {
    const { childId, calibrated = false } = req.body;
    if (!mongoose.isValidObjectId(childId)) return res.status(400).json({ message: 'Invalid childId' });
    const child = await Child.findById(childId);
    if (!canAccess(child, req.user)) return res.status(404).json({ message: 'Child not found' });

    const session = await Session.create({ child: child._id, startedBy: req.user.id, calibrated });
    const next = await getNextActivity(child, session);
    res.status(201).json({ sessionId: session._id, child, next });
  } catch (e) {
    next(e);
  }
});

// POST /api/sessions/:id/trials  { activity, metrics } -> trial eka save karala ilaga activity eka denawa
router.post('/:id/trials', async (req, res, next) => {
  try {
    const { session, child } = await loadSession(req, res);
    if (!session) return;
    const { activity = {}, metrics = {} } = req.body;

    session.trials.push({
      activityId: activity.activityId,
      type: activity.type,
      arm: activity.arm,
      params: activity.params,
      metrics: cleanMetrics(metrics),
    });

    const next = await getNextActivity(child, session);

    // AI service eka denna reward & engagement eka anthima trial ekata save karanawa
    const last = session.trials[session.trials.length - 1];
    last.reward = next.lastReward;
    last.engagement = next.engagement || 'unknown';
    await session.save();

    res.json({ next, reward: next.lastReward, engagement: next.engagement, takeBreak: !!next.takeBreak, trialCount: session.trials.length });
  } catch (e) {
    next(e);
  }
});

// POST /api/sessions/:id/break
router.post('/:id/break', async (req, res, next) => {
  try {
    const { session } = await loadSession(req, res);
    if (!session) return;
    session.breaks += 1;
    await session.save();
    res.json({ breaks: session.breaks });
  } catch (e) {
    next(e);
  }
});

// POST /api/sessions/:id/end
router.post('/:id/end', async (req, res, next) => {
  try {
    const { session } = await loadSession(req, res);
    if (!session) return;
    session.endedAt = new Date();
    await session.save();
    res.json({ ok: true, trials: session.trials.length });
  } catch (e) {
    next(e);
  }
});

// GET /api/sessions/:id
router.get('/:id', async (req, res, next) => {
  try {
    const { session } = await loadSession(req, res);
    if (session) res.json(session);
  } catch (e) {
    next(e);
  }
});

export default router;
