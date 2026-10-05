import db from '../services/db.js';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * GET /api/attendance
 * Retrieve attendance status for all students for a specific course and date.
 * If not previously marked, returns roster initialized with default states.
 */
export function getAttendance(req, res, next) {
  try {
    const { course_id, attendance_date } = req.query;

    if (!course_id || typeof course_id !== 'string' || course_id.trim() === '') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_COURSE_ID',
          message: 'Query parameter "course_id" is required.'
        }
      });
    }

    if (!attendance_date || !DATE_REGEX.test(attendance_date.trim())) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_DATE_FORMAT',
          message: 'Query parameter "attendance_date" is required and must follow YYYY-MM-DD format.'
        }
      });
    }

    const cleanCourseId = course_id.trim().toUpperCase();
    const cleanDate = attendance_date.trim();

    // Verify course exists
    const course = db.get('SELECT * FROM courses WHERE LOWER(course_id) = LOWER(?)', cleanCourseId);
    if (!course) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'COURSE_NOT_FOUND',
          message: `Course with ID '${cleanCourseId}' was not found.`
        }
      });
    }

    // Fetch all enrolled students
    const students = db.query(
      'SELECT roll_no, full_name, semester, batch_id FROM students ORDER BY roll_no ASC'
    );

    // Fetch existing attendance logs for this course and date
    const logs = db.query(
      `SELECT roll_no, status, created_at 
       FROM attendance_logs 
       WHERE course_id = ? AND attendance_date = ?`,
      cleanCourseId, cleanDate
    );

    const logMap = new Map();
    for (const log of logs) {
      logMap.set(log.roll_no, log.status);
    }

    const isSaved = logs.length > 0;
    let presentCount = 0;
    let absentCount = 0;

    const records = students.map((student) => {
      let status;
      if (isSaved) {
        status = logMap.get(student.roll_no) || 'Present';
      } else {
        // Default ready for 1-click marking
        status = 'Present';
      }

      if (status === 'Present') {
        presentCount++;
      } else if (status === 'Absent') {
        absentCount++;
      }

      return {
        roll_no: student.roll_no,
        full_name: student.full_name,
        semester: student.semester,
        batch_id: student.batch_id,
        status: status
      };
    });

    res.status(200).json({
      success: true,
      course_id: cleanCourseId,
      course_name: course.course_name,
      attendance_date: cleanDate,
      is_saved: isSaved,
      total_students: students.length,
      present_count: isSaved ? presentCount : 0,
      absent_count: isSaved ? absentCount : 0,
      records: records
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/attendance
 * Save or upsert bulk attendance records in an atomic transaction.
 */
export function saveAttendance(req, res, next) {
  try {
    const { course_id, attendance_date, records } = req.body;

    if (!course_id || typeof course_id !== 'string' || course_id.trim() === '') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Field "course_id" is required.'
        }
      });
    }

    if (!attendance_date || !DATE_REGEX.test(attendance_date.trim())) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Field "attendance_date" is required and must follow YYYY-MM-DD format.'
        }
      });
    }

    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Field "records" must be a non-empty array of student attendance items.'
        }
      });
    }

    const cleanCourseId = course_id.trim().toUpperCase();
    const cleanDate = attendance_date.trim();

    // Verify course exists
    const course = db.get('SELECT course_id FROM courses WHERE LOWER(course_id) = LOWER(?)', cleanCourseId);
    if (!course) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'COURSE_NOT_FOUND',
          message: `Course with ID '${cleanCourseId}' was not found.`
        }
      });
    }

    // Validate all records before starting transaction
    for (let i = 0; i < records.length; i++) {
      const item = records[i];
      if (!item.roll_no || typeof item.roll_no !== 'string' || item.roll_no.trim() === '') {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: `Record at index ${i} is missing a valid "roll_no".`
          }
        });
      }
      if (item.status !== 'Present' && item.status !== 'Absent') {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: `Invalid status "${item.status}" for student ${item.roll_no}. Allowed values are 'Present' or 'Absent'.`
          }
        });
      }
    }

    // Execute atomic transaction with upsert
    db.transaction(() => {
      for (const item of records) {
        db.run(
          `INSERT INTO attendance_logs (roll_no, course_id, attendance_date, status) 
           VALUES (?, ?, ?, ?) 
           ON CONFLICT(roll_no, course_id, attendance_date) 
           DO UPDATE SET status = excluded.status`,
          item.roll_no.trim(), cleanCourseId, cleanDate, item.status
        );
      }
    });

    let presentCount = 0;
    let absentCount = 0;
    for (const item of records) {
      if (item.status === 'Present') presentCount++;
      else absentCount++;
    }

    res.status(200).json({
      success: true,
      message: `Attendance successfully saved for ${records.length} students on ${cleanDate}.`,
      summary: {
        course_id: cleanCourseId,
        attendance_date: cleanDate,
        total_processed: records.length,
        present_count: presentCount,
        absent_count: absentCount
      }
    });
  } catch (error) {
    next(error);
  }
}
