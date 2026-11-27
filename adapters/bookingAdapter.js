/**
 * bookingAdapter.js
 * Defines the interface between the extension and a booking website.
 *
 * These methods are interface placeholders for Part B (TTD integration).
 * Do NOT implement actual TTD DOM selectors, website API calls, or
 * website-specific event handling here.
 *
 * For Part A, MockAdapter extends this base class and provides test data
 * so the complete independent workflow can be demonstrated.
 */

const TTD = window.TTD || (window.TTD = {});

class BookingAdapter {
  /**
   * Detect whether the current page is a TTD booking page.
   * @returns {Promise<boolean>}
   */
  async detectBookingPage() {
    throw new Error('detectBookingPage() not implemented.');
  }

  /**
   * Get available dates from the booking website calendar.
   * @returns {Promise<Array>} normalized availability data
   */
  async getAvailableDates() {
    throw new Error('getAvailableDates() not implemented.');
  }

  /**
   * Select a date on the booking website.
   * @param {string} date
   * @returns {Promise<boolean>}
   */
  async selectDate(date) {
    throw new Error('selectDate() not implemented.');
  }

  /**
   * Get available time slots for a date.
   * @param {string} date
   * @returns {Promise<Array>}
   */
  async getAvailableSlots(date) {
    throw new Error('getAvailableSlots() not implemented.');
  }

  /**
   * Select a time slot on the booking website.
   * @param {Object} slot
   * @returns {Promise<boolean>}
   */
  async selectSlot(slot) {
    throw new Error('selectSlot() not implemented.');
  }

  /**
   * Fill pilgrim details into the booking form.
   * @param {Object} profile
   * @returns {Promise<boolean>}
   */
  async fillPilgrimDetails(profile) {
    throw new Error('fillPilgrimDetails() not implemented.');
  }

  /**
   * Verify the selected date, slot, and pilgrim details on the website.
   * @returns {Promise<boolean>}
   */
  async verifySelection() {
    throw new Error('verifySelection() not implemented.');
  }
}

/**
 * MockAdapter - Part A implementation.
 * Simulates a booking website with configurable availability data.
 * Used to demonstrate the complete workflow without the real TTD site.
 */
class MockAdapter extends BookingAdapter {
  constructor(availabilityData = null) {
    super();
    this._availabilityData = availabilityData || {
      '2026-12-15': { '06:00-07:00': false, '07:00-08:00': false, '10:00-11:00': true },
      '2026-12-16': { '06:00-07:00': false, '07:00-08:00': true,  '10:00-11:00': true },
      '2026-12-17': { '06:00-07:00': true,  '07:00-08:00': true,  '10:00-11:00': true }
    };
    this._delayMs = 300; // simulate network delay
    this._detected = false;
  }

  /**
   * Set simulated availability data.
   * @param {Object} data
   */
  setAvailability(data) {
    this._availabilityData = data || {};
  }

  /**
   * Set simulated network delay (ms).
   * @param {number} ms
   */
  setDelay(ms) {
    this._delayMs = Math.max(0, Number(ms) || 0);
  }

  async _delay() {
    if (this._delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this._delayMs));
    }
  }

  async detectBookingPage() {
    await this._delay();
    // In mock mode, always "detected"
    this._detected = true;
    return true;
  }

  async getAvailableDates() {
    await this._delay();
    if (!this._detected) return [];
    // Return normalized availability shape: array of { date, slots: {...} }
    return Object.keys(this._availabilityData).map((date) => ({
      date,
      slots: this._availabilityData[date]
    }));
  }

  async selectDate(date) {
    await this._delay();
    return !!this._availabilityData[date];
  }

  async getAvailableSlots(date) {
    await this._delay();
    const slots = this._availabilityData[date];
    if (!slots) return [];
    return Object.entries(slots).map(([slot, available]) => ({ slot, available }));
  }

  async selectSlot(slot) {
    await this._delay();
    return true;
  }

  async fillPilgrimDetails(profile) {
    await this._delay();
    // Simulate form fill (never persists sensitive data outside extension)
    return true;
  }

  async verifySelection() {
    await this._delay();
    return true;
  }
}

TTD.bookingAdapter = {
  BookingAdapter,
  MockAdapter
};
