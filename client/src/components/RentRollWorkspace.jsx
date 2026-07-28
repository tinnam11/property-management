import { useMemo, useState } from 'react';
import { useRentRollData } from '../context/RentRollDataContext';
import { useLiveRentRoll } from '../context/LiveRentRollContext';
import { buildPropertyColorMap } from '../utils/propertyColors';
import FiltersBar from './FiltersBar';
import RentRollTable from './table/RentRollTable';
import MoveInModal from './modals/MoveInModal';
import MoveOutModal from './modals/MoveOutModal';
import RentIncreaseModal from './modals/RentIncreaseModal';

export default function RentRollWorkspace() {
  const { properties, asOfDate } = useRentRollData();
  const { unitList, moveIn, moveOut, increaseRent } = useLiveRentRoll();
  const colorMap = useMemo(() => buildPropertyColorMap(properties), [properties]);

  const [filters, setFilters] = useState({ propertyId: 'all', status: 'all', search: '' });
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [modal, setModal] = useState(null);

  const filteredUnits = useMemo(() => unitList
    .filter((u) => filters.propertyId === 'all' || u.propertyId === filters.propertyId)
    .filter((u) => filters.status === 'all' || u.status === filters.status)
    .filter((u) => {
      const q = filters.search.trim().toLowerCase();
      if (!q) return true;
      return u.unitNumber.toLowerCase().includes(q) || (u.residentName || '').toLowerCase().includes(q);
    })
    .sort((a, b) => a.propertyName.localeCompare(b.propertyName)
      || a.unitNumber.localeCompare(b.unitNumber, undefined, { numeric: true })),
  [unitList, filters]);

  function toggleSelect(unitId) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(unitId)) next.delete(unitId); else next.add(unitId);
      return next;
    });
  }

  const selectedUnits = unitList.filter((u) => selectedIds.has(u.unitId));
  const closeModal = () => setModal(null);

  function handleMoveIn(payload) {
    moveIn(payload);
    closeModal();
  }
  function handleMoveOut(payload) {
    moveOut(payload);
    closeModal();
  }
  function handleIncreaseRent(newRentResolver) {
    increaseRent({ unitIds: Array.from(selectedIds), newRent: newRentResolver });
    setSelectedIds(new Set());
    closeModal();
  }

  return (
    <section className="rent-roll-section">
      <div className="rent-roll-section__head">
        <h2>Rent roll</h2>
        <p className="section-dek">Live as of {asOfDate} — reflects any changes made this session</p>
      </div>

      <FiltersBar
        properties={properties}
        filters={filters}
        onChange={setFilters}
        selectedCount={selectedIds.size}
        onBulkIncrease={() => setModal({ type: 'rent-increase' })}
      />

      <RentRollTable
        units={filteredUnits}
        colorMap={colorMap}
        selectedIds={selectedIds}
        onToggleSelect={toggleSelect}
        onMoveIn={(unit) => setModal({ type: 'move-in', unit })}
        onMoveOut={(unit) => setModal({ type: 'move-out', unit })}
      />

      {modal?.type === 'move-in' && (
        <MoveInModal unit={modal.unit} asOfDate={asOfDate} onSubmit={handleMoveIn} onClose={closeModal} />
      )}
      {modal?.type === 'move-out' && (
        <MoveOutModal unit={modal.unit} asOfDate={asOfDate} onSubmit={handleMoveOut} onClose={closeModal} />
      )}
      {modal?.type === 'rent-increase' && (
        <RentIncreaseModal units={selectedUnits} onSubmit={handleIncreaseRent} onClose={closeModal} />
      )}
    </section>
  );
}
