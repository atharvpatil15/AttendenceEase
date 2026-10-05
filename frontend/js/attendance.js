/**
 * AttendEase — Daily Attendance Marking Module
 * Implements 1-click batch marking, touch-friendly P/A toggles, live search, and atomic saving.
 */

import api from './api.js';
import {
  renderNavigation,
  showToast,
  escapeHtml
} from './ui.js';

// Application State
let selectedCourseId = '';
let selectedDate = '';
let studentRoster = []; // Array of { roll_no, full_name, semester, batch_id, status }
let isSessionSaved = false;
let isDirty = false;

// DOM Elements
const courseSelect = document.getElementById('courseSelect');
const attendanceDatePicker = document.getElementById('attendanceDatePicker');
const sessionStatusText = document.getElementById('sessionStatusText');
const sessionStatusPill = document.getElementById('sessionStatusPill');
const sessionNoticeBanner = document.getElementById('sessionNoticeBanner');
const sessionNoticeText = document.getElementById('sessionNoticeText');

const btnMarkAllPresent = document.getElementById('btnMarkAllPresent');
const btnMarkAllAbsent = document.getElementById('btnMarkAllAbsent');
const studentSearchInput = document.getElementById('studentSearchInput');
const attendanceTableBody = document.getElementById('attendanceTableBody');

const tallyTotal = document.getElementById('tallyTotal');
const tallyPresent = document.getElementById('tallyPresent');
const tallyAbsent = document.getElementById('tallyAbsent');
const saveStateBadge = document.getElementById('saveStateBadge');
const btnSaveAttendance = document.getElementById('btnSaveAttendance');
const saveBtnText = document.getElementById('saveBtnText');
const saveBtnIcon = document.getElementById('saveBtnIcon');

/**
 * Initialize Attendance Module
 */
document.addEventListener('DOMContentLoaded', () => {
  renderNavigation('attendance');
  initDefaults();
  attachEventListeners();
  loadCourses();
});

/**
 * Set default date (Today in local timezone) and check URL parameters
 */
function initDefaults() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  selectedDate = `${year}-${month}-${day}`;
  attendanceDatePicker.value = selectedDate;

  // Check URL parameter for pre-selected course: /attendance.html?course_id=CS301
  const urlParams = new URLSearchParams(window.location.search);
  const paramCourseId = urlParams.get('course_id');
  if (paramCourseId) {
    selectedCourseId = paramCourseId.trim().toUpperCase();
  }
}

/**
 * Attach UI event listeners
 */
function attachEventListeners() {
  courseSelect.addEventListener('change', (e) => {
    selectedCourseId = e.target.value;
    loadAttendanceSession();
  });

  attendanceDatePicker.addEventListener('change', (e) => {
    selectedDate = e.target.value;
    loadAttendanceSession();
  });

  // Batch marking actions
  btnMarkAllPresent.addEventListener('click', () => markAllStudents('Present'));
  btnMarkAllAbsent.addEventListener('click', () => markAllStudents('Absent'));

  // Live filter without resetting toggle states (ATT-03)
  studentSearchInput.addEventListener('input', applyLiveSearch);

  // Delegated event listener for fast toggle switches on large rosters (O(1) binding)
  attendanceTableBody.addEventListener('click', (e) => {
    const btn = e.target.closest('.toggle-option');
    if (!btn) return;
    const roll = btn.dataset.roll;
    const status = btn.dataset.status;
    if (roll && status) {
      setStudentStatus(roll, status);
    }
  });

  // Save attendance
  btnSaveAttendance.addEventListener('click', handleSaveAttendance);
}

/**
 * Load list of courses into dropdown
 */
async function loadCourses() {
  try {
    const res = await api.courses.getAll();
    if (res.success && Array.isArray(res.data)) {
      courseSelect.innerHTML = '<option value="">-- Choose Course --</option>';
      res.data.forEach((c) => {
        const opt = document.createElement('option');
        opt.value = c.course_id;
        opt.textContent = `${c.course_id} — ${c.course_name}`;
        if (selectedCourseId && c.course_id === selectedCourseId) {
          opt.selected = true;
        }
        courseSelect.appendChild(opt);
      });

      // If pre-selected via URL, load attendance session immediately
      if (selectedCourseId && courseSelect.value === selectedCourseId) {
        loadAttendanceSession();
      } else if (res.data.length > 0 && !selectedCourseId) {
        // Automatically default to first course
        selectedCourseId = res.data[0].course_id;
        courseSelect.value = selectedCourseId;
        loadAttendanceSession();
      }
    }
  } catch (error) {
    showToast(error.message, 'error', 'Failed to load courses');
  }
}

/**
 * Load attendance session for selected course and date
 */
