import { useMemo, useState } from 'react';
import { formatCurrency, formatDateDisplay, formatPercent } from '../../utils/dates';

const WIDTH = 720;
const HEIGHT = 260;
const MARGIN = { top: 16, right: 16, bottom: 28, left: 44 };
const PLOT_W = WIDTH - MARGIN.left - MARGIN.right;
const PLOT_H = HEIGHT - MARGIN.top - MARGIN.bottom;

function niceTicks(max) {
  if (max <= 0) return [0, 0, 0, 0, 0];
  const step = max / 4;
  return [0, 1, 2, 3, 4].map((i) => step * i);
}

export default function TrendChart({ series, properties, colorMap, metric, onMetricChange }) {
  const [hoverIndex, setHoverIndex] = useState(null);
  const [showTable, setShowTable] = useState(false);

  const yMax = useMemo(() => {
    if (metric === 'occupancy') return 1;
    let max = 0;
    for (const point of series) {
      for (const p of properties) {
        const v = point[p.id]?.avgRent;
        if (v != null && v > max) max = v;
      }
    }
    return Math.ceil((max * 1.1) / 100) * 100;
  }, [series, properties, metric]);

  const ticks = niceTicks(yMax);
  const xFor = (i) => MARGIN.left + (i / (series.length - 1)) * PLOT_W;
  const yFor = (v) => MARGIN.top + PLOT_H - (v / yMax) * PLOT_H;

  const linePaths = useMemo(() => properties.map((p) => {
    const d = series.map((point, i) => {
      const v = metric === 'occupancy' ? point[p.id].occupancyPct : point[p.id].avgRent;
      if (v == null) return null;
      return `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(2)} ${yFor(v).toFixed(2)}`;
    }).filter(Boolean).join(' ');
    return { propertyId: p.id, d };
  }), [series, properties, metric]);

  function handlePointerMove(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * WIDTH;
    const frac = (x - MARGIN.left) / PLOT_W;
    const idx = Math.round(frac * (series.length - 1));
    setHoverIndex(Math.max(0, Math.min(series.length - 1, idx)));
  }

  const hoverPoint = hoverIndex != null ? series[hoverIndex] : null;
  const valueFormatter = metric === 'occupancy' ? formatPercent : formatCurrency;

  return (
    <div className="trend-chart">
      <div className="trend-chart__head">
        <h3>Trend across the full period</h3>
        <div className="trend-chart__controls">
          <div className="segmented">
            <button type="button" className={metric === 'occupancy' ? 'is-active' : ''} onClick={() => onMetricChange('occupancy')}>Occupancy</button>
            <button type="button" className={metric === 'rent' ? 'is-active' : ''} onClick={() => onMetricChange('rent')}>Avg rent</button>
          </div>
          <button type="button" className="link-button" onClick={() => setShowTable((s) => !s)}>
            {showTable ? 'View chart' : 'View as table'}
          </button>
        </div>
      </div>

      {showTable ? (
        <div className="table-wrap">
          <table className="trend-table">
            <thead>
              <tr>
                <th>Date</th>
                {properties.map((p) => <th key={p.id}>{p.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {series.map((point) => (
                <tr key={point.date}>
                  <td>{formatDateDisplay(point.date)}</td>
                  {properties.map((p) => (
                    <td key={p.id} className="mono">
                      {valueFormatter(metric === 'occupancy' ? point[p.id].occupancyPct : point[p.id].avgRent)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            className="trend-chart__svg"
            onPointerMove={handlePointerMove}
            onPointerLeave={() => setHoverIndex(null)}
            role="img"
            aria-label={`Line chart of ${metric === 'occupancy' ? 'occupancy rate' : 'average rent'} by property over time`}
          >
            {ticks.map((t, i) => (
              <g key={i}>
                <line
                  x1={MARGIN.left} x2={WIDTH - MARGIN.right}
                  y1={yFor(t)} y2={yFor(t)}
                  className="trend-chart__grid"
                />
                <text x={MARGIN.left - 8} y={yFor(t)} className="trend-chart__tick" textAnchor="end" dy="0.32em">
                  {metric === 'occupancy' ? `${Math.round((t / yMax) * 100)}%` : `$${Math.round(t)}`}
                </text>
              </g>
            ))}

            {linePaths.map(({ propertyId, d }) => (
              <path key={propertyId} d={d} className="trend-chart__line" style={{ stroke: colorMap.get(propertyId) }} />
            ))}

            {properties.map((p) => {
              const last = series[series.length - 1];
              const v = metric === 'occupancy' ? last[p.id].occupancyPct : last[p.id].avgRent;
              if (v == null) return null;
              return (
                <circle key={p.id} cx={xFor(series.length - 1)} cy={yFor(v)} r="4.5"
                  style={{ fill: colorMap.get(p.id) }} stroke="var(--surface)" strokeWidth="2" />
              );
            })}

            {hoverIndex != null && (
              <line x1={xFor(hoverIndex)} x2={xFor(hoverIndex)} y1={MARGIN.top} y2={MARGIN.top + PLOT_H} className="trend-chart__crosshair" />
            )}
          </svg>

          {hoverPoint && (
            <div
              className="trend-chart__tooltip"
              style={{ left: `${(xFor(hoverIndex) / WIDTH) * 100}%` }}
            >
              <div className="trend-chart__tooltip-date">{formatDateDisplay(hoverPoint.date)}</div>
              {properties.map((p) => (
                <div key={p.id} className="trend-chart__tooltip-row">
                  <span className="trend-chart__tooltip-key" style={{ background: colorMap.get(p.id) }} />
                  <span className="trend-chart__tooltip-value">
                    {valueFormatter(metric === 'occupancy' ? hoverPoint[p.id].occupancyPct : hoverPoint[p.id].avgRent)}
                  </span>
                  <span className="trend-chart__tooltip-name">{p.name}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <div className="legend">
        {properties.map((p) => (
          <span key={p.id} className="legend__item">
            <span className="legend__swatch" style={{ background: colorMap.get(p.id) }} />
            {p.name}
          </span>
        ))}
      </div>
    </div>
  );
}
