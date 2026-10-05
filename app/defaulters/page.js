'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import api from '@/lib/api';
import { useToast } from '../components/ToastContext';

export default function DefaultersPage() {
  const { showToast } = useToast();
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [threshold, setThreshold] = useState(75.0);
  const [defaulters, setDefaulters] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Notice Modal state
  const [isNoticeModalOpen, setIsNoticeModalOpen] = useState(false);
  const [selectedDefaulter, setSelectedDefaulter] = useState(null);

  // Edit / Condonation Modal state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingDefaulter, setEditingDefaulter] = useState(null);
  const [studentSessionData, setStudentSessionData] = useState(null);
  const [sessionEdits, setSessionEdits] = useState([]);
  const [isLoadingStudentSessions, setIsLoadingStudentSessions] = useState(false);
  const [isSavingAdjustments, setIsSavingAdjustments] = useState(false);

  const loadCourses = useCallback(async () => {
    try {
      const res = await api.courses.getAll();
      if (res.success && Array.isArray(res.data)) {
        setCourses(res.data);
      }
    } catch (error) {
      showToast(error.message || 'Failed to load courses', 'error');
    }
  }, [showToast]);

  const loadDefaulters = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await api.analytics.getDefaulters(selectedCourse, threshold);
      if (res.success && Array.isArray(res.defaulters)) {
        setDefaulters(res.defaulters);
      }
    } catch (error) {
      showToast(error.message || 'Failed to audit defaulters', 'error', 'Defaulters Audit Error');
    } finally {
      setIsLoading(false);
    }
  }, [selectedCourse, threshold, showToast]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  useEffect(() => {
    loadDefaulters();
  }, [loadDefaulters]);

  const filteredDefaulters = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return defaulters.filter((d) => {
      return (
        !query ||
        d.roll_no.toLowerCase().includes(query) ||
        d.full_name.toLowerCase().includes(query) ||
        d.course_id.toLowerCase().includes(query) ||
        d.course_name.toLowerCase().includes(query)
      );
    });
  }, [defaulters, searchTerm]);

  const formatPct = (pct) => {
    if (pct === undefined || pct === null || isNaN(pct)) return '0.0%';
    return `${Number(pct).toFixed(1)}%`;
  };

  // Open Notice Modal
  const openNoticeModal = (defaulter) => {
    setSelectedDefaulter(defaulter);
    setIsNoticeModalOpen(true);
  };

  // Open Edit / Condonation Modal
  const openEditModal = async (defaulter) => {
    setEditingDefaulter(defaulter);
    setIsEditModalOpen(true);
    setIsLoadingStudentSessions(true);
    try {
      const res = await api.attendance.getStudentSession(defaulter.roll_no, defaulter.course_id);
      if (res.success && res.data) {
        setStudentSessionData(res.data);
        setSessionEdits(res.data.sessions.map((s) => ({ ...s })));
      }
    } catch (error) {
      showToast(error.message || 'Failed to fetch student session logs', 'error');
    } finally {
      setIsLoadingStudentSessions(false);
    }
  };

  // Toggle individual session status in modal
  const toggleSessionStatus = (date) => {
    setSessionEdits((prev) =>
      prev.map((s) => {
        if (s.attendance_date === date) {
          const nextStatus = s.status === 'Present' ? 'Absent' : 'Present';
          return { ...s, status: nextStatus };
        }
        return s;
      })
    );
  };

  // Auto make compliant (75%+)
  const handleAutoMakeCompliant = () => {
    if (!studentSessionData) return;
    const total = sessionEdits.length;
    const minNeeded = Math.ceil((threshold / 100) * total);
    let currentPresent = sessionEdits.filter((s) => s.status === 'Present').length;
    let diff = Math.max(0, minNeeded - currentPresent);

    const updated = sessionEdits.map((s) => {
      if (s.status === 'Absent' && diff > 0) {
        diff--;
        return { ...s, status: 'Present' };
      }
      return s;
    });

    setSessionEdits(updated);
    showToast(`Adjusted attendance to meet the ${threshold.toFixed(1)}% requirement. Click "Save Adjustments" to apply.`, 'info');
  };

  // Mark all sessions present
  const handleMarkAllPresent = () => {
    setSessionEdits((prev) => prev.map((s) => ({ ...s, status: 'Present' })));
    showToast('All sessions marked Present. Click "Save Adjustments" to apply.', 'info');
  };

  // Computed preview of edited percentage
  const previewStats = useMemo(() => {
    const total = sessionEdits.length;
    const attended = sessionEdits.filter((s) => s.status === 'Present').length;
    const percentage = total > 0 ? Number(((attended / total) * 100).toFixed(1)) : 0.0;
    const isCompliant = percentage >= threshold;
    return { total, attended, percentage, isCompliant };
  }, [sessionEdits, threshold]);

  // Save student attendance adjustments
  const handleSaveAdjustments = async () => {
    if (!editingDefaulter) return;
    setIsSavingAdjustments(true);
    try {
      const payload = {
        roll_no: editingDefaulter.roll_no,
        course_id: editingDefaulter.course_id,
        updates: sessionEdits
      };
      const res = await api.attendance.updateStudentSession(payload);
      if (res.success) {
        showToast(res.message || 'Student attendance updated successfully!', 'success', 'Adjustments Saved');
        setIsEditModalOpen(false);
        setEditingDefaulter(null);
        await loadDefaulters();
      }
    } catch (error) {
      showToast(error.message || 'Failed to save attendance adjustments', 'error', 'Save Failed');
    } finally {
      setIsSavingAdjustments(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // Download printable notice as HTML/PDF format
  const handleDownloadNotice = () => {
    if (!selectedDefaulter) return;
    const noticeContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Attendance Deficiency Notice - ${selectedDefaulter.roll_no}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 40px; color: #0F172A; }
    .header { text-align: center; border-bottom: 2px solid #E2E8F0; padding-bottom: 20px; margin-bottom: 25px; }
    .college-name { font-size: 20px; font-weight: 800; color: #1E40AF; text-transform: uppercase; }
    .dept { font-size: 14px; color: #64748B; margin-top: 5px; }
    .tag { display: inline-block; background: #FFF1F2; color: #9F1239; font-weight: 800; padding: 6px 16px; border-radius: 9999px; margin-top: 12px; font-size: 13px; border: 1px solid #FECDD3; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin: 25px 0; }
    .item { background: #F8FAFC; padding: 12px 16px; border-radius: 8px; border: 1px solid #E2E8F0; }
    .label { font-size: 11px; text-transform: uppercase; color: #64748B; font-weight: 700; }
    .val { font-size: 16px; font-weight: 700; margin-top: 4px; color: #0F172A; }
    .mandate { background: #FFF1F2; border-left: 4px solid #EF4444; padding: 16px; border-radius: 8px; color: #9F1239; font-size: 14px; line-height: 1.6; margin: 25px 0; }
    .signatures { display: flex; justify-content: space-between; margin-top: 60px; padding-top: 10px; }
    .sig-line { text-align: center; border-top: 1px dashed #94A3B8; min-width: 200px; padding-top: 8px; font-size: 13px; font-weight: 600; color: #64748B; }
  </style>
</head>
<body>
  <div class="header">
    <div class="college-name">Dr. G. Y. Pathrikar College of Computer Science & IT</div>
    <div class="dept">Department of Computer Science & IT — Academic Year 2026-2027</div>
    <div class="tag">OFFICIAL ATTENDANCE DEFICIENCY NOTICE</div>
  </div>
  <div class="grid">
    <div class="item"><div class="label">Student Name</div><div class="val">${selectedDefaulter.full_name}</div></div>
    <div class="item"><div class="label">Roll Number</div><div class="val">${selectedDefaulter.roll_no}</div></div>
    <div class="item"><div class="label">Course / Subject</div><div class="val">${selectedDefaulter.course_id} — ${selectedDefaulter.course_name}</div></div>
    <div class="item"><div class="label">Lectures Record</div><div class="val">${selectedDefaulter.lectures_attended} Attended of ${selectedDefaulter.lectures_conducted} Conducted</div></div>
  </div>
  <div class="mandate">
    <strong>⚠️ MANDATORY ACTION REQUIRED:</strong><br>
    The student's attendance (<strong>${formatPct(selectedDefaulter.percentage)}</strong>) is strictly below the statutory requirement of ${threshold.toFixed(1)}%.
    Under academic regulations, students falling below this threshold are at immediate risk of being debarred from semester examinations.
    The student must meet the Course Faculty and Head of Department within three (3) working days.
  </div>
  <div class="signatures">
    <div class="sig-line">Course Faculty In-Charge</div>
    <div class="sig-line">Head of Department</div>
  </div>
</body>
</html>
    `;
    const blob = new Blob([noticeContent], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Attendance_Deficiency_Notice_${selectedDefaulter.roll_no}_${selectedDefaulter.course_id}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Notice document downloaded.', 'success');
  };

  return (
    <main className="main-wrapper">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Defaulter Registry &amp; Warning Notices</h1>
          <p className="page-subtitle">Automated threshold detection identifying students strictly below 75% attendance</p>
        </div>

        <div className="header-actions">
          {/* Threshold Selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <label
              htmlFor="thresholdSelect"
              style={{
                fontSize: '0.8125rem',
                fontWeight: 600,
                color: 'var(--text-muted)',
                textTransform: 'uppercase'
              }}
            >
              Threshold:
            </label>
            <select
              className="form-select"
              id="thresholdSelect"
              style={{ width: '140px' }}
              aria-label="Attendance Threshold"
              value={threshold}
              onChange={(e) => setThreshold(parseFloat(e.target.value) || 75.0)}
            >
              <option value="75">75.0% (Strict)</option>
              <option value="70">70.0%</option>
              <option value="65">65.0%</option>
              <option value="80">80.0%</option>
            </select>
          </div>

          {/* Course Filter */}
          <select
            className="form-select"
            id="courseFilter"
            style={{ minWidth: '220px' }}
            aria-label="Filter Course"
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
          >
            <option value="">All Courses Combined</option>
            {courses.map((c) => (
              <option key={c.course_id} value={c.course_id}>
                {c.course_id} — {c.course_name}
              </option>
            ))}
          </select>

          {/* Print Action */}
          <button className="btn btn-secondary" id="btnPrintReport" onClick={handlePrint}>
            <span>🖨️ Print Notice Board Report</span>
          </button>
        </div>
      </div>

      {/* Defaulter Summary Banner */}
      <div className="card" style={{ marginBottom: '1.5rem', borderLeft: '4px solid var(--status-danger)' }}>
        <div className="card-body" style={{ padding: '1.25rem 1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', marginBottom: '0.25rem' }}>
              <span style={{ fontSize: '1.25rem' }}>🚨</span>
              <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--status-danger-text)' }}>
                Mandatory {threshold.toFixed(1)}% Compliance Rule Active
              </h2>
            </div>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
              Students with attendance strictly below <strong id="ruleThresholdText">{threshold.toFixed(1)}%</strong> are automatically classified as defaulters. Exactly {threshold.toFixed(1)}% remains compliant (SAFE).
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div className="tally-pill tally-absent" style={{ fontSize: '0.9375rem', padding: '0.5rem 1.125rem' }}>
              <span>Identified Defaulters:</span>
              <strong id="defaulterCountBadge">
                {defaulters.length} {defaulters.length === 1 ? 'Student' : 'Students'}
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* Search Toolbar */}
      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="card-body" style={{ padding: '0.875rem 1.25rem' }}>
          <div className="search-box" style={{ maxWidth: '440px' }}>
            <span className="search-icon">🔍</span>
            <input
              type="text"
              id="defaulterSearchInput"
              className="form-input search-input"
              placeholder="Search defaulters by roll number, student name, or course..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              autoComplete="off"
            />
          </div>
        </div>
      </div>

      {/* Defaulters Table Card */}
      <div className="card">
        <div className="table-responsive">
          <table className="data-table" id="defaultersTable">
            <thead>
              <tr>
                <th style={{ width: '110px' }}>Roll No</th>
                <th>Student Name</th>
                <th>Course / Subject</th>
                <th style={{ width: '160px', textAlign: 'center' }}>Lectures Attended</th>
                <th style={{ width: '140px', textAlign: 'center' }}>Current %</th>
                <th style={{ width: '130px', textAlign: 'center' }}>Status</th>
                <th style={{ width: '220px', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody id="defaultersTableBody">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="loading-container">
                    <span className="spinner"></span>
                    <span>Auditing attendance records for defaulters (&lt; {threshold.toFixed(1)}%)...</span>
                  </td>
                </tr>
              ) : filteredDefaulters.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">
                      <div className="empty-icon">🎉</div>
                      <div className="empty-title">No Defaulters Found!</div>
                      <div className="empty-description">
                        All enrolled students in this selection have maintained attendance at or above <strong>{threshold.toFixed(1)}%</strong>.
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredDefaulters.map((d) => (
                  <tr key={`${d.roll_no}_${d.course_id}`}>
                    <td>
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--status-danger)' }}>
                        {d.roll_no}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{d.full_name}</div>
                    </td>
                    <td>
                      <div>
                        <strong style={{ fontWeight: 600 }}>{d.course_id}</strong>
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.8125rem' }}> — {d.course_name}</span>
                      </div>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <span style={{ fontWeight: 500 }}>{d.lectures_attended}</span>
                      <span style={{ color: 'var(--text-muted)' }}> / {d.lectures_conducted} sessions</span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <span className="badge badge-defaulter" style={{ fontSize: '0.8125rem' }}>
                        <span className="badge-dot"></span>
                        {formatPct(d.percentage)}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <span className="badge badge-warning" style={{ fontSize: '0.7rem' }}>
                        NOTICE REQ.
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.375rem' }}>
                        <button
                          className="btn btn-sm btn-primary"
                          onClick={() => openEditModal(d)}
                          title="Edit marks, condone absences or remove from defaulter"
                        >
                          ✏️ Edit / Remove
                        </button>
                        <button
                          className="btn btn-sm btn-secondary btn-view-notice"
                          onClick={() => openNoticeModal(d)}
                          aria-label={`View official warning notice for ${d.roll_no}`}
                        >
                          📄 Notice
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

      {/* Official Defaulter Warning Notice Modal */}
      {isNoticeModalOpen && selectedDefaulter && (
        <div className="modal-overlay open" role="dialog" aria-modal="true" onClick={(e) => {
          if (e.target === e.currentTarget) setIsNoticeModalOpen(false);
        }}>
          <div className="modal-box" style={{ maxWidth: '680px' }}>
            <div className="modal-header">
              <h2 className="modal-title">Official Attendance Deficiency Notice</h2>
              <button
                className="modal-close"
                onClick={() => setIsNoticeModalOpen(false)}
                aria-label="Close modal"
              >
                &times;
              </button>
            </div>

            <div className="modal-body" style={{ padding: '1.5rem' }}>
              <div className="official-notice-card" id="printableNoticeCard">
                <div className="notice-institute-header">
                  <div className="notice-institute-name">Dr. G. Y. Pathrikar College of Computer Science &amp; IT</div>
                  <div className="notice-dept-name">Academic Year 2026-2027 — Examination Cell Notice</div>
                  <div className="notice-title-tag">ATTENDANCE DEFICIENCY WARNING</div>
                </div>

                <div className="notice-grid">
                  <div className="notice-grid-item">
                    <div className="notice-field-label">Student Name</div>
                    <div className="notice-field-value">{selectedDefaulter.full_name}</div>
                  </div>
                  <div className="notice-grid-item">
                    <div className="notice-field-label">Roll Number</div>
                    <div className="notice-field-value" style={{ fontFamily: 'var(--font-mono)', color: 'var(--primary)' }}>
                      {selectedDefaulter.roll_no}
                    </div>
                  </div>
                  <div className="notice-grid-item">
                    <div className="notice-field-label">Course / Subject</div>
                    <div className="notice-field-value">
                      {selectedDefaulter.course_id} — {selectedDefaulter.course_name}
                    </div>
                  </div>
                  <div className="notice-grid-item">
                    <div className="notice-field-label">Lectures Record</div>
                    <div className="notice-field-value">
                      {selectedDefaulter.lectures_attended} Attended of {selectedDefaulter.lectures_conducted} Conducted
                    </div>
                  </div>
                </div>

                <div className="notice-mandate-box">
                  <strong>⚠️ MANDATORY ACTION REQUIRED:</strong><br />
                  The student&apos;s attendance (<span style={{ fontWeight: 700, fontSize: '1.05rem' }}>{formatPct(selectedDefaulter.percentage)}</span>) is strictly below the statutory university requirement of {threshold.toFixed(1)}%.
                  Under academic regulations, students falling below this threshold are at immediate risk of being debarred from semester examinations.
                  The student must meet the Course Faculty and Head of Department within three (3) working days.
                </div>

                <div className="notice-signature-row">
                  <div className="notice-sig-line">Course Faculty In-Charge</div>
                  <div className="notice-sig-line">Head of Department</div>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setIsNoticeModalOpen(false)}
              >
                Close
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleDownloadNotice}
              >
                <span>💾 Save / Download</span>
              </button>
              <button
                type="button"
                className="btn btn-primary"
                id="btnPrintSingleNotice"
                onClick={handlePrint}
              >
                <span>🖨️ Print Notice</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Attendance Adjustment & Defaulter Removal Modal */}
      {isEditModalOpen && editingDefaulter && (
        <div className="modal-overlay open" role="dialog" aria-modal="true" onClick={(e) => {
          if (e.target === e.currentTarget) setIsEditModalOpen(false);
        }}>
          <div className="modal-box" style={{ maxWidth: '640px' }}>
            <div className="modal-header">
              <div>
                <h2 className="modal-title">Attendance Adjustment &amp; Condonation</h2>
                <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                  {editingDefaulter.full_name} ({editingDefaulter.roll_no}) — {editingDefaulter.course_id}
                </div>
              </div>
              <button
                className="modal-close"
                onClick={() => setIsEditModalOpen(false)}
                aria-label="Close modal"
              >
                &times;
              </button>
            </div>

            <div className="modal-body" style={{ padding: '1.5rem' }}>
              {isLoadingStudentSessions ? (
                <div className="loading-container" style={{ padding: '2rem 0' }}>
                  <span className="spinner"></span>
                  <span>Loading student session logs...</span>
                </div>
              ) : (
                <div>
                  {/* Live Status & Requirement Indicator */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '1rem',
                    backgroundColor: previewStats.isCompliant ? 'var(--status-safe-bg)' : 'var(--status-danger-bg)',
                    border: `1px solid ${previewStats.isCompliant ? 'var(--status-safe-border)' : 'var(--status-danger-border)'}`,
                    padding: '1rem 1.25rem',
                    borderRadius: 'var(--radius-sm)',
                    marginBottom: '1.25rem'
                  }}>
                    <div>
                      <div style={{ fontSize: '0.8125rem', fontWeight: 600, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                        Live Calculated Status
                      </div>
                      <div style={{ fontSize: '1.25rem', fontWeight: 700, color: previewStats.isCompliant ? 'var(--status-safe-text)' : 'var(--status-danger-text)' }}>
                        {formatPct(previewStats.percentage)} — {previewStats.isCompliant ? '✓ COMPLIANT (SAFE)' : '🚨 DEFAULTER'}
                      </div>
                      <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                        {previewStats.attended} of {previewStats.total} lectures attended (Threshold: {threshold.toFixed(1)}%)
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      {previewStats.isCompliant ? (
                        <span className="badge badge-safe">Will Be Removed From Defaulters</span>
                      ) : (
                        <span className="badge badge-defaulter">Needs {Math.max(0, Math.ceil((threshold / 100) * previewStats.total) - previewStats.attended)} More Present</span>
                      )}
                    </div>
                  </div>

                  {/* 1-Click Quick Condonation Actions */}
                  <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-success"
                      onClick={handleAutoMakeCompliant}
                      title="Automatically grant attendance condonation to meet 75%"
                    >
                      <span>⚡ Auto-Make Compliant ({threshold.toFixed(1)}%+)</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={handleMarkAllPresent}
                    >
                      <span>Mark All 100% Present</span>
                    </button>
                  </div>

                  {/* Session by Session Modification Matrix */}
                  <div style={{ marginBottom: '0.75rem', fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-main)' }}>
                    Session-by-Session Attendance Logs (Click to toggle):
                  </div>

                  {sessionEdits.length === 0 ? (
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.875rem', padding: '1rem 0' }}>
                      No attendance sessions recorded yet for this course.
                    </div>
                  ) : (
                    <div style={{
                      maxHeight: '260px',
                      overflowY: 'auto',
                      border: '1px solid var(--border-light)',
                      borderRadius: 'var(--radius-sm)'
                    }}>
                      <table className="data-table" style={{ margin: 0 }}>
                        <thead>
                          <tr>
                            <th>Date</th>
                            <th style={{ width: '140px', textAlign: 'center' }}>Marked Status</th>
                            <th style={{ width: '140px', textAlign: 'right' }}>Toggle</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sessionEdits.map((s) => {
                            const isPresent = s.status === 'Present';
                            return (
                              <tr key={s.attendance_date}>
                                <td style={{ fontWeight: 500 }}>{s.attendance_date}</td>
                                <td style={{ textAlign: 'center' }}>
                                  <span className={`badge ${isPresent ? 'badge-safe' : 'badge-defaulter'}`}>
                                    <span className="badge-dot"></span> {s.status}
                                  </span>
                                </td>
                                <td style={{ textAlign: 'right' }}>
                                  <button
                                    type="button"
                                    className={`btn btn-sm ${isPresent ? 'btn-secondary' : 'btn-success'}`}
                                    onClick={() => toggleSessionStatus(s.attendance_date)}
                                  >
                                    {isPresent ? 'Mark Absent' : '✓ Mark Present'}
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setIsEditModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={isSavingAdjustments || isLoadingStudentSessions}
                onClick={handleSaveAdjustments}
              >
                {isSavingAdjustments ? (
                  <span><span className="spinner spinner-light"></span> Saving...</span>
                ) : (
                  <span>💾 Save Attendance Adjustments</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
