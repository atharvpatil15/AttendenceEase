/**
 * AttendEase — Departmental Reports & CSV Analytics Module
 * Handles tabbed reports (student-wise & course-wise), defaulter filters, and client-side CSV exports.
 */

import api from './api.js';
import {
  renderNavigation,
  showToast,
  formatPercentage,
  getStatusBadge,
  escapeHtml
} from './ui.js';

// Application State
let activeTab = 'student'; // 'student' or 'course'
let allStudentReports = [];
let allCourseReports = [];

// DOM Elements - Tabs
const tabStudentBtn = document.getElementById('tabStudentBtn');
const tabCourseBtn = document.getElementById('tabCourseBtn');
const tabStudentPanel = document.getElementById('tabStudentPanel');
const tabCoursePanel = document.getElementById('tabCoursePanel');

// DOM Elements - Student Report
const studentReportCourseFilter = document.getElementById('studentReportCourseFilter');
const studentReportSearchInput = document.getElementById('studentReportSearchInput');
const chkDefaultersOnly = document.getElementById('chkDefaultersOnly');
const studentReportTableBody = document.getElementById('studentReportTableBody');
const studentReportTallyText = document.getElementById('studentReportTallyText');

// DOM Elements - Course Report
const courseReportSearchInput = document.getElementById('courseReportSearchInput');
const courseReportTableBody = document.getElementById('courseReportTableBody');
const courseReportTallyText = document.getElementById('courseReportTallyText');

// DOM Elements - Actions
const btnExportCsv = document.getElementById('btnExportCsv');
const btnPrintReport = document.getElementById('btnPrintReport');

/**
 * Initialize Module
 */
document.addEventListener('DOMContentLoaded', () => {
  renderNavigation('reports');
  attachEventListeners();
  loadCoursesDropdown();
  loadStudentReport();
  loadCourseReport();
});

/**
 * Attach UI event listeners
 */
function attachEventListeners() {
  // Tab switching
  tabStudentBtn.addEventListener('click', () => switchTab('student'));
  tabCourseBtn.addEventListener('click', () => switchTab('course'));

  // Student report filters
  studentReportCourseFilter.addEventListener('change', () => loadStudentReport());
  studentReportSearchInput.addEventListener('input', applyStudentFilters);
  chkDefaultersOnly.addEventListener('change', applyStudentFilters);

  // Course report filters
  courseReportSearchInput.addEventListener('input', applyCourseFilters);

  // Actions
  btnExportCsv.addEventListener('click', handleExportCsv);
  btnPrintReport.addEventListener('click', () => window.print());
}

/**
 * Tab switcher
 */
function switchTab(tab) {
  activeTab = tab;
  if (tab === 'student') {
    tabStudentBtn.classList.add('active');
    tabCourseBtn.classList.remove('active');
    tabStudentPanel.style.display = 'block';
    tabCoursePanel.style.display = 'none';
  } else {
    tabCourseBtn.classList.add('active');
    tabStudentBtn.classList.remove('active');
    tabCoursePanel.style.display = 'block';
    tabStudentPanel.style.display = 'none';
  }
}

/**
 * Load courses into filter dropdown
 */
async function loadCoursesDropdown() {
  try {
    const res = await api.courses.getAll();
    if (res.success && Array.isArray(res.data)) {
      studentReportCourseFilter.innerHTML = '<option value="">All Courses Combined</option>';
      res.data.forEach((c) => {
        const opt = document.createElement('option');
        opt.value = c.course_id;
        opt.textContent = `${c.course_id} — ${c.course_name}`;
        studentReportCourseFilter.appendChild(opt);
      });
    }
  } catch (error) {
    showToast(error.message, 'error', 'Failed to load courses');
  }
}

/**
 * Load student-wise attendance report from REST API
 */
