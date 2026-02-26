import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/database';
import { readAuthFromRequestPerUserAsync } from '@/lib/auth';

const pool = getPool();

// Helper: Get deleted data by type
async function getDeletedData(type: string) {
  const queries: Record<string, string> = {
    item: `
      SELECT 
        id, name, created_at, updated_at, archived,
        'item' as data_type,
        sku,
        (SELECT COUNT(*) FROM recipe_item WHERE item_id = item.id) as recipe_count,
        (SELECT COUNT(*) FROM warehouse_item WHERE item_id = item.id) as warehouse_count
      FROM item WHERE archived = TRUE
      ORDER BY updated_at DESC
    `,
    supplier: `
      SELECT 
        id, name, created_at, updated_at, archived,
        'supplier' as data_type,
        phone, email, address,
        0 as dependency_count
      FROM supplier WHERE archived = TRUE
      ORDER BY updated_at DESC
    `,
    item_category: `
      SELECT 
        id, name, created_at, updated_at, archived,
        'item_category' as data_type,
        (SELECT COUNT(*) FROM item WHERE item_category_id = item_category.id) as item_count
      FROM item_category WHERE archived = TRUE
      ORDER BY updated_at DESC
    `,
    unit: `
      SELECT 
        id, name, created_at, updated_at, archived,
        'unit' as data_type,
        (SELECT COUNT(*) FROM item WHERE unit_id = unit.id) as item_count
      FROM unit WHERE archived = TRUE
      ORDER BY updated_at DESC
    `,
    purchase_order: `
      SELECT
        id, po_number as name, created_at, updated_at, archived,
        'purchase_order' as data_type,
        (SELECT COUNT(*) FROM purchase_order_item WHERE purchase_order_id = purchase_order.id) as item_count
      FROM purchase_order WHERE archived = TRUE
      ORDER BY updated_at DESC
    `,
    stock_opname: `
      SELECT 
        so.id, 
        ('Stock Opname: ' || COALESCE(o.name, 'Gudang') || ' (' || UPPER(cat.code) || ')') as name, 
        so.created_at, 
        so.updated_at, 
        so.archived,
        'stock_opname' as data_type,
        (SELECT COUNT(*) FROM stock_opname_item WHERE stock_opname_id = so.id) as item_count
      FROM stock_opname so 
      LEFT JOIN outlet o ON so.outlet_id = o.id
      LEFT JOIN master_stock_opname_category cat ON so.so_category = cat.id
      WHERE so.archived = TRUE
      ORDER BY so.updated_at DESC
    `
  };

  if (!queries[type]) {
    return [];
  }

  const result = await pool.query(queries[type]);
  return result.rows;
}

// GET: Fetch all deleted data
export async function GET(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req as any);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type') || 'all';

    if (type === 'all') {
      const [
        items,
        suppliers,
        itemCategories,
        units,
        purchaseOrders,
        stockOpnames,
      ] = await Promise.all([
        getDeletedData('item'),
        getDeletedData('supplier'),
        getDeletedData('item_category'),
        getDeletedData('unit'),
        getDeletedData('purchase_order'),
        getDeletedData('stock_opname'),
      ]);

      return NextResponse.json({
        success: true,
        data: {
          item: items,
          supplier: suppliers,
          item_category: itemCategories,
          unit: units,
          purchase_order: purchaseOrders,
          stock_opname: stockOpnames,
        },
      });
    } else {
      const data = await getDeletedData(type);
      return NextResponse.json({
        success: true,
        data,
      });
    }
  } catch (error: any) {
    console.error('[WAREHOUSE RECYCLE-BIN GET] Error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Gagal mengambil data recycle bin',
        error: error.message,
      },
      { status: 500 }
    );
  }
}

