import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const outletId = searchParams.get('outlet_id');
    const month = searchParams.get('month');
    const year = searchParams.get('year');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const offset = (page - 1) * limit;

    // Build query conditions
    let whereConditions = [];
    let queryParams = [];
    let paramIndex = 1;

    if (outletId) {
      whereConditions.push(`plr.outlet_id = $${paramIndex}`);
      queryParams.push(outletId);
      paramIndex++;
    }

    if (month) {
      whereConditions.push(`plr.report_month = $${paramIndex}`);
      queryParams.push(parseInt(month));
      paramIndex++;
    }

    if (year) {
      whereConditions.push(`plr.report_year = $${paramIndex}`);
      queryParams.push(parseInt(year));
      paramIndex++;
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Query untuk mendapatkan data profit loss report
    const query = `
      SELECT 
        plr.id,
        plr.outlet_id,
        plr.report_month,
        plr.report_year,
        plr.total_revenue,
        plr.total_expense,
        plr.gross_profit,
        plr.net_profit,
        plr.generated_excel_url,
        plr.created_at,
        plr.updated_at,
        o.name as outlet_name,
        o.code as outlet_code,
        o.address as outlet_address,
        o.phone as outlet_phone
      FROM profit_loss_report plr
      LEFT JOIN outlet o ON plr.outlet_id = o.id
      ${whereClause}
      ORDER BY plr.report_year DESC, plr.report_month DESC, plr.created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    queryParams.push(limit, offset);

    const result = await pool.query(query, queryParams);

    // Query untuk mendapatkan total count
    const countQuery = `
      SELECT COUNT(*) as total
      FROM profit_loss_report plr
      LEFT JOIN outlet o ON plr.outlet_id = o.id
      ${whereClause}
    `;

    const countResult = await pool.query(countQuery, queryParams.slice(0, -2));
    const total = parseInt(countResult.rows[0]?.total || '0');

    return NextResponse.json({
      success: true,
      data: result.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Error fetching profit loss reports:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch profit loss reports' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { 
      outlet_id, 
      report_month, 
      report_year, 
      total_revenue, 
      total_expense, 
      gross_profit, 
      net_profit, 
      generated_excel_url 
    } = body;

    // Validate required fields
    if (!outlet_id || !report_month || !report_year) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields: outlet_id, report_month, report_year' },
        { status: 400 }
      );
    }

    // Check if report already exists for this outlet, month, and year
    const existingQuery = `
      SELECT id FROM profit_loss_report 
      WHERE outlet_id = $1 AND report_month = $2 AND report_year = $3
    `;
    
    const existingResult = await db.query(existingQuery, [outlet_id, report_month, report_year]);
    
    if (existingResult.rows.length > 0) {
      return NextResponse.json(
        { success: false, error: 'Report already exists for this outlet, month, and year' },
        { status: 409 }
      );
    }

    // Insert profit_loss_report
    const reportQuery = `
      INSERT INTO profit_loss_report (
        outlet_id, report_month, report_year, total_revenue, total_expense, 
        gross_profit, net_profit, generated_excel_url, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
      RETURNING id
    `;
    
    const reportResult = await db.query(reportQuery, [
      outlet_id,
      report_month,
      report_year,
      total_revenue || 0,
      total_expense || 0,
      gross_profit || 0,
      net_profit || 0,
      generated_excel_url
    ]);

    const reportId = reportResult.rows[0].id;

    return NextResponse.json({
      success: true,
      data: { id: reportId },
      message: 'Profit loss report created successfully'
    });

  } catch (error) {
    console.error('Error creating profit loss report:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create profit loss report' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { 
      id,
      outlet_id, 
      report_month, 
      report_year, 
      total_revenue, 
      total_expense, 
      gross_profit, 
      net_profit, 
      generated_excel_url 
    } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Report ID is required' },
        { status: 400 }
      );
    }

    // Update profit_loss_report
    const updateQuery = `
      UPDATE profit_loss_report 
      SET 
        outlet_id = $1,
        report_month = $2,
        report_year = $3,
        total_revenue = $4,
        total_expense = $5,
        gross_profit = $6,
        net_profit = $7,
        generated_excel_url = $8,
        updated_at = NOW()
      WHERE id = $9
    `;
    
    const result = await db.query(updateQuery, [
      outlet_id,
      report_month,
      report_year,
      total_revenue,
      total_expense,
      gross_profit,
      net_profit,
      generated_excel_url,
      id
    ]);

    if (result.rowCount === 0) {
      return NextResponse.json(
        { success: false, error: 'Report not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Profit loss report updated successfully'
    });

  } catch (error) {
    console.error('Error updating profit loss report:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update profit loss report' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Report ID is required' },
        { status: 400 }
      );
    }

    // Start transaction
    await db.query('BEGIN');

    try {
      // Delete variables first (foreign key constraint)
      await db.query('DELETE FROM profit_loss_variable WHERE profit_loss_report_id = $1', [id]);
      
      // Delete report
      const result = await db.query('DELETE FROM profit_loss_report WHERE id = $1', [id]);

      if (result.rowCount === 0) {
        await db.query('ROLLBACK');
        return NextResponse.json(
          { success: false, error: 'Report not found' },
          { status: 404 }
        );
      }

      await db.query('COMMIT');

      return NextResponse.json({
        success: true,
        message: 'Profit loss report deleted successfully'
      });

    } catch (error) {
      await db.query('ROLLBACK');
      throw error;
    }

  } catch (error) {
    console.error('Error deleting profit loss report:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete profit loss report' },
      { status: 500 }
    );
  }
}