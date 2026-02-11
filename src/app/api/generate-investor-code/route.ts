import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    void request;
    return NextResponse.json(
      {
        success: false,
        error: 'Endpoint is deprecated',
        detail: 'Investor codes are no longer used. Table investor has been deprecated.'
      },
      { status: 410 }
    );

  } catch (error) {
    console.error('Error generating investor code:', error);
    return NextResponse.json(
      { 
        success: false,
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}