# 👁️ CVI Vision: Adaptive Visual Activity System

A web system for children with **Cerebral / Cortical Visual Impairment (CVI)**, featuring webcam-based gaze tracking and an AI adaptive engine.

> ⚠️ This is a **therapist-assistive tool**. It is **not** a medical diagnosis tool.

---

## 🧩 The 3 Parts of the System

```
cvi-vision-system/
├── client/        → React website (activities shown to the child + therapist dashboard)
├── server/        → Node.js + Express API (login, children, saving sessions)
├── ml-service/    → Python FastAPI AI service (the AI that picks the next activity)
│   └── simulator/ → Simulator that tests the AI with virtual children
└── docker-compose.yml
```

```
[Child + Webcam]
      ↓
[client: React + MediaPipe]  → Gaze tracking in the browser (video never leaves the device 🔒)
      ↓ numbers only (latency, fixation, heatmap)
[server: Node + Express]  ←→  [MongoDB]
      ↓
[ml-service: Thompson Sampling AI]  → Next activity
```

---

## 🚀 How to Run (Local)

### Requirements

- **Node.js 18+**
- **Python 3.10+**
- **MongoDB** (a local install, or a free **MongoDB Atlas** cluster)
- A laptop with a webcam + **Chrome / Edge** browser

### 1️⃣ AI Service (Terminal 1)

```bash
cd ml-service
python -m venv .venv
# Windows: .venv\Scripts\activate     Mac/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Check: http://localhost:8000/health

### 2️⃣ Backend (Terminal 2)

```bash
cd server
cp .env.example .env        # Windows: copy .env.example .env
# Change MONGO_URI in .env to your Atlas URL (leave it as is for local Mongo)
npm install
npm run dev
```

Check: http://localhost:5000/api/health

### 3️⃣ Frontend (Terminal 3)

```bash
cd client
npm install
npm run dev
```

Open in the browser: **http://localhost:5173**

### 🐳 With Docker (optional)

```bash
docker compose up --build     # mongo + server + ml-service
cd client && npm install && npm run dev
```

---

## 🎮 How to Use

1. **Register** (Role: Therapist)
2. **Add a child**: CVI Phase, preferred colour, better visual field side, language
3. On the child's page, click **"Start Session"**
4. Choose **📷 Webcam** (or **🖱 Mouse demo mode** if there's no webcam)
5. **🎯 Calibrate**: a ball in the child's preferred colour moves through 9 zones on the screen
6. Activities run automatically. Press **Esc** to end the session
7. View **graphs + heatmap + PDF report** on the dashboard

> 💡 **Viva demo tip:** If the webcam doesn't work properly, use "Mouse demo mode". The system treats the mouse position as where the child is looking.

---

## 🧠 AI Simulator (Thesis Results)

```bash
cd ml-service
python -m simulator.simulate --children 100 --sessions 20 --trials 8
```

Output (`ml-service/simulator/output/`):

- `summary.csv`: summary of the 3 policies
- `ability_per_session.png`, `reward_per_session.png`, `tired_per_session.png`: graphs for the thesis

| Policy            | Mean reward | Ability gain | Tired / session |
| ----------------- | ----------- | ------------ | --------------- |
| Static            | 0.561       | 0.205        | 0.79            |
| Rule-based        | 0.491       | 0.269        | 0.64            |
| **Thompson (AI)** | 0.499       | **0.273**    | 0.70            |

**Interpretation:** The Static policy always gives the easiest activity, so its reward is the highest, but it produces the **lowest improvement (ability gain)** for the child. The AI picks "slightly challenging" activities suited to the child, so it produces the highest improvement.
_(These are simulated data, not real children's data. Mention this as a limitation in the thesis.)_

---

## 📁 Key Files: What Do They Do?

| File                                          | In simple terms                                                                                          |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `client/src/gaze/GazeTracker.js`              | Uses webcam + MediaPipe to find 478 face points and determine the **zone (0–8)** the child is looking at |
| `client/src/gaze/features.js`                 | Builds 4 features from the iris position between the eye corners + head turn                             |
| `client/src/gaze/Calibration.js`              | **Nearest-centroid classifier**. Determines the zone from calibration data                               |
| `client/src/activities/scenes.js`             | 3 activities: **Ball** (Phase I), **Choose** (Phase II), **Find** (Phase III)                            |
| `client/src/activities/ActivityRunner.jsx`    | Runs an activity and measures **latency, fixation, look-aways, heatmap**                                 |
| `client/src/activities/CalibrationScreen.jsx` | Calibration using a ball that moves through 9 zones                                                      |
| `client/src/pages/SessionPlayer.jsx`          | Session flow: setup → calibrate → activities → break → done                                              |
| `client/src/pages/ChildPage.jsx`              | Progress graphs, heatmap, PDF report                                                                     |
| `server/src/services/adaptive.js`             | Talks to the AI service. Falls back to rule-based if it's down                                           |
| `server/src/routes/sessions.js`               | Saves trials and returns the next activity                                                               |
| `ml-service/app/bandit.py`                    | ⭐ **Thompson Sampling** adaptive engine                                                                 |
| `ml-service/app/reward.py`                    | Reward score + engagement (engaged / distracted / tired)                                                 |
| `ml-service/app/arms.py`                      | Activity variants allowed for each CVI phase                                                             |
| `ml-service/simulator/simulate.py`            | Compares 3 policies with 100 virtual children                                                            |

---

## 🔒 Safety & Ethics

- The glow pulse in animations is only **0.8 Hz**. Nothing flashes (seizure safety: < 3 Hz)
- Video is **never sent to the server**
- Obtain **ethics approval + written parental consent** before testing with children

## 🗣️ Voice Cues

See `client/public/audio/README.md`. You can add Sinhala/Tamil mp3 files (even the mother's voice).
