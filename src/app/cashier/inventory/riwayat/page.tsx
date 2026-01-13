"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import SaveOpnameProgressModal from "../../components/SaveOpnameProgressModal";

// Helper: generate SO date label (copied from inventory page implementation)
const generateSODate = (type: string): string => {
  const now = new Date();
  const currentDay = now.getDate();
  const currentMonth = now.getMonth() + 1; // 0-based to 1-based
  const currentYear = now.getFullYear();

  const monthNames = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
  ];

  const dayNames = [
    "Minggu",
    "Senin",
    "Selasa",
    "Rabu",
    "Kamis",
    "Jumat",
    "Sabtu",
  ];

  let targetDay: number;
  let targetDate: Date;

  if (type === "besar-rutin" || type === "besar-khusus") {
    // use last day of month
    const lastDay = new Date(currentYear, currentMonth, 0).getDate();
    targetDay = lastDay;
    targetDate = new Date(currentYear, currentMonth - 1, targetDay);
  } else {
    // default schedule: 5/11/17/23 -> pick nearest previous one
    const schedule = [5, 11, 17, 23];
    let chosen = schedule[0];
    for (let i = schedule.length - 1; i >= 0; i--) {
      if (currentDay >= schedule[i]) {
        chosen = schedule[i];
        break;
      }
    }
    targetDay = chosen;
    targetDate = new Date(currentYear, currentMonth - 1, targetDay);
  }

  const dayName = dayNames[targetDate.getDay()];
  const day = targetDate.getDate();
  const month = monthNames[targetDate.getMonth()];
  const year = targetDate.getFullYear();

  return `SO ${dayName} ${day} ${month} ${year}`;
};

