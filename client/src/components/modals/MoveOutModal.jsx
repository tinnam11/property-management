import { useState } from 'react';
import Modal from './Modal';
import FormField from './FormField';
import { validateMoveOut } from '../../utils/validation';

export default function MoveOutModal({ unit, asOfDate, onSubmit, onClose }) {
  const [moveOutDate, setMoveOutDate] = useState(asOfDate);
  const [submitted, setSubmitted] = useState(false);

  const result = validateMoveOut({ unit, moveOutDate, asOfDate });

  function handleSubmit(e) {
    e.preventDefault();
    setSubmitted(true);
    if (!result.isValid) return;
    onSubmit({ unitId: unit.unitId, moveOutDate });
  }

  return (
    <Modal
      title={`Move out — Unit ${unit.unitNumber}`}
      subtitle={`${unit.propertyName} · ${unit.residentName} · currently $${unit.monthlyRent?.toLocaleString()}/mo`}
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="button" onClick={onClose}>Cancel</button>
          <button type="submit" form="move-out-form" className="button button--primary">Move out resident</button>
        </>
      )}
    >
      <form id="move-out-form" onSubmit={handleSubmit} noValidate>
        <FormField
          label="Move-out date"
          error={submitted ? result.errors.moveOutDate : null}
          warning={submitted ? result.warnings.moveOutDate : null}
        >
          <input type="date" value={moveOutDate} onChange={(e) => setMoveOutDate(e.target.value)} autoFocus />
        </FormField>
        <p className="section-dek">The unit will show as vacant as of this date.</p>
      </form>
    </Modal>
  );
}
