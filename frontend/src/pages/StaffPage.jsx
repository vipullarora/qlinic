import { useState } from "react";
import StatusBadge from "../components/StatusBadge";

export default function StaffPage({
  doctors,
  queue,
  waits,
  onCallNext,
  onComplete,
}) {
  const [callingNext, setCallingNext] = useState(false);
  const [completing, setCompleting] = useState(false);

  const doctorMap = new Map(doctors.map((d) => [Number(d.id), d]));
  const waitingCount = queue.filter((p) => p.status === "waiting").length;
  const serving = queue.find((p) => p.status === "serving") || null;
  const servingCount = queue.filter((p) => p.status === "serving").length;

  const hasDoneRecords = queue.some((p) => p.status === "done");
  const completedCount = hasDoneRecords
    ? queue.filter((p) => p.status === "done").length
    : "—";

  const servingDoctor =
    serving && serving.doctor_id != null
      ? doctorMap.get(Number(serving.doctor_id))
      : null;

  async function handleCallNext() {
    setCallingNext(true);
    await onCallNext();
    setCallingNext(false);
  }

  async function handleComplete() {
    setCompleting(true);
    await onComplete();
    setCompleting(false);
  }

  return (
    <div className="page page--staff">
      <section className="staff-header">
        <span className="hero__label">OPERATIONS</span>
        <h1 className="staff-header__title">Staff console</h1>
        <p className="staff-header__subtitle">
          Call the next patient, then mark them complete.
        </p>
      </section>

      {/* Top row: 3 stat cards */}
      <section className="stats-grid" aria-label="Queue summary">
        <div className="card stat-card">
          <span className="stat-card__label">Waiting</span>
          <div className="stat-card__value stat-card__value--warning">{waitingCount}</div>
        </div>
        <div className="card stat-card">
          <span className="stat-card__label">Serving</span>
          <div className="stat-card__value stat-card__value--accent">{servingCount}</div>
        </div>
        <div className="card stat-card">
          <span className="stat-card__label">Completed today</span>
          <div className="stat-card__value stat-card__value--success">{completedCount}</div>
        </div>
      </section>

      {/* Main two-column area */}
      <div className="staff-grid">
        {/* Left: Now serving */}
        <section className="card serving-panel">
          <div className="card__header card__header--split">
            <div>
              <span className="eyebrow">Active counter</span>
              <h2 className="card__title">Now serving</h2>
            </div>
            {serving && <StatusBadge status={serving.status} />}
          </div>

          <div className="serving-stage">
            {serving ? (
              <>
                <div className="serving-stage__num">#{serving.number}</div>
                <div className="serving-stage__name">{serving.name}</div>
                {serving.is_emergency && (
                  <div className="serving-stage__badge">
                    <span className="tag-emergency">EMERGENCY</span>
                  </div>
                )}
                <div className="serving-stage__details">
                  <div className="serving-detail">
                    <span className="serving-detail__label">Phone</span>
                    <span className="serving-detail__value">{serving.phone || "—"}</span>
                  </div>
                  <div className="serving-detail">
                    <span className="serving-detail__label">Doctor</span>
                    <span className="serving-detail__value">
                      {servingDoctor ? servingDoctor.name : "Unassigned"}
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <div className="empty-state empty-state--compact">
                <div className="empty-state__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path
                      d="M12 8v4l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
                <p>No one being served</p>
              </div>
            )}
          </div>

          <div className="serving-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleCallNext}
              disabled={Boolean(serving) || callingNext}
            >
              {callingNext ? "..." : "Call next"}
            </button>
            <button
              type="button"
              className="btn btn-success"
              onClick={handleComplete}
              disabled={!serving || completing}
            >
              {completing ? "..." : "Complete"}
            </button>
          </div>
        </section>

        {/* Right: Queue table + Doctors load */}
        <div className="grid-column">
          <section className="card">
            <div className="card__header card__header--split">
              <div>
                <span className="eyebrow">Queue board</span>
                <h2 className="card__title">Active queue</h2>
                <p className="card__subtitle">Emergency patients are prioritized first.</p>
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
              <div className="table-scroll">
                <table className="queue-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Name</th>
                      <th>Doctor</th>
                      <th>Status</th>
                      <th className="col-wait">Wait</th>
                    </tr>
                  </thead>
                  <tbody>
                    {queue.map((p) => {
                      const doc = p.doctor_id != null ? doctorMap.get(Number(p.doctor_id)) : null;
                      const waitInfo = waits[p.number];
                      return (
                        <tr
                          key={p.number}
                          className={p.is_emergency ? "queue-table__row--emergency" : ""}
                        >
                          <td className="cell-num">#{p.number}</td>
                          <td className="cell-name">
                            <span>{p.name}</span>
                            {p.is_emergency && <span className="tag-emergency">EMERGENCY</span>}
                          </td>
                          <td className="cell-muted">{doc ? doc.name : "—"}</td>
                          <td>
                            <StatusBadge status={p.status} />
                          </td>
                          <td className="col-wait cell-muted">
                            {p.status === "waiting" &&
                            waitInfo &&
                            typeof waitInfo.estimated_wait_minutes === "number"
                              ? `~${waitInfo.estimated_wait_minutes} min`
                              : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card">
            <div className="card__header">
              <span className="eyebrow">Workload</span>
              <h2 className="card__title">Doctors load</h2>
              <p className="card__subtitle">Current waiting count and availability.</p>
            </div>

            {doctors.length === 0 ? (
              <p className="muted-text">No doctors configured yet.</p>
            ) : (
              <div className="doctor-load-list">
                {doctors.map((d) => (
                  <div key={d.id} className="doctor-load-row">
                    <div className="doctor-load-row__info">
                      <span className="doctor-load-row__name">{d.name}</span>
                      <span className="doctor-load-row__meta">
                        {d.waiting} waiting
                      </span>
                    </div>
                    <span
                      className={`avail-badge ${
                        d.available ? "avail-badge--available" : "avail-badge--busy"
                      }`}
                    >
                      <span className="avail-badge__dot" aria-hidden="true" />
                      {d.available ? "Available" : "Busy"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