export default function RiwayatPage() {
  const router = useRouter();
  const [stockOpnameHistory, setStockOpnameHistory] = useState<any[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [showRiwayatModal, setShowRiwayatModal] = useState(false);
  const [selectedHistoryItem, setSelectedHistoryItem] = useState<any>(null);
  const [showSaveSoModal, setShowSaveSoModal] = useState(false);
  const [saveSoStatus, setSaveSoStatus] = useState<
    "loading" | "success" | "error"
  >("loading");
  const [saveSoJenis, setSaveSoJenis] = useState<string>("");
  const [saveSoError, setSaveSoError] = useState<string | undefined>(undefined);
  const [filterMonth, setFilterMonth] = useState<string>("current");
  const [filterType, setFilterType] = useState<string>("all");

  const fetchStockOpnameHistory = async () => {
    setIsLoadingHistory(true);
    try {
      const res = await fetch("/api/stock-opname");
      const json = await res.json();

      if (res.ok && json.success && Array.isArray(json.data)) {
        const transformedData = json.data.map((item: any) => {
          // Map opname_type (old labels or normalized values) to local type
          const t = String(item.opname_type || "").toLowerCase();
          let type = "bahan";
          if (t === "bahan baku" || t === "bahan_baku") type = "bahan";
          else if (t === "peralatan") type = "alat";
          else if (t === "besar rutin" || t === "besar_rutin")
            type = "besar-rutin";
          else if (t === "besar khusus" || t === "besar_khusus")
            type = "besar-khusus";
          else type = t;

          // Untuk besar-rutin dan besar-khusus, pisahkan items menjadi bahan dan alat
          let rowsBahan: any[] = [];
          let rowsAlat: any[] = [];

          if (type === "besar-rutin" || type === "besar-khusus") {
            // Pisahkan berdasarkan item_category atau item_id
            // Asumsi: kita perlu memeriksa kategori item untuk membedakan bahan dan alat
            // Untuk sementara, kita akan menggunakan semua items dan biarkan frontend yang memisahkan
            const allRows =
              item.items?.map((it: any) => ({
                no: 1,
                name: it.item_name || "",
                stn: it.unit_name || "",
                qty: it.qty?.toString() || "",
                rusak: it.damaged?.toString() || "",
                keterangan: it.description || "",
                itemId: it.item_id,
                unitId: it.unit_id,
                item_category: it.item_category || "",
              })) || [];

            // Pisahkan berdasarkan kategori (asumsi: kategori mengandung "bahan" atau "alat")
            rowsBahan = allRows.filter(
              (r: any) =>
                r.item_category?.toLowerCase().includes("bahan") ||
                !r.item_category?.toLowerCase().includes("alat")
            );
            rowsAlat = allRows.filter(
              (r: any) =>
                r.item_category?.toLowerCase().includes("alat") ||
                r.item_category?.toLowerCase().includes("peralatan")
            );

            // Jika tidak ada kategori, bagi menjadi dua bagian
            if (
              rowsBahan.length === 0 &&
              rowsAlat.length === 0 &&
              allRows.length > 0
            ) {
              const mid = Math.ceil(allRows.length / 2);
              rowsBahan = allRows.slice(0, mid);
              rowsAlat = allRows.slice(mid);
            }
          }

          // Format periode (tanggal SO) hanya sebagai tanggal/bulan/tahun
          let periodeLabel = "";
          if (item.opname_date) {
            const d = new Date(item.opname_date);
            if (!isNaN(d.getTime())) {
              periodeLabel = d.toLocaleDateString("id-ID", {
                day: "2-digit",
                month: "long",
                year: "numeric",
              });
            } else {
              periodeLabel = String(item.opname_date);
            }
          }

          return {
            id: item.id,
            type: type,
            from: item.opname_date || "",
            to: item.opname_date || "",
            opname_date: item.opname_date,
            note: item.note || "",
            special_category_name: item.special_category_name || null,
            outlet_id: item.outlet_id,
            outlet_name: item.outlet_name,
            full_name: item.full_name || null,
            submittedAt: new Date(item.created_at).getTime(),
            submittedLabel: new Date(item.created_at).toLocaleDateString(
              "id-ID",
              {
                day: "2-digit",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              }
            ),
            periodeLabel,
            rows:
              type === "besar-rutin" || type === "besar-khusus"
                ? [] // Kosongkan rows utama, gunakan rowsBahan dan rowsAlat
                : item.items?.map((it: any) => ({
                    no: 1,
                    name: it.item_name || "",
                    stn: it.unit_name || "",
                    qty: it.qty?.toString() || "",
                    rusak: it.damaged?.toString() || "",
                    keterangan: it.description || "",
                    itemId: it.item_id,
                    unitId: it.unit_id,
                  })) || [],
            rowsBahan: rowsBahan,
            rowsAlat: rowsAlat,
            createdAt: item.created_at,
            updatedAt: item.updated_at,
          };
        });

        // Filter hanya data 2 bulan terakhir berdasarkan created_at
        const now = new Date();
        const twoMonthsAgo = new Date(
          now.getFullYear(),
          now.getMonth() - 2,
          now.getDate()
        );

        const filteredTransformedData = transformedData.filter((h: any) => {
          const created = h.createdAt ? new Date(h.createdAt) : null;
          if (!created || isNaN(created.getTime())) return false;
          return created >= twoMonthsAgo;
        });

        // Load Besar history from localStorage (if any)
        let besarHistory: any[] = [];
        try {
          const saved =
            typeof window !== "undefined"
              ? localStorage.getItem("stockOpnameHistory")
              : null;
          if (saved) {
            const parsed = JSON.parse(saved);
            besarHistory = Array.isArray(parsed)
              ? parsed.filter(
                  (h: any) =>
                    h.type === "besar" ||
                    h.type === "besar-rutin" ||
                    h.type === "besar-khusus"
                )
              : [];
          }
        } catch {}

        setStockOpnameHistory([...filteredTransformedData, ...besarHistory]);
      }
    } catch (error) {
      try {
        const saved =
          typeof window !== "undefined"
            ? localStorage.getItem("stockOpnameHistory")
            : null;
        if (saved) setStockOpnameHistory(JSON.parse(saved));
      } catch {}
    } finally {
      setIsLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchStockOpnameHistory();
  }, []);

  // Hitung data yang sudah difilter (2 bulan ini + filter bulan & tipe)
  const getFilteredAndGroupedHistory = () => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
    const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;

    const mapFilterTypeToLocal: Record<string, string | null> = {
      all: null,
      bahan_baku: "bahan",
      peralatan: "alat",
      besar_rutin: "besar-rutin",
      besar_khusus: "besar-khusus",
    };

    const targetType = mapFilterTypeToLocal[filterType] ?? null;

    const filtered = stockOpnameHistory
      .slice()
      .filter((h: any) => {
        // Filter tipe
        if (targetType && h.type !== targetType) return false;

        // Filter bulan (berdasarkan opname_date jika ada, fallback createdAt)
        const baseDateStr = h.opname_date || h.createdAt;
        if (!baseDateStr) return false;
        const d = new Date(baseDateStr);
        if (isNaN(d.getTime())) return false;
        const m = d.getMonth();
        const y = d.getFullYear();

        if (filterMonth === "current") {
          return m === currentMonth && y === currentYear;
        }
        if (filterMonth === "previous") {
          return m === prevMonth && y === prevYear;
        }
        // fallback: all (harusnya tidak terpakai, tapi aman)
        return true;
      })
      .sort((a: any, b: any) => (b.submittedAt || 0) - (a.submittedAt || 0));

    // Group per bulan
    const groups: {
      key: string;
      label: string;
      items: any[];
    }[] = [];

    const groupMap: Record<string, { label: string; items: any[] }> = {};

    filtered.forEach((h: any) => {
      const baseDateStr = h.opname_date || h.createdAt;
      const d = baseDateStr ? new Date(baseDateStr) : null;
      if (!d || isNaN(d.getTime())) return;
      const m = d.getMonth();
      const y = d.getFullYear();
      const key = `${y}-${m}`;
      const label = d.toLocaleDateString("id-ID", {
        month: "long",
        year: "numeric",
      });
      if (!groupMap[key]) {
        groupMap[key] = { label, items: [] };
      }
      groupMap[key].items.push(h);
    });

    Object.keys(groupMap)
      .sort((a, b) => {
        // sort descending by year-month
        const [ya, ma] = a.split("-").map(Number);
        const [yb, mb] = b.split("-").map(Number);
        if (ya !== yb) return yb - ya;
        return mb - ma;
      })
      .forEach((key) => {
        const g = groupMap[key];
        groups.push({ key, label: g.label, items: g.items });
      });

    return groups;
  };

  const groupedHistory = getFilteredAndGroupedHistory();

  return (
    <div className="p-6">
      <div className="mb-4 flex items-center justify-between">
        <div className="text-[15px] sm:text-lg font-semibold border-b border-gray-500 pb-1 text-gray-700">
          Riwayat Stock Opname
        </div>
        <div className="text-sm sm:text-md text-gray-600">
          Total: {stockOpnameHistory.length}
        </div>
      </div>

      <div className="mb-4 flex flex-col sm:flex-row gap-2 sm:gap-4 border border-blue-500 bg-gray-50 py-3 px-2 rounded">
        <div className="flex items-center gap-2">
          <span className="text-xs sm:text-sm text-gray-700 whitespace-nowrap font-semibold">
            Filter Bulan:
          </span>
          <select
            className="border rounded px-3 py-2 text-xs sm:text-sm text-gray-700 cursor-pointer"
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
          >
            <option value="current">Bulan ini</option>
            <option value="previous">Bulan lalu</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs sm:text-sm text-gray-700 whitespace-nowrap font-semibold">
            Filter Tipe:
          </span>
          <select
            className="border rounded px-3 py-2 text-xs sm:text-sm text-gray-700  cursor-pointer"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
          >
            <option value="all">Semua</option>
            <option value="bahan_baku">Bahan Baku</option>
            <option value="peralatan">Peralatan</option>
            <option value="besar_rutin">Besar Rutin</option>
            <option value="besar_khusus">Besar Khusus</option>
          </select>
        </div>
      </div>

      {isLoadingHistory ? (
        <div className="border rounded p-3">
          <div className="flex items-center gap-2 text-gray-600">
            <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></div>
            <span className="text-sm sm:text-base">Memuat Data Laporan...</span>
          </div>
        </div>
      ) : groupedHistory.length === 0 ? (
        <div className="text-gray-500 text-sm sm:text-base border rounded p-3">
          Tidak ada Riwayat Laporan Stock Opname
        </div>
      ) : (
        <div className="space-y-4">
          {groupedHistory.map((group) => (
            <div key={group.key} className="space-y-2">
              <div className="text-xs sm:text-sm font-semibold text-gray-800 border-b border-gray-300 pb-1">
                {group.label}
              </div>
              <div className="space-y-3">
                {group.items.map((h: any) => (
                  <div
                    key={h.id}
                    className={`border rounded p-2 sm:p-3 ${
                      h.type === "bahan"
                        ? "border-l-4 border-l-green-600"
                        : h.type === "alat"
                        ? "border-l-4 border-l-blue-600"
                        : h.type === "besar-rutin"
                        ? "border-l-4 border-l-orange-600"
                        : h.type === "besar-khusus"
                        ? "border-l-4 border-l-red-600"
                        : "border-l-4 border-l-purple-600"
                    }`}
                  >
                    <div className="flex items-center justify-between text-sm text-gray-700">
                      <div>
                        <div className="text-xs sm:text-sm font-semibold text-gray-800">
                          {h.type === "bahan"
                            ? "Stock Opname Bahan Baku"
                            : h.type === "alat"
                            ? "Stock Opname Peralatan"
                            : h.type === "besar-rutin"
                            ? "Stock Opname Besar - Rutin"
                            : h.type === "besar-khusus"
                            ? "Stock Opname Besar - Khusus"
                            : "Stock Opname Besar"}
                        </div>
                        <div className="text-xs sm:text-sm font-medium text-gray-800">
                          <span className="font-semibold">Periode:</span>{" "}
                          {h.periodeLabel || `${h.from} — ${h.to}`}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => {
                            setSelectedHistoryItem(h);
                            setShowRiwayatModal(true);
                          }}
                          className="px-3 sm:px-4 py-1 sm:py-2 text-xs sm:text-sm font-semibold rounded bg-blue-600 text-white cursor-pointer"
                        >
                          Detail
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail modal */}
      {showRiwayatModal && selectedHistoryItem && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
          onClick={() => setShowRiwayatModal(false)}
        >
          <div
            className="bg-white rounded-lg shadow-xl max-w-3xl w-full mx-4 max-h-[85vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-2 sm:p-6">
              <div className="flex items-center justify-between mb-2 sm:mb-4">
                <h3 className="text-[15px] sm:text-lg font-semibold text-gray-800 border-b border-gray-600 pb-0.5">
                  Detail Laporan
                </h3>
                <button
                  onClick={() => setShowRiwayatModal(false)}
                  className="text-gray-600 hover:text-red-500 text-2xl font-semibold cursor-pointer"
                >
                  ×
                </button>
              </div>
              <div className="space-y-1 sm:space-y-2 text-gray-700 border-b border-gray-800 pb-2">
                <div className="text-xs sm:text-sm">
                  <span className="font-semibold text-gray-800">
                    ID Laporan:
                  </span>{" "}
                  {selectedHistoryItem.id}
                </div>
                {selectedHistoryItem.full_name && (
                  <div className="text-xs sm:text-sm">
                    <span className="font-semibold text-gray-800">
                      Nama Penjaga:
                    </span>{" "}
                    {selectedHistoryItem.full_name}
                  </div>
                )}
                <div className="text-xs sm:text-sm">
                  <span className="font-semibold text-gray-800">
                    Waktu Laporan:
                  </span>{" "}
                  {selectedHistoryItem.submittedLabel ||
                    selectedHistoryItem.waktu}
                </div>
                <div className="text-xs sm:text-sm">
                  <span className="font-semibold text-gray-800">
                    Periode Laporan:
                  </span>{" "}
                  {selectedHistoryItem.periodeLabel ||
                    `${selectedHistoryItem.from} — ${selectedHistoryItem.to}`}
                </div>
                {selectedHistoryItem.type === "besar-khusus" &&
                  selectedHistoryItem.special_category_name && (
                    <div className="text-xs sm:text-sm">
                      <span className="font-semibold text-gray-800">
                        Laporan Khusus:
                      </span>{" "}
                      {selectedHistoryItem.special_category_name}
                    </div>
                  )}
                {selectedHistoryItem.catatan ||
                selectedHistoryItem.note ||
                selectedHistoryItem.notes ? (
                  <div className="text-xs sm:text-sm">
                    <span className="font-semibold text-gray-800">
                      Catatan:
                    </span>{" "}
                    {selectedHistoryItem.catatan ||
                      selectedHistoryItem.note ||
                      selectedHistoryItem.notes}
                  </div>
                ) : null}
              </div>
              <div className={`mt-2 sm:mt-4 overflow-x-auto ${selectedHistoryItem.type === "besar-rutin" ||
                selectedHistoryItem.type === "besar-khusus" ? "max-h-[54vh]" : "max-h-[54vh] sm:max-h-[49vh]"}`}>
                <div className="font-semibold mb-2 text-gray-800 text-sm sm:text-md">
                  Data laporan:{" "}
                </div>
                {selectedHistoryItem.type === "besar-rutin" ||
                selectedHistoryItem.type === "besar-khusus" ? (
                  <div className="space-y-2 sm:space-y-4">
                    {/* Tabel Bahan Baku */}
                    <div>
                      <div
                        className={`font-semibold mb-2 text-xs sm:text-sm ${
                          selectedHistoryItem.type === "besar-rutin"
                            ? "text-orange-700"
                            : "text-red-700"
                        }`}
                      >
                        Laporan Bahan Baku
                      </div>
                      <div className="overflow-auto rounded border border-gray-300">
                        <table
                          className={`w-full text-xs sm:text-sm text-gray-600 table-auto ${
                            selectedHistoryItem.type === "besar-rutin"
                              ? "text-orange-700 bg-orange-100 border-orange-400"
                              : "text-red-700 bg-red-100 border-red-400"
                          } font-medium`}
                          style={{ minWidth: "760px" }}
                        >
                          <thead>
                            <tr className="text-left text-xs text-gray-600 bg-gray-200 border-2">
                              <th
                                rowSpan={2}
                                className="px-2 py-1 w-8 border-2"
                              >
                                No
                              </th>
                              <th
                                rowSpan={2}
                                className="px-2 py-1 border-2 text-center min-w-[150px]"
                              >
                                Nama Bahan
                              </th>
                              <th
                                rowSpan={2}
                                className="px-2 py-1 border-2 text-center min-w-[70px]"
                              >
                                Stn
                              </th>
                              <th
                                colSpan={4}
                                className="px-2 py-1 text-center border-2"
                              >
                                {selectedHistoryItem.type === "besar-rutin"
                                  ? generateSODate("besar-rutin")
                                  : generateSODate("besar-khusus")}
                              </th>
                            </tr>
                            <tr className="text-left text-xs text-gray-600 bg-gray-200 border">
                              <th className="px-2 py-1 border-2 text-center min-w-[80px]">
                                Qty
                              </th>
                              <th className="px-2 py-1 border-2 text-center min-w-[80px]">
                                Rusak
                              </th>
                              <th className="px-2 py-1 border-2 text-center min-w-[120px]">
                                Keterangan
                              </th>
                            </tr>
                          </thead>
                          <tbody className="border">
                            {(selectedHistoryItem.rowsBahan || []).map(
                              (r: any, i: number) => (
                                <tr key={i} className="border-t">
                                  <td className="px-2 py-1 w-8 text-center">
                                    {i + 1}.
                                  </td>
                                  <td className="px-2 py-1 border break-words">
                                    {r.name || "-"}
                                  </td>
                                  <td className="px-2 py-1 border text-center">
                                    {r.stn || "-"}
                                  </td>
                                  <td className="px-2 py-1 border text-center">
                                    {r.qty || "-"}
                                  </td>
                                  <td className="px-2 py-1 border text-center">
                                    {r.rusak || "-"}
                                  </td>
                                  <td className="px-2 py-1 border break-words">
                                    {r.keterangan || "-"}
                                  </td>
                                </tr>
                              )
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Tabel Peralatan */}
                    <div>
                      <div
                        className={`font-semibold mb-2 text-xs sm:text-sm ${
                          selectedHistoryItem.type === "besar-rutin"
                            ? "text-orange-700"
                            : "text-red-700"
                        }`}
                      >
                        Laporan Peralatan
                      </div>
                      <div className="overflow-auto rounded border border-gray-300">
                        <table
                          className={`w-full text-sm text-gray-600 table-auto ${
                            selectedHistoryItem.type === "besar-rutin"
                              ? "text-orange-700 bg-orange-100 border-orange-400"
                              : "text-red-700 bg-red-100 border-red-400"
                          } font-medium`}
                          style={{ minWidth: "760px" }}
                        >
                          <thead>
                            <tr className="text-left text-xs text-gray-600 bg-gray-200 border-2">
                              <th
                                rowSpan={2}
                                className="px-2 py-1 w-8 border-2"
                              >
                                No
                              </th>
                              <th
                                rowSpan={2}
                                className="px-2 py-1 border-2 text-center min-w-[150px]"
                              >
                                Nama Alat
                              </th>
                              <th
                                rowSpan={2}
                                className="px-2 py-1 border-2 text-center min-w-[70px]"
                              >
                                Stn
                              </th>
                              <th
                                colSpan={4}
                                className="px-2 py-1 text-center border-2"
                              >
                                {selectedHistoryItem.type === "besar-rutin"
                                  ? generateSODate("besar-rutin")
                                  : generateSODate("besar-khusus")}
                              </th>
                            </tr>
                            <tr className="text-left text-xs text-gray-600 bg-gray-200 border">
                              <th className="px-2 py-1 border-2 text-center min-w-[80px]">
                                Qty
                              </th>
                              <th className="px-2 py-1 border-2 text-center min-w-[80px]">
                                Rusak
                              </th>
                              <th className="px-2 py-1 border-2 text-center min-w-[120px]">
                                Keterangan
                              </th>
                            </tr>
                          </thead>
                          <tbody className="border">
                            {(selectedHistoryItem.rowsAlat || []).map(
                              (r: any, i: number) => (
                                <tr key={i} className="border-t">
                                  <td className="px-2 py-1 w-8 text-center">
                                    {i + 1}.
                                  </td>
                                  <td className="px-2 py-1 border break-words">
                                    {r.name || "-"}
                                  </td>
                                  <td className="px-2 py-1 border text-center">
                                    {r.stn || "-"}
                                  </td>
                                  <td className="px-2 py-1 border text-center">
                                    {r.qty || "-"}
                                  </td>
                                  <td className="px-2 py-1 border text-center">
                                    {r.rusak || "-"}
                                  </td>
                                  <td className="px-2 py-1 border break-words">
                                    {r.keterangan || "-"}
                                  </td>
                                </tr>
                              )
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="overflow-auto rounded border border-gray-300">
                    <table
                      className={`w-full text-sm text-gray-600 table-auto ${
                        selectedHistoryItem.type === "bahan"
                          ? "text-green-700 bg-green-100 border-green-400"
                          : selectedHistoryItem.type === "alat"
                          ? "text-blue-700 bg-blue-100 border-blue-400"
                          : "text-purple-700 bg-purple-100 border-purple-400"
                      } font-medium`}
                      style={{ minWidth: "760px" }}
                    >
                      <thead>
                        <tr className="text-left text-xs text-gray-600 bg-gray-200 border-2">
                          <th rowSpan={2} className="px-2 py-1 w-8 border-2">
                            No
                          </th>
                          <th
                            rowSpan={2}
                            className="px-2 py-1 border-2 text-center min-w-[150px]"
                          >
                            Nama{" "}
                            {selectedHistoryItem.type === "bahan"
                              ? "Bahan"
                              : selectedHistoryItem.type === "alat"
                              ? "Alat"
                              : "Besar"}
                          </th>
                          <th
                            rowSpan={2}
                            className="px-2 py-1 border-2 text-center min-w-[70px]"
                          >
                            Stn
                          </th>
                          <th
                            colSpan={4}
                            className="px-2 py-1 text-center border-2"
                          >
                            {selectedHistoryItem.type === "bahan"
                              ? generateSODate("bahan")
                              : selectedHistoryItem.type === "alat"
                              ? generateSODate("alat")
                              : selectedHistoryItem.type === "besar-rutin"
                              ? generateSODate("besar-rutin")
                              : selectedHistoryItem.type === "besar-khusus"
                              ? generateSODate("besar-khusus")
                              : generateSODate("besar-rutin")}
                          </th>
                        </tr>
                        <tr className="text-left text-xs text-gray-600 bg-gray-200 border">
                          <th className="px-2 py-1 border-2 text-center min-w-[80px]">
                            Qty
                          </th>
                          <th className="px-2 py-1 border-2 text-center min-w-[80px]">
                            Rusak
                          </th>
                          <th className="px-2 py-1 border-2 text-center min-w-[120px]">
                            Keterangan
                          </th>
                        </tr>
                      </thead>
                      <tbody className="border">
                        {selectedHistoryItem.rows.map((r: any, i: number) => (
                          <tr key={i} className="border-t">
                            <td className="px-2 py-1 w-8 text-center">
                              {i + 1}.
                            </td>
                            <td className="px-2 py-1 border break-words">
                              {r.name || "-"}
                            </td>
                            <td className="px-2 py-1 border text-center">
                              {r.stn || "-"}
                            </td>
                            <td className="px-2 py-1 border text-center">
                              {r.qty || "-"}
                            </td>
                            <td className="px-2 py-1 border text-center">
                              {r.rusak || "-"}
                            </td>
                            <td className="px-2 py-1 border break-words">
                              {r.keterangan || "-"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <SaveOpnameProgressModal
                  show={showSaveSoModal}
                  status={saveSoStatus}
                  jenis={saveSoJenis}
                  error={saveSoError}
                  onClose={() => setShowSaveSoModal(false)}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
