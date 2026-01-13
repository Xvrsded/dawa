import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const outletId = searchParams.get('outlet_id');
    const year = searchParams.get('year');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '12'); // Default 12 months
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

    if (year) {
      whereConditions.push(`plr.report_year = $${paramIndex}`);
      queryParams.push(parseInt(year));
      paramIndex++;
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Query untuk mendapatkan data riwayat laporan L/R bulanan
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
        CASE 
          WHEN plr.report_month = 1 THEN 'Januari'
          WHEN plr.report_month = 2 THEN 'Februari'
          WHEN plr.report_month = 3 THEN 'Maret'
          WHEN plr.report_month = 4 THEN 'April'
          WHEN plr.report_month = 5 THEN 'Mei'
          WHEN plr.report_month = 6 THEN 'Juni'
          WHEN plr.report_month = 7 THEN 'Juli'
          WHEN plr.report_month = 8 THEN 'Agustus'
          WHEN plr.report_month = 9 THEN 'September'
          WHEN plr.report_month = 10 THEN 'Oktober'
          WHEN plr.report_month = 11 THEN 'November'
          WHEN plr.report_month = 12 THEN 'Desember'
        END as month_name
      FROM profit_loss_report plr
      LEFT JOIN outlet o ON plr.outlet_id = o.id
      ${whereClause}
      ORDER BY plr.report_year DESC, plr.report_month DESC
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

    // Get summary statistics
    const summaryQuery = `
      SELECT 
        COUNT(*) as total_reports,
        SUM(plr.total_revenue) as total_revenue_sum,
        SUM(plr.total_expense) as total_expense_sum,
        SUM(plr.gross_profit) as total_gross_profit,
        SUM(plr.net_profit) as total_net_profit,
        AVG(plr.net_profit) as avg_net_profit,
        MIN(plr.report_year) as earliest_year,
        MAX(plr.report_year) as latest_year
      FROM profit_loss_report plr
      LEFT JOIN outlet o ON plr.outlet_id = o.id
      ${whereClause}
    `;

    const summaryResult = await pool.query(summaryQuery, queryParams.slice(0, -2));
    const summary = summaryResult.rows[0];

    return NextResponse.json({
      success: true,
      data: result.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      },
      summary: {
        total_reports: parseInt(summary?.total_reports || '0'),
        total_revenue_sum: parseFloat(summary?.total_revenue_sum || '0'),
        total_expense_sum: parseFloat(summary?.total_expense_sum || '0'),
        total_gross_profit: parseFloat(summary?.total_gross_profit || '0'),
        total_net_profit: parseFloat(summary?.total_net_profit || '0'),
        avg_net_profit: parseFloat(summary?.avg_net_profit || '0'),
        earliest_year: parseInt(summary?.earliest_year || '0'),
        latest_year: parseInt(summary?.latest_year || '0')
      }
    });

  } catch (error) {
    console.error('Error fetching monthly profit loss reports:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch monthly profit loss reports' },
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
      generated_excel_url,
      variables 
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
    
    const existingResult = await pool.query(existingQuery, [outlet_id, report_month, report_year]);
    
    if (existingResult.rows.length > 0) {
      return NextResponse.json(
        { success: false, error: 'Report already exists for this outlet, month, and year' },
        { status: 409 }
      );
    }

    // Start transaction
    await pool.query('BEGIN');

    try {
      // Insert profit_loss_report
      const reportQuery = `
        INSERT INTO profit_loss_report (
          outlet_id, report_month, report_year, total_revenue, total_expense, 
          gross_profit, net_profit, generated_excel_url, created_at, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
        RETURNING id
      `;
      
      const reportResult = await pool.query(reportQuery, [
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

      // Insert profit_loss_variables if provided
      if (variables && variables.length > 0) {
        for (const variable of variables) {
          const variableQuery = `
            INSERT INTO profit_loss_variable (
              profit_loss_report_id, variable_name, variable_type, amount, created_at, updated_at
            )
            VALUES ($1, $2, $3, $4, NOW(), NOW())
          `;
          
          await pool.query(variableQuery, [
            reportId,
            variable.variable_name,
            variable.variable_type,
            variable.amount
          ]);
        }
      }

      await pool.query('COMMIT');

      return NextResponse.json({
        success: true,
        data: { id: reportId },
        message: 'Monthly profit loss report created successfully'
      });

    } catch (error) {
      await pool.query('ROLLBACK');
      throw error;
    }

  } catch (error) {
    console.error('Error creating monthly profit loss report:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to create monthly profit loss report' },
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
      generated_excel_url,
      variables 
    } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Report ID is required' },
        { status: 400 }
      );
    }

    // Start transaction
    await pool.query('BEGIN');

    try {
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
      
      await pool.query(updateQuery, [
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

      // Update variables if provided
      if (variables && variables.length > 0) {
        // Delete existing variables
        await pool.query('DELETE FROM profit_loss_variable WHERE profit_loss_report_id = $1', [id]);

        // Insert new variables
        for (const variable of variables) {
          const variableQuery = `
            INSERT INTO profit_loss_variable (
              profit_loss_report_id, variable_name, variable_type, amount, created_at, updated_at
            )
            VALUES ($1, $2, $3, $4, NOW(), NOW())
          `;
          
          await pool.query(variableQuery, [
            id,
            variable.variable_name,
            variable.variable_type,
            variable.amount
          ]);
        }
      }

      await pool.query('COMMIT');

      return NextResponse.json({
        success: true,
        message: 'Monthly profit loss report updated successfully'
      });

    } catch (error) {
      await pool.query('ROLLBACK');
      throw error;
    }

  } catch (error) {
    console.error('Error updating monthly profit loss report:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update monthly profit loss report' },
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
    await pool.query('BEGIN');

    try {
      // Delete variables first (foreign key constraint)
      await pool.query('DELETE FROM profit_loss_variable WHERE profit_loss_report_id = $1', [id]);
      
      // Delete report
      await pool.query('DELETE FROM profit_loss_report WHERE id = $1', [id]);

      await pool.query('COMMIT');

      return NextResponse.json({
        success: true,
        message: 'Monthly profit loss report deleted successfully'
      });

    } catch (error) {
      await pool.query('ROLLBACK');
      throw error;
    }

  } catch (error) {
    console.error('Error deleting monthly profit loss report:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete monthly profit loss report' },
      { status: 500 }
    );
  }
}
