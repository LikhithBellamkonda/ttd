/**
 * bookingPreview.js
 * Generates the final booking preview from current selection, preferences,
 * and priority engine result.
 */

const TTD = window.TTD || (window.TTD = {});

/**
 * Build a booking preview object.
 * @param {Object} engineResult - result from priorityEngine.findBestBooking
 * @param {Array} selectedProfiles - display-safe selected profiles
 * @returns {Object}
 */
function buildPreview(engineResult, selectedProfiles = []) {
  const validation = {
    hasDate: Boolean(engineResult.date),
    hasSlot: Boolean(engineResult.slot),
    hasPilgrims: selectedProfiles.length > 0,
    profilesValid: selectedProfiles.every((p) => p.fullName && p.age && p.mobileNumber),
    status: engineResult.status
  };

  validation.isValid =
    validation.hasDate &&
    validation.hasSlot &&
    validation.hasPilgrims &&
    validation.profilesValid &&
    engineResult.status === 'AVAILABLE';

  return {
    status: engineResult.status,
    date: engineResult.date || null,
    slot: engineResult.slot || null,
    datePriority: engineResult.datePriority || null,
    slotPriority: engineResult.slotPriority || null,
    selectedPilgrims: selectedProfiles,
    pilgrimCount: selectedProfiles.length,
    validation
  };
}

/**
 * Format preview for display (human-readable strings).
 * @param {Object} preview
 * @returns {Object}
 */
function formatPreview(preview) {
  return {
    ...preview,
    dateDisplay: preview.date ? TTD.dateUtils ? TTD.dateUtils.formatDateLong(new Date(preview.date)) : preview.date : '—',
    slotDisplay: preview.slot || '—',
    pilgrimNames: preview.selectedPilgrims.map((p) => p.fullName).join(', ') || 'None selected',
    statusLabel: (() => {
      switch (preview.status) {
        case 'AVAILABLE': return 'Available';
        case 'NO_PREFERRED_AVAILABILITY': return 'No preferred availability';
        case 'UNKNOWN': return 'Unknown availability';
        case 'INVALID_PREFERENCES': return 'Invalid preferences';
        default: return preview.status;
      }
    })()
  };
}

TTD.bookingPreview = {
  buildPreview,
  formatPreview
};
