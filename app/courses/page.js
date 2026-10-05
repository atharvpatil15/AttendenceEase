'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import { useToast } from '../components/ToastContext';

const COURSE_ID_REGEX = /^[A-Za-z0-9_-]+$/;

export default function CoursesPage() {
  const { showToast } = useToast();
  const [courses, setCourses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Add / Edit Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCourseId, setEditingCourseId] = useState(null);
  const [formData, setFormData] = useState({
    course_id: '',
    course_name: '',
    faculty_in_charge: ''
  });
  const [modalError, setModalError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Delete Modal state
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingCourse, setDeletingCourse] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadCourses = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await api.reports.getCourses();
      if (res.success && Array.isArray(res.data)) {
        setCourses(res.data);
      }
    } catch (error) {
      showToast(error.message || 'Failed to load courses', 'error', 'Failed to load courses');
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  const filteredCourses = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return courses.filter((c) => {
      return (
        !query ||
        c.course_id.toLowerCase().includes(query) ||
        c.course_name.toLowerCase().includes(query) ||
        c.faculty_in_charge.toLowerCase().includes(query)
      );
    });
  }, [courses, searchTerm]);

  const openAddModal = () => {
    setEditingCourseId(null);
    setFormData({
      course_id: '',
      course_name: '',
      faculty_in_charge: ''
    });
    setModalError('');
    setIsModalOpen(true);
  };

  const openEditModal = (course) => {
    setEditingCourseId(course.course_id);
    setFormData({
      course_id: course.course_id,
      course_name: course.course_name,
      faculty_in_charge: course.faculty_in_charge
    });
    setModalError('');
    setIsModalOpen(true);
  };

  const openDeleteModal = (course) => {
    setDeletingCourse(course);
    setIsDeleteModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setModalError('');

    const courseId = formData.course_id.trim().toUpperCase();
    const courseName = formData.course_name.trim();
    const faculty = formData.faculty_in_charge.trim();

    if (!editingCourseId) {
      if (!courseId) {
        setModalError('Course ID / Code is required.');
        return;
      }
      if (!COURSE_ID_REGEX.test(courseId)) {
        setModalError('Course ID must be alphanumeric (letters, numbers, hyphens allowed).');
        return;
      }
    }

    if (!courseName) {
      setModalError('Course / Subject name is required.');
      return;
    }

    if (!faculty) {
      setModalError('Faculty In Charge is required.');
      return;
    }

    setIsSaving(true);
    try {
      if (editingCourseId) {
        const updateData = {
          course_name: courseName,
          faculty_in_charge: faculty
        };
        await api.courses.update(editingCourseId, updateData);
        showToast(`Course ${editingCourseId} updated successfully.`, 'success');
      } else {
        const newCourseData = {
          course_id: courseId,
          course_name: courseName,
          faculty_in_charge: faculty
        };
        await api.courses.create(newCourseData);
        showToast(`Course ${courseId} registered successfully.`, 'success');
      }

      setIsModalOpen(false);
      await loadCourses();
    } catch (error) {
      if (error.status === 409 || error.code === 'DUPLICATE_COURSE_ID') {
        setModalError(`❌ Course with ID "${courseId}" already exists.`);
      } else {
        setModalError(error.message || 'Failed to save course record.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingCourse) return;
    setIsDeleting(true);
    try {
      await api.courses.delete(deletingCourse.course_id);
      showToast(`Course ${deletingCourse.course_id} removed successfully.`, 'success');
      setIsDeleteModalOpen(false);
      setDeletingCourse(null);
      await loadCourses();
    } catch (error) {
      showToast(error.message || 'Failed to delete course.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const formatPct = (pct) => {
    if (pct === undefined || pct === null || isNaN(pct)) return '0.0%';
    return `${Number(pct).toFixed(1)}%`;
  };

  return (
    <main className="main-wrapper">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Course Management</h1>
          <p className="page-subtitle">Departmental subjects, assigned faculty members, and attendance delivery stats</p>
        </div>

        <div className="header-actions">
          <button className="btn btn-primary" id="btnOpenAddCourseModal" onClick={openAddModal}>
            <span>➕ Add New Course</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div className="card-body" style={{ padding: '1rem 1.25rem' }}>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <div className="search-box" style={{ flex: 1, maxWidth: '440px' }}>
              <span className="search-icon">🔍</span>
              <input
                type="text"
                id="courseSearchInput"
                className="form-input search-input"
                placeholder="Search courses by code, subject name, or faculty..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                autoComplete="off"
              />
            </div>

            <div id="courseTallyBadge" className="tally-pill tally-total">
              <span>Registered Courses:</span>
              <strong id="courseCountText">
                {filteredCourses.length} of {courses.length} courses
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* Course Cards Grid */}
      <div className="course-grid" id="courseGrid">
        {isLoading ? (
          <div style={{ gridColumn: '1 / -1' }} className="loading-container">
            <span className="spinner"></span>
            <span>Loading courses and attendance statistics...</span>
          </div>
        ) : filteredCourses.length === 0 ? (
          <div style={{ gridColumn: '1 / -1' }}>
            <div className="empty-state">
              <div className="empty-icon">📚</div>
              <div className="empty-title">No Courses Found</div>
              <div className="empty-description">No courses matched your search query.</div>
              <button
                className="btn btn-sm btn-secondary"
                id="btnClearCourseSearch"
                onClick={() => setSearchTerm('')}
              >
                Clear Search
              </button>
            </div>
          </div>
        ) : (
          filteredCourses.map((course) => {
            const hasDefaulters = course.defaulters > 0;
            const conducted = course.lectures_conducted || 0;
            const avgPct = course.average_attendance || 0.0;

            return (
              <div className="course-card" key={course.course_id}>
                <div className="course-card-header">
                  <span className="course-code-badge">{course.course_id}</span>
                  <div style={{ display: 'flex', gap: '0.375rem' }}>
                    <button
                      className="btn btn-sm btn-secondary btn-edit-course"
                      onClick={() => openEditModal(course)}
                      aria-label={`Edit course ${course.course_id}`}
                    >
                      ✏️
                    </button>
                    <button
                      className="btn btn-sm btn-danger btn-delete-course"
                      onClick={() => openDeleteModal(course)}
                      aria-label={`Delete course ${course.course_id}`}
                    >
                      🗑️
                    </button>
                  </div>
                </div>

                <div className="course-card-body">
                  <h2 className="course-card-title">{course.course_name}</h2>
                  <div className="course-faculty-row">
                    <span>👨‍🏫</span>
                    <span>{course.faculty_in_charge}</span>
                  </div>

                  <div className="course-stats-grid">
                    <div className="course-stat-item">
                      <span className="course-stat-label">Enrolled</span>
                      <span className="course-stat-val">{course.total_enrolled} students</span>
                    </div>
                    <div className="course-stat-item">
                      <span className="course-stat-label">Conducted</span>
                      <span className="course-stat-val">{conducted} {conducted === 1 ? 'session' : 'sessions'}</span>
                    </div>
                    <div className="course-stat-item">
                      <span className="course-stat-label">Class Avg</span>
                      <span
                        className="course-stat-val"
                        style={{ color: conducted > 0 && avgPct >= 75 ? 'var(--status-safe)' : 'var(--text-main)' }}
                      >
                        {formatPct(avgPct)}
                      </span>
                    </div>
                    <div className="course-stat-item">
                      <span className="course-stat-label">Defaulters</span>
                      <span className="course-stat-val">
                        {hasDefaulters ? (
                          <span className="badge badge-defaulter" style={{ fontSize: '0.7rem' }}>
                            <span className="badge-dot"></span> {course.defaulters} Students
                          </span>
                        ) : conducted > 0 ? (
                          <span className="badge badge-safe" style={{ fontSize: '0.7rem' }}>
                            <span className="badge-dot"></span> 0 Students
                          </span>
                        ) : (
                          <span style={{ fontSize: '0.85rem', color: 'var(--text-light)', fontWeight: 500 }}>None</span>
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="course-card-footer">
                  <Link
                    href={`/attendance?course_id=${encodeURIComponent(course.course_id)}`}
                    className="btn btn-primary"
                    style={{ width: '100%' }}
                  >
                    <span>⚡ Mark Attendance</span>
                  </Link>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Course Modal */}
      {isModalOpen && (
        <div className="modal-overlay open" role="dialog" aria-modal="true" onClick={(e) => {
          if (e.target === e.currentTarget) setIsModalOpen(false);
        }}>
          <div className="modal-box">
            <div className="modal-header">
              <h2 className="modal-title">
                {editingCourseId ? `Edit Course (${editingCourseId})` : 'Register New Course'}
              </h2>
              <button
                className="modal-close"
                onClick={() => setIsModalOpen(false)}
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
                  <label className="form-label" htmlFor="inputCourseId">
                    Course ID / Code <span style={{ color: 'var(--status-danger)' }}>*</span>
                  </label>
                  <input
                    type="text"
                    id="inputCourseId"
                    className="form-input"
                    placeholder="e.g. CS301, CS306"
                    required
                    disabled={Boolean(editingCourseId)}
                    value={formData.course_id}
                    onChange={(e) => setFormData({ ...formData, course_id: e.target.value })}
                    autoComplete="off"
                    style={{ textTransform: 'uppercase' }}
                  />
                  <small style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                    Unique departmental code (letters, numbers, hyphens allowed).
                  </small>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="inputCourseName">
                    Course / Subject Name <span style={{ color: 'var(--status-danger)' }}>*</span>
                  </label>
                  <input
                    type="text"
                    id="inputCourseName"
                    className="form-input"
                    placeholder="e.g. Data Structures, Cloud Computing"
                    required
                    value={formData.course_name}
                    onChange={(e) => setFormData({ ...formData, course_name: e.target.value })}
                    autoComplete="off"
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" htmlFor="inputFaculty">
                    Faculty In Charge <span style={{ color: 'var(--status-danger)' }}>*</span>
                  </label>
                  <input
                    type="text"
                    id="inputFaculty"
                    className="form-input"
                    placeholder="e.g. Prof. Dr. R. Deshmukh"
                    required
                    value={formData.faculty_in_charge}
                    onChange={(e) => setFormData({ ...formData, faculty_in_charge: e.target.value })}
                    autoComplete="off"
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setIsModalOpen(false)}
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
                    <span>{editingCourseId ? 'Save Changes' : 'Register Course'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Course Confirmation Modal */}
      {isDeleteModalOpen && deletingCourse && (
        <div className="modal-overlay open" role="dialog" aria-modal="true" onClick={(e) => {
          if (e.target === e.currentTarget) setIsDeleteModalOpen(false);
        }}>
          <div className="modal-box" style={{ maxWidth: '440px' }}>
            <div className="modal-header" style={{ borderBottomColor: 'var(--status-danger-border)' }}>
              <h2 className="modal-title" style={{ color: 'var(--status-danger)' }}>Confirm Course Deletion</h2>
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
                Are you sure you want to delete course <strong>{deletingCourse.course_name}</strong> (<code>{deletingCourse.course_id}</code>)?
              </p>
              <div style={{
                backgroundColor: 'var(--status-danger-bg)',
                color: 'var(--status-danger-text)',
                padding: '0.75rem',
                borderRadius: 'var(--radius-sm)',
                fontSize: '0.8125rem'
              }}>
                ⚠️ <strong>Cascading Deletion:</strong> All attendance sessions and logs recorded for this course will be permanently removed.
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
                  <span>Delete Course</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
