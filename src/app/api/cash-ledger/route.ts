import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import {
  readAuthFromRequestPerUserAsync,
  getOutletIdForUser,
} from "@/lib/auth";

// ==========================================================
// 🧾 POST: Simpan data kas masuk / keluar
// ==========================================================
export async function POST(req: Request) {
  const client = await getPool().connect();

  try {
    const body = await req.json();
    const {
      cash_ledger_category_id,
      amount,
      description,
      file_attachment,
      source_type,
      report_number,
    } = body;

    // console.log("📥 Received cash ledger data:", {
    //   cash_ledger_category_id,
    //   amount,
    //   description: description?.substring(0, 50),
    //   has_file: !!file_attachment,
    // });

    // Validasi input
    if (!cash_ledger_category_id) {
      console.error("❌ Validation failed: cash_ledger_category_id is missing");
      return NextResponse.json(
        {
          success: false,
          message: "cash_ledger_category_id wajib diisi",
        },
        { status: 400 }
      );
    }

    if (amount === undefined || amount === null || amount === "") {
      console.error("❌ Validation failed: amount is missing");
      return NextResponse.json(
        {
          success: false,
          message: "amount wajib diisi",
        },
        { status: 400 }
      );
    }

    const amountValue = parseFloat(String(amount));
    if (isNaN(amountValue)) {
      console.error("❌ Validation failed: amount is not a number:", amount);
      return NextResponse.json(
        {
          success: false,
          message: "amount harus berupa angka",
        },
        { status: 400 }
      );
    }

    // Pastikan cash_ledger_category_id adalah string/UUID
    const categoryId = String(cash_ledger_category_id);
    const desc = description ? String(description).trim() : "";
    const fileAttach = file_attachment ? String(file_attachment).trim() : null;

    // Pre-check FK agar error jadi 400 jika referensi tidak valid
    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    const OUTLET_ID = await getOutletIdForUser(user.id);
    if (!OUTLET_ID) {
      return NextResponse.json(
        { success: false, message: "Outlet pengguna tidak ditemukan" },
        { status: 400 }
      );
    }
    const outletCheck = await client.query(
      "SELECT 1 FROM outlet WHERE id = $1 LIMIT 1",
      [OUTLET_ID]
    );
    if (outletCheck.rowCount === 0) {
      return NextResponse.json(
        { success: false, message: "outlet_id tidak ditemukan di database" },
        { status: 400 }
      );
    }

    const categoryCheck = await client.query(
      "SELECT type FROM cash_ledger_category WHERE id = $1 LIMIT 1",
      [categoryId]
    );
    if (categoryCheck.rowCount === 0) {
      return NextResponse.json(
        { success: false, message: "cash_ledger_category_id tidak ditemukan" },
        { status: 400 }
      );
    }

    const categoryType: string | null = categoryCheck.rows[0]?.type || null;
    // Hanya isi source_type jika kategori bertipe 'out'; untuk 'in' selalu NULL
    const sourceTypeForInsert =
      categoryType === "out"
        ? source_type
          ? String(source_type).trim() || null
          : null
        : null;

    await client.query("BEGIN");

    // console.log("💾 Inserting cash ledger:", {
    //   outlet_id: OUTLET_ID,
    //   category_id: categoryId,
    //   amount: amountValue,
    // });

    const result = await client.query(
      `
      INSERT INTO cash_ledger (
        outlet_id,
        cash_ledger_category_id,
        amount,
        description,
        file_attachment,
        source_type,
        report_number,
        created_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
      RETURNING id;
      `,
      [OUTLET_ID, categoryId, amountValue, desc, fileAttach, sourceTypeForInsert, report_number]
    );

    console.log("✅ Cash ledger saved:", result.rows[0].id);

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      message: "Data kas berhasil disimpan",
      data: { id: result.rows[0].id },
    });
  } catch (error: any) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("❌ Error during rollback:", rollbackError);
    }
    console.error("❌ Error saving cash ledger:", {
      message: error.message,
      stack: error.stack,
      name: error.name,
    });
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menyimpan data kas",
        error: error.message,
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

