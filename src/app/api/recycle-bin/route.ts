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
    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type') || 'all';

    if (type === 'all') {
      // Fetch all types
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
      menu: async (menuId: string) => {
        // Delete menu_promo_menu_usage first (references both menu and menu_promo)
        await client.query(
          `DELETE FROM menu_promo_menu_usage WHERE menu_id = $1`,
          [menuId]
        );

        // Delete menu_promo_item (references menu via cascade, but we do it first)
        await client.query(
          `DELETE FROM menu_promo_item WHERE menu_id = $1`,
          [menuId]
        );

        // Delete recipe_item first (child of recipe)
        await client.query(
          `DELETE FROM recipe_item 
           WHERE recipe_id IN (SELECT id FROM recipe WHERE menu_id = $1)`,
          [menuId]
        );

        // Delete recipe
        await client.query(
          `DELETE FROM recipe WHERE menu_id = $1`,
          [menuId]
        );

        // Finally delete menu
        await client.query(
          `DELETE FROM menu WHERE id = $1`,
          [menuId]
        );
      },

      recipe: async (recipeId: string) => {
        // Delete recipe_item first
        await client.query(
          `DELETE FROM recipe_item WHERE recipe_id = $1`,
          [recipeId]
        );

        // Then delete recipe
        await client.query(
          `DELETE FROM recipe WHERE id = $1`,
          [recipeId]
        );
      },

      recipe_item: async (itemId: string) => {
        await client.query(
          `DELETE FROM recipe_item WHERE id = $1`,
          [itemId]
        );
      },

      item: async (itemId: string) => {
        // Delete recipe_item first (references item)
        await client.query(
          `DELETE FROM recipe_item WHERE item_id = $1`,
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

        // Then delete item
        await client.query(
          `DELETE FROM item WHERE id = $1`,
          [itemId]
        );
      },

      outlet: async (outletId: string) => {
        // 1. Delete Outlet Keepers & Owners
        await client.query(`DELETE FROM outlet_keeper WHERE outlet_id = $1`, [outletId]);
        await client.query(`DELETE FROM outlet_owner WHERE outlet_id = $1`, [outletId]);

        // 2. Delete Cash Ledger & Finance
        await client.query(`DELETE FROM cash_ledger WHERE outlet_id = $1`, [outletId]);
        await client.query(`DELETE FROM profit_loss_variable WHERE profit_loss_report_id IN (SELECT id FROM profit_loss_report WHERE outlet_id = $1)`, [outletId]);
        await client.query(`DELETE FROM profit_loss_report WHERE outlet_id = $1`, [outletId]);

        // 3. Delete Purchasing (Outlet Purchase)
        await client.query(`DELETE FROM outlet_purchase_item WHERE outlet_purchase_id IN (SELECT id FROM outlet_purchase WHERE outlet_id = $1)`, [outletId]);
        await client.query(`DELETE FROM outlet_purchase WHERE outlet_id = $1`, [outletId]);

        // 4. Delete Transactions (Sales)
        // Delete transaction items first
        await client.query(`DELETE FROM transaction_item WHERE transaction_id IN (SELECT id FROM transaction WHERE outlet_id = $1)`, [outletId]);
        // Delete transaction payments (if separate table exists, assuming transaction_payment or similar, but often in transaction)
        // If transaction has other children like 'transaction_history', delete them too.
        // For now, assuming standard transaction_item relation.
        await client.query(`DELETE FROM transaction WHERE outlet_id = $1`, [outletId]);

        // 5. Delete Inventory / Stock Data
        await client.query(`DELETE FROM stock_opname WHERE outlet_id = $1`, [outletId]);
        // Assuming table 'stock' or 'outlet_stock' exists with outlet_id
        await client.query(`DELETE FROM stock WHERE outlet_id = $1`, [outletId]); 
        await client.query(`DELETE FROM item_outlet_safety_stock WHERE outlet_id = $1`, [outletId]);

        // 6. Delete Operational Data
        await client.query(`DELETE FROM attendance WHERE outlet_id = $1`, [outletId]);
        await client.query(`DELETE FROM maintenance_job WHERE outlet_id = $1`, [outletId]);
        
        // 7. Delete Logistics (Goods Issue/Receipt)
        // Careful: Goods Issue usually from Warehouse TO Outlet. 
        // Goods Receipt usually at Warehouse. 
        // If we delete outlet, we might want to keep the warehouse record but nullify outlet_id? 
        // Or delete if it's strictly an outlet transfer record.
        // Let's delete for clean-up if it's a recycle bin permanent delete.
        await client.query(`DELETE FROM goods_issue_item WHERE goods_issue_id IN (SELECT id FROM goods_issue WHERE outlet_id = $1)`, [outletId]);
        await client.query(`DELETE FROM goods_issue WHERE outlet_id = $1`, [outletId]);

        // Finally delete outlet
        await client.query(`DELETE FROM outlet WHERE id = $1`, [outletId]);
      },

      payment_method: async (pmId: string) => {
        await client.query(
          `DELETE FROM payment_method WHERE id = $1`,
          [pmId]
        );
      },

      customer: async (customerId: string) => {
        await client.query(
          `DELETE FROM customer WHERE id = $1`,
          [customerId]
        );
      },

      supplier: async (supplierId: string) => {
        await client.query(
          `DELETE FROM supplier WHERE id = $1`,
          [supplierId]
        );
      },

      menu_category: async (catId: string) => {
        // Delete menus in this category first
        await client.query(
          `DELETE FROM menu WHERE menu_category_id = $1`,
          [catId]
        );

        // Delete category
        await client.query(
          `DELETE FROM menu_category WHERE id = $1`,
          [catId]
        );
      },

      item_category: async (catId: string) => {
        // Delete items in this category first
        await client.query(
          `DELETE FROM item WHERE item_category_id = $1`,
          [catId]
        );

        // Delete category
        await client.query(
          `DELETE FROM item_category WHERE id = $1`,
          [catId]
        );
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

    await strategy(id);
    await client.query('COMMIT');

    return NextResponse.json({
      success: true,
      message: `Data ${type} berhasil dihapus permanen`,
    });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[RECYCLE-BIN DELETE] Error:', error);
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
      message: `Data ${type} dan relasi terkait berhasil dikembalikan`,
    });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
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
