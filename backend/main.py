"""
PulseIQ — AI-Driven System Health Intelligence Dashboard
Backend: FastAPI + Python + psutil + SQLite

Run: uvicorn main:app --reload --port 8000
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import psutil, platform, datetime, sqlite3, time, os

app = FastAPI(
    title="PulseIQ — System Health Intelligence API",
    description="Real-time system health monitoring with AI diagnostics and risk prediction",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

DB = "pulseiq.db"

# ── Database Init ──────────────────────────────────────────────────
def init_db():
    conn = sqlite3.connect(DB)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS readings (
            id        INTEGER PRIMARY KEY AUTOINCREMENT,
            ts        TEXT,
            cpu       REAL,
            ram       REAL,
            battery   REAL,
            temp      REAL,
            storage   REAL,
            net_mbps  REAL,
            score     INTEGER
        )
    """)
    conn.commit()
    conn.close()

init_db()

# ── Live Metric Helpers (psutil) ───────────────────────────────────
def get_cpu():
    return round(psutil.cpu_percent(interval=0.5), 1)

def get_ram():
    return round(psutil.virtual_memory().percent, 1)

def get_battery():
    b = psutil.sensors_battery()
    return round(b.percent, 1) if b else 92.0

def get_temp():
    """Cross-platform temperature reader with Windows fallback estimation."""
    try:
        t = psutil.sensors_temperatures()
        for k in ["coretemp", "cpu_thermal", "k10temp", "acpitz"]:
            if k in t:
                return round(t[k][0].current, 1)
    except Exception:
        pass
    # Windows fallback: estimate from CPU load
    return round(42 + get_cpu() * 0.48, 1)

def get_storage():
    return round(psutil.disk_usage("/").percent, 1)

def get_net():
    """Measure live network throughput over 0.8s sampling window."""
    try:
        n1 = psutil.net_io_counters()
        time.sleep(0.8)
        n2 = psutil.net_io_counters()
        mbps = round((n2.bytes_recv - n1.bytes_recv) * 8 / 1e6 / 0.8, 1)
        return max(0.1, mbps)
    except Exception:
        return 45.0

def get_processes():
    """Return top 7 processes by RAM consumption."""
    procs = []
    for p in psutil.process_iter(["name", "memory_percent", "cpu_percent", "status"]):
        try:
            if p.info["memory_percent"] and p.info["memory_percent"] > 0.3:
                procs.append({
                    "name": p.info["name"][:20],
                    "ram":  round(p.info["memory_percent"], 1),
                    "cpu":  round(p.info["cpu_percent"], 1),
                })
        except Exception:
            pass
    return sorted(procs, key=lambda x: x["ram"], reverse=True)[:7]

# ── AI Health Scoring Algorithm ────────────────────────────────────
def health_score(m):
    """
    Weighted multi-metric health score (0–100).
    Evaluates CPU, RAM, battery, temperature, storage, and network.
    """
    s = 100
    if   m["cpu"]      > 85: s -= 22
    elif m["cpu"]      > 65: s -= 10
    if   m["ram"]      > 85: s -= 22
    elif m["ram"]      > 70: s -= 10
    if   m["battery"]  < 50: s -= 18
    elif m["battery"]  < 75: s -= 8
    if   m["temp"]     > 88: s -= 20
    elif m["temp"]     > 75: s -= 9
    if   m["storage"]  > 90: s -= 12
    elif m["storage"]  > 80: s -= 6
    if   m["net_mbps"] < 5:  s -= 8
    return max(0, min(100, s))

# ── AI Natural Language Diagnostics ───────────────────────────────
def ai_messages(m, procs):
    """
    Rule-based AI engine generating contextual natural language diagnostics.
    Identifies top RAM-consuming process and recommends remediation.
    """
    msgs = []
    top = procs[0]["name"] if procs else "a process"

    # CPU
    if m["cpu"] > 85:
        msgs.append({"type": "danger",  "text": f"🔴 CPU at {m['cpu']}% — critically overloaded! Kill background processes immediately."})
    elif m["cpu"] > 65:
        msgs.append({"type": "warning", "text": f"🟡 CPU at {m['cpu']}% — elevated. Close unused browser tabs."})
    else:
        msgs.append({"type": "good",    "text": f"🟢 CPU healthy at {m['cpu']}%. No bottleneck detected."})

    # RAM
    if m["ram"] > 85:
        msgs.append({"type": "danger",  "text": f"🔴 RAM critically high! '{top}' is consuming the most memory."})
    elif m["ram"] > 70:
        msgs.append({"type": "warning", "text": f"🟡 RAM at {m['ram']}%. '{top}' is the top consumer — consider restarting it."})
    else:
        msgs.append({"type": "good",    "text": f"🟢 RAM at {m['ram']}% — memory is healthy."})

    # Battery
    if m["battery"] < 50:
        msgs.append({"type": "danger",  "text": f"🔴 Battery at {m['battery']}% — severely low. Plug in immediately."})
    elif m["battery"] < 75:
        msgs.append({"type": "warning", "text": f"🟡 Battery at {m['battery']}%. Expect reduced run time."})

    # Temperature
    if m["temp"] > 88:
        msgs.append({"type": "danger",  "text": f"🔴 Overheating at {m['temp']}°C! Check vents. Use a cooling pad."})
    elif m["temp"] > 75:
        msgs.append({"type": "warning", "text": f"🟡 Running warm at {m['temp']}°C. Avoid using on soft surfaces."})

    # Storage
    if m["storage"] > 90:
        msgs.append({"type": "danger",  "text": f"🔴 Disk {m['storage']}% full — this will severely slow down your OS."})
    elif m["storage"] > 80:
        msgs.append({"type": "warning", "text": f"🟡 Storage at {m['storage']}%. Delete old files or use external drive."})

    # Network
    if m["net_mbps"] < 5:
        msgs.append({"type": "danger",  "text": f"🔴 Network only {m['net_mbps']} Mbps — try restarting your router."})

    return msgs[:5]