// ==========================================================
// 📊 GET: Ambil data kas masuk / keluar
// ==========================================================
export async function GET(req: Request) {
  try {
    const pool = getPool();
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type"); // "in" | "out" | null (semua)
    const outletIdParam = searchParams.get("outlet_id");
    const dateParam = searchParams.get("date"); // format: YYYY-MM-DD
    const startDateParam = searchParams.get("start_date"); // format: YYYY-MM-DD
    const endDateParam = searchParams.get("end_date"); // format: YYYY-MM-DD
    const scope = searchParams.get("scope"); // "global" untuk abaikan filter outlet

    // @ts-ignore
    const nextReq = req as any;
    const { user, error } = await readAuthFromRequestPerUserAsync(nextReq);
    if (error || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    // Jika scope=global, abaikan filter outlet (dipakai untuk laporan agregat di dashboard)
    // Jika tidak, gunakan outlet_id dari query atau dari user yang login
    const OUTLET_ID = scope === "global" ? null : outletIdParam || (await getOutletIdForUser(user.id));

    const where: string[] = ["1=1"];
    const values: any[] = [];

    if (OUTLET_ID) {
      values.push(OUTLET_ID);
      where.push(`cl.outlet_id = $${values.length}`);
    }

    // Filter archived = false
    where.push("cl.archived = FALSE");
    where.push("clc.archived = FALSE");

    // Filter tanggal
    // - Jika date diset, ambil tanggal itu
    // - Jika start/end diset, ambil rentang
    // - Jika tidak ada filter tanggal, batasi 1 bulan terakhir
    if (dateParam) {
      values.push(dateParam);
      where.push(`DATE(cl.created_at) = $${values.length}`);
    } else if (startDateParam && endDateParam) {
      values.push(startDateParam);
      values.push(endDateParam);
      where.push(
        `DATE(cl.created_at) BETWEEN $${values.length - 1} AND $${values.length}`
      );
    } else if (startDateParam) {
      values.push(startDateParam);
      where.push(`DATE(cl.created_at) >= $${values.length}`);
    } else if (endDateParam) {
      values.push(endDateParam);
      where.push(`DATE(cl.created_at) <= $${values.length}`);
    } else {
      where.push("cl.created_at >= NOW() - INTERVAL '1 month'");
    }

    // Filter tipe kas masuk/keluar berdasarkan category.type
    if (type === "in") {
      where.push("clc.type = 'in'");
    } else if (type === "out") {
      where.push("clc.type = 'out'");
    }

    const filter = `WHERE ${where.join(" AND ")}`;

    const result = await pool.query(
      `
      SELECT 
        cl.id,
        cl.report_number,
        cl.outlet_id,
        cl.cash_ledger_category_id,
        cl.amount,
        cl.description,
        cl.file_attachment,
        cl.source_type,
        cl.archived,
        cl.created_at,
        cl.updated_at,
        o.name as outlet_name,
        clc.name as category_name,
        clc.type as category_type
      FROM cash_ledger cl
      LEFT JOIN outlet o ON cl.outlet_id = o.id
      LEFT JOIN cash_ledger_category clc ON cl.cash_ledger_category_id = clc.id
      ${filter}
      ORDER BY cl.created_at DESC
    `,
      values
    );
    console.log("Successfully fetched", result.rows.length, "cash ledgers");
    return NextResponse.json({
      success: true,
      total: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    console.error("Error fetching cash ledgers:", error);
    return NextResponse.json(
      { error: "Failed to fetch cash ledgers" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const client = await getPool().connect();

  try {
    const { id, outlet_id, cash_ledger_category_id, amount, description } =
      await request.json();
    console.log("Updating cash ledger:", id);

    if (!id) {
      return NextResponse.json({ error: "ID is required" }, { status: 400 });
    }

    if (!amount || amount <= 0) {
      return NextResponse.json(
        { error: "Amount is required and must be greater than 0" },
        { status: 400 }
      );
    }

    // Authentication check
    // @ts-ignore
    const nextReq = request as any;
    const { user, error: authError } = await readAuthFromRequestPerUserAsync(
      nextReq
    );
    if (authError || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const result = await client.query(
      "UPDATE cash_ledger SET outlet_id = $1, cash_ledger_category_id = $2, amount = $3, description = $4, updated_at = NOW() WHERE id = $5 RETURNING id, outlet_id, cash_ledger_category_id, amount, description, created_at, updated_at",
      [
        outlet_id || null,
        cash_ledger_category_id || null,
        amount,
        description || null,
        id,
      ]
    );

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: "Cash ledger not found" },
        { status: 404 }
      );
    }

    console.log("Cash ledger updated successfully:", result.rows[0]);
    return NextResponse.json(result.rows[0]);
  } catch (error) {
    console.error("Error updating cash ledger:", error);
    return NextResponse.json(
      {
        error: `Failed to update cash ledger: ${
          error instanceof Error ? error.message : "Unknown error"
        }`,
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

export async function DELETE(request: Request) {
  const client = await getPool().connect();

  try {
    const { id } = await request.json();
    console.log("Deleting cash ledger:", id);

    if (!id) {
      return NextResponse.json({ error: "ID is required" }, { status: 400 });
    }

    // Authentication check
    // @ts-ignore
    const nextReq = request as any;
    const { user, error: authError } = await readAuthFromRequestPerUserAsync(
      nextReq
    );
    if (authError || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const result = await client.query(
      "UPDATE cash_ledger SET archived = TRUE, updated_at = NOW() WHERE id = $1 RETURNING id",
      [id]
    );

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: "Cash ledger not found" },
        { status: 404 }
      );
    }

    console.log("Cash ledger deleted successfully:", result.rows[0]);
    return NextResponse.json({
      message: "Cash ledger deleted successfully",
      id: result.rows[0].id,
    });
  } catch (error) {
    console.error("Error deleting cash ledger:", error);
    return NextResponse.json(
      {
        error: `Failed to delete cash ledger: ${
          error instanceof Error ? error.message : "Unknown error"
        }`,
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
