/**
 * popup.js
 * Popup controller: reads storage, renders dashboard stats, opens dashboard.
 */

(function () {
  const el = (id) => document.getElementById(id);

  // Elements
  const statProfiles = el('statProfiles');
  const statSelected = el('statSelected');
  const statDates = el('statDates');
  const statSlots = el('statSlots');
  const stateValue = el('stateValue');
  const stateDesc = el('stateDesc');
  const qsRanking = el('qsRanking');
  const qsConfirmation = el('qsConfirmation');

  const btnDashboard = el('btnDashboard');
  const btnProfiles = el('btnProfiles');
  const btnPreferences = el('btnPreferences');
  const btnMockBooking = el('btnMockBooking');

  const MOCK_PAGE_URL = chrome.runtime.getURL('../mock/mockBooking.html');

  let refreshTimer = null;

  async function loadData() {
    try {
      const [profiles, preferences, workflowState] = await Promise.all([
        TTD.storageManager.getProfiles(),
        TTD.storageManager.getPreferences(),
        TTD.storageManager.getWorkflowState()
      ]);

      // Counts
      const profileCount = Array.isArray(profiles) ? profiles.length : 0;
      const selectedIds = Array.isArray(preferences.selectedProfileIds) ? preferences.selectedProfileIds : [];
      const selectedCount = selectedIds.length;
      const datesCount = Array.isArray(preferences.preferredDates) ? preferences.preferredDates.length : 0;
      const slotsCount = Array.isArray(preferences.preferredSlots) ? preferences.preferredSlots.length : 0;

      statProfiles.textContent = profileCount;
      statSelected.textContent = selectedCount;
      statDates.textContent = datesCount;
      statSlots.textContent = slotsCount;

      // Workflow state
      const wm = TTD.workflowManager;
      const state = workflowState.currentState || 'IDLE';
      stateValue.textContent = wm ? wm.getStateLabel(state) : state;
      stateDesc.textContent = stateDescFor(state);

      // Quick status
      qsRanking.textContent = (preferences.ranking || 'date-first').replace('-', ' ');
      qsConfirmation.textContent = (preferences.confirmationMode || 'manual');

    } catch (err) {
      TTD.logger.error('Popup loadData error', err);
    }
  }

  function stateDescFor(state) {
    const map = {
      IDLE: 'No active workflow.',
      CONFIGURATION_READY: 'Profiles and preferences configured.',
      WAITING_FOR_TTD: 'Waiting for TTD website integration.',
      CHECKING_DATE: 'Date evaluation in progress.',
      CHECKING_SLOT: 'Time-slot evaluation in progress.',
      OPTION_FOUND: 'Preferred option identified.',
      AWAITING_CONFIRMATION: 'User review required.',
      COMPLETED: 'Assistance workflow finished.',
      NO_AVAILABILITY: 'No preferred option found.',
      ERROR: 'Workflow failed.'
    };
    return map[state] || '';
  }

  async function refreshLoop() {
    await loadData();
    refreshTimer = setTimeout(refreshLoop, 2000);
  }

  function openDashboard() {
    const dashboardUrl = chrome.runtime.getURL('../dashboard/dashboard.html');
    chrome.tabs.create({ url: dashboardUrl });
  }

  function openMockBooking() {
    chrome.tabs.create({ url: MOCK_PAGE_URL });
  }

  btnDashboard.addEventListener('click', openDashboard);
  btnProfiles.addEventListener('click', openDashboard);
  btnPreferences.addEventListener('click', openDashboard);
  btnMockBooking.addEventListener('click', openMockBooking);

  // Start
  loadData();
  refreshLoop();

  // Cleanup on unload
  window.addEventListener('unload', () => {
    if (refreshTimer) clearTimeout(refreshTimer);
  });

})();
