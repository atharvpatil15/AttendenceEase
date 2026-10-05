'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import api from '@/lib/api';
import { useToast } from '../components/ToastContext';

export default function ReportsPage() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('student'); // 'student' | 'course'

  // Common data
  const [courses, setCourses] = useState([]);

  // Student report state
  const [studentCourseFilter, setStudentCourseFilter] = useState('');
  const [studentSearchTerm, setStudentSearchTerm] = useState('');
  const [defaultersOnly, setDefaultersOnly] = useState(false);
  const [studentReports, setStudentReports] = useState([]);
  const [isLoadingStudents, setIsLoadingStudents] = useState(true);

  // Course report state
  const [courseSearchTerm, setCourseSearchTerm] = useState('');
  const [courseReports, setCourseReports] = useState([]);
  const [isLoadingCourses, setIsLoadingCourses] = useState(true);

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

  const loadStudentReport = useCallback(async () => {
    setIsLoadingStudents(true);
    try {
      const res = await api.reports.getStudents(studentCourseFilter);
      if (res.success && Array.isArray(res.data)) {
        setStudentReports(res.data);
      }
    } catch (error) {
      showToast(error.message || 'Failed to load student report', 'error');
    } finally {
      setIsLoadingStudents(false);
    }
  }, [studentCourseFilter, showToast]);

  const loadCourseReport = useCallback(async () => {
    setIsLoadingCourses(true);
    try {
      const res = await api.reports.getCourses();
      if (res.success && Array.isArray(res.data)) {
        setCourseReports(res.data);
      }
    } catch (error) {
      showToast(error.message || 'Failed to load course report', 'error');
    } finally {
      setIsLoadingCourses(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadCourses();
    loadCourseReport();
  }, [loadCourses, loadCourseReport]);

  useEffect(() => {
    loadStudentReport();
  }, [loadStudentReport]);

  // Filter student reports
  const filteredStudents = useMemo(() => {
    const query = studentSearchTerm.trim().toLowerCase();
    return studentReports.filter((s) => {
      const matchesSearch =
        !query ||
        s.roll_no.toLowerCase().includes(query) ||
        s.full_name.toLowerCase().includes(query);

      const matchesDefaulters = !defaultersOnly || s.status === 'DEFAULTER';

      return matchesSearch && matchesDefaulters;
    });
  }, [studentReports, studentSearchTerm, defaultersOnly]);

  // Filter course reports
  const filteredCourses = useMemo(() => {
    const query = courseSearchTerm.trim().toLowerCase();
    return courseReports.filter((c) => {
      return (
        !query ||
        c.course_id.toLowerCase().includes(query) ||
        c.course_name.toLowerCase().includes(query) ||
        c.faculty_in_charge.toLowerCase().includes(query)
      );
    });
  }, [courseReports, courseSearchTerm]);

  const formatPct = (pct) => {
    if (pct === undefined || pct === null || isNaN(pct)) return '0.0%';
    return `${Number(pct).toFixed(1)}%`;
  };

  const escapeCsv = (str) => {
    if (str === null || str === undefined) return '';
    return String(str).replace(/"/g, '""');
  };

  const downloadCsvFile = (content, filename) => {
    const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const timestamp = new Date().toISOString().split('T')[0];

    if (activeTab === 'student') {
      if (studentReports.length === 0) {
        showToast('No student data available to export.', 'warning');
        return;
      }

      const headers = [
        'Roll Number',
        'Full Name',
        'Semester',
        'Batch',
        'Total Lectures',
        'Attended',
        'Absent',
        'Attendance Percentage',
        'Status'
      ];
      const rows = studentReports.map((s) => [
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
      showToast(`📥 Exported ${studentReports.length} student records to CSV.`, 'success', 'Export Successful');
    } else {
      if (courseReports.length === 0) {
        showToast('No course data available to export.', 'warning');
        return;
      }

      const headers = [
        'Course ID',
        'Course Name',
        'Faculty In Charge',
        'Total Enrolled',
        'Conducted Sessions',
        'Class Average Percentage',
        'Defaulter Count'
      ];
      const rows = courseReports.map((c) => [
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
      showToast(`📥 Exported ${courseReports.length} course summaries to CSV.`, 'success', 'Export Successful');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <main className="main-wrapper">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Departmental Reports &amp; Analytics</h1>
          <p className="page-subtitle">Academic audits, NAAC accreditation records, and term-end examination clearance</p>
        </div>

        <div className="header-actions">
          <button className="btn btn-primary" id="btnExportCsv" onClick={handleExportCsv}>
            <span>📥 Export to CSV</span>
          </button>
          <button className="btn btn-secondary" id="btnPrintReport" onClick={handlePrint}>
            <span>🖨️ Print Report</span>
          </button>
        </div>
      </div>

      {/* Tabbed Navigation */}
      <div className="tab-nav">
        <button
          className={`tab-btn ${activeTab === 'student' ? 'active' : ''}`}
          id="tabStudentBtn"
          onClick={() => setActiveTab('student')}
        >
          <span>👥 Student-Wise Report</span>
        </button>
        <button
          className={`tab-btn ${activeTab === 'course' ? 'active' : ''}`}
          id="tabCourseBtn"
          onClick={() => setActiveTab('course')}
        >
          <span>📚 Course-Wise Summary</span>
        </button>
      </div>

      {/* TAB 1: Student-Wise Report Panel */}
      {activeTab === 'student' && (
        <div id="tabStudentPanel" className="tab-panel">
          {/* Toolbar Filters */}
          <div className="card" style={{ marginBottom: '1.25rem' }}>
            <div className="card-body" style={{ padding: '1rem 1.25rem' }}>
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flex: 1, minWidth: '300px', flexWrap: 'wrap' }}>
                  {/* Course Filter */}
                  <select
                    className="form-select"
                    id="studentReportCourseFilter"
                    style={{ maxWidth: '240px' }}
                    aria-label="Select Course"
                    value={studentCourseFilter}
                    onChange={(e) => setStudentCourseFilter(e.target.value)}
                  >
                    <option value="">All Courses Combined</option>
                    {courses.map((c) => (
                      <option key={c.course_id} value={c.course_id}>
                        {c.course_id} — {c.course_name}
                      </option>
                    ))}
                  </select>

                  {/* Live Search Input */}
                  <div className="search-box" style={{ maxWidth: '320px' }}>
                    <span className="search-icon">🔍</span>
                    <input
                      type="text"
                      id="studentReportSearchInput"
                      className="form-input search-input"
                      placeholder="Filter student or roll no..."
                      value={studentSearchTerm}
                      onChange={(e) => setStudentSearchTerm(e.target.value)}
                      autoComplete="off"
                    />
                  </div>

                  {/* Defaulters Only Checkbox */}
                  <label style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    fontSize: '0.875rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    color: 'var(--status-danger-text)',
                    backgroundColor: 'var(--status-danger-bg)',
                    padding: '0.5rem 0.875rem',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--status-danger-border)'
                  }}>
                    <input
                      type="checkbox"
                      id="chkDefaultersOnly"
                      style={{ cursor: 'pointer', width: '16px', height: '16px', accentColor: 'var(--status-danger)' }}
                      checked={defaultersOnly}
                      onChange={(e) => setDefaultersOnly(e.target.checked)}
                    />
                    <span>Show Defaulters Only (&lt; 75%)</span>
                  </label>
                </div>

                {/* Tally */}
                <div id="studentReportTally" className="tally-pill tally-total">
                  <span>Roster Records:</span>
                  <strong id="studentReportTallyText">{filteredStudents.length} of {studentReports.length}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Table Card */}
          <div className="card">
            <div className="table-responsive">
              <table className="data-table" id="studentReportTable">
                <thead>
                  <tr>
                    <th style={{ width: '110px' }}>Roll No</th>
                    <th>Student Name</th>
                    <th style={{ width: '150px', textAlign: 'center' }}>Total Lectures</th>
                    <th style={{ width: '120px', textAlign: 'center' }}>Attended</th>
                    <th style={{ width: '120px', textAlign: 'center' }}>Absent</th>
                    <th style={{ width: '130px', textAlign: 'center' }}>Percentage</th>
                    <th style={{ width: '140px', textAlign: 'center' }}>Status</th>
                  </tr>
                </thead>
                <tbody id="studentReportTableBody">
                  {isLoadingStudents ? (
                    <tr>
                      <td colSpan={7} className="loading-container">
                        <span className="spinner"></span>
                        <span>Generating student attendance matrix...</span>
                      </td>
                    </tr>
                  ) : filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={7}>
                        <div className="empty-state">
                          <div className="empty-icon">📊</div>
                          <div className="empty-title">No Matching Records</div>
                          <div className="empty-description">No students matched your search or filter options.</div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((s) => {
                      const isDefaulter = s.status === 'DEFAULTER';
                      return (
                        <tr key={s.roll_no}>
                          <td>
                            <span style={{
                              fontFamily: 'var(--font-mono)',
                              fontWeight: 600,
                              color: isDefaulter ? 'var(--status-danger)' : 'var(--primary)'
                            }}>
                              {s.roll_no}
                            </span>
                          </td>
                          <td>
                            <div style={{ fontWeight: 500 }}>{s.full_name}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              Sem {s.semester} | {s.batch_id}
                            </div>
                          </td>
                          <td style={{ textAlign: 'center', fontWeight: 500 }}>
                            {s.total_lectures} {s.total_lectures === 1 ? 'lecture' : 'lectures'}
                          </td>
                          <td style={{ textAlign: 'center', color: 'var(--status-safe)', fontWeight: 600 }}>
                            {s.attended}
                          </td>
                          <td style={{ textAlign: 'center', color: s.absent > 0 ? 'var(--status-danger)' : 'var(--text-muted)', fontWeight: 600 }}>
                            {s.absent}
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <span style={{
                              fontWeight: 700,
                              fontSize: '1.05rem',
                              color: isDefaulter ? 'var(--status-danger)' : 'var(--status-safe)'
                            }}>
                              {formatPct(s.percentage)}
                            </span>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            {isDefaulter ? (
                              <span className="badge badge-defaulter">
                                <span className="badge-dot"></span> DEFAULTER
                              </span>
                            ) : (
                              <span className="badge badge-safe">
                                <span className="badge-dot"></span> SAFE
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Course-Wise Report Panel */}
      {activeTab === 'course' && (
        <div id="tabCoursePanel" className="tab-panel">
          {/* Toolbar Filters */}
          <div className="card" style={{ marginBottom: '1.25rem' }}>
            <div className="card-body" style={{ padding: '1rem 1.25rem' }}>
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <div className="search-box" style={{ maxWidth: '440px' }}>
                  <span className="search-icon">🔍</span>
                  <input
                    type="text"
                    id="courseReportSearchInput"
                    className="form-input search-input"
                    placeholder="Search courses by code, name, or faculty..."
                    value={courseSearchTerm}
                    onChange={(e) => setCourseSearchTerm(e.target.value)}
                    autoComplete="off"
                  />
                </div>

                <div id="courseReportTally" className="tally-pill tally-total">
                  <span>Courses:</span>
                  <strong id="courseReportTallyText">{filteredCourses.length} of {courseReports.length}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Table Card */}
          <div className="card">
            <div className="table-responsive">
              <table className="data-table" id="courseReportTable">
                <thead>
                  <tr>
                    <th style={{ width: '120px' }}>Course ID</th>
                    <th>Course / Subject Name</th>
                    <th>Faculty In Charge</th>
                    <th style={{ width: '140px', textAlign: 'center' }}>Total Enrolled</th>
                    <th style={{ width: '150px', textAlign: 'center' }}>Conducted Sessions</th>
                    <th style={{ width: '140px', textAlign: 'center' }}>Class Avg %</th>
                    <th style={{ width: '150px', textAlign: 'center' }}>Defaulter Count</th>
                  </tr>
                </thead>
                <tbody id="courseReportTableBody">
                  {isLoadingCourses ? (
                    <tr>
                      <td colSpan={7} className="loading-container">
                        <span className="spinner"></span>
                        <span>Generating departmental course summary...</span>
                      </td>
                    </tr>
                  ) : filteredCourses.length === 0 ? (
                    <tr>
                      <td colSpan={7}>
                        <div className="empty-state">
                          <div className="empty-icon">📚</div>
                          <div className="empty-title">No Courses Match</div>
                          <div className="empty-description">Try a different subject or faculty name.</div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredCourses.map((c) => {
                      const avgPct = c.average_attendance || 0.0;
                      const conducted = c.lectures_conducted || 0;

                      return (
                        <tr key={c.course_id}>
                          <td>
                            <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--primary)' }}>
                              {c.course_id}
                            </span>
                          </td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{c.course_name}</div>
                          </td>
                          <td>
                            <div style={{ color: 'var(--text-muted)' }}>{c.faculty_in_charge}</div>
                          </td>
                          <td style={{ textAlign: 'center', fontWeight: 500 }}>
                            {c.total_enrolled} students
                          </td>
                          <td style={{ textAlign: 'center', fontWeight: 500 }}>
                            {conducted} sessions
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <span style={{
                              fontWeight: 700,
                              color: conducted > 0 && avgPct >= 75 ? 'var(--status-safe)' : 'var(--text-main)'
                            }}>
                              {formatPct(avgPct)}
                            </span>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            {c.defaulters > 0 ? (
                              <span className="badge badge-defaulter">
                                <span className="badge-dot"></span> {c.defaulters} Defaulters
                              </span>
                            ) : (
                              <span className="badge badge-safe">
                                <span className="badge-dot"></span> 0 Defaulters
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
