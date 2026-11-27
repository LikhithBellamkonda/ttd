# TTD Booking Assistant – Chrome Extension

**Version:** 1.1  
**Platform:** Google Chrome  
**Extension Standard:** Manifest V3  
**Tech:** JavaScript, HTML, CSS, Chrome Extension APIs  
**Backend:** None (client-side only)

---

## 📖 Overview

TTD Booking Assistant is a Chrome extension that simplifies the repetitive parts of TTD darshan ticket booking.

Users can:
- Save and manage multiple pilgrim profiles (name, age, gender, ID proof, mobile).
- Configure preferred booking dates and darshan time slots with priority ordering.
- Select one or multiple pilgrims for a booking.
- Run a **date-first priority engine** against availability data to find the best matching date + slot combination.
- Review a booking preview before proceeding (final submission & payment remain manual).

The extension is designed in two parts per the Product Requirements Document (PRD):

| Part | Scope | Status |
|------|-------|--------|
| **Part A** | Independent extension features (profiles, preferences, priority engine, storage, preview) — no TTD website interaction | ✅ Implemented |
| **Part B** | TTD frontend integration (page detection, calendar, autofill, etc.) | 🔜 Placeholder adapter only |

No guessed TTD DOM selectors, assumed HTML structures, or speculative API integrations are included. The actual TTD website integration is isolated behind a `BookingAdapter` interface so it can be added later without redesigning the application.

---

## 🗂️ Project Structure

```text
ttd-booking-assistant/
├── manifest.json              # Manifest V3 extension manifest
│
├── popup/                     # Chrome extension popup (compact dashboard)
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
│
├── dashboard/                 # Full management UI
│   ├── dashboard.html         # Dashboard / Pilgrims / Preferences / Preview tabs
│   ├── dashboard.css
│   └── dashboard.js
│
├── modules/                   # Core business logic (DOM-independent)
│   ├── profileManager.js      # Pilgrim profile CRUD, search, selection, masking
│   ├── preferenceManager.js   # Preferred dates & time-slots with priority ordering
│   ├── priorityEngine.js      # Date-first priority evaluation algorithm
│   ├── selectionManager.js    # Multi-pilgrim selection, configurable max
│   ├── workflowManager.js     # 10-state booking workflow state machine
│   └── bookingPreview.js      # Booking preview & validation
│
├── storage/                   # Local storage & encryption
│   ├── storageManager.js      # chrome.storage.local CRUD
│   └── encryption.js          # AES-GCM + PBKDF2 (session-only passphrase)
│
├── adapters/                  # Website integration boundary
│   └── bookingAdapter.js      # Generic adapter interface + MockAdapter (Part A)
│
├── mock/                      # Local mock booking page for demonstration
│   ├── mockBooking.html
│   ├── mockBooking.js
│   └── mockAvailability.json
│
├── utils/                     # Helpers
│   ├── validators.js          # Input validation (no sensitive logging)
│   ├── dateUtils.js           # Date formatting & comparison
│   └── logger.js              # Safe logger (no sensitive data)
│
└── assets/icons/              # Extension icons (16, 48, 128 px)
```

---

## 🚀 Installation & Usage

### Load the extension (developer mode)

1. Open Chrome and navigate to `chrome://extensions/`.
2. Enable **Developer mode** (toggle in the top-right).
3. Click **Load unpacked**.
4. Select the `ttd-booking-assistant` folder (this repository root).
5. The **TTD Booking Assistant** icon appears in the Chrome toolbar.

### Demo workflow (Part A)

1. Click the extension icon → **Open Dashboard**.
2. (Optional) Set an encryption passphrase to protect ID proof numbers.
3. **Pilgrims tab:** Add one or more pilgrim profiles.
4. **Preferences tab:** Add preferred dates and time slots in priority order.
5. Select the pilgrims who will participate in the booking.
6. **Booking Preview tab:** Click **Run Priority Engine** to evaluate against mock availability.
7. Review the best matching date + slot and confirm. Final booking submission & payment remain manual on the TTD website.

### Mock booking page

A local mock booking page (`mock/mockBooking.html`) is included to demonstrate the complete assistant panel and priority engine without needing the real TTD site. Open it via the dashboard's **Open Mock Booking Page** button.

---

## 🔐 Security & Privacy

- All data is stored locally on your device via `chrome.storage.local`.
- Nothing is sent to external servers.
- Sensitive identity numbers (ID proof) are encrypted at rest using AES-GCM with a PBKDF2-derived key from a **user-controlled passphrase held in memory only** (never persisted).
- Identity numbers are masked in the UI by default.
- No passwords, OTPs, or authentication cookies are stored.
- Only the `storage` and `tabs` permissions are requested.
- A **Clear all data** option is available.

---

## ⚙️ Architecture Notes

- **Priority engine is DOM-independent.** It receives normalized availability data from a separate adapter (`findBestBooking(preferredDates, preferredSlots, availabilityData)`), so the TTD integration (Part B) can be added later without touching the algorithm.
- **Adapter interface** (`BookingAdapter`) defines placeholder methods: `detectBookingPage`, `getAvailableDates`, `selectDate`, `getAvailableSlots`, `selectSlot`, `fillPilgrimDetails`, `verifySelection`. A `MockAdapter` provides test data for Part A.
- Vanilla JavaScript only — no frameworks or build dependencies.
- Manifest V3 compliant.

---

## 🧪 Testing

Manual acceptance criteria (MVP):
- [ ] Extension installs successfully.
- [ ] Multiple pilgrim profiles can be created, edited, and deleted.
- [ ] Multiple pilgrims can be selected / deselected.
- [ ] Preferred dates and time slots can be added and reordered.
- [ ] Preferences persist after restarting Chrome.
- [ ] Date-first priority logic returns the correct best option.
- [ ] Next-date fallback works when the top date has no available slots.
- [ ] Unknown availability is never interpreted as available.
- [ ] Booking preview displays the correct result.
- [ ] Workflow states update correctly.
- [ ] Sensitive data is encrypted and masked.
- [ ] No TTD website integration is assumed or required.

---

## 📄 License

MIT License. See `LICENSE` if present.

---

*Built per the TTD Booking Assistant PRD v1.1. Part B (actual TTD frontend integration) is specified separately after inspecting the real TTD booking frontend.*
