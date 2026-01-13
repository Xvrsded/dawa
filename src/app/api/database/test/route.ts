import { NextRequest, NextResponse } from 'next/server';
import { testConnection } from '@/lib/database';

export async function GET(request: NextRequest) {
  try {
    const result = await testConnection();
    
    return NextResponse.json(result, {
      status: result.success ? 200 : 500
    });
  } catch (error: any) {
    return NextResponse.json({
      success: false,
      message: `Server error: ${error.message}`,
      details: {
        error: error.message
      }
    }, {
      status: 500
    });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const testPassword = body.password;
    
    // Temporarily override password for testing
    if (testPassword !== undefined) {
      process.env.DB_PASSWORD = testPassword;
    }
    
    const result = await testConnection();
    
    return NextResponse.json(result, {
      status: result.success ? 200 : 500
    });
  } catch (error: any) {
    return NextResponse.json({
      success: false,
      message: `Server error: ${error.message}`,
      details: {
        error: error.message
      }
    }, {
      status: 500
    });
  }
}
