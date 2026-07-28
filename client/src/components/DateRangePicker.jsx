export default function DateRangePicker({ presets, activePresetId, range, min, max, onPreset, onCustom }) {
  return (
    <div className="date-range">
      <div className="date-range__presets" role="group" aria-label="Date range presets">
        {presets.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`date-range__preset ${activePresetId === p.id ? 'is-active' : ''}`}
            onClick={() => onPreset(p)}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="date-range__custom">
        <label>
          <span>From</span>
          <input
            type="date"
            value={range.start}
            min={min}
            max={range.end}
            onChange={(e) => onCustom({ start: e.target.value, end: range.end })}
          />
        </label>
        <label>
          <span>To</span>
          <input
            type="date"
            value={range.end}
            min={range.start}
            max={max}
            onChange={(e) => onCustom({ start: range.start, end: e.target.value })}
          />
        </label>
      </div>
    </div>
  );
}
