import db from '../services/db.js';

const COURSE_ID_REGEX = /^[A-Za-z0-9_-]+$/;

/**
 * GET /api/courses
 * Retrieve list of all registered courses.
 */
export function getAllCourses(req, res, next) {
  try {
    const courses = db.query(
      `SELECT course_id, course_name, faculty_in_charge, created_at, updated_at 
       FROM courses 
       ORDER BY course_id ASC`
    );

    res.status(200).json({
      success: true,
      count: courses.length,
      data: courses
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/courses/:course_id
 * Retrieve details for a single course.
 */
export function getCourseById(req, res, next) {
  try {
    const { course_id } = req.params;
    const course = db.get(
      'SELECT * FROM courses WHERE LOWER(course_id) = LOWER(?)',
      course_id.trim()
    );

    if (!course) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'COURSE_NOT_FOUND',
          message: `Course with ID '${course_id}' not found.`
        }
      });
    }

    res.status(200).json({
      success: true,
      data: course
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/courses
 * Register a new course.
 */
export function createCourse(req, res, next) {
  try {
    let { course_id, course_name, faculty_in_charge } = req.body;

    if (!course_id || typeof course_id !== 'string' || course_id.trim() === '') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Course ID is required.'
        }
      });
    }
    course_id = course_id.trim().toUpperCase();

    if (!COURSE_ID_REGEX.test(course_id)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_COURSE_ID_FORMAT',
          message: 'Course ID must be alphanumeric (letters, numbers, hyphens, and underscores only).'
        }
      });
    }

    if (!course_name || typeof course_name !== 'string' || course_name.trim() === '') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Course name is required and cannot be empty.'
        }
      });
    }
    course_name = course_name.trim();

    if (!faculty_in_charge || typeof faculty_in_charge !== 'string' || faculty_in_charge.trim() === '') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Faculty in charge is required.'
        }
      });
    }
    faculty_in_charge = faculty_in_charge.trim();

    // Check duplicate course_id
    const existing = db.get('SELECT course_id FROM courses WHERE LOWER(course_id) = LOWER(?)', course_id);
    if (existing) {
      return res.status(409).json({
        success: false,
        error: {
          code: 'DUPLICATE_COURSE_ID',
          message: `Course with ID '${course_id}' already exists.`
        }
      });
    }

    db.run(
      'INSERT INTO courses (course_id, course_name, faculty_in_charge) VALUES (?, ?, ?)',
      course_id, course_name, faculty_in_charge
    );

    const createdCourse = db.get('SELECT * FROM courses WHERE course_id = ?', course_id);

    res.status(201).json({
      success: true,
      data: createdCourse,
      message: 'Course created successfully.'
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/courses/:course_id
 * Update an existing course.
 */
export function updateCourse(req, res, next) {
  try {
    const { course_id } = req.params;
    const existing = db.get('SELECT * FROM courses WHERE LOWER(course_id) = LOWER(?)', course_id.trim());

    if (!existing) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'COURSE_NOT_FOUND',
          message: `Course with ID '${course_id}' not found.`
        }
      });
    }

    const { course_name, faculty_in_charge } = req.body;

    let updatedName = existing.course_name;
    let updatedFaculty = existing.faculty_in_charge;

    if (course_name !== undefined) {
      if (typeof course_name !== 'string' || course_name.trim() === '') {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Course name cannot be empty.'
          }
        });
      }
      updatedName = course_name.trim();
    }

    if (faculty_in_charge !== undefined) {
      if (typeof faculty_in_charge !== 'string' || faculty_in_charge.trim() === '') {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Faculty in charge cannot be empty.'
          }
        });
      }
      updatedFaculty = faculty_in_charge.trim();
    }

    db.run(
      `UPDATE courses 
       SET course_name = ?, faculty_in_charge = ?, updated_at = CURRENT_TIMESTAMP 
       WHERE course_id = ?`,
      updatedName, updatedFaculty, existing.course_id
    );

    const updated = db.get('SELECT * FROM courses WHERE course_id = ?', existing.course_id);

    res.status(200).json({
      success: true,
      data: updated,
      message: 'Course details updated successfully.'
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/courses/:course_id
 * Delete a course and its cascaded attendance logs.
 */
export function deleteCourse(req, res, next) {
  try {
    const { course_id } = req.params;
    const existing = db.get('SELECT course_id FROM courses WHERE LOWER(course_id) = LOWER(?)', course_id.trim());

    if (!existing) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'COURSE_NOT_FOUND',
          message: `Course with ID '${course_id}' not found.`
        }
      });
    }

    db.run('DELETE FROM courses WHERE course_id = ?', existing.course_id);

    res.status(200).json({
      success: true,
      message: `Course ${existing.course_id} and associated attendance logs removed.`
    });
  } catch (error) {
    next(error);
  }
}
