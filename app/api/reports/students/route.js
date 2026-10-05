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

    const students = db.query(
      'SELECT roll_no, full_name, semester, batch_id FROM students ORDER BY roll_no ASC'
    );

    let totalLectures = 0;
    let courseInfo = null;

    if (cleanCourseId) {
      courseInfo = db.get('SELECT * FROM courses WHERE LOWER(course_id) = LOWER(?)', cleanCourseId);
      if (!courseInfo) {
        return NextResponse.json({
          success: false,
          error: {
            code: 'COURSE_NOT_FOUND',
            message: `Course with ID '${cleanCourseId}' was not found.`
          }
        }, { status: 404 });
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
        message: error.message || 'An error occurred while generating student report.'
      }
    }, { status: 500 });
  }
}
