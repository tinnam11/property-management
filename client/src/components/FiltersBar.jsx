export default function FiltersBar({ properties, filters, onChange, selectedCount, onBulkIncrease }) {
  return (
    <div className="filters-bar">
      <div className="filters-bar__controls">
        <label className="filters-bar__field">
          <span>Property</span>
          <select
            value={filters.propertyId}
            onChange={(e) => onChange({ ...filters, propertyId: e.target.value })}
          >
            <option value="all">All properties</option>
            {properties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="filters-bar__field">
          <span>Status</span>
          <select
            value={filters.status}
            onChange={(e) => onChange({ ...filters, status: e.target.value })}
          >
            <option value="all">All</option>
            <option value="occupied">Occupied</option>
            <option value="vacant">Vacant</option>
          </select>
        </label>
        <label className="filters-bar__field filters-bar__field--search">
          <span>Search</span>
          <input
            type="search"
            placeholder="Resident or unit number"
            value={filters.search}
            onChange={(e) => onChange({ ...filters, search: e.target.value })}
          />
        </label>
      </div>
      {selectedCount > 0 && (
        <div className="filters-bar__bulk">
          <span>{selectedCount} selected</span>
          <button type="button" className="button button--primary" onClick={onBulkIncrease}>
            Increase rent…
          </button>
        </div>
      )}
    </div>
  );
}
