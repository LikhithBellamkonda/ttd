/**
 * priorityEngine.js
 * Priority-based availability engine (date-first algorithm).
 *
 * This module does NOT interact with the DOM. It receives normalized
 * availability data from a separate adapter, keeping the algorithm
 * independent of the booking website.
 *
 * Algorithm:
 * 1. For each preferred date (in priority order):
 * 2.   For each preferred time slot (in priority order):
 * 3.     Check availability for that date+slot.
 * 4.     If available -> return { status: 'AVAILABLE', date, slot, datePriority, slotPriority }
 * 5. If none found -> return { status: 'NO_PREFERRED_AVAILABILITY' }
 *
 * Unknown availability is never interpreted as available.
 */

const TTD = window.TTD || (window.TTD = {});

const STATUS = {
  AVAILABLE: 'AVAILABLE',
  NO_PREFERRED_AVAILABILITY: 'NO_PREFERRED_AVAILABILITY',
  UNKNOWN: 'UNKNOWN',
  INVALID_PREFERENCES: 'INVALID_PREFERENCES'
};

/**
 * Normalize availability data into a lookup map: date -> slot -> availability status.
 * Accepts several shapes:
 *   - Map: { '2026-12-15': { '10:00-11:00': true, ... } }
 *   - Array of { date, slots: { slot: bool } }
 *   - Array of { date, slot, available }
 * @param {any} availabilityData
 * @returns {Map<string, Map<string, 'available'|'unavailable'|'unknown'>>}
 */
function normalizeAvailability(availabilityData) {
  const map = new Map();

  if (!availabilityData) return map;

  // Array of { date, slots: {...} }
  if (Array.isArray(availabilityData)) {
    for (const entry of availabilityData) {
      if (!entry || !entry.date) continue;
      const date = String(entry.date);
      const slotMap = new Map();
      if (entry.slots && typeof entry.slots === 'object') {
        for (const [slot, val] of Object.entries(entry.slots)) {
          slotMap.set(slot, val === true ? 'available' : val === false ? 'unavailable' : 'unknown');
        }
      } else if (Array.isArray(entry.slots)) {
        for (const s of entry.slots) {
          slotMap.set(s, s.available === true ? 'available' : s.available === false ? 'unavailable' : 'unknown');
        }
      }
      map.set(date, slotMap);
    }
    return map;
  }

  // Object map: { date: { slot: bool } }
  if (typeof availabilityData === 'object') {
    for (const [date, slots] of Object.entries(availabilityData)) {
      const slotMap = new Map();
      if (slots && typeof slots === 'object') {
        for (const [slot, val] of Object.entries(slots)) {
          slotMap.set(slot, val === true ? 'available' : val === false ? 'unavailable' : 'unknown');
        }
      }
      map.set(date, slotMap);
    }
    return map;
  }

  return map;
}

/**
 * Find the best booking option using date-first priority.
 * @param {Array} preferredDates - [{id, date, priority}, ...] ordered by priority
 * @param {Array} preferredSlots - [{id, slot, priority}, ...] ordered by priority
 * @param {any} availabilityData - normalized availability input
 * @returns {Object} { status, date, slot, datePriority, slotPriority }
 */
function findBestBooking(preferredDates, preferredSlots, availabilityData) {
  const { validatePreferences } = TTD.validators || {};

  // Validate inputs
  if (!Array.isArray(preferredDates) || preferredDates.length === 0) {
    return { status: STATUS.INVALID_PREFERENCES, date: null, slot: null, datePriority: null, slotPriority: null };
  }
  if (!Array.isArray(preferredSlots) || preferredSlots.length === 0) {
    return { status: STATUS.INVALID_PREFERENCES, date: null, slot: null, datePriority: null, slotPriority: null };
  }

  const availabilityMap = normalizeAvailability(availabilityData);

  // Sort inputs by priority just to be safe (caller should already order them)
  const dates = [...preferredDates].sort((a, b) => (a.priority || 0) - (b.priority || 0));
  const slots = [...preferredSlots].sort((a, b) => (a.priority || 0) - (b.priority || 0));

  for (let d = 0; d < dates.length; d++) {
    const dateEntry = dates[d];
    const date = dateEntry.date;
    const datePriority = dateEntry.priority !== undefined ? dateEntry.priority : d + 1;
    const slotMap = availabilityMap.get(date);

    if (!slotMap) {
      // No availability data for this date at all -> treat as unknown, move on
      continue;
    }

    for (let s = 0; s < slots.length; s++) {
      const slotEntry = slots[s];
      const slot = slotEntry.slot;
      const slotPriority = slotEntry.priority !== undefined ? slotEntry.priority : s + 1;
      const availability = slotMap.get(slot);

      if (availability === 'available') {
        return {
          status: STATUS.AVAILABLE,
          date,
          slot,
          datePriority,
          slotPriority
        };
      }
      // 'unavailable' or 'unknown' -> keep looking within this date's slots
    }
    // No available slot on this date; move to next date (fallback)
  }

  // All dates evaluated, no preferred combination available
  return {
    status: STATUS.NO_PREFERRED_AVAILABILITY,
    date: null,
    slot: null,
    datePriority: null,
    slotPriority: null
  };
}

/**
 * Evaluate availability for a single date+slot combination.
 * Returns 'available' | 'unavailable' | 'unknown'.
 * @param {string} date
 * @param {string} slot
 * @param {any} availabilityData
 * @returns {string}
 */
function evaluateDateSlot(date, slot, availabilityData) {
  const map = normalizeAvailability(availabilityData);
  const slotMap = map.get(date);
  if (!slotMap) return 'unknown';
  const val = slotMap.get(slot);
  return val || 'unknown';
}

TTD.priorityEngine = {
  STATUS,
  findBestBooking,
  evaluateDateSlot,
  normalizeAvailability
};
