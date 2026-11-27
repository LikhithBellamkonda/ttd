/**
 * storageManager.js
 * Persistent local storage via chrome.storage.local.
 * Sensitive ID proof number encrypted at rest; passphrase held in memory only.
 */

const TTD = window.TTD || (window.TTD = {});

const STORAGE_KEYS = {
  PROFILES: 'ttd_profiles',
  PREFERENCES: 'ttd_preferences',
  WORKFLOW_STATE: 'ttd_workflow_state',
  SETTINGS: 'ttd_settings'
};

const DEFAULT_PREFERENCES = {
  preferredDates: [],
  preferredSlots: [],
  ranking: 'date-first',
  fallback: 'next-preferred-date',
  confirmationMode: 'manual',
  maxPilgrims: 6,
  selectedProfileIds: []
};

const DEFAULT_WORKFLOW_STATE = {
  currentState: 'IDLE',
  currentDate: null,
  currentSlot: null,
  lastResult: null,
  updatedAt: null
};

let _passphrase = null;

function setPassphrase(passphrase) {
  _passphrase = passphrase || null;
}
function getPassphrase() {
  return _passphrase;
}
function clearPassphrase() {
  _passphrase = null;
}

async function encryptIfPassphrase(value) {
  if (value === null || value === undefined || value === '') return value;
  if (!_passphrase) return value;
  return TTD.encryption.encrypt(value, _passphrase);
}

async function decryptIfEncrypted(value) {
  if (value === null || value === undefined || value === '') return value;
  if (!TTD.encryption.isEncrypted(value)) return value;
  if (!_passphrase) return '[encrypted]';
  return TTD.encryption.decrypt(value, _passphrase);
}

async function readAll() {
  const items = await chrome.storage.local.get([
    STORAGE_KEYS.PROFILES,
    STORAGE_KEYS.PREFERENCES,
    STORAGE_KEYS.WORKFLOW_STATE,
    STORAGE_KEYS.SETTINGS
  ]);
  return {
    profiles: items[STORAGE_KEYS.PROFILES] || [],
    preferences: items[STORAGE_KEYS.PREFERENCES] || { ...DEFAULT_PREFERENCES },
    workflowState: items[STORAGE_KEYS.WORKFLOW_STATE] || { ...DEFAULT_WORKFLOW_STATE },
    settings: items[STORAGE_KEYS.SETTINGS] || {}
  };
}

/* -------------------- Profiles -------------------- */

async function getProfiles() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.PROFILES);
  let profiles = data[STORAGE_KEYS.PROFILES] || [];
  for (const p of profiles) {
    p.idProofNumber = await decryptIfEncrypted(p.idProofNumber);
  }
  return profiles;
}

async function getProfileById(id) {
  const profiles = await getProfiles();
  return profiles.find((p) => p.id === id) || null;
}

async function saveProfile(profile) {
  const toPersist = { ...profile };
  toPersist.idProofNumber = await encryptIfPassphrase(profile.idProofNumber);
  const profiles = await getProfiles();
  const existingIndex = profiles.findIndex((p) => p.id === toPersist.id);
  let saved;
  if (existingIndex !== -1) {
    profiles[existingIndex] = toPersist;
    saved = toPersist;
  } else {
    const newProfile = {
      ...toPersist,
      id: toPersist.id || (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString()),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    profiles.push(newProfile);
    saved = newProfile;
  }
  await chrome.storage.local.set({ [STORAGE_KEYS.PROFILES]: profiles });
  const stored = profiles.find((p) => p.id === saved.id);
  if (stored) stored.idProofNumber = await decryptIfEncrypted(stored.idProofNumber);
  return stored || saved;
}

async function deleteProfile(id) {
  const profiles = await getProfiles();
  const filtered = profiles.filter((p) => p.id !== id);
  await chrome.storage.local.set({ [STORAGE_KEYS.PROFILES]: filtered });
}

async function clearProfiles() {
  await chrome.storage.local.set({ [STORAGE_KEYS.PROFILES]: [] });
}

/* -------------------- Preferences -------------------- */

async function getPreferences() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.PREFERENCES);
  return data[STORAGE_KEYS.PREFERENCES] || { ...DEFAULT_PREFERENCES };
}

async function savePreferences(preferences) {
  const current = await getPreferences();
  const merged = { ...DEFAULT_PREFERENCES, ...current, ...preferences };
  await chrome.storage.local.set({ [STORAGE_KEYS.PREFERENCES]: merged });
  return merged;
}

async function addPreferredDate(dateStr) {
  const validation = TTD.validators.validatePreferredDate(dateStr);
  if (!validation.valid) {
    return { success: false, error: validation.errors.join(' ') };
  }
  const prefs = await getPreferences();
  if (prefs.preferredDates.some((d) => d.date === dateStr)) {
    return { success: false, error: 'This date is already in your preferences.' };
  }
  const entry = {
    id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(),
    date: dateStr,
    priority: (prefs.preferredDates.length || 0) + 1
  };
  prefs.preferredDates.push(entry);
  prefs.preferredDates.sort((a, b) => a.priority - b.priority);
  prefs.preferredDates.forEach((d, i) => { d.priority = i + 1; });
  await savePreferences(prefs);
  return { success: true, preferences: prefs };
}

