import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    // console.log('📍 Ping API called at:', new Date().toISOString());
    
    // Get client IP for better network diagnostics
    const clientIP = request.headers.get('x-forwarded-for') || 
                    request.headers.get('x-real-ip') || 
                    'unknown';
    
    // Get user agent for device identification
    const userAgent = request.headers.get('user-agent') || 'unknown';
    
    // console.log('📡 Client info:', { clientIP, userAgent: userAgent.substring(0, 50) });
    
    // Record server timestamp for accurate latency calculation
    const serverTimestamp = new Date().toISOString();
    
    // Return comprehensive network status
    const response = {
      status: 'ok',
      timestamp: serverTimestamp,
      message: 'Server is running',
      clientIP: clientIP,
      userAgent: userAgent,
      serverTime: Date.now(), // Unix timestamp for latency calculation
      endpoint: '/api/ping'
    };
    
    // console.log('✅ Ping response:', response);
    
    // Add cache control headers to prevent browser caching
    return NextResponse.json(response, {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      }
    });
  } catch (error) {
    console.error('❌ Ping API error:', error);
    return NextResponse.json(
      {
        status: 'error',
        timestamp: new Date().toISOString(),
        message: 'Server error',
        error: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