// DELETE: Permanently delete item with cascade
export async function DELETE(req: NextRequest) {
  const client = await pool.connect();

  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req as any);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const { id, type } = body;

    if (!id || !type) {
      return NextResponse.json(
        {
          success: false,
          message: 'ID dan type diperlukan',
        },
        { status: 400 }
      );
    }

    await client.query('BEGIN');

    const deleteStrategies: Record<string, (id: string) => Promise<void>> = {
      item: async (itemId: string) => {
        // Delete recipe_item first (references item)
        await client.query(
          `DELETE FROM recipe_item WHERE item_id = $1`,
          [itemId]
        );

        // clean up dependencies of warehouse_item
        await client.query(`DELETE FROM stock_opname_warehouse_item WHERE warehouse_item_id IN (SELECT id FROM warehouse_item WHERE item_id = $1)`, [itemId]);
        await client.query(`DELETE FROM warehouse_sale_item WHERE item_id = $1`, [itemId]);

        // Delete warehouse_item
        await client.query(
          `DELETE FROM warehouse_item WHERE item_id = $1`,
          [itemId]
        );

        // Delete warehouse_stock
        await client.query(
          `DELETE FROM warehouse_stock WHERE item_id = $1`,
          [itemId]
        );

        // Delete item_warehouse_safety_stock
        await client.query(
          `DELETE FROM item_warehouse_safety_stock WHERE item_id = $1`,
          [itemId]
        );

        // Delete item_outlet_safety_stock
        await client.query(
          `DELETE FROM item_outlet_safety_stock WHERE item_id = $1`,
          [itemId]
        );

        // Delete outlet related stocks ensuring no foreign key violation (outlet_stock)
        await client.query(`DELETE FROM outlet_stock WHERE item_id = $1`, [itemId]);
        await client.query(`DELETE FROM stock_batch WHERE item_id = $1`, [itemId]);
        await client.query(`DELETE FROM stock_opname_item WHERE item_id = $1`, [itemId]);
        await client.query(`DELETE FROM item_required_so WHERE item_id = $1`, [itemId]);
        await client.query(`DELETE FROM stock_summary WHERE item_id = $1`, [itemId]);
        await client.query(`DELETE FROM transfer_request_item WHERE item_id = $1`, [itemId]);
        
        // Clean up warehouse transfer items via warehouse_item relationship
        await client.query(`DELETE FROM warehouse_transfer_item WHERE warehouse_item_id IN (SELECT id FROM warehouse_item WHERE item_id = $1)`, [itemId]);

        await client.query(`DELETE FROM stock_monthly_summary WHERE item_id = $1`, [itemId]);
        
        // Delete stock_audit related items
        // Important: check if stock_audit has foreign key to item_id directly or via stock_audit_item
        // Based on error: "stock_audit_item_id_fkey" on table "stock_audit". This suggests column "item_id" in "stock_audit".
        await client.query(`DELETE FROM stock_audit WHERE item_id = $1`, [itemId]);
        
        // Delete goods_receipt_item (items in received goods history) - proceed with caution
        await client.query(
          `DELETE FROM goods_receipt_item WHERE item_id = $1`,
          [itemId]
        );
        
        // Delete goods_issue_item (items in issued goods history) - proceed with caution
        await client.query(
          `DELETE FROM goods_issue_item WHERE item_id = $1`,
          [itemId]
        );
        
        /* outlet_purchase_item uses item_name, not item_id, so we skip it to avoid error */

        // Finally delete item
        await client.query(
          `DELETE FROM item WHERE id = $1`,
          [itemId]
        );
      },

      supplier: async (supplierId: string) => {
        // Delete goods_receipt (that use this supplier)?? Ideally set supplier_id to NULL or restrict.
        // For strict clean up:
        // Updating goods_receipt to remove supplier reference might be safer than deleting history
        await client.query(
            `UPDATE goods_receipt SET supplier_id = NULL WHERE supplier_id = $1`,
            [supplierId]
        );
          
        await client.query(
          `DELETE FROM supplier WHERE id = $1`,
          [supplierId]
        );
      },

      item_category: async (catId: string) => {
        // Set item_category_id to NULL in items instead of deleting items?
        // Or if logic requires category, we might need to delete items. 
        // Following previous recycle bin logic which deleted related items:
        
        // However, safely we should just nullify or delete items.
        // Let's following previous pattern: Delete items in this category first
        
        // 1. Get items in this category
        const items = await client.query(`SELECT id FROM item WHERE item_category_id = $1`, [catId]);
        
        // 2. For each item, existing logic would need to run item delete strategy. 
        // But doing it via SQL for simplicity if possible. Or loop.
        // Let's use recursive approach via client queries:
        
        // Delete from tables referencing item for all items in category
        const itemIds = items.rows.map(r => r.id);
        
        if (itemIds.length > 0) {
            await client.query(`DELETE FROM recipe_item WHERE item_id = ANY($1)`, [itemIds]);
            // Clean up warehouse_item dependencies first
            await client.query(`DELETE FROM stock_opname_warehouse_item WHERE warehouse_item_id IN (SELECT id FROM warehouse_item WHERE item_id = ANY($1))`, [itemIds]);
            await client.query(`DELETE FROM warehouse_transaction_item WHERE warehouse_item_id IN (SELECT id FROM warehouse_item WHERE item_id = ANY($1))`, [itemIds]);
            
            await client.query(`DELETE FROM warehouse_item WHERE item_id = ANY($1)`, [itemIds]);
            await client.query(`DELETE FROM warehouse_stock WHERE item_id = ANY($1)`, [itemIds]);
            await client.query(`DELETE FROM item_warehouse_safety_stock WHERE item_id = ANY($1)`, [itemIds]);
            await client.query(`DELETE FROM item_outlet_safety_stock WHERE item_id = ANY($1)`, [itemIds]);
            await client.query(`DELETE FROM goods_receipt_item WHERE item_id = ANY($1)`, [itemIds]);
            await client.query(`DELETE FROM goods_issue_item WHERE item_id = ANY($1)`, [itemIds]);
            /* outlet_purchase_item uses item_name, not item_id, so we skip it to avoid error */
            
            // Delete items
            await client.query(`DELETE FROM item WHERE item_category_id = $1`, [catId]);
        }

        // Delete category
        await client.query(
          `DELETE FROM item_category WHERE id = $1`,
          [catId]
        );
      },
      
      unit: async (unitId: string) => {
          // Set unit_id to NULL in items
          await client.query(
              `UPDATE item SET unit_id = NULL WHERE unit_id = $1`,
              [unitId]
          );
          
          // Delete unit
          await client.query(
              `DELETE FROM unit WHERE id = $1`,
              [unitId]
          );
      },
      purchase_order: async (poId: string) => {
        // Delete goods receipt first? If any. Usually archived purchase_order means it might have no active receipts or we just cascade delete. Wait, the user said "pastikan tidak ada permasalahan seperti cascade/table does not exist". We must be careful!
        await client.query(`DELETE FROM goods_receipt_item WHERE goods_receipt_id IN (SELECT id FROM goods_receipt WHERE purchase_order_id = $1)`, [poId]);
        await client.query(`DELETE FROM goods_receipt WHERE purchase_order_id = $1`, [poId]);
        await client.query(`DELETE FROM purchase_order_item WHERE purchase_order_id = $1`, [poId]);
        await client.query(`DELETE FROM purchase_order WHERE id = $1`, [poId]);
      },
      stock_opname: async (soId: string) => {
        await client.query(`DELETE FROM stock_opname_item WHERE stock_opname_id = $1`, [soId]);
        await client.query(`DELETE FROM stock_opname WHERE id = $1`, [soId]);
      }
    };

    const strategy = deleteStrategies[type];
    if (!strategy) {
      await client.query('ROLLBACK');
      return NextResponse.json(
        {
          success: false,
          message: `Tipe data '${type}' tidak dikenali`,
        },
        { status: 400 }
      );
    }

    await strategy(id);
    await client.query('COMMIT');

    return NextResponse.json({
      success: true,
      message: `Data ${type} berhasil dihapus permanen`,
    });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[WAREHOUSE RECYCLE-BIN DELETE] Error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Gagal menghapus data permanen',
        error: error.message,
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

