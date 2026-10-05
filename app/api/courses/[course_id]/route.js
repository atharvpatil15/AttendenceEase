import { NextResponse } from 'next/server';
import db from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  try {
    const resolvedParams = await params;
    const { course_id } = resolvedParams;

    if (!course_id) {
      return NextResponse.json({
        success: false,
        error: {
          code: 'INVALID_REQUEST',
          message: 'Course ID parameter is missing.'
        }
      }, { status: 400 });
    }

    const decodedId = decodeURIComponent(course_id).trim();
    const course = db.get('SELECT * FROM courses WHERE LOWER(course_id) = LOWER(?)', decodedId);

    if (!course) {
      return NextResponse.json({
        success: false,
        error: {
          code: 'COURSE_NOT_FOUND',
          message: `Course with ID '${decodedId}' not found.`
        }
      }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: course
    }, { status: 200 });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: error.message || 'An error occurred while fetching course.'
      }
    }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  try {
    const resolvedParams = await params;
    const { course_id } = resolvedParams;
    const decodedId = decodeURIComponent(course_id).trim();

    const existing = db.get('SELECT * FROM courses WHERE LOWER(course_id) = LOWER(?)', decodedId);
    if (!existing) {
      return NextResponse.json({
        success: false,
        error: {
          code: 'COURSE_NOT_FOUND',
          message: `Course with ID '${decodedId}' not found.`
        }
      }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const { course_name, faculty_in_charge } = body;

    let updatedName = existing.course_name;
    let updatedFaculty = existing.faculty_in_charge;

    if (course_name !== undefined) {
      if (typeof course_name !== 'string' || course_name.trim() === '') {
        return NextResponse.json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Course name cannot be empty.'
          }
        }, { status: 400 });
      }
      updatedName = course_name.trim();
    }

    if (faculty_in_charge !== undefined) {
      if (typeof faculty_in_charge !== 'string' || faculty_in_charge.trim() === '') {
        return NextResponse.json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Faculty in charge cannot be empty.'
          }
        }, { status: 400 });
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

    return NextResponse.json({
      success: true,
      data: updated,
      message: 'Course details updated successfully.'
    }, { status: 200 });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: error.message || 'An error occurred while updating course.'
      }
    }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const resolvedParams = await params;
    const { course_id } = resolvedParams;
    const decodedId = decodeURIComponent(course_id).trim();

    const existing = db.get('SELECT course_id FROM courses WHERE LOWER(course_id) = LOWER(?)', decodedId);
    if (!existing) {
      return NextResponse.json({
        success: false,
        error: {
          code: 'COURSE_NOT_FOUND',
          message: `Course with ID '${decodedId}' not found.`
        }
      }, { status: 404 });
    }

    db.run('DELETE FROM courses WHERE course_id = ?', existing.course_id);

    return NextResponse.json({
      success: true,
      message: `Course ${existing.course_id} and associated attendance logs removed.`
    }, { status: 200 });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: error.message || 'An error occurred while deleting course.'
      }
    }, { status: 500 });
  }
}
