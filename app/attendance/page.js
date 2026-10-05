'use client';

import React, { useState, useEffect, useMemo, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import api from '@/lib/api';
import { useToast } from '../components/ToastContext';

function AttendanceContent() {
  const searchParams = useSearchParams();
  const paramCourseId = searchParams.get('course_id');
  const { showToast } = useToast();

  const [courses, setCourses] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [recordedSessions, setRecordedSessions] = useState([]);
  const [studentRoster, setStudentRoster] = useState([]);
  const [isLoadingSession, setIsLoadingSession] = useState(false);
  const [isSessionSaved, setIsSessionSaved] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Delete Session Modal state
  const [isDeleteSessionModalOpen, setIsDeleteSessionModalOpen] = useState(false);
  const [isDeletingSession, setIsDeletingSession] = useState(false);

  // Initialize today's date
  useEffect(() => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    setSelectedDate(`${year}-${month}-${day}`);
  }, []);

  // Load courses
  useEffect(() => {
    async function fetchCourses() {
      try {
        const res = await api.courses.getAll();
        if (res.success && Array.isArray(res.data)) {
          setCourses(res.data);
          if (paramCourseId) {
            const found = res.data.find(
              (c) => c.course_id.toLowerCase() === paramCourseId.toLowerCase()
            );
            if (found) {
              setSelectedCourseId(found.course_id);
              return;
            }
          }
          if (res.data.length > 0 && !selectedCourseId) {
            setSelectedCourseId(res.data[0].course_id);
          }
        }
      } catch (err) {
        showToast(err.message || 'Failed to load courses', 'error');
      }
    }
    fetchCourses();
  }, [paramCourseId, showToast]);

  // Load recorded session dates for course
  const loadRecordedSessions = useCallback(async () => {
    if (!selectedCourseId) return;
    try {
      const res = await api.attendance.getSessions(selectedCourseId);
      if (res.success && Array.isArray(res.data)) {
        setRecordedSessions(res.data);
      }
    } catch {
      // Ignore if none
    }
  }, [selectedCourseId]);

  useEffect(() => {
    if (selectedCourseId) {
      loadRecordedSessions();
    }
  }, [selectedCourseId, loadRecordedSessions]);

  // Load attendance session
  const loadAttendanceSession = useCallback(async () => {
    if (!selectedCourseId || !selectedDate) return;

    setIsLoadingSession(true);
    try {
      const res = await api.attendance.get(selectedCourseId, selectedDate);
      if (res.success && Array.isArray(res.records)) {
        setStudentRoster(
          res.records.map((r) => ({
            roll_no: r.roll_no,
            full_name: r.full_name,
            semester: r.semester,
            batch_id: r.batch_id,
            status: r.status || 'Present'
          }))
        );
        setIsSessionSaved(Boolean(res.is_saved));
        setIsDirty(false);
      }
    } catch (error) {
      showToast(error.message || 'Failed to load attendance session', 'error', 'Session Load Error');
    } finally {
      setIsLoadingSession(false);
    }
  }, [selectedCourseId, selectedDate, showToast]);

  useEffect(() => {
    if (selectedCourseId && selectedDate) {
      loadAttendanceSession();
    }
  }, [selectedCourseId, selectedDate, loadAttendanceSession]);

  // Toggle individual student status
  const setStudentStatus = (rollNo, newStatus) => {
    setStudentRoster((prev) =>
      prev.map((s) => (s.roll_no === rollNo ? { ...s, status: newStatus } : s))
    );
    setIsDirty(true);
  };

  // Bulk mark all
  const markAllStudents = (targetStatus) => {
    if (studentRoster.length === 0) return;
    setStudentRoster((prev) =>
      prev.map((s) => ({ ...s, status: targetStatus }))
    );
    setIsDirty(true);
    if (targetStatus === 'Present') {
      showToast(`⚡ All ${studentRoster.length} students marked Present.`, 'success', 'Bulk Marked');
    } else {
      showToast(`All ${studentRoster.length} students marked Absent.`, 'info', 'Bulk Marked');
    }
  };

  // Live filter
  const filteredRoster = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return studentRoster;
    return studentRoster.filter(
      (s) =>
        s.roll_no.toLowerCase().includes(query) ||
        s.full_name.toLowerCase().includes(query)
    );
  }, [studentRoster, searchTerm]);

  // Tallies
  const tallies = useMemo(() => {
    const total = studentRoster.length;
    let present = 0;
    let absent = 0;
    for (const s of studentRoster) {
      if (s.status === 'Present') present++;
      else absent++;
    }
    return { total, present, absent };
  }, [studentRoster]);

  // Save attendance handler
  const handleSaveAttendance = async () => {
    if (!selectedCourseId || !selectedDate) {
      showToast('Please select both a course and a date before saving.', 'warning');
      return;
    }
    if (studentRoster.length === 0) {
      showToast('No students available in the roster to save.', 'warning');
      return;
    }

    setIsSaving(true);
    try {
      const records = studentRoster.map((s) => ({
        roll_no: s.roll_no,
        status: s.status
      }));

      const res = await api.attendance.save(selectedCourseId, selectedDate, records);
      if (res.success) {
        setIsSessionSaved(true);
        setIsDirty(false);
        showToast(res.message || 'Attendance saved successfully!', 'success', 'Saved');
        await loadRecordedSessions();
      }
    } catch (error) {
      showToast(error.message || 'Failed to save attendance.', 'error', 'Save Failed');
    } finally {
      setIsSaving(false);
    }
  };

  // Handle Delete Session
  const handleDeleteSession = async () => {
    if (!selectedCourseId || !selectedDate) return;
    setIsDeletingSession(true);
    try {
      const res = await api.attendance.deleteSession(selectedCourseId, selectedDate);
      if (res.success) {
        showToast(res.message || 'Session deleted successfully.', 'success');
        setIsDeleteSessionModalOpen(false);
        await loadRecordedSessions();
        await loadAttendanceSession();
      }
    } catch (error) {
      showToast(error.message || 'Failed to delete session.', 'error');
    } finally {
      setIsDeletingSession(false);
    }
  };

  return (
    <main className="main-wrapper">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Daily Attendance Entry</h1>
          <p className="page-subtitle">Rapid single-click attendance marking, past mark corrections, and automated threshold updates</p>
        </div>

        <div className="header-actions">
          <Link href="/defaulters" className="btn btn-secondary">
            <span>🚨 View Defaulters</span>
          </Link>
        </div>
      </div>

      {/* Course & Date Session Selector */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div className="card-body" style={{ padding: '1.25rem 1.5rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.25rem', alignItems: 'flex-end' }}>
            {/* Course Select */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="courseSelect">
                Select Course <span style={{ color: 'var(--status-danger)' }}>*</span>
              </label>
              <select
                className="form-select"
                id="courseSelect"
                required
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
              >
                <option value="">-- Choose Course --</option>
                {courses.map((c) => (
                  <option key={c.course_id} value={c.course_id}>
                    {c.course_id} — {c.course_name}
                  </option>
                ))}
              </select>
            </div>

            {/* Date Picker */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="attendanceDatePicker">
                Attendance Date <span style={{ color: 'var(--status-danger)' }}>*</span>
              </label>
              <input
                type="date"
                id="attendanceDatePicker"
                className="form-input"
                required
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
            </div>

            {/* Past Session Quick Switcher */}
            {recordedSessions.length > 0 && (
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="pastSessionSelect">
                  📅 Edit Past Recorded Session
                </label>
                <select
                  className="form-select"
                  id="pastSessionSelect"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                >
                  <option value={selectedDate}>Current: {selectedDate} ({isSessionSaved ? 'Recorded' : 'New'})</option>
                  {recordedSessions.map((s) => (
                    <option key={s.attendance_date} value={s.attendance_date}>
                      {s.attendance_date} — {s.present_count} Present, {s.absent_count} Absent
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Session Status Indicator & Delete Session Button */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', height: '42px', flexWrap: 'wrap' }}>
              <div
                id="sessionStatusPill"
                className={`tally-pill ${isSessionSaved ? 'tally-present' : 'tally-total'}`}
                style={{ fontSize: '0.8125rem' }}
              >
                <span>Session Status:</span>
                <strong>{isSessionSaved ? 'Recorded (Editable)' : 'New Session'}</strong>
              </div>

              {isSessionSaved && (
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => setIsDeleteSessionModalOpen(true)}
                  title="Delete this entire session record if created by mistake"
                >
                  🗑️ Delete Session
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Session Notice Banner */}
      {selectedCourseId && selectedDate && (
        <div
          id="sessionNoticeBanner"
          style={{
            display: 'flex',
            padding: '0.875rem 1.25rem',
            borderRadius: 'var(--radius-sm)',
            marginBottom: '1.5rem',
            fontSize: '0.9375rem',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: isSessionSaved ? '#EFF6FF' : '#F0FDF4',
            border: isSessionSaved ? '1px solid #BFDBFE' : '1px solid #BBF7D0',
            color: isSessionSaved ? '#1E40AF' : '#166534'
          }}
        >
          {isSessionSaved ? (
            <div>
              ℹ️ <strong>Previously Recorded Session:</strong> Attendance marks for{' '}
              <strong>{selectedCourseId}</strong> on <strong>{selectedDate}</strong> are loaded below. You can toggle any student from <strong>Present to Absent</strong> or <strong>Absent to Present</strong> and click <strong>&ldquo;Update Attendance&rdquo;</strong>.
            </div>
          ) : (
            <div>
              📝 <strong>New Session ({selectedDate}):</strong> Ready to mark daily attendance. Single-click{' '}
              <strong>&ldquo;Mark All Present&rdquo;</strong> to initialize, then tap individual absentees.
            </div>
          )}
        </div>
      )}

      {/* Quick Action Controls & Live Search */}
      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="card-body" style={{ padding: '1rem 1.25rem' }}>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
            {/* Bulk Marking Actions */}
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                className="btn btn-success"
                id="btnMarkAllPresent"
                onClick={() => markAllStudents('Present')}
                title="Set all students to Present with 1 click"
              >
                <span>⚡ Mark All Present</span>
              </button>
              <button
                className="btn btn-secondary"
                id="btnMarkAllAbsent"
                onClick={() => markAllStudents('Absent')}
                title="Set all students to Absent"
              >
                <span>Mark All Absent</span>
              </button>
            </div>

            {/* Live Search Bar */}
            <div className="search-box" style={{ flex: 1, maxWidth: '380px' }}>
              <span className="search-icon">🔍</span>
              <input
                type="text"
                id="studentSearchInput"
                className="form-input search-input"
                placeholder="Filter by Roll No or Student Name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                autoComplete="off"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Attendance Roster Table */}
      <div className="card">
        <div className="table-responsive">
          <table className="data-table" id="attendanceTable">
            <thead>
              <tr>
                <th style={{ width: '120px' }}>Roll No</th>
                <th>Student Name</th>
                <th style={{ width: '130px' }}>Semester</th>
                <th style={{ width: '130px' }}>Batch</th>
                <th style={{ width: '220px', textAlign: 'center' }}>Attendance Status</th>
              </tr>
            </thead>
            <tbody id="attendanceTableBody">
              {isLoadingSession ? (
                <tr>
                  <td colSpan={5} className="loading-container">
                    <span className="spinner"></span>
                    <span>Loading attendance roster...</span>
                  </td>
                </tr>
              ) : filteredRoster.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    <div className="empty-state">
                      <div className="empty-icon">🔍</div>
                      <div className="empty-title">No Students Match Search</div>
                      <div className="empty-description">
                        Try a different roll number or name. Active status toggles remain preserved.
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredRoster.map((student) => {
                  const isPresent = student.status === 'Present';
                  return (
                    <tr key={student.roll_no} data-roll={student.roll_no}>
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
                          Sem {student.semester}
                        </span>
                      </td>
                      <td>
                        <span className="badge" style={{ backgroundColor: 'var(--primary-light)', color: 'var(--primary)' }}>
                          {student.batch_id}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <div
                          className="attendance-toggle-group"
                          role="group"
                          aria-label={`Attendance status for ${student.roll_no} - ${student.full_name}`}
                        >
                          <button
                            type="button"
                            className={`toggle-option btn-toggle-present ${isPresent ? 'active-present' : ''}`}
                            onClick={() => setStudentStatus(student.roll_no, 'Present')}
                            aria-pressed={isPresent}
                            aria-label={`Mark ${student.roll_no} ${student.full_name} as Present`}
                          >
                            ✓ Present
                          </button>
                          <button
                            type="button"
                            className={`toggle-option btn-toggle-absent ${!isPresent ? 'active-absent' : ''}`}
                            onClick={() => setStudentStatus(student.roll_no, 'Absent')}
                            aria-pressed={!isPresent}
                            aria-label={`Mark ${student.roll_no} ${student.full_name} as Absent`}
                          >
                            ✕ Absent
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sticky Bottom Action Bar */}
      <div className="sticky-action-bar" id="stickyActionBar">
        <div className="sticky-action-inner">
          {/* Live Counters */}
          <div className="tally-summary">
            <div className="tally-pill tally-total">
              <span>Total:</span>
              <strong id="tallyTotal">{tallies.total}</strong>
            </div>
            <div className="tally-pill tally-present">
              <span>✓ Present:</span>
              <strong id="tallyPresent">{tallies.present}</strong>
            </div>
            <div className="tally-pill tally-absent">
              <span>✕ Absent:</span>
              <strong id="tallyAbsent">{tallies.absent}</strong>
            </div>
            <div
              id="saveStateBadge"
              className="badge"
              style={{
                backgroundColor: isDirty
                  ? 'var(--status-warning-bg)'
                  : isSessionSaved
                  ? 'var(--status-safe-bg)'
                  : 'var(--bg-subtle)',
                color: isDirty
                  ? 'var(--status-warning-text)'
                  : isSessionSaved
                  ? 'var(--status-safe-text)'
                  : 'var(--text-muted)',
                fontSize: '0.75rem'
              }}
            >
              {isDirty ? 'CHANGES UNSAVED' : isSessionSaved ? 'SAVED' : 'UNSAVED'}
            </div>
          </div>

          {/* Sticky Save Button */}
          <button
            className="btn btn-primary btn-lg"
            id="btnSaveAttendance"
            disabled={isSaving}
            onClick={handleSaveAttendance}
          >
            {isSaving ? (
              <span><span className="spinner spinner-light"></span> Saving...</span>
            ) : (
              <span>💾 {isSessionSaved ? 'Update Attendance' : 'Save Attendance'}</span>
            )}
          </button>
        </div>
      </div>

      {/* Delete Session Confirmation Modal */}
      {isDeleteSessionModalOpen && (
        <div className="modal-overlay open" role="dialog" aria-modal="true" onClick={(e) => {
          if (e.target === e.currentTarget) setIsDeleteSessionModalOpen(false);
        }}>
          <div className="modal-box" style={{ maxWidth: '440px' }}>
            <div className="modal-header" style={{ borderBottomColor: 'var(--status-danger-border)' }}>
              <h2 className="modal-title" style={{ color: 'var(--status-danger)' }}>Confirm Session Deletion</h2>
              <button
                className="modal-close"
                onClick={() => setIsDeleteSessionModalOpen(false)}
                aria-label="Close modal"
              >
                &times;
              </button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: '0.75rem' }}>
                Are you sure you want to delete the attendance session for <strong>{selectedCourseId}</strong> on <strong>{selectedDate}</strong>?
              </p>
              <div style={{
                backgroundColor: 'var(--status-danger-bg)',
                color: 'var(--status-danger-text)',
                padding: '0.75rem',
                borderRadius: 'var(--radius-sm)',
                fontSize: '0.8125rem'
              }}>
                ⚠️ <strong>Permanent Deletion:</strong> All student attendance logs recorded for this date will be deleted.
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setIsDeleteSessionModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={isDeletingSession}
                onClick={handleDeleteSession}
              >
                {isDeletingSession ? (
                  <span><span className="spinner spinner-light"></span> Deleting...</span>
                ) : (
                  <span>Delete Session</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function AttendancePage() {
  return (
    <Suspense fallback={
      <main className="main-wrapper">
        <div className="loading-container" style={{ padding: '4rem 0' }}>
          <span className="spinner"></span>
          <span>Loading Attendance Manager...</span>
        </div>
      </main>
    }>
      <AttendanceContent />
    </Suspense>
  );
}
