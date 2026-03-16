"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend, AreaChart, Area, XAxis, YAxis, CartesianGrid } from "recharts";
import * as XLSX from 'xlsx-js-style';
import { saveAs } from 'file-saver';

type TxItem = {
  id: string;
  menu_id: string;
  menu_name: string;
  qty: number;
  unit_price: number;
  unit_cost: number;
  line_total: number;
};

type Tx = {
  id: string;
  order_number: string;
  total_amount: number;
  total_cost: number;
  payment_method: string | null;
  payment_method_name: string | null;
  paid_amount: number;
  change_amount: number;
  reciept_url: string | null;
  note: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  customer?: { id: string; name: string | null; wa_number: string | null };
  outlet?: { id: string; name: string | null };
  items: TxItem[];
  cash_received?: number;
};



interface SearchableSelectProps {
  options: { id: string; name: string }[];
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
}

const SearchableSelect = ({ options, value, onChange, placeholder = "Pilih..." }: SearchableSelectProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((o) => o.id === value);
  const filteredOptions = options.filter((o) =>
    o.name.toLowerCase().includes(search.toLowerCase())
  );

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative w-full" ref={containerRef}>
      <div
        className="w-full h-10 px-2 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] text-sm text-[#1e293b] flex items-center justify-between cursor-pointer focus:ring-2 focus:ring-[#1283e3]/20 focus:border-[#1283e3] transition-all"
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className="truncate">{value === "all" ? "Semua" : (selectedOption ? selectedOption.name : placeholder)}</span>
        <span className="text-gray-400 text-xs flex items-center justify-center w-4 h-4">▼</span>
      </div>

      {isOpen && (
        <div className="absolute z-50 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
          <div className="p-2 sticky top-0 bg-white border-b border-gray-100">
            <input
              type="text"
              className="w-full p-1.5 text-xs border border-gray-300 rounded bg-gray-50 outline-none focus:border-blue-500 text-gray-700"
              placeholder="Cari..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
              onClick={(e) => e.stopPropagation()}
            />
          </div>
          <div className="py-1">
            <div
              className={`px-3 py-2 text-sm cursor-pointer hover:bg-blue-50 ${value === "all" ? "bg-blue-50 text-blue-600 font-medium" : "text-gray-700"}`}
              onClick={() => {
                onChange("all");
                setIsOpen(false);
                setSearch("");
              }}
            >
              Semua
            </div>
            {filteredOptions.length > 0 ? (
              filteredOptions.map((opt) => (
                <div
                  key={opt.id}
                  className={`px-3 py-2 text-sm cursor-pointer hover:bg-blue-50 ${value === opt.id ? "bg-blue-50 text-blue-600 font-medium" : "text-gray-700"}`}
                  onClick={() => {
                    onChange(opt.id);
                    setIsOpen(false);
                    setSearch("");
                  }}
                >
                  {opt.name}
                </div>
              ))
            ) : (
              <div className="px-3 py-2 text-xs text-gray-500 text-center">Tidak ditemukan</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default function TransactionPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<Tx[]>([]);
  const [detail, setDetail] = useState<Tx | null>(null);
  const [outlets, setOutlets] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedOutlet, setSelectedOutlet] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [search, setSearch] = useState<string>("");
  const [isSearchFocused, setIsSearchFocused] = useState<boolean>(false);
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>("all");
  const [selectedMethodDetail, setSelectedMethodDetail] = useState<string | null>(null);
  const [pieIndex, setPieIndex] = useState<number | undefined>(undefined);
  const [currentOutletPage, setCurrentOutletPage] = useState(1);
  const [selectedOutletDetail, setSelectedOutletDetail] = useState<any | null>(null);
  const [victorExporting, setVictorExporting] = useState(false);
  const [victorModalMsg, setVictorModalMsg] = useState<string | null>(null);
  const outletsPerPage = 4;
  const router = useRouter();

  const formatRp = (n: number | string | null | undefined) =>
    `Rp ${Number(n || 0).toLocaleString("id-ID", { maximumFractionDigits: 0 })}`;

  const handleExportExcel = async () => {
    if (filteredData.length === 0) {
      alert("Tidak ada data untuk diexport");
      return;
    }

    try {
      const dateStr = new Date().toLocaleDateString("id-ID", { day: 'numeric', month: 'long', year: 'numeric' });
      const filterOutletStr = selectedOutlet === 'all' ? 'Semua' : outlets.find((o) => o.id === selectedOutlet)?.name || '-';
      const filterStatusStr = selectedStatus === 'all' ? 'Semua' : selectedStatus;

      // Helper for date formatting
      const formatDate = (d: string) => d ? new Date(d).toLocaleDateString("id-ID", { day: 'numeric', month: 'long', year: 'numeric' }) : '';

      let periodStr = "Semua Waktu";
      if (startDate && endDate) {
        periodStr = `${formatDate(startDate)} s/d ${formatDate(endDate)}`;
      } else if (startDate) {
        periodStr = `Dari ${formatDate(startDate)}`;
      } else if (endDate) {
        periodStr = `Sampai ${formatDate(endDate)}`;
      }


      // ─── STYLE DEFINITIONS ───────────────────────────────────────────────
      const BRAND       = "FF1283E3"; // biru brand
      const WHITE       = "FFFFFFFF";
      const DARK        = "FF1A2235";
      const GRAY_BG     = "FFF1F5F9"; // baris genap
      const SUBHDR      = "FFE8F4FD"; // sub-header section
      const BORDER_COLOR = "FFD0D5E0";

      const thinBorder = {
        top:    { style: "thin", color: { rgb: BORDER_COLOR } },
        bottom: { style: "thin", color: { rgb: BORDER_COLOR } },
        left:   { style: "thin", color: { rgb: BORDER_COLOR } },
        right:  { style: "thin", color: { rgb: BORDER_COLOR } },
      };

      // Buat style object
      const cs = (opts: {
        bold?: boolean; sz?: number; color?: string; bg?: string;
        align?: "left" | "center" | "right"; border?: boolean;
        wrap?: boolean; italic?: boolean;
      }) => ({
        font: {
          bold: opts.bold ?? false, sz: opts.sz ?? 10,
          color: { rgb: opts.color ?? DARK },
          italic: opts.italic ?? false, name: "Calibri",
        },
        fill: opts.bg
          ? { fgColor: { rgb: opts.bg }, patternType: "solid" }
          : { patternType: "none" },
        alignment: { horizontal: opts.align ?? "left", vertical: "center", wrapText: opts.wrap ?? false },
        border: opts.border !== false ? thinBorder : {},
      });

      // Buat cell dengan nilai + style
      const cell = (v: any, style: any) => ({ v, s: style, t: typeof v === "number" ? "n" : "s" });

      // ─── SHEET 1: DATA TRANSAKSI (dengan kolom menu dinamis) ──────────────

      // Kumpulkan semua nama menu unik dari seluruh transaksi (urut alfabet)
      const allMenuNames: string[] = Array.from(
        new Set(
          filteredData.flatMap(t =>
            Array.isArray((t as any).items)
              ? (t as any).items.map((it: any) => (it.menu_name || "Unknown").toString().trim())
              : []
          )
        )
      ).sort();

      // Kolom kiri tetap: No, No. Order, Waktu, Outlet, Pelanggan, Status, Metode Bayar
      const LEFT_COLS = 7;
      // Kolom kanan tetap setelah menu: ALL MENU, Total Nominal, Keterangan
      const RIGHT_COLS = 3;
      const TX_COLS = LEFT_COLS + allMenuNames.length + RIGHT_COLS;

      const ws1: any = {};

      // ── Title row (row 0) — merge seluruh lebar
      ws1['A1'] = cell("LAPORAN TRANSAKSI OUTLET", cs({ bold: true, sz: 14, color: WHITE, bg: BRAND, align: "center", border: false }));

      // ── Info rows (row 1–3)
      ws1['A2'] = cell(`Tanggal Cetak : ${dateStr}`,       cs({ sz: 10, italic: true, color: "FF555F70", border: false }));
      ws1['A3'] = cell(`Filter Status  : ${filterStatusStr}`, cs({ sz: 10, italic: true, color: "FF555F70", border: false }));
      ws1['A4'] = cell(`Filter Outlet  : ${filterOutletStr}`, cs({ sz: 10, italic: true, color: "FF555F70", border: false }));
      // blank row (row 4)
      ws1['A5'] = cell("", cs({ border: false }));

      // ── Header row (row 5, 0-based = index 5)
      const fixedHeaders = ["No", "No. Order", "Waktu", "Outlet", "Pelanggan", "Status", "Metode Bayar"];
      const rightHeaders  = ["ALL MENU", "Total Nominal", "Keterangan"];

      [...fixedHeaders, ...allMenuNames, ...rightHeaders].forEach((h, ci) => {
        const isMenuCol = ci >= LEFT_COLS && ci < LEFT_COLS + allMenuNames.length;
        const isAllMenu = ci === LEFT_COLS + allMenuNames.length;
        const hdrStyle = cs({
          bold: true, sz: 10, color: WHITE,
          bg: isMenuCol ? "FF0F6FC6" : isAllMenu ? "FF0A4D8C" : BRAND, // menu kolom sedikit lebih gelap
          align: "center", border: true,
        });
        ws1[XLSX.utils.encode_cell({ r: 5, c: ci })] = cell(h, hdrStyle);
      });

      // ── Data rows (mulai row 6)
      filteredData.forEach((item: any, ri) => {
        const bg = ri % 2 === 0 ? WHITE : GRAY_BG;
        const rowR = 6 + ri;

        // Buat map menu_name → total qty untuk transaksi ini
        const menuQtyMap: Record<string, number> = {};
        if (Array.isArray(item.items)) {
          item.items.forEach((it: any) => {
            const mn = (it.menu_name || "Unknown").toString().trim();
            menuQtyMap[mn] = (menuQtyMap[mn] || 0) + Number(it.qty || 0);
          });
        }
        const totalQtyRow = Object.values(menuQtyMap).reduce((s: number, v: number) => s + v, 0);

        // Kolom kiri tetap
        const leftVals: any[] = [
          ri + 1,
          item.order_number || "-",
          // Waktu: tanggal + jam
          new Date(item.created_at).toLocaleString("id-ID", {
            day: "2-digit", month: "2-digit", year: "numeric",
            hour: "2-digit", minute: "2-digit", second: "2-digit",
            hour12: false,
          }),
          item.outlet?.name || "-",
          item.customer?.name || "Umum",
          item.status || "-",
          item.payment_method_name || "-",
        ];

        leftVals.forEach((val, ci) => {
          const addr  = XLSX.utils.encode_cell({ r: rowR, c: ci });
          const align = ci === 0 ? "center" : "left";
          ws1[addr] = { v: val, s: cs({ sz: 10, bg, align, border: true }), t: ci === 0 ? "n" : "s" };
        });

        // Kolom menu dinamis
        allMenuNames.forEach((menuName, mi) => {
          const ci   = LEFT_COLS + mi;
          const addr = XLSX.utils.encode_cell({ r: rowR, c: ci });
          const qty  = menuQtyMap[menuName] ?? 0;
          // Tampilkan angka (0 jika tidak ada, tapi bisa diganti blank dengan: qty || "")
          ws1[addr] = { v: qty || "", s: cs({ sz: 10, bg, align: "center", border: true }), t: qty ? "n" : "s" };
        });

        // Kolom ALL MENU (total qty baris ini)
        const allMenuCi   = LEFT_COLS + allMenuNames.length;
        const allMenuAddr = XLSX.utils.encode_cell({ r: rowR, c: allMenuCi });
        ws1[allMenuAddr] = { v: totalQtyRow, s: cs({ sz: 10, bg, align: "center", border: true, bold: true }), t: "n" };

        // Kolom Total Nominal
        const totalCi   = allMenuCi + 1;
        const totalAddr = XLSX.utils.encode_cell({ r: rowR, c: totalCi });
        ws1[totalAddr] = { v: Number(item.total_amount || 0), s: { ...cs({ sz: 10, bg, align: "right", border: true }), numFmt: '"Rp "#,##0' }, t: "n" };

        // Kolom Keterangan
        const ketCi   = totalCi + 1;
        const ketAddr = XLSX.utils.encode_cell({ r: rowR, c: ketCi });
        ws1[ketAddr] = { v: item.note || "-", s: cs({ sz: 10, bg, align: "left", border: true }), t: "s" };
      });

      // ── Total row
      const totalRowIdx  = 6 + filteredData.length;
      const grandTotal   = filteredData.reduce((s, t) => s + Number((t as any).total_amount || 0), 0);
      const allMenuTotalCi = LEFT_COLS + allMenuNames.length;
      const nominalTotalCi = allMenuTotalCi + 1;

      // Hitung total qty ALL MENU keseluruhan
      const grandTotalQty = filteredData.reduce((s, t: any) => {
        if (!Array.isArray(t.items)) return s;
        return s + t.items.reduce((ss: number, it: any) => ss + Number(it.qty || 0), 0);
      }, 0);

      for (let ci = 0; ci < TX_COLS; ci++) {
        const addr = XLSX.utils.encode_cell({ r: totalRowIdx, c: ci });
        const totalBg = "FFEBF5FF";
        if (ci === LEFT_COLS - 1) {
          // Kolom "Metode Bayar" → label TOTAL
          ws1[addr] = cell("TOTAL", cs({ bold: true, sz: 10, bg: totalBg, align: "right", border: true }));
        } else if (ci >= LEFT_COLS && ci < allMenuTotalCi) {
          // Kolom tiap menu → total qty menu tersebut
          const menuName = allMenuNames[ci - LEFT_COLS];
          const menuTotal = filteredData.reduce((s, t: any) => {
            if (!Array.isArray(t.items)) return s;
            const found = t.items.find((it: any) => (it.menu_name || "").trim() === menuName);
            return s + (found ? Number(found.qty || 0) : 0);
          }, 0);
          ws1[addr] = { v: menuTotal, s: cs({ bold: true, sz: 10, bg: totalBg, align: "center", border: true }), t: "n" };
        } else if (ci === allMenuTotalCi) {
          // Kolom ALL MENU total
          ws1[addr] = { v: grandTotalQty, s: cs({ bold: true, sz: 10, bg: totalBg, align: "center", border: true }), t: "n" };
        } else if (ci === nominalTotalCi) {
          // Kolom Total Nominal total
          ws1[addr] = { v: grandTotal, s: { ...cs({ bold: true, sz: 10, bg: totalBg, align: "right", border: true }), numFmt: '"Rp "#,##0' }, t: "n" };
        } else {
          ws1[addr] = cell("", cs({ bold: true, bg: totalBg, border: true }));
        }
      }

      // ── Sheet metadata
      ws1['!ref'] = XLSX.utils.encode_range({ r: 0, c: 0 }, { r: totalRowIdx, c: TX_COLS - 1 });
      if (!ws1['!merges']) ws1['!merges'] = [];
      // Merge title row across all columns
      ws1['!merges'].push({ s: { r: 0, c: 0 }, e: { r: 0, c: TX_COLS - 1 } });

      // Lebar kolom: kiri tetap, menu kolom ~12, kanan tetap
      ws1['!cols'] = [
        { wch: 5 },  // No
        { wch: 20 }, // No. Order
        { wch: 22 }, // Waktu
        { wch: 20 }, // Outlet
        { wch: 18 }, // Pelanggan
        { wch: 12 }, // Status
        { wch: 15 }, // Metode Bayar
        ...allMenuNames.map(() => ({ wch: 14 })), // Menu kolom
        { wch: 12 }, // ALL MENU
        { wch: 18 }, // Total Nominal
        { wch: 25 }, // Keterangan
      ];
      ws1['!rows'] = [{ hpt: 28 }];

      // ─── HELPER: BUILD RINGKASAN SHEET ───────────────────────────────────
      const buildRingkasanSheet = (txList: typeof filteredData, labelPaymentMethod: string) => {
        const ws: any = {};
        let r = 0;

        const pmMap: Record<string, number> = {};
        txList.forEach(t => {
          const method = t.payment_method_name || "Lainnya";
          pmMap[method] = (pmMap[method] || 0) + Number(t.total_amount || 0);
        });
        const pmEntries = Object.entries(pmMap);

        const mmMap: Record<string, number> = {};
        txList.forEach(t => {
          if (t.items && Array.isArray(t.items)) {
            t.items.forEach((item: any) => {
              const name = item.menu_name || "Unknown";
              mmMap[name] = (mmMap[name] || 0) + Number(item.qty || 0);
            });
          }
        });
        const mmEntries = Object.entries(mmMap).sort((a, b) => b[1] - a[1]);

        // Title
        ws[XLSX.utils.encode_cell({ r, c: 0 })] = cell(
          `RINGKASAN LAPORAN — ${labelPaymentMethod}`,
          cs({ bold: true, sz: 14, color: WHITE, bg: BRAND, align: "center", border: false })
        );
        r++;

        // Info rows
        [`Tanggal Cetak : ${dateStr}`, `Periode          : ${periodStr}`, `Filter Outlet    : ${filterOutletStr}`].forEach(txt => {
          ws[XLSX.utils.encode_cell({ r, c: 0 })] = cell(txt, cs({ sz: 10, italic: true, color: "FF555F70", border: false }));
          r++;
        });
        r++; // blank

        // Section: Sumber Pemasukan
        ws[XLSX.utils.encode_cell({ r, c: 0 })] = cell("SUMBER PEMASUKAN", cs({ bold: true, sz: 11, color: BRAND, bg: SUBHDR, align: "left", border: false }));
        r++;
        ["No", "Metode Bayar", "Total"].forEach((h, ci) => {
          ws[XLSX.utils.encode_cell({ r, c: ci })] = cell(h, cs({ bold: true, sz: 10, color: WHITE, bg: BRAND, align: "center", border: true }));
        });
        r++;

        let totalPm = 0;
        pmEntries.forEach(([method, total], idx) => {
          const bg = idx % 2 === 0 ? WHITE : GRAY_BG;
          ws[XLSX.utils.encode_cell({ r, c: 0 })] = cell(idx + 1, cs({ sz: 10, bg, align: "center", border: true }));
          ws[XLSX.utils.encode_cell({ r, c: 1 })] = cell(method, cs({ sz: 10, bg, align: "left", border: true }));
          ws[XLSX.utils.encode_cell({ r, c: 2 })] = { v: total, s: { ...cs({ sz: 10, bg, align: "right", border: true }), numFmt: '"Rp "#,##0' }, t: "n" };
          totalPm += total;
          r++;
        });
        ws[XLSX.utils.encode_cell({ r, c: 0 })] = cell("", cs({ bold: true, bg: "FFEBF5FF", border: true }));
        ws[XLSX.utils.encode_cell({ r, c: 1 })] = cell("TOTAL", cs({ bold: true, sz: 10, bg: "FFEBF5FF", align: "right", border: true }));
        ws[XLSX.utils.encode_cell({ r, c: 2 })] = { v: totalPm, s: { ...cs({ bold: true, sz: 10, bg: "FFEBF5FF", align: "right", border: true }), numFmt: '"Rp "#,##0' }, t: "n" };
        r++; r++; r++; // +2 blank

        // Section: Ringkasan Menu Terjual
        ws[XLSX.utils.encode_cell({ r, c: 0 })] = cell("RINGKASAN MENU TERJUAL", cs({ bold: true, sz: 11, color: BRAND, bg: SUBHDR, align: "left", border: false }));
        r++;
        ["No", "Nama Menu", "Qty", "Satuan"].forEach((h, ci) => {
          ws[XLSX.utils.encode_cell({ r, c: ci })] = cell(h, cs({ bold: true, sz: 10, color: WHITE, bg: BRAND, align: "center", border: true }));
        });
        r++;
        mmEntries.forEach(([name, qty], idx) => {
          const bg = idx % 2 === 0 ? WHITE : GRAY_BG;
          ws[XLSX.utils.encode_cell({ r, c: 0 })] = cell(idx + 1, cs({ sz: 10, bg, align: "center", border: true }));
          ws[XLSX.utils.encode_cell({ r, c: 1 })] = cell(name, cs({ sz: 10, bg, align: "left", border: true }));
          ws[XLSX.utils.encode_cell({ r, c: 2 })] = { v: qty, s: cs({ sz: 10, bg, align: "center", border: true }), t: "n" };
          ws[XLSX.utils.encode_cell({ r, c: 3 })] = cell("pcs", cs({ sz: 10, bg, align: "center", border: true }));
          r++;
        });

        ws['!ref'] = XLSX.utils.encode_range({ r: 0, c: 0 }, { r: r - 1, c: 3 });
        if (!ws['!merges']) ws['!merges'] = [];
        ws['!merges'].push({ s: { r: 0, c: 0 }, e: { r: 0, c: 3 } });
        ws['!cols'] = [{ wch: 6 }, { wch: 32 }, { wch: 18 }, { wch: 10 }];
        ws['!rows'] = [{ hpt: 28 }];
        return ws;
      };

      const successTransactions = filteredData.filter(t => t.status === 'success');
      const isQris = (t: any) => (t.payment_method_name || "").toLowerCase().includes("qris");
      const isCash = (t: any) => (t.payment_method_name || "").toLowerCase().includes("cash");
      const wsRingkasanQris = buildRingkasanSheet(successTransactions.filter(isQris), "QRIS");
      const wsRingkasanCash = buildRingkasanSheet(successTransactions.filter(isCash), "CASH");

      // ─── SHEET 4: REKAP HARIAN (styled) ──────────────────────────────────
      const ws4: any = {};
      let r4 = 0;

      ws4[XLSX.utils.encode_cell({ r: r4, c: 0 })] = cell("REKAP TOTAL HARIAN", cs({ bold: true, sz: 14, color: WHITE, bg: BRAND, align: "center", border: false }));
      r4++;
      ws4[XLSX.utils.encode_cell({ r: r4, c: 0 })] = cell(`Periode         : ${periodStr}`, cs({ sz: 10, italic: true, color: "FF555F70", border: false }));
      r4++;
      ws4[XLSX.utils.encode_cell({ r: r4, c: 0 })] = cell(`Filter Outlet   : ${filterOutletStr}`, cs({ sz: 10, italic: true, color: "FF555F70", border: false }));
      r4++;
      r4++; // blank

      ["No", "Tanggal", "Total Pendapatan"].forEach((h, ci) => {
        ws4[XLSX.utils.encode_cell({ r: r4, c: ci })] = cell(h, cs({ bold: true, sz: 10, color: WHITE, bg: BRAND, align: "center", border: true }));
      });
      r4++;

      let totalHarian = 0;
      trendData.forEach((item, ri) => {
        const bg = ri % 2 === 0 ? WHITE : GRAY_BG;
        ws4[XLSX.utils.encode_cell({ r: r4, c: 0 })] = cell(ri + 1, cs({ sz: 10, bg, align: "center", border: true }));
        ws4[XLSX.utils.encode_cell({ r: r4, c: 1 })] = cell(
          new Date(item.date).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }),
          cs({ sz: 10, bg, align: "left", border: true })
        );
        ws4[XLSX.utils.encode_cell({ r: r4, c: 2 })] = { v: item.total, s: { ...cs({ sz: 10, bg, align: "right", border: true }), numFmt: '"Rp "#,##0' }, t: "n" };
        totalHarian += Number(item.total || 0);
        r4++;
      });
      ws4[XLSX.utils.encode_cell({ r: r4, c: 0 })] = cell("", cs({ bold: true, bg: "FFEBF5FF", border: true }));
      ws4[XLSX.utils.encode_cell({ r: r4, c: 1 })] = cell("TOTAL", cs({ bold: true, sz: 10, bg: "FFEBF5FF", align: "right", border: true }));
      ws4[XLSX.utils.encode_cell({ r: r4, c: 2 })] = { v: totalHarian, s: { ...cs({ bold: true, sz: 10, bg: "FFEBF5FF", align: "right", border: true }), numFmt: '"Rp "#,##0' }, t: "n" };

      ws4['!ref'] = XLSX.utils.encode_range({ r: 0, c: 0 }, { r: r4, c: 2 });
      if (!ws4['!merges']) ws4['!merges'] = [];
      ws4['!merges'].push({ s: { r: 0, c: 0 }, e: { r: 0, c: 2 } });
      ws4['!cols'] = [{ wch: 5 }, { wch: 28 }, { wch: 22 }];
      ws4['!rows'] = [{ hpt: 28 }];

      // ─── HELPER: BUILD DETAIL TIMESTAMP SHEET (QRIS / CASH) ─────────────
      const buildDetailTimestampSheet = (txList: typeof filteredData, label: string) => {
        const ws: any = {};
        let r = 0;
        const NON_SUCCESS_BG    = "FFFFF3E0"; // oranye muda — cancelled/failed
        const NON_SUCCESS_COLOR = "FF9E9E9E"; // abu
        const NCOLS = 8; // No, Tanggal, Jam, No. Order, Outlet, Pelanggan, Status, Total

        // Title
        ws[XLSX.utils.encode_cell({ r, c: 0 })] = cell(
          `DETAIL TRANSAKSI ${label} — TIMESTAMP`,
          cs({ bold: true, sz: 14, color: WHITE, bg: BRAND, align: "center", border: false })
        );
        r++;

        // Info rows
        [
          `Tanggal Cetak : ${dateStr}`,
          `Periode          : ${periodStr}`,
          `Filter Outlet    : ${filterOutletStr}`,
          `Total Transaksi ${label} : ${txList.length}`,
        ].forEach(txt => {
          ws[XLSX.utils.encode_cell({ r, c: 0 })] = cell(txt, cs({ sz: 10, italic: true, color: "FF555F70", border: false }));
          r++;
        });
        r++; // blank row

        // Headers
        ["No", "Tanggal", "Jam", "No. Order", "Outlet", "Pelanggan", "Status", "Total"].forEach((h, ci) => {
          ws[XLSX.utils.encode_cell({ r, c: ci })] = cell(h, cs({ bold: true, sz: 10, color: WHITE, bg: BRAND, align: "center", border: true }));
        });
        r++;

        let totalSuccess = 0;

        txList.forEach((item, ri) => {
          const isOk  = item.status === 'success';
          const evenBg = ri % 2 === 0 ? WHITE : GRAY_BG;
          const txDate = new Date(item.created_at);

          const tglStr = txDate.toLocaleDateString("id-ID", { day: "2-digit", month: "2-digit", year: "numeric" });
          const jamStr = txDate.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });

          const rowVals: any[] = [
            ri + 1, tglStr, jamStr,
            item.order_number || "-",
            item.outlet?.name || "-",
            item.customer?.name || "Umum",
            item.status || "-",
            Number(item.total_amount || 0),
          ];

          rowVals.forEach((val, ci) => {
            const addr = XLSX.utils.encode_cell({ r, c: ci });
            const rowBg    = isOk ? evenBg : NON_SUCCESS_BG;
            const rowColor = isOk ? undefined : NON_SUCCESS_COLOR;
            const align    = ci === 0 ? "center" : ci === 7 ? "right" : (ci === 1 || ci === 2) ? "center" : "left";
            const style    = cs({ sz: 10, bg: rowBg, align, border: true, color: rowColor, italic: !isOk });

            ws[addr] = ci === 7
              ? { v: val, s: { ...style, numFmt: '"Rp "#,##0' }, t: "n" }
              : { v: val, s: style, t: (ci === 0 || ci === 7) ? "n" : "s" };
          });

          // Hanya transaksi success yang masuk total
          if (isOk) totalSuccess += Number(item.total_amount || 0);
          r++;
        });

        // Total row
        for (let ci = 0; ci < NCOLS; ci++) {
          const addr = XLSX.utils.encode_cell({ r, c: ci });
          if (ci === 6) {
            ws[addr] = cell("TOTAL (Success)", cs({ bold: true, sz: 10, bg: "FFEBF5FF", align: "right", border: true }));
          } else if (ci === 7) {
            ws[addr] = { v: totalSuccess, s: { ...cs({ bold: true, sz: 10, bg: "FFEBF5FF", align: "right", border: true }), numFmt: '"Rp "#,##0' }, t: "n" };
          } else {
            ws[addr] = cell("", cs({ bold: true, bg: "FFEBF5FF", border: true }));
          }
        }

        ws['!ref'] = XLSX.utils.encode_range({ r: 0, c: 0 }, { r, c: NCOLS - 1 });
        if (!ws['!merges']) ws['!merges'] = [];
        ws['!merges'].push({ s: { r: 0, c: 0 }, e: { r: 0, c: NCOLS - 1 } });
        ws['!cols'] = [
          { wch: 5  }, // No
          { wch: 14 }, // Tanggal
          { wch: 12 }, // Jam
          { wch: 20 }, // No. Order
          { wch: 20 }, // Outlet
          { wch: 18 }, // Pelanggan
          { wch: 12 }, // Status
          { wch: 18 }, // Total
        ];
        ws['!rows'] = [{ hpt: 28 }];
        return ws;
      };

      const wsDetailQris = buildDetailTimestampSheet(
        filteredData.filter(t => (t.payment_method_name || "").toLowerCase().includes("qris")),
        "QRIS"
      );
      const wsDetailCash = buildDetailTimestampSheet(
        filteredData.filter(t => (t.payment_method_name || "").toLowerCase().includes("cash")),
        "CASH"
      );

      // ─── ASSEMBLE & SAVE ─────────────────────────────────────────────────
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws1, 'Data Transaksi');
      XLSX.utils.book_append_sheet(wb, wsRingkasanQris, 'Ringkasan (QRIS)');
      XLSX.utils.book_append_sheet(wb, wsRingkasanCash, 'Ringkasan (CASH)');
      XLSX.utils.book_append_sheet(wb, ws4, 'Rekap Harian');
      XLSX.utils.book_append_sheet(wb, wsDetailQris, 'Detail QRIS');
      XLSX.utils.book_append_sheet(wb, wsDetailCash, 'Detail CASH');

      const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      const fileName = `Laporan_Transaksi_${dateStr.replace(/ /g, "_")}.xlsx`;
      const blob = new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      saveAs(blob, fileName);

    } catch (e: any) {
      console.error(e);
      alert("Gagal export excel: " + e.message);
    }
  };


  // ─── VICTOR SPECIAL EXPORT ───────────────────────────────────────────────
  const handleExportVictor = async () => {
    if (filteredData.length === 0) {
      alert('Tidak ada data untuk diexport.');
      return;
    }
    setVictorExporting(true);
    try {
      // 1. Ambil semua kategori outlet
      const catRes = await fetch('/api/outlet-category', { cache: 'no-store', credentials: 'include' });
      const catJson = await catRes.json().catch(() => ({ data: [] }));
      const categories: { id: string; name: string }[] = Array.isArray(catJson?.data) ? catJson.data : [];

      // 2. Ambil semua outlet beserta category_ids-nya (limit besar)
      const outletRes = await fetch('/api/outlet?limit=9999', { cache: 'no-store', credentials: 'include' });
      const outletJson = await outletRes.json().catch(() => ({ data: [] }));
      const allOutlets: { id: string; name: string; category_ids: string[] }[] = (
        Array.isArray(outletJson?.data) ? outletJson.data : []
      ).map((o: any) => ({
        id: String(o.id),
        name: (o.name || '-').trim(),
        category_ids: Array.isArray(o.category_ids) ? o.category_ids.map(String) : [],
      }));

      // Map: categoryId → set of outletNames yang termasuk kategori itu
      const catIdToOutletNames = new Map<string, Set<string>>();
      for (const o of allOutlets) {
        for (const cid of o.category_ids) {
          if (!catIdToOutletNames.has(cid)) catIdToOutletNames.set(cid, new Set());
          catIdToOutletNames.get(cid)!.add(o.name.toLowerCase());
        }
      }

      // Helper: bulan Indonesia
      const MONTH_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

      // Warna XLSX (ARGB)
      const GREEN_HEADER = 'FF4CAF50';
      const GREEN_SUBHEADER = 'FF66BB6A';
      const YELLOW_TOTAL = 'FFFFFDE7';
      const BLUE_TOTAL_ROW = 'FFE3F2FD';
      const WHITE = 'FFFFFFFF';
      const LIGHT_GREEN = 'FFF1F8E9';

      const wb = XLSX.utils.book_new();

      // Kumpulkan semua transaksi sukses dari filteredData
      const successTx = filteredData.filter(t => t.status === 'success');

      // Helper: format angka tanpa Rp, ribuan .000
      const fmtNum = (n: number) => n === 0 ? 0 : n;

      // Helper cell builder
      const cell = (v: any, bold = false, bgColor?: string, fontColor?: string, alignRight = false): any => ({
        v,
        t: typeof v === 'number' ? 'n' : 's',
        s: {
          font: { bold, color: fontColor ? { rgb: fontColor } : undefined, sz: 10, name: 'Arial' },
          fill: bgColor ? { fgColor: { rgb: bgColor }, patternType: 'solid' } : undefined,
          alignment: { horizontal: alignRight ? 'right' : 'center', vertical: 'center', wrapText: false },
          border: {
            top: { style: 'thin', color: { rgb: 'FFB0BEC5' } },
            bottom: { style: 'thin', color: { rgb: 'FFB0BEC5' } },
            left: { style: 'thin', color: { rgb: 'FFB0BEC5' } },
            right: { style: 'thin', color: { rgb: 'FFB0BEC5' } },
          },
        },
      });

      const daysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();

      // Buat satu sheet per kategori
      for (const cat of categories) {
        // Outlet yang termasuk kategori ini (by name set)
        const catOutletNameSet: Set<string> = catIdToOutletNames.get(cat.id) || new Set();
        if (catOutletNameSet.size === 0) continue;

        // Filter transaksi yang outletnya masuk kategori ini (match by name)
        const catTx = successTx.filter(t =>
          t.outlet?.name && catOutletNameSet.has((t.outlet.name || '').trim().toLowerCase())
        );

        if (catTx.length === 0) continue;

        // Kelompokkan per bulan-tahun → outletName → tanggal(1-31) → total
        type MonthKey = string;
        const monthMap = new Map<MonthKey, { year: number; month: number; outlets: Map<string, Record<number, number>> }>();

        catTx.forEach(t => {
          const d = new Date(t.created_at);
          const year = d.getFullYear();
          const month = d.getMonth();
          const day = d.getDate();
          const key: MonthKey = `${year}-${month}`;

          if (!monthMap.has(key)) {
            monthMap.set(key, { year, month, outlets: new Map() });
          }
          const mData = monthMap.get(key)!;

          // Key by outlet name (trimmed lowercase untuk konsistensi)
          const outletNameKey = (t.outlet?.name || 'Unknown').trim();
          if (!mData.outlets.has(outletNameKey)) {
            mData.outlets.set(outletNameKey, {});
          }
          const dayMap = mData.outlets.get(outletNameKey)!;
          dayMap[day] = (dayMap[day] || 0) + Number(t.total_amount || 0);
        });

        // Sort bulan ascending
        const sortedMonths = Array.from(monthMap.entries()).sort((a, b) => {
          const [ay, am] = a[0].split('-').map(Number);
          const [by, bm] = b[0].split('-').map(Number);
          return ay !== by ? ay - by : am - bm;
        });

        // Daftar nama outlet untuk ditampilkan di baris (pakai nama display asli)
        const allOutletNamesInSheet = Array.from(
          new Set(catTx.map(t => (t.outlet?.name || 'Unknown').trim()))
        ).sort();

        // Build worksheet rows
        const wsData: any[][] = [];
        const merges: { s: { r: number; c: number }; e: { r: number; c: number } }[] = [];

        let rowIdx = 0;

        for (const [, mData] of sortedMonths) {
          const { year, month } = mData;
          const totalDays = daysInMonth(year, month);
          const totalCols = 2 + totalDays + 2; // No + Cabang + hari1..N + Total + RATA-RATA

          // ─── Baris 1: Header bulan (merge semua kolom) ───
          const monthRow: any[] = [];
          monthRow.push(cell(`${MONTH_ID[month]} ${year}`, true, GREEN_HEADER, 'FFFFFFFF'));
          for (let c = 1; c < totalCols; c++) monthRow.push(cell('', false, GREEN_HEADER));
          wsData.push(monthRow);
          merges.push({ s: { r: rowIdx, c: 0 }, e: { r: rowIdx, c: totalCols - 1 } });
          rowIdx++;

          // ─── Baris 2: Sub-header (No | Cabang | 1 | 2 | ... | N | Total | RATA-RATA) ───
          const headerRow: any[] = [
            cell('No', true, GREEN_SUBHEADER, 'FFFFFFFF'),
            cell('Cabang', true, GREEN_SUBHEADER, 'FFFFFFFF'),
            ...Array.from({ length: totalDays }, (_, i) => cell(i + 1, true, GREEN_SUBHEADER, 'FFFFFFFF')),
            cell('Total', true, GREEN_SUBHEADER, 'FFFFFFFF'),
            cell('RATA-RATA', true, GREEN_SUBHEADER, 'FFFFFFFF'),
          ];
          wsData.push(headerRow);
          rowIdx++;

          // ─── Baris 3: TOTAL semua outlet (per hari) ───
          const totalPerDay: Record<number, number> = {};
          // Outlet yang punya transaksi di bulan ini
          const outletList = allOutletNamesInSheet.filter(name => mData.outlets.has(name));

          outletList.forEach(name => {
            const dayMap = mData.outlets.get(name) || {};
            for (let d = 1; d <= totalDays; d++) {
              totalPerDay[d] = (totalPerDay[d] || 0) + (dayMap[d] || 0);
            }
          });

          const grandTotal = Object.values(totalPerDay).reduce((a, b) => a + b, 0);
          const activeDays = Object.values(totalPerDay).filter(v => v > 0).length;

          const totalRow: any[] = [
            cell('-', true, BLUE_TOTAL_ROW),
            cell('Total', true, BLUE_TOTAL_ROW, 'FF1565C0'),
            ...Array.from({ length: totalDays }, (_, i) => cell(fmtNum(totalPerDay[i + 1] || 0), true, BLUE_TOTAL_ROW, 'FF1565C0', true)),
            cell(fmtNum(grandTotal), true, BLUE_TOTAL_ROW, 'FF1565C0', true),
            cell(activeDays > 0 ? Math.round(grandTotal / activeDays) : 0, true, BLUE_TOTAL_ROW, 'FF1565C0', true),
          ];
          wsData.push(totalRow);
          rowIdx++;

          // ─── Baris per outlet ───
          outletList.forEach((outletName, idx) => {
            const dayMap = mData.outlets.get(outletName) || {};
            const outletTotal = Object.values(dayMap).reduce((a, b) => a + b, 0);
            const outletActiveDays = Object.values(dayMap).filter(v => v > 0).length;
            const rowBg = idx % 2 === 0 ? WHITE : LIGHT_GREEN;

            const outletRow: any[] = [
              cell(idx + 1, false, rowBg),
              cell(outletName, false, rowBg, undefined, false),
              ...Array.from({ length: totalDays }, (_, d) => {
                const val = dayMap[d + 1] || 0;
                // Highlight merah jika outlet punya transaksi di bulan ini tapi hari ini 0
                const highlight = val === 0 && outletTotal > 0 ? 'FFFCE4EC' : rowBg;
                return cell(fmtNum(val), false, highlight, val > 0 ? 'FF1B5E20' : 'FF9E9E9E', true);
              }),
              cell(fmtNum(outletTotal), true, YELLOW_TOTAL, 'FFE65100', true),
              cell(outletActiveDays > 0 ? Math.round(outletTotal / outletActiveDays) : '-', false, YELLOW_TOTAL, undefined, true),
            ];
            wsData.push(outletRow);
            rowIdx++;
          });

          // Baris kosong antar bulan
          wsData.push(Array(totalCols).fill(cell('')));
          rowIdx++;
        }

        // Konversi ke worksheet
        const ws = XLSX.utils.aoa_to_sheet(wsData);

        // Set column widths
        const colWidths = [{ wch: 4 }, { wch: 30 }];
        const maxDays = Math.max(...sortedMonths.map(([, m]) => daysInMonth(m.year, m.month)));
        for (let i = 0; i < maxDays; i++) colWidths.push({ wch: 10 });
        colWidths.push({ wch: 13 }, { wch: 12 });
        ws['!cols'] = colWidths;

        // Terapkan merges
        ws['!merges'] = merges;

        // Nama sheet = nama kategori (max 31 karakter untuk Excel)
        let sheetName = cat.name.replace(/[\\/*?:[\]]/g, '').slice(0, 31);

        // Ensure unique sheet name (case-insensitive for Excel)
        let counter = 1;
        let finalSheetName = sheetName;
        const currentSheetNames = wb.SheetNames.map(n => n.toLowerCase());
        while (currentSheetNames.includes(finalSheetName.toLowerCase())) {
          const suffix = ` (${counter})`;
          finalSheetName = sheetName.slice(0, 31 - suffix.length) + suffix;
          counter++;
        }

        XLSX.utils.book_append_sheet(wb, ws, finalSheetName);
      }

      if (wb.SheetNames.length === 0) {
        setVictorModalMsg('Tidak ada data per kategori outlet yang dapat diexport. Pastikan outlet sudah dikategorikan.');
        setVictorExporting(false);
        return;
      }

      // ─── Sheet terakhir: SUMMARY TOTAL KESELURUHAN ───
      const summaryData: any[][] = [];
      summaryData.push([cell('SUMMARY TOTAL OMSET', true, GREEN_HEADER, 'FFFFFFFF')]);
      summaryData.push([cell('Kategori', true, GREEN_SUBHEADER, 'FFFFFFFF'), cell('Total Omset', true, GREEN_SUBHEADER, 'FFFFFFFF'), cell('Jumlah Outlet Aktif', true, GREEN_SUBHEADER, 'FFFFFFFF')]);

      // Hitung total per kategori
      let grandTotalAll = 0;
      for (const cat of categories) {
        const catOutletNameSet: Set<string> = catIdToOutletNames.get(cat.id) || new Set();
        if (catOutletNameSet.size === 0) continue;

        const catTx = successTx.filter(t =>
          t.outlet?.name && catOutletNameSet.has((t.outlet.name || '').trim().toLowerCase())
        );

        const catTotal = catTx.reduce((s, t) => s + Number(t.total_amount || 0), 0);

        // Cek berapa banyak outlet unik yang menyumbang transaksi di kategori ini
        const activeOutlets = new Set(catTx.map(t => (t.outlet?.name || '').trim().toLowerCase())).size;

        if (catTotal === 0) continue;
        grandTotalAll += catTotal;
        summaryData.push([
          cell(cat.name, false, WHITE),
          cell(catTotal, false, WHITE, undefined, true),
          cell(activeOutlets, false, WHITE),
        ]);
      }
      summaryData.push([cell('GRAND TOTAL', true, BLUE_TOTAL_ROW, 'FF1565C0'), cell(grandTotalAll, true, BLUE_TOTAL_ROW, 'FF1565C0', true), cell('', false, BLUE_TOTAL_ROW)]);

      const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
      wsSummary['!cols'] = [{ wch: 30 }, { wch: 20 }, { wch: 20 }];
      wsSummary['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 2 } }];
      XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary Total');

      // Generate filename
      const now = new Date();
      const dateStr = now.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/ /g, '_');
      const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      saveAs(blob, `Omset_Harian_Export_Recap_Executive_${dateStr}.xlsx`);

    } catch (e: any) {
      console.error('Victor export error:', e);
      alert('Gagal export Victor: ' + (e?.message || 'Unknown error'));
    } finally {
      setVictorExporting(false);
    }
  };
  // ─────────────────────────────────────────────────────────────────────────

  const highlightText = (text: string, search: string) => {
    if (!search.trim()) return text;

    const regex = new RegExp(`(${search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    const parts = text.split(regex);

    return (
      <span>
        {parts.map((part, index) => {
          const isMatch = regex.test(part);
          regex.lastIndex = 0; // Reset regex state
          return isMatch ? (
            <span key={index} className="bg-yellow-200 text-black font-semibold px-0.5 rounded">
              {part}
            </span>
          ) : (
            <span key={index}>{part}</span>
          );
        })}
      </span>
    );
  };

  useEffect(() => {
    let mounted = true;
    const run = async () => {
      setLoading(true);
      setError(null);

      try {
        const url = new URL(typeof window !== 'undefined' ? window.location.origin + "/api/transaction" : "http://localhost/api/transaction");
        if (selectedOutlet !== "all") url.searchParams.set("outlet_id", selectedOutlet);
        if (selectedStatus !== "all") url.searchParams.set("status", selectedStatus);
        const res = await fetch(url.toString(), { cache: "no-store", credentials: "include" });
        const json = await res.json().catch(() => ({}));
        if (res.status === 401) {
          if (mounted) router.push('/login');
          return;
        }
        if (!res.ok) throw new Error(json?.message || `HTTP ${res.status}`);
        let list: Tx[] = Array.isArray(json?.data)
          ? json.data.filter((item: any) => item.status !== 'draft')
          : Array.isArray(json)
            ? json.filter((item: any) => item.status !== 'draft')
            : [];

        if (mounted) setData(list);
      } catch (e: any) {
        console.error("Fetch error:", e);
        if (mounted) {
          setError(e?.message || "Gagal memuat data");
          setData([]);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    run();
    return () => {
      mounted = false;
    };
  }, [selectedOutlet, selectedStatus]);

  // Fetch outlets for filter
  useEffect(() => {
    let mounted = true;
    const loadOutlets = async () => {
      try {
        const res = await fetch('/api/outlet?limit=1000', { cache: 'no-store', credentials: 'include' });
        if (res.status === 401) {
          if (mounted) router.push('/login');
          return;
        }
        const json = await res.json().catch(() => ({}));
        const rows: any[] = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
        let opt = rows.map((o) => ({ id: String(o.id), name: o.name || '-' }));

        if (mounted) setOutlets(opt);
      } catch {
        if (mounted) setOutlets([]);
      }
    };
    loadOutlets();
    return () => { mounted = false; };
  }, []);

  const filteredData = useMemo(() => {
    const term = search.trim().toLowerCase();

    let list = data;

    if (term) {
      list = list.filter((t) => {
        const idMatch = (t.order_number || "").toLowerCase().includes(term);
        const legacyIdMatch = (t.id || "").toLowerCase().includes(term);
        const noteMatch = (t.note || "").toLowerCase().includes(term);
        const outletMatch = (t.outlet?.name || "").toLowerCase().includes(term);
        return idMatch || legacyIdMatch || noteMatch || outletMatch;
      });
    }

    if (selectedStatus !== "all") {
      list = list.filter((t) => t.status === selectedStatus);
    }

    if (startDate || endDate) {
      const start = startDate ? new Date(startDate) : null;
      const end = endDate ? new Date(`${endDate}T23:59:59`) : null;
      list = list.filter((t) => {
        const created = new Date(t.created_at);
        if (start && created < start) return false;
        if (end && created > end) return false;
        return true;
      });
    }

    if (selectedPaymentMethod !== "all") {
      list = list.filter((t) => t.payment_method_name === selectedPaymentMethod);
    }

    return list;
  }, [data, search, startDate, endDate, selectedStatus, selectedPaymentMethod]);

  const paymentMethods = useMemo(() => {
    const methods = new Set<string>();
    data.forEach((t) => {
      if (t.payment_method_name) methods.add(t.payment_method_name);
    });
    return Array.from(methods).sort();
  }, [data]);

  // Gunakan useMemo untuk validData
  const validData = useMemo(() => {
    if (selectedStatus === "all") {
      return filteredData.filter((t) => t.status === "success");
    }
    return filteredData;
  }, [filteredData, selectedStatus]);

  const topProductsByOutlet = useMemo(() => {
    const stats: Record<string, { id: string; name: string; products: Record<string, number> }> = {};

    validData.forEach((t) => {
      const outletId = t.outlet?.id || "unknown";
      const outletName = t.outlet?.name || "Tanpa Outlet";

      if (!stats[outletId]) {
        stats[outletId] = { id: outletId, name: outletName, products: {} };
      }

      if (t.items && Array.isArray(t.items)) {
        t.items.forEach((item) => {
          const pName = item.menu_name || "Item Tanpa Nama";
          stats[outletId].products[pName] = (stats[outletId].products[pName] || 0) + (Number(item.qty) || 0);
        });
      }
    });



    return Object.values(stats)
      .map((outlet) => {
        const sortedProducts = Object.entries(outlet.products)
          .map(([name, qty]) => ({ name, qty }))
          .sort((a, b) => b.qty - a.qty);

        const top3 = sortedProducts.slice(0, 3);
        const totalQty = Object.values(outlet.products).reduce((a, b) => a + b, 0);
        return { ...outlet, allProducts: sortedProducts, top3, totalQty };
      })
      .sort((a, b) => b.totalQty - a.totalQty);
  }, [validData]);

  const totalTransaksi = filteredData.length;
  const totalNominal = useMemo(
    () => validData.reduce((s, t) => s + Number(t.total_amount || 0), 0),
    [validData]
  );
  const totalItems = useMemo(
    () => filteredData.reduce((s, t) => {
      const txQty = t.items?.reduce((ss, i) => ss + (Number(i.qty) || 0), 0) || 0;
      return s + txQty;
    }, 0),
    [filteredData]
  );

  const chartData = useMemo(() => {
    const stats: Record<string, { count: number; total: number }> = {};
    filteredData.forEach((t) => {
      const method = t.payment_method_name || "Tidak Diketahui";
      if (!stats[method]) stats[method] = { count: 0, total: 0 };
      stats[method].count += 1;
      // Only add to total if it's a valid amount? User wants 'Nominal', assuming total_amount.
      stats[method].total += Number(t.total_amount || 0);
    });
    return Object.entries(stats)
      .map(([name, data]) => ({ name, value: data.count, total: data.total }))
      .sort((a, b) => b.value - a.value);
  }, [filteredData]);

  const trendData = useMemo(() => {
    const dailyMap: Record<string, number> = {};

    // Gunakan filteredData agar KONSISTEN dengan Total Nominal & Tabel
    filteredData.forEach((t) => {
      const dateKey = new Date(t.created_at).toLocaleDateString("en-CA"); // YYYY-MM-DD
      dailyMap[dateKey] = (dailyMap[dateKey] || 0) + Number(t.total_amount || 0);
    });

    // Convert ke array dan sort
    const sortedData = Object.entries(dailyMap)
      .map(([date, total]) => ({
        date, // untuk sorting
        displayDate: new Date(date).toLocaleDateString("id-ID", { day: 'numeric', month: 'short' }),
        total
      }))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    return sortedData;
  }, [filteredData]);

  /* PAGINATION STATE */
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [search, selectedStatus, selectedOutlet, startDate, endDate, selectedPaymentMethod]);

  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredData.slice(start, start + itemsPerPage);
  }, [filteredData, currentPage]);

  const totalPages = Math.ceil(filteredData.length / itemsPerPage);

  const COLORS = [
    "#0ea5e9", // Sky 500
    "#10b981", // Emerald 500
    "#f59e0b", // Amber 500
    "#ef4444", // Red 500
    "#8b5cf6", // Violet 500
    "#ec4899", // Pink 500
    "#6366f1", // Indigo 500
  ];

  if (loading) {
    return (
      <div className="w-full flex-1 flex flex-col items-center justify-center min-h-[40vh] gap-6">
        {/* Animated spinner */}
        <div className="relative w-16 h-16 sm:w-20 sm:h-20">
          <div className="absolute inset-0 rounded-full border-4 border-gray-100" />
          <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-[#1283e3] animate-spin" />
          <div className="absolute inset-2 rounded-full border-4 border-transparent border-t-[#82bdf2] animate-spin" style={{ animationDuration: '1.5s', animationDirection: 'reverse' }} />
        </div>

        {/* Pulsing dots */}
        <div className="flex items-center gap-2">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="w-2.5 h-2.5 rounded-full bg-[#1283e3] animate-bounce"
              style={{ animationDelay: `${i * 0.15}s` }}
            />
          ))}
        </div>

        <div className="text-center space-y-1">
          <p className="text-sm sm:text-base font-semibold text-gray-700">
            Memuat Data Transaksi
          </p>
          <p className="text-xs sm:text-sm text-gray-400">
            Sedang mengambil histori transaksi outlet...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      {/* Victor Info Modal */}
      {victorModalMsg && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" style={{ animation: 'modalFadeIn 0.25s ease-out' }}>
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setVictorModalMsg(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 flex flex-col items-center gap-4" style={{ animation: 'modalSlideUp 0.3s ease-out' }}>
            {/* Icon */}
            <div className="w-16 h-16 rounded-full bg-amber-100 flex items-center justify-center">
              <svg className="w-8 h-8 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              </svg>
            </div>
            {/* Title */}
            <h3 className="text-lg font-bold text-gray-800 text-center">Data Tidak Tersedia</h3>
            {/* Message */}
            <p className="text-sm text-gray-600 text-center leading-relaxed">{victorModalMsg}</p>
            {/* CTA */}
            <div className="w-full mt-1">
              <button
                onClick={() => setVictorModalMsg(null)}
                className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
      <style jsx global>{`
        @keyframes modalFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes modalSlideUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in { animation: modalFadeIn 0.3s ease-out forwards; }
        .animate-slide-up { animation: modalSlideUp 0.4s ease-out forwards; }

        .recharts-wrapper path { outline: none !important; }
        .recharts-surface:focus { outline: none !important; }
        .recharts-layer:focus { outline: none !important; }
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background-color: #e2e8f0;
          border-radius: 20px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background-color: #cbd5e1;
        }
      `}</style>
      <div className="text-xl font-semibold text-[#1d2430] mb-2">Transaksi Outlet</div>

      <div className="bg-white rounded-xl border border-[#e6eef7] p-5 mb-4 shadow-sm relative z-40">
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Search */}
            <div>
              <label className="block text-xs font-medium text-[#7a8190] mb-1.5">Pencarian</label>
              <div className="h-10 px-3 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] flex items-center gap-2 focus-within:ring-2 focus-within:ring-[#1283e3]/20 focus-within:border-[#1283e3] transition-all">
                <span className="text-[#94a3b8]">🔍</span>
                <input
                  placeholder="Cari No. Order / Keterangan / Outlet"
                  className="bg-transparent outline-none flex-1 h-full text-sm text-[#1e293b] placeholder:text-[#94a3b8]"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onFocus={() => setIsSearchFocused(true)}
                  onBlur={() => setIsSearchFocused(false)}
                />
              </div>
            </div>

            {/* Date Range */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-[#7a8190]">Periode Transaksi</label>
                {(startDate || endDate) && (
                  <button
                    onClick={() => { setStartDate(""); setEndDate(""); }}
                    className="text-[10px] text-blue-600 hover:text-blue-800 hover:underline cursor-pointer font-medium"
                  >
                    Reset Tanggal
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  className="w-full h-10 px-3 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] text-sm text-[#1e293b] outline-none focus:ring-2 focus:ring-[#1283e3]/20 focus:border-[#1283e3] transition-all"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
                <span className="text-[#94a3b8] text-sm">-</span>
                <input
                  type="date"
                  className="w-full h-10 px-3 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] text-sm text-[#1e293b] outline-none focus:ring-2 focus:ring-[#1283e3]/20 focus:border-[#1283e3] transition-all"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Filters Row */}
          <div className="grid grid-cols-2 md:grid-cols-5 lg:grid-cols-6 gap-4">
            {/* Outlet */}
            <div className="relative z-50">
              <label className="block text-xs font-medium text-[#7a8190] mb-1.5">Outlet</label>
              <SearchableSelect
                options={outlets}
                value={selectedOutlet}
                onChange={setSelectedOutlet}
                placeholder="Semua"
              />
            </div>

            {/* Status */}
            <div>
              <label className="block text-xs font-medium text-[#7a8190] mb-1.5">Status</label>
              <select
                className="w-full h-10 px-2 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] text-sm text-[#1e293b] outline-none focus:ring-2 focus:ring-[#1283e3]/20 focus:border-[#1283e3] transition-all"
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
              >
                <option value="all">Semua</option>
                <option value="success">Sukses</option>
                <option value="cancelled">Batal</option>
                <option value="failed">Gagal</option>
              </select>
            </div>

            {/* Payment Method */}
            <div>
              <label className="block text-xs font-medium text-[#7a8190] mb-1.5">Metode Bayar</label>
              <select
                className="w-full h-10 px-2 rounded-lg bg-[#f8fafc] border border-[#e2e8f0] text-sm text-[#1e293b] outline-none focus:ring-2 focus:ring-[#1283e3]/20 focus:border-[#1283e3] transition-all"
                value={selectedPaymentMethod}
                onChange={(e) => setSelectedPaymentMethod(e.target.value)}
              >
                <option value="all">Semua</option>
                {paymentMethods.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>

            {/* Excel Button */}
            <div>
              <label className="block text-xs font-medium text-transparent mb-1.5">.</label>
              <button
                onClick={handleExportExcel}
                className="w-full h-10 px-2 rounded-lg bg-green-50 text-green-600 border border-green-200 text-sm font-semibold hover:bg-green-100 transition-colors flex items-center justify-center gap-1 cursor-pointer"
                title="Export Data ke Excel"
              >
                <span>📊 Excel</span>
              </button>
            </div>

            {/* Victor Button */}
            <div className="col-span-2 md:col-span-1 lg:col-span-2">
              <label className="block text-xs font-medium text-transparent mb-1.5 hidden md:block">.</label>
              <button
                onClick={handleExportVictor}
                disabled={victorExporting}
                className="w-full h-10 px-4 rounded-lg bg-blue-600 text-white border border-blue-700 text-sm font-semibold hover:bg-blue-700 active:bg-blue-800 transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed shadow-sm"
                title="Export Recap Executive"
              >
                {victorExporting ? (
                  <><span className="text-base">⏳</span><span className="ml-1">Loading</span></>
                ) : (
                  <span>Export Recap Executive</span>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <div className="bg-white rounded-lg border p-4">
          <div className="text-sm text-[#7a8190]">Total Transaksi</div>
          <div className="text-2xl font-bold text-[#1d2430]">{totalTransaksi}</div>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <div className="text-sm text-[#7a8190]">Total Nominal</div>
          <div className="text-2xl font-bold text-[#1d2430]">{formatRp(totalNominal)}</div>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <div className="text-sm text-[#7a8190]">Dengan Jumlah Item</div>
          <div className="text-2xl font-bold text-[#1d2430]">{totalItems}</div>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <div className="text-sm text-[#7a8190]">Pangsa Dominan</div>
          <div className="text-2xl font-bold text-[#1d2430] truncate" title={chartData[0]?.name}>
            {chartData.length > 0 ? chartData[0].name : "-"}
            <span className="text-xs font-normal text-gray-500 ml-2">
              {chartData.length > 0 ? `(${((chartData[0].value / (totalTransaksi || 1)) * 100).toFixed(1)}%)` : ""}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        {/* Pie Chart Section */}
        <div id="chart-pie-card" className="lg:col-span-1 bg-white rounded-xl border border-[#e6eef7] p-5 shadow-sm flex flex-col">
          <div className="text-sm font-semibold text-[#1d2430] mb-4 flex items-center gap-2">
            <span>📊</span> Distribusi Metode Bayar
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4 h-full">
            {/* Chart Area */}
            <div className="relative w-[200px] h-[200px] flex-shrink-0">
              {/* Center Text */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-10 transition-all duration-300">
                <span className="text-[10px] text-gray-500 font-medium uppercase tracking-wide mb-1 px-2 text-center truncate w-full">
                  {pieIndex !== undefined && chartData[pieIndex] ? chartData[pieIndex].name : "Total"}
                </span>

                {/* Count */}
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-bold text-gray-900 transition-all duration-300 leading-none">
                    {pieIndex !== undefined && chartData[pieIndex] ? chartData[pieIndex].value : totalTransaksi}
                  </span>
                  <span className="text-xs text-gray-400 font-medium">Trx</span>
                </div>

                {/* Nominal */}
                <span className="text-xs font-semibold text-gray-500 mt-1 transition-all duration-300">
                  {pieIndex !== undefined && chartData[pieIndex]
                    ? formatRp(chartData[pieIndex].total)
                    : formatRp(totalNominal)}
                </span>
              </div>

              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={65}
                      outerRadius={85}
                      paddingAngle={4}
                      dataKey="value"
                      onMouseEnter={(_, index) => setPieIndex(index)}
                      onMouseLeave={() => setPieIndex(undefined)}
                      onClick={(data) => setSelectedMethodDetail(data.name)}
                      className="cursor-pointer outline-none focus:outline-none"
                    >
                      {chartData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={COLORS[index % COLORS.length]}
                          stroke={pieIndex === index ? "#fff" : "transparent"}
                          strokeWidth={pieIndex === index ? 2 : 0}
                          style={{
                            outline: 'none',
                            filter: pieIndex === index ? 'drop-shadow(0px 4px 6px rgba(0,0,0,0.15))' : 'none',
                            opacity: pieIndex !== undefined && pieIndex !== index ? 0.4 : 1,
                            transition: 'all 0.3s ease'
                          }}
                          className="transition-all duration-300"
                        />
                      ))}
                    </Pie>
                    {/* Tooltip removed to avoid clutter as per user request */}
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-gray-300 text-xs italic">
                  No Data
                </div>
              )}
            </div>

            {/* Custom Legend */}
            <div className="flex-1 w-full flex flex-col gap-2 overflow-y-auto max-h-[220px] pr-2 custom-scrollbar">
              {chartData.map((entry, index) => (
                <div
                  key={index}
                  className={`flex items-center justify-between p-2.5 rounded-lg cursor-pointer transition-all border border-transparent ${pieIndex === index
                    ? 'bg-blue-50 border-blue-100 shadow-sm'
                    : 'hover:bg-gray-50 border-gray-50'
                    }`}
                  onMouseEnter={() => setPieIndex(index)}
                  onMouseLeave={() => setPieIndex(undefined)}
                  onClick={() => setSelectedMethodDetail(entry.name)}
                >
                  <div className="flex items-center gap-3 overflow-hidden">
                    <div
                      className="w-2.5 h-2.5 rounded-full flex-shrink-0 shadow-sm"
                      style={{ backgroundColor: COLORS[index % COLORS.length] }}
                    />
                    <span className={`text-xs text-gray-700 truncate font-medium ${pieIndex === index ? 'text-blue-700' : ''}`}>
                      {entry.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-bold text-gray-800">{entry.value}</span>
                    <span className="text-gray-400 w-9 text-right font-medium">
                      {((entry.value / (totalTransaksi || 1)) * 100).toFixed(0)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Search & Filters Placeholder container to maintain height if needed, 
            but we'll move the filters below for better flow if desired. 
            User asked for Pie Chart, putting it side-by-side with something or above. 
            Let's put filters in the remaining 2/3 on desktop or keep them separate.
        */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          <div id="chart-trend-card" className="bg-white border border-[#e6eef7] rounded-xl p-5 shadow-sm flex flex-col h-full w-full">
            <div className="flex items-center justify-between mb-2">
              <div className="text-sm font-semibold text-[#1d2430] flex items-center gap-2">
                <span className="text-lg">📈</span> Tren Pendapatan
              </div>
              <div className="text-xs font-medium px-2 py-1 bg-blue-50 text-blue-700 rounded-lg">
                Rata-rata: {formatRp(totalNominal / (trendData.length || 1))} / Hari
              </div>
            </div>

            <p className="text-xs text-[#7a8190] mb-4">
              Grafik pergerakan omset transaksi harian (Sesuai Filter Tabel).
            </p>

            <div className="flex-1 w-full min-h-[220px]">
              {trendData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData}>
                    <defs>
                      <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.05} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis
                      dataKey="displayDate"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#94a3b8' }}
                      dy={10}
                      minTickGap={30}
                    />
                    <YAxis
                      hide={false}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#94a3b8' }}
                      tickFormatter={(value) => `${value / 1000}k`}
                      width={40}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid rgba(255, 255, 255, 0.8)',
                        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.08)',
                        fontSize: '12px',
                        padding: '12px',
                        backgroundColor: 'rgba(255, 255, 255, 0.85)',
                        backdropFilter: 'blur(8px)'
                      }}
                      itemStyle={{ color: '#2563eb', fontWeight: 600 }}
                      formatter={(value: any) => [formatRp(value), 'Pendapatan']}
                      labelStyle={{ color: '#64748b', marginBottom: '4px', fontSize: '11px', fontWeight: 500 }}
                      cursor={{ stroke: '#93c5fd', strokeWidth: 1, strokeDasharray: '4 4' }}
                    />
                    <Area
                      type="monotone"
                      dataKey="total"
                      stroke="#3b82f6"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#colorTotal)"
                      animationDuration={1500}
                      activeDot={{ r: 6, stroke: '#fff', strokeWidth: 2, fill: '#3b82f6' }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center">
                  <div className="w-12 h-12 bg-blue-50/50 rounded-full flex items-center justify-center mb-2">
                    <span className="text-xl opacity-50 text-blue-400">📉</span>
                  </div>
                  <span className="text-sm text-gray-400 italic">Data tren belum tersedia</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Top 3 Menu per Outlet Section - Enhanced UI */}
      {topProductsByOutlet.length > 0 && (
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <div className="text-base font-bold text-[#1d2430] flex items-center gap-2">
              <span className="text-xl">🏆</span> Menu Terlaris per Outlet
            </div>
            {topProductsByOutlet.length > outletsPerPage && (
              <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-lg p-0.5 shadow-sm">
                <button
                  onClick={() => setCurrentOutletPage(p => Math.max(1, p - 1))}
                  disabled={currentOutletPage === 1}
                  className="p-1.5 rounded hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed text-gray-600 transition-colors"
                >
                  ◀
                </button>
                <span className="text-xs text-gray-600 font-semibold px-2 min-w-[50px] text-center">
                  Page {currentOutletPage}
                </span>
                <button
                  onClick={() => setCurrentOutletPage(p => Math.min(Math.ceil(topProductsByOutlet.length / outletsPerPage), p + 1))}
                  disabled={currentOutletPage === Math.ceil(topProductsByOutlet.length / outletsPerPage)}
                  className="p-1.5 rounded hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed text-gray-600 transition-colors"
                >
                  ▶
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {topProductsByOutlet
              .slice((currentOutletPage - 1) * outletsPerPage, currentOutletPage * outletsPerPage)
              .map((outlet) => (
                <div
                  key={outlet.id}
                  onClick={() => setSelectedOutletDetail(outlet)}
                  className="group bg-white rounded-xl border border-gray-200 p-0 shadow-sm hover:shadow-lg transition-all duration-300 cursor-pointer relative overflow-hidden flex flex-col h-full ring-0 hover:ring-2 hover:ring-blue-500/50"
                >
                  {/* Decorative top bar */}
                  <div className="h-1.5 w-full bg-gradient-to-r from-blue-500 to-indigo-500"></div>

                  <div className="p-4 flex flex-col h-full">
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-gray-800 truncate text-base group-hover:text-blue-600 transition-colors" title={outlet.name}>
                          {outlet.name}
                        </h3>
                        <p className="text-xs text-gray-500 mt-0.5">{outlet.totalQty} item terjual</p>
                      </div>
                      <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors flex-shrink-0">
                        <span className="text-xs">➔</span>
                      </div>
                    </div>

                    <div className="flex-1 space-y-3">
                      {outlet.top3.map((product, idx) => (
                        <div key={idx} className="flex items-center justify-between text-sm">
                          <div className="flex items-center gap-3 overflow-hidden">
                            <div className={`
                            flex items-center justify-center w-6 h-6 rounded-full text-[10px] font-bold flex-shrink-0 border-2
                            ${idx === 0 ? 'bg-yellow-50 text-yellow-700 border-yellow-200 shadow-sm' :
                                idx === 1 ? 'bg-gray-50 text-gray-700 border-gray-200' :
                                  idx === 2 ? 'bg-amber-700/10 text-amber-800 border-amber-700/20' : // Bronze
                                    'bg-blue-50 text-blue-700 border-blue-100'}
                          `}>
                              {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : idx + 1}
                            </div>
                            <span className="text-gray-700 font-medium truncate" title={product.name}>
                              {product.name}
                            </span>
                          </div>
                          <div className="flex items-center bg-gray-50 px-2 py-0.5 rounded text-xs font-semibold text-gray-600">
                            {product.qty}
                          </div>
                        </div>
                      ))}
                      {outlet.top3.length === 0 && (
                        <div className="text-gray-400 text-xs italic text-center py-4 bg-gray-50 rounded-lg">Coming Soon</div>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-dashed border-gray-100 text-center">
                      <span className="text-[10px] text-gray-400 group-hover:text-blue-500 font-medium tracking-wide uppercase transition-colors">Klik untuk detail</span>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Outlet Detail Modal */}
      {selectedOutletDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in" onClick={() => setSelectedOutletDetail(null)}>
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden animate-slide-up"
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-5 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-gray-50 to-white">
              <div>
                <h3 className="font-bold text-lg text-gray-900">{selectedOutletDetail.name}</h3>
                <p className="text-xs text-gray-500 mt-1">Total {selectedOutletDetail.totalQty} item terjual</p>
              </div>
              <button
                onClick={() => setSelectedOutletDetail(null)}
                className="w-8 h-8 rounded-full bg-white border border-gray-200 flex items-center justify-center hover:bg-red-50 hover:border-red-100 hover:text-red-500 transition-colors"
              >
                ✕
              </button>
            </div>

            {/* List */}
            <div className="overflow-y-auto p-0 custom-scrollbar">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-gray-500 uppercase bg-gray-50 sticky top-0 z-10 shadow-sm">
                  <tr>
                    <th className="px-5 py-3 w-16 text-center">#</th>
                    <th className="px-5 py-3">Nama Menu</th>
                    <th className="px-5 py-3 text-right">Terjual</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {selectedOutletDetail.allProducts.map((product: any, idx: number) => (
                    <tr key={idx} className="hover:bg-blue-50/50 transition-colors">
                      <td className="px-5 py-3 text-center">
                        <span className={`
                          inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold
                          ${idx === 0 ? 'bg-yellow-100 text-yellow-700' :
                            idx === 1 ? 'bg-gray-200 text-gray-700' :
                              idx === 2 ? 'bg-orange-100 text-orange-800' :
                                'text-gray-500'}
                        `}>
                          {idx + 1}
                        </span>
                      </td>
                      <td className="px-5 py-3 font-medium text-gray-700">
                        {product.name}
                        {idx < 3 && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-700 font-semibold">TOP {idx + 1}</span>}
                      </td>
                      <td className="px-5 py-3 text-right font-bold text-gray-800">
                        {product.qty} <span className="text-[10px] font-normal text-gray-400">pcs</span>
                      </td>
                    </tr>
                  ))}
                  {selectedOutletDetail.allProducts.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-5 py-8 text-center text-gray-400 italic">
                        Belum ada data penjualan
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-gray-100 bg-gray-50 text-center text-xs text-gray-400">
              Menampilkan {selectedOutletDetail.allProducts.length} jenis menu
            </div>
          </div>
        </div>
      )}



      <div className="rounded-xl border border-[#e6eef7] bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <div className="min-w-[720px]">
            <table className="w-full">
              <thead>
                <tr className="text-[#1d2430] font-medium border-b border-[#eef2f7] text-sm">
                  <th className="px-4 py-3 text-center w-[14%]">No. Order</th>
                  <th className="px-4 py-3 text-center w-[14%]">Waktu</th>
                  <th className="px-4 py-3 text-center w-[20%]">Keterangan</th>
                  <th className="px-4 py-3 text-center w-[14%]">Outlet</th>
                  <th className="px-4 py-3 text-center pr-2 w-[14%]">Status</th>
                  <th className="px-4 py-3 text-center pr-2 w-[14%]">Metode</th>
                  <th className="px-4 py-3 text-center pr-2 w-[20%]">Total</th>
                </tr>
              </thead>
              <tbody>
                {!loading && error && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-red-600">
                      {error} {" "}
                      <a href="/login" className="underline">Login</a>
                    </td>
                  </tr>
                )}
                {!loading && !error && filteredData.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-[#7a8190]">
                      Data Transaksi Tidak di Temukan
                    </td>
                  </tr>
                )}
                {!loading && !error && paginatedData.length > 0 && (
                  paginatedData.map((t) => (
                    <tr
                      key={t.id}
                      onClick={() => setDetail(t)}
                      className="border-b border-[#eef2f7] text-sm text-center hover:bg-[#f9fbff] cursor-pointer"
                    >
                      <td className="px-4 py-3 truncate text-center" title={t.order_number || "-"}>
                        {isSearchFocused && search ? highlightText(t.order_number || "-", search) : (t.order_number || "-")}
                      </td>
                      <td className="px-4 py-3 text-center">{isSearchFocused && search ? highlightText(new Date(t.created_at).toLocaleString("id-ID"), search) : new Date(t.created_at).toLocaleString("id-ID")}</td>
                      <td className="px-4 py-3 text-center text-[#525a69] truncate">{isSearchFocused && search ? highlightText(t.note || "-", search) : (t.note || "-")}</td>
                      <td className="px-4 py-3 text-center truncate" title={t.outlet?.name || t.outlet?.id || "-"}>
                        {isSearchFocused && search ? highlightText(t.outlet?.name || "-", search) : (t.outlet?.name || "-")}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold
                            ${t.status === "success" ? "bg-green-50 text-green-600" :
                              t.status === "cancelled" ? "bg-red-50 text-red-600" :
                                t.status === "draft" ? "bg-gray-50 text-gray-600" :
                                  "bg-yellow-50 text-yellow-600"
                            }`}
                        >
                          {t.status === "success" ? "Sukses" :
                            t.status === "cancelled" ? "Batal" :
                              t.status === "draft" ? "Draft" :
                                t.status === "failed" ? "Gagal" : t.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center text-[#525a69]">{t.payment_method_name || "-"}</td>
                      <td className="px-4 py-3 text-center font-medium text-[#1d2430]">{formatRp(t.total_amount)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* PAGINATION CONTROLS */}
        {!loading && !error && filteredData.length > 0 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-[#eef2f7] bg-gray-50/50">
            <div className="text-sm text-gray-500">
              Menampilkan {((currentPage - 1) * itemsPerPage) + 1} - {Math.min(currentPage * itemsPerPage, filteredData.length)} dari {filteredData.length} data
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1 text-xs rounded border bg-white disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors text-gray-700"
              >
                Prev
              </button>
              <div className="flex items-center gap-1">
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNum = i + 1;
                  if (totalPages > 5) {
                    if (currentPage > 3) pageNum = currentPage - 2 + i;
                    if (pageNum > totalPages) pageNum = totalPages - (4 - i);
                    // Fix negative page nums if currentPage is near end but totalPages huge
                    if (pageNum < 1) pageNum = i + 1;
                  }

                  return (
                    <button
                      key={pageNum}
                      onClick={() => setCurrentPage(pageNum)}
                      className={`w-7 h-7 flex items-center justify-center rounded text-xs border transition-colors
                        ${currentPage === pageNum
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"}`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
              </div>
              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-3 py-1 text-xs rounded border bg-white disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors text-gray-700"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {detail && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          onClick={() => setDetail(null)}
        >
          <div
            className="bg-white rounded-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b">
              <div className="font-semibold text-lg">Detail Transaksi</div>
              <button
                className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-600 text-sm font-medium transition-colors"
                onClick={() => setDetail(null)}
              >
                Tutup
              </button>
            </div>

            <div className="p-5 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-[#7a8190]">No. Order</div>
                  <div className="font-medium">{detail.order_number || "-"}</div>
                </div>
                <div>
                  <div className="text-[#7a8190]">Waktu</div>
                  <div className="font-medium">{new Date(detail.created_at).toLocaleString("id-ID")}</div>
                </div>
                <div>
                  <div className="text-[#7a8190]">Pelanggan</div>
                  <div className="font-medium">{detail.customer?.name || "-"}</div>
                </div>
                <div>
                  <div className="text-[#7a8190]">Outlet</div>
                  <div className="font-medium">{detail.outlet?.name || "-"}</div>
                </div>
                <div>
                  <div className="text-[#7a8190]">Metode</div>
                  <div className="font-medium">{detail.payment_method_name || "-"}</div>
                </div>
              </div>

              <div>
                <div className="text-[#1d2430] font-semibold mb-2">Produk</div>

                {/* Group items by order_type */}
                {(() => {
                  const items = detail?.items || [];
                  const dineInItems = items.filter((it: any) => it.order_type === 'DINE_IN');
                  const takeAwayItems = items.filter((it: any) => it.order_type === 'TAKE_AWAY');

                  const renderProductTable = (tableItems: any[], title: string, bgColor: string) => {
                    if (tableItems.length === 0) return null;

                    return (
                      <div className="mb-4">
                        <h5 className="font-semibold text-gray-800 mb-2 flex items-center gap-2">
                          <span className={`px-2 py-1 rounded text-sm font-semibold ${bgColor}`}>
                            {title}
                          </span>
                          <span className="text-xs text-gray-500">
                            ({tableItems.length} produk)
                          </span>
                        </h5>
                        <div className="overflow-x-auto bg-white border border-gray-100 shadow-sm">
                          <table className="w-full text-sm text-left">
                            <thead className="bg-gray-100 text-gray-700">
                              <tr>
                                <th className="p-2 border text-center w-[6%]">No</th>
                                <th className="p-2 border text-left w-[25%]">Nama Produk</th>
                                <th className="p-2 border text-center w-[12%]">Tipe</th>
                                <th className="p-2 border text-right w-[15%]">Harga</th>
                                <th className="p-2 border text-center w-[10%]">Qty</th>
                                <th className="p-2 border text-right w-[13%]">Discount</th>
                                <th className="p-2 border text-ccenter w-[24%]">Total</th>
                              </tr>
                            </thead>
                            <tbody className="bg-gray-50 text-gray-700">
                              {tableItems.map((it: any, i: number) => (
                                <tr
                                  key={i}
                                  className="border-t hover:bg-blue-50/60 transition-colors"
                                >
                                  <td className="p-2 border text-center font-semibold w-[6%]">{i + 1}.</td>
                                  <td className="p-2 border text-left w-[32%]">
                                    {it.menu_name || "-"}
                                  </td>
                                  <td className="p-2 border text-center w-[12%]">
                                    <span className={`px-2 py-1 rounded text-xs font-medium ${it.item_type === 'PROMO'
                                      ? 'bg-yellow-100 text-yellow-800'
                                      : 'bg-green-100 text-green-800'
                                      }`}>
                                      {it.item_type || "-"}
                                    </span>
                                  </td>
                                  <td className="p-2 border text-right w-[15%]">{formatRp(it.unit_price)}</td>
                                  <td className="p-2 border text-center w-[10%]">{Number(it.qty || 0)}</td>
                                  <td className="p-2 border text-right w-[13%]">{formatRp(it.discount || 0)}</td>
                                  <td className="p-2 border text-right w-[20%] font-semibold">{formatRp(it.line_total)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  };

                  return (
                    <>
                      {renderProductTable(dineInItems, 'Dine In', 'bg-orange-100 text-orange-800')}
                      {renderProductTable(takeAwayItems, 'Take Away', 'bg-blue-100 text-blue-800')}
                    </>
                  );
                })()}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="px-3 py-2 bg-linear-to-r from-blue-50 via-indigo-50 to-purple-50 rounded-xl border border-indigo-100 flex flex-col sm:flex-row sm:items-center sm:justify-between text-sm sm:col-span-2 shadow-sm">
                  <div className="flex items-center gap-2">
                    <span className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-full bg-white shadow text-xs font-semibold text-blue-600">
                      Rp
                    </span>
                    <span className="font-semibold text-gray-700">
                      Harga Total:
                    </span>
                  </div>
                  <span className="mt-2 sm:mt-0 font-bold text-gray-900 text-right">
                    {(() => {
                      const subtotal = Number(detail.total_amount || 0);
                      const discount = 0; // Tidak ada discount di dashboard
                      const totalAfter = Math.max(0, subtotal - discount);

                      if (discount > 0) {
                        return (
                          <span className="flex flex-col items-end">
                            <span className="text-xs text-gray-500 line-through">
                              {formatRp(subtotal)}
                            </span>
                            <span>{formatRp(totalAfter)}</span>
                          </span>
                        );
                      }

                      return <span>{formatRp(totalAfter)}</span>;
                    })()}
                  </span>
                </div>
                <div className="px-3 py-2 bg-linear-to-r from-green-50 via-emerald-50 to-teal-50 rounded-xl border border-green-100 flex flex-col sm:flex-row sm:items-center sm:justify-between text-sm shadow-sm">
                  <div className="flex items-center gap-2">
                    <span className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-full bg-white shadow text-xs font-semibold text-green-600">
                      💰
                    </span>
                    <span className="font-semibold text-gray-700">
                      Uang yang Diberikan:
                    </span>
                  </div>
                  <span className="mt-2 sm:mt-0 font-bold text-gray-900 text-right">
                    {formatRp(detail.paid_amount || 0)}
                  </span>
                </div>
                <div className="px-3 py-2 bg-linear-to-r from-orange-50 via-amber-50 to-yellow-50 rounded-xl border border-orange-100 flex flex-col sm:flex-row sm:items-center sm:justify-between text-sm shadow-sm">
                  <div className="flex items-center gap-2">
                    <span className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-full bg-white shadow text-xs font-semibold text-orange-600">
                      🔄
                    </span>
                    <span className="font-semibold text-gray-700">
                      Kembalian:
                    </span>
                  </div>
                  <span className="mt-2 sm:mt-0 font-bold text-gray-900 text-right">
                    {formatRp(detail.change_amount || 0)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {selectedMethodDetail && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-[45] p-4"
          onClick={() => setSelectedMethodDetail(null)}
        >
          <div
            className="bg-white rounded-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Modal */}
            <div className="flex items-center justify-between px-6 py-4 border-b bg-gray-50/50">
              <div>
                <div className="text-xs font-bold text-blue-600 uppercase tracking-wider mb-1">Detail Metode Bayar</div>
                <div className="font-bold text-xl text-gray-800">
                  {selectedMethodDetail}
                </div>
              </div>
              <button
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors"
                onClick={() => setSelectedMethodDetail(null)}
              >
                ✕
              </button>
            </div>

            {/* Content Logic */}
            {(() => {
              // Filter data khusus metode ini
              const methodTxs = filteredData.filter(t =>
                (t.payment_method_name || "Tidak Diketahui") === selectedMethodDetail
              );

              const methodTotal = methodTxs.reduce((acc, curr) => acc + Number(curr.total_amount || 0), 0);
              const methodCount = methodTxs.length;
              const successCount = methodTxs.filter(t => t.status === 'success').length;

              return (
                <div className="flex flex-col h-full overflow-hidden">
                  {/* Summary Cards Mini */}
                  <div className="grid grid-cols-3 gap-4 p-6 bg-white border-b border-gray-100">
                    <div className="bg-blue-50/50 border border-blue-100 p-3 rounded-xl">
                      <div className="text-xs text-blue-600 font-medium mb-1">Total Masuk</div>
                      <div className="text-lg font-bold text-gray-900">{formatRp(methodTotal)}</div>
                    </div>
                    <div className="bg-purple-50/50 border border-purple-100 p-3 rounded-xl">
                      <div className="text-xs text-purple-600 font-medium mb-1">Jumlah Transaksi</div>
                      <div className="text-lg font-bold text-gray-900">{methodCount} <span className="text-xs font-normal text-gray-500">order</span></div>
                    </div>
                    <div className="bg-emerald-50/50 border border-emerald-100 p-3 rounded-xl">
                      <div className="text-xs text-emerald-600 font-medium mb-1">Sukses Rate</div>
                      <div className="text-lg font-bold text-gray-900">
                        {methodCount > 0 ? ((successCount / methodCount) * 100).toFixed(0) : 0}%
                      </div>
                    </div>
                  </div>

                  {/* Table List */}
                  <div className="flex-1 overflow-y-auto p-0">
                    <table className="w-full text-sm text-left">
                      <thead className="text-xs text-gray-500 uppercase bg-gray-50/50 sticky top-0 backdrop-blur-sm z-10">
                        <tr>
                          <th className="px-6 py-3 font-medium">Tanggal</th>
                          <th className="px-6 py-3 font-medium">No. Order</th>
                          <th className="px-6 py-3 font-medium">Customer</th>
                          <th className="px-6 py-3 font-medium text-center">Status</th>
                          <th className="px-6 py-3 font-medium text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {methodTxs.length > 0 ? (
                          methodTxs.map((t) => (
                            <tr
                              key={t.id}
                              className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                              onClick={() => setDetail(t)} // Buka detail single transaction
                            >
                              <td className="px-6 py-3 font-mono text-gray-600 text-xs">
                                {new Date(t.created_at).toLocaleDateString("id-ID", { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                              </td>
                              <td className="px-6 py-3 font-medium text-gray-900">{t.order_number}</td>
                              <td className="px-6 py-3 text-gray-600">{t.customer?.name || "-"}</td>
                              <td className="px-6 py-3 text-center">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${t.status === 'success' ? 'bg-green-100 text-green-700' :
                                  t.status === 'cancelled' ? 'bg-red-100 text-red-700' :
                                    'bg-gray-100 text-gray-700'
                                  }`}>
                                  {t.status}
                                </span>
                              </td>
                              <td className="px-6 py-3 text-right font-medium text-gray-900">{formatRp(t.total_amount)}</td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={5} className="px-6 py-8 text-center text-gray-400 italic">
                              Tidak ada transaksi untuk metode ini
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="p-4 border-t bg-gray-50 text-center text-xs text-gray-400">
                    Klik pada baris untuk melihat detail item produk
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
