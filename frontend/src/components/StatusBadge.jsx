const STATUS_META = {
  waiting: { label: "Waiting", className: "badge--waiting" },
  serving: { label: "Serving", className: "badge--serving" },
  done: { label: "Done", className: "badge--done" },
  cancelled: { label: "Cancelled", className: "badge--cancelled" },
};

export default function StatusBadge({ status }) {
  const key = typeof status === "string" ? status.toLowerCase() : "";
  const meta = STATUS_META[key] || {
    label: status || "Unknown",
    className: "badge--neutral",
  };

  return (
    <span className={`badge ${meta.className}`}>
      <span className="badge__dot" aria-hidden="true" />
      {meta.label}
    </span>
  );
}
