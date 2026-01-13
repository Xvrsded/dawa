import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  readAuthFromRequestPerUserAsync,
  getOutletIdForUser,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    // Read authentication from request
    const auth = await readAuthFromRequestPerUserAsync(req);
    if (!auth?.user || auth?.error) {
      return NextResponse.json(
        { success: false, message: auth?.error || "Unauthorized" },
        { status: 401 }
      );
    }

    // Get outlet ID for current user
    const outletId = await getOutletIdForUser(auth.user.id);
    if (!outletId) {
      return NextResponse.json(
        { success: false, message: "Outlet not found" },
        { status: 404 }
      );
    }

    // Get request body
    const body = await req.json();
    const { productId } = body;

    if (!productId) {
      return NextResponse.json(
        { success: false, message: "Product ID is required" },
        { status: 400 }
      );
    }

    const pool = getPool();

    // 1. Get recipe for this product
    const recipeRes = await pool.query(
      `SELECT id FROM recipe WHERE menu_id = $1 AND archived = FALSE`,
      [productId]
    );

    if (recipeRes.rowCount === 0) {
      return NextResponse.json({
        success: true,
        data: [],
        message: "No recipe found for this product"
      });
    }

    const recipeId = recipeRes.rows[0].id;

    // 2. Get ALL packaging items (default + optional) for this recipe
    const packagingRes = await pool.query(
      `SELECT ri.id, ri.item_id, ri.qty, ri.is_optional, ri.parent_item_id, ri.created_at,
              i.name as item_name, i.image, i.safety_stock,
              u.name as unit_name
       FROM recipe_item ri
       INNER JOIN item i ON ri.item_id = i.id
       LEFT JOIN unit u ON i.unit_id = u.id
       WHERE ri.recipe_id = $1 
         AND ri.item_type = 'PACKAGING'
         AND ri.archived = FALSE
         AND i.archived = FALSE
       ORDER BY ri.is_optional ASC, ri.created_at ASC`,
      [recipeId]
    );

    // 3. Get outlet stock for all packaging items
    const packagingItems = packagingRes.rows;
    const itemIds = packagingItems.map(item => item.item_id);
    
    let stockData = new Map();
    if (itemIds.length > 0) {
      const stockRes = await pool.query(
        `SELECT item_id, qty FROM outlet_stock 
         WHERE outlet_id = $1 AND item_id = ANY($2::uuid[]) AND archived = FALSE`,
        [outletId, itemIds]
      );
      
      stockData = new Map(
        stockRes.rows.map(row => [row.item_id, row.qty])
      );
    }

    // 4. Process packaging items: collect defaults and their optionals
    const defaultItems = packagingItems.filter(item => !item.is_optional);
    const optionalItems = packagingItems.filter(item => item.is_optional);
    
    // Group optional items by parent_item_id
    const optionalByParent = new Map();
    for (const optional of optionalItems) {
      if (optional.parent_item_id) {
        if (!optionalByParent.has(optional.parent_item_id)) {
          optionalByParent.set(optional.parent_item_id, []);
        }
        optionalByParent.get(optional.parent_item_id).push(optional);
      }
    }

    // 5. Build final packaging list
    const finalPackagingItems = [];

    // Process default items first
    for (const defaultItem of defaultItems) {
      finalPackagingItems.push({
        id: defaultItem.item_id,
        recipe_item_id: defaultItem.id,
        name: defaultItem.item_name,
        image: defaultItem.image,
        safety_stock: defaultItem.safety_stock,
        unit_name: defaultItem.unit_name || 'pcs',
        usage_qty: Number(defaultItem.qty) || 0,
        stock_qty: stockData.get(defaultItem.item_id) || 0,
        is_optional: false,
        parent_item_id: null,
        created_at: defaultItem.created_at
      });

      // Add optional items for this default
      const optionals = optionalByParent.get(defaultItem.id) || [];
      for (const optional of optionals) {
        finalPackagingItems.push({
          id: optional.item_id,
          recipe_item_id: optional.id,
          name: optional.item_name,
          image: optional.image,
          safety_stock: optional.safety_stock,
          unit_name: optional.unit_name || 'pcs',
          usage_qty: Number(optional.qty) || 0,
          stock_qty: stockData.get(optional.item_id) || 0,
          is_optional: true,
          parent_item_id: optional.parent_item_id,
          created_at: optional.created_at
        });
      }
    }

    return NextResponse.json({
      success: true,
      data: finalPackagingItems,
      count: finalPackagingItems.length
    });

  } catch (error) {
    console.error("Error fetching packaging items:", error);
    return NextResponse.json(
      { 
        success: false, 
        message: "Internal server error",
        error: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    );
  }
}
