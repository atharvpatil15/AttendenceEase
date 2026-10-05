import db from '../services/db.js';
import {
  calculatePercentage,
  getAttendanceStatus,
  generateWarningMessage,
  DEFAULT_THRESHOLD
} from '../utils/attendanceCalculator.js';

/**
 * GET /api/analytics/dashboard
 * Returns primary KPI metrics for the overview dashboard.
 */
export function getDashboardKPIs(req, res, next) {
  try {
    const { course_id } = req.query;
    const cleanCourseId = course_id && course_id.trim() !== '' ? course_id.trim().toUpperCase() : null;

    // Total enrolled students
    const totalStudentsResult = db.get('SELECT COUNT(*) as count FROM students');
    const totalStudents = totalStudentsResult ? totalStudentsResult.count : 0;

    let lecturesConducted = 0;
    let avgAttendance = 0.0;
    let defaulterCount = 0;
    let safeCount = totalStudents;

    if (cleanCourseId) {
      // Metrics for specific course
      const conductedRow = db.get(
        'SELECT COUNT(DISTINCT attendance_date) as count FROM attendance_logs WHERE LOWER(course_id) = LOWER(?)',
        cleanCourseId
      );
      lecturesConducted = conductedRow ? conductedRow.count : 0;

      if (lecturesConducted > 0) {
        // Average attendance for this course
        const logStats = db.get(
          `SELECT 
            COUNT(*) as total_logs,
            SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) as present_logs
           FROM attendance_logs 
           WHERE LOWER(course_id) = LOWER(?)`,
          cleanCourseId
        );

        if (logStats && logStats.total_logs > 0) {
          avgAttendance = calculatePercentage(logStats.present_logs, logStats.total_logs);
        }

        // Count defaulters (< 75.0%) for this course
        const studentStats = db.query(
          `SELECT 
            s.roll_no,
            SUM(CASE WHEN l.status = 'Present' THEN 1 ELSE 0 END) as attended
           FROM students s
           LEFT JOIN attendance_logs l 
             ON l.roll_no = s.roll_no AND LOWER(l.course_id) = LOWER(?)
           GROUP BY s.roll_no`,
          cleanCourseId
        );

        for (const s of studentStats) {
          const pct = calculatePercentage(s.attended || 0, lecturesConducted);
          if (getAttendanceStatus(pct, DEFAULT_THRESHOLD, lecturesConducted) === 'DEFAULTER') {
            defaulterCount++;
          }
        }
        safeCount = totalStudents - defaulterCount;
      }
    } else {
      // Overall metrics across all courses
      const conductedRow = db.get(
        `SELECT COUNT(DISTINCT course_id || '_' || attendance_date) as count FROM attendance_logs`
      );
      lecturesConducted = conductedRow ? conductedRow.count : 0;

      const logStats = db.get(
        `SELECT 
          COUNT(*) as total_logs,
          SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) as present_logs
         FROM attendance_logs`
      );

      if (logStats && logStats.total_logs > 0) {
        avgAttendance = calculatePercentage(logStats.present_logs, logStats.total_logs);
      }

      // Defaulter count across all active courses that have conducted >= 1 lecture
      // Find students whose overall aggregate or any active course attendance is below threshold
      const activeCourses = db.query(
        'SELECT course_id, COUNT(DISTINCT attendance_date) as conducted FROM attendance_logs GROUP BY course_id HAVING conducted > 0'
      );

      if (activeCourses.length > 0) {
        const defaulterRollNos = new Set();
        for (const c of activeCourses) {
          const stats = db.query(
            `SELECT 
              s.roll_no,
              SUM(CASE WHEN l.status = 'Present' THEN 1 ELSE 0 END) as attended
             FROM students s
             LEFT JOIN attendance_logs l 
               ON l.roll_no = s.roll_no AND l.course_id = ?
             GROUP BY s.roll_no`,
            c.course_id
          );
          for (const s of stats) {
            const pct = calculatePercentage(s.attended || 0, c.conducted);
            if (getAttendanceStatus(pct, DEFAULT_THRESHOLD, c.conducted) === 'DEFAULTER') {
              defaulterRollNos.add(s.roll_no);
            }
          }
        }
        defaulterCount = defaulterRollNos.size;
        safeCount = totalStudents - defaulterCount;
      }
    }

    res.status(200).json({
      success: true,
      data: {
        total_students: totalStudents,
        lectures_conducted: lecturesConducted,
        average_class_attendance: avgAttendance,
        defaulter_count: defaulterCount,
        safe_count: safeCount
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/analytics/defaulters
 * Retrieve list of students falling strictly below the attendance threshold (< 75.0%).
 */
export function getDefaulters(req, res, next) {
  try {
    const { course_id, threshold } = req.query;
    const cleanCourseId = course_id && course_id.trim() !== '' ? course_id.trim().toUpperCase() : null;

    let targetThreshold = DEFAULT_THRESHOLD;
    if (threshold !== undefined && threshold !== '') {
      const parsed = parseFloat(threshold);
      if (!isNaN(parsed) && parsed >= 0 && parsed <= 100) {
        targetThreshold = parsed;
      }
    }

    // Courses to analyze
    let courses = [];
    if (cleanCourseId) {
      const found = db.get('SELECT * FROM courses WHERE LOWER(course_id) = LOWER(?)', cleanCourseId);
      if (!found) {
        return res.status(404).json({
          success: false,
          error: {
            code: 'COURSE_NOT_FOUND',
            message: `Course with ID '${cleanCourseId}' was not found.`
          }
        });
      }
      courses = [found];
    } else {
      courses = db.query('SELECT * FROM courses ORDER BY course_id ASC');
    }

    const defaulters = [];

    for (const course of courses) {
      const conductedRow = db.get(
        'SELECT COUNT(DISTINCT attendance_date) as count FROM attendance_logs WHERE course_id = ?',
        course.course_id
      );
      const conducted = conductedRow ? conductedRow.count : 0;

      // If zero lectures conducted, nobody is a defaulter (MATH-01 edge case)
      if (conducted === 0) {
        continue;
      }

      const records = db.query(
        `SELECT 
          s.roll_no,
          s.full_name,
          SUM(CASE WHEN l.status = 'Present' THEN 1 ELSE 0 END) as attended
         FROM students s
         LEFT JOIN attendance_logs l 
           ON l.roll_no = s.roll_no AND l.course_id = ?
         GROUP BY s.roll_no, s.full_name
         ORDER BY s.roll_no ASC`,
        course.course_id
      );

      for (const rec of records) {
        const attended = rec.attended || 0;
        const pct = calculatePercentage(attended, conducted);

        // Strict 75.0% Rule: Only strictly below threshold is a defaulter.
        // Exactly 75.0% is SAFE.
        if (pct < targetThreshold) {
          defaulters.push({
            roll_no: rec.roll_no,
            full_name: rec.full_name,
            course_id: course.course_id,
            course_name: course.course_name,
            lectures_conducted: conducted,
            lectures_attended: attended,
            percentage: pct,
            status: 'DEFAULTER',
            warning_notice_generated: true,
            warning_message: generateWarningMessage(pct, targetThreshold)
          });
        }
      }
    }

    // Sort by lowest percentage first, then by roll_no
    defaulters.sort((a, b) => a.percentage - b.percentage || a.roll_no.localeCompare(b.roll_no));

    res.status(200).json({
      success: true,
      threshold: targetThreshold,
      defaulter_count: defaulters.length,
      defaulters: defaulters
    });
  } catch (error) {
    next(error);
  }
}
