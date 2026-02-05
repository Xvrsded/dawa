import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const year = searchParams.get('year') || new Date().getFullYear().toString();
    const count = parseInt(searchParams.get('count') || '1');
    const existingCodesParam = searchParams.get('existingCodes') || '';

    // Parse existing codes from form
    const existingCodes = existingCodesParam 
      ? existingCodesParam.split(',').filter(code => code.trim() !== '').map(code => code.trim())
      : [];

    // Cek jumlah investor yang sudah ada untuk tahun tersebut di database
    const countQuery = `
      SELECT COUNT(*) as total
      FROM investor 
      WHERE code LIKE $1 
      AND archived = false
    `;
    
    const prefix = `INV-${year}`;
    const countResult = await pool.query(countQuery, [`${prefix}-%`]);
    const dbExistingCount = parseInt(countResult.rows[0]?.total || '0');

    // Extract sequence numbers from existing codes (both database and form)
    const existingNumbers = new Set<number>();
    
    // Add database codes (we don't need to fetch them all, just count)
    for (let i = 1; i <= dbExistingCount; i++) {
      existingNumbers.add(i);
    }
    
    // Add form codes
    existingCodes.forEach(code => {
      if (code.startsWith(prefix)) {
        const numberPart = code.replace(`${prefix}-`, '');
        const sequenceNumber = parseInt(numberPart);
        if (!isNaN(sequenceNumber)) {
          existingNumbers.add(sequenceNumber);
        }
      }
    });

    // Find the next available sequence numbers
    const generatedCodes = [];
    const generatedNumbers = [];
    let sequenceNumber = 1;
    
    while (generatedCodes.length < count) {
      if (!existingNumbers.has(sequenceNumber)) {
        const paddedNumber = sequenceNumber.toString().padStart(5, '0');
        const code = `${prefix}-${paddedNumber}`;
        
        generatedCodes.push(code);
        generatedNumbers.push(sequenceNumber);
      }
      sequenceNumber++;
    }

    return NextResponse.json({
      success: true,
      data: {
        prefix,
        year,
        codes: generatedCodes,
        generatedNumbers,
        totalGenerated: count,
        existingCount: dbExistingCount
      },
      message: `Successfully generated ${count} investor code(s) for year ${year}`
    });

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