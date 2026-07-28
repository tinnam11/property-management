// Validation rules for the three implemented actions. Returns
// { errors: {field: message}, warnings: {field: message} } — errors block
// submission, warnings are shown but don't. See DESIGN.md §7.

import { toDayNumber } from './dates';

export function validateMoveIn({ unit, residentName, moveInDate, monthlyRent, asOfDate }) {
  const errors = {};
  const warnings = {};

  if (!residentName || !residentName.trim()) {
    errors.residentName = 'Resident name is required.';
  }

  const rent = Number(monthlyRent);
  if (!monthlyRent || Number.isNaN(rent) || rent <= 0) {
    errors.monthlyRent = 'Monthly rent must be a positive amount.';
  } else if (unit) {
    if (rent < unit.marketRent * 0.5 || rent > unit.marketRent * 2) {
      warnings.monthlyRent = `This is well outside the unit's market rent of $${unit.marketRent.toLocaleString()}/mo — double-check it.`;
    }
  }

  if (!moveInDate) {
    errors.moveInDate = 'Move-in date is required.';
  } else {
    const day = toDayNumber(moveInDate);
    if (unit?.moveOutDate && day < toDayNumber(unit.moveOutDate)) {
      errors.moveInDate = `Move-in date can't be before the unit became vacant (${unit.moveOutDate}).`;
    }
    if (asOfDate && day > toDayNumber(asOfDate) + 60) {
      warnings.moveInDate = "That's more than 60 days out — confirm this is an intentional future lease start.";
    }
  }

  return { errors, warnings, isValid: Object.keys(errors).length === 0 };
}

export function validateMoveOut({ unit, moveOutDate, asOfDate }) {
  const errors = {};
  const warnings = {};

  if (!moveOutDate) {
    errors.moveOutDate = 'Move-out date is required.';
  } else {
    const day = toDayNumber(moveOutDate);
    if (unit?.moveInDate && day < toDayNumber(unit.moveInDate)) {
      errors.moveOutDate = `Move-out date can't be before the resident moved in (${unit.moveInDate}).`;
    }
    if (asOfDate && day > toDayNumber(asOfDate) + 60) {
      warnings.moveOutDate = "That's more than 60 days out — confirm this is an intentional notice date.";
    }
  }

  return { errors, warnings, isValid: Object.keys(errors).length === 0 };
}

export function validateRentIncrease({ units, mode, newRent, percent }) {
  const errors = {};
  const warnings = {};

  if (mode === 'percent') {
    const pct = Number(percent);
    if (!percent || Number.isNaN(pct) || pct <= 0) {
      errors.percent = 'Enter a percentage greater than 0.';
    } else if (pct > 50) {
      errors.percent = 'Increases over 50% are blocked as a likely data-entry error.';
    }
  } else {
    const rent = Number(newRent);
    if (!newRent || Number.isNaN(rent) || rent <= 0) {
      errors.newRent = 'Enter a new monthly rent.';
    } else if (units.length && units.every((u) => rent <= u.monthlyRent)) {
      errors.newRent = 'New rent must be higher than the current rent for the selected unit(s).';
    }
  }

  if (Object.keys(errors).length === 0 && units.length) {
    const overMarket = units.filter((u) => {
      const next = mode === 'percent' ? u.monthlyRent * (1 + Number(percent) / 100) : Number(newRent);
      return next > u.marketRent * 1.2;
    });
    if (overMarket.length) {
      warnings.general = `${overMarket.length} unit(s) would end up 20%+ above their market rent.`;
    }
  }

  return { errors, warnings, isValid: Object.keys(errors).length === 0 };
}
