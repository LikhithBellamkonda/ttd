/**
 * profileManager.js
 * Handles pilgrim profile operations (CRUD, search, selection helpers, validation).
 */

const TTD = window.TTD || (window.TTD = {});

/**
 * Mask an ID proof number for display (show last 4 chars only).
 * @param {string} idNumber
 * @returns {string}
 */
function maskIdNumber(idNumber) {
  if (!idNumber || idNumber === '[encrypted]') return '•••• •••• ••••';
  const len = idNumber.length;
  if (len <= 4) return '•'.repeat(len);
  const visible = idNumber.slice(-4);
  return '•'.repeat(len - 4) + visible;
}

/**
 * Get a display-safe copy of a profile (sensitive fields masked).
 * @param {Object} profile
 * @returns {Object}
 */
function getDisplayProfile(profile) {
  if (!profile) return null;
  return {
    id: profile.id,
    fullName: profile.fullName || '',
    age: profile.age,
    gender: profile.gender || '',
    idProofType: profile.idProofType || '',
    idProofNumber: maskIdNumber(profile.idProofNumber),
    mobileNumber: profile.mobileNumber || '',
    selected: profile.selected === true
  };
}

/**
 * Add a new pilgrim profile.
 * @param {Object} profile
 * @returns {Promise<{success:boolean, profile?:Object, error?:string}>}
 */
async function addProfile(profile) {
  const { validateProfile } = TTD.validators || {};
  if (validateProfile) {
    const validation = validateProfile(profile);
    if (!validation.valid) {
      return { success: false, error: validation.errors.join(' ') };
    }
  }

  const newProfile = {
    id: profile.id || (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString()),
    fullName: profile.fullName.trim(),
    age: Number(profile.age),
    gender: profile.gender,
    idProofType: profile.idProofType,
    idProofNumber: profile.idProofNumber.trim(),
    mobileNumber: profile.mobileNumber.trim(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    selected: false
  };

  const { saveProfile } = TTD.storageManager || {};
  if (!saveProfile) {
    return { success: false, error: 'Storage manager not available.' };
  }
  const saved = await saveProfile(newProfile);
  return { success: true, profile: getDisplayProfile(saved) };
}

/**
 * Update an existing pilgrim profile.
 * @param {string} id
 * @param {Object} updates
 * @returns {Promise<{success:boolean, profile?:Object, error?:string}>}
 */
async function updateProfile(id, updates) {
  const { validateProfile } = TTD.validators || {};
  if (validateProfile) {
    const validation = validateProfile(updates);
    if (!validation.valid) {
      return { success: false, error: validation.errors.join(' ') };
    }
  }

  const { getProfileById, saveProfile } = TTD.storageManager || {};
  if (!getProfileById || !saveProfile) {
    return { success: false, error: 'Storage manager not available.' };
  }

  const existing = await getProfileById(id);
  if (!existing) {
    return { success: false, error: 'Profile not found.' };
  }

  const updated = {
    ...existing,
    fullName: updates.fullName.trim(),
    age: Number(updates.age),
    gender: updates.gender,
    idProofType: updates.idProofType,
    idProofNumber: updates.idProofNumber.trim(),
    mobileNumber: updates.mobileNumber.trim(),
    updatedAt: new Date().toISOString()
  };

  const saved = await saveProfile(updated);
  return { success: true, profile: getDisplayProfile(saved) };
}

/**
 * Delete a pilgrim profile by id.
 * @param {string} id
 * @returns {Promise<{success:boolean, error?:string}>}
 */
async function removeProfile(id) {
  const { deleteProfile } = TTD.storageManager || {};
  if (!deleteProfile) {
    return { success: false, error: 'Storage manager not available.' };
  }
  await deleteProfile(id);
  return { success: true };
}

/**
 * Get all profiles (display-safe, masked).
 * @returns {Promise<Array>}
 */
async function getAllProfiles() {
  const { getProfiles } = TTD.storageManager || {};
  if (!getProfiles) return [];
  const profiles = await getProfiles();
  return profiles.map(getDisplayProfile);
}

/**
 * Get a single display-safe profile by id.
 * @param {string} id
 * @returns {Promise<Object|null>}
 */
async function getProfile(id) {
  const { getProfileById } = TTD.storageManager || {};
  if (!getProfileById) return null;
  const profile = await getProfileById(id);
  return getDisplayProfile(profile);
}

/**
 * Search profiles by name (case-insensitive).
 * @param {string} query
 * @returns {Promise<Array>}
 */
async function searchProfiles(query) {
  const profiles = await getAllProfiles();
  if (!query || query.trim().length === 0) return profiles;
  const q = query.trim().toLowerCase();
  return profiles.filter((p) => p.fullName.toLowerCase().includes(q));
}

/**
 * Count total saved profiles.
 * @returns {Promise<number>}
 */
async function countProfiles() {
  const profiles = await getAllProfiles();
  return profiles.length;
}

// Expose
TTD.profileManager = {
  addProfile,
  updateProfile,
  removeProfile,
  getAllProfiles,
  getProfile,
  searchProfiles,
  countProfiles,
  getDisplayProfile,
  maskIdNumber
};
