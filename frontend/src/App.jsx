import { useEffect, useRef, useState } from "react";
import "./App.css";
import Intro from "./Intro";
import Background from "./Background";
import Logo from "./Logo";

const API = "https://qlinic-api.onrender.com";

const cardStyle = {
  background: "#fff",
  border: "1px solid #e5e7eb",
  borderRadius: 16,
  padding: 24,
  boxShadow: "0 8px 24px rgba(17,24,39,0.06)",
};

const inputStyle = {
  height: 46,
  borderRadius: 12,
  border: "1px solid #cbd5e1",
  padding: "0 12px",
  width: "100%",
  boxSizing: "border-box",
  fontSize: 15,
};

const btnStyle = {
  height: 44,
  padding: "0 20px",
  border: "none",
  borderRadius: 12,
  background: "#4f46e5",
  color: "#fff",
  fontWeight: 600,
  cursor: "pointer",
};

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    osc.connect(ctx.destination);
    osc.frequency.value = 880;
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  } catch (e) {}
}

export default function App() {
  const [showIntro, setShowIntro] = useState(true);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [emergency, setEmergency] = useState(false);
  const [doctorId, setDoctorId] = useState("");

  const [doctors, setDoctors] = useState([]);
  const [myToken, setMyToken] = useState(null);
  const [wait, setWait] = useState(null);
  const [waits, setWaits] = useState({});
  const [queue, setQueue] = useState([]);

  const [checkNum, setCheckNum] = useState("");
  const [checkPhone, setCheckPhone] = useState("");
  const [checkResult, setCheckResult] = useState(null);

  const notifiedRef = useRef(false);
  const myTokenRef = useRef(null);
  const formRef = useRef(null);

  const serving = queue.find((p) => p.status === "serving");

  useEffect(() => {
    myTokenRef.current = myToken;
  }, [myToken]);

  async function loadDoctors() {
    try {
      const res = await fetch(`${API}/doctors/availability`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data)) setDoctors(data);
    } catch (e) {}
  }

  async function loadQueue() {
    try {
      const res = await fetch(`${API}/queue`);
      const data = await res.json();
      if (!Array.isArray(data)) return;
      setQueue(data);

      const newWaits = {};
      for (const p of data) {
        if (p.status === "waiting") {
          const r = await fetch(`${API}/wait-time/${p.number}`);
          newWaits[p.number] = await r.json();
        }
      }
      setWaits(newWaits);

      const t = myTokenRef.current;
      if (t && !notifiedRef.current) {
        const mine = data.find((p) => p.number === t.number);
        const ahead =
          mine && mine.status === "waiting" ? newWaits[mine.number]?.people_ahead : null;
        if (ahead !== null && ahead !== undefined && ahead >= 1 && ahead <= 2) {
          notifiedRef.current = true;
          beep();
          window.alert(
            `Your token #${mine.number} is coming up soon! Please proceed near the counter.`
          );
        }
      }
    } catch (e) {}
  }

  async function checkAlerts() {
    try {
      await fetch(`${API}/check-alerts`);
    } catch (e) {}
  }

  async function loadWait(number) {
    const res = await fetch(`${API}/wait-time/${number}`);
    return res.json();
  }

  async function refreshAll() {
    await Promise.all([loadDoctors(), loadQueue(), checkAlerts()]);
    const t = myTokenRef.current;
    if (t) {
      try {
        setWait(await loadWait(t.number));
      } catch (e) {}
    }
  }

  useEffect(() => {
    if (showIntro) return;
    refreshAll();
    const id = setInterval(refreshAll, 5000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showIntro]);

  async function getToken() {
    if (!name || !phone) {
      alert("Please enter name and phone.");
      return;
    }
    try {
      const res = await fetch(`${API}/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          is_emergency: emergency,
          doctor_id: doctorId ? Number(doctorId) : null,
        }),
      });
      const token = await res.json();
      if (!res.ok || token.number === undefined) {
        alert("Could not create token. Please try again.");
        return;
      }
      notifiedRef.current = false;
      myTokenRef.current = token;
      setMyToken(token);
      setWait(await loadWait(token.number));
      loadQueue();
      loadDoctors();
    } catch (e) {
      alert("Server not reachable. Please try again in a minute.");
    }
  }

  async function cancelToken() {
    if (!myToken) return;
    const res = await fetch(`${API}/cancel/${myToken.number}`, { method: "POST" });
    const data = await res.json();
    alert(data.message);
    loadQueue();
    loadDoctors();
  }

  async function checkStatus() {
    const res = await fetch(
      `${API}/status?number=${checkNum}&phone=${encodeURIComponent(checkPhone)}`
    );
    setCheckResult(await res.json());
  }

  async function callNext() {
    const res = await fetch(`${API}/next`, { method: "POST" });
    const data = await res.json();
    if (data.message) alert(data.message);
    loadQueue();
  }

  async function completeCurrent() {
    await fetch(`${API}/complete`, { method: "POST" });
    loadQueue();
    loadDoctors();
  }

  function pickDoctor(id) {
    setDoctorId(String(id));
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  if (showIntro) return <Intro onDone={() => setShowIntro(false)} />;

  const selectedDoctor = doctors.find((d) => String(d.id) === doctorId);

  return (
    <>
      <Background />
      <div style={{ position: "relative", zIndex: 1, maxWidth: 1200, margin: "0 auto", padding: "0 24px 60px" }}>
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            background: "#fff",
            borderBottom: "1px solid #e5e7eb",
            padding: "14px 24px",
            margin: "0 -24px 32px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 24, fontWeight: 700, color: "#111827" }}>
            <Logo size={40} />
            <span>
              <span style={{ color: "#0d9488" }}>Q</span>linic
            </span>
          </div>
        </header>

        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: "0.08em", color: "#0d9488", textTransform: "uppercase" }}>
            Clinic queue management
          </div>
          <h1 style={{ fontSize: 44, fontWeight: 800, color: "#111827", margin: "12px 0 8px" }}>
            Don't wait in line.
          </h1>
          <p style={{ color: "#4b5563", maxWidth: 560, margin: "0 auto" }}>
            Qlinic turns crowded waiting rooms into predictable patient flow: live queue, fair priority and smart wait estimates.
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 24 }}>
          {/* Patient check-in */}
          <section ref={formRef} style={cardStyle}>
            <div style={{ fontSize: 12, fontWeight: 600, color: "#0d9488", textTransform: "uppercase", letterSpacing: "0.08em" }}>
              Patient check-in
            </div>
            <h2 style={{ margin: "4px 0 6px", color: "#111827" }}>User Screen</h2>
            <p style={{ color: "#9ca3af", fontSize: 14, marginTop: 0 }}>
              Enter your details to get a token in seconds.
            </p>

            <div style={{ display: "grid", gap: 10 }}>
              <input
                style={inputStyle}
                placeholder="Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <input
                style={inputStyle}
                type="tel"
                placeholder="Phone (10 digits)"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
              />
              <select
                style={inputStyle}
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
              >
                <option value="">Select doctor (optional)</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} - {d.specialty} - ₹{d.consult_fee}
                  </option>
                ))}
              </select>
            </div>

            {selectedDoctor && (
              <div style={{ marginTop: 10, fontSize: 14, color: "#4b5563" }}>
                Selected: <b>{selectedDoctor.name}</b> ({selectedDoctor.specialty})
              </div>
            )}

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 14 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 8, color: "#111827" }}>
                <input
                  type="checkbox"
                  checked={emergency}
                  onChange={(e) => setEmergency(e.target.checked)}
                />
                Emergency
              </label>
              <button style={btnStyle} onClick={getToken}>Get Token</button>
            </div>

            {myToken && (
              <div style={{ marginTop: 16, padding: 16, background: "#eef2ff", borderRadius: 12, borderLeft: "3px solid #4f46e5" }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: "#0d9488", textTransform: "uppercase" }}>
                  Your token
                </div>
                <div style={{ fontSize: 48, fontWeight: 800, color: "#4f46e5", textAlign: "center" }}>
                  #{myToken.number}
                </div>
                <div style={{ textAlign: "center", fontWeight: 600, color: "#111827" }}>{myToken.name}</div>
                {wait && wait.estimated_wait_minutes !== undefined && (
                  <div style={{ marginTop: 10, color: "#111827" }}>
                    Estimated wait: <b>{wait.estimated_wait_minutes} min</b> ({wait.people_ahead} people ahead)
                  </div>
                )}
                <button
                  onClick={cancelToken}
                  style={{ ...btnStyle, background: "#dc2626", marginTop: 12, width: "100%" }}
                >
                  Cancel Token
                </button>
              </div>
            )}
          </section>

          {/* Status lookup */}
          <section style={cardStyle}>
            <div style={{ fontSize: 12, fontWeight: 600, color: "#0d9488", textTransform: "uppercase", letterSpacing: "0.08em" }}>
              Quick lookup
            </div>
            <h2 style={{ margin: "4px 0 6px", color: "#111827" }}>Check My Status</h2>
            <p style={{ color: "#9ca3af", fontSize: 14, marginTop: 0 }}>
              Enter your token number and phone to see your status.
            </p>
            <div style={{ display: "grid", gap: 10 }}>
              <input
                style={inputStyle}
                type="number"
                placeholder="Token number"
                value={checkNum}
                onChange={(e) => setCheckNum(e.target.value)}
              />
              <input
                style={inputStyle}
                type="tel"
                placeholder="Phone"
                value={checkPhone}
                onChange={(e) => setCheckPhone(e.target.value)}
              />
              <button style={btnStyle} onClick={checkStatus}>Check</button>
            </div>
            {checkResult && (
              <div style={{ marginTop: 16, padding: 16, background: "#f9fafb", borderRadius: 12, color: "#111827" }}>
                {checkResult.message ? (
                  checkResult.message
                ) : (
                  <>
                    <div>
                      #{checkResult.number} {checkResult.name} - <b>{checkResult.status}</b>
                    </div>
                    {checkResult.status === "waiting" && (
                      <div style={{ color: "#4b5563", marginTop: 4 }}>
                        {checkResult.people_ahead} people ahead, ~{checkResult.estimated_wait_minutes} min
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </section>

          {/* Now serving */}
          <section style={cardStyle}>
            <div style={{ fontSize: 12, fontWeight: 600, color: "#0d9488", textTransform: "uppercase", letterSpacing: "0.08em" }}>
              Current
            </div>
            <h2 style={{ margin: "4px 0 6px", color: "#111827" }}>Now Serving</h2>
            <p style={{ color: "#9ca3af", fontSize: 14, marginTop: 0 }}>
              The person currently being attended to.
            </p>
            <div style={{ textAlign: "center", padding: 20, background: "#f0fdfa", border: "1px solid #ccfbf1", borderRadius: 14, marginBottom: 16 }}>
              {serving ? (
                <>
                  <div style={{ color: "#9ca3af" }}>Now serving</div>
                  <div style={{ fontSize: 48, fontWeight: 800, color: "#0d9488" }}>{serving.number}</div>
                  <div style={{ fontSize: 18, fontWeight: 600, color: "#111827" }}>{serving.name}</div>
                </>
              ) : (
                <div style={{ color: "#9ca3af" }}>No one being served</div>
              )}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button style={{ ...btnStyle, flex: 1 }} onClick={callNext}>Next</button>
              <button style={{ ...btnStyle, flex: 1, background: "#16a34a" }} onClick={completeCurrent}>
                Complete
              </button>
            </div>
          </section>

          {/* Live queue */}
          <section style={cardStyle}>
            <div style={{ fontSize: 12, fontWeight: 600, color: "#0d9488", textTransform: "uppercase", letterSpacing: "0.08em" }}>
              Real-time board
            </div>
            <h2 style={{ margin: "4px 0 6px", color: "#111827" }}>Live Queue</h2>
            <p style={{ color: "#9ca3af", fontSize: 14, marginTop: 0 }}>
              Updates automatically every 5 seconds.
            </p>
            {queue.length === 0 && <p style={{ color: "#4b5563" }}>No one in queue.</p>}
            {queue.map((p) => {
              const isMine = myToken && myToken.number === p.number;
              return (
                <div
                  key={p.number}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                    padding: "12px 14px",
                    marginBottom: 8,
                    border: "1px solid #e5e7eb",
                    borderLeft: isMine ? "3px solid #4f46e5" : "1px solid #e5e7eb",
                    borderRadius: 12,
                    background: isMine ? "#eef2ff" : "#fff",
                    color: "#111827",
                  }}
                >
                  <span>
                    {p.number} - {p.name}
                    {p.is_emergency ? <b style={{ color: "#b91c1c" }}> EMERGENCY</b> : null}
                  </span>
                  {waits[p.number] && p.status === "waiting" && (
                    <span style={{ fontSize: 13, color: "#9ca3af" }}>
                      ~{waits[p.number].estimated_wait_minutes} min
                    </span>
                  )}
                  <span style={{ fontSize: 12, fontWeight: 600, padding: "4px 10px", borderRadius: 999, ...badgeStyle(p.status) }}>
                    {p.status}
                  </span>
                </div>
              );
            })}
          </section>
        </div>

        {/* Doctors */}
        <section style={{ ...cardStyle, marginTop: 24 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: "#0d9488", textTransform: "uppercase", letterSpacing: "0.08em" }}>
            Top doctors
          </div>
          <h2 style={{ margin: "4px 0 6px", color: "#111827" }}>Choose a doctor</h2>
          <p style={{ color: "#9ca3af", fontSize: 14, marginTop: 0 }}>
            Availability updates automatically. Click "Get Token" to select a doctor.
          </p>

          {doctors.length === 0 && (
            <p style={{ color: "#4b5563" }}>No doctors added yet.</p>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 16 }}>
            {doctors.map((d) => (
              <div
                key={d.id}
                style={{
                  border: String(d.id) === doctorId ? "2px solid #4f46e5" : "1px solid #e5e7eb",
                  borderRadius: 16,
                  padding: 16,
                  background: "#fff",
                }}
              >
                <div
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: "50%",
                    background: "#ccfbf1",
                    color: "#0d9488",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: 700,
                    marginBottom: 10,
                  }}
                >
                  {d.name.replace(/^Dr\.?\s*/i, "").split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
                </div>
                <div style={{ fontWeight: 700, color: "#111827" }}>{d.name}</div>
                <div style={{ color: "#6b7280", fontSize: 14 }}>{d.specialty}</div>
                <div style={{ color: "#4b5563", fontSize: 14, marginTop: 6 }}>
                  Fee: ₹{d.consult_fee} · ~{d.avg_minutes} min per patient
                </div>
                <div
                  style={{
                    marginTop: 8,
                    fontSize: 13,
                    fontWeight: 600,
                    color: d.available ? "#16a34a" : "#dc2626",
                  }}
                >
                  {d.available ? "Available" : "Busy"} ({d.waiting} waiting)
                </div>
                <button
                  onClick={() => pickDoctor(d.id)}
                  style={{ ...btnStyle, marginTop: 10, width: "100%" }}
                >
                  Get Token
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

function badgeStyle(status) {
  if (status === "waiting") return { background: "#fef3c7", color: "#92400e" };
  if (status === "serving") return { background: "#dcfce7", color: "#166534" };
  if (status === "done" || status === "cancelled") return { background: "#f3f4f6", color: "#6b7280" };
  return {};
}
