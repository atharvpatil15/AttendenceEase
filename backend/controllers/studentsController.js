import db from '../services/db.js';

// Allowed roll number pattern: Alphanumeric with hyphens/underscores allowed (e.g., A01, CS2026-042, MCA_12)
const ROLL_NO_REGEX = /^[A-Za-z0-9_-]+$/;

/**
 * GET /api/students
 * Retrieve student roster with optional filtering.
 */
export function getAllStudents(req, res, next) {
  try {
    const { search, semester, batch_id } = req.query;
    let sql = 'SELECT roll_no, full_name, semester, batch_id, contact_no, created_at, updated_at FROM students WHERE 1=1';
    const params = [];

    if (search && search.trim() !== '') {
      sql += ' AND (LOWER(roll_no) LIKE ? OR LOWER(full_name) LIKE ?)';
      const term = `%${search.trim().toLowerCase()}%`;
      params.push(term, term);
    }

    if (semester !== undefined && semester !== '') {
      const semNum = parseInt(semester, 10);
      if (!isNaN(semNum)) {
        sql += ' AND semester = ?';
        params.push(semNum);
      }
    }

    if (batch_id && batch_id.trim() !== '') {
      sql += ' AND batch_id = ?';
      params.push(batch_id.trim());
    }

    sql += ' ORDER BY roll_no ASC';

    const students = db.query(sql, ...params);
    res.status(200).json({
      success: true,
      count: students.length,
      data: students
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/students/:roll_no
 * Retrieve a single student by roll number.
 */
export function getStudentByRollNo(req, res, next) {
  try {
    const { roll_no } = req.params;
    const student = db.get('SELECT * FROM students WHERE LOWER(roll_no) = LOWER(?)', roll_no.trim());

    if (!student) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'STUDENT_NOT_FOUND',
          message: `Student with roll number '${roll_no}' not found.`
        }
      });
    }

    res.status(200).json({
      success: true,
      data: student
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/students
 * Add a new student record with uniqueness and format validation.
 */
export function createStudent(req, res, next) {
  try {
    let { roll_no, full_name, semester, batch_id, contact_no } = req.body;

    // Validate required fields
    if (!roll_no || typeof roll_no !== 'string' || roll_no.trim() === '') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Roll number is required and cannot be empty.'
        }
      });
    }

    roll_no = roll_no.trim();

    if (!ROLL_NO_REGEX.test(roll_no)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_ROLL_NO_FORMAT',
          message: 'Roll number must be alphanumeric (letters, numbers, hyphens, and underscores only).'
        }
      });
    }

    if (!full_name || typeof full_name !== 'string' || full_name.trim() === '') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Full name is required and cannot be empty.'
        }
      });
    }
    full_name = full_name.trim();

    const semNum = parseInt(semester, 10);
    if (isNaN(semNum) || semNum < 1 || semNum > 8) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Semester must be an integer between 1 and 8.'
        }
      });
    }

    if (!batch_id || typeof batch_id !== 'string' || batch_id.trim() === '') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Batch identifier is required and cannot be empty.'
        }
      });
    }
    batch_id = batch_id.trim();

    contact_no = contact_no ? String(contact_no).trim() : null;

    // Check duplicate roll number conflict
    const existing = db.get('SELECT roll_no FROM students WHERE LOWER(roll_no) = LOWER(?)', roll_no);
    if (existing) {
      return res.status(409).json({
        success: false,
        error: {
          code: 'DUPLICATE_ROLL_NO',
          message: `Student with roll number '${roll_no}' already exists.`
        }
      });
    }

    // Insert student
    db.run(
      `INSERT INTO students (roll_no, full_name, semester, batch_id, contact_no) 
       VALUES (?, ?, ?, ?, ?)`,
      roll_no, full_name, semNum, batch_id, contact_no
    );

    const createdStudent = db.get('SELECT * FROM students WHERE roll_no = ?', roll_no);

    res.status(201).json({
      success: true,
      data: createdStudent,
      message: 'Student registered successfully.'
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/students/:roll_no
 * Update an existing student record.
 */
export function updateStudent(req, res, next) {
  try {
    const { roll_no } = req.params;
    const existing = db.get('SELECT * FROM students WHERE LOWER(roll_no) = LOWER(?)', roll_no.trim());

    if (!existing) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'STUDENT_NOT_FOUND',
          message: `Student with roll number '${roll_no}' not found.`
        }
      });
    }

    const { full_name, semester, batch_id, contact_no } = req.body;

    let updatedName = existing.full_name;
    let updatedSem = existing.semester;
    let updatedBatch = existing.batch_id;
    let updatedContact = existing.contact_no;

    if (full_name !== undefined) {
      if (typeof full_name !== 'string' || full_name.trim() === '') {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Full name cannot be blank.'
          }
        });
      }
      updatedName = full_name.trim();
    }

    if (semester !== undefined) {
      const semNum = parseInt(semester, 10);
      if (isNaN(semNum) || semNum < 1 || semNum > 8) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Semester must be an integer between 1 and 8.'
          }
        });
      }
      updatedSem = semNum;
    }

    if (batch_id !== undefined) {
      if (typeof batch_id !== 'string' || batch_id.trim() === '') {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Batch identifier cannot be blank.'
          }
        });
      }
      updatedBatch = batch_id.trim();
    }

    if (contact_no !== undefined) {
      updatedContact = contact_no ? String(contact_no).trim() : null;
    }

    db.run(
      `UPDATE students 
       SET full_name = ?, semester = ?, batch_id = ?, contact_no = ?, updated_at = CURRENT_TIMESTAMP 
       WHERE roll_no = ?`,
      updatedName, updatedSem, updatedBatch, updatedContact, existing.roll_no
    );

    const updatedStudent = db.get('SELECT * FROM students WHERE roll_no = ?', existing.roll_no);

    res.status(200).json({
      success: true,
      data: updatedStudent,
      message: 'Student details updated successfully.'
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/students/:roll_no
 * Delete a student record and cascaded attendance logs.
 */
export function deleteStudent(req, res, next) {
  try {
    const { roll_no } = req.params;
    const existing = db.get('SELECT roll_no FROM students WHERE LOWER(roll_no) = LOWER(?)', roll_no.trim());

    if (!existing) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'STUDENT_NOT_FOUND',
          message: `Student with roll number '${roll_no}' not found.`
        }
      });
    }

    db.run('DELETE FROM students WHERE roll_no = ?', existing.roll_no);

    res.status(200).json({
      success: true,
      message: `Student ${existing.roll_no} and associated attendance logs removed.`
    });
  } catch (error) {
    next(error);
  }
}
