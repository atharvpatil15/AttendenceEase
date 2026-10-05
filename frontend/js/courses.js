/**
 * AttendEase — Course Management Module
 * Manages responsive course grid, live search, stats aggregation, and course CRUD.
 */

import api from './api.js';
import {
  renderNavigation,
  showToast,
  openModal,
  closeModal,
  initModals,
  formatPercentage,
  escapeHtml
} from './ui.js';

// Application State
let allCourses = [];
let editingCourseId = null;
let deletingCourseId = null;

// DOM Elements
const courseSearchInput = document.getElementById('courseSearchInput');
const courseCountText = document.getElementById('courseCountText');
const courseGrid = document.getElementById('courseGrid');
const btnOpenAddCourseModal = document.getElementById('btnOpenAddCourseModal');

const courseModal = document.getElementById('courseModal');
const courseForm = document.getElementById('courseForm');
const modalCourseTitle = document.getElementById('modalCourseTitle');
const inputCourseId = document.getElementById('inputCourseId');
const inputCourseName = document.getElementById('inputCourseName');
const inputFaculty = document.getElementById('inputFaculty');
const courseModalError = document.getElementById('courseModalError');
const btnSaveCourse = document.getElementById('btnSaveCourse');
const saveCourseBtnText = document.getElementById('saveCourseBtnText');

const deleteCourseModal = document.getElementById('deleteCourseModal');
const deleteCourseName = document.getElementById('deleteCourseName');
const deleteCourseId = document.getElementById('deleteCourseId');
const btnConfirmDeleteCourse = document.getElementById('btnConfirmDeleteCourse');

// Regex for Course ID format (e.g. CS301, MCA-102)
const COURSE_ID_REGEX = /^[A-Za-z0-9_-]+$/;

/**
 * Initialize Module
 */
document.addEventListener('DOMContentLoaded', () => {
  renderNavigation('courses');
  initModals();
  attachEventListeners();
  loadCourses();
});

/**
 * Attach UI event listeners
 */
function attachEventListeners() {
  btnOpenAddCourseModal.addEventListener('click', openAddModal);
  courseSearchInput.addEventListener('input', applyFilter);
  courseForm.addEventListener('submit', handleFormSubmit);
  btnConfirmDeleteCourse.addEventListener('click', handleConfirmDelete);

  // Delegated event listener for course card actions
  courseGrid.addEventListener('click', (e) => {
    const editBtn = e.target.closest('.btn-edit-course');
    if (editBtn) {
      openEditModal(editBtn.dataset.id);
      return;
    }
    const delBtn = e.target.closest('.btn-delete-course');
    if (delBtn) {
      openDeleteModal(delBtn.dataset.id, delBtn.dataset.name);
      return;
    }
  });
}

/**
 * Load courses with analytical summaries
 */
