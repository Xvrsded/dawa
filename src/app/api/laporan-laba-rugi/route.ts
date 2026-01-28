import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const outletId = searchParams.get('outlet_id');
    const month = searchParams.get('month');
    const year = searchParams.get('year');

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

    // Query untuk mendapatkan data laporan laba rugi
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
        o.code as outlet_code
      FROM profit_loss_report plr
      LEFT JOIN outlet o ON plr.outlet_id = o.id
      ${whereClause}
      ORDER BY plr.report_year DESC, plr.report_month DESC, plr.created_at DESC
    `;

    const result = await pool.query(query, queryParams);

    // Get variables for each report
    const reportsWithVariables = await Promise.all(
      result.rows.map(async (report) => {
        const variablesQuery = `
          SELECT 
            id,
            variable_name,
            variable_type,
            amount,
            created_at,
            updated_at
          FROM profit_loss_variable
          WHERE profit_loss_report_id = $1
          ORDER BY created_at ASC
        `;
        
        const variablesResult = await pool.query(variablesQuery, [report.id]);
        
        return {
          ...report,
          variables: variablesResult.rows
        };
      })
    );

    return NextResponse.json({
      success: true,
      data: reportsWithVariables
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
      warehouse_id,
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
    if ((!outlet_id && !warehouse_id) || !report_month || !report_year || !variables || variables.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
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
        outlet_id || null,
        report_month,
        report_year,
        total_revenue,
        total_expense,
        gross_profit,
        net_profit,
        generated_excel_url
      ]);

      const reportId = reportResult.rows[0].id;

      // Insert profit_loss_variables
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

      await pool.query('COMMIT');

      return NextResponse.json({
        success: true,
        data: { id: reportId },
        message: 'Profit loss report created successfully'
      });

    } catch (error) {
      await pool.query('ROLLBACK');
      throw error;
    }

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

      // Delete existing variables
      await pool.query('DELETE FROM profit_loss_variable WHERE profit_loss_report_id = $1', [id]);

      // Insert new variables
      if (variables && variables.length > 0) {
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
        message: 'Profit loss report updated successfully'
      });

    } catch (error) {
      await pool.query('ROLLBACK');
      throw error;
    }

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
      await pool.query('BEGIN');

    try {
      // Delete variables first (foreign key constraint)
      await pool.query('DELETE FROM profit_loss_variable WHERE profit_loss_report_id = $1', [id]);
      
      // Delete report
      await pool.query('DELETE FROM profit_loss_report WHERE id = $1', [id]);

      await pool.query('COMMIT');

      return NextResponse.json({
        success: true,
        message: 'Profit loss report deleted successfully'
      });

    } catch (error) {
      await pool.query('ROLLBACK');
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
