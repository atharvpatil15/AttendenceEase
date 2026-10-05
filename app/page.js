'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import { useToast } from './components/ToastContext';
import { calculatePercentage } from '@/lib/attendanceCalculator';

export default function DashboardPage() {
  const { showToast } = useToast();
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [kpis, setKpis] = useState({
    total_students: '--',
    lectures_conducted: '--',
    average_class_attendance: 0.0,
    defaulter_count: '--'
  });
  const [coursesReport, setCoursesReport] = useState([]);
  const [isLoadingCourses, setIsLoadingCourses] = useState(true);
  const [isLoadingKpis, setIsLoadingKpis] = useState(true);

  const loadCourses = useCallback(async () => {
    try {
      const res = await api.courses.getAll();
      if (res.success && Array.isArray(res.data)) {
        setCourses(res.data);
      }
    } catch (err) {
      showToast(err.message || 'Failed to load courses', 'error');
    }
  }, [showToast]);

  const loadKpis = useCallback(async (courseId = '') => {
    setIsLoadingKpis(true);
    try {
      const res = await api.analytics.getDashboard(courseId);
      if (res.success && res.data) {
        setKpis(res.data);
      }
    } catch (err) {
      showToast(err.message || 'Failed to load KPIs', 'error');
    } finally {
      setIsLoadingKpis(false);
    }
  }, [showToast]);

  const loadCoursesReport = useCallback(async () => {
    setIsLoadingCourses(true);
    try {
      const res = await api.reports.getCourses();
      if (res.success && Array.isArray(res.data)) {
        setCoursesReport(res.data);
      }
    } catch (err) {
      showToast(err.message || 'Failed to load courses report', 'error');
    } finally {
      setIsLoadingCourses(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadCourses();
    loadKpis();
    loadCoursesReport();
  }, [loadCourses, loadKpis, loadCoursesReport]);

  const handleCourseFilterChange = (e) => {
    const val = e.target.value;
    setSelectedCourse(val);
    loadKpis(val);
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
          <h1 className="page-title">Department Dashboard</h1>
          <p className="page-subtitle" id="dashboardSubtext">
            Department of Computer Science &amp; IT — Real-Time Academic Intelligence
          </p>
        </div>

        <div className="header-actions">
          <select
            className="form-select"
            id="courseFilter"
            style={{ minWidth: '220px' }}
            aria-label="Filter Course"
            value={selectedCourse}
            onChange={handleCourseFilterChange}
          >
            <option value="">All Courses Combined</option>
            {courses.map((c) => (
              <option key={c.course_id} value={c.course_id}>
                {c.course_id} — {c.course_name}
              </option>
            ))}
          </select>
          <Link href="/attendance" className="btn btn-primary">
            <span>⚡ Mark Today&apos;s Attendance</span>
          </Link>
        </div>
      </div>

      {/* KPI Metric Cards Grid */}
      <div className="metric-grid" id="kpiGrid">
        <div className="metric-card">
          <div className="metric-header">
            <span className="metric-label">Total Enrolled</span>
            <div className="metric-icon-wrap metric-icon-blue">👥</div>
          </div>
          <div className="metric-value" id="kpiTotalStudents">
            {isLoadingKpis ? '--' : kpis.total_students}
          </div>
          <div className="metric-subtext">Registered Department Students</div>
        </div>

        <div className="metric-card">
          <div className="metric-header">
            <span className="metric-label">Lectures Conducted</span>
            <div className="metric-icon-wrap metric-icon-blue">📚</div>
          </div>
          <div className="metric-value" id="kpiLectures">
            {isLoadingKpis ? '--' : kpis.lectures_conducted}
          </div>
          <div className="metric-subtext">Total Classroom Sessions</div>
        </div>

        <div className="metric-card">
          <div className="metric-header">
            <span className="metric-label">Class Attendance Avg</span>
            <div className="metric-icon-wrap metric-icon-green">📊</div>
          </div>
          <div className="metric-value" id="kpiClassAvg">
            {isLoadingKpis ? '--%' : formatPct(kpis.average_class_attendance)}
          </div>
          <div className="metric-subtext">Overall Departmental Attendance</div>
        </div>

        <div className="metric-card">
          <div className="metric-header">
            <span className="metric-label">Defaulters (&lt;75%)</span>
            <div className="metric-icon-wrap metric-icon-red">🚨</div>
          </div>
          <div className="metric-value" id="kpiDefaulters" style={{ color: 'var(--status-danger)' }}>
            {isLoadingKpis ? '--' : kpis.defaulter_count}
          </div>
          <div className="metric-subtext">Critical Attention Required</div>
        </div>
      </div>

      {/* Quick Action Launchpad */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Quick Action Launchpad</h2>
          <span className="badge badge-safe">Academic Year 2026-27</span>
        </div>
        <div className="card-body">
          <div className="launchpad-grid">
            <Link href="/attendance" className="launchpad-tile launchpad-tile-primary">
              <div className="launchpad-icon">⚡</div>
              <div>
                <div className="launchpad-title">Mark Attendance</div>
                <div className="launchpad-desc">1-Click rapid roster entry &amp; status toggles</div>
              </div>
            </Link>

            <Link href="/defaulters" className="launchpad-tile" style={{ borderLeft: '3px solid var(--status-danger)' }}>
              <div className="launchpad-icon" style={{ background: 'var(--status-danger-bg)', color: 'var(--status-danger)' }}>🚨</div>
              <div>
                <div className="launchpad-title" style={{ color: 'var(--status-danger)' }}>Defaulter Registry</div>
                <div className="launchpad-desc">Students &lt; 75% threshold &amp; warning notices</div>
              </div>
            </Link>

            <Link href="/students" className="launchpad-tile">
              <div className="launchpad-icon" style={{ background: 'var(--primary-light)', color: 'var(--primary)' }}>👥</div>
              <div>
                <div className="launchpad-title">Student Roster</div>
                <div className="launchpad-desc">Manage enrollments, batches &amp; contacts</div>
              </div>
            </Link>

            <Link href="/reports" className="launchpad-tile">
              <div className="launchpad-icon" style={{ background: 'var(--bg-subtle)', color: 'var(--text-main)' }}>📑</div>
              <div>
                <div className="launchpad-title">Reports &amp; Analytics</div>
                <div className="launchpad-desc">Student/course summaries &amp; CSV export</div>
              </div>
            </Link>
          </div>
        </div>
      </div>

      {/* Active Courses Overview Table */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Registered Academic Courses</h2>
          <Link href="/courses" className="btn btn-sm btn-secondary">Manage Courses &rarr;</Link>
        </div>
        <div className="table-responsive">
          <table className="data-table" id="coursesTable">
            <thead>
              <tr>
                <th style={{ width: '130px' }}>Course ID</th>
                <th>Course Name</th>
                <th>Faculty In Charge</th>
                <th style={{ width: '110px', textAlign: 'center' }}>Enrolled</th>
                <th style={{ width: '120px', textAlign: 'center' }}>Conducted</th>
                <th style={{ width: '120px', textAlign: 'center' }}>Class Avg %</th>
                <th style={{ width: '140px', textAlign: 'center' }}>Defaulters</th>
                <th style={{ width: '120px', textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody id="coursesTableBody">
              {isLoadingCourses ? (
                <tr>
                  <td colSpan={8} className="loading-container">
                    <span className="spinner"></span>
                    <span>Loading active departmental courses...</span>
                  </td>
                </tr>
              ) : coursesReport.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--text-muted)' }}>
                    No courses registered yet.
                  </td>
                </tr>
              ) : (
                coursesReport.map((c) => {
                  const conducted = c.lectures_conducted || 0;
                  const avg = c.average_attendance || 0;
                  return (
                    <tr key={c.course_id}>
                      <td>
                        <span className="course-badge">{c.course_id}</span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 500, color: 'var(--text-main)' }}>{c.course_name}</div>
                      </td>
                      <td>
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                          👨‍🏫 {c.faculty_in_charge}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center', fontWeight: 500 }}>{c.total_enrolled}</td>
                      <td style={{ textAlign: 'center' }}>
                        <span className="badge" style={{ background: 'var(--bg-subtle)', color: 'var(--text-main)' }}>
                          {conducted} {conducted === 1 ? 'session' : 'sessions'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span
                          style={{
                            fontFamily: 'var(--font-display)',
                            fontWeight: 600,
                            color: conducted > 0 && avg >= 75 ? 'var(--status-safe-text)' : 'var(--text-main)'
                          }}
                        >
                          {formatPct(avg)}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        {c.defaulters > 0 ? (
                          <span className="badge badge-defaulter">
                            <span className="badge-dot"></span> {c.defaulters} Students
                          </span>
                        ) : conducted > 0 ? (
                          <span className="badge badge-safe">
                            <span className="badge-dot"></span> 0 Students
                          </span>
                        ) : (
                          <span style={{ fontSize: '0.8125rem', color: 'var(--text-light)' }}>None</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <Link
                          href={`/attendance?course_id=${encodeURIComponent(c.course_id)}`}
                          className="btn btn-sm btn-primary"
                        >
                          ⚡ Mark
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
