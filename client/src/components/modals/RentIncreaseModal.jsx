import { useState } from 'react';
import Modal from './Modal';
import FormField from './FormField';
import { validateRentIncrease } from '../../utils/validation';
import { formatCurrency } from '../../utils/dates';

export default function RentIncreaseModal({ units, onSubmit, onClose }) {
  const allowAmountMode = units.length === 1;
  const [mode, setMode] = useState('percent');
  const [percent, setPercent] = useState('3');
  const [newRent, setNewRent] = useState(units[0] ? String(units[0].monthlyRent) : '');
  const [submitted, setSubmitted] = useState(false);

  const effectiveMode = allowAmountMode ? mode : 'percent';
  const result = validateRentIncrease({ units, mode: effectiveMode, newRent, percent });

  function resolveNewRent(unit) {
    return effectiveMode === 'percent'
      ? unit.monthlyRent * (1 + Number(percent) / 100)
      : Number(newRent);
  }

  function handleSubmit(e) {
    e.preventDefault();
    setSubmitted(true);
    if (!result.isValid) return;
    onSubmit(resolveNewRent);
  }

  return (
    <Modal
      title="Increase rent"
      subtitle={`${units.length} occupied unit${units.length === 1 ? '' : 's'} selected`}
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="button" onClick={onClose}>Cancel</button>
          <button type="submit" form="rent-increase-form" className="button button--primary">Apply increase</button>
        </>
      )}
    >
      <form id="rent-increase-form" onSubmit={handleSubmit} noValidate>
        {allowAmountMode && (
          <div className="segmented segmented--full">
            <button type="button" className={effectiveMode === 'percent' ? 'is-active' : ''} onClick={() => setMode('percent')}>% increase</button>
            <button type="button" className={effectiveMode === 'amount' ? 'is-active' : ''} onClick={() => setMode('amount')}>New amount</button>
          </div>
        )}

        {effectiveMode === 'percent' ? (
          <FormField label="Percentage increase" error={submitted ? result.errors.percent : null}>
            <div className="input-suffix">
              <input type="number" min="0" step="0.5" value={percent} onChange={(e) => setPercent(e.target.value)} autoFocus />
              <span>%</span>
            </div>
          </FormField>
        ) : (
          <FormField label="New monthly rent" error={submitted ? result.errors.newRent : null}>
            <input type="number" min="0" step="5" value={newRent} onChange={(e) => setNewRent(e.target.value)} autoFocus />
          </FormField>
        )}

        {submitted && result.warnings.general && (
          <p className="form-field__message form-field__message--warning">{result.warnings.general}</p>
        )}

        <div className="table-wrap">
          <table className="preview-table">
            <thead>
              <tr><th>Unit</th><th>Resident</th><th className="mono">Current</th><th className="mono">New</th></tr>
            </thead>
            <tbody>
              {units.map((u) => (
                <tr key={u.unitId}>
                  <td>{u.propertyName} #{u.unitNumber}</td>
                  <td>{u.residentName}</td>
                  <td className="mono">{formatCurrency(u.monthlyRent)}</td>
                  <td className="mono">{formatCurrency(resolveNewRent(u))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </form>
    </Modal>
  );
}
