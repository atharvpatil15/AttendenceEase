import db from '../services/db.js';
import {
  calculatePercentage,
  getAttendanceStatus,
  DEFAULT_THRESHOLD
} from '../utils/attendanceCalculator.js';

/**
 * GET /api/reports/students
 * Student-wise attendance summary report (filterable by course).
 */
export function getStudentReport(req, res, next) {
  try {
    const { course_id } = req.query;
    const cleanCourseId = course_id && course_id.trim() !== '' ? course_id.trim().toUpperCase() : null;

    const students = db.query(
      'SELECT roll_no, full_name, semester, batch_id FROM students ORDER BY roll_no ASC'
    );

    let totalLectures = 0;
    let courseInfo = null;

    if (cleanCourseId) {
      courseInfo = db.get('SELECT * FROM courses WHERE LOWER(course_id) = LOWER(?)', cleanCourseId);
      if (!courseInfo) {
        return res.status(404).json({
          success: false,
          error: {
            code: 'COURSE_NOT_FOUND',
            message: `Course with ID '${cleanCourseId}' was not found.`
          }
        });
      }

      const conductedRow = db.get(
        'SELECT COUNT(DISTINCT attendance_date) as count FROM attendance_logs WHERE LOWER(course_id) = LOWER(?)',
        cleanCourseId
      );
      totalLectures = conductedRow ? conductedRow.count : 0;
    } else {
      const conductedRow = db.get(
        `SELECT COUNT(DISTINCT course_id || '_' || attendance_date) as count FROM attendance_logs`
      );
      totalLectures = conductedRow ? conductedRow.count : 0;
    }

    const reportData = students.map((student) => {
      let attended = 0;

      if (cleanCourseId) {
        const row = db.get(
          `SELECT COUNT(*) as count 
           FROM attendance_logs 
           WHERE LOWER(roll_no) = LOWER(?) AND LOWER(course_id) = LOWER(?) AND status = 'Present'`,
          student.roll_no, cleanCourseId
        );
        attended = row ? row.count : 0;
      } else {
        const row = db.get(
          `SELECT COUNT(*) as count 
           FROM attendance_logs 
           WHERE LOWER(roll_no) = LOWER(?) AND status = 'Present'`,
          student.roll_no
        );
        attended = row ? row.count : 0;
      }

      const absent = Math.max(0, totalLectures - attended);
      const percentage = calculatePercentage(attended, totalLectures);
      const status = getAttendanceStatus(percentage, DEFAULT_THRESHOLD, totalLectures);

      const entry = {
        roll_no: student.roll_no,
        full_name: student.full_name,
        semester: student.semester,
        batch_id: student.batch_id,
        total_lectures: totalLectures,
        attended: attended,
        absent: absent,
        percentage: percentage,
        status: status
      };

      if (courseInfo) {
        entry.course_id = courseInfo.course_id;
        entry.course_name = courseInfo.course_name;
      }

      return entry;
    });

    res.status(200).json({
      success: true,
      count: reportData.length,
      data: reportData
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/reports/courses
 * Course-wise departmental performance summary report.
 */
export function getCourseReport(req, res, next) {
  try {
    const courses = db.query('SELECT * FROM courses ORDER BY course_id ASC');
    const totalStudentsRow = db.get('SELECT COUNT(*) as count FROM students');
    const totalEnrolled = totalStudentsRow ? totalStudentsRow.count : 0;

    const reportData = courses.map((course) => {
      const conductedRow = db.get(
        'SELECT COUNT(DISTINCT attendance_date) as count FROM attendance_logs WHERE course_id = ?',
        course.course_id
      );
      const conducted = conductedRow ? conductedRow.count : 0;

      let avgAttendance = 0.0;
      let defaulters = 0;

      if (conducted > 0) {
        const logStats = db.get(
          `SELECT 
            COUNT(*) as total_logs,
            SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) as present_logs
           FROM attendance_logs 
           WHERE course_id = ?`,
          course.course_id
        );

        if (logStats && logStats.total_logs > 0) {
          avgAttendance = calculatePercentage(logStats.present_logs, logStats.total_logs);
        }

        const studentStats = db.query(
          `SELECT 
            s.roll_no,
            SUM(CASE WHEN l.status = 'Present' THEN 1 ELSE 0 END) as attended
           FROM students s
           LEFT JOIN attendance_logs l 
             ON l.roll_no = s.roll_no AND l.course_id = ?
           GROUP BY s.roll_no`,
          course.course_id
        );

        for (const s of studentStats) {
          const pct = calculatePercentage(s.attended || 0, conducted);
          if (pct < DEFAULT_THRESHOLD) {
            defaulters++;
          }
        }
      }

      return {
        course_id: course.course_id,
        course_name: course.course_name,
        faculty_in_charge: course.faculty_in_charge,
        total_enrolled: totalEnrolled,
        lectures_conducted: conducted,
        average_attendance: avgAttendance,
        defaulters: defaulters
      };
    });

    res.status(200).json({
      success: true,
      count: reportData.length,
      data: reportData
    });
  } catch (error) {
    next(error);
  }
}
