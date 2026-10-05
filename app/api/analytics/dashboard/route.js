import { NextResponse } from 'next/server';
import db from '@/lib/db';
import {
  calculatePercentage,
  getAttendanceStatus,
  DEFAULT_THRESHOLD
} from '@/lib/attendanceCalculator';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const course_id = searchParams.get('course_id');
    const cleanCourseId = course_id && course_id.trim() !== '' ? course_id.trim().toUpperCase() : null;

    const totalStudentsResult = db.get('SELECT COUNT(*) as count FROM students');
    const totalStudents = totalStudentsResult ? totalStudentsResult.count : 0;

    let lecturesConducted = 0;
    let avgAttendance = 0.0;
    let defaulterCount = 0;
    let safeCount = totalStudents;

    if (cleanCourseId) {
      const conductedRow = db.get(
        'SELECT COUNT(DISTINCT attendance_date) as count FROM attendance_logs WHERE LOWER(course_id) = LOWER(?)',
        cleanCourseId
      );
      lecturesConducted = conductedRow ? conductedRow.count : 0;

      if (lecturesConducted > 0) {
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

    return NextResponse.json({
      success: true,
      data: {
        total_students: totalStudents,
        lectures_conducted: lecturesConducted,
        average_class_attendance: avgAttendance,
        defaulter_count: defaulterCount,
        safe_count: safeCount
      }
    }, { status: 200 });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: error.message || 'An error occurred while fetching dashboard analytics.'
      }
    }, { status: 500 });
  }
}
