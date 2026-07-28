import { useState } from 'react';
import Modal from './Modal';
import FormField from './FormField';
import { validateMoveIn } from '../../utils/validation';

export default function MoveInModal({ unit, asOfDate, onSubmit, onClose }) {
  const [residentName, setResidentName] = useState('');
  const [moveInDate, setMoveInDate] = useState(asOfDate);
  const [monthlyRent, setMonthlyRent] = useState(String(unit.marketRent));
  const [submitted, setSubmitted] = useState(false);

  const result = validateMoveIn({ unit, residentName, moveInDate, monthlyRent, asOfDate });

  function handleSubmit(e) {
    e.preventDefault();
    setSubmitted(true);
    if (!result.isValid) return;
    onSubmit({ unitId: unit.unitId, residentName: residentName.trim(), moveInDate, monthlyRent: Number(monthlyRent) });
  }

  return (
    <Modal
      title={`Move in — Unit ${unit.unitNumber}`}
      subtitle={`${unit.propertyName} · ${unit.unitType} · market rent $${unit.marketRent.toLocaleString()}/mo`}
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="button" onClick={onClose}>Cancel</button>
          <button type="submit" form="move-in-form" className="button button--primary">Move in resident</button>
        </>
      )}
    >
      <form id="move-in-form" onSubmit={handleSubmit} noValidate>
        <FormField label="Resident name" error={submitted ? result.errors.residentName : null}>
          <input
            type="text"
            value={residentName}
            onChange={(e) => setResidentName(e.target.value)}
            placeholder="e.g. Jordan Lee"
            autoFocus
          />
        </FormField>
        <FormField
          label="Move-in date"
          error={submitted ? result.errors.moveInDate : null}
          warning={submitted ? result.warnings.moveInDate : null}
        >
          <input type="date" value={moveInDate} onChange={(e) => setMoveInDate(e.target.value)} />
        </FormField>
        <FormField
          label="Monthly rent"
          error={submitted ? result.errors.monthlyRent : null}
          warning={submitted ? result.warnings.monthlyRent : null}
        >
          <input
            type="number"
            min="0"
            step="5"
            value={monthlyRent}
            onChange={(e) => setMonthlyRent(e.target.value)}
          />
        </FormField>
      </form>
    </Modal>
  );
}
