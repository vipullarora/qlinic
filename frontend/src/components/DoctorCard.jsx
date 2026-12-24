function getInitials(name = "") {
  const cleaned = name.replace(/^Dr\.?\s*/i, "").trim();
  if (!cleaned) return "DR";
  const parts = cleaned.split(/\s+/).filter(Boolean);
  return parts
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

export default function DoctorCard({ doctor, selected, onSelect }) {
  const waitingCount = Number.isFinite(doctor.waiting) ? doctor.waiting : 0;

  return (
    <article className={`doctor-card ${selected ? "doctor-card--selected" : ""}`}>
      <div className="doctor-card__top">
        <div className="doctor-card__avatar" aria-hidden="true">
          {getInitials(doctor.name)}
        </div>
        <span
          className={`avail-badge ${
            doctor.available ? "avail-badge--available" : "avail-badge--busy"
          }`}
        >
          <span className="avail-badge__dot" aria-hidden="true" />
          {doctor.available ? "Available" : "Busy"}
          <span className="avail-badge__count">· {waitingCount} waiting</span>
        </span>
      </div>

      <div className="doctor-card__body">
        <h3 className="doctor-card__name">{doctor.name}</h3>
        <p className="doctor-card__specialty">{doctor.specialty}</p>
        <div className="doctor-card__meta">
          <span className="doctor-card__fee">₹{doctor.consult_fee}</span>
          <span className="doctor-card__sep" aria-hidden="true">
            ·
          </span>
          <span className="doctor-card__time">~{doctor.avg_minutes} min per patient</span>
        </div>
      </div>

      <button
        type="button"
        className={`btn doctor-card__btn ${selected ? "btn-primary" : "btn-secondary"}`}
        onClick={() => onSelect(doctor.id)}
      >
        {selected ? "Selected" : "Select"}
      </button>
    </article>
  );
}
