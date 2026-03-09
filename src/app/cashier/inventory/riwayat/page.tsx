"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import TableStockOpname from "../../components/Inventory/TableStockOpname";

// Type untuk inventory
type InventoryType = string;

// Konfigurasi tema untuk setiap jenis stock opname (dinamis dengan default)
const inventoryThemeConfig: Record<InventoryType, {
  color: string;
  icon: string;
  displayName: string;
  bgColor: string;
  borderColor: string;
  textColor: string;
}> = {
  'bahan_baku_harian': {
    color: 'green',
    icon: '🌿',
    displayName: 'Laporan Bahan Baku Harian',
    bgColor: 'bg-green-50',
    borderColor: 'border-green-400',
    textColor: 'text-green-700'
  },
  'bahan_baku_mingguan': {
    color: 'blue',
    icon: '📦',
    displayName: 'Laporan Bahan Baku Mingguan',
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-400',
    textColor: 'text-blue-700'
  },
  'bahan_baku_bulanan': {
    color: 'emerald',
    icon: '📊',
    displayName: 'Laporan Bahan Baku Bulanan',
    bgColor: 'bg-emerald-50',
    borderColor: 'border-emerald-400',
    textColor: 'text-emerald-700'
  },
  'peralatan_mingguan': {
    color: 'sky',
    icon: '🔧',
    displayName: 'Laporan Peralatan Mingguan',
    bgColor: 'bg-sky-50',
    borderColor: 'border-sky-400',
    textColor: 'text-sky-700'
  },
  'peralatan_harian': {
    color: 'cyan',
    icon: '⚡',
    displayName: 'Laporan Peralatan Harian',
    bgColor: 'bg-cyan-50',
    borderColor: 'border-cyan-400',
    textColor: 'text-cyan-700'
  },
  'peralatan_bulanan': {
    color: 'blue',
    icon: '🧰',
    displayName: 'Laporan Peralatan Bulanan',
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-400',
    textColor: 'text-blue-700'
  },
  'besar_rutin': {
    color: 'indigo',
    icon: '🗓️',
    displayName: 'Laporan Besar Rutin',
    bgColor: 'bg-indigo-50',
    borderColor: 'border-indigo-400',
    textColor: 'text-indigo-700'
  },
  'besar_khusus': {
    color: 'pink',
    icon: '🔍',
    displayName: 'Laporan Besar Khusus',
    bgColor: 'bg-pink-50',
    borderColor: 'border-pink-400',
    textColor: 'text-pink-700'
  }
};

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
  const [stockOpnameCategories, setStockOpnameCategories] = useState<any[]>([]);

  const fetchStockOpnameCategories = async () => {
    try {
      const res = await fetch("/api/stock-opname-category");
      const json = await res.json();

      if (res.ok && json.success && Array.isArray(json.data)) {
        // Map data API dengan inventoryThemeConfig berdasarkan code
        const mappedCategories = json.data.map((category: any) => {
          // Handle special mapping untuk peralatan
          let themeConfig;
          if (category.code === 'peralatan') {
            // Default ke peralatan_mingguan untuk yang tidak spesifik
            themeConfig = inventoryThemeConfig['peralatan_mingguan'];
          } else {
            themeConfig = inventoryThemeConfig[category.code as InventoryType];
          }

          return {
            ...category,
            displayName: themeConfig?.displayName || category.name,
            icon: themeConfig?.icon || '📋',
            color: themeConfig?.color || 'gray',
            bgColor: themeConfig?.bgColor || 'bg-gray-50',
            borderColor: themeConfig?.borderColor || 'border-gray-400',
            textColor: themeConfig?.textColor || 'text-gray-700'
          };
        });
        setStockOpnameCategories(mappedCategories);
      } else {
        console.error("Failed to fetch stock opname categories:", json.message);
      }
    } catch (error) {
      console.error("Error fetching stock opname categories:", error);
    }
  };

  const fetchStockOpnameHistory = async () => {
    // Pastikan categories sudah dimuat
    if (stockOpnameCategories.length === 0) {
      return;
    }

    setIsLoadingHistory(true);
    try {
      const res = await fetch("/api/stock-opname");
      const json = await res.json();

      if (res.ok && json.success && Array.isArray(json.data)) {
        const transformedData = json.data.map((item: any) => {
          // Cari kategori berdasarkan so_category (UUID) dari stockOpnameCategories
          const category = stockOpnameCategories.find((cat: any) => cat.id === item.so_category);
          const categoryCode = category?.code || '';
          const displayName = category?.displayName || item.opname_type || 'Unknown';
          const icon = category?.icon || '📋';
          const color = category?.color || 'gray';

          // Gunakan categoryCode untuk mapping type
          let type = categoryCode;

          // Kelompokkan items berdasarkan category_item_required_so_id
          const groupedItems: Record<string, any> = {};

          if (item.items && Array.isArray(item.items)) {
            item.items.forEach((it: any) => {
              // Gunakan item_category untuk grouping
              let categoryId = it.item_category || 'uncategorized';
              let categoryName = it.item_category || 'Uncategorized';

              if (!groupedItems[categoryId]) {
                groupedItems[categoryId] = {
                  category_name: categoryName,
                  category_id: categoryId,
                  items: []
                };
              }

              groupedItems[categoryId].items.push({
                no: groupedItems[categoryId].items.length + 1,
                name: it.item_name || "",
                stn: it.unit_name || "",
                konversi_kg: ['gram', 'gr', 'g'].includes(it.unit_name?.toLowerCase()) && it.qty ? String(parseFloat(it.qty) / 1000) : "-",
                qty: it.qty?.toString() || "",
                rusak: it.damaged?.toString() || "",
                keterangan: it.description || "",
                itemId: it.item_id,
                unitId: it.unit_id,
                item_category: it.item_category || "",
              });
            });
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
            // Tambahkan field dari inventoryThemeConfig
            displayName: displayName,
            icon: icon,
            color: color,
            categoryCode: categoryCode,
            report_number: item.report_number || null,
            // Gunakan groupedItems untuk struktur data yang dinamis
            groupedItems: groupedItems,
            // Untuk backward compatibility, rows berisi semua items
            rows: item.items?.map((it: any) => ({
              no: 1,
              name: it.item_name || "",
              stn: it.unit_name || "",
              konversi_kg: ['gram', 'gr', 'g'].includes(it.unit_name?.toLowerCase()) && it.qty ? String(parseFloat(it.qty) / 1000) : "-",
              qty: it.qty?.toString() || "",
              rusak: it.damaged?.toString() || "",
              keterangan: it.description || "",
              itemId: it.item_id,
              unitId: it.unit_id,
            })) || [],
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
        } catch { }

        setStockOpnameHistory([...filteredTransformedData, ...besarHistory]);
      }
    } catch (error) {
      try {
        const saved =
          typeof window !== "undefined"
            ? localStorage.getItem("stockOpnameHistory")
            : null;
        if (saved) setStockOpnameHistory(JSON.parse(saved));
      } catch { }
    } finally {
      setIsLoadingHistory(false);
    }
  };

  useEffect(() => {
    // Fetch categories dulu, baru history
    const initializeData = async () => {
      await fetchStockOpnameCategories();
      // Tunggu sebentar untuk memastikan state terupdate
      setTimeout(() => {
        fetchStockOpnameHistory();
      }, 100);
    };

    initializeData();
  }, []);

  // Watch untuk perubahan stockOpnameCategories
  useEffect(() => {
    if (stockOpnameCategories.length > 0) {
      fetchStockOpnameHistory();
    }
  }, [stockOpnameCategories]);

  // Hitung data yang sudah difilter (2 bulan ini + filter bulan & tipe)
  const getFilteredAndGroupedHistory = () => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
    const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;

    // Build dynamic filter mapping from API categories
    const mapFilterTypeToLocal: Record<string, string | null> = {
      all: null,
    };

    // Add dynamic categories from API
    stockOpnameCategories.forEach((category: any) => {
      mapFilterTypeToLocal[category.code] = category.code;
    });

    const targetType = mapFilterTypeToLocal[filterType] ?? null;

    const filtered = stockOpnameHistory
      .slice()
      .filter((h: any) => {
        // Filter tipe - menggunakan categoryCode dari data yang sudah di-map
        if (targetType && h.categoryCode !== targetType) return false;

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
            {stockOpnameCategories.map((category: any) => (
              <option key={category.code} value={category.code}>
                {category.displayName || category.name}
              </option>
            ))}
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
                    className={`border rounded p-2 sm:p-3 border-l-4 ${h.color ?
                      inventoryThemeConfig[h.categoryCode as InventoryType]?.borderColor || `border-l-${h.color}-600`
                      : 'border-l-purple-600'
                      }`}
                  >
                    <div className="flex items-center justify-between text-sm text-gray-700">
                      <div>
                        <div className="text-xs sm:text-sm font-semibold text-gray-800">
                          {h.displayName || h.category_name || "Stock Opname"}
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
                <div className="text-sm">
                  <span className="font-semibold text-gray-800">
                    Nomor Laporan:
                  </span>{" "}
                  {selectedHistoryItem.report_number || 'Belum ada nomor'}
                </div>
                {selectedHistoryItem.full_name && (
                  <div className="text-sm">
                    <span className="font-semibold text-gray-800">
                      Nama Penjaga:
                    </span>{" "}
                    {selectedHistoryItem.full_name}
                  </div>
                )}
                <div className="text-sm">
                  <span className="font-semibold text-gray-800">
                    Waktu Laporan:
                  </span>{" "}
                  {selectedHistoryItem.submittedLabel ||
                    selectedHistoryItem.waktu}
                </div>
                <div className="text-sm">
                  <span className="font-semibold text-gray-800">
                    Periode Laporan:
                  </span>{" "}
                  {selectedHistoryItem.periodeLabel ||
                    `${selectedHistoryItem.from} — ${selectedHistoryItem.to}`}
                </div>
                {selectedHistoryItem.type === "besar-khusus" &&
                  selectedHistoryItem.special_category_name && (
                    <div className="text-sm">
                      <span className="font-semibold text-gray-800">
                        Laporan Khusus:
                      </span>{" "}
                      {selectedHistoryItem.special_category_name}
                    </div>
                  )}
                {selectedHistoryItem.catatan ||
                  selectedHistoryItem.note ||
                  selectedHistoryItem.notes ? (
                  <div className="text-sm">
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
                <div className="mt-2 sm:mt-4">
                  {selectedHistoryItem.groupedItems && Object.keys(selectedHistoryItem.groupedItems).length > 0 ? (
                    // Tampilkan grouped items secara dinamis
                    <div className="space-y-2">
                      {Object.entries(selectedHistoryItem.groupedItems).map(([categoryId, categoryData]: [string, any]) => (
                        <div key={categoryId} className="border rounded-lg">
                          <div className={`px-3 py-1 font-semibold text-sm sm:text-md ${inventoryThemeConfig[selectedHistoryItem.categoryCode as InventoryType]?.bgColor || 'bg-gray-50'
                            } ${inventoryThemeConfig[selectedHistoryItem.categoryCode as InventoryType]?.textColor || 'text-gray-700'
                            } border-b`}>
                            {categoryData.category_name}
                          </div>
                          <div className="overflow-x-auto text-xs">
                            <TableStockOpname
                              config={{
                                size: "small",
                                columns: [
                                  { key: "no", header: "No.", width: "w-12", type: "readonly" as const, textAlign: "center" as const },
                                  { key: "name", header: "Nama Barang", width: "w-48", type: "readonly" as const },
                                  { key: "stn", header: "Stn", width: "w-16", type: "readonly" as const, textAlign: "center" as const },
                                  { key: "qty", header: "Qty", width: "w-20", type: "readonly" as const, textAlign: "center" as const },
                                  { key: "konversi_kg", header: "Konversi (Kg)", width: "w-20", type: "readonly" as const, textAlign: "center" as const },
                                  { key: "rusak", header: "Rusak", width: "w-20", type: "readonly" as const, textAlign: "center" as const },
                                  { key: "keterangan", header: "Keterangan", width: "w-32", type: "readonly" as const }
                                ],
                                data: categoryData.items,
                                soData: {
                                  date: selectedHistoryItem.periodeLabel || selectedHistoryItem.opname_date,
                                  type: selectedHistoryItem.displayName || selectedHistoryItem.category_name
                                },
                                theme: {
                                  headerBg: inventoryThemeConfig[selectedHistoryItem.categoryCode as InventoryType]?.bgColor || "bg-gray-100",
                                  headerText: inventoryThemeConfig[selectedHistoryItem.categoryCode as InventoryType]?.textColor || "text-gray-700",
                                  bodyBg: "bg-white",
                                  bodyText: "text-gray-700",
                                  border: inventoryThemeConfig[selectedHistoryItem.categoryCode as InventoryType]?.borderColor || "border-gray-300",
                                  hover: "hover:bg-gray-50"
                                },
                                loading: false,
                                emptyMessage: "Tidak ada item untuk category ini"
                              }}
                              onCellChange={() => { }}
                              onBlur={() => { }}
                              onRowAction={() => { }}
                              complaintData={[]}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    // Fallback untuk data lama (backward compatibility)
                    <div className="border rounded-lg">
                      <div className="overflow-x-auto text-xs">
                        <TableStockOpname
                          config={{
                            size: "small",
                            columns: [
                              { key: "no", header: "No.", width: "w-12", type: "readonly" as const, textAlign: "center" as const },
                              { key: "name", header: "Nama Barang", width: "w-48", type: "readonly" as const },
                              { key: "stn", header: "Stn", width: "w-16", type: "readonly" as const, textAlign: "center" as const },
                              { key: "qty", header: "Qty", width: "w-20", type: "readonly" as const, textAlign: "center" as const },
                              { key: "konversi_kg", header: "Konversi (Kg)", width: "w-20", type: "readonly" as const, textAlign: "center" as const },
                              { key: "rusak", header: "Rusak", width: "w-20", type: "readonly" as const, textAlign: "center" as const },
                              { key: "keterangan", header: "Keterangan", width: "w-32", type: "readonly" as const }
                            ],
                            data: selectedHistoryItem.rows || [],
                            soData: {
                              date: selectedHistoryItem.periodeLabel || selectedHistoryItem.opname_date,
                              type: selectedHistoryItem.displayName || selectedHistoryItem.category_name
                            },
                            theme: {
                              headerBg: inventoryThemeConfig[selectedHistoryItem.categoryCode as InventoryType]?.bgColor || "bg-gray-100",
                              headerText: inventoryThemeConfig[selectedHistoryItem.categoryCode as InventoryType]?.textColor || "text-gray-700",
                              bodyBg: "bg-white",
                              bodyText: "text-gray-700",
                              border: inventoryThemeConfig[selectedHistoryItem.categoryCode as InventoryType]?.borderColor || "border-gray-300",
                              hover: "hover:bg-gray-50"
                            },
                            loading: false,
                            emptyMessage: "Tidak ada item"
                          }}
                          onCellChange={() => { }}
                          onBlur={() => { }}
                          onRowAction={() => { }}
                          complaintData={[]}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