async function loadAttendanceSession() {
  if (!selectedCourseId || !selectedDate) {
    attendanceTableBody.innerHTML = `
      <tr>
        <td colspan="5" class="loading-container">
          <span>Please select both a course and a date to mark attendance.</span>
        </td>
      </tr>
    `;
    return;
  }

  attendanceTableBody.innerHTML = `
    <tr>
      <td colspan="5" class="loading-container">
        <span class="spinner"></span>
        <span>Loading attendance roster for ${escapeHtml(selectedCourseId)} (${escapeHtml(selectedDate)})...</span>
      </td>
    </tr>
  `;

  try {
    const res = await api.attendance.get(selectedCourseId, selectedDate);
    if (res.success && Array.isArray(res.records)) {
      studentRoster = res.records.map((r) => ({
        roll_no: r.roll_no,
        full_name: r.full_name,
        semester: r.semester,
        batch_id: r.batch_id,
        status: r.status || 'Present'
      }));

      isSessionSaved = Boolean(res.is_saved);
      isDirty = false;

      updateSessionNoticeBanner();
      renderRoster();
      updateTallies();
    }
  } catch (error) {
    attendanceTableBody.innerHTML = `
      <tr>
        <td colspan="5" style="text-align: center; color: var(--status-danger); padding: 2.5rem;">
          ❌ Failed to load session: ${escapeHtml(error.message)}
        </td>
      </tr>
    `;
    showToast(error.message, 'error', 'Session Load Error');
  }
}

/**
 * Update notification banner indicating whether this session was previously recorded
 */
function updateSessionNoticeBanner() {
  if (isSessionSaved) {
    sessionNoticeBanner.style.display = 'flex';
    sessionNoticeBanner.style.backgroundColor = '#EFF6FF';
    sessionNoticeBanner.style.border = '1px solid #BFDBFE';
    sessionNoticeBanner.style.color = '#1E40AF';
    sessionNoticeText.innerHTML = `
      ℹ️ <strong>Previously Recorded Session:</strong> Attendance for <strong>${escapeHtml(selectedCourseId)}</strong> on <strong>${escapeHtml(selectedDate)}</strong> has already been saved. You can modify records and update.
    `;
    sessionStatusText.textContent = 'Recorded';
    sessionStatusPill.className = 'tally-pill tally-present';
    saveStateBadge.textContent = 'SAVED';
    saveStateBadge.style.backgroundColor = 'var(--status-safe-bg)';
    saveStateBadge.style.color = 'var(--status-safe-text)';
    saveBtnText.textContent = 'Update Attendance';
  } else {
    sessionNoticeBanner.style.display = 'flex';
    sessionNoticeBanner.style.backgroundColor = '#F0FDF4';
    sessionNoticeBanner.style.border = '1px solid #BBF7D0';
    sessionNoticeBanner.style.color = '#166534';
    sessionNoticeText.innerHTML = `
      📝 <strong>New Session:</strong> Ready to mark daily attendance. Single-click <strong>"Mark All Present"</strong> to initialize, then tap individual absentees.
    `;
    sessionStatusText.textContent = 'New Session';
    sessionStatusPill.className = 'tally-pill tally-total';
    saveStateBadge.textContent = 'UNSAVED';
    saveStateBadge.style.backgroundColor = 'var(--bg-subtle)';
    saveStateBadge.style.color = 'var(--text-muted)';
    saveBtnText.textContent = 'Save Attendance';
  }
}

/**
 * Render table roster with touch-friendly segmented pill switches
 */
