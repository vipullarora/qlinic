import { useRef, useState } from "react";
import DoctorCard from "../components/DoctorCard";
import StatusBadge from "../components/StatusBadge";

function formatDoctorOption(d) {
  const labelName = /^Dr\.?\s/i.test(d.name || "") ? d.name : `Dr. ${d.name}`;
  return `${labelName} · ${d.specialty} · ₹${d.consult_fee}`;
}

export default function PatientPage({
  doctors,
  queue,
  waits,
  myToken,
  myWait,
  onCreateToken,
  onCancelToken,
  onCheckStatus,
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [isEmergency, setIsEmergency] = useState(false);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const [checkNum, setCheckNum] = useState("");
  const [checkPhone, setCheckPhone] = useState("");
  const [checkError, setCheckError] = useState("");
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState(null);

  const formCardRef = useRef(null);

  const liveMine = myToken ? queue.find((p) => p.number === myToken.number) : null;
  const tokenStatus = liveMine?.status || myWait?.status || myToken?.status || "waiting";

  const peopleAhead =
    myWait && typeof myWait.people_ahead === "number" ? myWait.people_ahead : null;
  const predictedWait =
    myWait && typeof myWait.estimated_wait_minutes === "number"
      ? myWait.estimated_wait_minutes
      : null;

  const totalWaiting = queue.filter((p) => p.status === "waiting").length;
  let progressRatio = 0;
  if (tokenStatus === "serving" || tokenStatus === "done") {
    progressRatio = 1;
  } else if (tokenStatus === "cancelled") {
    progressRatio = 0;
  } else if (peopleAhead !== null) {
    if (peopleAhead === 0) {
      progressRatio = 1;
    } else if (totalWaiting > 0) {
      progressRatio = Math.max(0, Math.min(1, 1 - peopleAhead / totalWaiting));
    }
  }
  const progressPercent = Math.round(progressRatio * 100);

  const turnIsNear =
    tokenStatus === "waiting" &&
    peopleAhead !== null &&
    (peopleAhead === 1 || peopleAhead === 2);

  const isTerminalStatus = tokenStatus === "cancelled" || tokenStatus === "done";

  async function handleTokenSubmit(e) {
    e.preventDefault();
    const trimmedName = name.trim();
    const cleanPhone = phone.replace(/\D/g, "");

    if (!trimmedName) {
      setFormError("Please enter your full name.");
      return;
    }
    if (cleanPhone.length !== 10) {
      setFormError("Please enter a valid 10-digit phone number.");
      return;
    }

    setFormError("");
    setSubmitting(true);
    const created = await onCreateToken({
      name: trimmedName,
      phone: cleanPhone,
      is_emergency: isEmergency,
      doctor_id: doctorId ? Number(doctorId) : null,
    });
    setSubmitting(false);

    if (created) {
      setName("");
      setPhone("");
      setIsEmergency(false);
    }
  }

  async function handleCancel() {
    if (!myToken) return;
    setCancelling(true);
    await onCancelToken(myToken.number);
    setCancelling(false);
  }

  async function handleCheckSubmit(e) {
    e.preventDefault();
    const trimmedNum = checkNum.trim();
    const cleanPhone = checkPhone.replace(/\D/g, "");

    if (!trimmedNum) {
      setCheckError("Enter your token number.");
      return;
    }
    if (cleanPhone.length < 1) {
      setCheckError("Enter the phone number used for the token.");
      return;
    }

    setCheckError("");
    setChecking(true);
    const result = await onCheckStatus(trimmedNum, cleanPhone);
    setChecking(false);
    if (result) setCheckResult(result);
  }

  function handleSelectDoctor(id) {
    setDoctorId(String(id));
    formCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="page page--patient">
      <section className="hero">
        <span className="hero__label">CLINIC QUEUE MANAGEMENT</span>
        <h1 className="hero__title">
          <span className="hero__line-white">Don&apos;t wait in line.</span>
          <span className="hero__line-gradient">Let the line come to you.</span>
        </h1>
        <p className="hero__subtitle">
          Get a token, see your live place in the queue, and get alerted when your turn is near.
        </p>
      </section>

      <div className="patient-grid">
        {/* Left column */}
        <div className="grid-column">
          {/* 1. Get your token */}
          <section className="card" ref={formCardRef}>
            <div className="card__header">
              <span className="eyebrow">Patient check-in</span>
              <h2 className="card__title">Get your token</h2>
              <p className="card__subtitle">
                Enter your details to join the live queue in seconds.
              </p>
            </div>

            <form className="token-form" onSubmit={handleTokenSubmit} noValidate>
              <label className="field">
                <span className="field__label">Name</span>
                <input
                  className="input"
                  type="text"
                  placeholder="Full name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (formError) setFormError("");
                  }}
                  autoComplete="name"
                />
              </label>

              <label className="field">
                <span className="field__label">Phone</span>
                <input
                  className="input"
                  type="tel"
                  inputMode="numeric"
                  placeholder="10-digit mobile number"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value.replace(/\D/g, "").slice(0, 10));
                    if (formError) setFormError("");
                  }}
                  autoComplete="tel"
                />
              </label>

              <label className="field">
                <span className="field__label">Doctor</span>
                <select
                  className="input select"
                  value={doctorId}
                  onChange={(e) => setDoctorId(e.target.value)}
                >
                  <option value="">Any available doctor</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {formatDoctorOption(d)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={isEmergency}
                  onChange={(e) => setIsEmergency(e.target.checked)}
                />
                <span className="checkbox-row__text">Emergency</span>
                <span className="checkbox-row__hint">Priority placement in queue</span>
              </label>

              {formError && (
                <p className="form-error" role="alert">
                  {formError}
                </p>
              )}

              <button
                type="submit"
                className="btn btn-primary btn-full"
                disabled={submitting}
              >
                {submitting ? "..." : "Get Token"}
              </button>
            </form>
          </section>

          {/* 2. Your token */}
          {myToken && (
            <section className="card token-card">
              <div className="token-card__head">
                <div>
                  <span className="eyebrow">Active pass</span>
                  <h2 className="card__title">Your token</h2>
                </div>
                <StatusBadge status={tokenStatus} />
              </div>

              {turnIsNear && (
                <div className="near-banner" role="alert">
                  <span className="near-banner__pulse" aria-hidden="true" />
                  <span>
                    <strong>Your turn is near</strong> — {peopleAhead}{" "}
                    {peopleAhead === 1 ? "person" : "people"} ahead. Please stay close to the counter.
                  </span>
                </div>
              )}

              <div className="token-hero">
                <div className="token-hero__number">#{myToken.number}</div>
                <div className="token-hero__name">{myToken.name}</div>
                {myToken.is_emergency && <span className="tag-emergency">EMERGENCY</span>}
              </div>

              <div className="token-stats">
                <div className="stat-box">
                  <span className="stat-box__label">Predicted wait</span>
                  <span className="stat-box__value">
                    {predictedWait !== null ? `${predictedWait} min` : "—"}
                  </span>
                </div>
                <div className="stat-box">
                  <span className="stat-box__label">People ahead</span>
                  <span className="stat-box__value">
                    {peopleAhead !== null ? peopleAhead : "—"}
                  </span>
                </div>
              </div>

              <div className="progress-wrap">
                <div className="progress-wrap__meta">
                  <span>Queue position</span>
                  <span>{progressPercent}%</span>
                </div>
                <div
                  className="progress-bar"
                  role="progressbar"
                  aria-valuenow={progressPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="progress-bar__fill"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              <button
                type="button"
                className="btn btn-danger btn-full"
                onClick={handleCancel}
                disabled={cancelling || isTerminalStatus}
              >
                {cancelling ? "..." : "Cancel token"}
              </button>
            </section>
          )}

          {/* 3. Check status */}
          <section className="card">
            <div className="card__header">
              <span className="eyebrow">Quick lookup</span>
              <h2 className="card__title">Check status</h2>
              <p className="card__subtitle">
                Look up an existing token using your number and phone.
              </p>
            </div>

            <form className="check-form" onSubmit={handleCheckSubmit} noValidate>
              <div className="check-form__row">
                <input
                  className="input"
                  type="number"
                  min="1"
                  placeholder="Token #"
                  value={checkNum}
                  onChange={(e) => {
                    setCheckNum(e.target.value);
                    if (checkError) setCheckError("");
                  }}
                />
                <input
                  className="input"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="Phone"
                  value={checkPhone}
                  onChange={(e) => {
                    setCheckPhone(e.target.value.replace(/\D/g, "").slice(0, 10));
                    if (checkError) setCheckError("");
                  }}
                />
                <button
                  type="submit"
                  className="btn btn-secondary check-form__btn"
                  disabled={checking}
                >
                  {checking ? "..." : "Check"}
                </button>
              </div>
              {checkError && (
                <p className="form-error" role="alert">
                  {checkError}
                </p>
              )}
            </form>

            {checkResult && (
              <div className="status-result">
                {checkResult.message ? (
                  <p className="status-result__message">{checkResult.message}</p>
                ) : (
                  <div className="status-result__row">
                    <div className="status-result__info">
                      <span className="status-result__num">#{checkResult.number}</span>
                      <span className="status-result__name">{checkResult.name}</span>
                      {checkResult.status === "waiting" && (
                        <span className="status-result__meta">
                          {checkResult.people_ahead} ahead · ~{checkResult.estimated_wait_minutes} min
                        </span>
                      )}
                    </div>
                    <StatusBadge status={checkResult.status} />
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Right column */}
        <div className="grid-column">
          {/* 4. Top doctors */}
          <section className="card">
            <div className="card__header">
              <span className="eyebrow">Specialists</span>
              <h2 className="card__title">Top doctors</h2>
              <p className="card__subtitle">
                Pick a specialist to pre-fill your token request.
              </p>
            </div>

            {doctors.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path
                      d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
                <p>No doctors available yet.</p>
              </div>
            ) : (
              <div className="doctors-grid">
                {doctors.map((doctor) => (
                  <DoctorCard
                    key={doctor.id}
                    doctor={doctor}
                    selected={String(doctor.id) === doctorId}
                    onSelect={handleSelectDoctor}
                  />
                ))}
              </div>
            )}
          </section>

          {/* 5. Live queue */}
          <section className="card">
            <div className="card__header card__header--split">
              <div>
                <span className="eyebrow">Real-time board</span>
                <h2 className="card__title">Live queue</h2>
                <p className="card__subtitle">
                  Auto-refreshes every 5 seconds.
                </p>
              </div>
              <span className="live-pill">
                <span className="live-pill__dot" aria-hidden="true" />
                Live
              </span>
            </div>

            {queue.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path
                      d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
                <p>No one in queue.</p>
              </div>
            ) : (
              <div className="queue-list" role="list">
                {queue.map((p) => {
                  const isMine = myToken && myToken.number === p.number;
                  const waitInfo = waits[p.number];
                  return (
                    <div
                      key={p.number}
                      role="listitem"
                      className={`queue-row ${isMine ? "queue-row--mine" : ""}`}
                    >
                      <div className="queue-row__left">
                        <span className="queue-row__num">#{p.number}</span>
                        <span className="queue-row__name">{p.name}</span>
                        {isMine && <span className="tag-you">You</span>}
                        {p.is_emergency && <span className="tag-emergency">EMERGENCY</span>}
                      </div>

                      <div className="queue-row__right">
                        {p.status === "waiting" && waitInfo && typeof waitInfo.estimated_wait_minutes === "number" && (
                          <span className="queue-row__wait">
                            ~{waitInfo.estimated_wait_minutes} min
                          </span>
                        )}
                        <StatusBadge status={p.status} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
