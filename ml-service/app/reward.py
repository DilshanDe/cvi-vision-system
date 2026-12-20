"""
Reward & Engagement functions.

Reward (0..1) = lamaya activity ekata kochchara hondata prathichara dakwuwada.
  - latency adu  -> hondai
  - fixation wadi -> hondai
  - look-away adu -> hondai
"""

from typing import List, Optional


def reward_from_metrics(m: dict) -> float:
    duration = max(1, m.get("durationMs") or 12000)
    latency = m.get("latencyMs")
    fixation = m.get("fixationMs") or 0
    look_aways = m.get("lookAwayCount") or 0

    if latency is None:          # lamaya ekaparakwath target eka balala na
        return 0.0

    # latency: 0s -> 1.0, 8s+ -> 0.0
    latency_score = max(0.0, 1.0 - latency / 8000.0)
    # fixation: duration eken 50% balan hitiyoth full score
    fixation_score = min(1.0, fixation / (0.5 * duration))
    # look-away: 0 -> 1.0, 6+ -> 0.0
    look_score = max(0.0, 1.0 - look_aways / 6.0)

    r = 0.4 * latency_score + 0.4 * fixation_score + 0.2 * look_score
    return round(max(0.0, min(1.0, r)), 4)


def engagement_label(recent: List[dict]) -> str:
    """
    Rule-based engagement detection (dataset ekak ona na).
    recent = anthima trials 3 ka metrics (parana -> aluth).
    returns: "engaged" | "distracted" | "tired" | "unknown"
    """
    if not recent:
        return "unknown"

    last = recent[-1]
    face_missing = last.get("faceMissingMs") or 0
    duration = max(1, last.get("durationMs") or 12000)

    # Muna camera eke pena na godak welawa -> distracted
    if face_missing > 0.5 * duration:
        return "distracted"

    # Anthima trials 3 ema latency wadi wenawa nam / balanne na nam -> tired
    if len(recent) >= 3:
        lats = [r.get("latencyMs") for r in recent[-3:]]
        if all(l is None for l in lats):
            return "tired"
        if all(l is not None for l in lats) and lats[0] < lats[1] < lats[2]:
            return "tired"

    if (last.get("lookAwayCount") or 0) >= 5:
        return "distracted"

    if reward_from_metrics(last) >= 0.5:
        return "engaged"
    return "distracted"


def should_take_break(labels: List[str]) -> bool:
    """Digatama tired/distracted 2k awoth break ekak dennna."""
    if len(labels) < 2:
        return False
    two_tired = all(l == "tired" for l in labels[-2:])
    three_bad = len(labels) >= 3 and all(l in ("tired", "distracted") for l in labels[-3:])
    return two_tired or three_bad


def safe_mean(xs: List[Optional[float]]) -> Optional[float]:
    vals = [x for x in xs if x is not None]
    return sum(vals) / len(vals) if vals else None
