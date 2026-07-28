import { useMemo, useState } from 'react';
import { formatCurrency, formatDateDisplay, formatPercent } from '../../utils/dates';

const WIDTH = 720;
const HEIGHT = 260;
const MARGIN = { top: 16, right: 16, bottom: 28, left: 44 };
const PLOT_W = WIDTH - MARGIN.left - MARGIN.right;
const PLOT_H = HEIGHT - MARGIN.top - MARGIN.bottom;

// "Nice" round step for axis ticks (D3-style): snap a rough spacing to
// 1/2/5 x a power of ten so labels read as clean numbers.
function niceStep(roughStep) {
  if (!(roughStep > 0)) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const residual = roughStep / magnitude;
  const niceResidual = residual > 5 ? 10 : residual > 2 ? 5 : residual > 1 ? 2 : 1;
  return niceResidual * magnitude;
}

// The y-axis is zoomed to the data's own range rather than anchored at 0 —
// occupancy and rent both live in a narrow band (e.g. 88-100%), and a
// zero-anchored axis flattens the trend into an unreadable sliver. This is a
// line chart read for shape/change over time, not a bar read for magnitude,
// so a non-zero baseline doesn't mislead here the way it would on a bar chart.
function computeNiceDomain(min, max, { hardMin, hardMax, degeneratePad }) {
  if (min === max) { min -= degeneratePad; max += degeneratePad; }
  const rawRange = max - min;
  const pad = rawRange * 0.15;
  const paddedMin = min - pad;
  const paddedMax = max + pad;
  const step = niceStep((paddedMax - paddedMin) / 4);
  let niceMin = Math.floor(paddedMin / step) * step;
  let niceMax = Math.ceil(paddedMax / step) * step;
  if (hardMin != null) niceMin = Math.max(niceMin, Math.floor(hardMin / step) * step);
  if (hardMax != null) niceMax = Math.min(niceMax, Math.ceil(hardMax / step) * step);
  const ticks = [];
  for (let t = niceMin; t <= niceMax + step / 2; t += step) ticks.push(Math.min(t, niceMax));
  return { min: niceMin, max: niceMax, ticks };
}

export default function TrendChart({ series, properties, colorMap, metric, onMetricChange }) {
  const [hoverIndex, setHoverIndex] = useState(null);
  const [showTable, setShowTable] = useState(false);

  const { min: yMin, max: yMax, ticks } = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    for (const point of series) {
      for (const p of properties) {
        const v = metric === 'occupancy' ? point[p.id]?.occupancyPct : point[p.id]?.avgRent;
        if (v == null) continue;
        if (v < min) min = v;
        if (v > max) max = v;
      }
    }
    if (!Number.isFinite(min)) { min = 0; max = metric === 'occupancy' ? 1 : 1000; }
    return metric === 'occupancy'
      ? computeNiceDomain(min, max, { hardMin: 0, hardMax: 1, degeneratePad: 0.05 })
      : computeNiceDomain(min, max, { hardMin: 0, degeneratePad: 100 });
  }, [series, properties, metric]);

  const xFor = (i) => MARGIN.left + (i / (series.length - 1)) * PLOT_W;
  const yFor = (v) => MARGIN.top + PLOT_H - ((v - yMin) / (yMax - yMin)) * PLOT_H;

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
                  {metric === 'occupancy' ? `${Math.round(t * 100)}%` : `$${Math.round(t).toLocaleString()}`}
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