async function loadCourses() {
  try {
    courseGrid.innerHTML = `
      <div style="grid-column: 1 / -1;" class="loading-container">
        <span class="spinner"></span>
        <span>Loading courses and delivery metrics...</span>
      </div>
    `;

    // Fetch from reports endpoint to include rich attendance summary statistics
    const res = await api.reports.getCourses();
    if (res.success && Array.isArray(res.data)) {
      allCourses = res.data;
      applyFilter();
    }
  } catch (error) {
    courseGrid.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; color: var(--status-danger); padding: 3rem;">
        ❌ Failed to load courses: ${escapeHtml(error.message)}
      </div>
    `;
    showToast(error.message, 'error', 'Failed to load courses');
  }
}

/**
 * Filter courses by search input
 */
function applyFilter() {
  const query = (courseSearchInput.value || '').trim().toLowerCase();

  const filtered = allCourses.filter((course) => {
    return (
      !query ||
      course.course_id.toLowerCase().includes(query) ||
      course.course_name.toLowerCase().includes(query) ||
      course.faculty_in_charge.toLowerCase().includes(query)
    );
  });

  renderCourseCards(filtered);
}

/**
 * Render course cards in grid layout
 */
function renderCourseCards(courses) {
  courseCountText.textContent = `${courses.length} of ${allCourses.length} courses`;

  if (courses.length === 0) {
    courseGrid.innerHTML = `
      <div style="grid-column: 1 / -1;">
        <div class="empty-state">
          <div class="empty-icon">📚</div>
          <div class="empty-title">No Courses Found</div>
          <div class="empty-description">
            No courses matched your search query.
          </div>
          <button class="btn btn-sm btn-secondary" id="btnClearCourseSearch">
            Clear Search
          </button>
        </div>
      </div>
    `;

    const btnClear = document.getElementById('btnClearCourseSearch');
    if (btnClear) {
      btnClear.addEventListener('click', () => {
        courseSearchInput.value = '';
        applyFilter();
      });
    }
    return;
  }

  courseGrid.innerHTML = courses.map((course) => {
    const hasDefaulters = course.defaulters > 0;
    const conducted = course.lectures_conducted || 0;
    const avgPct = course.average_attendance || 0.0;

    return `
      <div class="course-card">
        <div class="course-card-header">
          <span class="course-code-badge">${escapeHtml(course.course_id)}</span>
          <div style="display: flex; gap: 0.375rem;">
            <button 
              class="btn btn-sm btn-secondary btn-edit-course" 
              data-id="${escapeHtml(course.course_id)}"
              aria-label="Edit course ${escapeHtml(course.course_id)}"
            >
              ✏️
            </button>
            <button 
              class="btn btn-sm btn-danger btn-delete-course" 
              data-id="${escapeHtml(course.course_id)}"
              data-name="${escapeHtml(course.course_name)}"
              aria-label="Delete course ${escapeHtml(course.course_id)}"
            >
              🗑️
            </button>
          </div>
        </div>

        <div class="course-card-body">
          <h2 class="course-card-title">${escapeHtml(course.course_name)}</h2>
          <div class="course-faculty-row">
            <span>👨‍🏫</span>
            <span>${escapeHtml(course.faculty_in_charge)}</span>
          </div>

          <div class="course-stats-grid">
            <div class="course-stat-item">
              <span class="course-stat-label">Enrolled</span>
              <span class="course-stat-val">${course.total_enrolled} students</span>
            </div>
            <div class="course-stat-item">
              <span class="course-stat-label">Conducted</span>
              <span class="course-stat-val">${conducted} ${conducted === 1 ? 'session' : 'sessions'}</span>
            </div>
            <div class="course-stat-item">
              <span class="course-stat-label">Class Avg</span>
              <span class="course-stat-val" style="color: ${conducted > 0 && avgPct >= 75 ? 'var(--status-safe)' : 'var(--text-main)'};">
                ${formatPercentage(avgPct)}
              </span>
            </div>
            <div class="course-stat-item">
              <span class="course-stat-label">Defaulters</span>
              <span class="course-stat-val">
                ${hasDefaulters 
                  ? `<span class="badge badge-defaulter" style="font-size: 0.7rem;"><span class="badge-dot"></span> ${course.defaulters} Students</span>` 
                  : (conducted > 0 
                      ? `<span class="badge badge-safe" style="font-size: 0.7rem;"><span class="badge-dot"></span> 0 Students</span>` 
                      : `<span style="font-size: 0.85rem; color: var(--text-light); font-weight: 500;">None</span>`
                    )
                }
              </span>
            </div>
          </div>
        </div>

        <div class="course-card-footer">
          <a href="/attendance.html?course_id=${encodeURIComponent(course.course_id)}" class="btn btn-primary" style="width: 100%;">
            <span>⚡ Mark Attendance</span>
          </a>
        </div>
      </div>
    `;
  }).join('');
}

/**
 * Open Modal to Add New Course
 */
function openAddModal() {
  editingCourseId = null;
  modalCourseTitle.textContent = 'Register New Course';
  saveCourseBtnText.textContent = 'Register Course';
  clearModalError();

  courseForm.reset();
  inputCourseId.disabled = false;
  inputCourseId.value = '';
  inputCourseName.value = '';
  inputFaculty.value = '';

  openModal('courseModal');
}

/**
 * Open Modal to Edit Existing Course
 */
function openEditModal(courseId) {
  const course = allCourses.find((c) => c.course_id === courseId);
  if (!course) return;

  editingCourseId = courseId;
  modalCourseTitle.textContent = `Edit Course (${courseId})`;
  saveCourseBtnText.textContent = 'Save Changes';
  clearModalError();

  inputCourseId.value = course.course_id;
  inputCourseId.disabled = true; // Course ID cannot be changed once created
  inputCourseName.value = course.course_name;
  inputFaculty.value = course.faculty_in_charge;

  openModal('courseModal');
}

/**
 * Handle Add/Edit Course Form Submit
 */
async function handleFormSubmit(e) {
  e.preventDefault();
  clearModalError();

  const courseId = inputCourseId.value.trim().toUpperCase();
  const courseName = inputCourseName.value.trim();
  const faculty = inputFaculty.value.trim();

  // Client-side validations
  if (!editingCourseId) {
    if (!courseId) {
      showModalError('Course ID / Code is required.');
      inputCourseId.focus();
      return;
    }

    if (!COURSE_ID_REGEX.test(courseId)) {
      showModalError('Course ID must be alphanumeric (letters, numbers, hyphens allowed).');
      inputCourseId.focus();
      return;
    }
  }

  if (!courseName) {
    showModalError('Course / Subject name is required.');
    inputCourseName.focus();
    return;
  }

  if (!faculty) {
    showModalError('Faculty In Charge is required.');
    inputFaculty.focus();
    return;
  }

  // Set loading state
  btnSaveCourse.disabled = true;
  saveCourseBtnText.innerHTML = '<span class="spinner spinner-light"></span> Saving...';

  try {
    if (editingCourseId) {
      // Update existing course
      const updateData = {
        course_name: courseName,
        faculty_in_charge: faculty
      };
      await api.courses.update(editingCourseId, updateData);
      showToast(`Course ${editingCourseId} updated successfully.`, 'success');
    } else {
      // Create new course
      const newCourseData = {
        course_id: courseId,
        course_name: courseName,
        faculty_in_charge: faculty
      };
      await api.courses.create(newCourseData);
      showToast(`Course ${courseId} registered successfully.`, 'success');
    }

    closeModal('courseModal');
    await loadCourses();
  } catch (error) {
    if (error.status === 409 || error.code === 'DUPLICATE_COURSE_ID') {
      showModalError(`❌ Course with ID "${courseId}" already exists.`);
      inputCourseId.focus();
    } else {
      showModalError(error.message || 'Failed to save course record.');
    }
  } finally {
    btnSaveCourse.disabled = false;
    saveCourseBtnText.textContent = editingCourseId ? 'Save Changes' : 'Register Course';
  }
}

/**
 * Open Modal to Confirm Course Deletion
 */
function openDeleteModal(courseId, name) {
  deletingCourseId = courseId;
  deleteCourseName.textContent = name;
  deleteCourseId.textContent = courseId;
  openModal('deleteCourseModal');
}

/**
 * Execute Course Deletion
 */
async function handleConfirmDelete() {
  if (!deletingCourseId) return;

  btnConfirmDeleteCourse.disabled = true;
  btnConfirmDeleteCourse.innerHTML = '<span class="spinner spinner-light"></span> Deleting...';

  try {
    await api.courses.delete(deletingCourseId);
    showToast(`Course ${deletingCourseId} removed successfully.`, 'success');
    closeModal('deleteCourseModal');
    await loadCourses();
  } catch (error) {
    showToast(error.message || 'Failed to delete course.', 'error');
  } finally {
    btnConfirmDeleteCourse.disabled = false;
    btnConfirmDeleteCourse.innerHTML = '<span>Delete Course</span>';
    deletingCourseId = null;
  }
}

function showModalError(message) {
  courseModalError.textContent = message;
  courseModalError.style.display = 'block';
}

function clearModalError() {
  courseModalError.textContent = '';
  courseModalError.style.display = 'none';
}