async function removePreferredDate(id) {
  const prefs = await getPreferences();
  prefs.preferredDates = prefs.preferredDates.filter((d) => d.id !== id);
  prefs.preferredDates.forEach((d, i) => { d.priority = i + 1; });
  await savePreferences(prefs);
  return { success: true, preferences: prefs };
}

async function reorderPreferredDates(orderedIds) {
  const prefs = await getPreferences();
  const byId = {};
  prefs.preferredDates.forEach((d) => { byId[d.id] = d; });
  const ordered = orderedIds.map((id) => byId[id]).filter(Boolean);
  ordered.forEach((d, i) => { d.priority = i + 1; });
  const remaining = prefs.preferredDates.filter((d) => !orderedIds.includes(d.id));
  remaining.forEach((d, i) => { d.priority = ordered.length + i + 1; });
  prefs.preferredDates = [...ordered, ...remaining];
  await savePreferences(prefs);
  return { success: true, preferences: prefs };
}

async function addPreferredSlot(slot) {
  const validation = TTD.validators.validateTimeSlot(slot);
  if (!validation.valid) {
    return { success: false, error: validation.errors.join(' ') };
  }
  const prefs = await getPreferences();
  if (prefs.preferredSlots.some((s) => s.slot === slot)) {
    return { success: false, error: 'This time slot is already in your preferences.' };
  }
  const entry = {
    id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(),
    slot,
    priority: (prefs.preferredSlots.length || 0) + 1
  };
  prefs.preferredSlots.push(entry);
  prefs.preferredSlots.sort((a, b) => a.priority - b.priority);
  prefs.preferredSlots.forEach((s, i) => { s.priority = i + 1; });
  await savePreferences(prefs);
  return { success: true, preferences: prefs };
}

async function removePreferredSlot(id) {
  const prefs = await getPreferences();
  prefs.preferredSlots = prefs.preferredSlots.filter((s) => s.id !== id);
  prefs.preferredSlots.forEach((s, i) => { s.priority = i + 1; });
  await savePreferences(prefs);
  return { success: true, preferences: prefs };
}

async function reorderPreferredSlots(orderedIds) {
  const prefs = await getPreferences();
  const byId = {};
  prefs.preferredSlots.forEach((s) => { byId[s.id] = s; });
  const ordered = orderedIds.map((id) => byId[id]).filter(Boolean);
  ordered.forEach((s, i) => { s.priority = i + 1; });
  const remaining = prefs.preferredSlots.filter((s) => !orderedIds.includes(s.id));
  remaining.forEach((s, i) => { s.priority = ordered.length + i + 1; });
  prefs.preferredSlots = [...ordered, ...remaining];
  await savePreferences(prefs);
  return { success: true, preferences: prefs };
}

/* -------------------- Workflow State -------------------- */

async function getWorkflowState() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.WORKFLOW_STATE);
  return data[STORAGE_KEYS.WORKFLOW_STATE] || { ...DEFAULT_WORKFLOW_STATE };
}

async function saveWorkflowState(state) {
  const merged = { ...DEFAULT_WORKFLOW_STATE, ...state, updatedAt: new Date().toISOString() };
  await chrome.storage.local.set({ [STORAGE_KEYS.WORKFLOW_STATE]: merged });
  return merged;
}

/* -------------------- Settings -------------------- */

async function getSettings() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.SETTINGS);
  return data[STORAGE_KEYS.SETTINGS] || {};
}

async function saveSettings(settings) {
  const current = await getSettings();
  await chrome.storage.local.set({ [STORAGE_KEYS.SETTINGS]: { ...current, ...settings } });
}

async function clearAllData() {
  await chrome.storage.local.remove([
    STORAGE_KEYS.PROFILES,
    STORAGE_KEYS.PREFERENCES,
    STORAGE_KEYS.WORKFLOW_STATE,
    STORAGE_KEYS.SETTINGS
  ]);
  clearPassphrase();
}

TTD.storageManager = {
  STORAGE_KEYS,
  setPassphrase,
  getPassphrase,
  clearPassphrase,
  readAll,
  getProfiles,
  getProfileById,
  saveProfile,
  deleteProfile,
  clearProfiles,
  getPreferences,
  savePreferences,
  addPreferredDate,
  removePreferredDate,
  reorderPreferredDates,
  addPreferredSlot,
  removePreferredSlot,
  reorderPreferredSlots,
  getWorkflowState,
  saveWorkflowState,
  getSettings,
  saveSettings,
  clearAllData,
  DEFAULT_PREFERENCES,
  DEFAULT_WORKFLOW_STATE
};
