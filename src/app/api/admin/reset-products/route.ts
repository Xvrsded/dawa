import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  findUserById,
  readAuthFromRequestPerUserAsync,
  verifyPasswordBcrypt,
} from "@/lib/auth";

export const runtime = "nodejs";

function normalizeRoleName(name: string | null | undefined): string {
  return String(name || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * GET: Fetch counts or paginated previews for product related tables
 * Query params: table?, page?, search?
 */
export async function GET(req: NextRequest) {
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const role = normalizeRoleName(user.role);
    if (!(role === "super admin" || role === "superadmin")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const pool = getPool();
    const url = new URL(req.url);
    const targetTable = url.searchParams.get("table");
    const page = parseInt(url.searchParams.get("page") || "1");
    const search = url.searchParams.get("search") || "";
    const limit = 10;
    const offset = (page - 1) * limit;

    const tableConfigs: Record<string, string[]> = {
      menu: ["id", "name", "created_at"],
      item: ["id", "name", "sku", "created_at"],
      recipe: ["id", "name", "total_cost", "created_at"],
      unit: ["id", "name", "code", "created_at"],
      menu_category: ["id", "name", "created_at"],
      item_category: ["id", "name", "created_at"],
    };

    if (targetTable && tableConfigs[targetTable]) {
      const cols = tableConfigs[targetTable].join(", ");
      let query = `SELECT ${cols} FROM "${targetTable}"`;
      let countQuery = `SELECT COUNT(*)::bigint FROM "${targetTable}"`;
      const params: any[] = [];

      if (search) {
        const searchPattern = `%${search}%`;
        const searchCols = tableConfigs[targetTable].filter(c => c === "name" || c === "sku" || c === "code");
        if (searchCols.length > 0) {
            const searchClause = searchCols.map((c, i) => `"${c}" ILIKE $${i + 1}`).join(" OR ");
            query += ` WHERE ${searchClause}`;
            countQuery += ` WHERE ${searchClause}`;
            searchCols.forEach(() => params.push(searchPattern));
        }
      }

      query += ` ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
      const dataRes = await pool.query(query, [...params, limit, offset]);
      const countRes = await pool.query(countQuery, params);
      
      return NextResponse.json({
        success: true,
        data: dataRes.rows,
        total: Number(countRes.rows[0].count),
        page,
        limit
      });
    }

    // Default: Fetch counts
    const [
      menuRes,
      itemRes,
      recipeRes,
      unitRes,
      menuCategoryRes,
      itemCategoryRes,
    ] = await Promise.all([
      pool.query(`SELECT COUNT(*)::bigint AS cnt FROM menu`),
      pool.query(`SELECT COUNT(*)::bigint AS cnt FROM item`),
      pool.query(`SELECT COUNT(*)::bigint AS cnt FROM recipe`),
      pool.query(`SELECT COUNT(*)::bigint AS cnt FROM unit`),
      pool.query(`SELECT COUNT(*)::bigint AS cnt FROM menu_category`),
      pool.query(`SELECT COUNT(*)::bigint AS cnt FROM item_category`),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        menu: { count: Number(menuRes.rows[0].cnt) },
        item: { count: Number(itemRes.rows[0].cnt) },
        recipe: { count: Number(recipeRes.rows[0].cnt) },
        unit: { count: Number(unitRes.rows[0].cnt) },
        menu_category: { count: Number(menuCategoryRes.rows[0].cnt) },
        item_category: { count: Number(itemCategoryRes.rows[0].cnt) },
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to fetch product data" },
      { status: 500 }
    );
  }
}

/**
 * DELETE: Delete a single row
 */
export async function DELETE(req: NextRequest) {
  const client = await getPool().connect();
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const role = normalizeRoleName(user.role);
    if (!(role === "super admin" || role === "superadmin")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const url = new URL(req.url);
    const table = url.searchParams.get("table");
    const id = url.searchParams.get("id");

    if (!table || !id) return NextResponse.json({ error: "Table and ID are required" }, { status: 400 });

    const validTables = ["menu", "item", "recipe", "unit", "menu_category", "item_category"];
    if (!validTables.includes(table)) return NextResponse.json({ error: "Invalid table" }, { status: 400 });

    await client.query("BEGIN");

    if (table === "menu") {
      await client.query(`UPDATE transaction_item SET menu_id = NULL WHERE menu_id = $1`, [id]);
      await client.query(`DELETE FROM menu_promo_item WHERE menu_id = $1`, [id]);
      await client.query(`DELETE FROM recipe WHERE menu_id = $1`, [id]);
    } else if (table === "item") {
      await client.query(`DELETE FROM warehouse_stock WHERE item_id = $1`, [id]);
      await client.query(`DELETE FROM outlet_stock WHERE item_id = $1`, [id]);
    } else if (table === "unit") {
       await client.query(`UPDATE menu SET unit_id = NULL WHERE unit_id = $1`, [id]);
       await client.query(`UPDATE item SET unit_id = NULL WHERE unit_id = $1`, [id]);
    }
    
    await client.query(`DELETE FROM "${table}" WHERE id = $1`, [id]);
    await client.query("COMMIT");

    return NextResponse.json({ success: true, message: "Data berhasil dihapus" });
  } catch (err: any) {
    await client.query("ROLLBACK");
    return NextResponse.json({ error: err?.message || "Internal server error" }, { status: 500 });
  } finally {
    client.release();
  }
}

/**
 * POST: Reset a specific table or all product data
 */
export async function POST(req: NextRequest) {
  const client = await getPool().connect();
  try {
    const { user, error } = await readAuthFromRequestPerUserAsync(req);
    if (error || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const role = normalizeRoleName(user.role);
    if (!(role === "super admin" || role === "superadmin")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const password = typeof body?.password === "string" ? body.password : "";
    const target = (body?.target || "all").toString().toLowerCase();

    if (!password) return NextResponse.json({ error: "Password is required" }, { status: 400 });

    const dbUser = await findUserById(user.id);
    if (!dbUser) return NextResponse.json({ error: "User not found" }, { status: 404 });

    const passwordOk = await verifyPasswordBcrypt(password, dbUser.password);
    if (!passwordOk) return NextResponse.json({ error: "Password salah" }, { status: 401 });

    await client.query("BEGIN");

    if (target === "recipe" || target === "all") {
      await client.query(`DELETE FROM recipe_item`);
      await client.query(`DELETE FROM recipe`);
    }

    if (target === "menu" || target === "all") {
      await client.query(`UPDATE transaction_item SET menu_id = NULL`);
      await client.query(`DELETE FROM menu_promo_item`);
      await client.query(`DELETE FROM menu_promo_menu_usage`);
      if (target === "menu") {
          await client.query(`DELETE FROM recipe_item`);
          await client.query(`DELETE FROM recipe`);
      }
      await client.query(`DELETE FROM menu`);
    }

    if (target === "item" || target === "all") {
        await client.query(`DELETE FROM warehouse_item`);
        await client.query(`DELETE FROM warehouse_stock`);
        await client.query(`DELETE FROM item_warehouse_safety_stock`);
        await client.query(`DELETE FROM outlet_stock`);
        await client.query(`DELETE FROM item_outlet_safety_stock`);
        await client.query(`DELETE FROM stock_batch`);
        await client.query(`DELETE FROM item_required_so`);
        await client.query(`DELETE FROM goods_receipt_item`);
        await client.query(`DELETE FROM goods_issue_item`);
        await client.query(`DELETE FROM recipe_item`);
        await client.query(`DELETE FROM item`);
    }

    if (target === "unit" || target === "all") {
        await client.query(`UPDATE menu SET unit_id = NULL`);
        await client.query(`UPDATE item SET unit_id = NULL`);
        await client.query(`UPDATE recipe_item SET unit_id = NULL`);
        await client.query(`DELETE FROM unit`);
    }

    if (target === "menu_category" || target === "all") {
        await client.query(`UPDATE menu SET menu_category_id = NULL`);
        await client.query(`DELETE FROM menu_category`);
    }

    if (target === "item_category" || target === "all") {
        await client.query(`UPDATE item SET item_category_id = NULL`);
        await client.query(`DELETE FROM recipe_item_category`);
        await client.query(`DELETE FROM item_category`);
    }

    await client.query("COMMIT");

    return NextResponse.json({ success: true, message: `Data ${target === "all" ? "produk" : target} berhasil di-reset` });
  } catch (err: any) {
    try { await client.query("ROLLBACK"); } catch {}
    return NextResponse.json({ error: err?.message || "Failed to reset data" }, { status: 500 });
  } finally {
    client.release();
  }
}
