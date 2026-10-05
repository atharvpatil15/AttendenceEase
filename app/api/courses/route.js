import { NextResponse } from 'next/server';
import db from '@/lib/db';

export const dynamic = 'force-dynamic';

const COURSE_ID_REGEX = /^[A-Za-z0-9_-]+$/;

export async function GET() {
  try {
    const courses = db.query(
      `SELECT course_id, course_name, faculty_in_charge, created_at, updated_at 
       FROM courses 
       ORDER BY course_id ASC`
    );

    return NextResponse.json({
      success: true,
      count: courses.length,
      data: courses
    }, { status: 200 });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: error.message || 'An error occurred while fetching courses.'
      }
    }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    let { course_id, course_name, faculty_in_charge } = body;

    if (!course_id || typeof course_id !== 'string' || course_id.trim() === '') {
      return NextResponse.json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Course ID is required.'
        }
      }, { status: 400 });
    }
    course_id = course_id.trim().toUpperCase();

    if (!COURSE_ID_REGEX.test(course_id)) {
      return NextResponse.json({
        success: false,
        error: {
          code: 'INVALID_COURSE_ID_FORMAT',
          message: 'Course ID must be alphanumeric (letters, numbers, hyphens, and underscores only).'
        }
      }, { status: 400 });
    }

    if (!course_name || typeof course_name !== 'string' || course_name.trim() === '') {
      return NextResponse.json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Course name is required and cannot be empty.'
        }
      }, { status: 400 });
    }
    course_name = course_name.trim();

    if (!faculty_in_charge || typeof faculty_in_charge !== 'string' || faculty_in_charge.trim() === '') {
      return NextResponse.json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Faculty in charge is required.'
        }
      }, { status: 400 });
    }
    faculty_in_charge = faculty_in_charge.trim();

    // Check duplicate course_id
    const existing = db.get('SELECT course_id FROM courses WHERE LOWER(course_id) = LOWER(?)', course_id);
    if (existing) {
      return NextResponse.json({
        success: false,
        error: {
          code: 'DUPLICATE_COURSE_ID',
          message: `Course with ID '${course_id}' already exists.`
        }
      }, { status: 409 });
    }

    db.run(
      'INSERT INTO courses (course_id, course_name, faculty_in_charge) VALUES (?, ?, ?)',
      course_id, course_name, faculty_in_charge
    );

    const createdCourse = db.get('SELECT * FROM courses WHERE course_id = ?', course_id);

    return NextResponse.json({
      success: true,
      data: createdCourse,
      message: 'Course created successfully.'
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: error.message || 'An error occurred while creating course.'
      }
    }, { status: 500 });
  }
}
