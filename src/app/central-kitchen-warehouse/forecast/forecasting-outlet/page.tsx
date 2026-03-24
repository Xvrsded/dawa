"use client";

import React, { useEffect, useRef, useState, useMemo } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import clsx from "clsx";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";


const TotalBebanGudangChart = ({ data, }: { data: { name: string; value: number }[]; }) => {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-[120px] items-center justify-center text-xs text-gray-400">
        Belum ada beban gudang
      </div>
    );
  }
  return (
    <div className="w-full min-h-[200px]">
      <ResponsiveContainer width="100%" height={Math.max(200, data.length * 32)}>
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 5, right: 10, left: 10, bottom: 5 }}
        >
          <XAxis type="number" hide />
          <YAxis
            type="category"
            dataKey="name"
            width={90}
            tick={{ fontSize: 11, fill: "#374151" }}
          />
          <Tooltip />
          <Bar
            dataKey="value"
            fill="#10b981"
            radius={[0, 6, 6, 0]}
            barSize={28}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};




export default function ForecastPage() {
  const [multiplier, setMultiplier] = useState(1.0);
  const [outletList, setOutletList] = useState<any[]>([]);
  const [outletLoading, setOutletLoading] = useState(false);
  const [outletSearch, setOutletSearch] = useState("");
  const autoFilteredSinceMount = useRef(false);
  const [selectedOutletIds, setSelectedOutletIds] = useState<string[]>([]);
  const [showOutletFilter, setShowOutletFilter] = useState(false);
  const outletFilterRef = useRef<HTMLDivElement | null>(null);
  const [totalOutletActive, setTotalOutletActive] = useState<number | null>(null);
  const [perOutletExportSearch, setPerOutletExportSearch] = useState("");
  const [activeOutletIdx, setActiveOutletIdx] = useState(0);

  // States untuk modal kategori outlet
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [outletCategories, setOutletCategories] = useState<any[]>([]);

  // Helper untuk toggle seleksi outlet agar konsisten dipakai di row & checkbox
  const toggleOutletSelection = (id: string) => {
    setSelectedOutletIds((prev) =>
      prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]
    );
  };

  const formatDateID = (value?: string) => {
    if (!value) return "-";

    const d = new Date(value);
    if (isNaN(d.getTime())) return "-";

    return d.toLocaleDateString("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  // State untuk filter tanggal (Sales history / Forecasting period)
  // Default: Minggu ini (Senin - Minggu)
  const [startDate, setStartDate] = useState(() => {
    const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
    const day = now.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(now);
    monday.setDate(now.getDate() + diffToMonday);
    return monday.toLocaleDateString('en-CA'); // YYYY-MM-DD
  });

  const [endDate, setEndDate] = useState(() => {
    const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
    const day = now.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(now);
    monday.setDate(now.getDate() + diffToMonday);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return sunday.toLocaleDateString('en-CA'); // YYYY-MM-DD
  });

  const [selectedMonth, setSelectedMonth] = useState(() => (new Date().getMonth() + 1).toString().padStart(2, '0'));
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear().toString());

  const months = [
    { name: "Januari", value: "01" },
    { name: "Februari", value: "02" },
    { name: "Maret", value: "03" },
    { name: "April", value: "04" },
    { name: "Mei", value: "05" },
    { name: "Juni", value: "06" },
    { name: "Juli", value: "07" },
    { name: "Agustus", value: "08" },
    { name: "September", value: "09" },
    { name: "Oktober", value: "10" },
    { name: "November", value: "11" },
    { name: "Desember", value: "12" },
  ];

  const years = Array.from({ length: 5 }, (_, i) => (new Date().getFullYear() - 2 + i).toString());

  // Update dates when Month/Year changes
  useEffect(() => {
    if (selectedMonth && selectedYear) {
      const first = `${selectedYear}-${selectedMonth}-01`;
      const last = new Date(parseInt(selectedYear), parseInt(selectedMonth), 0).toLocaleDateString('en-CA');
      setStartDate(first);
      setEndDate(last);
    }
  }, [selectedMonth, selectedYear]);

  const [forecastLoading, setForecastLoading] = useState(false);
  const [forecastError, setForecastError] = useState<string | null>(null);
  const [forecastOutlets, setForecastOutlets] = useState<
    {
      outletId: string;
      outletName: string;
      items: any[];
      opnameItems: any[];
      usageMap: Map<string, number> | null;
      opnameDate: string | null;
    }[]
  >([]);
  const [recommendationSearch, setRecommendationSearch] = useState("");
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [confirmAllOutletExport, setConfirmAllOutletExport] = useState(false);
  const [confirmTotalBahanExport, setConfirmTotalBahanExport] = useState(false);
  const [showPerOutletExportModal, setShowPerOutletExportModal] = useState(false);
  const [perOutletExportIds, setPerOutletExportIds] = useState<string[]>([]);

  // State Filter Stock Opname (History)
  const [soHistory, setSoHistory] = useState<any[]>([]);
  const [selectedOpnameId, setSelectedOpnameId] = useState<string>("");

  useEffect(() => {
    // Reset selection if outlet changes
    setSelectedOpnameId("");

    if (selectedOutletIds.length === 1) {
      const outletId = selectedOutletIds[0];
      fetch(`/api/warehouse/so-history?outlet_id=${outletId}&opname_type=bahan_baku&start_date=${startDate}&end_date=${endDate}`)
        .then((res) => res.json())
        .then((json) => {
          if (json.success && Array.isArray(json.data)) {
            setSoHistory(json.data);
          } else {
            setSoHistory([]);
          }
        })
        .catch(() => setSoHistory([]));
    } else {
      setSoHistory([]);
    }
  }, [selectedOutletIds]);

  // Export per outlet: berdasarkan daftar outlet yang dipilih di modal khusus,
  const handleExportPerOutlet = async (outletIds: string[]) => {
    if (!outletIds.length) {
      window.alert("Pilih minimal satu outlet untuk export.");
      return;
    }

    const allResults: {
      outletId: string;
      outletName: string;
      items: any[];
      opnameItems: any[];
      usageMap: Map<string, number> | null;
    }[] = [];

    for (const outletId of outletIds) {
      const params = new URLSearchParams();
      params.append("outlet_id", outletId);
      params.append("opname_type", "bahan_baku");

      const url = "/api/warehouse/forecasting" +
        (params.toString() ? `?${params.toString()}` : "");

      const res = await fetch(url);
      const json = await res.json().catch(() => null);
      if (!res.ok || json?.success === false) continue;

      const data = json?.data || {};
      const outletsDataInner = data.outlets || {};
      const itemsData = Array.isArray(data.warehouse_items) ? data.warehouse_items : [];
      const latestOpname = data.latest_opname || null;

      let outletName = "";
      const listInner = Array.isArray(outletsDataInner.list) ? outletsDataInner.list : [];
      const fromListInner = listInner.find((o: any) => String(o.id) === String(outletId));
      if (fromListInner?.name) outletName = String(fromListInner.name);
      if (!outletName && latestOpname?.outlet_name) {
        outletName = String(latestOpname.outlet_name);
      }

      let usageMap: Map<string, number> | null = null;
      try {
        const menusRes = await fetch(
          `/api/warehouse/forecasting-menus-last-week?outlet_id=${outletId}`
        );
        const menusJson = await menusRes.json().catch(() => null);

        const menusForecast =
          menusRes.ok && menusJson?.success !== false && menusJson?.data?.menus
            ? (menusJson.data.menus as { menu_id: string; qty: number }[])
            : [];

        if (Array.isArray(menusForecast) && menusForecast.length > 0) {
          const normalizedMenus = menusForecast
            .map((m) => ({
              menu_id: String(m.menu_id || ""),
              qty: Number(m.qty || 0),
            }))
            .filter((m) => m.menu_id && m.qty > 0);

          if (normalizedMenus.length > 0) {
            const usageRes = await fetch("/api/warehouse/forecasting-usage", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ menus: normalizedMenus }),
            });
            const usageJson = await usageRes.json().catch(() => null);
            if (usageRes.ok && usageJson?.success !== false) {
              const usageData = Array.isArray(usageJson?.data)
                ? usageJson.data
                : [];
              usageMap = new Map<string, number>();
              for (const u of usageData) {
                if (!u || !u.item_id) continue;
                const key = String(u.item_id);
                const val =
                  typeof u.usage === "number" ? u.usage : Number(u.usage) || 0;
                usageMap.set(key, val);
              }
            }
          }
        }
      } catch (err) {
        console.error("Gagal memproses forecasting untuk outlet", outletId, err);
      }

      allResults.push({
        outletId: String(outletId),
        outletName,
        items: itemsData,
        opnameItems: Array.isArray(latestOpname?.items) ? latestOpname.items : [],
        usageMap,
      });
    }

    if (!allResults.length) {
      window.alert("Tidak ada data forecasting untuk outlet yang dipilih.");
      return;
    }

    const doc = new jsPDF("p", "mm", "a4");
    const pageWidth = doc.internal.pageSize.getWidth();
    const todayStr = new Date().toLocaleDateString("id-ID");
    let first = true;

    for (const out of allResults) {
      const opnameQtyMap = new Map<string, number>();
      for (const it of out.opnameItems || []) {
        if (it && it.item_id) {
          const key = String(it.item_id);
          const qty = typeof it.qty === "number" ? it.qty : Number(it.qty) || 0;
          opnameQtyMap.set(key, qty);
        }
      }

      const rows: any[] = [];
      out.items.forEach((wi: any) => {
        const itemId = String(wi.item_id || "");
        const usageFromMap = out.usageMap?.get(itemId);
        const usageFallback =
          typeof wi.usage_per_kg === "number"
            ? wi.usage_per_kg
            : Number(wi.usage_per_kg) || 0;
        const usage =
          usageFromMap !== undefined && usageFromMap !== null
            ? usageFromMap
            : usageFallback;

        // Use X1 (System Stock) for recommendation
        const x1 = Math.max(0, (Number(wi.stok_awal) || 0) - (Number(wi.damaged_qty) || 0) - usage);
        const x2 = Math.max(0, Number(wi.actual_opname_qty) || 0);
        const selisih = x1 - x2;
        const rawRekom = usage * multiplier - x1;
        const rekom = rawRekom > 0 ? rawRekom : 0;

        rows.push({
          item_name: wi.item_name,
          unit_name: wi.unit_name,
          _usage: usage,
          _sisaOpname: x1,
          _countedStock: x2,
          _selisih: selisih,
          _rekomendasi: rekom,
        });
      });

      if (!rows.length) continue;

      if (!first) {
        doc.addPage();
      }
      first = false;

      const outletName = out.outletName || "Outlet";
      doc.setFontSize(14);
      doc.text("Forecasting Pengiriman Per Outlet", pageWidth / 2, 15, {
        align: "center",
      });
      doc.setFontSize(11);
      doc.text(String(outletName), pageWidth / 2, 22, { align: "center" });
      doc.setFontSize(9);
      doc.text(`Tanggal: ${todayStr}`, pageWidth / 2, 28, { align: "center" });
      doc.setFontSize(10);
      doc.text(
        `Factor Pengali: ${multiplier.toFixed(1)}x`,
        pageWidth / 2,
        34,
        { align: "center" }
      );

      const head = [[
        "No",
        "Bahan Baku",
        "Usage",
        "Sisa (Sys)",
        "SO (Count)",
        "Selisih",
        "Rekom",
        "Satuan",
      ]];
      const body = rows.map((r: any, idx: number) => [
        idx + 1,
        r.item_name || "",
        `${(Number(r._usage) || 0).toFixed(2)}`,
        `${(Number(r._sisaOpname) || 0).toFixed(2)}`,
        `${(Number(r._countedStock) || 0).toFixed(2)}`,
        `${(Number(r._selisih) || 0).toFixed(2)}`,
        `${(Number(r._rekomendasi) || 0).toFixed(2)}`,
        r.unit_name || "",
      ]);

      (autoTable as any)(doc, {
        head,
        body,
        startY: 42,
        styles: { fontSize: 8 },
        headStyles: { fillColor: [16, 185, 129], textColor: 255, halign: "center" },
        bodyStyles: { halign: "center" },
        columnStyles: {
          0: { halign: "center" },
          1: { halign: "center" },
          5: { halign: "center" },
        },
        margin: { left: 10, right: 10 },
      });
    }

    doc.save("forecasting-per-outlet.pdf");
  };

  const handleExportAllOutlet = async () => {
    try {
      // Ambil daftar semua outlet aktif dari API forecasting (tanpa outlet_id)
      const baseRes = await fetch("/api/warehouse/forecasting");
      const baseJson = await baseRes.json().catch(() => null);
      if (!baseRes.ok || baseJson?.success === false) {
        window.alert("Gagal mengambil daftar outlet untuk export.");
        return;
      }

      const baseData = baseJson?.data || {};
      const outletsData = baseData.outlets || {};
      const outletListAll: any[] = Array.isArray(outletsData.list)
        ? outletsData.list
        : [];
      const allOutletIds = outletListAll.map((o: any) => String(o.id)).filter(Boolean);

      if (!allOutletIds.length) {
        window.alert("Tidak ada outlet aktif untuk diexport.");
        return;
      }

      // Bangun struktur forecast untuk semua outlet aktif (mirip fetchForecasting)
      const allResults: {
        outletId: string;
        outletName: string;
        items: any[];
        opnameItems: any[];
        usageMap: Map<string, number> | null;
      }[] = [];

      for (const outletId of allOutletIds) {
        const params = new URLSearchParams();
        params.append("outlet_id", outletId);
        params.append("opname_type", "bahan_baku");

        const url = "/api/warehouse/forecasting" +
          (params.toString() ? `?${params.toString()}` : "");

        const res = await fetch(url);
        const json = await res.json().catch(() => null);
        if (!res.ok || json?.success === false) continue;

        const data = json?.data || {};
        const outletsDataInner = data.outlets || {};
        const itemsData = Array.isArray(data.warehouse_items) ? data.warehouse_items : [];
        const latestOpname = data.latest_opname || null;

        let outletName = "";
        const listInner = Array.isArray(outletsDataInner.list) ? outletsDataInner.list : [];
        const fromListInner = listInner.find((o: any) => String(o.id) === String(outletId));
        if (fromListInner?.name) outletName = String(fromListInner.name);
        if (!outletName && latestOpname?.outlet_name) {
          outletName = String(latestOpname.outlet_name);
        }

        // Hitung usageMap berdasarkan penjualan minggu lalu untuk outlet ini
        let usageMap: Map<string, number> | null = null;
        try {
          const menusRes = await fetch(
            `/api/warehouse/forecasting-menus-last-week?outlet_id=${outletId}`
          );
          const menusJson = await menusRes.json().catch(() => null);

          const menusForecast =
            menusRes.ok && menusJson?.success !== false && menusJson?.data?.menus
              ? (menusJson.data.menus as { menu_id: string; qty: number }[])
              : [];

          if (Array.isArray(menusForecast) && menusForecast.length > 0) {
            const normalizedMenus = menusForecast
              .map((m) => ({
                menu_id: String(m.menu_id || ""),
                qty: Number(m.qty || 0),
              }))
              .filter((m) => m.menu_id && m.qty > 0);

            if (normalizedMenus.length > 0) {
              const usageRes = await fetch("/api/warehouse/forecasting-usage", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ menus: normalizedMenus }),
              });
              const usageJson = await usageRes.json().catch(() => null);
              if (usageRes.ok && usageJson?.success !== false) {
                const usageData = Array.isArray(usageJson?.data)
                  ? usageJson.data
                  : [];
                usageMap = new Map<string, number>();
                for (const u of usageData) {
                  if (!u || !u.item_id) continue;
                  const key = String(u.item_id);
                  const val =
                    typeof u.usage === "number" ? u.usage : Number(u.usage) || 0;
                  usageMap.set(key, val);
                }
              }
            }
          }
        } catch (err) {
          console.error("Gagal memproses forecasting untuk outlet", outletId, err);
        }

        allResults.push({
          outletId: String(outletId),
          outletName,
          items: itemsData,
          opnameItems: Array.isArray(latestOpname?.items) ? latestOpname.items : [],
          usageMap,
        });
      }

      if (!allResults.length) {
        window.alert("Gagal menghitung data forecasting untuk semua outlet.");
        return;
      }

      // Bentuk baris rekomendasi gabungan untuk semua outlet aktif
      const allRows: any[] = [];
      for (const out of allResults) {
        const opnameQtyMap = new Map<string, number>();
        for (const it of out.opnameItems || []) {
          if (it && it.item_id) {
            const key = String(it.item_id);
            const qty = typeof it.qty === "number" ? it.qty : Number(it.qty) || 0;
            opnameQtyMap.set(key, qty);
          }
        }

        out.items.forEach((wi: any, idx: number) => {
          const itemId = String(wi.item_id || "");
          const usageFromMap = out.usageMap?.get(itemId);
          const usageFallback =
            typeof wi.usage_per_kg === "number"
              ? wi.usage_per_kg
              : Number(wi.usage_per_kg) || 0;
          const usage =
            usageFromMap !== undefined && usageFromMap !== null
              ? usageFromMap
              : usageFallback;

          // X1 = Stok Sistem
          const x1 = Math.max(0, (Number(wi.stok_awal) || 0) - (Number(wi.damaged_qty) || 0) - usage);
          
          // X2 = Stok Fisik
          const x2 = Math.max(0, Number(wi.actual_opname_qty) || 0);
          
          const rawRekom = usage * multiplier - x1;
          const rekom = rawRekom > 0 ? rawRekom : 0;

          allRows.push({
            ...wi,
            _outletId: out.outletId,
            _outletName: out.outletName,
            _isFirstForOutlet: idx === 0,
            _usage: usage,
            _sisaOpname: x1,
            _countedStock: x2,
            _selisih: x1 - x2,
            _rekomendasi: rekom,
          });
        });
      }

      if (!allRows.length) {
        window.alert("Tidak ada data rekomendasi untuk semua outlet.");
        return;
      }

      const doc = new jsPDF("p", "mm", "a4");
      const pageWidth = doc.internal.pageSize.getWidth();
      const todayStr = new Date().toLocaleDateString("id-ID");

      doc.setFontSize(14);
      doc.text("Forecasting Pengiriman Semua Outlet", pageWidth / 2, 15, {
        align: "center",
      });
      doc.setFontSize(9);
      doc.text(`Tanggal: ${todayStr}`, pageWidth / 2, 22, { align: "center" });
      doc.setFontSize(10);
      doc.text(
        `Factor Pengali: ${multiplier.toFixed(1)}x`,
        pageWidth / 2,
        28,
        { align: "center" }
      );

      const head = [[
        "No",
        "Outlet",
        "Bahan Baku",
        "Usage",
        "Sisa (Sys)",
        "SO (Count)",
        "Selisih",
        "Rekom",
        "Satuan",
      ]];
      const body = allRows.map((r: any, idx: number) => [
        idx + 1,
        r._outletName || "",
        r.item_name || "",
        `${(Number(r._usage) || 0).toFixed(2)}`,
        `${(Number(r._sisaOpname) || 0).toFixed(2)}`,
        `${(Number(r._countedStock) || 0).toFixed(2)}`,
        `${(Number(r._selisih) || 0).toFixed(2)}`,
        `${(Number(r._rekomendasi) || 0).toFixed(2)}`,
        r.unit_name || "",
      ]);

      (autoTable as any)(doc, {
        head,
        body,
        startY: 36,
        styles: { fontSize: 8 },
        headStyles: { fillColor: [37, 99, 235], textColor: 255, halign: "center" },
        bodyStyles: { halign: "center" },
        columnStyles: {
          0: { halign: "center" },
          1: { halign: "center" },
          2: { halign: "center" },
        },
        margin: { left: 10, right: 10 },
      });

      doc.save("forecasting-semua-outlet.pdf");
    } finally {
      setConfirmAllOutletExport(false);
    }
  };

  const handleExportTotalBahan = () => {
    // Hitung total bahan baku dari SEMUA outlet aktif (tidak tergantung filter)
    (async () => {
      try {
        const baseRes = await fetch("/api/warehouse/forecasting");
        const baseJson = await baseRes.json().catch(() => null);
        if (!baseRes.ok || baseJson?.success === false) {
          window.alert("Gagal mengambil daftar outlet untuk total bahan baku.");
          return;
        }

        const baseData = baseJson?.data || {};
        const outletsData = baseData.outlets || {};
        const outletListAll: any[] = Array.isArray(outletsData.list)
          ? outletsData.list
          : [];
        const allOutletIds = outletListAll.map((o: any) => String(o.id)).filter(Boolean);

        if (!allOutletIds.length) {
          window.alert("Tidak ada outlet aktif untuk dihitung.");
          return;
        }

        const allRows: any[] = [];

        for (const outletId of allOutletIds) {
          try {
            const params = new URLSearchParams();
            params.append("outlet_id", outletId);
            params.append("opname_type", "bahan_baku_harian");

            const url = "/api/warehouse/forecasting" +
              (params.toString() ? `?${params.toString()}` : "");

            const res = await fetch(url);
            const json = await res.json().catch(() => null);
            if (!res.ok || json?.success === false) continue;

            const data = json?.data || {};
            const outletsDataInner = data.outlets || {};
            const itemsData = Array.isArray(data.warehouse_items) ? data.warehouse_items : [];
            const latestOpname = data.latest_opname || null;

            let outletName = "";
            const listInner = Array.isArray(outletsDataInner.list) ? outletsDataInner.list : [];
            const fromListInner = listInner.find((o: any) => String(o.id) === String(outletId));
            if (fromListInner?.name) outletName = String(fromListInner.name);
            if (!outletName && latestOpname?.outlet_name) {
              outletName = String(latestOpname.outlet_name);
            }

            let usageMap: Map<string, number> | null = null;
            try {
              const menusRes = await fetch(
                `/api/warehouse/forecasting-menus-last-week?outlet_id=${outletId}`
              );
              const menusJson = await menusRes.json().catch(() => null);

              const menusForecast =
                menusRes.ok && menusJson?.success !== false && menusJson?.data?.menus
                  ? (menusJson.data.menus as { menu_id: string; qty: number }[])
                  : [];

              if (Array.isArray(menusForecast) && menusForecast.length > 0) {
                const normalizedMenus = menusForecast
                  .map((m) => ({
                    menu_id: String(m.menu_id || ""),
                    qty: Number(m.qty || 0),
                  }))
                  .filter((m) => m.menu_id && m.qty > 0);

                if (normalizedMenus.length > 0) {
                  const usageRes = await fetch("/api/warehouse/forecasting-usage", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ menus: normalizedMenus }),
                  });
                  const usageJson = await usageRes.json().catch(() => null);
                  if (usageRes.ok && usageJson?.success !== false) {
                    const usageData = Array.isArray(usageJson?.data)
                      ? usageJson.data
                      : [];
                    usageMap = new Map<string, number>();
                    for (const u of usageData) {
                      if (!u || !u.item_id) continue;
                      const key = String(u.item_id);
                      const val =
                        typeof u.usage === "number" ? u.usage : Number(u.usage) || 0;
                      usageMap.set(key, val);
                    }
                  }
                }
              }
            } catch {
              // ignore per-outlet error
            }

            itemsData.forEach((wi: any) => {
              const itemId = String(wi.item_id || "");
              const usageFromMap = usageMap?.get(itemId);
              const usageFallback =
                typeof wi.usage_per_kg === "number"
                  ? wi.usage_per_kg
                  : Number(wi.usage_per_kg) || 0;
              const usage =
                usageFromMap !== undefined && usageFromMap !== null
                  ? usageFromMap
                  : usageFallback;

              // X1 = Stok Sistem
              const x1 = Math.max(0, (Number(wi.stok_awal) || 0) - (Number(wi.damaged_qty) || 0) - usage);
              const x2 = Math.max(0, Number(wi.actual_opname_qty) || 0);

              const rawRekom = usage * multiplier - x1;
              const rekom = rawRekom > 0 ? rawRekom : 0;

              allRows.push({
                ...wi,
                _outletId: String(outletId),
                _outletName: outletName,
                _usage: usage,
                _stok_awal: Number(wi.stok_awal) || 0,
                _terpakai: Number(wi.usage_qty) || 0,
                _damaged_qty: Number(wi.damaged_qty) || 0,
                _sisaOpname: x1,
                _countedStock: x2,
                _selisih: x1 - x2,
                _rekomendasi: rekom,
              });
            });
          } catch (err) {
            // ignore per-outlet error
          }
        }

        if (!allRows.length) {
          window.alert("Tidak ada data rekomendasi untuk dihitung.");
          return;
        }

        const agg = new Map<
          string,
          { itemId: string; itemName: string; unitName: string; totalRekom: number }
        >();
        for (const r of allRows) {
          const key = r.item_id ? String(r.item_id) : r.item_name || "";
          if (!key) continue;
          const prev = agg.get(key) || {
            itemId: key,
            itemName: r.item_name || "",
            unitName: r.unit_name || "",
            totalRekom: 0,
          };
          prev.totalRekom += Number(r._rekomendasi) || 0;
          agg.set(key, prev);
        }

        if (!agg.size) {
          window.alert("Total bahan baku kosong.");
          return;
        }

        const doc = new jsPDF("p", "mm", "a4");
        const pageWidth = doc.internal.pageSize.getWidth();
        const todayStr = new Date().toLocaleDateString("id-ID");

        doc.setFontSize(14);
        doc.text("Total Bahan Baku Minggu Ini", pageWidth / 2, 15, {
          align: "center",
        });
        doc.setFontSize(9);
        doc.text(`Tanggal: ${todayStr}`, pageWidth / 2, 22, { align: "center" });
        doc.setFontSize(10);
        doc.text(
          `Factor Pengali: ${multiplier.toFixed(1)}x`,
          pageWidth / 2,
          28,
          { align: "center" }
        );

        const head = [["No", "Bahan Baku", "Total Rekomendasi Kirim", "Satuan"]];
        const body = Array.from(agg.values()).map((v, idx) => [
          idx + 1,
          v.itemName,
          `${v.totalRekom.toFixed(2)}`,
          v.unitName,
        ]);

        (autoTable as any)(doc, {
          head,
          body,
          startY: 36,
          styles: { fontSize: 8 },
          headStyles: { fillColor: [16, 185, 129], textColor: 255, halign: "center" },
          bodyStyles: { halign: "center" },
          columnStyles: {
            0: { halign: "center" },
            1: { halign: "center" },
            3: { halign: "center" },
          },
          margin: { left: 10, right: 10 },
        });

        doc.save("total-bahan-baku-minggu-ini.pdf");
      } finally {
        setConfirmTotalBahanExport(false);
      }
    })();
  };

  // Ambil daftar outlet untuk filter
  useEffect(() => {
    const fetchOutlets = async () => {
      try {
        setOutletLoading(true);
        const res = await fetch("/api/outlet?page=1&limit=200");
        const json = await res.json().catch(() => null);
        const data = Array.isArray(json?.data) ? json.data : [];
        setOutletList(data);

        // Auto-select semua outlet saat pertama kali load,
        // supaya halaman langsung menampilkan data tanpa harus pilih outlet dulu.
        const allIds = data.map((o: any) => String(o.id)).filter(Boolean);
        if (allIds.length > 0) {
          setSelectedOutletIds(allIds);
        }
      } catch (err) {
        console.error("Gagal memuat daftar outlet untuk filter forecasting:", err);
        setOutletList([]);
      } finally {
        setOutletLoading(false);
      }
    };

    fetchOutlets();

    const fetchCategories = async () => {
      try {
        const res = await fetch("/api/outlet-category", { cache: "no-store" });
        const json = await res.json().catch(() => null);
        if (res.ok && json?.success && Array.isArray(json?.data)) {
          setOutletCategories(json.data);
        }
      } catch (err) {
        console.error("Gagal memuat kategori:", err);
      }
    };
    fetchCategories();
  }, []);

  // Tutup popover filter outlet jika klik di luar
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (!showOutletFilter) return;
      if (
        outletFilterRef.current &&
        outletFilterRef.current.contains(e.target as Node)
      ) {
        return;
      }
      setShowOutletFilter(false);
    };

    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [showOutletFilter]);

  // Ambil ringkasan total outlet aktif sekali di awal (tanpa tergantung filter)
  useEffect(() => {
    const fetchTotalOutlet = async () => {
      try {
        const res = await fetch("/api/warehouse/forecasting");
        const json = await res.json().catch(() => null);

        if (!res.ok || json?.success === false) return;

        const data = json?.data || {};
        const outletsData = data.outlets || {};

        setTotalOutletActive(
          typeof outletsData.total_active === "number" ? outletsData.total_active : null
        );
      } catch (err) {
        console.error("Gagal memuat total outlet aktif untuk forecasting:", err);
      }
    };

    fetchTotalOutlet();
  }, []);

  // Ambil data forecasting untuk semua outlet yang dipilih
  useEffect(() => {
    const fetchForecasting = async () => {
      try {
        setForecastLoading(true);
        setForecastError(null);
        setForecastOutlets([]);

        if (!selectedOutletIds.length) {
          setForecastLoading(false);
          return;
        }

        const promises = selectedOutletIds.map(async (outletId) => {
          try {
            const params = new URLSearchParams();
            params.append("outlet_id", outletId);
            // Gunakan "bahan_baku" agar mencakup Harian, Besar Rutin, dan Besar Khusus
            params.append("opname_type", "bahan_baku");
            params.append("start_date", startDate);
            params.append("end_date", endDate);

            // Jika filter SO spesifik dipilih (hanya berlaku jika pilih 1 outlet)
            if (selectedOpnameId && selectedOutletIds.length === 1) {
              params.append("stock_opname_id", selectedOpnameId);
            }

            const url = "/api/warehouse/forecasting" + (params.toString() ? `?${params.toString()}` : "");

            const res = await fetch(url);
            const json = await res.json().catch(() => null);

            if (!res.ok || json?.success === false) {
              console.error(`Gagal mengambil data forecasting outlet ${outletId}:`, json?.message);
              return null;
            }

            const data = json?.data || {};
            const outletsData = data.outlets || {};
            const itemsData = Array.isArray(data.warehouse_items) ? data.warehouse_items : [];
            const latestOpname = data.latest_opname || null;

            const totalActive =
              typeof outletsData.total_active === "number"
                ? outletsData.total_active
                : null;

            let outletName = "";
            const list = Array.isArray(outletsData.list) ? outletsData.list : [];
            const fromList = list.find((o: any) => String(o.id) === String(outletId));
            if (fromList?.name) outletName = String(fromList.name);
            if (!outletName && latestOpname?.outlet_name) {
              outletName = String(latestOpname.outlet_name);
            }

            // Usage Map Logic (same as before)
            let usageMap: Map<string, number> | null = null;
            try {
              const menusRes = await fetch(
                `/api/warehouse/forecasting-menus-last-week?outlet_id=${outletId}&start_date=${startDate}&end_date=${endDate}`
              );
              const menusJson = await menusRes.json().catch(() => null);

              const menusForecast =
                menusRes.ok && menusJson?.success !== false && menusJson?.data?.menus
                  ? (menusJson.data.menus as { menu_id: string; qty: number }[])
                  : [];

              if (Array.isArray(menusForecast) && menusForecast.length > 0) {
                const normalizedMenus = menusForecast
                  .map((m) => ({
                    menu_id: String(m.menu_id || ""),
                    qty: Number(m.qty || 0),
                  }))
                  .filter((m) => m.menu_id && m.qty > 0);

                if (normalizedMenus.length > 0) {
                  const usageRes = await fetch(
                    "/api/warehouse/forecasting-usage",
                    {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ menus: normalizedMenus }),
                    }
                  );
                  const usageJson = await usageRes.json().catch(() => null);
                  if (usageRes.ok && usageJson?.success !== false) {
                    const usageData = Array.isArray(usageJson?.data)
                      ? usageJson.data
                      : [];
                    usageMap = new Map<string, number>();
                    for (const u of usageData) {
                      if (!u || !u.item_id) continue;
                      const key = String(u.item_id);
                      const val =
                        typeof u.usage === "number"
                          ? u.usage
                          : Number(u.usage) || 0;
                      usageMap.set(key, val);
                    }
                  }
                }
              }
            } catch (e) {
              console.error(
                "Gagal memuat forecasting usage (rata-rata penjualan minggu lalu) untuk outlet",
                outletId,
                e
              );
            }

            return {
              outletId: String(outletId),
              outletName,
              items: itemsData,
              opnameItems: Array.isArray(latestOpname?.items) ? latestOpname.items : [],
              totalOutletActive: totalActive,
              usageMap,
              opnameDate: latestOpname?.opname_date || null,
            };
          } catch (err) {
            console.error(`Error fetching forecast for outlet ${outletId}`, err);
            return null;
          }
        });

        const allResults = await Promise.all(promises);
        const results = allResults.filter((r): r is NonNullable<typeof r> => r !== null);

        // Auto-Filter: Jika pertama kali load, hanya pilih outlet yang ADA data itemnya.
        if (!autoFilteredSinceMount.current && results.length > 0) {
          const nonEmptyResults = results.filter(r => r.items && r.items.length > 0);

          // Jika ada outlet kosong (artinya hasil filter < hasil total)
          if (nonEmptyResults.length < results.length) {
            const validIds = nonEmptyResults.map(r => r.outletId);
            // Update selected IDs -> akan mentrigger useEffect ini lagi dengan list baru
            setSelectedOutletIds(validIds);

            // Set forecast data SEMENTARA agar user langsung lihat data valid
            // (walaupun nanti useEffect jalan lagi, UX lebih responsif)
            if (nonEmptyResults.length > 0) {
              setTotalOutletActive(nonEmptyResults[0].totalOutletActive);
              setForecastOutlets(nonEmptyResults);
            } else {
              setForecastOutlets([]);
            }
            autoFilteredSinceMount.current = true;
            return; // Stop here, let the next effect run
          }
          autoFilteredSinceMount.current = true;
        }

        if (results.length > 0) {
          const first = results[0];
          setTotalOutletActive(first.totalOutletActive);
          setForecastOutlets(results);
        } else {
          setTotalOutletActive(null);
          setForecastOutlets([]);
        }
      } catch (err: any) {
        console.error("Gagal memuat data forecasting:", err);
        setForecastError(String(err?.message || err));
        setForecastOutlets([]);
      } finally {
        setForecastLoading(false);
      }
    };

    fetchForecasting();
  }, [selectedOutletIds, startDate, endDate, selectedOpnameId]);

  const recommendationRows = (() => {
    const rows: any[] = [];

    for (const out of forecastOutlets) {
      // Jika outlet belum punya satupun data bahan baku gudang,
      // tetap tampilkan 1 baris informasi agar outlet tetap kelihatan di tabel.
      if (!out.items || out.items.length === 0) {
        rows.push({
          _outletId: out.outletId,
          _outletName: out.outletName,
          _isFirstForOutlet: true,
          _isEmptyRow: true,
          _opnameDate: out.opnameDate,
          item_name: "(Belum ada data stock opname bahan baku minggu ini)",
          unit_name: "",
          _usage: 0,
          _sisaOpname: 0,
          _countedStock: 0,
          _selisih: 0,
          _rekomendasi: 0,
        });
        continue;
      }

      out.items.forEach((wi: any, idx: number) => {
        const itemId = String(wi.item_id || "");
        const usageFromMap = out.usageMap?.get(itemId);
        const usageFallback =
          typeof wi.usage_per_kg === "number"
            ? wi.usage_per_kg
            : Number(wi.usage_per_kg) || 0;
        const usage =
          usageFromMap !== undefined && usageFromMap !== null
            ? usageFromMap
            : usageFallback;

        // X1 = Stok Sistem
        const x1 = Math.max(0, (Number(wi.stok_awal) || 0) - (Number(wi.damaged_qty) || 0) - usage);

        // X2 = Stok Fisik
        const x2 = Math.max(0, Number(wi.actual_opname_qty) || 0);

        // Selisih = X1 - X2
        const selisih = x1 - x2;

        // Perhitungan rekomendasi
        const rawRekom = usage * multiplier - x1;
        const rekom = rawRekom > 0 ? rawRekom : 0;

        rows.push({
          ...wi,
          _outletId: out.outletId,
          _outletName: out.outletName,
          _isFirstForOutlet: idx === 0,
          _opnameDate: out.opnameDate,
          _usage: usage,
          _stok_awal: Number(wi.stok_awal) || 0,
          _terpakai: Number(wi.usage_qty) || 0,
          _damaged_qty: Number(wi.damaged_qty) || 0,
          _sisaOpname: x1,
          _countedStock: x2,
          _selisih: selisih,
          _rekomendasi: rekom,
        });
      });
    }

    return rows;
  })();

  // Filter rekomendasi berdasarkan search (outlet atau nama bahan baku)
  const filteredRecommendationRows = useMemo(() => {
    const q = recommendationSearch.trim().toLowerCase();
    if (!q) return recommendationRows;

    return recommendationRows.filter((row: any) => {
      const outletName = (row._outletName || "").toString().toLowerCase();
      const itemName = (row.item_name || "").toString().toLowerCase();
      return outletName.includes(q) || itemName.includes(q);
    });
  }, [recommendationSearch, recommendationRows]);

  // Data untuk chart Total Beban Gudang:
  // value = total rekomendasi kirim (∑ rekomendasi semua outlet) per bahan baku.
  const totalBebanGudangData = useMemo(() => {
    const agg = new Map<string, number>();
    for (const row of filteredRecommendationRows) {
      const name = row.item_name || "(Tanpa nama)";
      const val = typeof row._rekomendasi === "number"
        ? row._rekomendasi
        : Number(row._rekomendasi) || 0;
      if (!val) continue;
      agg.set(name, (agg.get(name) || 0) + val);
    }

    const arr = Array.from(agg.entries()).map(([name, value]) => ({ name, value }));

    // Urutkan dari beban terbesar dan batasi beberapa teratas untuk visual yang rapi.
    arr.sort((a, b) => b.value - a.value);
    return arr.slice(0, 10);
  }, [filteredRecommendationRows]);

  // Logic untuk Slide/Pagination per Outlet
  const visibleOutlets = useMemo(() => {
    const ids = new Set<string>();
    const list: { id: string; name: string }[] = [];
    filteredRecommendationRows.forEach((r: any) => {
      if (!ids.has(r._outletId)) {
        ids.add(r._outletId);
        list.push({ id: r._outletId, name: r._outletName });
      }
    });
    return list;
  }, [filteredRecommendationRows]);

  // Reset index jika list outlet berubah (misal ganti filter atau search)
  useEffect(() => {
    setActiveOutletIdx(0);
  }, [visibleOutlets.length]);

  const visibleTableRows = useMemo(() => {
    if (visibleOutlets.length === 0) return [];
    const safeIdx = activeOutletIdx >= visibleOutlets.length ? 0 : activeOutletIdx;
    const targetId = visibleOutlets[safeIdx].id;
    return filteredRecommendationRows.filter((r: any) => r._outletId === targetId);
  }, [filteredRecommendationRows, visibleOutlets, activeOutletIdx]);

  const hasBebanGudang = totalBebanGudangData.length > 0;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-full mx-auto px-4 py-6 space-y-4">
        {/* Judul halaman */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex flex-col gap-0.5">
            <h1 className="text-xl font-semibold text-gray-900">Forecast Outlet</h1>
          </div>
        </div>

        {/* Panel ringkasan */}
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {/* Total Outlet Aktif */}
          <div 
            onClick={() => setShowCategoryModal(true)}
            className="flex items-stretch gap-3 border border-gray-100 rounded-lg px-3 py-3 sm:px-4 sm:py-4 bg-white cursor-pointer hover:bg-gray-50 transition-colors shadow-sm hover:shadow"
          >
            <div className="flex-1 flex flex-col justify-between min-w-0 pointer-events-none">
              <p className="text-xs font-medium text-gray-500 tracking-wide">
                Total Outlet Aktif
              </p>
              <p className="mt-2 text-2xl font-bold text-gray-900">
                {totalOutletActive !== null ? totalOutletActive : "-"}
              </p>
            </div>
            <div className="hidden sm:flex items-center justify-center">
              <div className="h-10 w-10 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-500 text-lg">
                <svg aria-hidden="true"
                  xmlns="http://www.w3.org/2000/svg"
                  width="32"
                  height="32"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#000000"
                  strokeWidth="1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3 21l18 0" />
                  <path d="M3 7v1a3 3 0 0 0 6 0v-1m0 1a3 3 0 0 0 6 0v-1m0 1a3 3 0 0 0 6 0v-1h-18l2 -4h14l2 4" />
                  <path d="M5 21l0 -10.15" />
                  <path d="M19 21l0 -10.15" />
                  <path d="M9 21v-4a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v4" />
                </svg>
              </div>
            </div>
          </div>

          {/* Multiplier Factor (compact card - non-lg) */}
          <div className="flex flex-col justify-between border border-emerald-100 rounded-lg px-3 py-3 sm:px-4 sm:py-4 bg-emerald-50 lg:hidden sticky top-[48px] sm:top-[64px] z-30 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-emerald-900">
                Multiplier Factor
              </span>
              <span className="text-lg font-bold text-emerald-700">
                {multiplier.toFixed(1)}x
              </span>
            </div>
            <div className="mt-3">
              <input
                type="range"
                min={1}
                max={3}
                step={0.1}
                value={multiplier}
                onChange={(e) => setMultiplier(parseFloat(e.target.value))}
                className="w-full h-2 bg-emerald-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
              />
              <div className="flex justify-between text-[10px] text-emerald-700 mt-1">
                <span>1.0x</span>
                <span>3.0x</span>
              </div>
            </div>
          </div>

          {/* Total Beban Gudang (compact summary - non-lg) */}
          <div className="col-span-2 lg:hidden flex flex-col border border-gray-100 rounded-lg px-3 py-3 sm:px-4 sm:py-4 bg-white">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs sm:text-sm font-semibold text-gray-900">
                Total Beban Gudang
              </h3>
            </div>
            <div className="w-full h-32 flex items-center justify-center">
              <TotalBebanGudangChart data={totalBebanGudangData} />
            </div>
          </div>

        </div>

        {/* Rekomendasi Pengiriman Per Outlet */}
        <div className="flex flex-col lg:flex-row gap-4 items-start">
          <div className="flex-1 min-w-0 bg-white border border-gray-200 rounded-xl shadow-sm overflow-visible">
            <div className="sticky top-[48px] sm:top-[64px] z-40 bg-white rounded-t-xl flex flex-col lg:flex-row lg:items-center lg:justify-between px-4 py-2 border-b border-gray-100 gap-3 lg:gap-4 shadow-[0_2px_4px_-1px_rgba(0,0,0,0.05)]">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 flex-1">
                <h2 className="text-sm sm:text-base font-semibold text-gray-900">
                  Rekomendasi Pengiriman Per Outlet
                </h2>
                <div className="w-full sm:w-64 relative">
                  <input
                    type="text"
                    value={recommendationSearch}
                    onChange={(e) => setRecommendationSearch(e.target.value)}
                    placeholder="Cari outlet / bahan baku..."
                    className="w-full pl-3 pr-3 py-1.5 border border-gray-300 rounded-md text-xs sm:text-sm text-gray-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Filter Tanggal, Bulan, Tahun */}
              <div className="flex flex-wrap items-center gap-2 bg-gray-50 border border-gray-100 rounded-lg p-1.5">
                <div className="flex items-center gap-1">
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="text-[11px] font-semibold bg-white border border-gray-300 rounded px-1.5 py-1 text-gray-700 outline-none focus:ring-1 focus:ring-emerald-500"
                  >
                    {months.map(m => (
                      <option key={m.value} value={m.value}>{m.name}</option>
                    ))}
                  </select>
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    className="text-[11px] font-semibold bg-white border border-gray-300 rounded px-1.5 py-1 text-gray-700 outline-none focus:ring-1 focus:ring-emerald-500"
                  >
                    {years.map(y => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
                <div className="h-4 w-px bg-gray-300 mx-1 hidden sm:block" />
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="text-[10px] bg-white border border-gray-300 rounded px-1 py-0.5 text-gray-600 outline-none"
                  />
                  <span className="text-[10px] text-gray-400">-</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="text-[10px] bg-white border border-gray-300 rounded px-1 py-0.5 text-gray-600 outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                {visibleOutlets.length > 1 && (
                  <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-lg p-1 mr-2">
                    <button
                      type="button"
                      disabled={activeOutletIdx === 0}
                      onClick={() => setActiveOutletIdx(prev => prev - 1)}
                      className="p-1 hover:bg-white hover:shadow-sm rounded transition-all disabled:opacity-30 disabled:cursor-not-allowed text-gray-600"
                      title="Outlet Sebelumnya"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                    </button>
                    <div className="px-2 py-0.5 text-[10px] font-bold text-gray-700 whitespace-nowrap bg-white rounded border border-gray-100 min-w-[60px] text-center shadow-inner">
                      Outlet {activeOutletIdx + 1} / {visibleOutlets.length}
                    </div>
                    <button
                      type="button"
                      disabled={activeOutletIdx >= visibleOutlets.length - 1}
                      onClick={() => setActiveOutletIdx(prev => prev + 1)}
                      className="p-1 hover:bg-white hover:shadow-sm rounded transition-all disabled:opacity-30 disabled:cursor-not-allowed text-gray-600"
                      title="Outlet Selanjutnya"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                    </button>
                  </div>
                )}
                <div className="relative z-30">
                  <button
                    type="button"
                    onClick={() => setShowExportMenu((prev) => !prev)}
                    className="inline-flex items-center justify-center px-3 sm:px-4 py-2 rounded-md border border-gray-300 text-[11px] sm:text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50"
                  >
                    Export
                  </button>
                  {showExportMenu && (
                    <div className="absolute left-0 mt-2 w-56 bg-white border border-gray-200 rounded-lg shadow-xl z-50 py-1 text-xs">
                      <button
                        type="button"
                        className="w-full text-left text-black px-3 py-2 hover:bg-gray-50"
                        onClick={() => {
                          setShowExportMenu(false);
                          // Buka modal khusus untuk memilih outlet mana saja
                          // yang akan di-export (tidak tergantung filter tabel).
                          setPerOutletExportIds([]);
                          setPerOutletExportSearch("");
                          setShowPerOutletExportModal(true);
                        }}
                      >
                        Per Outlet
                      </button>
                      <button
                        type="button"
                        className="w-full text-left text-black px-3 py-2 hover:bg-gray-50"
                        onClick={() => {
                          setShowExportMenu(false);
                          setConfirmAllOutletExport(true);
                        }}
                      >
                        Seluruh Outlet
                      </button>
                      <button
                        type="button"
                        className="w-full text-left px-3 text-black py-2 hover:bg-gray-50"
                        onClick={() => {
                          setShowExportMenu(false);
                          setConfirmTotalBahanExport(true);
                        }}
                      >
                        Total Bahan Baku Minggu Ini
                      </button>
                    </div>
                  )}
                </div>

                <div className="relative" ref={outletFilterRef}>
                  <button
                    type="button"
                    onClick={() => setShowOutletFilter((prev) => !prev)}
                    className="inline-flex items-center justify-center px-3 sm:px-4 py-2 rounded-md border border-gray-300 text-[11px] sm:text-xs font-semibold text-gray-700 bg-stone-50 hover:bg-stone-100"
                  >
                    Filter Outlet
                    {selectedOutletIds.length > 0 && (
                      <span className="ml-2 inline-flex items-center justify-center px-1.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px]">
                        {selectedOutletIds.length}
                      </span>
                    )}
                  </button>

                  {showOutletFilter && (
                    <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white border border-gray-200 rounded-lg shadow-xl z-40 p-3 space-y-2">
                      <div className="text-xs font-semibold text-gray-800 mb-1">
                        Pilih Outlet
                      </div>
                      <div className="relative">
                        {/* Checkbox pilih semua di dalam search bar */}
                        <input
                          type="checkbox"
                          className="h-3.5 w-3.5 rounded border-gray-300 text-emerald-500 focus:ring-emerald-500 absolute left-2 top-1/2 -translate-y-1/2"
                          checked={
                            outletList.length > 0 &&
                            outletList.every((o: any) => selectedOutletIds.includes(String(o.id)))
                          }
                          onChange={(e) => {
                            if (e.target.checked) {
                              const allIds = outletList.map((o: any) => String(o.id));
                              setSelectedOutletIds(allIds);
                            } else {
                              setSelectedOutletIds([]);
                            }
                          }}
                        />
                        <input
                          type="text"
                          value={outletSearch}
                          onChange={(e) => setOutletSearch(e.target.value)}
                          className="w-full pl-8 pr-3 py-2 border rounded-md text-xs sm:text-sm text-gray-800"
                          placeholder="Cari outlet..."
                        />
                      </div>

                      <div className="border rounded-md max-h-64 overflow-auto mt-2">
                        {outletLoading ? (
                          <div className="px-3 py-3 text-[11px] text-gray-500 text-center">
                            Memuat daftar outlet...
                          </div>
                        ) : outletList.length === 0 ? (
                          <div className="px-3 py-3 text-[11px] text-gray-500 text-center">
                            Tidak ada data outlet.
                          </div>
                        ) : (() => {
                          const q = outletSearch.trim().toLowerCase();
                          const filtered = q
                            ? outletList.filter((o: any) => {
                              const name = (o.name || "").toString().toLowerCase();
                              const code = (o.code || o.outlet_code || "").toString().toLowerCase();
                              return name.includes(q) || code.includes(q);
                            })
                            : outletList;

                          if (filtered.length === 0) {
                            return (
                              <div className="px-3 py-3 text-[11px] text-gray-500 text-center">
                                Tidak ada outlet yang cocok dengan filter.
                              </div>
                            );
                          }

                          return (
                            <ul className="divide-y divide-gray-100">
                              {filtered.map((o: any) => {
                                const id = String(o.id);
                                const checked = selectedOutletIds.includes(id);
                                return (
                                  <li
                                    key={id}
                                    className="px-3 py-2 text-[11px] sm:text-xs flex items-center justify-between gap-2 cursor-pointer hover:bg-gray-50"
                                    onClick={() => {
                                      toggleOutletSelection(id);
                                    }}
                                  >
                                    <div className="flex items-center gap-2 flex-1 min-w-0">
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onClick={(e) => e.stopPropagation()} // KRUSIAL
                                        onChange={() => toggleOutletSelection(id)}
                                        className="h-3.5 w-3.5 rounded border-gray-300 text-emerald-500 focus:ring-emerald-500 flex-shrink-0"
                                      />
                                      <div className="flex-1 min-w-0">
                                        <div className="font-medium text-gray-800 truncate">
                                          {o.name || "(Tanpa nama)"}
                                        </div>
                                        <div className="text-[10px] text-gray-500 truncate">
                                          Kode: {o.code || o.outlet_code || "-"}
                                        </div>
                                      </div>
                                    </div>
                                  </li>
                                );
                              })}
                            </ul>
                          );
                        })()}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div
              className="overflow-visible relative z-0"
              data-shortcut-scroll="true"
            >
              <table className="min-w-full text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="bg-gray-50 text-gray-500 text-xs">
                    <th className="sticky top-[260px] lg:top-[148px] z-30 bg-gray-50 px-2 py-3 text-left font-semibold w-32 min-w-[120px] shadow-[0_1px_0_0_rgba(0,0,0,0.05)]">
                      Nama Outlet
                    </th>
                    <th className="sticky top-[260px] lg:top-[148px] z-30 bg-gray-50 px-2 py-3 text-left font-semibold w-32 min-w-[120px] shadow-[0_1px_0_0_rgba(0,0,0,0.05)]">
                      Bahan Baku
                    </th>
                    <th className="sticky top-[260px] lg:top-[148px] z-30 bg-gray-50 px-2 py-3 text-center font-semibold w-12 min-w-[50px] shadow-[0_1px_0_0_rgba(0,0,0,0.05)]">
                      Satuan
                    </th>
                    <th className="sticky top-[260px] lg:top-[148px] z-30 bg-gray-50 px-2 py-3 text-center font-semibold w-20 min-w-[80px] shadow-[0_1px_0_0_rgba(0,0,0,0.05)]">
                      Stok Awal
                      <br />
                      <span className="text-[10px] font-normal italic">({formatDateID(startDate)})</span>
                    </th>
                    <th className="sticky top-[260px] lg:top-[148px] z-30 bg-gray-50 px-2 py-3 text-center font-semibold w-20 min-w-[80px] shadow-[0_1px_0_0_rgba(0,0,0,0.05)]">
                      Waste
                      <br />
                      <span className="text-[10px] font-normal">Rusak/Tumpah</span>
                    </th>
                    <th className="sticky top-[260px] lg:top-[148px] z-30 bg-gray-50 px-2 py-3 text-center font-semibold w-20 min-w-[80px] shadow-[0_1px_0_0_rgba(0,0,0,0.05)]">
                      Penggunaan Mingguan
                      <br />
                      <span className="text-[10px] font-normal italic">({selectedMonth}/{selectedYear})</span>
                    </th>
                    <th className="sticky top-[260px] lg:top-[148px] z-30 bg-gray-50 px-2 py-3 text-center font-semibold w-20 min-w-[80px] shadow-[0_1px_0_0_rgba(0,0,0,0.05)]">
                      X1
                      <br />
                      <span className="text-[10px] font-normal italic">(Sisa Bahan Baku by System)</span>
                      <br />
                      <span className="text-[9px] text-gray-400 italic">({formatDateID(endDate)})</span>
                    </th>
                    <th className="sticky top-[260px] lg:top-[148px] z-30 bg-gray-50 px-2 py-3 text-center font-semibold w-36 min-w-[140px] shadow-[0_1px_0_0_rgba(0,0,0,0.05)]">
                      <div className="flex flex-col gap-1 items-center">
                        <span>
                          X2
                          <br />
                          <span className="text-[10px] font-normal">(Stok Opname)</span>
                        </span>
                        
                        {/* Filter List SO */}
                        <div className="mt-1 w-full max-w-[130px]">
                          {selectedOutletIds.length === 1 ? (
                            <select
                              value={selectedOpnameId}
                              onChange={(e) => setSelectedOpnameId(e.target.value)}
                              className="w-full text-[9px] px-1 py-1 border border-gray-300 rounded text-gray-700 bg-white"
                            >
                              <option value="">-- Terbaru --</option>
                              {soHistory.map((h: any) => {
                                const labelDate = h.opname_date || h.created_at;
                                const dateStr = new Date(labelDate).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' });
                                return (
                                  <option key={h.id} value={h.id}>
                                    {dateStr}
                                  </option>
                                );
                              })}
                            </select>
                          ) : (
                            <span className="text-[9px] text-gray-400 italic">
                              (Pilih 1 outlet utk filter history)
                            </span>
                          )}
                        </div>
                      </div>
                    </th>
                    <th className="sticky top-[260px] lg:top-[148px] z-30 bg-gray-50 px-2 py-3 text-center font-semibold w-16 min-w-[70px] shadow-[0_1px_0_0_rgba(0,0,0,0.05)]">
                      Selisih
                    </th>
                    <th className="sticky top-[260px] lg:top-[148px] z-30 bg-gray-50 px-2 py-3 text-center font-semibold text-emerald-600 w-20 min-w-[80px] shadow-[0_1px_0_0_rgba(0,0,0,0.05)]">
                      Rekomendasi
                      <br />
                      Kirim
                      <br />
                      <span className="text-[10px] font-normal">(Penggunaan Mingguan x Multiplier Factor - X1)</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {forecastLoading ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-4 text-center text-gray-500 text-xs sm:text-sm"
                      >
                        Menghitung rekomendasi pengiriman...
                      </td>
                    </tr>
                  ) : forecastError ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-4 text-center text-red-600 text-xs sm:text-sm"
                      >
                        {forecastError}
                      </td>
                    </tr>
                  ) : visibleTableRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-4 text-center text-gray-500 text-xs sm:text-sm"
                      >
                        Belum ada data bahan baku gudang.
                      </td>
                    </tr>
                  ) : (
                    visibleTableRows.map((row: any, idx: number) => (
                      <tr
                        key={`${row._outletId || "-"}-${row.item_id || row.warehouse_item_id || idx}`}
                        className="hover:bg-gray-50/60"
                      >
                        <td className="px-2 py-2 align-top w-32 min-w-[120px]">
                          <div className="flex items-start gap-2">
                            {row._isFirstForOutlet && (
                              <div className="w-0.5 h-10 bg-emerald-400 rounded-full shrink-0" />
                            )}
                            <div>
                              <p className="text-xs font-semibold text-gray-900 break-words">
                                {row._isFirstForOutlet
                                  ? row._outletName || "(Tanpa name)"
                                  : ""}
                              </p>
                              {row._isFirstForOutlet && row._opnameDate && (
                                <p className="text-[10px] text-gray-500 mt-0.5">
                                  Tgl SO: {formatDateID(row._opnameDate)}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        {row._isEmptyRow ? (
                          <td
                            colSpan={6}
                            className="px-2 py-3 align-middle text-center text-gray-400 italic text-xs bg-gray-50/30"
                          >
                            (Belum ada data SO minggu ini)
                          </td>
                        ) : (
                          <>
                            <td className="px-2 py-2 align-top w-32 min-w-[120px]">
                              <div className="space-y-1">
                                <p className="text-xs text-gray-800 break-words">
                                  {row.item_name || "(Tanpa nama)"}
                                </p>
                              </div>
                            </td>
                            <td className="px-2 py-2 align-top text-center w-12 min-w-[50px]">
                              <div className="space-y-1 text-gray-800 text-xs">
                                <p>{row.unit_name || ""}</p>
                              </div>
                            </td>
                            <td className="px-2 py-2 align-top text-center w-20 min-w-[80px]">
                              <div className="space-y-1 text-gray-800 text-xs font-medium">
                                <p>{(Number(row._stok_awal) || 0).toLocaleString("id-ID", { maximumFractionDigits: 2 })}</p>
                              </div>
                            </td>
                            <td className="px-2 py-2 align-top text-center w-20 min-w-[80px]">
                              <div className="space-y-1 text-red-600 text-xs font-medium">
                                <p>{(Number(row._damaged_qty) || 0) > 0 ? `${(Number(row._damaged_qty) || 0).toLocaleString("id-ID", { maximumFractionDigits: 2 })}` : "0"}</p>
                                {/* <p>{(Number(row._damaged_qty) || 0) > 0 ? `-${(Number(row._damaged_qty) || 0).toLocaleString("id-ID", { maximumFractionDigits: 2 })}` : "0"}</p> */}
                              </div>
                            </td>
                            <td className="px-2 py-2 align-top text-center w-20 min-w-[80px]">
                              <div className="space-y-1 text-gray-800 text-xs">
                                <p>{(Number(row._usage) || 0).toLocaleString("id-ID", { maximumFractionDigits: 2 })}</p>
                              </div>
                            </td>
                            <td className="px-2 py-2 align-top text-center w-20 min-w-[80px]">
                              <div className="space-y-1 text-blue-700 text-xs font-bold">
                                <p>{(Number(row._sisaOpname) || 0).toLocaleString("id-ID", { maximumFractionDigits: 2 })}</p>
                              </div>
                            </td>
                            <td className="px-2 py-2 align-top text-center w-36 min-w-[140px]">
                              <div className="space-y-1 text-amber-600 font-bold text-xs">
                                <p>{(Number(row._countedStock) || 0).toLocaleString("id-ID", { maximumFractionDigits: 2 })}</p>
                                {row._opnameDate && (
                                  <p className="text-[9px] text-gray-400 font-normal">
                                    {formatDateID(row._opnameDate)}
                                  </p>
                                )}
                              </div>
                            </td>
                            <td className="px-2 py-2 align-top text-center w-16 min-w-[70px]">
                              <div className={clsx(
                                "text-xs font-bold",
                                row._selisih === 0 ? "text-green-600" : row._selisih > 0 ? "text-red-600" : "text-amber-600"
                              )}>
                                {row._selisih > 0 ? "+" : ""}{(Number(row._selisih) || 0).toLocaleString("id-ID", { maximumFractionDigits: 2 })}
                              </div>
                            </td>
                            <td className="px-2 py-2 align-top text-center w-20 min-w-[80px]">
                              <div className="space-y-1 text-emerald-600 font-semibold text-xs">
                                <p>{(Number(row._rekomendasi) || 0).toLocaleString("id-ID", { maximumFractionDigits: 2 })}</p>
                              </div>
                            </td>
                          </>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Panel Multiplier Factor & Total Beban Gudang (KANAN, hanya lg+) */}
          <div className="hidden lg:flex w-72 xl:w-80 flex-col gap-4 shrink-0 sticky top-[64px] z-30 self-start">
            <div className="bg-emerald-100 border border-emerald-200 rounded-xl px-4 py-4 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-emerald-900">
                  Multiplier Factor
                </span>
                <span className="text-lg font-bold text-emerald-700">
                  {multiplier.toFixed(1)}x
                </span>
              </div>

              <input
                type="range"
                min={1}
                max={3}
                step={0.1}
                value={multiplier}
                onChange={(e) => setMultiplier(parseFloat(e.target.value))}
                className="w-full h-2 bg-emerald-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
              />

              <div className="flex justify-between text-xs text-emerald-700">
                <span>Konservatif (1.0x)</span>
                <span>Agresif (3.0x)</span>
              </div>
            </div>

            {/* Panel Total Beban Gudang */}
            <div
              className={clsx(
                "bg-white border border-gray-200 rounded-xl shadow-sm p-4 flex flex-col gap-3 transition-all",
                hasBebanGudang ? "min-h-[260px]" : "min-h-[120px]"
              )}
            >
              <h3 className="text-sm font-semibold text-gray-900">
                Total Beban Gudang
              </h3>

              {/* Chart beban gudang berbasis total rekomendasi kirim semua outlet */}
              <div className="flex items-center justify-center text-gray-400 text-xs rounded-lg flex-1">
                <TotalBebanGudangChart data={totalBebanGudangData} />
              </div>
            </div>
          </div>
        </div>
      </div>
      {
        confirmAllOutletExport && (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40">
            <div className="bg-white rounded-lg shadow-lg p-4 sm:p-5 max-w-sm w-full mx-4">
              <h3 className="text-sm sm:text-base font-semibold text-gray-900 mb-2">
                Export Semua Outlet
              </h3>
              <p className="text-xs sm:text-sm text-gray-700 mb-4">
                Apakah Anda yakin ingin melakukan eksport?
              </p>
              <div className="flex justify-end gap-2 text-xs sm:text-sm">
                <button
                  type="button"
                  className="px-3 py-1.5 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100"
                  onClick={() => setConfirmAllOutletExport(false)}
                >
                  Batal
                </button>
                <button
                  type="button"
                  className="px-3 py-1.5 rounded-md bg-indigo-600 text-white font-semibold hover:bg-indigo-700"
                  onClick={handleExportAllOutlet}
                >
                  Iya, Export
                </button>
              </div>
            </div>
          </div>
        )
      }

      {
        confirmTotalBahanExport && (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40">
            <div className="bg-white rounded-lg shadow-lg p-4 sm:p-5 max-w-sm w-full mx-4">
              <h3 className="text-sm sm:text-base font-semibold text-gray-900 mb-2">
                Export Total Bahan Baku Minggu Ini
              </h3>
              <p className="text-xs sm:text-sm text-gray-700 mb-4">
                Apakah Anda yakin ingin melakukan eksport?
              </p>
              <div className="flex justify-end gap-2 text-xs sm:text-sm">
                <button
                  type="button"
                  className="px-3 py-1.5 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100"
                  onClick={() => setConfirmTotalBahanExport(false)}
                >
                  Batal
                </button>
                <button
                  type="button"
                  className="px-3 py-1.5 rounded-md bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                  onClick={() => {
                    handleExportTotalBahan();
                    setConfirmTotalBahanExport(false);
                  }}
                >
                  Iya, Export
                </button>
              </div>
            </div>
          </div>
        )
      }

      {
        showPerOutletExportModal && (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40">
            <div className="bg-white rounded-lg shadow-lg p-4 sm:p-5 max-w-md w-full mx-4">
              <h3 className="text-sm sm:text-base font-semibold text-gray-900 mb-2">
                Pilih Outlet untuk Export
              </h3>
              <div className="mb-2">
                <input
                  type="text"
                  value={perOutletExportSearch}
                  onChange={(e) => setPerOutletExportSearch(e.target.value)}
                  className="w-full px-3 py-2 border rounded-md text-xs sm:text-sm text-gray-800"
                  placeholder="Cari outlet..."
                />
              </div>
              <div className="border rounded-md max-h-64 overflow-auto mb-4">
                {outletList.length === 0 ? (
                  <div className="px-3 py-3 text-[11px] text-gray-500 text-center">
                    Tidak ada data outlet.
                  </div>
                ) : (() => {
                  const q = perOutletExportSearch.trim().toLowerCase();
                  const filtered = q
                    ? outletList.filter((o: any) => {
                      const name = (o.name || "").toString().toLowerCase();
                      const code = (o.code || o.outlet_code || "").toString().toLowerCase();
                      return name.includes(q) || code.includes(q);
                    })
                    : outletList;

                  if (filtered.length === 0) {
                    return (
                      <div className="px-3 py-3 text-[11px] text-gray-500 text-center">
                        Tidak ada outlet yang cocok dengan pencarian.
                      </div>
                    );
                  }

                  return (
                    <ul className="divide-y divide-gray-100">
                      {filtered.map((o: any) => {
                        const id = String(o.id);
                        const checked = perOutletExportIds.includes(id);
                        return (
                          <li
                            key={id}
                            className="px-3 py-2 text-[11px] sm:text-xs flex items-center justify-between gap-2 hover:bg-gray-50"
                          >
                            <label className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  setPerOutletExportIds((prev) =>
                                    prev.includes(id)
                                      ? prev.filter((v) => v !== id)
                                      : [...prev, id]
                                  );
                                }}
                                className="h-3.5 w-3.5 rounded border-gray-300 text-emerald-500 focus:ring-emerald-500 flex-shrink-0"
                              />
                              <div className="flex-1 min-w-0">
                                <div className="font-medium text-gray-800 truncate">
                                  {o.name || "(Tanpa nama)"}
                                </div>
                                <div className="text-[10px] text-gray-500 truncate">
                                  Kode: {o.code || o.outlet_code || "-"}
                                </div>
                              </div>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  );
                })()}
              </div>
              <div className="flex justify-end gap-2 text-xs sm:text-sm">
                <button
                  type="button"
                  className="px-3 py-1.5 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100"
                  onClick={() => {
                    setShowPerOutletExportModal(false);
                    setPerOutletExportSearch("");
                  }}
                >
                  Batal
                </button>
                <button
                  type="button"
                  className="px-3 py-1.5 rounded-md bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                  onClick={async () => {
                    await handleExportPerOutlet(perOutletExportIds);
                    setShowPerOutletExportModal(false);
                  }}
                >
                  Export
                </button>
              </div>
            </div>
          </div>
        )
      }

      {/* Modal Kategori Outlet */}
      {showCategoryModal && (
        <>
          <div className="fixed inset-0 z-50 bg-black/30" onClick={() => setShowCategoryModal(false)} />
          <div className="fixed z-50 inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-2xl w-[90%]">
            <div className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                <h3 className="text-lg font-semibold text-[#1d2430]">
                  Jumlah Outlet Berdasarkan Kategori
                </h3>
                <button
                  onClick={() => setShowCategoryModal(false)}
                  className="text-[#7a8190] hover:text-[#1d2430]"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>

              <div className="p-6">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="bg-[#f8fafc]">
                        <th className="border border-[#e6eef7] px-4 py-3 text-left text-sm font-medium text-[#1d2430]">NO.</th>
                        <th className="border border-[#e6eef7] px-4 py-3 text-left text-sm font-medium text-[#1d2430]">KATEGORI</th>
                        <th className="border border-[#e6eef7] px-4 py-3 text-left text-sm font-medium text-[#1d2430]">TERDAFTAR</th>
                      </tr>
                    </thead>
                    {(() => {
                      const getIds = (o: any) => {
                         const raw = o.category_ids || o.categoryIds || [];
                         return Array.isArray(raw) ? raw.map(String) : [];
                      };
                      
                      const uncategorizedCount = outletList.filter((o) => getIds(o).length === 0).length;
                      
                      const categoryStats = outletCategories.map((c) => ({
                        name: c.name,
                        count: outletList.filter((o) => getIds(o).includes(String(c.id))).length,
                      }));
                      
                      let index = 1;

                      return (
                        <tbody>
                          {uncategorizedCount > 0 && (
                            <tr className="hover:bg-[#f8fafc]">
                              <td className="border border-[#e6eef7] px-4 py-3 text-sm text-[#1d2430]">{index++}</td>
                              <td className="border border-[#e6eef7] px-4 py-3 text-sm text-[#1d2430]">BELUM DIKETAHUI</td>
                              <td className="border border-[#e6eef7] px-4 py-3 text-sm font-semibold text-[#1d2430]">
                                {uncategorizedCount}
                              </td>
                            </tr>
                          )}
                          {categoryStats.map((stat) => (
                            <tr key={stat.name} className="hover:bg-[#f8fafc]">
                              <td className="border border-[#e6eef7] px-4 py-3 text-sm text-[#1d2430]">{index++}</td>
                              <td className="border border-[#e6eef7] px-4 py-3 text-sm text-[#1d2430]">{stat.name}</td>
                              <td className="border border-[#e6eef7] px-4 py-3 text-sm font-semibold text-[#1d2430]">
                                {stat.count}
                              </td>
                            </tr>
                          ))}
                          {categoryStats.length === 0 && uncategorizedCount === 0 && (
                            <tr className="hover:bg-[#f8fafc]">
                              <td colSpan={3} className="border border-[#e6eef7] px-4 py-3 text-sm text-center text-[#7a8190]">
                                Tidak ada data outlet
                              </td>
                            </tr>
                          )}
                          <tr className="bg-[#f8fafc] font-semibold">
                            <td colSpan={2} className="border border-[#e6eef7] px-4 py-3 text-sm text-[#1d2430] text-right uppercase">
                              Jumlah Total Outlet Terdaftar:
                            </td>
                            <td className="border border-[#e6eef7] px-4 py-3 text-sm text-[#1283e3] font-bold">
                              {outletList.length}
                            </td>
                          </tr>
                        </tbody>
                      );
                    })()}
                  </table>
                </div>

                <div className="flex justify-end mt-6">
                  <button
                    onClick={() => setShowCategoryModal(false)}
                    className="px-6 py-2 bg-[#1283e3] text-white rounded-lg hover:bg-[#0f6bb8] transition-colors"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div >
  );
}

