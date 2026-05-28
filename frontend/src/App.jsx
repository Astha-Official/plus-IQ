import { useState, useEffect, useCallback, useRef } from "react";
import {
  LineChart, Line, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid
} from "recharts";

const API = "http://localhost:8000";

// ── Status colour thresholds ───────────────────────────────────────
function statusOf(id, v) {
  const cfg = {
    cpu:     { w: 65, d: 82 },
    ram:     { w: 68, d: 84 },
    temp:    { w: 72, d: 85 },
    storage: { w: 75, d: 88 },
    battery: { w: 75, d: 50, inv: true },
    net_mbps:{ w: 25, d: 8,  inv: true },
  };
  const c = cfg[id]; if (!c) return "ok";
  if (c.inv) return v >= c.w ? "ok" : v >= c.d ? "warn" : "bad";
  return v <= c.w ? "ok" : v <= c.d ? "warn" : "bad";
}

const S = {
  ok:   { col: "#22d3a5", dim: "#0f4a3a", bg: "#0d2e27", badge: "#163c33", text: "#22d3a5" },
  warn: { col: "#f59e0b", dim: "#4a3600", bg: "#2e2200", badge: "#3a2c00", text: "#f59e0b" },
  bad:  { col: "#f87171", dim: "#4a1818", bg: "#2e1010", badge: "#3a1212", text: "#f87171" },
};

