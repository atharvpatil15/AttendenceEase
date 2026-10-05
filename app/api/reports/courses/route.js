import { NextResponse } from 'next/server';
import db from '@/lib/db';
import {
  calculatePercentage,
  DEFAULT_THRESHOLD
} from '@/lib/attendanceCalculator';

export const dynamic = 'force-dynamic';

export async function GET() {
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

    return NextResponse.json({
      success: true,
      count: reportData.length,
      data: reportData
    }, { status: 200 });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: error.message || 'An error occurred while generating course report.'
      }
    }, { status: 500 });
  }
}