# ── AI Risk Prediction Engine ──────────────────────────────────────
def ai_prediction(m):
    """
    Calculates slowdown probability (Low / Medium / High) using
    weighted multi-metric thresholds. Provides proactive performance warnings.
    """
    score = 0
    factors = []

    if m["cpu"]     > 80: score += 30; factors.append("CPU overloaded")
    elif m["cpu"]   > 65: score += 15
    if m["ram"]     > 85: score += 30; factors.append("RAM critically high")
    elif m["ram"]   > 70: score += 15
    if m["temp"]    > 85: score += 25; factors.append("overheating")
    elif m["temp"]  > 75: score += 12
    if m["storage"] > 90: score += 15; factors.append("disk almost full")
    if m["battery"] < 30: score += 10

    score = min(100, score)
    ftext = ", ".join(factors) if factors else "no critical issues"

    if score >= 60:
        return {"level": "HIGH",   "score": score,
                "text": f"⚠️ High risk! Slowdown or freeze likely soon. Causes: {ftext}."}
    elif score >= 35:
        return {"level": "MEDIUM", "score": score,
                "text": f"🔔 Moderate risk. Performance may drop under load. Watch: {ftext}."}
    else:
        return {"level": "LOW",    "score": score,
                "text": "✅ System stable. No slowdown predicted in the near term."}

# ── Main Metrics Endpoint ──────────────────────────────────────────
@app.get("/metrics", summary="Fetch live system metrics with AI analysis")
def metrics():
    """
    Returns 6 live system metrics (CPU, RAM, battery, temp, storage, network),
    AI health score, natural language diagnostics, risk prediction,
    top processes, and saves a timestamped record to SQLite.
    """
    m = {
        "cpu":      get_cpu(),
        "ram":      get_ram(),
        "battery":  get_battery(),
        "temp":     get_temp(),
        "storage":  get_storage(),
        "net_mbps": get_net(),
    }
    procs   = get_processes()
    score   = health_score(m)
    msgs    = ai_messages(m, procs)
    pred    = ai_prediction(m)

    # Persist to SQLite
    conn = sqlite3.connect(DB)
    conn.execute(
        "INSERT INTO readings (ts,cpu,ram,battery,temp,storage,net_mbps,score) VALUES (?,?,?,?,?,?,?,?)",
        (datetime.datetime.now().isoformat(), m["cpu"], m["ram"], m["battery"],
         m["temp"], m["storage"], m["net_mbps"], score)
    )
    conn.commit()
    conn.close()

    return {
        "metrics":    m,
        "processes":  procs,
        "score":      score,
        "messages":   msgs,
        "prediction": pred,
        "os":         platform.system(),
        "hostname":   platform.node(),
        "timestamp":  datetime.datetime.now().strftime("%d %b %Y, %I:%M:%S %p"),
    }

# ── History Endpoint ───────────────────────────────────────────────
@app.get("/history", summary="Fetch historical health readings from SQLite")
def history(limit: int = 100):
    """Returns the last N health readings for trend chart rendering."""
    conn = sqlite3.connect(DB)
    rows = conn.execute(
        "SELECT ts,cpu,ram,battery,temp,storage,net_mbps,score FROM readings ORDER BY id DESC LIMIT ?",
        (limit,)
    ).fetchall()
    conn.close()
    keys = ["ts", "cpu", "ram", "battery", "temp", "storage", "net_mbps", "score"]
    return [dict(zip(keys, r)) for r in rows]

# ── Root ───────────────────────────────────────────────────────────
@app.get("/")
def root():
    return {
        "project":  "PulseIQ — AI-Driven System Health Intelligence Dashboard",
        "status":   "✅ Running",
        "docs":     "/docs",
        "metrics":  "/metrics",
        "history":  "/history",
    }