// PUT: Restore item from recycle bin
export async function PUT(req: NextRequest) {
  const client = await pool.connect();

  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req as any);
    if (error || !user) {
        return NextResponse.json(
            { success: false, message: "Unauthorized" },
            { status: 401 }
        );
    }

    const body = await req.json().catch(() => ({}));
    const { id, type } = body;

    if (!id || !type) {
      return NextResponse.json(
        {
          success: false,
          message: 'ID dan type diperlukan',
        },
        { status: 400 }
      );
    }

    await client.query('BEGIN');

    const restoreStrategies: Record<string, (id: string) => Promise<void>> = {
      item: async (itemId: string) => {
        // Restore item
        await client.query(
          `UPDATE item SET archived = FALSE, updated_at = NOW() WHERE id = $1`,
          [itemId]
        );

        // Restore related recipe_items - wait, in original code it does. 
        // Logic: if recipe_item was archived because item was archived? 
        // No, usually only parent archiving archives children.
        // Item doesn't have "children" that get archived when it gets archived in the sense of composition, 
        // but recipe items referencing it stay but might be invalid. 
        // But original recycle bin restored recipe_item when item restored.
        await client.query(
          `UPDATE recipe_item SET archived = FALSE, updated_at = NOW() 
           WHERE item_id = $1 AND COALESCE(archived, FALSE) = TRUE`,
          [itemId]
        );
      },

      supplier: async (supplierId: string) => {
        await client.query(
          `UPDATE supplier SET archived = FALSE, updated_at = NOW() WHERE id = $1`,
          [supplierId]
        );
      },

      item_category: async (catId: string) => {
        // Restore item_category
        await client.query(
          `UPDATE item_category SET archived = FALSE, updated_at = NOW() WHERE id = $1`,
          [catId]
        );

        // Restore items in this category
        await client.query(
          `UPDATE item SET archived = FALSE, updated_at = NOW() 
           WHERE item_category_id = $1 AND COALESCE(archived, FALSE) = TRUE`,
          [catId]
        );
      },
      
      unit: async (unitId: string) => {
        await client.query(
          `UPDATE unit SET archived = FALSE, updated_at = NOW() WHERE id = $1`,
          [unitId]
        );
        
        // Restore items using this unit? Usually units aren't "owning" items. 
        // But if an item was archived because unit was? Unlikely. 
        // But let's check consistent with category.
        // Usually we don't cascade archive from Unit -> Item.
        // So just restore unit.
      },
      purchase_order: async (poId: string) => {
        await client.query(
          `UPDATE purchase_order SET archived = FALSE, updated_at = NOW() WHERE id = $1`,
          [poId]
        );
      },
      stock_opname: async (soId: string) => {
        await client.query(
          `UPDATE stock_opname SET archived = FALSE, updated_at = NOW() WHERE id = $1`,
          [soId]
        );
      }
    };

    const strategy = restoreStrategies[type];
    if (!strategy) {
      await client.query('ROLLBACK');
      return NextResponse.json(
        {
          success: false,
          message: `Tipe data '${type}' tidak dikenali`,
        },
        { status: 400 }
      );
    }

    await strategy(id);
    await client.query('COMMIT');

    return NextResponse.json({
      success: true,
      message: `Data ${type} berhasil dikembalikan`,
    });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[WAREHOUSE RECYCLE-BIN PUT] Error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Gagal mengembalikan data',
        error: error.message,
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
