import { NextResponse } from 'next/server';
import db from '@/lib/db';
import {
  calculatePercentage,
  generateWarningMessage,
  DEFAULT_THRESHOLD
} from '@/lib/attendanceCalculator';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const course_id = searchParams.get('course_id');
    const threshold = searchParams.get('threshold');
    const cleanCourseId = course_id && course_id.trim() !== '' ? course_id.trim().toUpperCase() : null;

    let targetThreshold = DEFAULT_THRESHOLD;
    if (threshold !== null && threshold !== undefined && threshold !== '') {
      const parsed = parseFloat(threshold);
      if (!isNaN(parsed) && parsed >= 0 && parsed <= 100) {
        targetThreshold = parsed;
      }
    }

    let courses = [];
    if (cleanCourseId) {
      const found = db.get('SELECT * FROM courses WHERE LOWER(course_id) = LOWER(?)', cleanCourseId);
      if (!found) {
        return NextResponse.json({
          success: false,
          error: {
            code: 'COURSE_NOT_FOUND',
            message: `Course with ID '${cleanCourseId}' was not found.`
          }
        }, { status: 404 });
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

    defaulters.sort((a, b) => a.percentage - b.percentage || a.roll_no.localeCompare(b.roll_no));

    return NextResponse.json({
      success: true,
      threshold: targetThreshold,
      defaulter_count: defaulters.length,
      defaulters: defaulters
    }, { status: 200 });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: error.message || 'An error occurred while fetching defaulters.'
      }
    }, { status: 500 });
  }
}
