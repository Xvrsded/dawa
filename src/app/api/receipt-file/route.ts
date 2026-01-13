import { NextRequest, NextResponse } from "next/server";
import { getPool } from "@/lib/database";

// Endpoint untuk men-generate PDF struk on-the-fly berdasarkan transaction_id
// dan mengembalikannya sebagai response application/pdf.
export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const transactionId = url.searchParams.get("transaction_id");

    if (!transactionId) {
      return NextResponse.json(
        { success: false, message: "transaction_id wajib diisi" },
        { status: 400 }
      );
    }

    const pool = getPool();

    // Ambil data transaksi + customer + outlet + items
    const result = await pool.query(
      `SELECT
         t.id AS transaction_id,
         t.order_number,
         t.total_amount,
         t.total_cost,
         t.discount_amount,
         t.payment_method,
         t.note,
         t.status,
         t.created_at,
         c.full_name AS customer_name,
         c.wa_number AS customer_phone,
         o.name AS outlet_name,
         o.address AS outlet_address,
         o.phone AS outlet_phone,
         ti.menu_id,
         ti.qty,
         ti.unit_price,
         ti.line_total,
         m.name AS menu_name
       FROM transaction t
       LEFT JOIN customer c ON c.id = t.customer_id
       LEFT JOIN outlet o ON o.id = t.outlet_id
       LEFT JOIN transaction_item ti ON ti.transaction_id = t.id
       LEFT JOIN menu m ON m.id = ti.menu_id
       WHERE t.id = $1
       ORDER BY ti.id ASC`,
      [transactionId]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { success: false, message: "Transaksi tidak ditemukan" },
        { status: 404 }
      );
    }

    const rows = result.rows;
    const header = rows[0];

    const items = rows
      .filter((r) => r.menu_id)
      .map((r) => ({
        name: r.menu_name || "Item",
        qty: Number(r.qty || 0),
        price: Number(r.unit_price || 0),
      }));

    const subtotal = Number(header.total_amount || 0);
    const discountAmount = Number(header.discount_amount || 0);
    const total = Math.max(0, subtotal - discountAmount);

    const payload = {
      transaction: {
        transactionId: header.transaction_id || header.id,
        orderNumber: header.order_number,
        subtotal,
        total,
        change: 0,
        paymentMethod: header.payment_method || "-",
        notes: header.note || undefined,
        items,
        createdAt: header.created_at,
      },
      outlet: {
        name: header.outlet_name || "Dawa",
        address: header.outlet_address || "",
        phone: header.outlet_phone || "",
      },
      buyer: {
        name: header.customer_name || "Pelanggan",
        whatsapp: header.customer_phone || "",
      },
      // Tambahan: nilai diskon transaksi untuk ringkasan pembayaran di PDF
      discount: discountAmount,
    } as any;

    // Panggil API generate-receipt internal untuk membuat PDF (base64)
    const baseUrl = `${url.protocol}//${url.host}`;
    const genRes = await fetch(`${baseUrl}/api/generate-receipt`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!genRes.ok) {
      return NextResponse.json(
        { success: false, message: "Gagal membuat E-Struk PDF" },
        { status: 500 }
      );
    }

    const genJson: any = await genRes.json().catch(() => ({}));
    const pdfBase64: string | undefined =
      genJson?.pdfBase64 || genJson?.data?.pdfBase64;

    if (!pdfBase64) {
      return NextResponse.json(
        { success: false, message: "File PDF tidak ditemukan dari generator" },
        { status: 500 }
      );
    }

    const pdfBytes = Buffer.from(pdfBase64, "base64");

    const customerName = (header.customer_name || "Pelanggan").toString();
    const safeName = customerName.replace(/[\\/:*?"<>|]/g, "-");
    const filename = `Struk ${safeName || "Pelanggan"}.pdf`;

    return new NextResponse(pdfBytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${filename}"`,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        message:
          error?.message || "Terjadi kesalahan saat menampilkan E-Struk PDF",
      },
      { status: 500 }
    );
  }
}