// ── Animated number counter ────────────────────────────────────────
function AnimNum({ value, dec = 0 }) {
  const [disp, setDisp] = useState(value);
  const ref = useRef(null);
  useEffect(() => {
    const start = disp, end = value, dur = 800, t0 = performance.now();
    const tick = (now) => {
      const p = Math.min((now - t0) / dur, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      setDisp(+(start + (end - start) * ease).toFixed(dec));
      if (p < 1) ref.current = requestAnimationFrame(tick);
    };
    ref.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(ref.current);
  }, [value]);
  return <>{disp}</>;
}

// ── SVG Radial gauge ──────────────────────────────────────────────
function Gauge({ value, max = 100, id, unit }) {
  const st = statusOf(id, value);
  const c = S[st];
  const r = 38, cx = 50, cy = 50;
  const circ = 2 * Math.PI * r;
  const arc = circ * 0.75;
  const pct = Math.min(value / max, 1);
  const fill = arc * pct;
  const rotate = "rotate(135 50 50)";
  return (
    <svg viewBox="0 0 100 100" width="90" height="90">
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#1e1e2e" strokeWidth="7"
        strokeDasharray={`${arc} ${circ}`} strokeLinecap="round"
        transform={rotate} />
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={c.col} strokeWidth="7"
        strokeDasharray={`${fill} ${circ}`} strokeLinecap="round"
        transform={rotate}
        style={{ transition: "stroke-dasharray 1s ease, stroke 0.5s" }} />
      <text x="50" y="52" textAnchor="middle" dominantBaseline="middle"
        style={{ fontSize: 17, fontWeight: 800, fill: c.col, fontFamily: "monospace" }}>
        {Math.round(value)}{unit}
      </text>
    </svg>
  );
}

// ── Metric card ───────────────────────────────────────────────────
function MetricCard({ id, label, icon, value, unit, max }) {
  const st = statusOf(id, value);
  const c = S[st];
  return (
    <div style={{
      background: "#16161f",
      border: `1px solid ${c.col}33`,
      borderRadius: 16,
      padding: "18px 16px",
      display: "flex", flexDirection: "column", alignItems: "center", gap: 6,
      position: "relative", overflow: "hidden",
    }}>
      {/* glow bg */}
      <div style={{
        position: "absolute", inset: 0, borderRadius: 16,
        background: `radial-gradient(circle at 50% 0%, ${c.col}18, transparent 70%)`,
        pointerEvents: "none",
      }} />
      <span style={{ fontSize: 22 }}>{icon}</span>
      <Gauge value={value} max={max || 100} id={id} unit={unit} />
      <div style={{ fontSize: 11, fontWeight: 700, color: "#888", textTransform: "uppercase", letterSpacing: "0.8px" }}>
        {label}
      </div>
      <span style={{
        fontSize: 10, fontWeight: 700, padding: "2px 8px",
        background: c.badge, color: c.text, borderRadius: 4, letterSpacing: "0.5px",
      }}>
        {st === "ok" ? "GOOD" : st === "warn" ? "WARNING" : "DANGER"}
      </span>
    </div>
  );
}

// ── Recharts history sparkline ─────────────────────────────────────
function Sparkline({ data, dataKey, color }) {
  return (
    <ResponsiveContainer width="100%" height={55}>
      <LineChart data={data} margin={{ top: 4, right: 4, left: -30, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#ffffff08" />
        <XAxis dataKey="ts" hide />
        <YAxis domain={[0, 100]} tick={{ fontSize: 9, fill: "#555" }} />
        <Tooltip
          contentStyle={{ background: "#1a1a28", border: "1px solid #333", borderRadius: 8, fontSize: 11 }}
          labelStyle={{ color: "#888" }}
          formatter={(v) => [`${v}%`, dataKey.toUpperCase()]}
        />
        <Line type="monotone" dataKey={dataKey} stroke={color} strokeWidth={2}
          dot={false} animationDuration={400} />
      </LineChart>
    </ResponsiveContainer>
  );
}

// ── Process table row ─────────────────────────────────────────────
function ProcRow({ name, ram, cpu, rank }) {
  const col = ram > 18 ? "#f87171" : ram > 10 ? "#f59e0b" : "#22d3a5";
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 10,
      padding: "8px 14px",
      background: rank === 0 ? "#1a1a28" : "transparent",
      borderBottom: "1px solid #1e1e2e",
    }}>
      <span style={{ fontFamily: "monospace", fontSize: 11, color: "#555", minWidth: 18 }}>
        {rank + 1}
      </span>
      <span style={{ flex: 1, fontSize: 13, fontWeight: 600, color: rank === 0 ? col : "#ccc",
        overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {name}
      </span>
      <div style={{ width: 80 }}>
        <div style={{ height: 3, background: "#1e1e2e", borderRadius: 2, overflow: "hidden" }}>
          <div style={{
            height: "100%", width: `${Math.min(100, ram * 4)}%`,
            background: col, borderRadius: 2, transition: "width 1s",
          }} />
        </div>
      </div>
      <span style={{ fontFamily: "monospace", fontSize: 12, color: col, minWidth: 38, textAlign: "right" }}>
        {ram}%
      </span>
      <span style={{ fontFamily: "monospace", fontSize: 11, color: "#555", minWidth: 50, textAlign: "right" }}>
        {cpu}% cpu
      </span>
    </div>
  );
}

// ── Overall health score ring ──────────────────────────────────────
function ScoreRing({ score }) {
  const col = score >= 80 ? "#22d3a5" : score >= 60 ? "#f59e0b" : "#f87171";
  const grade = score >= 85 ? "Excellent" : score >= 70 ? "Good" : score >= 55 ? "Fair" : "Critical";
  const r = 44, circ = 2 * Math.PI * r;
  const offset = circ * (1 - score / 100);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
      <div style={{ position: "relative", width: 110, height: 110 }}>
        <svg width="110" height="110" viewBox="0 0 110 110" style={{ transform: "rotate(-90deg)" }}>
          <circle cx="55" cy="55" r={r} fill="none" stroke="#1e1e2e" strokeWidth="7" />
          <circle cx="55" cy="55" r={r} fill="none" stroke={col} strokeWidth="7"
            strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"
            style={{ transition: "stroke-dashoffset 1.2s ease, stroke 0.5s" }} />
        </svg>
        <div style={{
          position: "absolute", inset: 0,
          display: "flex", flexDirection: "column",
          alignItems: "center", justifyContent: "center",
        }}>
          <span style={{ fontFamily: "monospace", fontSize: 24, fontWeight: 800, color: col, lineHeight: 1 }}>
            <AnimNum value={score} />
          </span>
          <span style={{ fontSize: 10, color: "#666", marginTop: 2 }}>/ 100</span>
        </div>
      </div>
      <span style={{ fontSize: 16, fontWeight: 800, color: col }}>{grade}</span>
      <span style={{ fontSize: 11, color: "#666" }}>Health Score</span>
    </div>
  );
}

// ── AI Risk Prediction banner ──────────────────────────────────────
function PredBanner({ pred }) {
  if (!pred) return null;
  const map = {
    HIGH:   { bg: "#2e1010", border: "#f87171", icon: "⚠️" },
    MEDIUM: { bg: "#2e2200", border: "#f59e0b", icon: "🔔" },
    LOW:    { bg: "#0d2e27", border: "#22d3a5", icon: "✅" },
  };
  const m = map[pred.level] || map.LOW;
  return (
    <div style={{
      background: m.bg, border: `1px solid ${m.border}55`,
      borderRadius: 14, padding: "14px 18px",
      display: "flex", gap: 12, alignItems: "flex-start",
    }}>
      <span style={{ fontSize: 22, flexShrink: 0 }}>{m.icon}</span>
      <div>
        <div style={{ fontWeight: 700, fontSize: 13, color: m.border, marginBottom: 4 }}>
          AI Risk Prediction — {pred.level} &nbsp;
          <span style={{ fontSize: 11, fontWeight: 400, color: "#666" }}>
            (risk score: {pred.score}/100)
          </span>
        </div>
        <div style={{ fontSize: 13, color: "#aaa", lineHeight: 1.6 }}>{pred.text}</div>
      </div>
    </div>
  );
}

// ── Metric definitions ────────────────────────────────────────────
const METAS = [
  { id: "cpu",      label: "CPU Load",   icon: "💻", unit: "%"   },
  { id: "ram",      label: "RAM Usage",  icon: "🧠", unit: "%"   },
  { id: "battery",  label: "Battery",    icon: "🔋", unit: "%"   },
  { id: "temp",     label: "CPU Temp",   icon: "🌡️", unit: "°"  },
  { id: "storage",  label: "Storage",    icon: "💾", unit: "%"   },
  { id: "net_mbps", label: "Net Speed",  icon: "📶", unit: "M", max: 150 },
];

// ── Main App ──────────────────────────────────────────────────────
export default function App() {
  const [data,      setData]      = useState(null);
  const [history,   setHistory]   = useState([]);
  const [loading,   setLoading]   = useState(false);
  const [err,       setErr]       = useState(null);
  const [tab,       setTab]       = useState("dashboard");
  const [scanCount, setScanCount] = useState(0);

  const fetchAll = useCallback(async () => {
    setLoading(true); setErr(null);
    try {
      const [mRes, hRes] = await Promise.all([
        fetch(`${API}/metrics`),
        fetch(`${API}/history?limit=30`),
      ]);
      if (!mRes.ok) throw new Error();
      const m = await mRes.json();
      const h = await hRes.json();
      setData(m);
      setHistory(h.reverse());   // oldest first for chart
      setScanCount(c => c + 1);
    } catch {
      setErr("❌ Cannot reach backend. Make sure FastAPI is running on port 8000.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchAll();
    const id = setInterval(fetchAll, 15000);
    return () => clearInterval(id);
  }, [fetchAll]);

  const tabs = ["dashboard", "history", "processes"];

  return (
    <div style={{ minHeight: "100vh", background: "#0f0f13", padding: "0 0 40px" }}>

      {/* ── TOP BAR ── */}
      <div style={{
        background: "#13131b",
        borderBottom: "1px solid #1e1e2e",
        padding: "14px 28px",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        position: "sticky", top: 0, zIndex: 99,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{
            width: 10, height: 10, borderRadius: "50%", background: "#22d3a5",
            boxShadow: "0 0 8px #22d3a5",
            animation: "pulse 2s infinite",
          }} />
          <span style={{ fontSize: 18, fontWeight: 800, letterSpacing: "-0.5px" }}>
            Pulse<span style={{ color: "#22d3a5" }}>IQ</span>
          </span>
          <span style={{ fontSize: 11, color: "#444", marginLeft: 2 }}>
            AI-Driven System Health Intelligence
          </span>
          {data && (
            <span style={{ fontSize: 11, color: "#555", fontFamily: "monospace", marginLeft: 6 }}>
              {data.hostname} · {data.os}
            </span>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 11, color: "#555", fontFamily: "monospace" }}>
            Scans: {scanCount} &nbsp;|&nbsp; Auto-refresh: 15s
          </span>
          <button onClick={fetchAll} disabled={loading} style={{
            background: loading ? "#1a1a28" : "#22d3a511",
            border: `1px solid ${loading ? "#333" : "#22d3a555"}`,
            borderRadius: 8, padding: "6px 16px",
            color: "#22d3a5",
            fontSize: 12, fontWeight: 700, cursor: loading ? "wait" : "pointer",
          }}>
            {loading ? "⟳ Scanning…" : "⟳ Scan Now"}
          </button>
        </div>
      </div>

      {/* ── NAV TABS ── */}
      <div style={{ display: "flex", gap: 4, padding: "14px 28px 0" }}>
        {tabs.map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding: "6px 18px", borderRadius: 8, fontSize: 12, fontWeight: 700,
            border: "none", cursor: "pointer", textTransform: "capitalize",
            background: tab === t ? "#22d3a5" : "transparent",
            color: tab === t ? "#0f0f13" : "#666",
          }}>{t}</button>
        ))}
      </div>

      <div style={{ padding: "18px 28px", maxWidth: 1100, margin: "0 auto" }}>

        {/* ── ERROR ── */}
        {err && (
          <div style={{
            background: "#2e1010", border: "1px solid #f8717155",
            borderRadius: 12, padding: "14px 18px", marginBottom: 18,
            fontSize: 13, color: "#f87171",
          }}>
            {err}
            <div style={{ marginTop: 6, fontSize: 12, color: "#888" }}>
              Run: <code style={{ background: "#1a1a28", padding: "2px 8px", borderRadius: 4 }}>
                uvicorn main:app --reload --port 8000
              </code>
            </div>
          </div>
        )}

        {/* ══ TAB 1 — DASHBOARD ══ */}
        {tab === "dashboard" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>

            {/* 6 metric cards */}
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(148px, 1fr))",
              gap: 12,
            }}>
              {METAS.map(m => data?.metrics ? (
                <MetricCard key={m.id} {...m} value={data.metrics[m.id]} />
              ) : (
                <div key={m.id} style={{
                  background: "#16161f", borderRadius: 16,
                  height: 170, display: "flex", alignItems: "center",
                  justifyContent: "center", color: "#333", fontSize: 22,
                  animation: "shimmer 1.5s infinite",
                }}>
                  {m.icon}
                </div>
              ))}
            </div>

            {/* Score + Prediction row */}
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
              <div style={{ flex: "0 0 auto" }}>
                {data && <ScoreRing score={data.score} />}
              </div>
              <div style={{ flex: 1, minWidth: 260 }}>
                {data?.prediction && <PredBanner pred={data.prediction} />}
              </div>
            </div>

            {/* AI Diagnostics panel */}
            {data?.messages?.length > 0 && (
              <div style={{
                background: "#13131b", border: "1px solid #1e1e2e",
                borderRadius: 14, overflow: "hidden",
              }}>
                <div style={{
                  padding: "10px 16px", borderBottom: "1px solid #1e1e2e",
                  fontSize: 11, fontWeight: 700, color: "#555",
                  textTransform: "uppercase", letterSpacing: "0.8px",
                }}>
                  🤖 AI Diagnostics
                </div>
                <div style={{ padding: "12px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
                  {data.messages.map((msg, i) => (
                    <div key={i} style={{ fontSize: 13, lineHeight: 1.6, color: "#ccc" }}>
                      {msg.text}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {data && (
              <div style={{ textAlign: "right", fontFamily: "monospace", fontSize: 11, color: "#444" }}>
                Last scanned: {data.timestamp}
              </div>
            )}
          </div>
        )}

        {/* ══ TAB 2 — HISTORY CHARTS (Recharts) ══ */}
        {tab === "history" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ fontSize: 13, color: "#555" }}>
              Showing last {history.length} readings — auto-collected every 15s scan
            </div>
            {[
              { key: "cpu",     label: "CPU %",       color: "#22d3a5" },
              { key: "ram",     label: "RAM %",       color: "#f59e0b" },
              { key: "temp",    label: "Temp °C",     color: "#f87171" },
              { key: "storage", label: "Storage %",   color: "#a78bfa" },
              { key: "score",   label: "Health Score",color: "#38bdf8" },
            ].map(({ key, label, color }) => (
              <div key={key} style={{
                background: "#13131b", border: "1px solid #1e1e2e",
                borderRadius: 14, padding: "14px 16px",
              }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: color, marginBottom: 8 }}>
                  {label}
                </div>
                {history.length > 1 ? (
                  <Sparkline data={history} dataKey={key} color={color} />
                ) : (
                  <div style={{ height: 55, display: "flex", alignItems: "center", justifyContent: "center", color: "#444", fontSize: 12 }}>
                    Collecting data… run a few more scans
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* ══ TAB 3 — PROCESSES ══ */}
        {tab === "processes" && (
          <div style={{
            background: "#13131b", border: "1px solid #1e1e2e",
            borderRadius: 14, overflow: "hidden",
          }}>
            <div style={{
              padding: "10px 14px", borderBottom: "1px solid #1e1e2e",
              display: "flex", gap: 10, alignItems: "center",
            }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: "#555",
                textTransform: "uppercase", letterSpacing: "0.8px", flex: 1 }}>
                Process
              </span>
              <span style={{ fontSize: 11, color: "#555", minWidth: 90, textAlign: "right" }}>RAM bar</span>
              <span style={{ fontSize: 11, color: "#555", minWidth: 45, textAlign: "right" }}>RAM</span>
              <span style={{ fontSize: 11, color: "#555", minWidth: 55, textAlign: "right" }}>CPU</span>
            </div>
            {data?.processes?.length > 0
              ? data.processes.map((p, i) => <ProcRow key={i} {...p} rank={i} />)
              : <div style={{ padding: 24, textAlign: "center", color: "#555", fontSize: 13 }}>
                  Scan to load processes…
                </div>
            }
            <div style={{ padding: "10px 14px", borderTop: "1px solid #1e1e2e", fontSize: 11, color: "#444" }}>
              Top {data?.processes?.length || 0} processes by RAM usage
            </div>
          </div>
        )}
      </div>

      <style>{`
        @keyframes pulse {
          0%,100% { opacity:1; transform:scale(1); }
          50%      { opacity:0.5; transform:scale(1.4); }
        }
        @keyframes shimmer {
          0%,100% { opacity:0.4; }
          50%      { opacity:0.7; }
        }
      `}</style>
    </div>
  );
}
