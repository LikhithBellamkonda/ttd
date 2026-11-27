/**
 * dashboard.js
 * Main dashboard application for the TTD Booking Assistant.
 * Wires together all modules and the UI.
 */

(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const $$ = (sel) => document.querySelectorAll(sel);

  const TTD = window.TTD;
  if (!TTD) {
    alert('Extension modules failed to load. Please reload the page.');
    return;
  }

  const {
    storageManager,
    profileManager,
    preferenceManager,
    selectionManager,
    priorityEngine,
    workflowManager,
    bookingPreview
  } = TTD;

  const MockAdapter = TTD.bookingAdapter.MockAdapter;

  const logger = TTD.logger;

  // ---------- State ----------
  let appState = {
    profiles: [],
    preferences: {},
    workflowState: {},
    selectedProfileIds: [],
    passphraseSet: false,
    preview: null
  };

  // ---------- Tab navigation ----------
  const tabs = $$('.tab');
  const panels = $$('.panel');

  function showTab(tabId) {
    tabs.forEach((t) => {
      t.classList.toggle('active', t.dataset.tab === tabId);
    });
    panels.forEach((p) => {
      p.classList.toggle('active', p.id === `panel-${tabId}`);
    });
  }

  tabs.forEach((t) => {
    t.addEventListener('click', () => showTab(t.dataset.tab));
  });

  // ---------- Passphrase handling ----------
  const passphraseModal = $('passphraseModal');
  const fPassphrase = $('fPassphrase');
  const passphraseError = $('passphraseError');
  const footerPassphrase = $('footerPassphrase');

  function showPassphraseModal() {
    passphraseModal.style.display = 'flex';
    fPassphrase.value = '';
    passphraseError.style.display = 'none';
  }

  function hidePassphraseModal() {
    passphraseModal.style.display = 'none';
  }

  function updatePassphraseFooter() {
    if (appState.passphraseSet) {
      footerPassphrase.textContent = 'Passphrase: set (session only)';
      footerPassphrase.style.color = '#15803d';
    } else {
      footerPassphrase.textContent = 'Passphrase: not set (ID numbers stored plaintext)';
      footerPassphrase.style.color = '#b45309';
    }
  }

  $('passphraseModalClose').addEventListener('click', hidePassphraseModal);
  $('passphraseModalBackdrop').addEventListener('click', hidePassphraseModal);
  $('btnPassphraseSkip').addEventListener('click', () => {
    appState.passphraseSet = false;
    storageManager.clearPassphrase();
    updatePassphraseFooter();
    hidePassphraseModal();
    loadData();
  });
  $('btnPassphraseSet').addEventListener('click', async () => {
    const pass = fPassphrase.value.trim();
    if (!pass) {
      passphraseError.textContent = 'Please enter a passphrase.';
      passphraseError.style.display = 'block';
      return;
    }
    try {
      storageManager.setPassphrase(pass);
      appState.passphraseSet = true;
      // Re-decrypt existing profiles with new passphrase
      updatePassphraseFooter();
      hidePassphraseModal();
      await loadData();
      renderAll();
      logger.info('Passphrase set for session.');
    } catch (err) {
      logger.error('Passphrase set error', err);
      passphraseError.textContent = 'Failed to set passphrase.';
      passphraseError.style.display = 'block';
    }
  });

  // Close modals on backdrop click
  $('profileModalBackdrop').addEventListener('click', () => closeProfileModal());

  // ---------- Load & render ----------
  async function loadData() {
    try {
      const [profiles, preferences, workflowState] = await Promise.all([
        storageManager.getProfiles(),
        storageManager.getPreferences(),
        storageManager.getWorkflowState()
      ]);
      appState.profiles = profiles;
      appState.preferences = preferences;
      appState.workflowState = workflowState;
      appState.selectedProfileIds = Array.isArray(preferences.selectedProfileIds)
        ? [...preferences.selectedProfileIds]
        : [];
      return true;
    } catch (err) {
      logger.error('loadData error', err);
      return false;
    }
  }

  async function renderAll() {
    await loadData();
    renderDashboardTab();
    renderPilgrimsTab();
    renderPreferencesTab();
    renderPreviewTab();
    updatePassphraseFooter();
  }

  // ---------- Dashboard tab ----------
  function renderDashboardTab() {
    const { profiles, preferences, workflowState } = appState;
    const selectedCount = appState.selectedProfileIds.length;

    $('dashProfiles').textContent = profiles.length;
    $('dashSelected').textContent = selectedCount;
    $('dashDates').textContent = (preferences.preferredDates || []).length;
    $('dashSlots').textContent = (preferences.preferredSlots || []).length;

    $('cfgRanking').textContent = (preferences.ranking || 'date-first').replace('-', ' ');
    $('cfgFallback').textContent = (preferences.fallback || 'next-preferred-date').replace(/-/g, ' ');
    $('cfgConfirmation').textContent = (preferences.confirmationMode || 'manual');
    $('cfgMaxPilgrims').textContent = preferences.maxPilgrims || 6;

    const wm = workflowManager;
    const state = workflowState.currentState || 'IDLE';
    $('wfState').textContent = wm ? wm.getStateLabel(state) : state;
    $('wfState').className = 'state-value' + (state === 'ERROR' || state === 'NO_AVAILABILITY' ? ' err' : state === 'OPTION_FOUND' ? ' ok' : '');
    $('wfDate').textContent = workflowState.currentDate || '—';
    $('wfSlot').textContent = workflowState.currentSlot || '—';
    $('wfResult').textContent = workflowState.lastResult || '—';
  }

  // ---------- Pilgrims tab ----------
  function escapeHtml(text) {
    if (text == null) return '';
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function renderPilgrimsTab() {
    const { profiles } = appState;
    const query = $('pilgrimSearch').value.trim().toLowerCase();
    const list = $('profilesList');
    const empty = $('pilgrimsEmpty');
    const badge = $('pilgrimCountBadge');

    let filtered = profiles;
    if (query) {
      filtered = profiles.filter((p) => p.fullName.toLowerCase().includes(query));
    }

    badge.textContent = `${profiles.length} profile${profiles.length !== 1 ? 's' : ''}`;

    if (filtered.length === 0) {
      list.innerHTML = '';
      empty.style.display = 'block';
      return;
    }
    empty.style.display = 'none';

    const selectedSet = new Set(appState.selectedProfileIds);

    list.innerHTML = filtered.map((p) => {
      const isSelected = selectedSet.has(p.id);
      const cardClass = `profile-card${isSelected ? ' selected' : ''}`;
      const age = p.age != null ? p.age : '—';
      const gender = p.gender || '—';
      const idType = p.idProofType || '—';
      const idMasked = p.idProofNumber || '•••• •••• ••••';
      return `
        <div class="${cardClass}" data-id="${escapeHtml(p.id)}">
          <div class="profile-header-card">
            <div class="profile-name">${escapeHtml(p.fullName)}</div>
            <span class="profile-badge ${isSelected ? 'profile-selected-badge' : ''}">
              ${isSelected ? 'Selected' : 'Not selected'}
            </span>
          </div>
          <div class="profile-details">
            <div><b>Age:</b> ${escapeHtml(age)}</div>
            <div><b>Gender:</b> ${escapeHtml(gender)}</div>
            <div><b>ID Type:</b> ${escapeHtml(idType)}</div>
            <div><b>ID Number:</b> ${escapeHtml(idMasked)}</div>
            <div><b>Mobile:</b> ${escapeHtml(p.mobileNumber || '—')}</div>
          </div>
          <div class="profile-actions">
            <button class="btn btn-outline btn-sm profile-action-select" data-id="${escapeHtml(p.id)}">
              ${isSelected ? 'Deselect' : 'Select'}
            </button>
            <button class="btn btn-outline btn-sm profile-action-edit" data-id="${escapeHtml(p.id)}">Edit</button>
            <button class="btn btn-danger btn-sm profile-action-delete" data-id="${escapeHtml(p.id)}">Delete</button>
          </div>
        </div>
      `;
    }).join('');

    // Selection summary
    updateSelectionSummary();

    // Wire events
    list.querySelectorAll('.profile-action-select').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.id;
        togglePilgrimSelection(id);
      });
    });
    list.querySelectorAll('.profile-action-edit').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        openProfileEdit(e.currentTarget.dataset.id);
      });
    });
    list.querySelectorAll('.profile-action-delete').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        if (confirm('Delete this pilgrim profile?')) {
          deletePilgrim(e.currentTarget.dataset.id);
        }
      });
    });

    // Card click selects/deselects (except on buttons)
    list.querySelectorAll('.profile-card').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        const id = card.dataset.id;
        togglePilgrimSelection(id);
      });
    });
  }

  function updateSelectionSummary() {
    const count = appState.selectedProfileIds.length;
    $('selPilgrimCount').textContent = count;
    if (count === 0) {
      $('selPilgrimNames').textContent = 'None';
    } else {
      const names = appState.profiles
        .filter((p) => appState.selectedProfileIds.includes(p.id))
        .map((p) => p.fullName)
        .join(', ');
      $('selPilgrimNames').textContent = names || '—';
    }
  }

  async function togglePilgrimSelection(id) {
    const result = await selectionManager.togglePilgrim(id);
    if (result.success) {
      appState.selectedProfileIds = result.selectedIds;
      renderPilgrimsTab();
      renderDashboardTab();
      // Persist selection count into workflow context
      await workflowManager.setContext({ selectedCount: result.selectedIds.length });
    }
  }

  async function deletePilgrim(id) {
    try {
      await profileManager.removeProfile(id);
      // Remove from selection if selected
      if (appState.selectedProfileIds.includes(id)) {
        appState.selectedProfileIds = appState.selectedProfileIds.filter((pid) => pid !== id);
        await storageManager.savePreferences({ selectedProfileIds: appState.selectedProfileIds });
      }
      await renderAll();
    } catch (err) {
      logger.error('deletePilgrim error', err);
      alert('Failed to delete profile.');
    }
  }

  // ---------- Profile modal ----------
  const profileModal = $('profileModal');
  const profileForm = $('profileForm');
  const modalTitle = $('modalTitle');
  const fFullName = $('fFullName');
  const fAge = $('fAge');
  const fGender = $('fGender');
  const fIdType = $('fIdType');
  const fIdNumber = $('fIdNumber');
  const fMobile = $('fMobile');
  const profileFormError = $('profileFormError');
  let editingProfileId = null;

  function openProfileAdd() {
    editingProfileId = null;
    modalTitle.textContent = 'Add Pilgrim';
    profileForm.reset();
    profileFormError.style.display = 'none';
    profileModal.style.display = 'flex';
    fFullName.focus();
  }

  function openProfileEdit(id) {
    const profile = appState.profiles.find((p) => p.id === id);
    if (!profile) return;
    editingProfileId = id;
    modalTitle.textContent = 'Edit Pilgrim';
    fFullName.value = profile.fullName || '';
    fAge.value = profile.age || '';
    fGender.value = profile.gender || '';
    fIdType.value = profile.idProofType || '';
    fIdNumber.value = profile.idProofNumber || '';
    fMobile.value = profile.mobileNumber || '';
    profileFormError.style.display = 'none';
    profileModal.style.display = 'flex';
    fFullName.focus();
  }

  function closeProfileModal() {
    profileModal.style.display = 'none';
    editingProfileId = null;
  }

  $('btnAddProfile').addEventListener('click', openProfileAdd);
  $('btnAddProfileEmpty').addEventListener('click', openProfileAdd);
  $('modalClose').addEventListener('click', closeProfileModal);
  $('btnModalCancel').addEventListener('click', closeProfileModal);

  profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    profileFormError.style.display = 'none';

    const profile = {
      id: editingProfileId,
      fullName: fFullName.value.trim(),
      age: fAge.value,
      gender: fGender.value,
      idProofType: fIdType.value,
      idProofNumber: fIdNumber.value.trim(),
      mobileNumber: fMobile.value.trim()
    };

    try {
      let result;
      if (editingProfileId) {
        result = await profileManager.updateProfile(editingProfileId, profile);
      } else {
        result = await profileManager.addProfile(profile);
      }

      if (result.success) {
        closeProfileModal();
        await renderAll();
      } else {
        profileFormError.textContent = result.error || 'Failed to save profile.';
        profileFormError.style.display = 'block';
      }
    } catch (err) {
      logger.error('save profile error', err);
      profileFormError.textContent = 'An error occurred while saving.';
      profileFormError.style.display = 'block';
    }
  });

  // Select all / deselect all
  $('btnSelectAll').addEventListener('click', async () => {
    const allIds = appState.profiles.map((p) => p.id);
    const result = await selectionManager.selectAll(allIds);
    appState.selectedProfileIds = result.selectedIds;
    await renderAll();
    if (result.limited) {
      alert(`Selection limited to ${result.selectedIds.length} pilgrims (max allowed).`);
    }
  });

  $('btnDeselectAll').addEventListener('click', async () => {
    await selectionManager.deselectAll();
    appState.selectedProfileIds = [];
    await renderAll();
  });

  // Search
  $('pilgrimSearch').addEventListener('input', () => renderPilgrimsTab());

  // ---------- Preferences tab ----------
  function renderPreferencesTab() {
    const { preferences } = appState;
    const dates = (preferences.preferredDates || []).slice().sort((a, b) => a.priority - b.priority);
    const slots = (preferences.preferredSlots || []).slice().sort((a, b) => a.priority - b.priority);

    $('prefDatesCount').textContent = dates.length;
    $('prefSlotsCount').textContent = slots.length;

    // Set min date to tomorrow
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    $('newDateInput').min = tomorrow.toISOString().split('T')[0];

    renderDatesList(dates);
    renderSlotsList(slots);
  }

  function renderDatesList(dates) {
    const list = $('datesList');
    if (dates.length === 0) {
      list.innerHTML = '<div class="hint" style="text-align:center;padding:16px;color:var(--text-muted);">No preferred dates added yet.</div>';
      return;
    }
    list.innerHTML = dates.map((d, idx) => `
      <div class="pref-item" data-id="${escapeHtml(d.id)}">
        <div class="priority-badge ${idx > 1 ? 'low' : ''}">${d.priority}</div>
        <div class="pref-value">${escapeHtml(d.date)} <span style="font-weight:400;color:var(--text-muted);font-size:12px;">(${TTD.dateUtils ? TTD.dateUtils.formatDateLong(new Date(d.date)) : ''})</span></div>
        <div class="pref-actions">
          <button class="btn btn-outline btn-sm pref-move-up" data-id="${escapeHtml(d.id)}" ${idx === 0 ? 'disabled' : ''}>&#9650;</button>
          <button class="btn btn-outline btn-sm pref-move-down" data-id="${escapeHtml(d.id)}" ${idx === dates.length - 1 ? 'disabled' : ''}>&#9660;</button>
          <button class="btn btn-danger btn-sm pref-remove" data-id="${escapeHtml(d.id)}">Remove</button>
        </div>
      </div>
    `).join('');

    list.querySelectorAll('.pref-remove').forEach((btn) => {
      btn.addEventListener('click', (e) => removePreferredDate(e.currentTarget.dataset.id));
    });
    list.querySelectorAll('.pref-move-up').forEach((btn) => {
      btn.addEventListener('click', (e) => movePreferredDate(e.currentTarget.dataset.id, -1));
    });
    list.querySelectorAll('.pref-move-down').forEach((btn) => {
      btn.addEventListener('click', (e) => movePreferredDate(e.currentTarget.dataset.id, 1));
    });
  }

  function renderSlotsList(slots) {
    const list = $('slotsList');
    if (slots.length === 0) {
      list.innerHTML = '<div class="hint" style="text-align:center;padding:16px;color:var(--text-muted);">No preferred time slots added yet.</div>';
      return;
    }
    list.innerHTML = slots.map((s, idx) => `
      <div class="pref-item" data-id="${escapeHtml(s.id)}">
        <div class="priority-badge ${idx > 1 ? 'low' : ''}">${s.priority}</div>
        <div class="pref-value">${escapeHtml(s.slot)}</div>
        <div class="pref-actions">
          <button class="btn btn-outline btn-sm pref-move-up" data-id="${escapeHtml(s.id)}" ${idx === 0 ? 'disabled' : ''}>&#9650;</button>
          <button class="btn btn-outline btn-sm pref-move-down" data-id="${escapeHtml(s.id)}" ${idx === slots.length - 1 ? 'disabled' : ''}>&#9660;</button>
          <button class="btn btn-danger btn-sm pref-remove" data-id="${escapeHtml(s.id)}">Remove</button>
        </div>
      </div>
    `).join('');

    list.querySelectorAll('.pref-remove').forEach((btn) => {
      btn.addEventListener('click', (e) => removePreferredSlot(e.currentTarget.dataset.id));
    });
    list.querySelectorAll('.pref-move-up').forEach((btn) => {
      btn.addEventListener('click', (e) => movePreferredSlot(e.currentTarget.dataset.id, -1));
    });
    list.querySelectorAll('.pref-move-down').forEach((btn) => {
      btn.addEventListener('click', (e) => movePreferredSlot(e.currentTarget.dataset.id, 1));
    });
  }

  async function addPreferredDate() {
    const input = $('newDateInput');
    const dateStr = input.value.trim();
    if (!dateStr) return;
    const result = await preferenceManager.addPreferredDate(dateStr);
    if (result.success) {
      input.value = '';
      await renderAll();
    } else {
      alert(result.error || 'Failed to add date.');
    }
  }

  async function addPreferredSlot() {
    const input = $('newSlotInput');
    const slot = input.value.trim();
    if (!slot) return;
    const result = await preferenceManager.addPreferredSlot(slot);
    if (result.success) {
      input.value = '';
      await renderAll();
    } else {
      alert(result.error || 'Failed to add time slot.');
    }
  }

  async function removePreferredDate(id) {
    const result = await preferenceManager.removePreferredDate(id);
    if (result.success) await renderAll();
    else alert(result.error || 'Failed to remove date.');
  }

  async function removePreferredSlot(id) {
    const result = await preferenceManager.removePreferredSlot(id);
    if (result.success) await renderAll();
    else alert(result.error || 'Failed to remove time slot.');
  }

  async function movePreferredDate(id, direction) {
    const dates = (appState.preferences.preferredDates || []).slice().sort((a, b) => a.priority - b.priority);
    const idx = dates.findIndex((d) => d.id === id);
    if (idx === -1) return;
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= dates.length) return;
    // Swap priorities
    [dates[idx], dates[targetIdx]] = [dates[targetIdx], dates[idx]];
    dates.forEach((d, i) => { d.priority = i + 1; });
    const orderedIds = dates.map((d) => d.id);
    const result = await preferenceManager.reorderPreferredDates(orderedIds);
    if (result.success) await renderAll();
  }

  async function movePreferredSlot(id, direction) {
    const slots = (appState.preferences.preferredSlots || []).slice().sort((a, b) => a.priority - b.priority);
    const idx = slots.findIndex((s) => s.id === id);
    if (idx === -1) return;
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= slots.length) return;
    [slots[idx], slots[targetIdx]] = [slots[targetIdx], slots[idx]];
    slots.forEach((s, i) => { s.priority = i + 1; });
    const orderedIds = slots.map((s) => s.id);
    const result = await preferenceManager.reorderPreferredSlots(orderedIds);
    if (result.success) await renderAll();
  }

  $('btnAddDate').addEventListener('click', addPreferredDate);
  $('newDateInput').addEventListener('keypress', (e) => { if (e.key === 'Enter') addPreferredDate(); });
  $('btnAddSlot').addEventListener('click', addPreferredSlot);
  $('newSlotInput').addEventListener('keypress', (e) => { if (e.key === 'Enter') addPreferredSlot(); });

  // ---------- Preview tab ----------
  async function renderPreviewTab() {
    const empty = $('previewEmpty');
    const card = $('previewCard');
    if (appState.preview) {
      empty.style.display = 'none';
      card.style.display = 'flex';
      const p = bookingPreview.formatPreview(appState.preview);
      $('previewStatus').textContent = p.statusLabel;
      $('previewStatus').className = `preview-status ${p.status === 'AVAILABLE' ? 'available' : p.status === 'NO_PREFERRED_AVAILABILITY' ? 'unavailable' : 'unknown'}`;
      card.className = 'preview-card ' + (p.status === 'AVAILABLE' ? 'available' : p.status === 'NO_PREFERRED_AVAILABILITY' ? 'unavailable' : '');
      $('pdDate').textContent = p.dateDisplay;
      $('pdSlot').textContent = p.slotDisplay;
      $('pdDatePriority').textContent = p.datePriority != null ? p.datePriority : '—';
      $('pdSlotPriority').textContent = p.slotPriority != null ? p.slotPriority : '—';
      $('pdPilgrims').textContent = p.pilgrimNames;
      $('pdCount').textContent = p.pilgrimCount;
      $('pdValidation').textContent = p.validation.isValid ? 'Valid — ready for manual confirmation' : 'Incomplete';
      $('pdValidation').className = 'pd-value ' + (p.validation.isValid ? 'ok-status' : '');
      $('btnConfirmPreview').disabled = !p.validation.isValid;
    } else {
      empty.style.display = 'block';
      card.style.display = 'none';
    }
  }

  async function runEngine() {
    const { preferences, selectedProfileIds } = appState;
    const dates = (preferences.preferredDates || []).slice().sort((a, b) => a.priority - b.priority);
    const slots = (preferences.preferredSlots || []).slice().sort((a, b) => a.priority - b.priority);

    if (dates.length === 0 || slots.length === 0) {
      alert('Please add at least one preferred date and one preferred time slot before running the engine.');
      showTab('preferences');
      return;
    }

    // Validate selection
    const selValidation = await selectionManager.validateSelection();
    if (!selValidation.valid) {
      alert('Selection validation failed:\n' + selValidation.errors.join('\n'));
      showTab('pilgrims');
      return;
    }

    // Transition workflow to checking
    await workflowManager.transition('CHECKING_DATE', { currentDate: dates[0].date, currentSlot: null, lastResult: null });
    await persistWorkflow();

    // Use mock adapter to get availability
    const adapter = new MockAdapter();
    await adapter.detectBookingPage();
    const availabilityRaw = await adapter.getAvailableDates();

    // Build availability map
    const availabilityMap = {};
    for (const entry of availabilityRaw) {
      availabilityMap[entry.date] = entry.slots;
    }

    // Run engine
    const result = priorityEngine.findBestBooking(dates, slots, availabilityMap);

    // Update workflow
    if (result.status === 'AVAILABLE') {
      await workflowManager.transition('OPTION_FOUND', {
        currentDate: result.date,
        currentSlot: result.slot,
        lastResult: `AVAILABLE: ${result.date} ${result.slot}`
      });
    } else {
      await workflowManager.transition('NO_AVAILABILITY', {
        currentDate: null,
        currentSlot: null,
        lastResult: 'NO_PREFERRED_AVAILABILITY'
      });
    }
    await persistWorkflow();

    // Build preview
    const selectedProfiles = await selectionManager.getSelectedProfiles();
    const preview = bookingPreview.buildPreview(result, selectedProfiles);
    appState.preview = preview;
    await renderPreviewTab();
    await renderDashboardTab();

    logger.info('Engine result', result);
  }

  async function confirmPreview() {
    if (!appState.preview || appState.preview.status !== 'AVAILABLE') {
      alert('No available option to confirm.');
      return;
    }
    const selValidation = await selectionManager.validateSelection();
    if (!selValidation.valid) {
      alert('Selection validation failed:\n' + selValidation.errors.join('\n'));
      return;
    }

    const confirmed = confirm(
      `Confirm booking details?\n\n` +
      `Date: ${appState.preview.date}\n` +
      `Time Slot: ${appState.preview.slot}\n` +
      `Pilgrims: ${appState.preview.pilgrimCount}\n\n` +
      `Note: Final submission and payment are manual on the TTD website.`
    );
    if (!confirmed) return;

    // Simulate adapter fill + verify
    const adapter = new MockAdapter();
    await adapter.detectBookingPage();
    for (const p of appState.preview.selectedPilgrims) {
      // Rehydrate full profile (with decrypted id number already done by storageManager)
      const full = await storageManager.getProfileById(p.id);
      await adapter.fillPilgrimDetails(full);
    }
    const verified = await adapter.verifySelection();

    await workflowManager.transition('AWAITING_CONFIRMATION', {
      lastResult: 'User confirmed preview'
    });
    await persistWorkflow();

    if (verified) {
      await workflowManager.transition('COMPLETED', { lastResult: 'Booking assistance completed (manual submission pending)' });
      await persistWorkflow();
      alert('Booking preview confirmed. Please complete submission and payment manually on the TTD website.');
    } else {
      await workflowManager.transition('ERROR', { lastResult: 'Verification failed' });
      await persistWorkflow();
      alert('Verification failed. Please review and try again.');
    }

    await renderAll();
  }

  $('btnRunEngine').addEventListener('click', runEngine);
  $('btnConfirmPreview').addEventListener('click', confirmPreview);

  async function persistWorkflow() {
    try {
      await workflowManager.persist(storageManager.saveWorkflowState);
    } catch (err) {
      logger.error('persistWorkflow error', err);
    }
  }

  // ---------- Dashboard tab actions ----------
  $('dashBtnOpenPopup').addEventListener('click', () => {
    // Popup opens on extension icon; here just focus via opening a tab is not applicable.
    alert('The popup opens when you click the extension icon in the Chrome toolbar.');
  });
  $('dashBtnMockBooking').addEventListener('click', () => {
    const url = chrome.runtime.getURL('../mock/mockBooking.html');
    chrome.tabs.create({ url });
  });
  $('dashBtnResetWorkflow').addEventListener('click', async () => {
    if (confirm('Reset the workflow state to Idle?')) {
      await workflowManager.reset();
      await persistWorkflow();
      appState.preview = null;
      await renderAll();
    }
  });

  // ---------- Clear all data ----------
  $('btnClearAll').addEventListener('click', async () => {
    if (!confirm('Clear ALL data (profiles, preferences, workflow)? This cannot be undone.')) return;
    try {
      await storageManager.clearAllData();
      appState.preview = null;
      appState.passphraseSet = false;
      storageManager.clearPassphrase();
      await renderAll();
      alert('All data cleared.');
    } catch (err) {
      logger.error('clearAll error', err);
      alert('Failed to clear data.');
    }
  });

  // ---------- Refresh ----------
  $('btnRefresh').addEventListener('click', () => renderAll());

  // ---------- Boot ----------
  (async function boot() {
    try {
      // Check if any data exists; if not, prompt for passphrase on first launch
      const existing = await storageManager.readAll();
      const hasData = existing.profiles.length > 0 ||
        (existing.preferences.preferredDates && existing.preferences.preferredDates.length > 0) ||
        (existing.preferences.preferredSlots && existing.preferences.preferredSlots.length > 0);

      await renderAll();

      if (!hasData && !appState.passphraseSet) {
        // Small delay so UI renders first
        setTimeout(showPassphraseModal, 300);
      }
    } catch (err) {
      logger.error('boot error', err);
      await renderAll();
    }
  })();

})();
