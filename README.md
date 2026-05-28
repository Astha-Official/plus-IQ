# 📊 PulseIQ — AI-Driven System Health Intelligence Dashboard

A **full-stack real-time system health monitoring dashboard** built with React.js, FastAPI, Python, and SQLite. Tracks CPU, RAM, battery, temperature, storage, and network performance with an AI diagnostics engine and risk prediction system.

---

## 📁 Project Structure

```
pulseiq/
├── backend/
│   ├── main.py            ← FastAPI server + AI health engine
│   └── requirements.txt   ← Python packages
└── frontend/
    ├── src/
    │   ├── main.jsx       ← React entry point
    │   ├── App.jsx        ← Main dashboard UI
    │   └── index.css      ← Global styles
    ├── index.html
    ├── package.json
    └── vite.config.js
```

---

## 🚀 How to Run

### Prerequisites
- Python 3.11+ → https://www.python.org
- Node.js 20 LTS → https://nodejs.org

### Step 1 — Backend Setup
```bash
cd backend
python -m venv venv

# Windows:
venv\Scripts\activate
# Mac/Linux:
source venv/bin/activate

pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Visit http://localhost:8000/docs — auto-generated FastAPI docs (great for demo!)

### Step 2 — Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 — live dashboard with real data!

---

## 💡 Key Features

| Feature | Details |
|---|---|
| 📊 6 Live Metrics | CPU, RAM, Battery, Temperature, Storage, Network |
| 🤖 AI Health Score | Weighted multi-metric algorithm (0–100) |
| 🔮 Risk Prediction | Low/Medium/High slowdown probability engine |
| 💬 AI Diagnostics | Natural language alerts identifying top processes |
| 📈 History Charts | Recharts line graphs from SQLite-persisted readings |
| 🔢 Live Processes | Top 7 RAM-consuming processes with bar indicators |
| ⚡ Animated Gauges | SVG radial gauges with smooth requestAnimationFrame |
| 🔄 Auto-refresh | 15-second polling for real-time updates |

---

## 📦 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React.js (Vite), Recharts |
| Backend | Python, FastAPI |
| System Metrics | psutil |
| Database | SQLite |
| API Style | REST API |
| Charts | Recharts |

---

## 🎯 Interview Explanation Points

1. **6 Live APIs**: FastAPI endpoints read CPU, RAM, battery, temp, storage, and network via `psutil` with cross-platform support
2. **AI Health Score**: Rule-based weighted algorithm evaluates all 6 metrics and outputs a 0–100 score
3. **AI Risk Prediction**: Calculates slowdown probability with Low/Medium/High classification and causal factor identification
4. **AI Diagnostics**: Natural language engine identifies top RAM-consuming process and recommends specific remediation steps
5. **SQLite Persistence**: Every scan saved with timestamp; `/history` endpoint serves trend data for chart rendering
6. **SVG Gauges**: Custom radial gauges built with SVG and `requestAnimationFrame` for smooth animated transitions (no library)
7. **Recharts Integration**: History tab renders 5 line charts (CPU, RAM, Temp, Storage, Health Score) from database records

---

*Built with PulseIQ — AI-Driven System Health Intelligence*
