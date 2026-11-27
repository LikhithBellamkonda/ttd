/**
 * workflowManager.js
 * Controls the booking assistance workflow states and transitions.
 * Independent of the UI.
 *
 * States:
 * IDLE, CONFIGURATION_READY, WAITING_FOR_TTD, CHECKING_DATE,
 * CHECKING_SLOT, OPTION_FOUND, AWAITING_CONFIRMATION, COMPLETED,
 * NO_AVAILABILITY, ERROR
 */

const TTD = window.TTD || (window.TTD = {});

const STATES = {
  IDLE: 'IDLE',
  CONFIGURATION_READY: 'CONFIGURATION_READY',
  WAITING_FOR_TTD: 'WAITING_FOR_TTD',
  CHECKING_DATE: 'CHECKING_DATE',
  CHECKING_SLOT: 'CHECKING_SLOT',
  OPTION_FOUND: 'OPTION_FOUND',
  AWAITING_CONFIRMATION: 'AWAITING_CONFIRMATION',
  COMPLETED: 'COMPLETED',
  NO_AVAILABILITY: 'NO_AVAILABILITY',
  ERROR: 'ERROR'
};

// Valid transitions: from -> [allowed to]
const VALID_TRANSITIONS = {
  [STATES.IDLE]: [STATES.CONFIGURATION_READY, STATES.ERROR],
  [STATES.CONFIGURATION_READY]: [STATES.WAITING_FOR_TTD, STATES.CHECKING_DATE, STATES.IDLE, STATES.ERROR],
  [STATES.WAITING_FOR_TTD]: [STATES.CONFIGURATION_READY, STATES.IDLE, STATES.ERROR],
  [STATES.CHECKING_DATE]: [STATES.CHECKING_SLOT, STATES.NO_AVAILABILITY, STATES.ERROR, STATES.IDLE],
  [STATES.CHECKING_SLOT]: [STATES.OPTION_FOUND, STATES.CHECKING_DATE, STATES.NO_AVAILABILITY, STATES.ERROR, STATES.IDLE],
  [STATES.OPTION_FOUND]: [STATES.AWAITING_CONFIRMATION, STATES.CHECKING_SLOT, STATES.IDLE, STATES.ERROR],
  [STATES.AWAITING_CONFIRMATION]: [STATES.COMPLETED, STATES.OPTION_FOUND, STATES.IDLE, STATES.ERROR],
  [STATES.COMPLETED]: [STATES.IDLE, STATES.CONFIGURATION_READY, STATES.ERROR],
  [STATES.NO_AVAILABILITY]: [STATES.CONFIGURATION_READY, STATES.IDLE, STATES.ERROR],
  [STATES.ERROR]: [STATES.IDLE, STATES.CONFIGURATION_READY]
};

const STATE_LABELS = {
  [STATES.IDLE]: 'Idle',
  [STATES.CONFIGURATION_READY]: 'Configuration Ready',
  [STATES.WAITING_FOR_TTD]: 'Waiting for TTD Integration',
  [STATES.CHECKING_DATE]: 'Checking Date',
  [STATES.CHECKING_SLOT]: 'Checking Time Slot',
  [STATES.OPTION_FOUND]: 'Option Found',
  [STATES.AWAITING_CONFIRMATION]: 'Awaiting Confirmation',
  [STATES.COMPLETED]: 'Completed',
  [STATES.NO_AVAILABILITY]: 'No Availability',
  [STATES.ERROR]: 'Error'
};

let _currentState = STATES.IDLE;
let _context = {}; // extra context (currentDate, currentSlot, lastResult, etc.)
const _listeners = [];

/**
 * Subscribe to state changes.
 * @param {Function} listener - called with (newState, oldState, context)
 * @returns {Function} unsubscribe
 */
function subscribe(listener) {
  _listeners.push(listener);
  return () => {
    const idx = _listeners.indexOf(listener);
    if (idx !== -1) _listeners.splice(idx, 1);
  };
}

/**
 * Get current state.
 * @returns {string}
 */
function getState() {
  return _currentState;
}

/**
 * Get human-readable label for a state.
 * @param {string} state
 * @returns {string}
 */
function getStateLabel(state) {
  return STATE_LABELS[state] || state;
}

/**
 * Get current context.
 * @returns {Object}
 */
function getContext() {
  return { ..._context };
}

/**
 * Check whether a transition is valid.
 * @param {string} from
 * @param {string} to
 * @returns {boolean}
 */
function isValidTransition(from, to) {
  const allowed = VALID_TRANSITIONS[from];
  return Array.isArray(allowed) && allowed.includes(to);
}

/**
 * Transition to a new state.
 * @param {string} newState
 * @param {Object} contextUpdate
 * @returns {Object} { success, state, context, error? }
 */
function transition(newState, contextUpdate = {}) {
  if (!Object.values(STATES).includes(newState)) {
    const result = { success: false, state: _currentState, context: _context, error: `Invalid state: ${newState}` };
    notify(_currentState, _currentState, _context);
    return result;
  }

  if (!isValidTransition(_currentState, newState)) {
    const result = {
      success: false,
      state: _currentState,
      context: _context,
      error: `Invalid transition from ${_currentState} to ${newState}`
    };
    notify(_currentState, _currentState, _context);
    return result;
  }

  const oldState = _currentState;
  _currentState = newState;
  _context = { ..._context, ...contextUpdate };

  const result = { success: true, state: _currentState, context: { ..._context } };
  notify(oldState, _currentState, _context);
  return result;
}

/**
 * Set context without changing state.
 * @param {Object} contextUpdate
 */
function setContext(contextUpdate) {
  _context = { ..._context, ...contextUpdate };
  // Notify listeners of context change with same state
  notify(_currentState, _currentState, _context);
}

/**
 * Reset to IDLE.
 * @returns {Object}
 */
function reset() {
  return transition(STATES.IDLE, {});
}

/**
 * Notify all listeners.
 * @param {string} oldState
 * @param {string} newState
 * @param {Object} context
 */
function notify(oldState, newState, context) {
  for (const listener of _listeners) {
    try {
      listener(newState, oldState, { ...context });
    } catch (e) {
      // Listener errors should not break the state machine
      console.warn('Workflow listener error:', e);
    }
  }
}

/**
 * Persist state to storage (caller invokes after transition).
 * @param {import('../storage/storageManager').saveWorkflowState} saveWorkflowState
 * @returns {Promise<void>}
 */
async function persist(saveWorkflowState) {
  await saveWorkflowState({
    currentState: _currentState,
    currentDate: _context.currentDate || null,
    currentSlot: _context.currentSlot || null,
    lastResult: _context.lastResult || null,
    updatedAt: new Date().toISOString()
  });
}

TTD.workflowManager = {
  STATES,
  STATE_LABELS,
  subscribe,
  getState,
  getStateLabel,
  getContext,
  setContext,
  transition,
  isValidTransition,
  reset,
  persist
};
