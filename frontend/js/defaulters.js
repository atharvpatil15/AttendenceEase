/**
 * AttendEase — Defaulter Detection & Warning Notice Module
 * Implements strict 75% threshold rule auditing, notice generation, and printable reports.
 */

import api from './api.js';
import {
  renderNavigation,
  showToast,
  openModal,
  initModals,
  formatPercentage,
  escapeHtml
} from './ui.js';

// Application State
let allDefaulters = [];
let currentThreshold = 75.0;

// DOM Elements
const courseFilter = document.getElementById('courseFilter');
const thresholdSelect = document.getElementById('thresholdSelect');
const defaulterSearchInput = document.getElementById('defaulterSearchInput');
const defaulterCountBadge = document.getElementById('defaulterCountBadge');
const defaultersTableBody = document.getElementById('defaultersTableBody');
const ruleThresholdText = document.getElementById('ruleThresholdText');
const btnPrintReport = document.getElementById('btnPrintReport');

// Notice Modal Elements
const noticeStudentName = document.getElementById('noticeStudentName');
const noticeRollNo = document.getElementById('noticeRollNo');
const noticeCourseName = document.getElementById('noticeCourseName');
const noticeLecturesTally = document.getElementById('noticeLecturesTally');
const noticePercentage = document.getElementById('noticePercentage');
const noticeThresholdText = document.getElementById('noticeThresholdText');
const btnPrintSingleNotice = document.getElementById('btnPrintSingleNotice');

/**
 * Initialize Module
 */
document.addEventListener('DOMContentLoaded', () => {
  renderNavigation('defaulters');
  initModals();
  attachEventListeners();
  loadCourses();
  loadDefaulters();
});

/**
 * Attach UI event listeners
 */
function attachEventListeners() {
  courseFilter.addEventListener('change', () => loadDefaulters());

  thresholdSelect.addEventListener('change', (e) => {
    currentThreshold = parseFloat(e.target.value) || 75.0;
    ruleThresholdText.textContent = `${currentThreshold.toFixed(1)}%`;
    noticeThresholdText.textContent = `${currentThreshold.toFixed(1)}%`;
    loadDefaulters();
  });

  defaulterSearchInput.addEventListener('input', applySearchFilter);

  btnPrintReport.addEventListener('click', () => {
    window.print();
  });

  btnPrintSingleNotice.addEventListener('click', () => {
    window.print();
  });

  // Delegated event listener for viewing official warning notices
  defaultersTableBody.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn-view-notice');
    if (!btn) return;
    const roll = btn.dataset.roll;
    const defaulter = allDefaulters.find((d) => d.roll_no === roll);
    if (defaulter) {
      openNoticeModal(defaulter);
    }
  });
}

/**
 * Load courses into course filter dropdown
 */
async function loadCourses() {
  try {
    const res = await api.courses.getAll();
    if (res.success && Array.isArray(res.data)) {
      courseFilter.innerHTML = '<option value="">All Courses Combined</option>';
      res.data.forEach((c) => {
        const opt = document.createElement('option');
        opt.value = c.course_id;
        opt.textContent = `${c.course_id} — ${c.course_name}`;
        courseFilter.appendChild(opt);
      });
    }
  } catch (error) {
    showToast(error.message, 'error', 'Course Dropdown Error');
  }
}

/**
 * Fetch and audit defaulters from REST API
 */
async function loadDefaulters() {
  const selectedCourse = courseFilter.value || '';

  defaultersTableBody.innerHTML = `
    <tr>
      <td colspan="7" class="loading-container">
        <span class="spinner"></span>
        <span>Auditing attendance records for defaulters (&lt; ${currentThreshold.toFixed(1)}%)...</span>
      </td>
    </tr>
  `;

  try {
    const res = await api.analytics.getDefaulters(selectedCourse, currentThreshold);
    if (res.success && Array.isArray(res.defaulters)) {
      allDefaulters = res.defaulters;
      applySearchFilter();
    }
  } catch (error) {
    defaultersTableBody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; color: var(--status-danger); padding: 2.5rem;">
          ❌ Failed to audit defaulters: ${escapeHtml(error.message)}
        </td>
      </tr>
    `;
    showToast(error.message, 'error', 'Defaulters Audit Error');
  }
}

/**
 * Filter defaulters table in real-time by search query
 */
function applySearchFilter() {
  const query = (defaulterSearchInput.value || '').trim().toLowerCase();

  const filtered = allDefaulters.filter((d) => {
    return (
      !query ||
      d.roll_no.toLowerCase().includes(query) ||
      d.full_name.toLowerCase().includes(query) ||
      d.course_id.toLowerCase().includes(query) ||
      d.course_name.toLowerCase().includes(query)
    );
  });

  renderTable(filtered);
}

/**
 * Render defaulters into table
 */
function renderTable(defaulters) {
  defaulterCountBadge.textContent = `${defaulters.length} ${defaulters.length === 1 ? 'Student' : 'Students'}`;

  if (defaulters.length === 0) {
    defaultersTableBody.innerHTML = `
      <tr>
        <td colspan="7">
          <div class="empty-state">
            <div class="empty-icon">🎉</div>
            <div class="empty-title">No Defaulters Found!</div>
            <div class="empty-description">
              All enrolled students in this selection have maintained attendance at or above <strong>${currentThreshold.toFixed(1)}%</strong>.
            </div>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  defaultersTableBody.innerHTML = defaulters.map((d, index) => {
    return `
      <tr>
        <td>
          <span style="font-family: var(--font-mono); font-weight: 700; color: var(--status-danger);">
            ${escapeHtml(d.roll_no)}
          </span>
        </td>
        <td>
          <div style="font-weight: 600;">${escapeHtml(d.full_name)}</div>
        </td>
        <td>
          <div>
            <strong>${escapeHtml(d.course_id)}</strong>
            <span style="color: var(--text-muted); font-size: 0.8125rem;">— ${escapeHtml(d.course_name)}</span>
          </div>
        </td>
        <td style="text-align: center;">
          <span style="font-weight: 600;">${d.lectures_attended}</span>
          <span style="color: var(--text-muted);">/ ${d.lectures_conducted} sessions</span>
        </td>
        <td style="text-align: center;">
          <span class="badge badge-defaulter" style="font-size: 0.8125rem;">
            <span class="badge-dot"></span>
            ${formatPercentage(d.percentage)}
          </span>
        </td>
        <td style="text-align: center;">
          <span class="badge badge-warning" style="font-size: 0.7rem;">
            NOTICE REQ.
          </span>
        </td>
        <td style="text-align: right;">
          <button 
            class="btn btn-sm btn-secondary btn-view-notice"
            data-roll="${escapeHtml(d.roll_no)}"
            aria-label="View official warning notice for ${escapeHtml(d.roll_no)}"
          >
            📄 View Notice
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

/**
 * Open Official Warning Notice Dialog for a student
 */
function openNoticeModal(defaulter) {
  if (!defaulter) return;

  noticeStudentName.textContent = defaulter.full_name;
  noticeRollNo.textContent = defaulter.roll_no;
  noticeCourseName.textContent = `${defaulter.course_id} — ${defaulter.course_name}`;
  noticeLecturesTally.textContent = `${defaulter.lectures_attended} Attended of ${defaulter.lectures_conducted} Conducted`;
  noticePercentage.textContent = formatPercentage(defaulter.percentage);
  noticeThresholdText.textContent = `${currentThreshold.toFixed(1)}%`;

  openModal('noticeModal');
}
