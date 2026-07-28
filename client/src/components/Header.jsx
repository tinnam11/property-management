import { useState } from 'react';
import { useRentRollData } from '../context/RentRollDataContext';
import { useLiveRentRoll } from '../context/LiveRentRollContext';
import { formatDateDisplay } from '../utils/dates';

export default function Header() {
  const { asOfDate } = useRentRollData();
  const { resetDemo } = useLiveRentRoll();
  const [confirming, setConfirming] = useState(false);

  function handleReset() {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    resetDemo();
    setConfirming(false);
  }

  return (
    <header className="app-header">
      <div>
        <p className="app-header__eyebrow">Rent Roll Ops</p>
        <h1>Portfolio dashboard</h1>
        <p className="section-dek">Live as of {formatDateDisplay(asOfDate)} · 3 properties · 150 units</p>
      </div>
      <button
        type="button"
        className={`button ${confirming ? 'button--danger' : ''}`}
        onClick={handleReset}
        onBlur={() => setConfirming(false)}
      >
        {confirming ? 'Confirm reset?' : 'Reset demo data'}
      </button>
    </header>
  );
}