function renderRoster() {
  const query = (studentSearchInput.value || '').trim().toLowerCase();

  const filtered = studentRoster.filter((student) => {
    return (
      !query ||
      student.roll_no.toLowerCase().includes(query) ||
      student.full_name.toLowerCase().includes(query)
    );
  });

  if (filtered.length === 0) {
    attendanceTableBody.innerHTML = `
      <tr>
        <td colspan="5">
          <div class="empty-state">
            <div class="empty-icon">🔍</div>
            <div class="empty-title">No Students Match Search</div>
            <div class="empty-description">Try a different roll number or name. Active status toggles remain preserved.</div>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  attendanceTableBody.innerHTML = filtered.map((student) => {
    const isPresent = student.status === 'Present';
    return `
      <tr data-roll="${escapeHtml(student.roll_no)}">
        <td>
          <span style="font-family: var(--font-mono); font-weight: 700; color: var(--primary);">
            ${escapeHtml(student.roll_no)}
          </span>
        </td>
        <td>
          <div style="font-weight: 600;">${escapeHtml(student.full_name)}</div>
        </td>
        <td>
          <span class="badge" style="background-color: var(--bg-subtle); color: var(--text-main);">
            Sem ${student.semester}
          </span>
        </td>
        <td>
          <span class="badge" style="background-color: var(--primary-light); color: var(--primary);">
            ${escapeHtml(student.batch_id)}
          </span>
        </td>
        <td style="text-align: center;">
          <div class="attendance-toggle-group" role="group" aria-label="Attendance status for ${escapeHtml(student.roll_no)} - ${escapeHtml(student.full_name)}">
            <button 
              type="button" 
              class="toggle-option btn-toggle-present ${isPresent ? 'active-present' : ''}" 
              data-roll="${escapeHtml(student.roll_no)}"
              data-status="Present"
              aria-pressed="${isPresent}"
              aria-label="Mark ${escapeHtml(student.roll_no)} ${escapeHtml(student.full_name)} as Present"
            >
              ✓ Present
            </button>
            <button 
              type="button" 
              class="toggle-option btn-toggle-absent ${!isPresent ? 'active-absent' : ''}" 
              data-roll="${escapeHtml(student.roll_no)}"
              data-status="Absent"
              aria-pressed="${!isPresent}"
              aria-label="Mark ${escapeHtml(student.roll_no)} ${escapeHtml(student.full_name)} as Absent"
            >
              ✕ Absent
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

/**
 * Toggle individual student status with instant visual and tally feedback
 */
function setStudentStatus(rollNo, newStatus) {
  const student = studentRoster.find((s) => s.roll_no === rollNo);
  if (!student) return;

  if (student.status === newStatus) return; // No change

  student.status = newStatus;
  markModified();

  // Instant DOM toggle without re-rendering entire table for buttery 60fps performance
  const row = attendanceTableBody.querySelector(`tr[data-roll="${rollNo}"]`);
  if (row) {
    const btnPresent = row.querySelector('.btn-toggle-present');
    const btnAbsent = row.querySelector('.btn-toggle-absent');

    if (newStatus === 'Present') {
      btnPresent.classList.add('active-present');
      btnPresent.setAttribute('aria-pressed', 'true');
      btnAbsent.classList.remove('active-absent');
      btnAbsent.setAttribute('aria-pressed', 'false');
    } else {
      btnPresent.classList.remove('active-present');
      btnPresent.setAttribute('aria-pressed', 'false');
      btnAbsent.classList.add('active-absent');
      btnAbsent.setAttribute('aria-pressed', 'true');
    }
  }

  updateTallies();
}

/**
 * Bulk Action: Set all students to Present or Absent (Task 7.3)
 */
function markAllStudents(targetStatus) {
  if (studentRoster.length === 0) return;

  studentRoster.forEach((student) => {
    student.status = targetStatus;
  });

  markModified();
  renderRoster();
  updateTallies();

  if (targetStatus === 'Present') {
    showToast(`⚡ All ${studentRoster.length} students marked Present.`, 'success', 'Bulk Marked');
  } else {
    showToast(`All ${studentRoster.length} students marked Absent.`, 'info', 'Bulk Marked');
  }
}

/**
 * Flag changes as modified/unsaved
 */
function markModified() {
  isDirty = true;
  saveStateBadge.textContent = 'CHANGES UNSAVED';
  saveStateBadge.style.backgroundColor = 'var(--status-warning-bg)';
  saveStateBadge.style.color = 'var(--status-warning-text)';
}

/**
 * Update live tallies on sticky action bar
 */
function updateTallies() {
  const total = studentRoster.length;
  let present = 0;
  let absent = 0;

  for (const s of studentRoster) {
    if (s.status === 'Present') present++;
    else absent++;
  }

  tallyTotal.textContent = total;
  tallyPresent.textContent = present;
  tallyAbsent.textContent = absent;
}

/**
 * Live search filter without affecting toggle states (ATT-03)
 */
function applyLiveSearch() {
  renderRoster();
}

/**
 * Persist bulk attendance session via POST /api/attendance (Task 7.8)
 */
async function handleSaveAttendance() {
  if (!selectedCourseId || !selectedDate) {
    showToast('Please select both a course and a date before saving.', 'warning');
    return;
  }

  if (studentRoster.length === 0) {
    showToast('No students available in the roster to save.', 'warning');
    return;
  }

  // Set loading state
  btnSaveAttendance.disabled = true;
  saveBtnIcon.innerHTML = '<span class="spinner spinner-light"></span>';
  saveBtnText.textContent = 'Saving...';

  try {
    const payloadRecords = studentRoster.map((s) => ({
      roll_no: s.roll_no,
      status: s.status
    }));

    const res = await api.attendance.save(selectedCourseId, selectedDate, payloadRecords);
    if (res.success) {
      isSessionSaved = true;
      isDirty = false;

      saveStateBadge.textContent = 'SAVED';
      saveStateBadge.style.backgroundColor = 'var(--status-safe-bg)';
      saveStateBadge.style.color = 'var(--status-safe-text)';
      saveBtnText.textContent = 'Update Attendance';
      saveBtnIcon.textContent = '✓';

      updateSessionNoticeBanner();
      showToast(res.message || 'Attendance saved successfully!', 'success', 'Saved');
    }
  } catch (error) {
    showToast(error.message || 'Failed to save attendance.', 'error', 'Save Failed');
  } finally {
    btnSaveAttendance.disabled = false;
    setTimeout(() => {
      saveBtnIcon.textContent = '💾';
    }, 1200);
  }
}
