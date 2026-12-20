"""
CVI Vision — AI Service (FastAPI)

Endpoints:
  GET  /health
  POST /next-activity   -> ilaga activity eka + reward + engagement
  POST /reward          -> metrics walin reward eka witharak
"""

from typing import List, Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .arms import ALL_ARMS, build_params
from .bandit import ThompsonSampler
from .reward import engagement_label, reward_from_metrics, should_take_break

app = FastAPI(title="CVI Vision AI Service", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

sampler = ThompsonSampler()


class Metrics(BaseModel):
    latencyMs: Optional[float] = None
    fixationMs: float = 0
    lookAwayCount: int = 0
    faceMissingMs: float = 0
    durationMs: float = 12000
    zoneHeatmap: List[float] = Field(default_factory=lambda: [0.0] * 9)


class HistoryItem(BaseModel):
    arm: str
    metrics: Optional[Metrics] = None
    reward: Optional[float] = None


class ChildProfile(BaseModel):
    cviPhase: int = 1
    preferredColor: str = "red"
    preferredField: str = "center"


class NextActivityRequest(BaseModel):
    child: ChildProfile
    history: List[HistoryItem] = Field(default_factory=list)          # me lamayage parana trials (ellama aluth eka anthimata)
    sessionHistory: List[HistoryItem] = Field(default_factory=list)   # me session eke trials witharak


@app.get("/health")
def health():
    return {"status": "ok", "arms": len(ALL_ARMS)}


@app.post("/reward")
def reward(m: Metrics):
    return {"reward": reward_from_metrics(m.model_dump())}


@app.post("/next-activity")
def next_activity(req: NextActivityRequest):
    # 1) History eke reward nathi ewata reward calculate karanna
    def with_reward(items: List[HistoryItem]):
        out = []
        for h in items:
            r = h.reward
            if r is None and h.metrics is not None:
                r = reward_from_metrics(h.metrics.model_dump())
            out.append({"arm": h.arm, "reward": r, "metrics": h.metrics.model_dump() if h.metrics else None})
        return out

    history = with_reward(req.history)
    session = with_reward(req.sessionHistory)

    # 2) Engagement eka (session eke anthima trials 3)
    recent_metrics = [s["metrics"] for s in session if s["metrics"]][-3:]
    labels = []
    for i in range(1, len(recent_metrics) + 1):
        labels.append(engagement_label(recent_metrics[:i]))
    engagement = labels[-1] if labels else "unknown"
    take_break = should_take_break(labels)

    # 3) Thompson Sampling eken ilaga arm eka
    arm = sampler.choose(req.child.cviPhase, history, engagement)
    params = build_params(arm, req.child.model_dump())

    last_reward = session[-1]["reward"] if session else None
    return {
        "activityId": arm.arm_id,
        "type": arm.type,
        "arm": arm.arm_id,
        "params": params,
        "lastReward": last_reward,
        "engagement": engagement,
        "takeBreak": take_break,
        "policy": "thompson",
    }
