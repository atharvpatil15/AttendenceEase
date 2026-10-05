import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePercentage,
  getAttendanceStatus,
  generateWarningMessage,
  DEFAULT_THRESHOLD
} from '../utils/attendanceCalculator.js';

test('MATH-01: Zero Lectures Conducted guardrail (Division by Zero check)', () => {
  assert.equal(calculatePercentage(0, 0), 0.0);
  assert.equal(calculatePercentage(0, null), 0.0);
  assert.equal(calculatePercentage(0, undefined), 0.0);
  assert.equal(calculatePercentage(0, -5), 0.0);

  // When delivered is 0, status is SAFE / NO_DATA compliant
  assert.equal(getAttendanceStatus(0.0, DEFAULT_THRESHOLD, 0), 'SAFE');
  assert.equal(Number.isNaN(calculatePercentage(0, 0)), false);
});

test('MATH-02: Perfect Attendance calculation (100.0% SAFE)', () => {
  assert.equal(calculatePercentage(26, 26), 100.0);
  assert.equal(calculatePercentage(4, 4), 100.0);
  assert.equal(calculatePercentage(1, 1), 100.0);
  assert.equal(getAttendanceStatus(100.0, DEFAULT_THRESHOLD, 26), 'SAFE');
});

test('MATH-03: Exact 75.0% Threshold Boundary (Strictly SAFE)', () => {
  // 15 out of 20 = 75.0%
  const pct1 = calculatePercentage(15, 20);
  assert.equal(pct1, 75.0);
  assert.equal(getAttendanceStatus(pct1, DEFAULT_THRESHOLD, 20), 'SAFE');

  // 3 out of 4 = 75.0%
  const pct2 = calculatePercentage(3, 4);
  assert.equal(pct2, 75.0);
  assert.equal(getAttendanceStatus(pct2, DEFAULT_THRESHOLD, 4), 'SAFE');

  // 75 out of 100 = 75.0%
  const pct3 = calculatePercentage(75, 100);
  assert.equal(pct3, 75.0);
  assert.equal(getAttendanceStatus(pct3, DEFAULT_THRESHOLD, 100), 'SAFE');
});

test('MATH-04: Just Below 75.0% Threshold (Strictly DEFAULTER)', () => {
  // 149 out of 200 = 74.5%
  const pct1 = calculatePercentage(149, 200);
  assert.equal(pct1, 74.5);
  assert.equal(getAttendanceStatus(pct1, DEFAULT_THRESHOLD, 200), 'DEFAULTER');

  // 749 out of 1000 = 74.9%
  const pct2 = calculatePercentage(749, 1000);
  assert.equal(pct2, 74.9);
  assert.equal(getAttendanceStatus(pct2, DEFAULT_THRESHOLD, 1000), 'DEFAULTER');

  // Boundary 74.99% -> rounds to 75.0% or direct test
  assert.equal(getAttendanceStatus(74.9, DEFAULT_THRESHOLD, 100), 'DEFAULTER');
});

test('MATH-05: One Decimal Rounding Up (88.4615...% -> 88.5%)', () => {
  // 23 / 26 = 0.88461538... -> 88.5%
  const pct = calculatePercentage(23, 26);
  assert.equal(pct, 88.5);
  assert.equal(getAttendanceStatus(pct, DEFAULT_THRESHOLD, 26), 'SAFE');
});

test('MATH-06: One Decimal Rounding Down (70.8333...% -> 70.8%)', () => {
  // 17 / 24 = 0.70833333... -> 70.8%
  const pct = calculatePercentage(17, 24);
  assert.equal(pct, 70.8);
  assert.equal(getAttendanceStatus(pct, DEFAULT_THRESHOLD, 24), 'DEFAULTER');
});

test('MATH-07: Zero Attendance out of positive lectures (0.0% DEFAULTER)', () => {
  const pct = calculatePercentage(0, 10);
  assert.equal(pct, 0.0);
  assert.equal(getAttendanceStatus(pct, DEFAULT_THRESHOLD, 10), 'DEFAULTER');
});

test('Threshold Flexibility: Custom thresholds (e.g. 80.0% or 60.0%)', () => {
  // At 80.0% threshold: 80.0% is SAFE, 79.9% is DEFAULTER
  assert.equal(getAttendanceStatus(80.0, 80.0, 10), 'SAFE');
  assert.equal(getAttendanceStatus(79.9, 80.0, 10), 'DEFAULTER');

  // At 60.0% threshold: 60.0% is SAFE, 59.9% is DEFAULTER
  assert.equal(getAttendanceStatus(60.0, 60.0, 10), 'SAFE');
  assert.equal(getAttendanceStatus(59.9, 60.0, 10), 'DEFAULTER');
});

test('Warning Message Generation formatting', () => {
  const msg1 = generateWarningMessage(70.8, 75.0);
  assert.equal(msg1, 'Attendance 70.8% is strictly below the mandatory 75% threshold.');

  const msg2 = generateWarningMessage(50, 75);
  assert.equal(msg2, 'Attendance 50.0% is strictly below the mandatory 75% threshold.');
});
