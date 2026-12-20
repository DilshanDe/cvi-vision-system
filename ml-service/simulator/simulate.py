"""
Synthetic Child Simulator — Adaptive Engine eka evaluate karanna.

CVI lamayinge real data public na. E nisa literature eke thiyena values walin
"virtual lamayin" hadala, policies 3 compare karanawa:
    1. Static     — hama welawema lesima activity eka (adapt wenne na)
    2. Rule-based — reward eka anuwa level eka +1 / -1
    3. Thompson   — ape AI adaptive engine eka

Run:
    cd ml-service
    python -m simulator.simulate --children 100 --sessions 20 --trials 8

Output (simulator/output/):
    results.csv, summary.csv, reward_per_session.png, ability_per_session.png, tired_per_session.png
"""

import argparse
import math
import os
import random
from typing import List

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import pandas as pd  # noqa: E402

from app.arms import Arm, arms_for_phase  # noqa: E402
from app.bandit import RuleBasedPolicy, StaticPolicy, ThompsonSampler  # noqa: E402
from app.reward import engagement_label, reward_from_metrics, should_take_break  # noqa: E402

# ---- Literature-based parameters (Thesis eke reference karanna) ----
# Phase eka anuwa base latency (ms) saha starting ability (0..1)
PHASE_PARAMS = {
    1: {"latency": 5500, "ability": 0.20},
    2: {"latency": 3000, "ability": 0.45},
    3: {"latency": 1500, "ability": 0.70},
}


def sigmoid(x: float) -> float:
    return 1.0 / (1.0 + math.exp(-x))


class VirtualChild:
    def __init__(self, child_id: int, phase: int, rng: random.Random):
        self.id = child_id
        self.phase = phase
        self.rng = rng
        p = PHASE_PARAMS[phase]
        self.base_latency = p["latency"] * rng.uniform(0.8, 1.2)
        self.ability = min(0.95, max(0.05, p["ability"] + rng.gauss(0, 0.05)))
        self.fatigue_rate = rng.uniform(0.03, 0.06)
        self.fatigue = 0.0

    def start_session(self):
        self.fatigue = 0.0

    def take_break(self):
        self.fatigue *= 0.5

    def respond(self, arm: Arm) -> dict:
        rng = self.rng
        duration = 12000 if arm.type == "ball" else 15000
        gap = self.ability - arm.difficulty

        p_look = sigmoid(6 * (gap + 0.15)) * (1 - 0.6 * self.fatigue)
        looked = rng.random() < p_look

        if looked:
            lat = self.base_latency * (1 + max(0.0, -gap) * 2) * (1 + self.fatigue)
            lat *= math.exp(rng.gauss(0, 0.25))
            latency = min(duration, lat)
            fix_ratio = 0.15 + 0.6 * sigmoid(6 * gap) - 0.3 * self.fatigue + rng.gauss(0, 0.08)
            fixation = max(0.0, min(1.0, fix_ratio)) * (duration - latency)
        else:
            latency, fixation = None, 0.0

        lam = 1 + 4 * self.fatigue + max(0.0, -gap) * 4
        look_aways = self._poisson(lam)
        face_missing = duration * max(0.0, min(0.9, 0.5 * self.fatigue + rng.gauss(0, 0.05)))

        metrics = {
            "latencyMs": latency,
            "fixationMs": fixation,
            "lookAwayCount": look_aways,
            "faceMissingMs": face_missing,
            "durationMs": duration,
        }

        # ---- Learning (Zone of Proximal Development) ----
        r = reward_from_metrics(metrics)
        challenge = arm.difficulty
        if self.ability - 0.1 <= challenge <= self.ability + 0.2 and r > 0.5:
            self.ability = min(1.0, self.ability + 0.012)
        elif r > 0.5:
            self.ability = min(1.0, self.ability + 0.002)

        # ---- Fatigue ----
        self.fatigue = min(1.0, self.fatigue + self.fatigue_rate + (0.04 if challenge > self.ability + 0.2 else 0.0))
        return metrics

    def _poisson(self, lam: float) -> int:
        L, k, p = math.exp(-lam), 0, 1.0
        while True:
            p *= self.rng.random()
            if p <= L:
                return k
            k += 1


