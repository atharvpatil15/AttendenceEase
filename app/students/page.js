'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import api from '@/lib/api';
import { useToast } from '../components/ToastContext';

const ROLL_NO_REGEX = /^[A-Za-z0-9_-]+$/;

export default function StudentsPage() {
  const { showToast } = useToast();
  const [students, setStudents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [semesterFilter, setSemesterFilter] = useState('');
  const [batchFilter, setBatchFilter] = useState('');

  // Modals state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingRollNo, setEditingRollNo] = useState(null);
  const [formData, setFormData] = useState({
    roll_no: '',
    full_name: '',
    semester: '5',
    batch_id: 'Batch-A',
    contact_no: ''
  });
  const [modalError, setModalError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Delete modal state
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingStudent, setDeletingStudent] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadStudents = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await api.students.getAll();
      if (res.success && Array.isArray(res.data)) {
        setStudents(res.data);
      }
    } catch (error) {
      showToast(error.message || 'Failed to load students', 'error', 'Failed to load roster');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  // Unique batches for dropdown
  const uniqueBatches = useMemo(() => {
    return Array.from(new Set(students.map((s) => s.batch_id).filter(Boolean))).sort();
  }, [students]);

  // Filtered student list
  const filteredStudents = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return students.filter((s) => {
      const matchesSearch =
        !query ||
        s.roll_no.toLowerCase().includes(query) ||
        s.full_name.toLowerCase().includes(query);

      const matchesSemester =
        !semesterFilter || String(s.semester) === String(semesterFilter);

      const matchesBatch =
        !batchFilter || s.batch_id === batchFilter;

      return matchesSearch && matchesSemester && matchesBatch;
    });
  }, [students, searchTerm, semesterFilter, batchFilter]);

  // Open Add Modal
  const openAddModal = () => {
    setEditingRollNo(null);
    setFormData({
      roll_no: '',
      full_name: '',
      semester: '5',
      batch_id: 'Batch-A',
      contact_no: ''
    });
    setModalError('');
    setIsFormModalOpen(true);
  };

  // Open Edit Modal
  const openEditModal = (student) => {
    setEditingRollNo(student.roll_no);
    setFormData({
      roll_no: student.roll_no,
      full_name: student.full_name,
      semester: String(student.semester),
      batch_id: student.batch_id,
      contact_no: student.contact_no || ''
    });
    setModalError('');
    setIsFormModalOpen(true);
  };

  // Open Delete Modal
  const openDeleteModal = (student) => {
    setDeletingStudent(student);
    setIsDeleteModalOpen(true);
  };

  // Handle Add/Edit Submit
  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setModalError('');

    const rollNo = formData.roll_no.trim();
    const fullName = formData.full_name.trim();
    const semester = parseInt(formData.semester, 10);
    const batchId = formData.batch_id.trim();
    const contactNo = formData.contact_no.trim() || null;

    if (!editingRollNo) {
      if (!rollNo) {
        setModalError('Roll number is required.');
        return;
      }
      if (!ROLL_NO_REGEX.test(rollNo)) {
        setModalError('Roll number must be alphanumeric (letters, numbers, hyphens, and underscores only).');
        return;
      }
    }

    if (!fullName) {
      setModalError('Student full name is required.');
      return;
    }

    if (isNaN(semester) || semester < 1 || semester > 8) {
      setModalError('Please select a valid semester between 1 and 8.');
      return;
    }

    if (!batchId) {
      setModalError('Batch identifier is required.');
      return;
    }

    setIsSaving(true);
    try {
      if (editingRollNo) {
        const updateData = {
          full_name: fullName,
          semester: semester,
          batch_id: batchId,
          contact_no: contactNo
        };
        await api.students.update(editingRollNo, updateData);
        showToast(`Student ${editingRollNo} details updated successfully.`, 'success');
      } else {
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

      setIsFormModalOpen(false);
      await loadStudents();
    } catch (error) {
      if (error.status === 409 || error.code === 'DUPLICATE_ROLL_NO') {
        setModalError(`❌ Student with roll number "${rollNo}" already exists in the roster.`);
      } else {
        setModalError(error.message || 'Failed to save student record.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Handle Confirm Delete
  const handleConfirmDelete = async () => {
    if (!deletingStudent) return;
    setIsDeleting(true);
    try {
      await api.students.delete(deletingStudent.roll_no);
      showToast(`Student ${deletingStudent.roll_no} removed successfully.`, 'success');
      setIsDeleteModalOpen(false);
      setDeletingStudent(null);
      await loadStudents();
    } catch (error) {
      showToast(error.message || 'Failed to delete student.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleClearFilters = () => {
    setSearchTerm('');
    setSemesterFilter('');
    setBatchFilter('');
  };

  return (
    <main className="main-wrapper">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Student Master Roster</h1>
          <p className="page-subtitle">Manage enrolled students, academic semesters, and batch allocations</p>
        </div>

        <div className="header-actions">
          <button className="btn btn-primary" id="btnOpenAddModal" onClick={openAddModal}>
            <span>➕ Add New Student</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="card-body" style={{ padding: '1rem 1.25rem' }}>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flex: 1, minWidth: '280px', flexWrap: 'wrap' }}>
              {/* Live Search Input */}
              <div className="search-box">
                <span className="search-icon">🔍</span>
                <input
                  type="text"
                  id="studentSearchInput"
                  className="form-input search-input"
                  placeholder="Search by Roll No or Student Name..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  autoComplete="off"
                />
              </div>

              {/* Semester Filter */}
              <select
                className="form-select"
                id="semesterFilter"
                style={{ maxWidth: '170px' }}
                aria-label="Filter Semester"
                value={semesterFilter}
                onChange={(e) => setSemesterFilter(e.target.value)}
              >
                <option value="">All Semesters</option>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s}>Semester {s}</option>
                ))}
              </select>

              {/* Batch Filter */}
              <select
                className="form-select"
                id="batchFilter"
                style={{ maxWidth: '150px' }}
                aria-label="Filter Batch"
                value={batchFilter}
                onChange={(e) => setBatchFilter(e.target.value)}
              >
                <option value="">All Batches</option>
                {uniqueBatches.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>

            {/* Tally Counter */}
            <div id="studentTallyBadge" className="tally-pill tally-total">
              <span>Showing:</span>
              <strong id="studentCountText">
                {filteredStudents.length} of {students.length} students
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* Student Table Card */}
      <div className="card">
        <div className="table-responsive">
          <table className="data-table" id="studentsTable">
            <thead>
              <tr>
                <th style={{ width: '120px' }}>Roll No</th>
                <th>Full Name</th>
                <th style={{ width: '120px' }}>Semester</th>
                <th style={{ width: '130px' }}>Batch</th>
                <th style={{ width: '160px' }}>Contact No</th>
                <th style={{ width: '140px', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody id="studentsTableBody">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="loading-container">
                    <span className="spinner"></span>
                    <span>Loading student roster...</span>
                  </td>
                </tr>
              ) : filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">
                      <div className="empty-icon">🔍</div>
                      <div className="empty-title">No Students Found</div>
                      <div className="empty-description">
                        No student records matched your search or filter criteria.
                      </div>
                      <button className="btn btn-sm btn-secondary" id="btnClearFilters" onClick={handleClearFilters}>
                        Clear Filters
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student) => (
                  <tr key={student.roll_no}>
                    <td>
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--primary)' }}>
                        {student.roll_no}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{student.full_name}</div>
                    </td>
                    <td>
                      <span className="badge" style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-main)' }}>
                        Semester {student.semester}
                      </span>
                    </td>
                    <td>
                      <span className="badge" style={{ backgroundColor: 'var(--primary-light)', color: 'var(--primary)' }}>
                        {student.batch_id}
                      </span>
                    </td>
                    <td>
                      {student.contact_no ? (
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>📞 {student.contact_no}</span>
                      ) : (
                        <span style={{ color: 'var(--text-light)', fontSize: '0.875rem' }}>—</span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.375rem' }}>
                        <button
                          className="btn btn-sm btn-secondary btn-edit"
                          onClick={() => openEditModal(student)}
                          aria-label={`Edit student ${student.roll_no}`}
                        >
                          ✏️ Edit
                        </button>
                        <button
                          className="btn btn-sm btn-danger btn-delete"
                          onClick={() => openDeleteModal(student)}
                          aria-label={`Delete student ${student.roll_no}`}
                        >
                          🗑️
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Student Modal */}
      {isFormModalOpen && (
        <div className="modal-overlay open" role="dialog" aria-modal="true" onClick={(e) => {
          if (e.target === e.currentTarget) setIsFormModalOpen(false);
        }}>
          <div className="modal-box">
            <div className="modal-header">
              <h2 className="modal-title">
                {editingRollNo ? `Edit Student (${editingRollNo})` : 'Add New Student'}
              </h2>
              <button
                className="modal-close"
                onClick={() => setIsFormModalOpen(false)}
                aria-label="Close modal"
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleFormSubmit} noValidate>
              <div className="modal-body">
                {modalError && (
                  <div style={{
                    backgroundColor: 'var(--status-danger-bg)',
                    color: 'var(--status-danger-text)',
                    border: '1px solid var(--status-danger-border)',
                    padding: '0.75rem 1rem',
                    borderRadius: 'var(--radius-sm)',
                    marginBottom: '1rem',
                    fontSize: '0.875rem'
                  }}>
                    {modalError}
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label" htmlFor="inputRollNo">
                    Roll Number <span style={{ color: 'var(--status-danger)' }}>*</span>
                  </label>
                  <input
                    type="text"
                    id="inputRollNo"
                    className="form-input"
                    placeholder="e.g. A01 or CS2026-001"
                    required
                    disabled={Boolean(editingRollNo)}
                    value={formData.roll_no}
                    onChange={(e) => setFormData({ ...formData, roll_no: e.target.value })}
                    autoComplete="off"
                  />
                  <small style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                    Unique alphanumeric identifier (letters, numbers, hyphens allowed).
                  </small>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="inputFullName">
                    Full Name <span style={{ color: 'var(--status-danger)' }}>*</span>
                  </label>
                  <input
                    type="text"
                    id="inputFullName"
                    className="form-input"
                    placeholder="e.g. Rohit S. Deshmukh"
                    required
                    value={formData.full_name}
                    onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                    autoComplete="off"
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label" htmlFor="inputSemester">
                      Semester <span style={{ color: 'var(--status-danger)' }}>*</span>
                    </label>
                    <select
                      id="inputSemester"
                      className="form-select"
                      required
                      value={formData.semester}
                      onChange={(e) => setFormData({ ...formData, semester: e.target.value })}
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                        <option key={s} value={s}>Semester {s}</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="inputBatchId">
                      Batch <span style={{ color: 'var(--status-danger)' }}>*</span>
                    </label>
                    <input
                      type="text"
                      id="inputBatchId"
                      className="form-input"
                      placeholder="e.g. Batch-A"
                      required
                      value={formData.batch_id}
                      onChange={(e) => setFormData({ ...formData, batch_id: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" htmlFor="inputContactNo">Contact Number (Optional)</label>
                  <input
                    type="tel"
                    id="inputContactNo"
                    className="form-input"
                    placeholder="e.g. 9822011001"
                    value={formData.contact_no}
                    onChange={(e) => setFormData({ ...formData, contact_no: e.target.value })}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setIsFormModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={isSaving}
                >
                  {isSaving ? (
                    <span><span className="spinner spinner-light"></span> Saving...</span>
                  ) : (
                    <span>{editingRollNo ? 'Save Changes' : 'Register Student'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {isDeleteModalOpen && deletingStudent && (
        <div className="modal-overlay open" role="dialog" aria-modal="true" onClick={(e) => {
          if (e.target === e.currentTarget) setIsDeleteModalOpen(false);
        }}>
          <div className="modal-box" style={{ maxWidth: '440px' }}>
            <div className="modal-header" style={{ borderBottomColor: 'var(--status-danger-border)' }}>
              <h2 className="modal-title" style={{ color: 'var(--status-danger)' }}>Confirm Deletion</h2>
              <button
                className="modal-close"
                onClick={() => setIsDeleteModalOpen(false)}
                aria-label="Close modal"
              >
                &times;
              </button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: '0.75rem' }}>
                Are you sure you want to delete student <strong>{deletingStudent.full_name}</strong> (<code>{deletingStudent.roll_no}</code>)?
              </p>
              <div style={{
                backgroundColor: 'var(--status-danger-bg)',
                color: 'var(--status-danger-text)',
                padding: '0.75rem',
                borderRadius: 'var(--radius-sm)',
                fontSize: '0.8125rem'
              }}>
                ⚠️ <strong>Warning:</strong> All attendance logs associated with this student will be permanently deleted from the database.
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setIsDeleteModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
              >
                {isDeleting ? (
                  <span><span className="spinner spinner-light"></span> Deleting...</span>
                ) : (
                  <span>Delete Student</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
