import { RentRollDataProvider, useRentRollData } from './context/RentRollDataContext';
import { LiveRentRollProvider } from './context/LiveRentRollContext';
import Header from './components/Header';
import KpiDashboard from './components/kpi/KpiDashboard';
import RentRollWorkspace from './components/RentRollWorkspace';

function AppBody() {
  return (
    <>
      <Header />
      <main className="app-main">
        <KpiDashboard />
        <RentRollWorkspace />
      </main>
    </>
  );
}

function Dashboard() {
  const { status, error, rows, asOfDate } = useRentRollData();

  if (status === 'loading') {
    return <div className="status-screen">Loading rent roll…</div>;
  }
  if (status === 'error') {
    return (
      <div className="status-screen status-screen--error">
        Couldn't load the rent roll: {error}
        <p className="section-dek">Is the API running on port 4000? See README.md.</p>
      </div>
    );
  }

  const latestRows = rows.filter((r) => r.snapshotDate === asOfDate);

  return (
    <LiveRentRollProvider asOfDate={asOfDate} rows={latestRows}>
      <AppBody />
    </LiveRentRollProvider>
  );
}

export default function App() {
  return (
    <RentRollDataProvider>
      <Dashboard />
    </RentRollDataProvider>
  );
}
