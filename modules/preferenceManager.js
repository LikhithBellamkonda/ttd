/**
 * preferenceManager.js
 * Manages preferred dates and time slots with priority ordering.
 */

const TTD = window.TTD || (window.TTD = {});

/**
 * Get all preferences (dates and slots).
 * @returns {Promise<Object>}
 */
async function getPreferences() {
  const { getPreferences: smGetPreferences } = TTD.storageManager || {};
  if (!smGetPreferences) return { preferredDates: [], preferredSlots: [] };
  return smGetPreferences();
}

/**
 * Get preferred dates in priority order.
 * @returns {Promise<Array>}
 */
async function getPreferredDates() {
  const prefs = await getPreferences();
  return (prefs.preferredDates || []).slice().sort((a, b) => a.priority - b.priority);
}

/**
 * Get preferred time slots in priority order.
 * @returns {Promise<Array>}
 */
async function getPreferredSlots() {
  const prefs = await getPreferences();
  return (prefs.preferredSlots || []).slice().sort((a, b) => a.priority - b.priority);
}

/**
 * Add a preferred date.
 * @param {string} dateStr YYYY-MM-DD
 * @returns {Promise<Object>}
 */
async function addPreferredDate(dateStr) {
  const { addPreferredDate: smAdd } = TTD.storageManager || {};
  if (!smAdd) return { success: false, error: 'Storage manager not available.' };
  return smAdd(dateStr);
}

/**
 * Remove a preferred date by id.
 * @param {string} id
 * @returns {Promise<Object>}
 */
async function removePreferredDate(id) {
  const { removePreferredDate: smRemove } = TTD.storageManager || {};
  if (!smRemove) return { success: false, error: 'Storage manager not available.' };
  return smRemove(id);
}

/**
 * Reorder preferred dates by ordered ids.
 * @param {string[]} orderedIds
 * @returns {Promise<Object>}
 */
async function reorderPreferredDates(orderedIds) {
  const { reorderPreferredDates: smReorder } = TTD.storageManager || {};
  if (!smReorder) return { success: false, error: 'Storage manager not available.' };
  return smReorder(orderedIds);
}

/**
 * Add a preferred time slot.
 * @param {string} slot
 * @returns {Promise<Object>}
 */
async function addPreferredSlot(slot) {
  const { addPreferredSlot: smAdd } = TTD.storageManager || {};
  if (!smAdd) return { success: false, error: 'Storage manager not available.' };
  return smAdd(slot);
}

/**
 * Remove a preferred slot by id.
 * @param {string} id
 * @returns {Promise<Object>}
 */
async function removePreferredSlot(id) {
  const { removePreferredSlot: smRemove } = TTD.storageManager || {};
  if (!smRemove) return { success: false, error: 'Storage manager not available.' };
  return smRemove(id);
}

/**
 * Reorder preferred slots by ordered ids.
 * @param {string[]} orderedIds
 * @returns {Promise<Object>}
 */
async function reorderPreferredSlots(orderedIds) {
  const { reorderPreferredSlots: smReorder } = TTD.storageManager || {};
  if (!smReorder) return { success: false, error: 'Storage manager not available.' };
  return smReorder(orderedIds);
}

/**
 * Get the highest-priority preferred date.
 * @returns {Promise<Object|null>}
 */
async function getHighestPriorityDate() {
  const dates = await getPreferredDates();
  return dates.length ? dates[0] : null;
}

/**
 * Get the highest-priority preferred time slot.
 * @returns {Promise<Object|null>}
 */
async function getHighestPrioritySlot() {
  const slots = await getPreferredSlots();
  return slots.length ? slots[0] : null;
}

// Expose
TTD.preferenceManager = {
  getPreferences,
  getPreferredDates,
  getPreferredSlots,
  addPreferredDate,
  removePreferredDate,
  reorderPreferredDates,
  addPreferredSlot,
  removePreferredSlot,
  reorderPreferredSlots,
  getHighestPriorityDate,
  getHighestPrioritySlot
};
