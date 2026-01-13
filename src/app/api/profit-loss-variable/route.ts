import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const profitLossReportId = searchParams.get('profit_loss_report_id');
    const variableType = searchParams.get('variable_type');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const offset = (page - 1) * limit;

    // Build query conditions
    let whereConditions = [];
    let queryParams = [];
    let paramIndex = 1;

    if (profitLossReportId) {
      whereConditions.push(`plv.profit_loss_report_id = $${paramIndex}`);
      queryParams.push(profitLossReportId);
      paramIndex++;
    }

    if (variableType) {
      whereConditions.push(`plv.variable_type = $${paramIndex}`);
      queryParams.push(variableType);
      paramIndex++;
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Query untuk mendapatkan data profit loss variables
    const query = `
      SELECT 
        plv.id,
        plv.profit_loss_report_id,
        plv.variable_name,
        plv.variable_type,
        plv.amount,
        plv.created_at,
        plv.updated_at,
        plr.outlet_id,
        plr.report_month,
        plr.report_year,
        o.name as outlet_name,
        o.code as outlet_code
      FROM profit_loss_variable plv
      LEFT JOIN profit_loss_report plr ON plv.profit_loss_report_id = plr.id
      LEFT JOIN outlet o ON plr.outlet_id = o.id
      ${whereClause}
      ORDER BY plv.created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    queryParams.push(limit, offset);

    const result = await pool.query(query, queryParams);

    // Query untuk mendapatkan total count
    const countQuery = `
      SELECT COUNT(*) as total
      FROM profit_loss_variable plv
      LEFT JOIN profit_loss_report plr ON plv.profit_loss_report_id = plr.id
      LEFT JOIN outlet o ON plr.outlet_id = o.id
      ${whereClause}
    `;

    const countResult = await db.query(countQuery, queryParams.slice(0, -2));
    const total = parseInt(countResult.rows[0]?.total || '0');

    // Get summary by variable type
    const summaryQuery = `
      SELECT 
        plv.variable_type,
        COUNT(*) as count,
        SUM(plv.amount) as total_amount,
        AVG(plv.amount) as avg_amount,
        MIN(plv.amount) as min_amount,
        MAX(plv.amount) as max_amount
      FROM profit_loss_variable plv
      LEFT JOIN profit_loss_report plr ON plv.profit_loss_report_id = plr.id
      LEFT JOIN outlet o ON plr.outlet_id = o.id
      ${whereClause}
      GROUP BY plv.variable_type
      ORDER BY plv.variable_type
    `;

    const summaryResult = await db.query(summaryQuery, queryParams.slice(0, -2));

    return NextResponse.json({
      success: true,
      data: result.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      },
      summary: summaryResult.rows
    });

  } catch (error) {
    console.error('Error fetching profit loss variables:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch profit loss variables' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { 
      profit_loss_report_id, 
      variable_name, 
      variable_type, 
      amount 
    } = body;

    // Validate required fields
    if (!profit_loss_report_id || !variable_name || !variable_type || amount === undefined) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields: profit_loss_report_id, variable_name, variable_type, amount' },
        { status: 400 }
      );
    }

    // Check if profit loss report exists
    const reportQuery = `
      SELECT id FROM profit_loss_report WHERE id = $1
    `;
    
    const reportResult = await db.query(reportQuery, [profit_loss_report_id]);
    
    if (reportResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Profit loss report not found' },
        { status: 404 }
      );
    }

    // Insert profit_loss_variable
    const variableQuery = `
      INSERT INTO profit_loss_variable (
        profit_loss_report_id, variable_name, variable_type, amount, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, NOW(), NOW())
      RETURNING id
    `;
    
    const variableResult = await db.query(variableQuery, [
      profit_loss_report_id,
      variable_name,
      variable_type,
      amount
    ]);

    const variableId = variableResult.rows[0].id;

    return NextResponse.json({
      success: true,
      data: { id: variableId },
      message: 'Profit loss variable created successfully'
    });

  } catch (error) {
    console.error('Error creating profit loss variable:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create profit loss variable' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { 
      id,
      profit_loss_report_id, 
      variable_name, 
      variable_type, 
      amount 
    } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Variable ID is required' },
        { status: 400 }
      );
    }

    // Update profit_loss_variable
    const updateQuery = `
      UPDATE profit_loss_variable 
      SET 
        profit_loss_report_id = $1,
        variable_name = $2,
        variable_type = $3,
        amount = $4,
        updated_at = NOW()
      WHERE id = $5
    `;
    
    const result = await db.query(updateQuery, [
      profit_loss_report_id,
      variable_name,
      variable_type,
      amount,
      id
    ]);

    if (result.rowCount === 0) {
      return NextResponse.json(
        { success: false, error: 'Variable not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Profit loss variable updated successfully'
    });

  } catch (error) {
    console.error('Error updating profit loss variable:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update profit loss variable' },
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
        { success: false, error: 'Variable ID is required' },
        { status: 400 }
      );
    }

    // Delete profit_loss_variable
    const result = await db.query('DELETE FROM profit_loss_variable WHERE id = $1', [id]);

    if (result.rowCount === 0) {
      return NextResponse.json(
        { success: false, error: 'Variable not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Profit loss variable deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting profit loss variable:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete profit loss variable' },
      { status: 500 }
    );
  }
}