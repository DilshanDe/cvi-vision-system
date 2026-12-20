"""
Adaptive Engine — Constrained Thompson Sampling (Contextual Bandit).

Saralawa:
  * Ekka arm ekakatama "kochchara hondai" kiyana Beta(alpha, beta) distribution ekak thiyenawa.
  * Reward eka wadi nam alpha wadi wenawa, adu nam beta wadi wenawa.
  * Hama paarama distribution walin random sample ekak aragena loku ma eka thoranawa.
    -> hondata wada karana arms godak paara thoranawa (exploit)
    -> tika paarak witharak try karapu arms walatath awasthawak denawa (explore)
  * "Contextual" kotasa: child ge CVI phase eken allow karana arms witharai,
    lamaya tired nam lesi ma arm eka.

Dataset ekak ona na — online learning. Pawichchi karana gaman igena ganna.
"""

import random
from typing import Dict, List, Optional

from .arms import ALL_ARMS, Arm, arms_for_phase, easiest_arm

# Lamaya CVI "novelty" difficulty nisa — kalin hondata wada karapu arm walata podi bonus ekak
FAMILIARITY_BONUS = 0.03


class ThompsonSampler:
    def __init__(self, seed: Optional[int] = None):
        self.rng = random.Random(seed)

    @staticmethod
    def posteriors(history: List[dict]) -> Dict[str, List[float]]:
        """history = [{"arm": "ball-c1-slow", "reward": 0.7}, ...]"""
        post: Dict[str, List[float]] = {}
        for h in history:
            arm = h.get("arm")
            r = h.get("reward")
            if arm not in ALL_ARMS or r is None:
                continue
            a, b = post.get(arm, [1.0, 1.0])
            post[arm] = [a + float(r), b + (1.0 - float(r))]
        return post

    def choose(self, phase: int, history: List[dict], engagement: str = "unknown") -> Arm:
        allowed = arms_for_phase(phase)

        # Context rule: lamaya mahansi nam lesima activity eka
        if engagement == "tired":
            return easiest_arm(phase)

        post = self.posteriors(history)
        best, best_score = None, -1.0
        for arm in allowed:
            a, b = post.get(arm.arm_id, [1.0, 1.0])
            score = self.rng.betavariate(a, b)
            if a > b:  # kalin hondata wada karapu ekak -> familiar
                score += FAMILIARITY_BONUS
            if engagement == "distracted":
                score -= 0.15 * arm.difficulty  # distracted nam lesi ewa wadiyen
            if score > best_score:
                best, best_score = arm, score
        return best


class RuleBasedPolicy:
    """Comparison ekata: saralama rule-based adaptive policy eka."""

    def choose(self, phase: int, history: List[dict], engagement: str = "unknown") -> Arm:
        allowed = sorted(arms_for_phase(phase), key=lambda a: a.difficulty)
        if not history or history[-1].get("arm") not in ALL_ARMS:
            return allowed[0]
        last_arm = ALL_ARMS[history[-1]["arm"]]
        idx = next((i for i, a in enumerate(allowed) if a.arm_id == last_arm.arm_id), 0)
        r = history[-1].get("reward") or 0
        if engagement == "tired" or r < 0.4:
            idx = max(0, idx - 1)
        elif r > 0.7:
            idx = min(len(allowed) - 1, idx + 1)
        return allowed[idx]


class StaticPolicy:
    """Comparison ekata: kisima adapt wenne na — hama welawema lesima activity eka."""

    def choose(self, phase: int, history: List[dict], engagement: str = "unknown") -> Arm:
        return easiest_arm(phase)
