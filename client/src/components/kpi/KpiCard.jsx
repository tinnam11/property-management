export default function KpiCard({ title, value, caption, breakdown }) {
  return (
    <div className="kpi-card">
      <div className="kpi-card__head">
        <h3>{title}</h3>
      </div>
      <div className="kpi-card__value">{value}</div>
      {caption && <div className="kpi-card__caption">{caption}</div>}
      <ul className="kpi-card__breakdown">
        {breakdown.map((row) => (
          <li key={row.id}>
            <span className="kpi-card__dot" style={{ background: row.color }} aria-hidden="true" />
            <span className="kpi-card__name">{row.name}</span>
            <span className="kpi-card__row-value">{row.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
