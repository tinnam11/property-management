import { useMemo, useState } from 'react';
import { useRentRollData } from '../../context/RentRollDataContext';
import { useLiveRentRoll } from '../../context/LiveRentRollContext';
import {
  computeOccupancy, computeAvgRent, computeMoveEvents, computeTrendSeries, rangePresets,
} from '../../utils/kpi';
import { formatCurrency, formatPercent, daysBetween } from '../../utils/dates';
import { buildPropertyColorMap } from '../../utils/propertyColors';
import DateRangePicker from '../DateRangePicker';
import KpiCard from './KpiCard';
import TrendChart from './TrendChart';

export default function KpiDashboard() {
  const { properties, asOfDate, earliestDate, index } = useRentRollData();
  const { units } = useLiveRentRoll();
  const colorMap = useMemo(() => buildPropertyColorMap(properties), [properties]);

  const presets = useMemo(() => rangePresets(asOfDate, earliestDate), [asOfDate, earliestDate]);
  const [activePresetId, setActivePresetId] = useState('full');
  const [range, setRange] = useState({ start: presets[0].start, end: presets[0].end });
  const [metric, setMetric] = useState('occupancy');

  function handlePreset(preset) {
    setActivePresetId(preset.id);
    setRange({ start: preset.start, end: preset.end });
  }
  function handleCustom(next) {
    setActivePresetId(null);
    setRange(next);
  }

  const occupancy = useMemo(
    () => computeOccupancy({ index, properties, liveUnits: units, asOfDate, startDate: range.start, endDate: range.end }),
    [index, properties, units, asOfDate, range],
  );
  const avgRent = useMemo(
    () => computeAvgRent({ index, properties, liveUnits: units, asOfDate, endDate: range.end }),
    [index, properties, units, asOfDate, range.end],
  );
  const moveEvents = useMemo(
    () => computeMoveEvents({ index, properties, liveUnits: units, asOfDate, startDate: range.start, endDate: range.end }),
    [index, properties, units, asOfDate, range],
  );
  const trend = useMemo(
    () => computeTrendSeries({ index, properties, liveUnits: units, asOfDate }),
    [index, properties, units, asOfDate],
  );

  const days = daysBetween(range.start, range.end);

  return (
    <section className="kpi-dashboard">
      <div className="kpi-dashboard__toolbar">
        <div>
          <h2>Portfolio KPIs</h2>
          <p className="section-dek">{days} day{days === 1 ? '' : 's'} selected</p>
        </div>
        <DateRangePicker
          presets={presets}
          activePresetId={activePresetId}
          range={range}
          min={earliestDate}
          max={asOfDate}
          onPreset={handlePreset}
          onCustom={handleCustom}
        />
      </div>

      <div className="kpi-grid">
        <KpiCard
          title="Average rent"
          value={formatCurrency(avgRent.overall.avgRent)}
          caption={`occupied units, as of ${range.end}`}
          breakdown={properties.map((p) => ({
            id: p.id, name: p.name, color: colorMap.get(p.id),
            value: formatCurrency(avgRent.byProperty[p.id].avgRent),
          }))}
        />
        <KpiCard
          title="Occupancy rate"
          value={formatPercent(occupancy.overall.rate)}
          caption="day-weighted over selected range"
          breakdown={properties.map((p) => ({
            id: p.id, name: p.name, color: colorMap.get(p.id),
            value: formatPercent(occupancy.byProperty[p.id].rate),
          }))}
        />
        <KpiCard
          title="Move-ins"
          value={moveEvents.overall.moveIns}
          caption="in selected range"
          breakdown={properties.map((p) => ({
            id: p.id, name: p.name, color: colorMap.get(p.id),
            value: moveEvents.byProperty[p.id].moveIns,
          }))}
        />
        <KpiCard
          title="Move-outs"
          value={moveEvents.overall.moveOuts}
          caption="in selected range"
          breakdown={properties.map((p) => ({
            id: p.id, name: p.name, color: colorMap.get(p.id),
            value: moveEvents.byProperty[p.id].moveOuts,
          }))}
        />
      </div>

      <TrendChart series={trend} properties={properties} colorMap={colorMap} metric={metric} onMetricChange={setMetric} />
    </section>
  );
}
