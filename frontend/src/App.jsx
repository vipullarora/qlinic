import { useCallback, useEffect, useRef, useState } from "react";
import { BrowserRouter, Link, NavLink, Navigate, Route, Routes } from "react-router-dom";
import "./App.css";
import Background from "./Background";
import Intro from "./Intro";
import Logo from "./Logo";
import Toast from "./components/Toast";
import PatientPage from "./pages/PatientPage";
import StaffPage from "./pages/StaffPage";

const API = "https://qlinic-api.onrender.com";

function playAlertBeep() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.42);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
    osc.onended = () => {
      try {
        ctx.close();
      } catch {
        // ignore close errors
      }
    };
  } catch {
    // AudioContext may be blocked until user interaction
  }
}

export default function App() {
  const [showIntro, setShowIntro] = useState(() => {
    try {
      return sessionStorage.getItem("qlinic_intro_seen") !== "1";
    } catch {
      return true;
    }
  });

  const [doctors, setDoctors] = useState([]);
  const [queue, setQueue] = useState([]);
  const [waits, setWaits] = useState({});
  const [myToken, setMyToken] = useState(null);
  const [myWait, setMyWait] = useState(null);
  const [toast, setToast] = useState(null);

  const myTokenRef = useRef(null);
  const beepedTokenRef = useRef(null);
  const toastTimerRef = useRef(null);
  const serverUnreachableRef = useRef(false);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback((message, tone = "info") => {
    if (!message) return;
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), message, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  const handleIntroDone = useCallback(() => {
    try {
      sessionStorage.setItem("qlinic_intro_seen", "1");
    } catch {
      // ignore storage errors
    }
    setShowIntro(false);
  }, []);

  useEffect(() => {
    myTokenRef.current = myToken;
  }, [myToken]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const markReachable = useCallback(() => {
    serverUnreachableRef.current = false;
  }, []);

  const markUnreachable = useCallback(() => {
    if (!serverUnreachableRef.current) {
      serverUnreachableRef.current = true;
      showToast("Server not reachable, retrying...", "error");
    }
  }, [showToast]);

  const fetchDoctors = useCallback(async () => {
    try {
      const res = await fetch(`${API}/doctors/availability`);
      if (!res.ok) {
        markUnreachable();
        return;
      }
      const data = await res.json();
      if (Array.isArray(data)) {
        setDoctors(data);
        markReachable();
      }
    } catch {
      markUnreachable();
    }
  }, [markReachable, markUnreachable]);

  const fetchWaitTime = useCallback(async (number) => {
    try {
      const res = await fetch(`${API}/wait-time/${number}`);
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }, []);

  const maybeNotifyNearTurn = useCallback(
    (tokenNumber, waitInfo, status) => {
      if (status !== "waiting" || !waitInfo) return;
      const ahead = waitInfo.people_ahead;
      if (
        typeof ahead === "number" &&
        ahead >= 1 &&
        ahead <= 2 &&
        beepedTokenRef.current !== tokenNumber
      ) {
        beepedTokenRef.current = tokenNumber;
        playAlertBeep();
        showToast(
          `Your turn is near! ${ahead} ${ahead === 1 ? "person" : "people"} ahead.`,
          "warning"
        );
      }
    },
    [showToast]
  );

  const fetchQueue = useCallback(async () => {
    try {
      const res = await fetch(`${API}/queue`);
      if (!res.ok) {
        markUnreachable();
        return;
      }
      const data = await res.json();
      if (!Array.isArray(data)) return;
      setQueue(data);
      markReachable();

      const waitingRows = data.filter((p) => p.status === "waiting");
      const waitEntries = await Promise.all(
        waitingRows.map(async (p) => {
          const info = await fetchWaitTime(p.number);
          return [p.number, info];
        })
      );

      const nextWaits = {};
      for (const [num, info] of waitEntries) {
        if (info) nextWaits[num] = info;
      }
      setWaits(nextWaits);

      const latestToken = myTokenRef.current;
      if (latestToken) {
        const mineInQueue = data.find((p) => p.number === latestToken.number);
        if (mineInQueue && nextWaits[latestToken.number]) {
          maybeNotifyNearTurn(
            latestToken.number,
            nextWaits[latestToken.number],
            mineInQueue.status
          );
        }
      }
    } catch {
      markUnreachable();
    }
  }, [fetchWaitTime, markReachable, markUnreachable, maybeNotifyNearTurn]);

  const fireCheckAlerts = useCallback(async () => {
    try {
      await fetch(`${API}/check-alerts`);
    } catch {
      // fire and forget
    }
  }, []);

  const refreshOwnWait = useCallback(async () => {
    const latestToken = myTokenRef.current;
    if (!latestToken) return;
    const info = await fetchWaitTime(latestToken.number);
    if (info) {
      setMyWait(info);
      maybeNotifyNearTurn(latestToken.number, info, info.status);
    }
  }, [fetchWaitTime, maybeNotifyNearTurn]);

  const pollAllRef = useRef(() => {});
  useEffect(() => {
    pollAllRef.current = () => {
      fetchQueue();
      fetchDoctors();
      fireCheckAlerts();
      refreshOwnWait();
    };
  }, [fetchDoctors, fetchQueue, fireCheckAlerts, refreshOwnWait]);

  // Single 5-second polling interval with empty dependency array and refs
  useEffect(() => {
    pollAllRef.current();
    const id = window.setInterval(() => {
      pollAllRef.current();
    }, 5000);
    return () => window.clearInterval(id);
  }, []);

  const handleCreateToken = useCallback(
    async (payload) => {
      try {
        const res = await fetch(`${API}/token`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: payload.name,
            phone: payload.phone,
            is_emergency: payload.is_emergency,
            doctor_id: payload.doctor_id,
          }),
        });
        const data = await res.json();
        if (!res.ok || data.number === undefined) {
          showToast(data?.message || "Could not create token. Please try again.", "error");
          return null;
        }
        beepedTokenRef.current = null;
        myTokenRef.current = data;
        setMyToken(data);
        showToast(`Token #${data.number} issued for ${data.name}.`, "success");

        const info = await fetchWaitTime(data.number);
        if (info) {
          setMyWait(info);
          maybeNotifyNearTurn(data.number, info, info.status);
        }
        fetchQueue();
        fetchDoctors();
        return data;
      } catch {
        showToast("Server not reachable, retrying...", "error");
        return null;
      }
    },
    [fetchDoctors, fetchQueue, fetchWaitTime, maybeNotifyNearTurn, showToast]
  );

  const handleCancelToken = useCallback(
    async (number) => {
      try {
        const res = await fetch(`${API}/cancel/${number}`, { method: "POST" });
        const data = await res.json();
        if (!res.ok) {
          showToast(data?.message || "Could not cancel token.", "error");
          return;
        }
        showToast(data?.message || `Token #${number} cancelled.`, "info");
        const updatedWait = await fetchWaitTime(number);
        if (updatedWait) setMyWait(updatedWait);
        fetchQueue();
        fetchDoctors();
      } catch {
        showToast("Server not reachable, retrying...", "error");
      }
    },
    [fetchDoctors, fetchQueue, fetchWaitTime, showToast]
  );

  const handleCheckStatus = useCallback(
    async (number, phone) => {
      try {
        const res = await fetch(
          `${API}/status?number=${encodeURIComponent(number)}&phone=${encodeURIComponent(phone)}`
        );
        const data = await res.json();
        if (!res.ok) {
          showToast(data?.message || "Could not check status.", "error");
          return null;
        }
        return data;
      } catch {
        showToast("Server not reachable, retrying...", "error");
        return null;
      }
    },
    [showToast]
  );

  const handleCallNext = useCallback(async () => {
    try {
      const res = await fetch(`${API}/next`, { method: "POST" });
      const data = await res.json();
      if (data?.message) {
        showToast(data.message, res.ok ? "info" : "error");
      } else if (data?.number !== undefined) {
        showToast(`Now serving #${data.number} — ${data.name}.`, "success");
      }
      fetchQueue();
      fetchDoctors();
    } catch {
      showToast("Server not reachable, retrying...", "error");
    }
  }, [fetchDoctors, fetchQueue, showToast]);

  const handleComplete = useCallback(async () => {
    try {
      const res = await fetch(`${API}/complete`, { method: "POST" });
      const data = await res.json();
      if (data?.message) {
        showToast(data.message, res.ok ? "info" : "error");
      } else if (data?.number !== undefined) {
        showToast(`Completed token #${data.number}.`, "success");
      }
      fetchQueue();
      fetchDoctors();
    } catch {
      showToast("Server not reachable, retrying...", "error");
    }
  }, [fetchDoctors, fetchQueue, showToast]);

  return (
    <BrowserRouter>
      {showIntro && <Intro onDone={handleIntroDone} />}
      <Background />

      <div className="app-shell">
        <header className="topbar">
          <div className="topbar__inner">
            <Link to="/" className="brand-link" aria-label="Qlinic home">
              <Logo size={38} />
              <span className="brand-wordmark">
                <span className="brand-q">Q</span>linic
              </span>
            </Link>

            <nav className="segmented-switch" aria-label="Portal switch">
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  `segmented-switch__link ${isActive ? "is-active" : ""}`
                }
              >
                Patient
              </NavLink>
              <NavLink
                to="/staff"
                className={({ isActive }) =>
                  `segmented-switch__link ${isActive ? "is-active" : ""}`
                }
              >
                Staff
              </NavLink>
            </nav>
          </div>
        </header>

        <main className="app-main">
          <Routes>
            <Route
              path="/"
              element={
                <PatientPage
                  doctors={doctors}
                  queue={queue}
                  waits={waits}
                  myToken={myToken}
                  myWait={myWait}
                  onCreateToken={handleCreateToken}
                  onCancelToken={handleCancelToken}
                  onCheckStatus={handleCheckStatus}
                />
              }
            />
            <Route
              path="/staff"
              element={
                <StaffPage
                  doctors={doctors}
                  queue={queue}
                  waits={waits}
                  onCallNext={handleCallNext}
                  onComplete={handleComplete}
                />
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        <footer className="app-footer">
          Qlinic · Digital queue for clinics
        </footer>
      </div>

      <Toast toast={toast} onClose={dismissToast} />
    </BrowserRouter>
  );
}
