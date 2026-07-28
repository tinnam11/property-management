export default function StatusPill({ status }) {
  const occupied = status === 'occupied';
  return (
    <span className={`status-pill ${occupied ? 'status-pill--occupied' : 'status-pill--vacant'}`}>
      <span className="status-pill__dot" aria-hidden="true" />
      {occupied ? 'Occupied' : 'Vacant'}
    </span>
  );
}
