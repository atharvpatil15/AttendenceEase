/**
 * AttendEase — Attendance Calculation & Threshold Engine
 * Implements strict business logic and edge-case handling for attendance computations.
 */

export const DEFAULT_THRESHOLD = 75.0;

/**
 * Calculates attendance percentage strictly rounded to 1 decimal place.
 * Safely guards against division by zero (Delivered == 0).
 * 
 * @param {number} attended - Total classes attended
 * @param {number} delivered - Total classes conducted/delivered
 * @returns {number} Percentage rounded to 1 decimal place (e.g. 75.0, 88.5)
 */
export function calculatePercentage(attended, delivered) {
  if (!delivered || delivered <= 0) {
    return 0.0;
  }
  const safeAttended = Math.max(0, attended || 0);
  const raw = (safeAttended / delivered) * 100;
  return Number((Math.round(raw * 10) / 10).toFixed(1));
}

/**
 * Determines attendance status (SAFE vs DEFAULTER) based on strict threshold rule:
 * - Attendance >= threshold (75.0%) -> SAFE
 * - Attendance < threshold (75.0%)  -> DEFAULTER
 * 
 * @param {number} percentage - Pre-calculated percentage (0.0 - 100.0)
 * @param {number} [threshold=75.0] - Custom threshold (defaults to 75.0)
 * @param {number} [delivered=1] - Total lectures delivered (if 0, marked SAFE/compliant)
 * @returns {'SAFE'|'DEFAULTER'}
 */
export function getAttendanceStatus(percentage, threshold = DEFAULT_THRESHOLD, delivered = 1) {
  if (delivered === 0) {
    return 'SAFE';
  }
  return percentage >= threshold ? 'SAFE' : 'DEFAULTER';
}

/**
 * Generates warning notice text for a defaulter.
 * 
 * @param {number} percentage 
 * @param {number} [threshold=75.0]
 * @returns {string}
 */
export function generateWarningMessage(percentage, threshold = DEFAULT_THRESHOLD) {
  return `Attendance ${percentage.toFixed(1)}% is strictly below the mandatory ${threshold}% threshold.`;
}

export default {
  DEFAULT_THRESHOLD,
  calculatePercentage,
  getAttendanceStatus,
  generateWarningMessage
};
