# 👁️ CVI Vision: Adaptive Visual Activity System

**Cerebral / Cortical Visual Impairment (CVI)** තියෙන ළමයින් සඳහා webcam-based gaze tracking සහ AI adaptive engine එකක් තියෙන web system එක.

> ⚠️ මේක **therapist-assistive tool** එකක්. Medical diagnosis tool එකක් **නෙවෙයි**.

---

## 🧩 System එකේ කොටස් 3

```
cvi-vision-system/
├── client/        → React website එක (ළමයාට පේන activities + therapist dashboard)
├── server/        → Node.js + Express API (login, ළමයින්, sessions save කරන එක)
├── ml-service/    → Python FastAPI AI service (ඊළඟ activity එක තෝරන AI එක)
│   └── simulator/ → Virtual ළමයින් එක්ක AI එක test කරන simulator එක
└── docker-compose.yml
```

```
[ළමයා + Webcam]
      ↓
[client: React + MediaPipe]  → Browser එකේ gaze tracking (video එක කොහෙටවත් යන්නේ නැහැ 🔒)
      ↓ numbers විතරයි (latency, fixation, heatmap)
[server: Node + Express]  ←→  [MongoDB]
      ↓
[ml-service: Thompson Sampling AI]  → ඊළඟ activity එක
```

---

## 🚀 Run කරන විදිහ (Local)

### අවශ්‍ය දේවල්
- **Node.js 18+**
- **Python 3.10+**
- **MongoDB** (local install එකක්, නැත්නම් free **MongoDB Atlas** cluster එකක්)
- Webcam එකක් තියෙන laptop එකක් + **Chrome / Edge** browser එක

### 1️⃣ AI Service (Terminal 1)
```bash
cd ml-service
python -m venv .venv
# Windows: .venv\Scripts\activate     Mac/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
Check කරන්න: http://localhost:8000/health

### 2️⃣ Backend (Terminal 2)
```bash
cd server
cp .env.example .env        # Windows: copy .env.example .env
# .env එකේ MONGO_URI එක Atlas URL එකට මාරු කරන්න (local Mongo නම් එහෙමම තියන්න)
npm install
npm run dev
```
Check කරන්න: http://localhost:5000/api/health

### 3️⃣ Frontend (Terminal 3)
```bash
cd client
npm install
npm run dev
```
Browser එකේ open කරන්න: **http://localhost:5173**

### 🐳 Docker එකෙන් (optional)
```bash
docker compose up --build     # mongo + server + ml-service
cd client && npm install && npm run dev
```

---

## 🎮 පාවිච්චි කරන විදිහ

1. **Register** වෙන්න (Role: Therapist)
2. **ළමයෙක් එකතු කරන්න**: CVI Phase, කැමති පාට, හොඳින් පේන පැත්ත, භාෂාව
3. ළමයාගේ page එකේ **"Session එක ආරම්භ කරන්න"**
4. **📷 Webcam** (හෝ webcam නැත්නම් **🖱 Mouse demo mode**)
5. **🎯 Calibrate**: ළමයාගේ කැමති පාටින් තියෙන බෝලයක් screen එකේ zones 9ට යනවා
6. Activities ස්වයංක්‍රීයව run වෙනවා. **Esc** එබුවොත් session එක ඉවර වෙනවා
7. Dashboard එකේ **graphs + heatmap + PDF report** බලන්න

> 💡 **Viva demo tip:** Webcam එක හරියට වැඩ නොකළොත් "Mouse demo mode" එක පාවිච්චි කරන්න. Mouse එක තියෙන තැන = ළමයා බලන තැන කියලා system එක සලකනවා.

---

## 🧠 AI Simulator එක (Thesis Results)

```bash
cd ml-service
python -m simulator.simulate --children 100 --sessions 20 --trials 8
```
Output (`ml-service/simulator/output/`):
- `summary.csv`: policies 3ක සාරාංශය
- `ability_per_session.png`, `reward_per_session.png`, `tired_per_session.png`: thesis එකට graphs

| Policy | Mean reward | Ability gain | Tired / session |
|---|---|---|---|
| Static | 0.561 | 0.205 | 0.79 |
| Rule-based | 0.491 | 0.269 | 0.64 |
| **Thompson (AI)** | 0.499 | **0.273** | 0.70 |

**තේරුම:** Static policy එක හැමවෙලේම ලේසිම activity එක දෙන නිසා reward එක වැඩියි, ඒත් ළමයාගේ **දියුණුව (ability gain) අඩුම එක ඒකේ**. AI එක ළමයාට ගැලපෙන "ටිකක් අමාරු" activities තෝරන නිසා දියුණුව වැඩියෙන්ම ඒකේ තියෙනවා.
*(මේවා simulated data. Real children data නෙවෙයි. Thesis එකේ limitation එකක් විදිහට සඳහන් කරන්න.)*

---

## 📁 වැදගත් Files: මොකද කරන්නේ?

| File | සරලව |
|---|---|
| `client/src/gaze/GazeTracker.js` | Webcam + MediaPipe මගින් මූණේ points 478ක් හොයලා ළමයා බලන **zone එක (0–8)** හොයනවා |
| `client/src/gaze/features.js` | Iris එක ඇස් කොන් දෙක අතර තියෙන තැන + head turn එකෙන් features 4ක් හදනවා |
| `client/src/gaze/Calibration.js` | **Nearest-centroid classifier** එක. Calibration data වලින් zone එක හොයනවා |
| `client/src/activities/scenes.js` | Activities 3: **Ball** (Phase I), **Choose** (Phase II), **Find** (Phase III) |
| `client/src/activities/ActivityRunner.jsx` | Activity එක run කරලා **latency, fixation, look-aways, heatmap** මනිනවා |
| `client/src/activities/CalibrationScreen.jsx` | Zones 9ට යන බෝලයෙන් කරන calibration එක |
| `client/src/pages/SessionPlayer.jsx` | Session flow එක: setup → calibrate → activities → break → done |
| `client/src/pages/ChildPage.jsx` | Progress graphs, heatmap, PDF report |
| `server/src/services/adaptive.js` | AI service එකට කතා කරනවා. ඒක down නම් rule-based fallback එකට යනවා |
| `server/src/routes/sessions.js` | Trials save කරලා ඊළඟ activity එක දෙනවා |
| `ml-service/app/bandit.py` | ⭐ **Thompson Sampling** adaptive engine එක |
| `ml-service/app/reward.py` | Reward score එක + engagement (engaged / distracted / tired) |
| `ml-service/app/arms.py` | CVI phase එක අනුව allow කරන activity variants |
| `ml-service/simulator/simulate.py` | Virtual ළමයින් 100ක් එක්ක policies 3 compare කරනවා |

---

## 🔒 Safety & Ethics
- Animations වල glow pulse එක **0.8 Hz** විතරයි. Flash වෙන්නේ නැහැ (seizure safety: < 3 Hz)
- Video එක **කවදාවත් server එකට යවන්නේ නැහැ**
- ළමයින් එක්ක test කරන්න කලින් **ethics approval + දෙමව්පියන්ගේ ලිඛිත අවසරය** ගන්න

## 🗣️ Voice cues
`client/public/audio/README.md` බලන්න. සිංහල/දෙමළ mp3 files දාන්න පුළුවන් (අම්මාගේ කටහඬත් දාන්න පුළුවන්).
