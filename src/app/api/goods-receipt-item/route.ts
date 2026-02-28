import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

interface GoodsReceiptItem {
  id: string;
  goods_receipt_id: string | null;
  item_id: string | null;
  qty: number | null;
  unit_cost: number | null;
  batch_number: string | null;
  created_at: string;
  updated_at: string;
  item_name?: string;
  item_sku?: string | null;
  unit_name?: string | null;
  safety_stock?: number | null;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const goods_receipt_id = searchParams.get('goods_receipt_id');

    const rows: GoodsReceiptItem[] = await query(
      `
      SELECT 
        gri.id,
        gri.goods_receipt_id,
        gri.item_id,
        gri.qty,
        gri.unit_cost,
        gri.batch_number,
        gri.created_at,
        gri.updated_at,
        i.name AS item_name,
        i.sku AS item_sku,
        0::numeric AS safety_stock,
        u.name AS unit_name
      FROM goods_receipt_item gri
      LEFT JOIN item i ON i.id = gri.item_id
      LEFT JOIN unit u ON u.id = i.unit_id
      ${goods_receipt_id ? 'WHERE gri.goods_receipt_id = $1' : ''}
      ORDER BY gri.created_at DESC
    `, goods_receipt_id ? [goods_receipt_id] : undefined);
    return NextResponse.json(rows);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch goods receipt items' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { goods_receipt_id, item_id, qty, unit_cost, batch_number, purchase_order_item_id } = await request.json();

    const numericQty = qty != null ? Number(qty) : null;

    // Tentukan unit_cost efektif:
    // 1) Jika request mengirim unit_cost (valid), pakai itu
    // 2) Jika tidak ada, dan ada mapping di master supplier_item untuk (supplier_id dari goods_receipt, item_id), pakai itu
    let effectiveUnitCost: number | null = null;

    // Prefer input user (unit_cost dari body) agar stok masuk bisa override harga supplier.
    if (unit_cost !== null && unit_cost !== undefined && unit_cost !== "") {
      const asNumber = Number(unit_cost);
      effectiveUnitCost = isNaN(asNumber) ? null : asNumber;
    }

    if (effectiveUnitCost === null && goods_receipt_id && item_id) {
      try {
        const priceRows: any[] = await query(
          `SELECT si.unit_cost
             FROM goods_receipt gr
             JOIN supplier_item si
               ON si.supplier_id = gr.supplier_id
              AND si.item_id = $2
              AND COALESCE(si.archived, FALSE) = FALSE
            WHERE gr.id = $1
            LIMIT 1`,
          [goods_receipt_id, item_id]
        );

        if (Array.isArray(priceRows) && priceRows.length > 0) {
          const rawCost = (priceRows[0] as any).unit_cost;
          if (rawCost !== null && rawCost !== undefined && !isNaN(Number(rawCost))) {
            effectiveUnitCost = Number(rawCost);
          }
        }
      } catch (e) {
        console.error('[goods-receipt-item][POST] Failed to load supplier_item price:', e);
      }
    }

    if (goods_receipt_id && item_id && effectiveUnitCost !== null) {
      try {
        await query(
          `UPDATE supplier_item si
              SET unit_cost = $3,
                  updated_at = NOW()
            FROM goods_receipt gr
           WHERE gr.id = $1
             AND si.supplier_id = gr.supplier_id
             AND si.item_id = $2`,
          [goods_receipt_id, item_id, effectiveUnitCost]
        );
      } catch (e) {
        console.error(
          "[goods-receipt-item][POST] Failed to update supplier_item.unit_cost:",
          e
        );
      }
    }

    const rows = await query(
      `INSERT INTO goods_receipt_item (goods_receipt_id, item_id, purchase_order_item_id, qty, unit_cost, batch_number, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,NOW(),NOW())
       RETURNING id, goods_receipt_id, item_id, purchase_order_item_id, qty, unit_cost, batch_number, created_at, updated_at`,
      [goods_receipt_id || null, item_id || null, purchase_order_item_id || null, numericQty || null, effectiveUnitCost, batch_number || null]
    );

    const created = rows[0] as any;

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to create goods receipt item' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { id, goods_receipt_id, item_id, qty, unit_cost, batch_number, purchase_order_item_id } = await request.json();
    if (!id) return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    const rows = await query(
      `UPDATE goods_receipt_item SET goods_receipt_id=$1, item_id=$2, purchase_order_item_id=$3, qty=$4, unit_cost=$5, batch_number=$6, updated_at=NOW()
       WHERE id=$7
       RETURNING id, goods_receipt_id, item_id, purchase_order_item_id, qty, unit_cost, batch_number, created_at, updated_at`,
      [goods_receipt_id || null, item_id || null, purchase_order_item_id || null, qty || null, unit_cost || null, batch_number || null, id]
    );
    if (rows.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(rows[0]);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update goods receipt item' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { id } = await request.json();
    if (!id) return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    const rows = await query('DELETE FROM goods_receipt_item WHERE id=$1 RETURNING id', [id]);
    if (rows.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ success: true, id: rows[0].id });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete goods receipt item' }, { status: 500 });
  }
}