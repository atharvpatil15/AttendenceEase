/**
 * AttendEase — Student Management Module
 * Handles student master roster rendering, live search filtering, and CRUD operations.
 */

import api, { ApiError } from './api.js';
import {
  renderNavigation,
  showToast,
  openModal,
  closeModal,
  initModals,
  escapeHtml
} from './ui.js';

// Application State
let allStudents = [];
let editingRollNo = null;
let deletingRollNo = null;

// DOM Elements
const searchInput = document.getElementById('studentSearchInput');
const semesterFilter = document.getElementById('semesterFilter');
const batchFilter = document.getElementById('batchFilter');
const studentsTableBody = document.getElementById('studentsTableBody');
const studentCountText = document.getElementById('studentCountText');

const studentModal = document.getElementById('studentModal');
const studentForm = document.getElementById('studentForm');
const modalTitle = document.getElementById('modalTitle');
const inputRollNo = document.getElementById('inputRollNo');
const inputFullName = document.getElementById('inputFullName');
const inputSemester = document.getElementById('inputSemester');
const inputBatchId = document.getElementById('inputBatchId');
const inputContactNo = document.getElementById('inputContactNo');
const studentModalError = document.getElementById('studentModalError');
const saveBtnText = document.getElementById('saveBtnText');
const btnSaveStudent = document.getElementById('btnSaveStudent');

const deleteConfirmModal = document.getElementById('deleteConfirmModal');
const deleteStudentName = document.getElementById('deleteStudentName');
const deleteRollNo = document.getElementById('deleteRollNo');
const btnConfirmDelete = document.getElementById('btnConfirmDelete');
const btnOpenAddModal = document.getElementById('btnOpenAddModal');

// Regex for Roll Number format
const ROLL_NO_REGEX = /^[A-Za-z0-9_-]+$/;

/**
 * Initialize Module
 */
document.addEventListener('DOMContentLoaded', () => {
  renderNavigation('students');
  initModals();
  attachEventListeners();
  loadStudents();
});

/**
 * Attach UI event listeners
 */
function attachEventListeners() {
  btnOpenAddModal.addEventListener('click', openAddModal);

  // Live real-time search & filters
  searchInput.addEventListener('input', applyFilters);
  semesterFilter.addEventListener('change', applyFilters);
  batchFilter.addEventListener('change', applyFilters);

  // Form submission
  studentForm.addEventListener('submit', handleFormSubmit);

  // Delete confirmation
  btnConfirmDelete.addEventListener('click', handleConfirmDelete);

  // Delegated event listener for edit and delete actions (high performance on 80+ roster)
  studentsTableBody.addEventListener('click', (e) => {
    const editBtn = e.target.closest('.btn-edit');
    if (editBtn) {
      openEditModal(editBtn.dataset.roll);
      return;
    }
    const delBtn = e.target.closest('.btn-delete');
    if (delBtn) {
      openDeleteModal(delBtn.dataset.roll, delBtn.dataset.name);
      return;
    }
  });
}

/**
 * Load students from API
 */
