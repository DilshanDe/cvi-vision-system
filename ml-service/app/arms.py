"""
Arms = system eka thoranna puluwan activity "variants".
Ekak = (activity type, complexity level, speed).

CVI Range phase eka anuwa allow karana arms witharak thoranawa.
"""

from dataclasses import dataclass, asdict

SPEEDS = {"slow": 0.3, "medium": 0.6}


@dataclass(frozen=True)
class Arm:
    arm_id: str
    type: str          # "ball" | "choose" | "find"
    complexity: int    # 1 (lesi) .. 3 (amaru)
    speed: str         # "slow" | "medium"

    @property
    def difficulty(self) -> float:
        """0..1 athara difficulty score ekak (rules + simulator walata)."""
        type_base = {"ball": 0.0, "choose": 0.35, "find": 0.6}[self.type]
        return min(1.0, type_base + (self.complexity - 1) * 0.15 + (0.05 if self.speed == "medium" else 0.0))

    def to_dict(self):
        return asdict(self)


def _make(type_, complexity, speed):
    return Arm(f"{type_}-c{complexity}-{speed}", type_, complexity, speed)


# Phase eka anuwa allow karana arms (Roman-Lantzy CVI Range phases)
PHASE_ARMS = {
    1: [_make("ball", c, s) for c in (1, 2) for s in SPEEDS] + [_make("choose", 1, "slow")],
    2: [_make("ball", c, s) for c in (2, 3) for s in SPEEDS]
       + [_make("choose", c, s) for c in (1, 2) for s in SPEEDS]
       + [_make("find", 1, "slow")],
    3: [_make("choose", 2, s) for s in SPEEDS]
       + [_make("find", c, s) for c in (1, 2, 3) for s in SPEEDS],
}

ALL_ARMS = {a.arm_id: a for arms in PHASE_ARMS.values() for a in arms}


def arms_for_phase(phase: int):
    return PHASE_ARMS.get(int(phase), PHASE_ARMS[1])


def easiest_arm(phase: int) -> Arm:
    return min(arms_for_phase(phase), key=lambda a: a.difficulty)


def build_params(arm: Arm, child: dict) -> dict:
    """Arm + child profile -> frontend ekata yawana activity parameters."""
    field = child.get("preferredField", "center")
    # Phase 1 & lesi levels -> kamathi field ekema pennanna
    if arm.complexity >= 2 and arm.type != "ball":
        field = "any"
    return {
        "color": child.get("preferredColor", "red"),
        "field": field,
        "speed": SPEEDS[arm.speed],
        "complexity": arm.complexity,
        "size": {1: 1.0, 2: 0.85, 3: 0.7}[arm.complexity],
        "durationMs": 12000 if arm.type == "ball" else 15000,
    }
