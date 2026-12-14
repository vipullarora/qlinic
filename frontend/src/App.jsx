import { useCallback, useEffect, useRef, useState } from "react";
import "./App.css";
import Background from "./Background";
import Intro from "./Intro";
import Logo from "./Logo";

const API = "https://qlinic-jprn.onrender.com";

const FEATURES = [
  {
    key: "token",
    title: "Digital token",
    description: "Get a token in seconds with your name and phone.",
  },
  {
    key: "queue",
    title: "Live queue",
    description: "The board refreshes automatically every 5 seconds.",
  },
  {
    key: "emergency",
    title: "Emergency priority",
    description: "Urgent cases are called first, without skipping others.",
  },
  {
    key: "wait",
    title: "Smart wait estimate",
    description: "Wait time based on people ahead and average service time.",
  },
  {
    key: "alerts",
    title: "Timely alerts",
    description: "Browser alert and beep when your turn is close.",
  },
  {
    key: "manage",
    title: "Cancel or check anytime",
    description:
      "Cancel your token or check status using token number and phone.",
  },
];

function FeatureIcon({ kind }) {
  if (kind === "token") {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M4 9a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1.5a1.5 1.5 0 0 0 0 3V15a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1.5a1.5 1.5 0 0 0 0-3V9z"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M9.5 12h5"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === "queue") {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M4 7h16M4 12h16M4 17h10"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === "emergency") {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M12 5v14M5 12h14"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === "wait") {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.9" />
        <path
          d="M12 7.5v4.5l3 1.8"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === "alerts") {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M15 17H5.5a1 1 0 0 1-.8-1.6L6 13.7V10a6 6 0 0 1 12 0v3.7l1.3 1.7a1 1 0 0 1-.8 1.6H15zm-4.5 2a1.6 1.6 0 0 0 3 0"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5.5 12.5l4.2 4.2L18.5 8"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function beep() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    osc.connect(ctx.destination);
    osc.frequency.value = 880;
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  } catch {
    // Ignore audio context errors if browser restricts playback
  }
}

