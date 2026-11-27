/**
 * mockBooking.js
 * Connects the mock booking page to the extension's priority engine,
 * demonstrating the complete Part A workflow (date-first engine + mock adapter).
 */

(function () {
  const dateInput = document.getElementById('bookingDate');
  const slotSelect = document.getElementById('bookingSlot');
  const checkBtn = document.getElementById('checkAvailabilityBtn');
  const availabilityGrid = document.getElementById('availabilityGrid');
  const availabilityHint = document.getElementById('availabilityHint');
  const fillFormBtn = document.getElementById('fillFormBtn');
  const confirmBtn = document.getElementById('confirmBookingBtn');

  // Panel elements
  const panel = document.getElementById('extension-panel');
  const panelState = document.getElementById('panelState');
  const panelDate = document.getElementById('panelDate');
  const panelSlot = document.getElementById('panelSlot');
  const panelResult = document.getElementById('panelResult');
  const panelOption = document.getElementById('panelOption');
  const panelStop = document.getElementById('panelStop');
  const panelRefresh = document.getElementById('panelRefresh');

  // Load availability data
  let availabilityData = {};
  fetch('../mock/mockAvailability.json')
    .then((r) => r.json())
    .then((data) => { availabilityData = data; renderAvailability(); })
    .catch((err) => {
      console.warn('Could not load mock availability:', err);
      availabilityData = {
        '2026-12-15': { '06:00-07:00': false, '07:00-08:00': false, '10:00-11:00': true },
        '2026-12-16': { '06:00-07:00': false, '07:00-08:00': true,  '10:00-11:00': true },
        '2026-12-17': { '06:00-07:00': true,  '07:00-08:00': true,  '10:00-11:00': true }
      };
      renderAvailability();
    });

  const TTD = window.TTD || {};
  const engine = TTD.priorityEngine;
  const adapter = new TTD.bookingAdapter.MockAdapter(availabilityData);

  // Set today's min date (tomorrow onwards)
  const today = new Date();
  today.setDate(today.getDate() + 1);
  dateInput.min = today.toISOString().split('T')[0];

  function renderAvailability() {
    availabilityGrid.innerHTML = '';
    const date = dateInput.value;
    if (!date) {
      availabilityHint.textContent = 'Select a date to see slot availability.';
      return;
    }
    const slots = availabilityData[date];
    if (!slots) {
      availabilityHint.textContent = 'No availability data for this date.';
      availabilityGrid.innerHTML = '<div class="slot unknown">No data</div>';
      return;
    }
    availabilityHint.textContent = `Availability for ${date}:`;
    for (const [slot, available] of Object.entries(slots)) {
      const el = document.createElement('div');
      el.className = 'slot ' + (available === true ? 'available' : available === false ? 'unavailable' : 'unknown');
      el.textContent = slot + (available === true ? ' ✓' : available === false ? ' ✗' : ' ?');
      availabilityGrid.appendChild(el);
    }
  }

  dateInput.addEventListener('change', renderAvailability);

  checkBtn.addEventListener('click', async () => {
    const date = dateInput.value;
    const slot = slotSelect.value;
    if (!date) {
      alert('Please select a date.');
      return;
    }
    const result = engine.evaluateDateSlot(date, slot, availabilityData);
    availabilityHint.textContent = `Slot ${slot} on ${date}: ${result.toUpperCase()}`;
    renderAvailability();
  });

  // ---------- Extension Assistant Panel Demo ----------

  // Simulated user preferences (would normally come from extension storage)
  const preferredDates = [
    { id: 'd1', date: '2026-12-15', priority: 1 },
    { id: 'd2', date: '2026-12-16', priority: 2 },
    { id: 'd3', date: '2026-12-17', priority: 3 }
  ];
  const preferredSlots = [
    { id: 's1', slot: '06:00-07:00', priority: 1 },
    { id: 's2', slot: '07:00-08:00', priority: 2 },
    { id: 's3', slot: '10:00-11:00', priority: 3 }
  ];

  let isRunning = false;

  function updatePanel(state, currentDate, currentSlot, result, option) {
    panel.classList.add('visible');
    panelState.textContent = (TTD.workflowManager && TTD.workflowManager.getStateLabel) ?
      TTD.workflowManager.getStateLabel(state) : state;
    panelState.className = 'panel-value';
    if (state === 'OPTION_FOUND') panelState.classList.add('ok');
    else if (state === 'NO_AVAILABILITY' || state === 'ERROR') panelState.classList.add('err');
    else if (state === 'CHECKING_DATE' || state === 'CHECKING_SLOT') panelState.classList.add('warn');

    panelDate.textContent = currentDate || '—';
    panelSlot.textContent = currentSlot || '—';
    panelResult.textContent = result || '—';
    panelOption.textContent = option || '—';
  }

  async function runAssistant() {
    if (isRunning) return;
    isRunning = true;

    // Detect page
    await adapter.detectBookingPage();

    // Get available dates (normalized)
    const availability = await adapter.getAvailableDates();
    // Convert to object map for engine
    const availabilityMap = {};
    for (const entry of availability) {
      availabilityMap[entry.date] = entry.slots;
    }

    // Run priority engine
    const result = engine.findBestBooking(preferredDates, preferredSlots, availabilityMap);

    if (result.status === 'AVAILABLE') {
      updatePanel('OPTION_FOUND', result.date, result.slot, result.status,
        `${result.date} at ${result.slot} (date priority ${result.datePriority}, slot priority ${result.slotPriority})`);
      panelOption.textContent += ' — Ready for manual confirmation.';
    } else {
      updatePanel('NO_AVAILABILITY', null, null, result.status, 'No preferred option found.');
    }

    isRunning = false;
  }

  panelRefresh.addEventListener('click', runAssistant);
  panelStop.addEventListener('click', () => {
    isRunning = false;
    panel.classList.remove('visible');
  });

  // Auto-run the assistant demo on load
  runAssistant();

  // Fill selected pilgrim (mock)
  fillFormBtn.addEventListener('click', async () => {
    const name = document.getElementById('pilgrimName').value;
    if (!name) { alert('Enter pilgrim name.'); return; }
    const profile = {
      fullName: name,
      age: document.getElementById('pilgrimAge').value,
      gender: document.getElementById('pilgrimGender').value,
      idProofType: document.getElementById('pilgrimIdType').value,
      idProofNumber: document.getElementById('pilgrimIdNumber').value,
      mobileNumber: document.getElementById('pilgrimMobile').value
    };
    await adapter.fillPilgrimDetails(profile);
    alert('Pilgrim details filled (mock).');
  });

  confirmBtn.addEventListener('click', () => {
    const date = dateInput.value;
    const slot = slotSelect.value;
    if (!date || !slot) { alert('Select date and slot first.'); return; }
    const verified = confirm(`Confirm booking manually?\nDate: ${date}\nSlot: ${slot}`);
    if (verified) {
      alert('Booking confirmed (mock). Payment remains manual on the real TTD site.');
    }
  });

})();
