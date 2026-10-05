import { NextResponse } from 'next/server';
import db from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const course_id = searchParams.get('course_id');

    if (!course_id) {
      return NextResponse.json({
        success: false,
        error: {
          code: 'MISSING_COURSE_ID',
          message: 'Query parameter "course_id" is required.'
        }
      }, { status: 400 });
    }

    const cleanCourse = course_id.trim().toUpperCase();

    const sessions = db.query(
      `SELECT 
        attendance_date,
        COUNT(*) as total_students,
        SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) as present_count,
        SUM(CASE WHEN status = 'Absent' THEN 1 ELSE 0 END) as absent_count
       FROM attendance_logs 
       WHERE LOWER(course_id) = LOWER(?)
       GROUP BY attendance_date
       ORDER BY attendance_date DESC`,
      cleanCourse
    );

    return NextResponse.json({
      success: true,
      course_id: cleanCourse,
      count: sessions.length,
      data: sessions
    }, { status: 200 });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: error.message || 'An error occurred while fetching session dates.'
      }
    }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const { searchParams } = new URL(request.url);
    const course_id = searchParams.get('course_id');
    const attendance_date = searchParams.get('attendance_date');

    if (!course_id || !attendance_date) {
      return NextResponse.json({
        success: false,
        error: {
          code: 'MISSING_PARAMS',
          message: 'Both "course_id" and "attendance_date" are required to delete a session.'
        }
      }, { status: 400 });
    }

    const cleanCourse = course_id.trim().toUpperCase();
    const cleanDate = attendance_date.trim();

    const deleted = db.run(
      `DELETE FROM attendance_logs 
       WHERE LOWER(course_id) = LOWER(?) AND attendance_date = ?`,
      cleanCourse, cleanDate
    );

    return NextResponse.json({
      success: true,
      message: `Session on ${cleanDate} for course ${cleanCourse} deleted (${deleted.changes} records removed).`
    }, { status: 200 });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: error.message || 'An error occurred while deleting session.'
      }
    }, { status: 500 });
  }
}