async function loadStudents() {
  try {
    studentsTableBody.innerHTML = `
      <tr>
        <td colspan="6" class="loading-container">
          <span class="spinner"></span>
          <span>Loading student roster...</span>
        </td>
      </tr>
    `;

    const res = await api.students.getAll();
    if (res.success && Array.isArray(res.data)) {
      allStudents = res.data;
      populateBatchFilterOptions(allStudents);
      applyFilters();
    }
  } catch (error) {
    studentsTableBody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; color: var(--status-danger); padding: 2rem;">
          ❌ Failed to load students: ${escapeHtml(error.message)}
        </td>
      </tr>
    `;
    showToast(error.message, 'error', 'Failed to load roster');
  }
}

/**
 * Extract unique batches from student list and populate batch dropdown
 */
function populateBatchFilterOptions(students) {
  const currentVal = batchFilter.value;
  const batches = Array.from(new Set(students.map((s) => s.batch_id).filter(Boolean))).sort();

  batchFilter.innerHTML = '<option value="">All Batches</option>';
  batches.forEach((b) => {
    const opt = document.createElement('option');
    opt.value = b;
    opt.textContent = b;
    batchFilter.appendChild(opt);
  });

  if (currentVal && batches.includes(currentVal)) {
    batchFilter.value = currentVal;
  }
}

/**
 * Filter students in real-time by search query, semester, and batch
 */
function applyFilters() {
  const query = (searchInput.value || '').trim().toLowerCase();
  const selectedSemester = semesterFilter.value;
  const selectedBatch = batchFilter.value;

  const filtered = allStudents.filter((student) => {
    // 1. Text Search (Roll No or Name)
    const matchesSearch =
      !query ||
      student.roll_no.toLowerCase().includes(query) ||
      student.full_name.toLowerCase().includes(query);

    // 2. Semester Filter
    const matchesSemester =
      !selectedSemester || String(student.semester) === String(selectedSemester);

    // 3. Batch Filter
    const matchesBatch =
      !selectedBatch || student.batch_id === selectedBatch;

    return matchesSearch && matchesSemester && matchesBatch;
  });

  renderTable(filtered);
}

/**
 * Render filtered student records into table
 */
function renderTable(students) {
  // Update tally count
  studentCountText.textContent = `${students.length} of ${allStudents.length} students`;

  if (students.length === 0) {
    studentsTableBody.innerHTML = `
      <tr>
        <td colspan="6">
          <div class="empty-state">
            <div class="empty-icon">🔍</div>
            <div class="empty-title">No Students Found</div>
            <div class="empty-description">
              No student records matched your search or filter criteria.
            </div>
            <button class="btn btn-sm btn-secondary" id="btnClearFilters">
              Clear Filters
            </button>
          </div>
        </td>
      </tr>
    `;

    const btnClear = document.getElementById('btnClearFilters');
    if (btnClear) {
      btnClear.addEventListener('click', () => {
        searchInput.value = '';
        semesterFilter.value = '';
        batchFilter.value = '';
        applyFilters();
      });
    }
    return;
  }

  studentsTableBody.innerHTML = students.map((student) => `
    <tr>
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
          Semester ${student.semester}
        </span>
      </td>
      <td>
        <span class="badge" style="background-color: var(--primary-light); color: var(--primary);">
          ${escapeHtml(student.batch_id)}
        </span>
      </td>
      <td>
        ${student.contact_no ? `<span style="color: var(--text-muted); font-size: 0.875rem;">📞 ${escapeHtml(student.contact_no)}</span>` : '<span style="color: var(--text-light); font-size: 0.875rem;">—</span>'}
      </td>
      <td style="text-align: right;">
        <div style="display: inline-flex; gap: 0.375rem;">
          <button 
            class="btn btn-sm btn-secondary btn-edit" 
            data-roll="${escapeHtml(student.roll_no)}"
            aria-label="Edit student ${escapeHtml(student.roll_no)}"
          >
            ✏️ Edit
          </button>
          <button 
            class="btn btn-sm btn-danger btn-delete" 
            data-roll="${escapeHtml(student.roll_no)}"
            data-name="${escapeHtml(student.full_name)}"
            aria-label="Delete student ${escapeHtml(student.roll_no)}"
          >
            🗑️
          </button>
        </div>
      </td>
    </tr>
  `).join('');
}

/**
 * Open Modal to Add New Student
 */
function openAddModal() {
  editingRollNo = null;
  modalTitle.textContent = 'Add New Student';
  saveBtnText.textContent = 'Register Student';
  clearModalError();

  studentForm.reset();
  inputRollNo.disabled = false;
  inputRollNo.value = '';
  inputFullName.value = '';
  inputSemester.value = '5';
  inputBatchId.value = 'Batch-A';
  inputContactNo.value = '';

  openModal('studentModal');
}

/**
 * Open Modal to Edit Existing Student
 */
function openEditModal(rollNo) {
  const student = allStudents.find((s) => s.roll_no === rollNo);
  if (!student) return;

  editingRollNo = rollNo;
  modalTitle.textContent = `Edit Student (${rollNo})`;
  saveBtnText.textContent = 'Save Changes';
  clearModalError();

  inputRollNo.value = student.roll_no;
  inputRollNo.disabled = true; // Primary key cannot be altered
  inputFullName.value = student.full_name;
  inputSemester.value = String(student.semester);
  inputBatchId.value = student.batch_id;
  inputContactNo.value = student.contact_no || '';

  openModal('studentModal');
}

/**
 * Handle Add/Edit Form Submission
 */
async function handleFormSubmit(e) {
  e.preventDefault();
  clearModalError();

  const rollNo = inputRollNo.value.trim();
  const fullName = inputFullName.value.trim();
  const semester = parseInt(inputSemester.value, 10);
  const batchId = inputBatchId.value.trim();
  const contactNo = inputContactNo.value.trim() || null;

  // Client-side validations
  if (!editingRollNo) {
    if (!rollNo) {
      showModalError('Roll number is required.');
      inputRollNo.focus();
      return;
    }

    if (!ROLL_NO_REGEX.test(rollNo)) {
      showModalError('Roll number must be alphanumeric (letters, numbers, hyphens, and underscores only).');
      inputRollNo.focus();
      return;
    }
  }

  if (!fullName) {
    showModalError('Student full name is required.');
    inputFullName.focus();
    return;
  }

  if (isNaN(semester) || semester < 1 || semester > 8) {
    showModalError('Please select a valid semester between 1 and 8.');
    inputSemester.focus();
    return;
  }

  if (!batchId) {
    showModalError('Batch identifier is required.');
    inputBatchId.focus();
    return;
  }

  // Set loading state
  btnSaveStudent.disabled = true;
  saveBtnText.innerHTML = '<span class="spinner spinner-light"></span> Saving...';

  try {
    if (editingRollNo) {
      // Update existing student
      const updateData = {
        full_name: fullName,
        semester: semester,
        batch_id: batchId,
        contact_no: contactNo
      };
      await api.students.update(editingRollNo, updateData);
      showToast(`Student ${editingRollNo} details updated successfully.`, 'success');
    } else {
      // Create new student
      const newStudentData = {
        roll_no: rollNo,
        full_name: fullName,
        semester: semester,
        batch_id: batchId,
        contact_no: contactNo
      };
      await api.students.create(newStudentData);
      showToast(`Student ${rollNo} registered successfully.`, 'success');
    }

    closeModal('studentModal');
    await loadStudents();
  } catch (error) {
    if (error.status === 409 || error.code === 'DUPLICATE_ROLL_NO') {
      showModalError(`❌ Student with roll number "${rollNo}" already exists in the roster.`);
      inputRollNo.focus();
    } else {
      showModalError(error.message || 'Failed to save student record.');
    }
  } finally {
    btnSaveStudent.disabled = false;
    saveBtnText.textContent = editingRollNo ? 'Save Changes' : 'Register Student';
  }
}

/**
 * Open Modal to Confirm Student Deletion
 */
function openDeleteModal(rollNo, name) {
  deletingRollNo = rollNo;
  deleteStudentName.textContent = name;
  deleteRollNo.textContent = rollNo;
  openModal('deleteConfirmModal');
}

/**
 * Execute Student Deletion
 */
async function handleConfirmDelete() {
  if (!deletingRollNo) return;

  btnConfirmDelete.disabled = true;
  btnConfirmDelete.innerHTML = '<span class="spinner spinner-light"></span> Deleting...';

  try {
    await api.students.delete(deletingRollNo);
    showToast(`Student ${deletingRollNo} removed successfully.`, 'success');
    closeModal('deleteConfirmModal');
    await loadStudents();
  } catch (error) {
    showToast(error.message || 'Failed to delete student.', 'error');
  } finally {
    btnConfirmDelete.disabled = false;
    btnConfirmDelete.innerHTML = '<span>Delete Student</span>';
    deletingRollNo = null;
  }
}

function showModalError(message) {
  studentModalError.textContent = message;
  studentModalError.style.display = 'block';
}

function clearModalError() {
  studentModalError.textContent = '';
  studentModalError.style.display = 'none';
}
