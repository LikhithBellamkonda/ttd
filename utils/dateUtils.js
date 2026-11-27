/**
 * dateUtils.js
 * Date formatting and comparison helpers.
 */

const TTD = window.TTD || (window.TTD = {});

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function parseDate(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return date;
}

function formatDate(date) {
  if (!(date instanceof Date) || isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDateLong(date) {
  if (!(date instanceof Date) || isNaN(date.getTime())) return '';
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

function formatDateShort(date) {
  if (!(date instanceof Date) || isNaN(date.getTime())) return '';
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

function isPastDate(dateInput) {
  const date = typeof dateInput === 'string' ? parseDate(dateInput) : dateInput;
  if (!date) return true;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return date < today;
}

function compareDates(a, b) {
  const da = parseDate(a);
  const db = parseDate(b);
  if (!da || !db) return 0;
  return da - db;
}

function getDayOfWeek(dateStr) {
  const date = parseDate(dateStr);
  if (!date) return '';
  return SHORT_DAYS[date.getDay()];
}

TTD.dateUtils = {
  parseDate,
  formatDate,
  formatDateLong,
  formatDateShort,
  isPastDate,
  compareDates,
  getDayOfWeek,
  MONTHS,
  SHORT_DAYS
};
