import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { readAuthFromRequestPerUserAsync } from "@/lib/auth";
import * as XLSX from "xlsx";

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");

      if (!file || !(file instanceof Blob)) {
        return NextResponse.json(
          {
            success: false,
            message: "File (.xlsx) wajib diunggah pada field 'file'",
          },
          { status: 400 }
        );
      }

      const fileName = (file as any).name || "stok-masuk.xlsx";
      const fileSize = (file as any).size ?? null;
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      let workbook: XLSX.WorkBook;
      try {
        workbook = XLSX.read(buffer, { type: "buffer" });
      } catch (e) {
        console.error("[warehouse/stok-masuk][IMPORT] Gagal membaca workbook:", e);
        return NextResponse.json(
          {
            success: false,
            message:
              "Format file tidak valid atau bukan file Excel (.xlsx) yang didukung.",
          },
          { status: 400 }
        );
      }

      const sheetName = workbook.SheetNames[0];
      if (!sheetName) {
        return NextResponse.json(
          {
            success: false,
            message: "File Excel tidak memiliki sheet yang bisa diproses.",
          },
          { status: 400 }
        );
      }

      const sheet = workbook.Sheets[sheetName];
      const rawRows = XLSX.utils.sheet_to_json<any>(sheet, {
        defval: null,
      });

      if (!rawRows.length) {
        return NextResponse.json(
          {
            success: false,
            message:
              "File Excel tidak mengandung data. Gunakan template 'Template Stok Masuk.xlsx' dan pastikan minimal 1 baris data.",
          },
          { status: 400 }
        );
      }

      const normalizeHeader = (key: string) =>
        key
          .toString()
          .trim()
          .toLowerCase();

      const requiredHeaders = [
        "nama produk",
        "jumlah",
        "satuan",
        "supplier",
        "harga beli",
      ];

      const headerKeys = Object.keys(rawRows[0] ?? {}).map((k) => normalizeHeader(k));
      const missingHeaders = requiredHeaders.filter(
        (h) => !headerKeys.includes(h)
      );

      if (missingHeaders.length > 0) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Format file tidak sesuai template. Gunakan file dari 'Download Template Stok Masuk' dan pastikan kolom: Nama Produk, Jumlah, Satuan, Supplier, Harga Beli ada di baris header.",
          },
          { status: 400 }
        );
      }

      const mapRow = (row: any) => {
        const mapped: any = {
          nama_produk: null as string | null,
          jumlah: null as number | null,
          satuan: null as string | null,
          supplier: null as string | null,
          harga_beli: null as number | null,
          catatan: null as string | null,
        };

        for (const [k, v] of Object.entries(row)) {
          const key = normalizeHeader(k);
          if (key.includes("nama") && key.includes("produk")) {
            mapped.nama_produk = (v ?? null) as any;
          } else if (key.includes("jumlah") || key === "qty") {
            mapped.jumlah = v != null ? Number(v) : null;
          } else if (key.includes("satuan")) {
            mapped.satuan = (v ?? null) as any;
          } else if (key.includes("supplier")) {
            mapped.supplier = (v ?? null) as any;
          } else if (key.includes("harga") && key.includes("beli")) {
            mapped.harga_beli = v != null ? Number(v) : null;
          } else if (key.includes("catatan")) {
            mapped.catatan = (v ?? null) as any;
          }
        }

        return mapped;
      };

      const mappedRows = rawRows.map(mapRow);

      console.log(
        "[warehouse/stok-masuk][IMPORT] File Excel diparse:",
        fileName,
        "rows:",
        mappedRows.length
      );

      return NextResponse.json(
        {
          success: true,
          message: "File import stok-masuk berhasil diparse",
          file: {
            name: fileName,
            size: fileSize,
          },
          rows: mappedRows,
        },
        { status: 200 }
      );
    }

    // Default: JSON body untuk membuat satu goods_receipt manual
    const {
      warehouse_id,
      supplier_id,
      invoice_number,
      received_at,
      status,
      note,
      purchase_order_id,
      source_type,
    } = await request.json();

    console.log("[warehouse/stok-masuk] Creating goods receipt:", invoice_number);

    // Tentukan warehouse_id efektif:
    // 1) Jika dikirim eksplisit dari body, pakai itu.
    // 2) Jika tidak, coba ambil dari mapping warehouse_admin untuk user yang login.
    // 3) Jika tetap tidak ada, fallback ke gudang pertama seperti sebelumnya (untuk backward compatibility).
    let effectiveWarehouseId: string | null = warehouse_id || null;

    if (!effectiveWarehouseId) {
      try {
        const auth = await readAuthFromRequestPerUserAsync(request);
        const userId = auth?.user?.id;

        if (userId) {
          const waRows = await query(
            `SELECT w.id
             FROM warehouse_admin wa
             JOIN warehouse w ON w.id = wa.warehouse_id
             WHERE wa.user_id = $1
             ORDER BY COALESCE(wa.is_primary, FALSE) DESC, wa.created_at ASC
             LIMIT 1`,
            [userId]
          );

          if (Array.isArray(waRows) && waRows.length > 0 && (waRows[0] as any)?.id) {
            effectiveWarehouseId = String((waRows[0] as any).id);
          }
        }

        // Fallback lama: jika masih belum ada, pakai gudang pertama di tabel warehouse
        if (!effectiveWarehouseId) {
          const wh = await query(
            `SELECT id FROM warehouse ORDER BY created_at ASC LIMIT 1`
          );

          if (Array.isArray(wh) && wh.length > 0 && (wh[0] as any)?.id) {
            effectiveWarehouseId = String((wh[0] as any).id);
          } else {
            console.warn(
              "[warehouse/stok-masuk] No warehouse found when trying to auto-assign warehouse_id for goods_receipt"
            );
          }
        }
      } catch (e) {
        console.error(
          "[warehouse/stok-masuk] Failed to auto-detect warehouse_id for goods_receipt:",
          e
        );
      }
    }

    const normalizedSourceType =
      (source_type || "").toString().toUpperCase() === "PO" ? "PO" : "MANUAL";

    const result = await query(
      "INSERT INTO goods_receipt (warehouse_id, supplier_id, purchase_order_id, source_type, invoice_number, received_at, status, note, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW()) RETURNING id, warehouse_id, supplier_id, purchase_order_id, source_type, invoice_number, received_at, status, note, created_at, updated_at",
      [
        effectiveWarehouseId,
        supplier_id || null,
        purchase_order_id || null,
        normalizedSourceType,
        invoice_number || null,
        received_at || null,
        status || null,
        note || null,
      ]
    );

    console.log("[warehouse/stok-masuk] Goods receipt created successfully:", result[0]);
    return NextResponse.json(result[0], { status: 201 });
  } catch (error) {
    console.error("[warehouse/stok-masuk] Error creating goods receipt:", error);
    return NextResponse.json(
      {
        error: `Failed to create goods receipt (stok-masuk): ${
          error instanceof Error ? error.message : "Unknown error"
        }`,
      },
      { status: 500 }
    );
  }
}

