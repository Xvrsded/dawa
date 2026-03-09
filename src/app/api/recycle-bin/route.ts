import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/lib/database';

const pool = getPool();

// Helper: Get deleted data by type
async function getDeletedData(type: string) {
  const queries: Record<string, string> = {
    menu: `
      SELECT 
        id, name, created_at, updated_at, archived,
        'menu' as data_type,
        (SELECT COUNT(*) FROM recipe WHERE menu_id = menu.id) as recipe_count,
        (SELECT COUNT(*) FROM menu_promo_item WHERE menu_id = menu.id) as promo_count
      FROM menu WHERE archived = TRUE
      ORDER BY updated_at DESC
    `,
    recipe: `
      SELECT 
        id, name, created_at, updated_at, archived,
        'recipe' as data_type,
        (SELECT COUNT(*) FROM recipe_item WHERE recipe_id = recipe.id) as item_count
      FROM recipe WHERE archived = TRUE
      ORDER BY updated_at DESC
    `,
    item: `
      SELECT 
        id, name, created_at, updated_at, archived,
        'item' as data_type,
        (SELECT COUNT(*) FROM recipe_item WHERE item_id = item.id) as recipe_count
      FROM item WHERE archived = TRUE
      ORDER BY updated_at DESC
    `,
    outlet: `
      SELECT 
        id, name, created_at, updated_at, archived,
        'outlet' as data_type,
        (SELECT COUNT(*) FROM outlet_keeper WHERE outlet_id = outlet.id) as keeper_count,
        (SELECT COUNT(*) FROM outlet_owner WHERE outlet_id = outlet.id) as owner_count
      FROM outlet WHERE archived = TRUE
      ORDER BY updated_at DESC
    `,
    payment_method: `
      SELECT 
        id, name, created_at, updated_at, archived,
        'payment_method' as data_type,
        0 as dependency_count
      FROM payment_method WHERE archived = TRUE
      ORDER BY updated_at DESC
    `,
    customer: `
      SELECT 
        id, full_name as name, created_at, updated_at, archived,
        'customer' as data_type,
        0 as dependency_count
      FROM customer WHERE archived = TRUE
      ORDER BY updated_at DESC
    `,
    supplier: `
      SELECT 
        id, name, created_at, updated_at, archived,
        'supplier' as data_type,
        0 as dependency_count
      FROM supplier WHERE archived = TRUE
      ORDER BY updated_at DESC
    `,
    menu_category: `
      SELECT 
        id, name, created_at, updated_at, archived,
        'menu_category' as data_type,
        (SELECT COUNT(*) FROM menu WHERE menu_category_id = menu_category.id) as menu_count
      FROM menu_category WHERE archived = TRUE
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
    topup_history: `
      SELECT 
        id, 
        ('Topup Rp ' || amount::text || ' - ' || COALESCE(description, '-')) as name, 
        created_at, 
        created_at as updated_at, 
        archived,
        'topup_history' as data_type,
        0 as dependency_count
      FROM maintenance_operational_topups WHERE archived = TRUE
      ORDER BY created_at DESC
    `,
    goods_receipt: `
      SELECT 
        gr.id, 
        ('Purchase WH: ' || COALESCE(gr.invoice_number, '-')) as name, 
        gr.received_at as created_at, 
        gr.updated_at, 
        gr.archived,
        'goods_receipt' as data_type,
        (SELECT COUNT(*) FROM goods_receipt_item WHERE goods_receipt_id = gr.id) as dependency_count
      FROM goods_receipt gr WHERE archived = TRUE
      ORDER BY updated_at DESC
    `,
    warehouse_sale: `
      SELECT 
        ws.id, 
        ('Sale WH: ' || ws.sale_date::text) as name, 
        ws.created_at, 
        ws.updated_at, 
        ws.archived,
        'warehouse_sale' as data_type,
        (SELECT COUNT(*) FROM warehouse_sale_item WHERE warehouse_sale_id = ws.id) as dependency_count,
        w.name as warehouse_name,
        COALESCE((
          SELECT json_agg(json_build_object(
            'item_name', i.name,
            'qty', wsi.qty,
            'price', wsi.unit_price,
            'total', wsi.total_price
          ))
          FROM warehouse_sale_item wsi
          JOIN item i ON i.id = wsi.item_id
          WHERE wsi.warehouse_sale_id = ws.id
        ), '[]'::json) as items_detail
      FROM warehouse_sale ws 
      LEFT JOIN warehouse w ON ws.warehouse_id = w.id
      WHERE ws.archived = TRUE
      ORDER BY ws.updated_at DESC
    `,
    stock_opname: `
      SELECT 
        so.id, 
        ('SO Outlet - ' || COALESCE(cat.name, 'Unknown') || ' - ' || o.name) as name, 
        so.created_at, 
        so.updated_at, 
        so.archived,
        'stock_opname' as data_type,
        (SELECT COUNT(*) FROM stock_opname_item WHERE stock_opname_id = so.id) as dependency_count,
        o.name as warehouse_name,
        COALESCE((
          SELECT json_agg(json_build_object(
            'item_name', coalesce(i.name, 'Unknown'),
            'qty', soi.qty,
            'damaged', soi.damaged,
            'remaining_stock', soi.remaining_stock
          ))
          FROM stock_opname_item soi
          LEFT JOIN item i ON i.id = soi.item_id
          WHERE soi.stock_opname_id = so.id
        ), '[]'::json) as items_detail
      FROM stock_opname so
      LEFT JOIN master_stock_opname_category cat ON cat.id = so.so_category
      LEFT JOIN outlet o ON so.outlet_id = o.id
      WHERE so.archived = TRUE
      ORDER BY so.updated_at DESC
    `,
    stock_opname_warehouse: `
      SELECT 
        sow.id, 
        ('SO WH: ' || COALESCE(sow.so_number, 'Unknown') || ' - ' || w.name) as name, 
        sow.created_at, 
        sow.updated_at, 
        sow.archived,
        'stock_opname_warehouse' as data_type,
        (SELECT COUNT(*) FROM stock_opname_warehouse_item WHERE stock_opname_warehouse_id = sow.id) as dependency_count,
        w.name as warehouse_name,
        COALESCE((
          SELECT json_agg(json_build_object(
            'item_name', coalesce(i.name, 'Unknown'),
            'qty', sowi.qty,
            'damaged', sowi.damaged
          ))
          FROM stock_opname_warehouse_item sowi
          LEFT JOIN warehouse_item wi ON wi.id = sowi.warehouse_item_id
          LEFT JOIN item i ON i.id = wi.item_id
          WHERE sowi.stock_opname_warehouse_id = sow.id
        ), '[]'::json) as items_detail
      FROM stock_opname_warehouse sow
      LEFT JOIN warehouse w ON sow.warehouse_id = w.id
      WHERE sow.archived = TRUE
      ORDER BY sow.updated_at DESC
    `,
    transaction: `
      SELECT 
        t.id, 
        ('Sale Outlet: ' || COALESCE(t.order_number, '-')) as name, 
        t.created_at, 
        t.updated_at, 
        t.archived,
        'transaction' as data_type,
        (SELECT COUNT(*) FROM transaction_item WHERE transaction_id = t.id) as dependency_count
      FROM transaction t WHERE archived = TRUE
      ORDER BY updated_at DESC
    `,
    cash_ledger: `
      SELECT 
        cl.id, 
        ((CASE WHEN clc.type = 'in' THEN 'Kas Masuk: ' ELSE 'Kas Keluar: ' END) || cl.amount::text || ' (' || COALESCE(cl.description, '-') || ')') as name, 
        cl.created_at, 
        cl.updated_at, 
        cl.archived,
        'cash_ledger' as data_type,
        0 as dependency_count
      FROM cash_ledger cl 
      LEFT JOIN cash_ledger_category clc ON cl.cash_ledger_category_id = clc.id
      WHERE cl.archived = TRUE
      ORDER BY cl.updated_at DESC
    `,
    profit_loss: `
      SELECT 
        plr.id, 
        ('Laporan L/R: ' || o.name || ' - ' || TO_CHAR(TO_DATE(plr.report_month::text, 'MM'), 'Month') || ' ' || plr.report_year) as name, 
        plr.created_at, 
        plr.updated_at, 
        plr.archived,
        'profit_loss' as data_type,
        (SELECT COUNT(*) FROM profit_loss_variable WHERE profit_loss_report_id = plr.id) as variable_count
      FROM profit_loss_report plr 
      LEFT JOIN outlet o ON plr.outlet_id = o.id
      WHERE plr.archived = TRUE
      ORDER BY plr.updated_at DESC
    `,
    attendance: `
      SELECT 
        di.id, 
        di.name, 
        di.created_at, 
        di.updated_at, 
        di.archived,
        'attendance' as data_type,
        0 as attendance_count
      FROM deleted_items di WHERE di.data_type = 'attendance'
      ORDER BY di.updated_at DESC
    `,
  };

  if (!queries[type]) {
    return [];
  }

  try {
    const result = await pool.query(queries[type]);
    return result.rows;
  } catch (error: any) {
    // If error occurs (e.g. table/column missing), return empty array so other tabs still work
    console.warn(`[RecycleBin] Warning: Failed to fetch data for type '${type}'.`, error.message);
    return [];
  }
}

// GET: Fetch all deleted data
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type') || 'all';

    if (type === 'all') {
      const [
        menus,
        recipes,
        items,
        outlets,
        paymentMethods,
        customers,
        suppliers,
        menuCategories,
        itemCategories,
        topupHistories,
        goodsReceipts,
        warehouseSales,
        transactions,
        cashLedgers,
        profitLossReports,
        attendances,
      ] = await Promise.all([
        getDeletedData('menu'),
        getDeletedData('recipe'),
        getDeletedData('item'),
        getDeletedData('outlet'),
        getDeletedData('payment_method'),
        getDeletedData('customer'),
        getDeletedData('supplier'),
        getDeletedData('menu_category'),
        getDeletedData('item_category'),
        getDeletedData('topup_history'),
        getDeletedData('goods_receipt'),
        getDeletedData('warehouse_sale'),
        getDeletedData('transaction'),
        getDeletedData('cash_ledger'),
        getDeletedData('profit_loss'),
        getDeletedData('attendance'),
      ]);

      return NextResponse.json({
        success: true,
        data: {
          menu: menus,
          recipe: recipes,
          item: items,
          outlet: outlets,
          payment_method: paymentMethods,
          customer: customers,
          supplier: suppliers,
          menu_category: menuCategories,
          item_category: itemCategories,
          topup_history: topupHistories,
          goods_receipt: goodsReceipts,
          warehouse_sale: warehouseSales,
          transaction: transactions,
          cash_ledger: cashLedgers,
          profit_loss: profitLossReports,
          attendance: attendances,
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
    console.error('[RECYCLE-BIN GET] Error:', error);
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
    const body = await req.json().catch(() => ({}));
    const { id, ids, type } = body;

    // Support batch ids[] atau single id
    const targetIds: string[] = ids && Array.isArray(ids) && ids.length > 0
      ? ids
      : id ? [id] : [];

    if (targetIds.length === 0 || !type) {
      return NextResponse.json(
        {
          success: false,
          message: 'ID/IDs dan type diperlukan',
        },
        { status: 400 }
      );
    }

    await client.query('BEGIN');

    const deleteStrategies: Record<string, (id: string) => Promise<void>> = {
      menu: async (menuId: string) => {
        // 1. Clean up dependencies related to menu usage
        await client.query(`DELETE FROM menu_promo_menu_usage WHERE menu_id = $1`, [menuId]);
        await client.query(`DELETE FROM menu_promo_item WHERE menu_id = $1`, [menuId]);

        // 2. Clean up Recipe & Ingredients
        // First get related recipes to delete their items
        await client.query(
          `DELETE FROM recipe_item 
           WHERE recipe_id IN (SELECT id FROM recipe WHERE menu_id = $1)`,
          [menuId]
        );
        await client.query(`DELETE FROM recipe WHERE menu_id = $1`, [menuId]);

        // 3. Clean up Transactions (Sales) - CRITICAL
        // Menus are sold in transactions. We must delete transaction items ref this menu.
        // Note: This modifies history, but permanent delete implies complete removal.
        await client.query(`DELETE FROM transaction_item WHERE menu_id = $1`, [menuId]);

        // 4. Forecasting/Planning data (if any)
        // await client.query(`DELETE FROM forecasting WHERE menu_id = $1`, [menuId]);

        // Finally delete menu
        await client.query(`DELETE FROM menu WHERE id = $1`, [menuId]);
      },

      recipe: async (recipeId: string) => {
        await client.query(`DELETE FROM recipe_item WHERE recipe_id = $1`, [recipeId]);
        await client.query(`DELETE FROM recipe WHERE id = $1`, [recipeId]);
      },

      recipe_item: async (itemId: string) => {
        await client.query(`DELETE FROM recipe_item WHERE id = $1`, [itemId]);
      },

      item: async (itemId: string) => {
        // 1. Clean up Recipe usage
        await client.query(`DELETE FROM recipe_item WHERE item_id = $1`, [itemId]);

        // 2. Clean up Inventory/Stocks
        await client.query(`DELETE FROM outlet_stock WHERE item_id = $1`, [itemId]);
        await client.query(`DELETE FROM stock_batch WHERE item_id = $1`, [itemId]);
        await client.query(`DELETE FROM stock_opname_item WHERE item_id = $1`, [itemId]);
        await client.query(`DELETE FROM item_required_so WHERE item_id = $1`, [itemId]);
        await client.query(`DELETE FROM stock_summary WHERE item_id = $1`, [itemId]);
        await client.query(`DELETE FROM transfer_request_item WHERE item_id = $1`, [itemId]);
        await client.query(`DELETE FROM warehouse_transfer_item WHERE warehouse_item_id IN (SELECT id FROM warehouse_item WHERE item_id = $1)`, [itemId]);
        await client.query(`DELETE FROM stock_monthly_summary WHERE item_id = $1`, [itemId]);
        await client.query(`DELETE FROM item_warehouse_safety_stock WHERE item_id = $1`, [itemId]);
        await client.query(`DELETE FROM item_outlet_safety_stock WHERE item_id = $1`, [itemId]);

        // Warehouse specific cleanups
        // cleanup dependencies of warehouse_item
        await client.query(`DELETE FROM stock_opname_warehouse_item WHERE warehouse_item_id IN (SELECT id FROM warehouse_item WHERE item_id = $1)`, [itemId]);
        await client.query(`DELETE FROM warehouse_sale_item WHERE item_id = $1`, [itemId]);

        await client.query(`DELETE FROM warehouse_stock WHERE item_id = $1`, [itemId]);
        await client.query(`DELETE FROM warehouse_item WHERE item_id = $1`, [itemId]);


        // 3. Clean up Logistics (In/Out)
        // Warning: This affects historical data of goods in/out
        await client.query(`DELETE FROM goods_receipt_item WHERE item_id = $1`, [itemId]);
        await client.query(`DELETE FROM goods_issue_item WHERE item_id = $1`, [itemId]);
        /* outlet_purchase_item uses item_name, not item_id, so we skip it to avoid error */

        /* menu_promo_item has menu_id, not item_id, so we skip to avoid error */

        // Finally delete item
        await client.query(`DELETE FROM item WHERE id = $1`, [itemId]);
      },

      outlet: async (outletId: string) => {
        // Helper: safely delete/update menggunakan SAVEPOINT
        let spCounter = 0;
        const safeExec = async (sql: string, params: any[]) => {
          const sp = `sp_safe_${spCounter++}`;
          await client.query(`SAVEPOINT ${sp}`);
          try {
            await client.query(sql, params);
            await client.query(`RELEASE SAVEPOINT ${sp}`);
          } catch (e: any) {
            await client.query(`ROLLBACK TO SAVEPOINT ${sp}`);
            if (e.code !== '42P01' && e.code !== '42703') throw e;
          }
        };

        // === STEP 1: NULL-kan/hapus FK referensi outlet_keeper ===
        await safeExec(
          `UPDATE warehouse_sale SET verified_by = NULL WHERE verified_by IN (SELECT id FROM outlet_keeper WHERE outlet_id = $1)`,
          [outletId]
        );
        // warehouse_sale_complaint.outlet_keeper_id adalah NOT NULL, jadi harus DELETE bukan SET NULL
        await safeExec(
          `DELETE FROM warehouse_sale_complaint WHERE outlet_keeper_id IN (SELECT id FROM outlet_keeper WHERE outlet_id = $1)`,
          [outletId]
        );

        // === STEP 2: Hapus tabel yang referensi outlet_keeper ===
        await safeExec(`DELETE FROM outlet_attendance WHERE outlet_keeper_id IN (SELECT id FROM outlet_keeper WHERE outlet_id = $1)`, [outletId]);
        // PENTING: hapus stock_opname_item dulu sebelum stock_opname!
        await safeExec(`DELETE FROM stock_opname_item WHERE stock_opname_id IN (SELECT id FROM stock_opname WHERE outlet_keeper_id IN (SELECT id FROM outlet_keeper WHERE outlet_id = $1))`, [outletId]);
        await safeExec(`DELETE FROM stock_opname WHERE outlet_keeper_id IN (SELECT id FROM outlet_keeper WHERE outlet_id = $1)`, [outletId]);

        // === STEP 3: Hapus semua child tabel outlet (dari query FK aktual) ===
        // outlet_attendance (outlet_id FK)
        await safeExec(`DELETE FROM outlet_attendance WHERE outlet_id = $1`, [outletId]);

        // Cash & Finance
        await safeExec(`DELETE FROM cash_ledger WHERE outlet_id = $1`, [outletId]);
        // PENTING: hapus profit_loss_variable dulu sebelum profit_loss_report!
        await safeExec(`DELETE FROM profit_loss_variable WHERE profit_loss_report_id IN (SELECT id FROM profit_loss_report WHERE outlet_id = $1)`, [outletId]);
        await safeExec(`DELETE FROM profit_loss_report WHERE outlet_id = $1`, [outletId]);

        // Delivery & Settings
        await safeExec(`DELETE FROM delivery_note_setting WHERE outlet_id = $1`, [outletId]);
        await safeExec(`DELETE FROM warehouse_invoice_sequence WHERE outlet_id = $1`, [outletId]);
        await safeExec(`DELETE FROM warehouse_order_sequence WHERE outlet_id = $1`, [outletId]);

        // Purchasing
        await safeExec(`DELETE FROM outlet_purchase_item WHERE outlet_purchase_id IN (SELECT id FROM outlet_purchase WHERE outlet_id = $1)`, [outletId]);
        await safeExec(`DELETE FROM outlet_purchase WHERE outlet_id = $1`, [outletId]);

        // Transactions
        await safeExec(`DELETE FROM transaction_item WHERE transaction_id IN (SELECT id FROM transaction WHERE outlet_id = $1)`, [outletId]);
        await safeExec(`DELETE FROM transaction WHERE outlet_id = $1`, [outletId]);

        // Stock & Inventory
        // PENTING: hapus stock_opname_item DULU sebelum stock_opname
        await safeExec(`DELETE FROM stock_opname_item WHERE stock_opname_id IN (SELECT id FROM stock_opname WHERE outlet_id = $1)`, [outletId]);
        await safeExec(`DELETE FROM stock_opname WHERE outlet_id = $1`, [outletId]);
        await safeExec(`DELETE FROM stock_audit WHERE outlet_id = $1`, [outletId]);
        await safeExec(`DELETE FROM stock_monthly_summary WHERE outlet_id = $1`, [outletId]);
        await safeExec(`DELETE FROM stock WHERE outlet_id = $1`, [outletId]);
        await safeExec(`DELETE FROM outlet_stock WHERE outlet_id = $1`, [outletId]);
        await safeExec(`DELETE FROM item_outlet_safety_stock WHERE outlet_id = $1`, [outletId]);

        // Logistics
        await safeExec(`DELETE FROM goods_issue_item WHERE goods_issue_id IN (SELECT id FROM goods_issue WHERE outlet_id = $1)`, [outletId]);
        await safeExec(`DELETE FROM goods_issue WHERE outlet_id = $1`, [outletId]);

        // Warehouse relations
        // PENTING: warehouse_sale.buyer_id adalah NOT NULL → harus DELETE warehouse_sale beserta children-nya
        // Hapus semua child warehouse_sale yang buyer-nya dari outlet ini
        await safeExec(`DELETE FROM warehouse_sale_complaint WHERE warehouse_sale_id IN (SELECT id FROM warehouse_sale WHERE buyer_id IN (SELECT id FROM warehouse_buyer WHERE outlet_id = $1))`, [outletId]);
        await safeExec(`DELETE FROM warehouse_sale_item WHERE warehouse_sale_id IN (SELECT id FROM warehouse_sale WHERE buyer_id IN (SELECT id FROM warehouse_buyer WHERE outlet_id = $1))`, [outletId]);
        await safeExec(`DELETE FROM warehouse_sale_attachment WHERE warehouse_sale_id IN (SELECT id FROM warehouse_sale WHERE buyer_id IN (SELECT id FROM warehouse_buyer WHERE outlet_id = $1))`, [outletId]);
        await safeExec(`DELETE FROM warehouse_sale WHERE buyer_id IN (SELECT id FROM warehouse_buyer WHERE outlet_id = $1)`, [outletId]);
        // Sisa complaint yang masih referensi buyer outlet ini (lewat buyer_id langsung)
        await safeExec(`DELETE FROM warehouse_sale_complaint WHERE buyer_id = $1`, [outletId]);
        await safeExec(`DELETE FROM warehouse_buyer WHERE outlet_id = $1`, [outletId]);

        // Transfer
        await safeExec(`DELETE FROM transfer_request_item WHERE transfer_request_id IN (SELECT id FROM transfer_request WHERE to_outlet_id = $1)`, [outletId]);
        await safeExec(`DELETE FROM transfer_request WHERE to_outlet_id = $1`, [outletId]);

        // Maintenance
        // PENTING: hapus semua child maintenance_job dulu sebelum maintenance_job!
        await safeExec(`DELETE FROM maintenance_job_asset WHERE maintenance_job_id IN (SELECT id FROM maintenance_job WHERE outlet_id = $1)`, [outletId]);
        await safeExec(`DELETE FROM maintenance_job_item WHERE maintenance_job_id IN (SELECT id FROM maintenance_job WHERE outlet_id = $1)`, [outletId]);
        await safeExec(`DELETE FROM maintenance_job_photo WHERE maintenance_job_id IN (SELECT id FROM maintenance_job WHERE outlet_id = $1)`, [outletId]);
        await safeExec(`DELETE FROM maintenance_job_technician WHERE maintenance_job_id IN (SELECT id FROM maintenance_job WHERE outlet_id = $1)`, [outletId]);
        await safeExec(`DELETE FROM maintenance_job WHERE outlet_id = $1`, [outletId]);

        // Category & mapping
        await safeExec(`DELETE FROM outlet_category_mapping WHERE outlet_id = $1`, [outletId]);

        // === STEP 4: Hapus outlet_keeper & outlet_owner ===
        await safeExec(`DELETE FROM outlet_keeper WHERE outlet_id = $1`, [outletId]);
        await safeExec(`DELETE FROM outlet_owner WHERE outlet_id = $1`, [outletId]);

        // === STEP 5: Hapus outlet utama ===
        await client.query(`DELETE FROM outlet WHERE id = $1`, [outletId]);
      },

      payment_method: async (pmId: string) => {
        // Delete transactions using this payment method
        await client.query(`DELETE FROM transaction WHERE payment_method_id = $1`, [pmId]);
        await client.query(`DELETE FROM payment_method WHERE id = $1`, [pmId]);
      },

      customer: async (customerId: string) => {
        // Delete transactions for this customer
        // Note: This deletes sales history for this customer.
        // Delete transaction items first
        await client.query(`DELETE FROM transaction_item 
                           WHERE transaction_id IN (SELECT id FROM transaction WHERE customer_id = $1)`,
          [customerId]);
        await client.query(`DELETE FROM transaction WHERE customer_id = $1`, [customerId]);

        await client.query(`DELETE FROM customer WHERE id = $1`, [customerId]);
      },

      supplier: async (supplierId: string) => {
        // Delete goods_receipt items first (via goods_receipt)
        await client.query(
          `DELETE FROM goods_receipt_item 
           WHERE goods_receipt_id IN (SELECT id FROM goods_receipt WHERE supplier_id = $1)`,
          [supplierId]
        );

        // Delete goods_receipt
        await client.query(
          `DELETE FROM goods_receipt WHERE supplier_id = $1`,
          [supplierId]
        );

        // Finally delete supplier
        await client.query(
          `DELETE FROM supplier WHERE id = $1`,
          [supplierId]
        );
      },

      menu_category: async (catId: string) => {
        // 1. Clean up dependencies for ALL menus in this category
        // Get Menu IDs first (optional, but good for nested subqueries)
        // We can do direct deletes using subqueries

        // Delete promo usage
        await client.query(
          `DELETE FROM menu_promo_menu_usage 
           WHERE menu_id IN (SELECT id FROM menu WHERE menu_category_id = $1)`,
          [catId]
        );
        await client.query(
          `DELETE FROM menu_promo_item 
           WHERE menu_id IN (SELECT id FROM menu WHERE menu_category_id = $1)`,
          [catId]
        );

        // Delete recipe items for recipes of menus in this category
        await client.query(
          `DELETE FROM recipe_item 
           WHERE recipe_id IN (
             SELECT id FROM recipe WHERE menu_id IN (SELECT id FROM menu WHERE menu_category_id = $1)
           )`,
          [catId]
        );
        // Delete recipes
        await client.query(
          `DELETE FROM recipe WHERE menu_id IN (SELECT id FROM menu WHERE menu_category_id = $1)`,
          [catId]
        );

        // Delete Transaction Items (Sales)
        await client.query(
          `DELETE FROM transaction_item 
           WHERE menu_id IN (SELECT id FROM menu WHERE menu_category_id = $1)`,
          [catId]
        );

        // 2. Delete Menus
        await client.query(
          `DELETE FROM menu WHERE menu_category_id = $1`,
          [catId]
        );

        // 3. Delete Category
        await client.query(
          `DELETE FROM menu_category WHERE id = $1`,
          [catId]
        );
      },

      item_category: async (catId: string) => {
        // 1. Clean up dependencies for ALL items in this category

        // Delete Recipe Items using these items
        await client.query(
          `DELETE FROM recipe_item 
           WHERE item_id IN (SELECT id FROM item WHERE item_category_id = $1)`,
          [catId]
        );

        // Delete Stocks
        await client.query(
          `DELETE FROM stock WHERE item_id IN (SELECT id FROM item WHERE item_category_id = $1)`,
          [catId]
        );
        await client.query(
          `DELETE FROM stock_opname_item WHERE item_id IN (SELECT id FROM item WHERE item_category_id = $1)`,
          [catId]
        );
        await client.query(
          `DELETE FROM stock_monthly_summary WHERE item_id IN (SELECT id FROM item WHERE item_category_id = $1)`,
          [catId]
        );
        await client.query(
          `DELETE FROM item_warehouse_safety_stock WHERE item_id IN (SELECT id FROM item WHERE item_category_id = $1)`,
          [catId]
        );
        await client.query(
          `DELETE FROM item_outlet_safety_stock WHERE item_id IN (SELECT id FROM item WHERE item_category_id = $1)`,
          [catId]
        );

        // Warehouse cleaning
        await client.query(
          `DELETE FROM stock_opname_warehouse_item WHERE warehouse_item_id IN (SELECT id FROM warehouse_item WHERE item_id IN (SELECT id FROM item WHERE item_category_id = $1))`,
          [catId]
        );
        await client.query(
          `DELETE FROM warehouse_transaction_item WHERE warehouse_item_id IN (SELECT id FROM warehouse_item WHERE item_id IN (SELECT id FROM item WHERE item_category_id = $1))`,
          [catId]
        );
        await client.query(
          `DELETE FROM warehouse_stock WHERE item_id IN (SELECT id FROM item WHERE item_category_id = $1)`,
          [catId]
        );
        await client.query(
          `DELETE FROM warehouse_item WHERE item_id IN (SELECT id FROM item WHERE item_category_id = $1)`,
          [catId]
        );

        // Delete Logistics
        await client.query(
          `DELETE FROM goods_receipt_item WHERE item_id IN (SELECT id FROM item WHERE item_category_id = $1)`,
          [catId]
        );
        await client.query(
          `DELETE FROM goods_issue_item WHERE item_id IN (SELECT id FROM item WHERE item_category_id = $1)`,
          [catId]
        );
        /* outlet_purchase_item uses item_name, so we skip it to avoid error */

        /* menu_promo_item has menu_id, not item_id, so we skip to avoid error */

        // 2. Delete Items
        await client.query(
          `DELETE FROM item WHERE item_category_id = $1`,
          [catId]
        );

        // 3. Delete Category
        await client.query(
          `DELETE FROM item_category WHERE id = $1`,
          [catId]
        );
      },

      topup_history: async (id: string) => {
        await client.query(`DELETE FROM maintenance_operational_balance_mutations WHERE topup_id = $1`, [id]);
        await client.query(`DELETE FROM maintenance_operational_topups WHERE id = $1`, [id]);
      },

      goods_receipt: async (id: string) => {
        await client.query(`DELETE FROM goods_receipt_item WHERE goods_receipt_id = $1`, [id]);
        await client.query(`DELETE FROM goods_receipt WHERE id = $1`, [id]);
      },

      warehouse_sale: async (id: string) => {
        await client.query(`DELETE FROM warehouse_sale_item WHERE warehouse_sale_id = $1`, [id]);
        await client.query(`DELETE FROM warehouse_sale_complaint WHERE warehouse_sale_id = $1`, [id]);
        await client.query(`DELETE FROM warehouse_sale_attachment WHERE warehouse_sale_id = $1`, [id]);
        await client.query(`DELETE FROM warehouse_sale WHERE id = $1`, [id]);
      },

      stock_opname: async (id: string) => {
        const res = await client.query(`SELECT stock_opname_session_id FROM stock_opname WHERE id = $1`, [id]);
        const sessionId = res.rows[0]?.stock_opname_session_id;

        await client.query(`DELETE FROM stock_opname_item WHERE stock_opname_id = $1`, [id]);
        await client.query(`DELETE FROM stock_opname WHERE id = $1`, [id]);

        if (sessionId) {
          await client.query(`DELETE FROM stock_opname_session WHERE id = $1`, [sessionId]);
        }
      },

      stock_opname_warehouse: async (id: string) => {
        await client.query(`DELETE FROM stock_opname_warehouse_item WHERE stock_opname_warehouse_id = $1`, [id]);
        await client.query(`DELETE FROM stock_opname_warehouse WHERE id = $1`, [id]);
      },

      transaction: async (id: string) => {
        await client.query(`DELETE FROM transaction_item WHERE transaction_id = $1`, [id]);
        await client.query(`DELETE FROM transaction WHERE id = $1`, [id]);
      },

      cash_ledger: async (id: string) => {
        await client.query(`DELETE FROM cash_ledger WHERE id = $1`, [id]);
      },

      profit_loss: async (id: string) => {
        await client.query(`DELETE FROM profit_loss_variable WHERE profit_loss_report_id = $1`, [id]);
        await client.query(`DELETE FROM profit_loss_report WHERE id = $1`, [id]);
      },

      attendance: async (id: string) => {
        await client.query(`DELETE FROM deleted_items WHERE id = $1`, [id]);
      },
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

    // Proses semua ID dalam satu transaction
    for (const targetId of targetIds) {
      console.log(`[DELETE] Processing ${type} id=${targetId}`);
      await strategy(targetId);
      console.log(`[DELETE] Done ${type} id=${targetId}`);
    }
    await client.query('COMMIT');

    return NextResponse.json({
      success: true,
      message: `${targetIds.length} data ${type} berhasil dihapus permanen`,
    });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => { });
    console.error('[RECYCLE-BIN DELETE] Error full:', JSON.stringify({
      message: error?.message,
      code: error?.code,
      detail: error?.detail,
      table: error?.table,
      constraint: error?.constraint,
    }));
    return NextResponse.json(
      {
        success: false,
        message: 'Gagal menghapus data permanen',
        detail: error?.message || error?.detail || String(error),
        constraint: error?.constraint,
        code: error?.code,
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
    const body = await req.json().catch(() => ({}));
    const { id, ids, type } = body;

    // Support batch ids[] atau single id
    const targetIds: string[] = ids && Array.isArray(ids) && ids.length > 0
      ? ids
      : id ? [id] : [];

    if (targetIds.length === 0 || !type) {
      return NextResponse.json(
        {
          success: false,
          message: 'ID/IDs dan type diperlukan',
        },
        { status: 400 }
      );
    }

    await client.query('BEGIN');

    const restoreStrategies: Record<string, (id: string) => Promise<void>> = {
      menu: async (menuId: string) => {
        // Restore menu first
        await client.query(
          `UPDATE menu SET archived = FALSE, updated_at = NOW() WHERE id = $1`,
          [menuId]
        );

        // Restore all related recipes (original ones that were linked to this menu)
        await client.query(
          `UPDATE recipe SET archived = FALSE, updated_at = NOW() 
           WHERE menu_id = $1 AND COALESCE(archived, FALSE) = TRUE`,
          [menuId]
        );

        // Restore all recipe_items from those restored recipes
        await client.query(
          `UPDATE recipe_item SET archived = FALSE, updated_at = NOW() 
           WHERE recipe_id IN (
             SELECT id FROM recipe WHERE menu_id = $1 AND COALESCE(archived, FALSE) = FALSE
           )`,
          [menuId]
        );

        // Restore menu_promo_item
        await client.query(
          `UPDATE menu_promo_item SET archived = FALSE, updated_at = NOW() 
           WHERE menu_id = $1 AND COALESCE(archived, FALSE) = TRUE`,
          [menuId]
        );
      },

      recipe: async (recipeId: string) => {
        // Restore recipe first
        await client.query(
          `UPDATE recipe SET archived = FALSE, updated_at = NOW() WHERE id = $1`,
          [recipeId]
        );

        // Get the menu_id of this recipe to find cloned items
        const recipeData = await client.query(
          `SELECT menu_id FROM recipe WHERE id = $1`,
          [recipeId]
        );

        // Restore all recipe_items from this recipe
        await client.query(
          `UPDATE recipe_item SET archived = FALSE, updated_at = NOW() 
           WHERE recipe_id = $1`,
          [recipeId]
        );

        // If this recipe was originally tied to a menu, also restore cloned items
        // These are items that were cloned to recipes without a menu (menu_id = NULL)
        if (recipeData.rows.length > 0 && recipeData.rows[0].menu_id) {
          // Find recipes without menu that have items matching original recipe items
          await client.query(
            `UPDATE recipe_item SET archived = FALSE, updated_at = NOW() 
             WHERE recipe_id IN (
               SELECT r.id FROM recipe r 
               WHERE r.menu_id IS NULL 
               AND r.created_at > (SELECT created_at FROM recipe WHERE id = $1)
               AND EXISTS (
                 SELECT 1 FROM recipe_item ri 
                 WHERE ri.recipe_id = r.id 
                 AND ri.item_id IN (
                   SELECT item_id FROM recipe_item WHERE recipe_id = $1
                 )
               )
             )`,
            [recipeId]
          );
        }
      },

      recipe_item: async (itemId: string) => {
        await client.query(
          `UPDATE recipe_item SET archived = FALSE, updated_at = NOW() WHERE id = $1`,
          [itemId]
        );
      },

      item: async (itemId: string) => {
        // Restore item
        await client.query(
          `UPDATE item SET archived = FALSE, updated_at = NOW() WHERE id = $1`,
          [itemId]
        );

        // Restore related recipe_items
        await client.query(
          `UPDATE recipe_item SET archived = FALSE, updated_at = NOW() 
           WHERE item_id = $1`,
          [itemId]
        );
      },

      outlet: async (outletId: string) => {
        // Restore outlet
        await client.query(
          `UPDATE outlet SET archived = FALSE, updated_at = NOW() WHERE id = $1`,
          [outletId]
        );

        // Restore outlet_keeper
        await client.query(
          `UPDATE outlet_keeper SET archived = FALSE, updated_at = NOW() 
           WHERE outlet_id = $1`,
          [outletId]
        );

        // Restore outlet_owner
        await client.query(
          `UPDATE outlet_owner SET archived = FALSE, updated_at = NOW() 
           WHERE outlet_id = $1`,
          [outletId]
        );
      },

      payment_method: async (pmId: string) => {
        await client.query(
          `UPDATE payment_method SET archived = FALSE, updated_at = NOW() WHERE id = $1`,
          [pmId]
        );
      },

      customer: async (customerId: string) => {
        await client.query(
          `UPDATE customer SET archived = FALSE, updated_at = NOW() WHERE id = $1`,
          [customerId]
        );
      },

      supplier: async (supplierId: string) => {
        await client.query(
          `UPDATE supplier SET archived = FALSE, updated_at = NOW() WHERE id = $1`,
          [supplierId]
        );
      },

      menu_category: async (catId: string) => {
        // Restore menu_category
        await client.query(
          `UPDATE menu_category SET archived = FALSE, updated_at = NOW() WHERE id = $1`,
          [catId]
        );

        // Restore menus in this category
        await client.query(
          `UPDATE menu SET archived = FALSE, updated_at = NOW() 
           WHERE menu_category_id = $1`,
          [catId]
        );

        // Restore recipes from those menus
        await client.query(
          `UPDATE recipe SET archived = FALSE, updated_at = NOW() 
           WHERE menu_id IN (SELECT id FROM menu WHERE menu_category_id = $1)`,
          [catId]
        );

        // Restore recipe_items from those recipes
        await client.query(
          `UPDATE recipe_item SET archived = FALSE, updated_at = NOW() 
           WHERE recipe_id IN (
             SELECT id FROM recipe 
             WHERE menu_id IN (SELECT id FROM menu WHERE menu_category_id = $1)
           )`,
          [catId]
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
           WHERE item_category_id = $1`,
          [catId]
        );

        // Restore recipe_items using those items
        await client.query(
          `UPDATE recipe_item SET archived = FALSE, updated_at = NOW() 
           WHERE item_id IN (SELECT id FROM item WHERE item_category_id = $1)`,
          [catId]
        );
      },

      topup_history: async (id: string) => {
        await client.query(`UPDATE maintenance_operational_topups SET archived = FALSE WHERE id = $1`, [id]);
      },

      goods_receipt: async (id: string) => {
        await client.query(`UPDATE goods_receipt SET archived = FALSE, updated_at = NOW() WHERE id = $1`, [id]);
      },

      warehouse_sale: async (id: string) => {
        await client.query(`UPDATE warehouse_sale SET archived = FALSE, updated_at = NOW() WHERE id = $1`, [id]);
      },

      stock_opname: async (id: string) => {
        await client.query(`UPDATE stock_opname SET archived = FALSE, updated_at = NOW() WHERE id = $1`, [id]);
      },

      stock_opname_warehouse: async (id: string) => {
        await client.query(`UPDATE stock_opname_warehouse SET archived = FALSE, updated_at = NOW() WHERE id = $1`, [id]);
      },

      transaction: async (id: string) => {
        await client.query(`UPDATE transaction SET archived = FALSE, updated_at = NOW() WHERE id = $1`, [id]);
      },

      cash_ledger: async (id: string) => {
        await client.query(`UPDATE cash_ledger SET archived = FALSE, updated_at = NOW() WHERE id = $1`, [id]);
      },

      profit_loss: async (id: string) => {
        await client.query(`UPDATE profit_loss_variable SET archived = FALSE, updated_at = NOW() WHERE profit_loss_report_id = $1`, [id]);
        await client.query(`UPDATE profit_loss_report SET archived = FALSE, updated_at = NOW() WHERE id = $1`, [id]);
      },

      attendance: async (id: string) => {
        // 1. Get the data from deleted_items
        const res = await client.query('SELECT data FROM deleted_items WHERE id = $1', [id]);
        if (res.rowCount === 0) throw new Error('Data not found in recycle bin');

        const row = res.rows[0];
        const data = JSON.parse(row.data);

        // 2. Insert back into outlet_attendance
        // We assume the original ID is preserved in the data object
        await client.query(`
          INSERT INTO outlet_attendance (
            id, outlet_id, outlet_keeper_id, user_id, 
            check_in_time, check_out_time, status, note, 
            check_in_photo, check_out_photo, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          ON CONFLICT (id) DO UPDATE SET
            outlet_id = EXCLUDED.outlet_id,
            updated_at = NOW()
        `, [
          data.id,
          data.outlet_id,
          data.outlet_keeper_id,
          data.user_id,
          data.check_in_time,
          data.check_out_time,
          data.status,
          data.note,
          data.check_in_photo,
          data.check_out_photo,
          data.created_at,
          data.updated_at
        ]);

        // 3. Delete from deleted_items
        await client.query(`DELETE FROM deleted_items WHERE id = $1`, [id]);
      },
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

    // Proses semua ID dalam satu transaction
    for (const targetId of targetIds) {
      await strategy(targetId);
    }
    await client.query('COMMIT');

    return NextResponse.json({
      success: true,
      message: `${targetIds.length} data ${type} berhasil dikembalikan`,
    });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => { });
    console.error('[RECYCLE-BIN PUT] Error:', error);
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
