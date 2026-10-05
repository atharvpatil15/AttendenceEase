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
    const roll_no = searchParams.get('roll_no');
    const course_id = searchParams.get('course_id');

    if (!roll_no || !course_id) {
      return NextResponse.json({
        success: false,
        error: {
          code: 'MISSING_PARAMS',
          message: 'Both "roll_no" and "course_id" query parameters are required.'
        }
      }, { status: 400 });
    }

    const cleanRoll = roll_no.trim();
    const cleanCourse = course_id.trim().toUpperCase();

    const student = db.get('SELECT * FROM students WHERE LOWER(roll_no) = LOWER(?)', cleanRoll);
    if (!student) {
      return NextResponse.json({
        success: false,
        error: { code: 'STUDENT_NOT_FOUND', message: 'Student not found.' }
      }, { status: 404 });
    }

    const course = db.get('SELECT * FROM courses WHERE LOWER(course_id) = LOWER(?)', cleanCourse);
    if (!course) {
      return NextResponse.json({
        success: false,
        error: { code: 'COURSE_NOT_FOUND', message: 'Course not found.' }
      }, { status: 404 });
    }

    // Get all distinct attendance session dates for this course
    const allSessions = db.query(
      `SELECT DISTINCT attendance_date 
       FROM attendance_logs 
       WHERE LOWER(course_id) = LOWER(?) 
       ORDER BY attendance_date ASC`,
      cleanCourse
    );

    // Get student's specific logs
    const studentLogs = db.query(
      `SELECT attendance_date, status, created_at 
       FROM attendance_logs 
       WHERE LOWER(roll_no) = LOWER(?) AND LOWER(course_id) = LOWER(?) 
       ORDER BY attendance_date ASC`,
      cleanRoll, cleanCourse
    );

    const logMap = new Map();
    studentLogs.forEach((l) => logMap.set(l.attendance_date, l.status));

    const sessions = allSessions.map((s) => ({
      attendance_date: s.attendance_date,
      status: logMap.get(s.attendance_date) || 'Absent'
    }));

    const totalLectures = sessions.length;
    let attended = 0;
    sessions.forEach((s) => {
      if (s.status === 'Present') attended++;
    });

    const percentage = calculatePercentage(attended, totalLectures);
    const status = getAttendanceStatus(percentage, DEFAULT_THRESHOLD, totalLectures);

    // Minimum lectures needed to reach 75%
    const minNeededFor75 = Math.ceil(0.75 * totalLectures);
    const neededToSafe = Math.max(0, minNeededFor75 - attended);

    return NextResponse.json({
      success: true,
      data: {
        student,
        course,
        total_lectures: totalLectures,
        attended,
        absent: totalLectures - attended,
        percentage,
        status,
        min_needed_for_75: minNeededFor75,
        needed_to_safe: neededToSafe,
        sessions
      }
    }, { status: 200 });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: error.message || 'An error occurred while fetching student attendance.'
      }
    }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { roll_no, course_id, updates, condone_all, adjust_to_safe } = body;

    if (!roll_no || !course_id) {
      return NextResponse.json({
        success: false,
        error: {
          code: 'MISSING_PARAMS',
          message: 'Both "roll_no" and "course_id" are required.'
        }
      }, { status: 400 });
    }

    const cleanRoll = roll_no.trim();
    const cleanCourse = course_id.trim().toUpperCase();

    db.transaction(() => {
      if (condone_all) {
        // Mark all sessions for this student in this course as Present
        db.run(
          `UPDATE attendance_logs 
           SET status = 'Present' 
           WHERE LOWER(roll_no) = LOWER(?) AND LOWER(course_id) = LOWER(?)`,
          cleanRoll, cleanCourse
        );
      } else if (adjust_to_safe) {
        // Mark enough absent sessions as Present until attendance reaches 75%
        const absentLogs = db.query(
          `SELECT log_id, attendance_date 
           FROM attendance_logs 
           WHERE LOWER(roll_no) = LOWER(?) AND LOWER(course_id) = LOWER(?) AND status = 'Absent' 
           ORDER BY attendance_date ASC`,
          cleanRoll, cleanCourse
        );

        const totalRow = db.get(
          `SELECT COUNT(DISTINCT attendance_date) as count 
           FROM attendance_logs 
           WHERE LOWER(course_id) = LOWER(?)`,
          cleanCourse
        );
        const total = totalRow ? totalRow.count : 0;
        const attendedRow = db.get(
          `SELECT COUNT(*) as count 
           FROM attendance_logs 
           WHERE LOWER(roll_no) = LOWER(?) AND LOWER(course_id) = LOWER(?) AND status = 'Present'`,
          cleanRoll, cleanCourse
        );
        const currentAttended = attendedRow ? attendedRow.count : 0;
        const minNeeded = Math.ceil(0.75 * total);
        const diff = Math.max(0, minNeeded - currentAttended);

        for (let i = 0; i < Math.min(diff, absentLogs.length); i++) {
          db.run(
            `UPDATE attendance_logs 
             SET status = 'Present' 
             WHERE log_id = ?`,
            absentLogs[i].log_id
          );
        }
      } else if (Array.isArray(updates)) {
        // Apply manual individual date updates
        for (const item of updates) {
          if (item.attendance_date && (item.status === 'Present' || item.status === 'Absent')) {
            db.run(
              `INSERT INTO attendance_logs (roll_no, course_id, attendance_date, status) 
               VALUES (?, ?, ?, ?) 
               ON CONFLICT(roll_no, course_id, attendance_date) 
               DO UPDATE SET status = excluded.status`,
              cleanRoll, cleanCourse, item.attendance_date.trim(), item.status
            );
          }
        }
      }
    });

    // Compute updated stats
    const totalRow = db.get(
      `SELECT COUNT(DISTINCT attendance_date) as count 
       FROM attendance_logs 
       WHERE LOWER(course_id) = LOWER(?)`,
      cleanCourse
    );
    const totalLectures = totalRow ? totalRow.count : 0;

    const attendedRow = db.get(
      `SELECT COUNT(*) as count 
       FROM attendance_logs 
       WHERE LOWER(roll_no) = LOWER(?) AND LOWER(course_id) = LOWER(?) AND status = 'Present'`,
      cleanRoll, cleanCourse
    );
    const attended = attendedRow ? attendedRow.count : 0;

    const percentage = calculatePercentage(attended, totalLectures);
    const status = getAttendanceStatus(percentage, DEFAULT_THRESHOLD, totalLectures);

    return NextResponse.json({
      success: true,
      message: `Attendance updated for student ${cleanRoll}. Current attendance: ${percentage.toFixed(1)}% (${status}).`,
      data: {
        roll_no: cleanRoll,
        course_id: cleanCourse,
        total_lectures: totalLectures,
        attended,
        absent: totalLectures - attended,
        percentage,
        status,
        is_defaulter: status === 'DEFAULTER'
      }
    }, { status: 200 });
  } catch (error) {
    console.error('[Student Attendance Adjustment Error]:', error);
    return NextResponse.json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: error.message || 'An error occurred while updating attendance.'
      }
    }, { status: 500 });
  }
}
