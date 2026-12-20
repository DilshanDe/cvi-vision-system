/**
 * Adaptive service — Python AI service eken ilaga activity eka ganna.
 * AI service eka down nam, simple rule-based fallback eka use karanawa
 * (demo eka kawadawath natara wenne na).
 */
import Session from '../models/Session.js';

const ML_URL = process.env.ML_URL || 'http://127.0.0.1:8000';

// ---------- Fallback (Python service eke reward.py ekama JS version eka) ----------
export function rewardFromMetrics(m = {}) {
  const duration = Math.max(1, m.durationMs || 12000);
  if (m.latencyMs === null || m.latencyMs === undefined) return 0;
  const latencyScore = Math.max(0, 1 - m.latencyMs / 8000);
  const fixationScore = Math.min(1, (m.fixationMs || 0) / (0.5 * duration));
  const lookScore = Math.max(0, 1 - (m.lookAwayCount || 0) / 6);
  return Math.round((0.4 * latencyScore + 0.4 * fixationScore + 0.2 * lookScore) * 10000) / 10000;
}

const FALLBACK_ARMS = {
  1: ['ball-c1-slow', 'ball-c1-medium', 'ball-c2-slow', 'ball-c2-medium', 'choose-c1-slow'],
  2: ['ball-c2-slow', 'choose-c1-slow', 'choose-c1-medium', 'choose-c2-slow', 'find-c1-slow'],
  3: ['choose-c2-slow', 'find-c1-slow', 'find-c2-slow', 'find-c2-medium', 'find-c3-slow', 'find-c3-medium'],
};

function armToActivity(armId, child) {
  const [type, c, speed] = armId.split('-');
  const complexity = Number(c.replace('c', ''));
  return {
    activityId: armId,
    type,
    arm: armId,
    params: {
      color: child.preferredColor,
      field: complexity >= 2 && type !== 'ball' ? 'any' : child.preferredField,
      speed: speed === 'slow' ? 0.3 : 0.6,
      complexity,
      size: { 1: 1, 2: 0.85, 3: 0.7 }[complexity],
      durationMs: type === 'ball' ? 12000 : 15000,
    },
  };
}

function fallbackNext(child, sessionTrials) {
  const arms = FALLBACK_ARMS[child.cviPhase] || FALLBACK_ARMS[1];
  const last = sessionTrials[sessionTrials.length - 1];
  let idx = 0;
  let lastReward = null;
  if (last) {
    lastReward = rewardFromMetrics(last.metrics);
    idx = Math.max(0, arms.indexOf(last.arm));
    if (lastReward > 0.7) idx = Math.min(arms.length - 1, idx + 1);
    else if (lastReward < 0.4) idx = Math.max(0, idx - 1);
  }
  const lastTwo = sessionTrials.slice(-2).map((t) => rewardFromMetrics(t.metrics));
  const takeBreak = lastTwo.length === 2 && lastTwo.every((r) => r < 0.2);
  return {
    ...armToActivity(arms[idx], child),
    lastReward,
    engagement: lastReward === null ? 'unknown' : lastReward >= 0.5 ? 'engaged' : 'distracted',
    takeBreak,
    policy: 'rule-fallback',
  };
}

// ---------- Main ----------
export async function getNextActivity(child, currentSession) {
  const sessionTrials = currentSession?.trials || [];

  // Me lamayage parana sessions walin anthima trials 100 (learning history)
  const past = await Session.find({ child: child._id, _id: { $ne: currentSession?._id } })
    .sort({ startedAt: -1 })
    .limit(15)
    .lean();
  const pastTrials = past.reverse().flatMap((s) => s.trials || []);
  const history = [...pastTrials, ...sessionTrials].slice(-100).map((t) => ({ arm: t.arm, metrics: t.metrics, reward: t.reward ?? null }));

  const body = {
    child: { cviPhase: child.cviPhase, preferredColor: child.preferredColor, preferredField: child.preferredField },
    history,
    sessionHistory: sessionTrials.map((t) => ({ arm: t.arm, metrics: t.metrics })),
  };

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3000);
    const r = await fetch(`${ML_URL}/next-activity`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (!r.ok) throw new Error(`ML service ${r.status}`);
    return await r.json();
  } catch (e) {
    console.warn('⚠️  AI service unavailable, using rule-based fallback:', e.message);
    return fallbackNext(child, sessionTrials);
  }
}
