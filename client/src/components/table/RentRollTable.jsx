import StatusPill from '../StatusPill';
import { formatCurrency, formatDateDisplay } from '../../utils/dates';

export default function RentRollTable({ units, colorMap, selectedIds, onToggleSelect, onMoveIn, onMoveOut }) {
  if (units.length === 0) {
    return <div className="empty-state">No units match the current filters.</div>;
  }

  return (
    <div className="table-wrap table-wrap--roll">
      <table className="rent-roll-table">
        <thead>
          <tr>
            <th className="col-check" aria-label="Select for bulk rent increase" />
            <th>Property</th>
            <th>Unit</th>
            <th>Type</th>
            <th>Resident</th>
            <th>Status</th>
            <th className="mono">Rent</th>
            <th>Move-in</th>
            <th>Lease end</th>
            <th className="col-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          {units.map((unit) => {
            const occupied = unit.status === 'occupied';
            return (
              <tr key={unit.unitId}>
                <td className="col-check">
                  <input
                    type="checkbox"
                    disabled={!occupied}
                    checked={selectedIds.has(unit.unitId)}
                    onChange={() => onToggleSelect(unit.unitId)}
                    aria-label={`Select unit ${unit.unitNumber} for bulk rent increase`}
                  />
                </td>
                <td>
                  <span className="property-tag">
                    <span className="property-tag__dot" style={{ background: colorMap.get(unit.propertyId) }} />
                    {unit.propertyName}
                  </span>
                </td>
                <td className="mono">{unit.unitNumber}</td>
                <td>{unit.unitType}</td>
                <td>{unit.residentName || <span className="muted">—</span>}</td>
                <td><StatusPill status={unit.status} /></td>
                <td className="mono">
                  {occupied ? formatCurrency(unit.monthlyRent) : (
                    <span className="muted">mkt {formatCurrency(unit.marketRent)}</span>
                  )}
                </td>
                <td>{occupied ? formatDateDisplay(unit.moveInDate) : <span className="muted">—</span>}</td>
                <td>{occupied ? formatDateDisplay(unit.leaseEndDate) : <span className="muted">—</span>}</td>
                <td className="col-actions">
                  {occupied ? (
                    <button type="button" className="button button--ghost" onClick={() => onMoveOut(unit)}>
                      Move out
                    </button>
                  ) : (
                    <button type="button" className="button button--ghost" onClick={() => onMoveIn(unit)}>
                      Move in
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
