import { NextResponse } from 'next/server';
import db from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  try {
    const resolvedParams = await params;
    const { roll_no } = resolvedParams;

    if (!roll_no) {
      return NextResponse.json({
        success: false,
        error: {
          code: 'INVALID_REQUEST',
          message: 'Roll number parameter is missing.'
        }
      }, { status: 400 });
    }

    const decodedRoll = decodeURIComponent(roll_no).trim();
    const student = db.get('SELECT * FROM students WHERE LOWER(roll_no) = LOWER(?)', decodedRoll);

    if (!student) {
      return NextResponse.json({
        success: false,
        error: {
          code: 'STUDENT_NOT_FOUND',
          message: `Student with roll number '${decodedRoll}' not found.`
        }
      }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: student
    }, { status: 200 });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: error.message || 'An error occurred while fetching student.'
      }
    }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  try {
    const resolvedParams = await params;
    const { roll_no } = resolvedParams;
    const decodedRoll = decodeURIComponent(roll_no).trim();

    const existing = db.get('SELECT * FROM students WHERE LOWER(roll_no) = LOWER(?)', decodedRoll);
    if (!existing) {
      return NextResponse.json({
        success: false,
        error: {
          code: 'STUDENT_NOT_FOUND',
          message: `Student with roll number '${decodedRoll}' not found.`
        }
      }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const { full_name, semester, batch_id, contact_no } = body;

    let updatedName = existing.full_name;
    let updatedSem = existing.semester;
    let updatedBatch = existing.batch_id;
    let updatedContact = existing.contact_no;

    if (full_name !== undefined) {
      if (typeof full_name !== 'string' || full_name.trim() === '') {
        return NextResponse.json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Full name cannot be blank.'
          }
        }, { status: 400 });
      }
      updatedName = full_name.trim();
    }

    if (semester !== undefined) {
      const semNum = parseInt(semester, 10);
      if (isNaN(semNum) || semNum < 1 || semNum > 8) {
        return NextResponse.json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Semester must be an integer between 1 and 8.'
          }
        }, { status: 400 });
      }
      updatedSem = semNum;
    }

    if (batch_id !== undefined) {
      if (typeof batch_id !== 'string' || batch_id.trim() === '') {
        return NextResponse.json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Batch identifier cannot be blank.'
          }
        }, { status: 400 });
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

    return NextResponse.json({
      success: true,
      data: updatedStudent,
      message: 'Student details updated successfully.'
    }, { status: 200 });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: error.message || 'An error occurred while updating student.'
      }
    }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const resolvedParams = await params;
    const { roll_no } = resolvedParams;
    const decodedRoll = decodeURIComponent(roll_no).trim();

    const existing = db.get('SELECT roll_no FROM students WHERE LOWER(roll_no) = LOWER(?)', decodedRoll);
    if (!existing) {
      return NextResponse.json({
        success: false,
        error: {
          code: 'STUDENT_NOT_FOUND',
          message: `Student with roll number '${decodedRoll}' not found.`
        }
      }, { status: 404 });
    }

    db.run('DELETE FROM students WHERE roll_no = ?', existing.roll_no);

    return NextResponse.json({
      success: true,
      message: `Student ${existing.roll_no} and associated attendance logs removed.`
    }, { status: 200 });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: error.message || 'An error occurred while deleting student.'
      }
    }, { status: 500 });
  }
}
