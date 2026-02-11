import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";

export async function GET(req: NextRequest) {
    try {
        const pool = getPool();
        const client = await pool.connect();

        try {
            // 1. List all tables
            const tablesRes = await client.query(`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
        ORDER BY table_name;
      `);

            const tableNames = tablesRes.rows.map((r: any) => r.table_name);

            // 2. Check columns for likely-problematic tables
            const targetTables = [
                'warehouse_sale',
                'warehouse_sale_item',
                'warehouse_order_sequence',
                'warehouse_invoice_sequence',
                'stock_opname_date',
                'goods_issue',
                'goods_issue_item',
                'warehouse_buyer'
            ];

            const columnsData: any = {};

            for (const tableName of targetTables) {
                if (!tableNames.includes(tableName)) {
                    columnsData[tableName] = "MISSING_TABLE";
                    continue;
                }

                const colRes = await client.query(`
           SELECT column_name, data_type, is_nullable
           FROM information_schema.columns 
           WHERE table_name = $1
           ORDER BY ordinal_position
         `, [tableName]);
                columnsData[tableName] = colRes.rows;
            }

            return NextResponse.json({
                success: true,
                message: "Schema dump successful",
                data: {
                    tables: tableNames,
                    details: columnsData
                }
            });

        } finally {
            client.release();
        }

    } catch (err: any) {
        return NextResponse.json({
            success: false,
            message: "Error fetching schema",
            error: err.message
        }, { status: 500 });
    }
}