def current_phase(ability: float) -> int:
    return 1 if ability < 0.4 else (2 if ability < 0.65 else 3)


def run(policy_name: str, policy, n_children: int, n_sessions: int, n_trials: int, seed: int) -> List[dict]:
    rows = []
    for cid in range(n_children):
        rng = random.Random(seed * 1000 + cid)  # policies 3 tama ekama lamayin
        phase = [1, 1, 2, 2, 3][cid % 5]
        child = VirtualChild(cid, phase, rng)
        history: List[dict] = []

        for s in range(n_sessions):
            child.start_session()
            session_metrics, labels, rewards = [], [], []
            breaks = 0
            phase_now = current_phase(child.ability) if s > 0 else phase
            for _ in range(n_trials):
                engagement = labels[-1] if labels else "unknown"
                arm = policy.choose(phase_now, history, engagement)
                m = child.respond(arm)
                r = reward_from_metrics(m)
                history.append({"arm": arm.arm_id, "reward": r})
                session_metrics.append(m)
                rewards.append(r)
                labels.append(engagement_label(session_metrics[-3:]))
                if should_take_break(labels):
                    child.take_break()
                    breaks += 1
            rows.append({
                "policy": policy_name,
                "child": cid,
                "startPhase": phase,
                "session": s + 1,
                "meanReward": sum(rewards) / len(rewards),
                "ability": child.ability,
                "tiredCount": labels.count("tired"),
                "breaks": breaks,
                "lookedRatio": sum(1 for m in session_metrics if m["latencyMs"] is not None) / len(session_metrics),
            })
    return rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--children", type=int, default=100)
    ap.add_argument("--sessions", type=int, default=20)
    ap.add_argument("--trials", type=int, default=8)
    ap.add_argument("--seed", type=int, default=42)
    args = ap.parse_args()

    out_dir = os.path.join(os.path.dirname(__file__), "output")
    os.makedirs(out_dir, exist_ok=True)

    policies = {
        "Static": StaticPolicy(),
        "Rule-based": RuleBasedPolicy(),
        "Thompson (AI)": ThompsonSampler(seed=args.seed),
    }
    rows = []
    for name, pol in policies.items():
        print(f"Running {name} ...")
        rows += run(name, pol, args.children, args.sessions, args.trials, args.seed)

    df = pd.DataFrame(rows)
    df.to_csv(os.path.join(out_dir, "results.csv"), index=False)

    last = df[df.session == args.sessions]
    summary = df.groupby("policy").agg(
        meanReward=("meanReward", "mean"),
        lookedRatio=("lookedRatio", "mean"),
        tiredPerSession=("tiredCount", "mean"),
    )
    summary["finalAbility"] = last.groupby("policy")["ability"].mean()
    summary["abilityGain"] = summary["finalAbility"] - df[df.session == 1].groupby("policy")["ability"].mean()
    summary = summary.round(4)
    summary.to_csv(os.path.join(out_dir, "summary.csv"))
    print("\n===== SUMMARY =====")
    print(summary.to_string())

    for metric, fname, ylabel in [
        ("meanReward", "reward_per_session.png", "Mean engagement reward"),
        ("ability", "ability_per_session.png", "Simulated visual ability"),
        ("tiredCount", "tired_per_session.png", "Tired events per session"),
    ]:
        plt.figure(figsize=(7, 4))
        for name in policies:
            g = df[df.policy == name].groupby("session")[metric].mean()
            plt.plot(g.index, g.values, marker="o", markersize=3, label=name)
        plt.xlabel("Session")
        plt.ylabel(ylabel)
        plt.title(f"{ylabel} by policy ({args.children} virtual children)")
        plt.grid(alpha=0.3)
        plt.legend()
        plt.tight_layout()
        plt.savefig(os.path.join(out_dir, fname), dpi=130)
        plt.close()
    print(f"\nSaved results to {out_dir}")


if __name__ == "__main__":
    main()
