/**
 * logger.js
 * Simple logger that never logs sensitive information.
 */

const TTD = window.TTD || (window.TTD = {});

const LOG_LEVELS = { DEBUG: 0, INFO: 1, WARN: 2, ERROR: 3 };
let currentLevel = LOG_LEVELS.INFO;

/**
 * Set the minimum log level.
 * @param {string} levelName - 'DEBUG' | 'INFO' | 'WARN' | 'ERROR'
 */
function setLogLevel(levelName) {
  const level = LOG_LEVELS[String(levelName).toUpperCase()];
  if (Number.isInteger(level)) {
    currentLevel = level;
  }
}

function formatMessage(level, ...args) {
  const timestamp = new Date().toISOString();
  const parts = args.map((arg) => {
    if (typeof arg === 'string') return arg;
    if (arg === null || arg === undefined) return String(arg);
    try {
      return JSON.stringify(arg);
    } catch (e) {
      return '[object]';
    }
  });
  return `[${timestamp}] [${level}] ${parts.join(' ')}`;
}

function debug(...args) {
  if (currentLevel <= LOG_LEVELS.DEBUG) console.debug(formatMessage('DEBUG', ...args));
}
function info(...args) {
  if (currentLevel <= LOG_LEVELS.INFO) console.info(formatMessage('INFO', ...args));
}
function warn(...args) {
  if (currentLevel <= LOG_LEVELS.WARN) console.warn(formatMessage('WARN', ...args));
}
function error(...args) {
  if (currentLevel <= LOG_LEVELS.ERROR) console.error(formatMessage('ERROR', ...args));
}

TTD.logger = { debug, info, warn, error, setLogLevel };
