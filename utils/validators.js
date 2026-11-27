/**
 * validators.js
 * Input validation utilities. No sensitive data is logged.
 */

const TTD = window.TTD || (window.TTD = {});

function validateProfile(profile) {
  const errors = [];
  if (!profile || typeof profile !== 'object') {
    return { valid: false, errors: ['Profile is required.'] };
  }
  if (!profile.fullName || typeof profile.fullName !== 'string' || profile.fullName.trim().length === 0) {
    errors.push('Full name is required.');
  } else if (profile.fullName.trim().length > 100) {
    errors.push('Full name must be 100 characters or less.');
  }
  if (profile.age === undefined || profile.age === null || profile.age === '') {
    errors.push('Age is required.');
  } else {
    const ageNum = Number(profile.age);
    if (!Number.isInteger(ageNum) || ageNum < 1 || ageNum > 120) {
      errors.push('Age must be a whole number between 1 and 120.');
    }
  }
  const validGenders = ['Male', 'Female', 'Other', 'Prefer not to say'];
  if (!profile.gender || !validGenders.includes(profile.gender)) {
    errors.push('Please select a valid gender.');
  }
  const validIdTypes = ['Aadhaar', 'Passport', 'Voter ID', 'Driving License', 'PAN Card', 'Other'];
  if (!profile.idProofType || !validIdTypes.includes(profile.idProofType)) {
    errors.push('Please select a valid ID proof type.');
  }
  if (!profile.idProofNumber || typeof profile.idProofNumber !== 'string' || profile.idProofNumber.trim().length === 0) {
    errors.push('ID proof number is required.');
  } else if (profile.idProofNumber.trim().length < 4) {
    errors.push('ID proof number seems too short.');
  }
  if (!profile.mobileNumber || typeof profile.mobileNumber !== 'string') {
    errors.push('Mobile number is required.');
  } else {
    const digits = profile.mobileNumber.replace(/\D/g, '');
    if (digits.length < 10) {
      errors.push('Mobile number must have at least 10 digits.');
    }
  }
  return { valid: errors.length === 0, errors };
}

function validatePreferredDate(dateStr) {
  const errors = [];
  if (!dateStr || typeof dateStr !== 'string') {
    return { valid: false, errors: ['Date is required.'] };
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) {
    return { valid: false, errors: ['Date must be in YYYY-MM-DD format.'] };
  }
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) {
    return { valid: false, errors: ['Invalid calendar date.'] };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (date < today) {
    return { valid: false, errors: ['Preferred date cannot be in the past.'] };
  }
  return { valid: true, errors: [] };
}

function validateTimeSlot(slot) {
  const errors = [];
  if (!slot || typeof slot !== 'string' || slot.trim().length === 0) {
    return { valid: false, errors: ['Time slot is required.'] };
  }
  const trimmed = slot.trim();
  const timeRangePattern = /^(\d{1,2}):(\d{2})\s*(AM|PM)?\s*[–-]\s*(\d{1,2}):(\d{2})\s*(AM|PM)?$/i;
  if (!timeRangePattern.test(trimmed)) {
    return { valid: false, errors: ['Time slot must be in HH:MM-HH:MM format (e.g. 10:00-11:00).'] };
  }
  return { valid: true, errors: [] };
}

function validatePreferences(preferredDates, preferredSlots) {
  const errors = [];
  if (!Array.isArray(preferredDates) || preferredDates.length === 0) {
    errors.push('At least one preferred date is required.');
  }
  if (!Array.isArray(preferredSlots) || preferredSlots.length === 0) {
    errors.push('At least one preferred time slot is required.');
  }
  return { valid: errors.length === 0, errors };
}

TTD.validators = {
  validateProfile,
  validatePreferredDate,
  validateTimeSlot,
  validatePreferences
};