async function loadStudentReport() {
  const selectedCourse = studentReportCourseFilter.value || '';

  studentReportTableBody.innerHTML = `
    <tr>
      <td colspan="7" class="loading-container">
        <span class="spinner"></span>
        <span>Generating student attendance matrix...</span>
      </td>
    </tr>
  `;

  try {
    const res = await api.reports.getStudents(selectedCourse);
    if (res.success && Array.isArray(res.data)) {
      allStudentReports = res.data;
      applyStudentFilters();
    }
  } catch (error) {
    studentReportTableBody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; color: var(--status-danger); padding: 2.5rem;">
          ❌ Failed to load student report: ${escapeHtml(error.message)}
        </td>
      </tr>
    `;
    showToast(error.message, 'error', 'Student Report Error');
  }
}

/**
 * Filter and render student report
 */
function applyStudentFilters() {
  const query = (studentReportSearchInput.value || '').trim().toLowerCase();
  const defaultersOnly = chkDefaultersOnly.checked;

  const filtered = allStudentReports.filter((s) => {
    const matchesSearch =
      !query ||
      s.roll_no.toLowerCase().includes(query) ||
      s.full_name.toLowerCase().includes(query);

    const matchesDefaulters =
      !defaultersOnly || s.status === 'DEFAULTER';

    return matchesSearch && matchesDefaulters;
  });

  renderStudentTable(filtered);
}

/**
 * Render Student-Wise Table
 */
function renderStudentTable(data) {
  studentReportTallyText.textContent = `${data.length} of ${allStudentReports.length} records`;

  if (data.length === 0) {
    studentReportTableBody.innerHTML = `
      <tr>
        <td colspan="7">
          <div class="empty-state">
            <div class="empty-icon">📊</div>
            <div class="empty-title">No Matching Records</div>
            <div class="empty-description">
              No students matched your search or filter options.
            </div>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  studentReportTableBody.innerHTML = data.map((s) => {
    const isDefaulter = s.status === 'DEFAULTER';
    return `
      <tr>
        <td>
          <span style="font-family: var(--font-mono); font-weight: 700; color: ${isDefaulter ? 'var(--status-danger)' : 'var(--primary)'};">
            ${escapeHtml(s.roll_no)}
          </span>
        </td>
        <td>
          <div style="font-weight: 600;">${escapeHtml(s.full_name)}</div>
          <div style="font-size: 0.75rem; color: var(--text-muted);">Sem ${s.semester} | ${escapeHtml(s.batch_id)}</div>
        </td>
        <td style="text-align: center; font-weight: 600;">
          ${s.total_lectures} ${s.total_lectures === 1 ? 'lecture' : 'lectures'}
        </td>
        <td style="text-align: center; color: var(--status-safe); font-weight: 700;">
          ${s.attended}
        </td>
        <td style="text-align: center; color: ${s.absent > 0 ? 'var(--status-danger)' : 'var(--text-muted)'}; font-weight: 700;">
          ${s.absent}
        </td>
        <td style="text-align: center;">
          <span style="font-weight: 800; font-size: 1.05rem; color: ${isDefaulter ? 'var(--status-danger)' : 'var(--status-safe)'};">
            ${formatPercentage(s.percentage)}
          </span>
        </td>
        <td style="text-align: center;">
          ${s.status === 'DEFAULTER'
            ? `<span class="badge badge-defaulter"><span class="badge-dot"></span> DEFAULTER</span>`
            : `<span class="badge badge-safe"><span class="badge-dot"></span> SAFE</span>`
          }
        </td>
      </tr>
    `;
  }).join('');
}

/**
 * Load course-wise summary report
 */
async function loadCourseReport() {
  courseReportTableBody.innerHTML = `
    <tr>
      <td colspan="7" class="loading-container">
        <span class="spinner"></span>
        <span>Generating departmental course summary...</span>
      </td>
    </tr>
  `;

  try {
    const res = await api.reports.getCourses();
    if (res.success && Array.isArray(res.data)) {
      allCourseReports = res.data;
      applyCourseFilters();
    }
  } catch (error) {
    courseReportTableBody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; color: var(--status-danger); padding: 2.5rem;">
          ❌ Failed to load course report: ${escapeHtml(error.message)}
        </td>
      </tr>
    `;
    showToast(error.message, 'error', 'Course Report Error');
  }
}

/**
 * Filter and render course report
 */
function applyCourseFilters() {
  const query = (courseReportSearchInput.value || '').trim().toLowerCase();

  const filtered = allCourseReports.filter((c) => {
    return (
      !query ||
      c.course_id.toLowerCase().includes(query) ||
      c.course_name.toLowerCase().includes(query) ||
      c.faculty_in_charge.toLowerCase().includes(query)
    );
  });

  renderCourseTable(filtered);
}

/**
 * Render Course-Wise Table
 */
function renderCourseTable(data) {
  courseReportTallyText.textContent = `${data.length} of ${allCourseReports.length} courses`;

  if (data.length === 0) {
    courseReportTableBody.innerHTML = `
      <tr>
        <td colspan="7">
          <div class="empty-state">
            <div class="empty-icon">📚</div>
            <div class="empty-title">No Courses Match</div>
            <div class="empty-description">Try a different subject or faculty name.</div>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  courseReportTableBody.innerHTML = data.map((c) => {
    const avgPct = c.average_attendance || 0.0;
    const conducted = c.lectures_conducted || 0;

    return `
      <tr>
        <td>
          <span style="font-family: var(--font-mono); font-weight: 800; color: var(--primary);">
            ${escapeHtml(c.course_id)}
          </span>
        </td>
        <td>
          <div style="font-weight: 700;">${escapeHtml(c.course_name)}</div>
        </td>
        <td>
          <div style="color: var(--text-muted);">${escapeHtml(c.faculty_in_charge)}</div>
        </td>
        <td style="text-align: center; font-weight: 600;">
          ${c.total_enrolled} students
        </td>
        <td style="text-align: center; font-weight: 600;">
          ${conducted} sessions
        </td>
        <td style="text-align: center;">
          <span style="font-weight: 800; color: ${conducted > 0 && avgPct >= 75 ? 'var(--status-safe)' : 'var(--text-main)'};">
            ${formatPercentage(avgPct)}
          </span>
        </td>
        <td style="text-align: center;">
          ${c.defaulters > 0
            ? `<span class="badge badge-defaulter"><span class="badge-dot"></span> ${c.defaulters} Defaulters</span>`
            : `<span class="badge badge-safe"><span class="badge-dot"></span> 0 Defaulters</span>`
          }
        </td>
      </tr>
    `;
  }).join('');
}

/**
 * Client-Side CSV Export (Task 9.6)
 * Generates standards-compliant CSV file from active tab data and triggers browser download.
 */
function handleExportCsv() {
  const timestamp = new Date().toISOString().split('T')[0];

  if (activeTab === 'student') {
    if (allStudentReports.length === 0) {
      showToast('No student data available to export.', 'warning');
      return;
    }

    const headers = ['Roll Number', 'Full Name', 'Semester', 'Batch', 'Total Lectures', 'Attended', 'Absent', 'Attendance Percentage', 'Status'];
    const rows = allStudentReports.map((s) => [
      `"${escapeCsv(s.roll_no)}"`,
      `"${escapeCsv(s.full_name)}"`,
      s.semester,
      `"${escapeCsv(s.batch_id)}"`,
      s.total_lectures,
      s.attended,
      s.absent,
      `${s.percentage}%`,
      `"${s.status}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    downloadCsvFile(csvContent, `AttendEase_Student_Attendance_Report_${timestamp}.csv`);
    showToast(`📥 Exported ${allStudentReports.length} student records to CSV.`, 'success', 'Export Successful');
  } else {
    if (allCourseReports.length === 0) {
      showToast('No course data available to export.', 'warning');
      return;
    }

    const headers = ['Course ID', 'Course Name', 'Faculty In Charge', 'Total Enrolled', 'Conducted Sessions', 'Class Average Percentage', 'Defaulter Count'];
    const rows = allCourseReports.map((c) => [
      `"${escapeCsv(c.course_id)}"`,
      `"${escapeCsv(c.course_name)}"`,
      `"${escapeCsv(c.faculty_in_charge)}"`,
      c.total_enrolled,
      c.lectures_conducted,
      `${c.average_attendance}%`,
      c.defaulters
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    downloadCsvFile(csvContent, `AttendEase_Course_Summary_Report_${timestamp}.csv`);
    showToast(`📥 Exported ${allCourseReports.length} course summaries to CSV.`, 'success', 'Export Successful');
  }
}

/**
 * Escape quotes and special characters for CSV
 */
function escapeCsv(str) {
  if (str === null || str === undefined) return '';
  return String(str).replace(/"/g, '""');
}

/**
 * Trigger file download via Blob anchor
 */
function downloadCsvFile(content, filename) {
  const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