function EmptyStateIcon() {
  return (
    <span className="empty-icon-tile" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.8" />
        <path
          d="M9 10.5h.01M15 10.5h.01M9 15c1-.8 2-1.2 3-1.2s2 .4 3 1.2"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

export default function App() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [emergency, setEmergency] = useState(false);
  const [myToken, setMyToken] = useState(null);
  const [wait, setWait] = useState(null);
  const [waits, setWaits] = useState({});
  const [queue, setQueue] = useState([]);
  const [checkNum, setCheckNum] = useState("");
  const [checkPhone, setCheckPhone] = useState("");
  const [checkResult, setCheckResult] = useState(null);
  const notifiedRef = useRef(false);
  const [showIntro, setShowIntro] = useState(true);
  const [view, setView] = useState("patient");

  const nowServingCardRef = useRef(null);
  const serving = queue.find((p) => p.status === "serving");
  const myQueueEntry = myToken
    ? queue.find((p) => p.number === myToken.number)
    : null;
  const myTokenStatus = (
    myQueueEntry?.status ||
    wait?.status ||
    myToken?.status ||
    "waiting"
  ).toLowerCase();

  const loadWait = useCallback(async (number) => {
    const res = await fetch(`${API}/wait-time/${number}`);
    return res.json();
  }, []);

  const checkAlerts = useCallback(async () => {
    try {
      await fetch(`${API}/check-alerts`);
    } catch {
      // Ignore transient network errors during background alert checks
    }
  }, []);

  const loadQueue = useCallback(async () => {
    try {
      const res = await fetch(`${API}/queue`);
      const data = await res.json();
      setQueue(data);

      const newWaits = {};
      for (const p of data) {
        if (p.status === "waiting") {
          const r = await fetch(`${API}/wait-time/${p.number}`);
          newWaits[p.number] = await r.json();
        }
      }
      setWaits(newWaits);

      if (myToken && !notifiedRef.current) {
        const mine = data.find((p) => p.number === myToken.number);
        const ahead =
          mine && mine.status === "waiting"
            ? newWaits[mine.number]?.people_ahead
            : null;
        if (ahead !== null && ahead !== undefined && ahead >= 1 && ahead <= 2) {
          notifiedRef.current = true;
          beep();
          window.alert(
            `Your token #${mine.number} is coming up soon! Please proceed near the counter.`
          );
        }
      }
    } catch {
      // Ignore transient polling failures if backend is unavailable
    }
  }, [myToken]);

  useEffect(() => {
    if (showIntro) return;

    Promise.resolve().then(() => {
      loadQueue();
      checkAlerts();
    });

    const id = window.setInterval(() => {
      loadQueue();
      checkAlerts();
      if (myToken && myToken.number) {
        loadWait(myToken.number)
          .then(setWait)
          .catch(() => {});
      }
    }, 5000);

    return () => window.clearInterval(id);
  }, [myToken, showIntro, loadQueue, checkAlerts, loadWait]);

  async function getToken() {
    if (!name || !phone) return;
    try {
      const res = await fetch(`${API}/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, is_emergency: emergency }),
      });
      const token = await res.json();
      if (!res.ok || token.number === undefined) {
        alert("Could not create token. Please check the backend terminal.");
        return;
      }
      notifiedRef.current = false;
      setMyToken(token);
      setWait(await loadWait(token.number));
      loadQueue();
    } catch {
     alert("Could not create token. Please check the backend terminal.");
    }
  }

  async function cancelToken() {
    if (!myToken) return;
    try {
      const res = await fetch(`${API}/cancel/${myToken.number}`, {
        method: "POST",
      });
      const data = await res.json();
      window.alert(data.message);
      loadQueue();
    } catch {
      window.alert("Failed to cancel token.");
    }
  }

  async function checkStatus() {
    try {
      const res = await fetch(
        `${API}/status?number=${checkNum}&phone=${encodeURIComponent(
          checkPhone
        )}`
      );
      setCheckResult(await res.json());
    } catch {
      setCheckResult({ message: "Unable to check status right now." });
    }
  }

  async function callNext() {
    try {
      const res = await fetch(`${API}/next`, { method: "POST" });
      const data = await res.json();
      if (data.message) window.alert(data.message);
      loadQueue();
    } catch {
      window.alert("Unable to reach backend.");
    }
  }

  async function completeCurrent() {
    try {
      await fetch(`${API}/complete`, { method: "POST" });
      loadQueue();
    } catch {
      window.alert("Unable to reach backend.");
    }
  }

  function handleViewSwitch(nextView) {
    setView(nextView);
    if (nextView === "staff") {
      nowServingCardRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }

  if (showIntro) {
    return <Intro onDone={() => setShowIntro(false)} />;
  }

  return (
    <>
      <Background />

      <div className="app-container">
        <header className="app-header">
          <div className="header-brand">
            <Logo size={40} />
            <div className="header-wordmark-wrap">
              <span className="header-wordmark">
                <span className="brand-q">Q</span>linic
              </span>
              <span className="header-tagline">
                Your turn, without the wait.
              </span>
            </div>
          </div>

          <div
            className="segmented-toggle"
            role="tablist"
            aria-label="Switch between Patient and Staff view"
          >
            <button
              type="button"
              role="tab"
              aria-selected={view === "patient"}
              className={`segmented-toggle__btn ${
                view === "patient" ? "is-active" : ""
              }`}
              onClick={() => handleViewSwitch("patient")}
            >
              Patient
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "staff"}
              className={`segmented-toggle__btn ${
                view === "staff" ? "is-active" : ""
              }`}
              onClick={() => handleViewSwitch("staff")}
            >
              Staff
            </button>
          </div>
        </header>

        <section className="hero">
          <span className="hero-pill">CLINIC QUEUE MANAGEMENT</span>
          <h1 className="hero-headline">
            <span className="hero-line1">Don&apos;t wait in line.</span>
            <span className="hero-line2-wrap">
              <span className="hero-line2">Let the line come to you.</span>
              <svg
                className="hero-swoosh"
                viewBox="0 0 300 14"
                preserveAspectRatio="none"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient
                    id="hero-swoosh-gradient"
                    x1="0"
                    y1="0"
                    x2="300"
                    y2="0"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop offset="0%" stopColor="#0d9488" />
                    <stop offset="100%" stopColor="#4f46e5" />
                  </linearGradient>
                </defs>
                <path
                  d="M2 9 Q 75 0 150 8 T 298 7"
                  stroke="url(#hero-swoosh-gradient)"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>
          <p className="hero-subtitle">
            Qlinic turns crowded waiting rooms into predictable patient flow:
            live queue, fair priority and smart wait estimates.
          </p>
        </section>

        <main className="grid-3col">
          {/* Column 1 */}
          <div className="grid-col">
            {/* a) Patient check-in card */}
            <section className="card" aria-labelledby="user-screen-title">
              <span className="section-label">PATIENT CHECK-IN</span>
              <h2 id="user-screen-title">User Screen</h2>
              <p className="card-subtitle">
                Enter your details to get a token in seconds.
              </p>

              <div className="input-stack">
                <input
                  type="text"
                  placeholder="Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="Phone (10 digits)"
                  value={phone}
                  onChange={(e) =>
                    setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                  }
                />
              </div>

              <div className="form-actions">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={emergency}
                    onChange={(e) => setEmergency(e.target.checked)}
                  />
                  <span>Emergency</span>
                </label>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={getToken}
                >
                  Get Token
                </button>
              </div>

              {myToken && (
                <div className="my-token-box">
                  <div className="my-token-head">
                    <span className="section-label">YOUR TOKEN</span>
                    <span className={`badge ${myTokenStatus}`}>
                      {myTokenStatus.toUpperCase()}
                    </span>
                  </div>

                  <div className="my-token-hero">
                    <div className="my-token-big">#{myToken.number}</div>
                    <div className="my-token-name">{myToken.name}</div>
                  </div>

                  <div className="my-token-metrics">
                    <div className="my-token-stat my-token-stat--wait">
                      <span className="my-token-stat__label">
                        PREDICTED WAIT
                      </span>
                      <span className="my-token-stat__value">
                        {wait && wait.estimated_wait_minutes !== undefined
                          ? `${wait.estimated_wait_minutes} mins`
                          : "--"}
                      </span>
                    </div>

                    <div className="my-token-stat my-token-stat--ahead">
                      <span className="my-token-stat__label">
                        PEOPLE AHEAD
                      </span>
                      <span className="my-token-stat__value">
                        {wait && wait.people_ahead !== undefined
                          ? wait.people_ahead
                          : "--"}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-danger btn-full"
                    onClick={cancelToken}
                  >
                    Cancel Token
                  </button>
                </div>
              )}
            </section>

            {/* b) Check My Status card */}
            <section className="card" aria-labelledby="check-status-title">
              <span className="section-label">QUICK LOOKUP</span>
              <h2 id="check-status-title">Check My Status</h2>
              <p className="card-subtitle">
                Enter your token number and phone to see your status.
              </p>

              <div className="status-inputs">
                <input
                  type="number"
                  placeholder="Token number"
                  value={checkNum}
                  onChange={(e) => setCheckNum(e.target.value)}
                />
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="Phone"
                  value={checkPhone}
                  onChange={(e) => setCheckPhone(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={checkStatus}
                >
                  Check
                </button>
              </div>

              {checkResult && (
                <div className="status-result-box">
                  {checkResult.message ? (
                    <span>{checkResult.message}</span>
                  ) : (
                    <>
                      <div className="status-result-line">
                        #{checkResult.number} {checkResult.name} -{" "}
                        {checkResult.status}
                      </div>
                      {checkResult.status === "waiting" && (
                        <div className="status-result-sub">
                          {checkResult.people_ahead} people ahead, ~
                          {checkResult.estimated_wait_minutes} min
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </section>
          </div>

          {/* Column 2 */}
          <div className="grid-col">
            {/* c) Now Serving card */}
            <section
              ref={nowServingCardRef}
              className={`card ${view === "staff" ? "card--staff-focus" : ""}`}
              aria-labelledby="now-serving-title"
            >
              <span className="section-label">CURRENT</span>
              <h2 id="now-serving-title">Now Serving</h2>
              <p className="card-subtitle">
                The person currently being attended to.
              </p>

              <div className="now-serving-box">
                <div className="now-serving-label">Now serving</div>
                {serving ? (
                  <>
                    <div className="now-serving-number">{serving.number}</div>
                    <div className="now-serving-name">{serving.name}</div>
                  </>
                ) : (
                  <div className="empty-state">
                    <EmptyStateIcon />
                    <span>No one being served</span>
                  </div>
                )}
              </div>

              <div className="staff-btn-row">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={callNext}
                >
                  Next
                </button>
                <button
                  type="button"
                  className="btn btn-success"
                  onClick={completeCurrent}
                >
                  Complete
                </button>
              </div>
            </section>
          </div>

          {/* Column 3 */}
          <div className="grid-col">
            {/* d) Live Queue card */}
            <section className="card" aria-labelledby="live-queue-title">
              <span className="section-label">REAL-TIME BOARD</span>
              <h2 id="live-queue-title">Live Queue</h2>
              <p className="card-subtitle">
                Updates automatically every 5 seconds.
              </p>

              {queue.length === 0 ? (
                <div className="empty-state empty-state--box">
                  <EmptyStateIcon />
                  <span>No one in queue.</span>
                </div>
              ) : (
                <div className="queue-list">
                  {queue.map((p) => (
                    <div
                      key={p.number}
                      className={`queue-item ${
                        myToken && myToken.number === p.number ? "me" : ""
                      }`}
                    >
                      <div className="queue-item__left">
                        <div className="queue-item__top">
                          <span className="queue-item__label">
                            {p.number} - {p.name}
                          </span>
                          {p.is_emergency ? (
                            <span className="emergency-tag">EMERGENCY</span>
                          ) : null}
                        </div>
                        {p.status === "waiting" &&
                          waits[p.number] &&
                          waits[p.number].estimated_wait_minutes !==
                            undefined && (
                            <span className="queue-item__wait">
                              Predicted wait:{" "}
                              {waits[p.number].estimated_wait_minutes} min
                            </span>
                          )}
                      </div>

                      <div className="queue-item__right">
                        <span className={`badge ${p.status}`}>{p.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </main>

        <section className="features-section" aria-labelledby="features-heading">
          <div className="features-header">
            <h2 id="features-heading">Built for smoother clinic flow</h2>
            <p>
              Everything your clinic needs to keep patients calm and informed.
            </p>
          </div>

          <div className="features-grid">
            {FEATURES.map((item) => (
              <article key={item.key} className="card feature-card">
                <span className="feature-icon-tile" aria-hidden="true">
                  <FeatureIcon kind={item.key} />
                </span>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
