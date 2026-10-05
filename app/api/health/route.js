import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({
    success: true,
    status: 'ONLINE',
    system: 'AttendEase Student Attendance Management System',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    node_version: process.version
  }, { status: 200 });
}
