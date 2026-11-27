/**
 * selectionManager.js
 * Maintains selected pilgrim profiles for booking.
 * Max pilgrims is configurable (not hardcoded).
 */

const TTD = window.TTD || (window.TTD = {});

/**
 * Get selected profile IDs from storage preferences or a dedicated key.
 * We store selected IDs within preferences under selectedProfileIds.
 * @returns {Promise<string[]>}
 */
async function getSelectedIds() {
  const { getPreferences } = TTD.storageManager || {};
  if (!getPreferences) return [];
  const prefs = await getPreferences();
  return Array.isArray(prefs.selectedProfileIds) ? [...prefs.selectedProfileIds] : [];
}

/**
 * Save selected profile IDs.
 * @param {string[]} ids
 * @returns {Promise<void>}
 */
async function saveSelectedIds(ids) {
  const { savePreferences } = TTD.storageManager || {};
  if (!savePreferences) return;
  await savePreferences({ selectedProfileIds: ids });
}

/**
 * Select a single pilgrim (add to selection).
 * @param {string} id
 * @returns {Promise<{success:boolean, selectedIds:string[]}>}
 */
async function selectPilgrim(id) {
  const ids = await getSelectedIds();
  if (!ids.includes(id)) {
    ids.push(id);
    await saveSelectedIds(ids);
  }
  return { success: true, selectedIds: ids };
}

/**
 * Deselect a pilgrim (remove from selection).
 * @param {string} id
 * @returns {Promise<{success:boolean, selectedIds:string[]}>}
 */
async function deselectPilgrim(id) {
  let ids = await getSelectedIds();
  ids = ids.filter((pid) => pid !== id);
  await saveSelectedIds(ids);
  return { success: true, selectedIds: ids };
}

/**
 * Toggle selection of a pilgrim.
 * @param {string} id
 * @returns {Promise<{success:boolean, selected:boolean, selectedIds:string[]}>}
 */
async function togglePilgrim(id) {
  const ids = await getSelectedIds();
  const currentlySelected = ids.includes(id);
  let result;
  if (currentlySelected) {
    result = await deselectPilgrim(id);
    return { success: true, selected: false, selectedIds: result.selectedIds };
  } else {
    result = await selectPilgrim(id);
    return { success: true, selected: true, selectedIds: result.selectedIds };
  }
}

/**
 * Select all profiles (respects maxPilgrims limit).
 * @param {string[]} allProfileIds
 * @returns {Promise<{success:boolean, selectedIds:string[], limited?:boolean}>}
 */
async function selectAll(allProfileIds) {
  const { getPreferences } = TTD.storageManager || {};
  const prefs = await getPreferences();
  const maxPilgrims = prefs.maxPilgrims || 6;
  let ids = [...allProfileIds];
  let limited = false;
  if (ids.length > maxPilgrims) {
    ids = ids.slice(0, maxPilgrims);
    limited = true;
  }
  await saveSelectedIds(ids);
  return { success: true, selectedIds: ids, limited };
}

/**
 * Deselect all pilgrims.
 * @returns {Promise<{success:boolean, selectedIds:string[]}>}
 */
async function deselectAll() {
  await saveSelectedIds([]);
  return { success: true, selectedIds: [] };
}

/**
 * Get the count of selected pilgrims.
 * @returns {Promise<number>}
 */
async function getSelectedCount() {
  const ids = await getSelectedIds();
  return ids.length;
}

/**
 * Get the full display-safe profiles for selected pilgrims.
 * @returns {Promise<Array>}
 */
async function getSelectedProfiles() {
  const ids = await getSelectedIds();
  const { getProfile } = TTD.profileManager || {};
  const profiles = [];
  for (const id of ids) {
    const p = await getProfile(id);
    if (p) profiles.push(p);
  }
  return profiles;
}

/**
 * Get selected pilgrim names (comma-separated).
 * @returns {Promise<string>}
 */
async function getSelectedNames() {
  const profiles = await getSelectedProfiles();
  return profiles.map((p) => p.fullName).join(', ');
}

/**
 * Validate that selected profiles contain required information.
 * @returns {Promise<{valid:boolean, errors:string[]}>}
 */
async function validateSelection() {
  const errors = [];
  const profiles = await getSelectedIds();
  if (profiles.length === 0) {
    errors.push('No pilgrims selected for booking.');
    return { valid: false, errors };
  }

  const { getProfile } = TTD.profileManager || {};
  for (const id of profiles) {
    const p = await getProfile(id);
    if (!p) {
      errors.push(`Selected profile ${id} not found.`);
      continue;
    }
    if (!p.fullName) errors.push(`Profile ${id}: full name missing.`);
    if (!p.age) errors.push(`Profile ${id}: age missing.`);
    if (!p.gender) errors.push(`Profile ${id}: gender missing.`);
    if (!p.idProofType) errors.push(`Profile ${id}: ID proof type missing.`);
    if (!p.idProofNumber || p.idProofNumber.startsWith('•')) {
      // masked or missing
      errors.push(`Profile ${id}: ID proof number missing.`);
    }
    if (!p.mobileNumber) errors.push(`Profile ${id}: mobile number missing.`);
  }

  return { valid: errors.length === 0, errors };
}

// Expose
TTD.selectionManager = {
  getSelectedIds,
  saveSelectedIds,
  selectPilgrim,
  deselectPilgrim,
  togglePilgrim,
  selectAll,
  deselectAll,
  getSelectedCount,
  getSelectedProfiles,
  getSelectedNames,
  validateSelection
};
