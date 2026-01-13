import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    // Simple health check response
    return NextResponse.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      message: 'Server is running'
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: 'error',
        timestamp: new Date().toISOString(),
        message: 'Server error'
      },
      { status: 500 }
    );
  }
}
