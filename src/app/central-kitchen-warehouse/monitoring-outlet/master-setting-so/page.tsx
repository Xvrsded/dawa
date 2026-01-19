"use client";

import { useState, useRef, useEffect } from "react";

export default function MasterSettingSOPage() {
  const [showAturModal, setShowAturModal] = useState(false);
  const [aturNamaSo, setAturNamaSo] = useState("");
  const [aturKategori, setAturKategori] = useState("");
  const [aturPeriodeMonth, setAturPeriodeMonth] = useState("");
  const [aturPeriodeDay, setAturPeriodeDay] = useState<
    "Senin" | "Selasa" | "Rabu" | "Kamis" | "Jumat" | "Sabtu" | "Minggu" | ""
  >("");
  const [aturPeriodeDates, setAturPeriodeDates] = useState<string[]>([]);
  const [aturMode, setAturMode] = useState<"jadwal" | "barang" | "tolerance">("jadwal");
  const [editingNamaSoKategori, setEditingNamaSoKategori] = useState<string | null>(null);
  const [toleranceDays, setToleranceDays] = useState<string>("0");
  const [toleranceNote, setToleranceNote] = useState<string>("");
  const [barangItems, setBarangItems] = useState<any[]>([]);
  const [barangLoading, setBarangLoading] = useState(false);
  const [barangSearch, setBarangSearch] = useState("");
  const [selectedBarangIds, setSelectedBarangIds] = useState<string[]>([]);
  const [soItemsByKategori, setSoItemsByKategori] = useState<Record<string, any[]>>({});
  const [showKategoriMenu, setShowKategoriMenu] = useState(false);
  const [showAturModeMenu, setShowAturModeMenu] = useState(false);
  const [aturBarangWarning, setAturBarangWarning] = useState("");
  const [leftSaveSuccess, setLeftSaveSuccess] = useState(false);
  const [kategoriMain, setKategoriMain] = useState<"Bahan Baku" | "Peralatan" | "Besar" | "">("");
  const [kategoriSub, setKategoriSub] = useState<"Rutin" | "Khusus" | "">("");
  const [leftKategoriFilter, setLeftKategoriFilter] = useState<
    "" | "Bahan Baku" | "Peralatan" | "Besar Rutin" | "Besar Khusus"
  >("");
  const [leftScheduleType, setLeftScheduleType] =
    useState<"harian" | "tanggal" | "akhir_bulan">("harian");
  const [soSchedules, setSoSchedules] = useState<
    {
      id: string;
      nama: string;
      kategori: string;
      tanggalDisplay: string;
      scheduleType: "harian" | "tanggal" | "akhir_bulan";
      isActive: boolean;
    }[]
  >([]);
  const [leftScheduleDirty, setLeftScheduleDirty] = useState(false);
  const [showLeftKategoriMenu, setShowLeftKategoriMenu] = useState(false);
  const [showLeftScheduleMenu, setShowLeftScheduleMenu] = useState(false);
  const isLeftPanelLocked = false;
  const isRightPanelLocked = false;
  const kategoriWrapperRef = useRef<HTMLDivElement | null>(null);
  const aturModeWrapperRef = useRef<HTMLDivElement | null>(null);
  const leftKategoriHeaderRef = useRef<HTMLTableCellElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!showKategoriMenu) return;
      const target = event.target as Node | null;
      if (kategoriWrapperRef.current && target && kategoriWrapperRef.current.contains(target)) {
        return;
      }
      setShowKategoriMenu(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showKategoriMenu]);

  useEffect(() => {
    const handleClickOutsideAtur = (event: MouseEvent) => {
      if (!showAturModeMenu) return;
      const target = event.target as Node | null;
      if (aturModeWrapperRef.current && target && aturModeWrapperRef.current.contains(target)) {
        return;
      }
      setShowAturModeMenu(false);
    };

    document.addEventListener("mousedown", handleClickOutsideAtur);
    return () => {
      document.removeEventListener("mousedown", handleClickOutsideAtur);
    };
  }, [showAturModeMenu]);

  useEffect(() => {
    const handleClickOutsideLeftKategori = (event: MouseEvent) => {
      if (!showLeftKategoriMenu) return;
      const target = event.target as Node | null;
      if (leftKategoriHeaderRef.current && target && leftKategoriHeaderRef.current.contains(target)) {
        return;
      }
      setShowLeftKategoriMenu(false);
    };

    document.addEventListener("mousedown", handleClickOutsideLeftKategori);
    return () => {
      document.removeEventListener("mousedown", handleClickOutsideLeftKategori);
    };
  }, [showLeftKategoriMenu]);

  // Load jadwal SO awal dari tabel stock_opname_date lewat API /api/warehouse/so-date
  useEffect(() => {
    const loadInitialSchedules = async () => {
      try {
        const res = await fetch("/api/warehouse/so-date");
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.success || !Array.isArray(json.data)) return;

        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth() + 1; // 1-12

        const buildTanggalDisplay = (row: any): string => {
          // Untuk jadwal harian, cukup tampilkan nama hari (Senin, Selasa, ...)
          if (row.schedule_type === "harian" && row.day_of_week) {
            return String(row.day_of_week);
          }

          // Untuk jadwal bertipe tanggal, tampilkan hanya angka tanggal (mis. 2, 15)
          if (row.schedule_type === "tanggal" && row.day_of_month) {
            const d = Number(row.day_of_month);
            return Number.isNaN(d) ? String(row.day_of_month) : String(d);
          }

          // Untuk jadwal akhir bulan, tampilkan angka end_of_month_day (28/29/30/31) jika ada
          if (row.schedule_type === "akhir_bulan") {
            if (row.end_of_month_day) {
              const d = Number(row.end_of_month_day);
              return Number.isNaN(d) ? String(row.end_of_month_day) : String(d);
            }
            return "Akhir Bulan";
          }

          return "-";
        };

        const mapped = (json.data as any[])
          .map((row) => {
            const kategori = (() => {
              switch (row.so_category) {
                case "bahan_baku":
                  return "Bahan Baku" as const;
                case "peralatan":
                  return "Peralatan" as const;
                case "besar_rutin":
                  return "Besar Rutin" as const;
                case "besar_khusus":
                  return "Besar Khusus" as const;
                default:
                  return "";
              }
            })();

            if (!kategori) return null;

            const nama = (() => {
              if (kategori === "Bahan Baku") return "SO Bahan Baku";
              if (kategori === "Peralatan") return "SO Peralatan";
              if (kategori === "Besar Rutin") return "SO Besar Rutin";
              if (kategori === "Besar Khusus") return "SO Besar Khusus";
              return "SO";
            })();

            return {
              id: String(row.id),
              nama,
              kategori,
              tanggalDisplay: buildTanggalDisplay(row),
              scheduleType: (row.schedule_type as "harian" | "tanggal" | "akhir_bulan") || "harian",
              isActive: row.is_active === true,
            };
          })
          .filter(Boolean) as {
          id: string;
          nama: string;
          kategori: string;
          tanggalDisplay: string;
          scheduleType: "harian" | "tanggal" | "akhir_bulan";
          isActive: boolean;
        }[];

        // Terapkan default jadwal aktif per kategori hanya jika kategori tsb belum punya jadwal aktif
        let changed = false;
        const next = mapped.map((row) => ({ ...row }));

        const applyDefaultForKategori = (
          kategori: string,
          scheduleType: "harian" | "tanggal" | "akhir_bulan",
          matcher: (row: { tanggalDisplay: string }) => boolean,
          requireNoActive: boolean = true
        ) => {
          const rowsForKategori = next.filter(
            (r) => r.kategori === kategori && r.scheduleType === scheduleType
          );
          if (!rowsForKategori.length) return;

          if (requireNoActive) {
            const hasActive = rowsForKategori.some((r) => r.isActive);
            if (hasActive) return;
          }

          rowsForKategori.forEach((r) => {
            if (matcher(r)) {
              r.isActive = true;
              changed = true;
            }
          });
        };

        // Bahan Baku & Peralatan: default harian = Jumat, Sabtu, Minggu
        const defaultHari = new Set(["Jumat", "Sabtu", "Minggu"]);
        applyDefaultForKategori("Bahan Baku", "harian", (r) =>
          defaultHari.has((r.tanggalDisplay || "").trim())
        );
        applyDefaultForKategori("Peralatan", "harian", (r) =>
          defaultHari.has((r.tanggalDisplay || "").trim())
        );

        // Besar Rutin: default tanggal = 28, 29, 30, 31, dan 1
        const defaultTanggalRutin = new Set(["28", "29", "30", "31", "1"]);
        applyDefaultForKategori(
          "Besar Rutin",
          "tanggal",
          (r) => defaultTanggalRutin.has((r.tanggalDisplay || "").trim()),
          false
        );

        // Besar Khusus: default tanggal = 1 - 31
        applyDefaultForKategori("Besar Khusus", "tanggal", (r) => {
          const val = (r.tanggalDisplay || "").trim();
          const n = Number(val);
          return Number.isFinite(n) && n >= 1 && n <= 31;
        });

        setSoSchedules(next);

        if (changed) {
          // Auto-save ke backend supaya default jadwal langsung tersimpan.
          try {
            const uuidRegex = /^[0-9a-fA-F-]{36}$/;
            const payloads = next
              .filter((row) => uuidRegex.test(row.id))
              .map((row) => ({ id: row.id, is_active: row.isActive }));

            await Promise.all(
              payloads.map((p) =>
                fetch("/api/warehouse/so-date", {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json",
                  },
                  body: JSON.stringify(p),
                }).catch(() => undefined)
              )
            );

            setLeftScheduleDirty(false);
            setLeftSaveSuccess(true);
          } catch (e) {
            console.error("Auto-save default jadwal SO gagal:", e);
          }
        }
      } catch (e) {
        console.error("Error loading initial SO schedules from /api/warehouse/so-date:", e);
      }
    };

    loadInitialSchedules();
  }, []);

  useEffect(() => {
    // Hanya jalan saat user memilih header 'Tanggal'
    if (leftScheduleType !== "tanggal") return;

    setSoSchedules((prev) => {
      // Cari semua jadwal harian aktif untuk Bahan Baku & Peralatan (bisa lebih dari satu hari)
      const activeHarianByKategori: Record<string, string[]> = {};

      prev.forEach((row) => {
        if (
          row.scheduleType === "harian" &&
          row.isActive &&
          (row.kategori === "Bahan Baku" || row.kategori === "Peralatan") &&
          row.tanggalDisplay &&
          row.tanggalDisplay.trim()
        ) {
          const dayName = row.tanggalDisplay.trim();
          if (!activeHarianByKategori[row.kategori]) {
            activeHarianByKategori[row.kategori] = [];
          }
          if (!activeHarianByKategori[row.kategori].includes(dayName)) {
            activeHarianByKategori[row.kategori].push(dayName);
          }
        }
      });

      if (Object.keys(activeHarianByKategori).length === 0) {
        return prev;
      }

      // Untuk setiap kategori, hitung semua tanggal di bulan ini yang cocok dengan hari-hari yang dipilih
      const allowedDatesByKategori: Record<string, Set<string>> = {};

      Object.entries(activeHarianByKategori).forEach(([kategori, dayNames]) => {
        const combined = new Set<string>();

        dayNames.forEach((dayName) => {
          const datesStr = getDatesForDayNameThisMonth(dayName);
          if (!datesStr || datesStr === "-") return;

          datesStr
            .split("/")
            .map((s) => s.trim())
            .filter(Boolean)
            .forEach((d) => combined.add(d));
        });

        if (combined.size > 0) {
          allowedDatesByKategori[kategori] = combined;
        }
      });

      if (Object.keys(allowedDatesByKategori).length === 0) {
        return prev;
      }

      let changed = false;

      const next = prev.map((row) => {
        // Hanya pengaruhi jadwal bertipe 'tanggal' untuk kategori yang punya harian aktif
        if (
          row.scheduleType !== "tanggal" ||
          !(row.kategori in allowedDatesByKategori)
        ) {
          return row;
        }

        const thisDay = (row.tanggalDisplay || "").trim();
        const allowedDates = allowedDatesByKategori[row.kategori];
        const shouldBeActive = !!thisDay && allowedDates.has(thisDay);

        if (row.isActive === shouldBeActive) return row;

        changed = true;
        return { ...row, isActive: shouldBeActive };
      });

      if (changed) {
        // Pastikan tombol Simpan tahu ada perubahan
        setLeftScheduleDirty(true);
        return next;
      }
      return prev;
    });
  }, [leftScheduleType]);

  const closeAturModal = () => {
    setShowAturModal(false);
    setAturMode("jadwal");
    setEditingNamaSoKategori(null);
    setToleranceDays("0");
    setToleranceNote("");
  };

  useEffect(() => {
    const loadBarangItems = async () => {
      try {
        setBarangLoading(true);
        const res = await fetch("/api/warehouse/warehouse-item");
        const json = await res.json().catch(() => null);
        if (res.ok && json?.success && Array.isArray(json.data)) {
          setBarangItems(json.data);
        } else {
          setBarangItems([]);
        }
      } catch (e) {
        console.error("Error fetching items for Atur Barang:", e);
        setBarangItems([]);
      } finally {
        setBarangLoading(false);
      }
    };

    if (showAturModal && aturMode === "barang" && barangItems.length === 0 && !barangLoading) {
      loadBarangItems();
    }
  }, [showAturModal, aturMode, barangItems.length, barangLoading]);

  const hasKategoriSelected =
    kategoriMain === "Bahan Baku" ||
    kategoriMain === "Peralatan" ||
    (kategoriMain === "Besar" && !!kategoriSub);

  const getCurrentKategoriKey = () => {
    if (kategoriMain === "Bahan Baku") return "BAHAN_BAKU";
    if (kategoriMain === "Peralatan") return "PERALATAN";
    if (kategoriMain === "Besar" && kategoriSub === "Rutin") return "BESAR_RUTIN";
    if (kategoriMain === "Besar" && kategoriSub === "Khusus") return "BESAR_KHUSUS";
    return "";
  };

  // Bersihkan warning Atur Barang begitu kategori sudah dipilih.
  useEffect(() => {
    if (hasKategoriSelected && aturBarangWarning) {
      setAturBarangWarning("");
    }
  }, [hasKategoriSelected, aturBarangWarning]);

  // Auto-close popup sukses simpan jadwal kiri setelah 5 detik.
  useEffect(() => {
    if (!leftSaveSuccess) return;

    const t = setTimeout(() => {
      setLeftSaveSuccess(false);
    }, 5000);

    return () => clearTimeout(t);
  }, [leftSaveSuccess]);

  // Default:
  // - Bahan Baku  -> Harian
  // - Peralatan   -> Harian
  // - Besar Rutin -> Tanggal
  // - Besar Khusus-> Tanggal
  useEffect(() => {
    if (kategoriMain === "Bahan Baku") {
      setLeftKategoriFilter("Bahan Baku");
      setLeftScheduleType("harian");
      return;
    }

    if (kategoriMain === "Peralatan") {
      setLeftKategoriFilter("Peralatan");
      setLeftScheduleType("harian");
      return;
    }

    if (kategoriMain === "Besar" && kategoriSub === "Rutin") {
      setLeftKategoriFilter("Besar Rutin");
      setLeftScheduleType("tanggal");
      return;
    }

    if (kategoriMain === "Besar" && kategoriSub === "Khusus") {
      setLeftKategoriFilter("Besar Khusus");
      setLeftScheduleType("tanggal");
      return;
    }
  }, [kategoriMain, kategoriSub]);

  const handleSaveLeftSchedules = async () => {
    try {
      // Hanya kirim baris yang sudah tersimpan di database (id UUID valid).
      // Baris baru yang dibuat lewat modal jadwal akan mendapatkan UUID setelah
      // disimpan via API jadwal dan dimuat ulang dari backend.
      const uuidRegex = /^[0-9a-fA-F-]{36}$/;
      const payloads = soSchedules
        .filter((row) => uuidRegex.test(row.id))
        .map((row) => ({ id: row.id, is_active: row.isActive }));

      await Promise.all(
        payloads.map((p) =>
          fetch("/api/warehouse/so-date", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
            },
            body: JSON.stringify(p),
          }).catch(() => undefined)
        )
      );

      setLeftScheduleDirty(false);
      setLeftSaveSuccess(true);
    } catch (err) {
      console.error("Gagal menyimpan status aktif jadwal SO:", err);
    }
  };

  // Load item wajib SO untuk panel kanan berdasarkan kategori yang dipilih,
  // menggunakan API /api/warehouse/item-required-so beserta join tabelnya.
  useEffect(() => {
    const key = getCurrentKategoriKey();
    if (!key) return;

    const loadRequiredItems = async () => {
      try {
        // Helper kecil untuk fetch by so_category
        const fetchByCategory = async (soCategory: string) => {
          const res = await fetch(`/api/warehouse/item-required-so?so_category=${encodeURIComponent(soCategory)}`);
          const json = await res.json().catch(() => null);
          if (!res.ok || !json?.success || !Array.isArray(json.data)) return [] as any[];
          return json.data as any[];
        };

        let merged: any[] = [];

        if (key === "BAHAN_BAKU") {
          merged = await fetchByCategory("bahan_baku");
        } else if (key === "PERALATAN") {
          merged = await fetchByCategory("peralatan");
        } else if (key === "BESAR_RUTIN") {
          const [bb, alat] = await Promise.all([
            fetchByCategory("besar_rutin_bahan_baku"),
            fetchByCategory("besar_rutin_peralatan"),
          ]);
          merged = [...bb, ...alat];
        } else if (key === "BESAR_KHUSUS") {
          const [bb, alat] = await Promise.all([
            fetchByCategory("besar_khusus_bahan_baku"),
            fetchByCategory("besar_khusus_peralatan"),
          ]);
          merged = [...bb, ...alat];
        }

        setSoItemsByKategori((prev) => ({
          ...prev,
          [key]: merged,
        }));
      } catch (err) {
        console.error("Error loading item_required_so for panel kanan:", err);
      }
    };

    loadRequiredItems();
  }, [kategoriMain, kategoriSub]);

  const getDatesForDayNameThisMonth = (dayName: string): string => {
    const map: Record<string, number> = {
      Minggu: 0,
      Senin: 1,
      Selasa: 2,
      Rabu: 3,
      Kamis: 4,
      Jumat: 5,
      Sabtu: 6,
    };

    const target = map[dayName.trim()] ?? null;
    if (target === null) return "-";

    const now = new Date();
    const year = now.getFullYear();
    const monthIndex = now.getMonth(); // 0-11

    const lastDate = new Date(year, monthIndex + 1, 0).getDate();
    const dates: number[] = [];

    for (let d = 1; d <= lastDate; d++) {
      const cur = new Date(year, monthIndex, d);
      if (cur.getDay() === target) {
        dates.push(d);
      }
    }

    return dates.length ? dates.join("/") : "-";
  };

  return (
    <div className="min-h-screen w-full bg-gray-100 p-4 sm:p-6 lg:p-8 flex flex-col">
      <div className="flex items-center justify-between mb-2">
        <h1 className="text-lg sm:text-xl font-semibold text-gray-900">
          Master Setting SO
        </h1>
      </div>

      <div className="flex-1 flex flex-col lg:flex-row gap-4">
        {/* Panel kiri: daftar jenis SO */}
        <div className="flex-1 bg-white rounded-lg border shadow-sm p-3 sm:p-5">
          <p className="text-sm text-gray-700 mb-3">
            Daftar jadwal Stock Opname.
          </p>

          <div className="relative overflow-x-auto bg-neutral-primary-soft shadow-xs rounded-xl border border-neutral-200">
            <table className="w-full text-xs sm:text-sm text-left rtl:text-right text-body">
            <thead className="text-xs sm:text-sm text-body bg-stone-200 border-b rounded-base border-default">
              <tr>
                <th scope="col" className="px-2 sm:px-6 py-2 sm:py-3 font-medium text-neutral-600 text-center whitespace-nowrap">
                  No
                </th>
                <th scope="col" className="px-2 sm:px-6 py-2 sm:py-3 font-medium text-neutral-600 text-center whitespace-nowrap">
                  Nama SO
                </th>
                <th
                  scope="col"
                  ref={leftKategoriHeaderRef}
                  onClick={() => {
                    if (isLeftPanelLocked) return;
                    setShowLeftKategoriMenu((prev) => !prev);
                    // Tutup menu schedule saat kategori dibuka
                    setShowLeftScheduleMenu(false);
                  }}
                  className="px-2 sm:px-6 py-2 sm:py-3 font-medium text-neutral-600 text-center relative select-none whitespace-nowrap cursor-pointer"
                >
                  Kategori
                  <span className="ml-1 text-[10px] align-middle">▼</span>
                  {!isLeftPanelLocked && showLeftKategoriMenu && (
                    <div className="absolute left-1/2 -translate-x-1/2 mt-1 bg-white border border-gray-200 rounded-md shadow-lg z-30 min-w-[140px] text-left">
                      <div className="py-1">
                        {["Bahan Baku", "Peralatan", "Besar Rutin", "Besar Khusus"].map(
                          (opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setLeftKategoriFilter(opt as any);
                                if (opt === "Bahan Baku" || opt === "Peralatan") {
                                  setLeftScheduleType("harian");
                                } else if (opt === "Besar Rutin" || opt === "Besar Khusus") {
                                  setLeftScheduleType("tanggal");
                                }
                                setShowLeftKategoriMenu(false);
                              }}
                              className={`block w-full px-3 py-1.5 text-left text-xs hover:bg-gray-100 ${
                                leftKategoriFilter === opt ? " font-semibold" : " text-neutral-600"
                              }`}
                            >
                              {opt}
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  )}
                </th>
                <th
                  scope="col"
                  onClick={() => {
                    if (isLeftPanelLocked) return;
                    setShowLeftScheduleMenu((prev) => !prev);
                    // Tutup menu kategori saat schedule dibuka
                    setShowLeftKategoriMenu(false);
                  }}
                  className="px-6 py-3 font-medium text-neutral-600 text-center relative select-none cursor-pointer"
                >
                  {leftScheduleType === "harian"  
                    ? "Harian"
                    : leftScheduleType === "tanggal"
                    ? "Tanggal"
                    : "Akhir Bulan"}
                  <span className="ml-1 text-[10px] align-middle">▼</span>
                  {!isLeftPanelLocked && showLeftScheduleMenu && (
                    <div className="absolute left-1/2 -translate-x-1/2 mt-1 bg-white border border-gray-200 rounded-md shadow-lg z-30 min-w-[120px] text-left">
                      <div className="p y-1">
                        {["harian", "tanggal", "akhir_bulan"].map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setLeftScheduleType(opt as "harian" | "tanggal" | "akhir_bulan");
                              setShowLeftScheduleMenu(false);
                            }}
                            className={`block w-full px-3 py-1.5 text-left text-xs hover:bg-gray-100 ${
                              leftScheduleType === opt ? " font-semibold" : " text-neutral-600"
                            }`}
                          >
                            {opt === "harian" ? "Harian" : opt === "tanggal" ? "Tanggal" : "Akhir Bulan"}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </th>
                <th
                  scope="col"
                  className="px-2 sm:px-6 py-2 sm:py-3 font-medium text-neutral-600 text-center whitespace-nowrap"
                >
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                const byKategori = leftKategoriFilter
                  ? soSchedules.filter((row) => row.kategori === leftKategoriFilter)
                  : soSchedules;

                // Filter tambahan berdasarkan header Harian/Tanggal (schedule_type)
                const filtered = byKategori.filter((row) => {
                  if (leftScheduleType === "tanggal") {
                    // Di mode Tanggal: hanya tampilkan schedule_type = 'tanggal'
                    return row.scheduleType === "tanggal";
                  }

                  if (leftScheduleType === "harian") {
                    // Di mode Harian: hanya tampilkan jadwal harian
                    // untuk kategori Bahan Baku & Peralatan.
                    return (
                      row.scheduleType === "harian" &&
                      (row.kategori === "Bahan Baku" || row.kategori === "Peralatan")
                    );
                  }

                  // Mode lain (akhir_bulan) tetap seperti biasa
                  return row.scheduleType === leftScheduleType;
                });

                if (filtered.length === 0) {
                  return (
                    <tr className="bg-neutral-primary border-b border-default">
                      <td className="px-6 py-4 text-center text-neutral-600" colSpan={5}>
                        Belum ada jadwal.
                      </td>
                    </tr>
                  );
                }

                return filtered.map((row, idx) => (
                  <tr
                    key={row.id}
                    className="bg-neutral-primary border-b border-default last:border-b-0 cursor-pointer hover:bg-neutral-100"
                    onClick={() => {
                      if (row.kategori === "Bahan Baku") {
                        setKategoriMain("Bahan Baku");
                        setKategoriSub("");
                      } else if (row.kategori === "Peralatan") {
                        setKategoriMain("Peralatan");
                        setKategoriSub("");
                      } else if (row.kategori === "Besar Rutin") {
                        setKategoriMain("Besar");
                        setKategoriSub("Rutin");
                      } else if (row.kategori === "Besar Khusus") {
                        setKategoriMain("Besar");
                        setKategoriSub("Khusus");
                      }
                    }}
                  >
                    <th
                      scope="row"
                      className="px-2 sm:px-6 py-3 font-medium text-neutral-600 text-heading whitespace-nowrap text-center"
                    >
                      {idx + 1}
                    </th>
                    <td className="px-2 sm:px-6 py-3 text-neutral-600">
                      <span>{row.nama}</span>
                    </td>
                    <td className="px-2 sm:px-6 py-3 text-neutral-600 whitespace-nowrap">{row.kategori}</td>
                    <td className="px-2 sm:px-6 py-3 text-neutral-600 whitespace-nowrap">
                      {row.tanggalDisplay && row.tanggalDisplay.trim()
                        ? row.tanggalDisplay
                        : "-"}
                    </td>
                    <td className="px-2 sm:px-6 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={row.isActive}
                        disabled={isLeftPanelLocked}
                        onChange={
                          isLeftPanelLocked
                            ? undefined
                            : () => {
                                const newVal = !row.isActive;
                                setSoSchedules((prev) =>
                                  prev.map((r) =>
                                    r.id === row.id
                                      ? {
                                          ...r,
                                          isActive: newVal,
                                        }
                                      : r
                                  )
                                );
                                setLeftScheduleDirty(true);
                              }
                        }
                      />
                    </td>
                  </tr>
                ));
              })()}
            </tbody>
          </table>
          <div className="flex justify-end px-3 sm:px-6 py-2 sm:py-3 border-t bg-white">
            <button
              type="button"
              onClick={handleSaveLeftSchedules}
              disabled={!leftScheduleDirty}
              className={`px-4 py-1.5 rounded-md text-sm font-semibold transition-colors ${
                leftScheduleDirty
                  ? "bg-orange-500 text-white hover:bg-orange-600"
                  : "bg-gray-300 text-white cursor-not-allowed"
              }`}
            >
              Simpan
            </button>
          </div>
        </div>
        </div>

        {/* Panel kanan: layout putih untuk detail setting */}
        <div className="flex-1 bg-white rounded-lg border shadow-sm p-4 sm:p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3 gap-3">
            <h2 className="text-sm sm:text-base font-semibold text-gray-800">
              Detail Setting
            </h2>

            <div className="flex items-center gap-2">
              <div className="relative" ref={kategoriWrapperRef}>
                <button
                  type="button"
                  onClick={
                    isRightPanelLocked ? undefined : () => setShowKategoriMenu((prev) => !prev)
                  }
                  disabled={isRightPanelLocked}
                  className="inline-flex items-center justify-center px-4 py-2 rounded-md border border-gray-300 text-xs sm:text-sm font-semibold text-gray-700 bg-stone-100 whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  Kategori
                </button>

                {!isRightPanelLocked && showKategoriMenu && (
                  <>
                    {/* Dropdown utama di bawah tombol */}
                    <div className="absolute left-1/2 -translate-x-1/2 mt-2 bg-white border border-gray-200 rounded-md shadow-lg z-40 max-w-xs">
                      <div className="py-1 min-w-[140px]">
                        {["Bahan Baku", "Peralatan", "Besar"].map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              setKategoriMain(opt as "Bahan Baku" | "Peralatan" | "Besar");
                              if (opt !== "Besar") {
                                setKategoriSub("");
                                setShowKategoriMenu(false);
                              }
                            }}
                            className={`block w-full px-4 py-2 text-left text-xs sm:text-sm hover:bg-gray-100 text-neutral-500 ${
                              kategoriMain === opt ? "bg-gray-100 font-semibold" : ""
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Popup terpisah untuk sub-opsi Besar */}
                    {kategoriMain === "Besar" && (
                      <div className="absolute -translate-x-1/2 translate-x-[150px] ml-[-25px] mt-15 bg-white border border-gray-200 rounded-md shadow-lg z-40 min-w-[80px]">
                        <div className="py-1">
                          {["Rutin", "Khusus"].map((sub) => (
                            <button
                              key={sub}
                              type="button"
                              onClick={() => {
                                setKategoriSub(sub as "Rutin" | "Khusus");
                                setShowKategoriMenu(false);
                              }}
                              className={`block w-full px-4 py-2 text-left text-xs sm:text-sm hover:bg-gray-100 text-neutral-500 ${
                                kategoriSub === sub ? "bg-gray-100 font-semibold" : ""
                              }`}
                            >
                              {sub}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
              <div className="relative" ref={aturModeWrapperRef}>
                <button
                  type="button"
                  onClick={
                    isRightPanelLocked ? undefined : () => setShowAturModeMenu((prev) => !prev)
                  }
                  disabled={isRightPanelLocked}
                  className="inline-flex items-center justify-center px-4 py-2 rounded-md bg-orange-500 text-white text-xs sm:text-sm font-semibold whitespace-nowrap disabled:bg-gray-300 disabled:cursor-not-allowed"
                >
                  Atur SO
                </button>

                {!isRightPanelLocked && showAturModeMenu && (
                  <div className="absolute right-0 mt-2 bg-white border border-gray-200 rounded-md shadow-lg z-40 w-44 py-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (!hasKategoriSelected) {
                          setAturBarangWarning("Pilih Kategori Terlebih Dahulu");
                          return;
                        }
                        setAturBarangWarning("");
                        const key = getCurrentKategoriKey();
                        if (!key) return;
                        const existing = soItemsByKategori[key] || [];

                        const existingIds = existing
                          .map((it: any) => {
                            const raw = it.item_id ?? it.id ?? it.sku ?? "";
                            return String(raw || "");
                          })
                          .filter((id: string) => id); // buang yang kosong
                        setSelectedBarangIds(existingIds);
                        setAturMode("barang");
                        setShowAturModeMenu(false);
                        setShowAturModal(true);
                      }}
                      className={`block w-full px-4 py-2 text-left text-xs sm:text-sm hover:bg-gray-100 ${
                        hasKategoriSelected ? "text-gray-700" : "text-gray-400"
                      }`}
                    >
                      Atur Barang
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        // Mode toleransi waktu SO
                        setAturMode("tolerance");
                        setShowAturModeMenu(false);
                        setShowAturModal(true);
                      }}
                      className="block w-full px-4 py-2 text-left text-xs sm:text-sm hover:bg-gray-100 text-gray-700"
                    >
                      + Waktu
                    </button>
                    {aturBarangWarning && (
                      <div className="px-4 pt-1 pb-2 text-[11px] text-red-500">
                        {aturBarangWarning}
                      </div>
                    )}                    
                  </div>
                )}
              </div>
            </div>
          </div>
          {/* Konten detail sesuai kategori */}
          <div className="mt-3 flex-1 overflow-auto">
            {!kategoriMain && (
              <p className="text-xs sm:text-sm text-gray-400">
                Pilih kategori terlebih dahulu untuk melihat tabel Stock Opname.
              </p>
            )}

            {kategoriMain === "Bahan Baku" && (
              <div className="bg-neutral-primary-soft border border-neutral-200 rounded-lg p-3">
                <h3 className="text-xs sm:text-sm font-semibold text-gray-800 mb-2">
                  Stock Opname Bahan Baku
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm text-left text-body">
                    <thead className="bg-stone-200 text-neutral-600">
                      <tr>
                        <th className="px-3 py-2 text-center">No</th>
                        <th className="px-3 py-2 text-center">Nama Barang</th>
                        <th className="px-3 py-2 text-center">Satuan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(soItemsByKategori["BAHAN_BAKU"] || []).length === 0 ? (
                        <tr className="bg-white">
                          <td className="px-3 py-2 text-center text-neutral-600">-</td>
                          <td className="px-3 py-2 text-neutral-600">(belum ada barang dipilih)</td>
                          <td className="px-3 py-2 text-center text-neutral-600">-</td>
                        </tr>
                      ) : (
                        (soItemsByKategori["BAHAN_BAKU"] || []).map((item: any, idx: number) => (
                          <tr key={String(item.id ?? item.item_id ?? idx)} className="bg-white">
                            <td className="px-3 py-2 text-center text-neutral-600">{idx + 1}</td>
                            <td className="px-3 py-2 text-neutral-600">
                              {item.name || item.item_name || "(Tanpa nama)"}
                            </td>
                            <td className="px-3 py-2 text-center text-neutral-600">
                              {item.unit_name || item.unit || "-"}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {kategoriMain === "Peralatan" && (
              <div className="bg-neutral-primary-soft border border-neutral-200 rounded-lg p-3">
                <h3 className="text-xs sm:text-sm font-semibold text-gray-800 mb-2">
                  Stock Opname Peralatan
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm text-left text-body">
                    <thead className="bg-stone-200 text-neutral-600">
                      <tr>
                        <th className="px-3 py-2 text-center">No</th>
                        <th className="px-3 py-2 text-center">Nama Barang</th>
                        <th className="px-3 py-2 text-center">Satuan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(soItemsByKategori["PERALATAN"] || []).length === 0 ? (
                        <tr className="bg-white">
                          <td className="px-3 py-2 text-center text-neutral-600">-</td>
                          <td className="px-3 py-2 text-neutral-600">(belum ada barang dipilih)</td>
                          <td className="px-3 py-2 text-center text-neutral-600">-</td>
                        </tr>
                      ) : (
                        (soItemsByKategori["PERALATAN"] || []).map((item: any, idx: number) => (
                          <tr key={String(item.id ?? item.item_id ?? idx)} className="bg-white">
                            <td className="px-3 py-2 text-center text-neutral-600">{idx + 1}</td>
                            <td className="px-3 py-2 text-neutral-600">
                              {item.name || item.item_name || "(Tanpa nama)"}
                            </td>
                            <td className="px-3 py-2 text-center text-neutral-600">
                              {item.unit_name || item.unit || "-"}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {kategoriMain === "Besar" && kategoriSub === "Rutin" && (
              <div className="space-y-3">
                <div className="bg-neutral-primary-soft border border-neutral-200 rounded-lg p-3">
                  <h3 className="text-xs sm:text-sm font-semibold text-gray-800 mb-2">
                    Stock Opname Besar Rutin - Bahan Baku
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs sm:text-sm text-left text-body">
                      <thead className="bg-stone-200 text-neutral-600">
                        <tr>
                          <th className="px-3 py-2 text-center">No</th>
                          <th className="px-3 py-2 text-center">Nama Barang</th>
                          <th className="px-3 py-2 text-center">Satuan</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(() => {
                          const all = soItemsByKategori["BESAR_RUTIN"] || [];
                          const filtered = all.filter(
                            (it: any) =>
                              (it.category_name || "").toString().toLowerCase() === "bahan baku"
                          );
                          if (filtered.length === 0) {
                            return (
                              <tr className="bg-white">
                                <td className="px-3 py-2 text-center text-neutral-600">-</td>
                                <td className="px-3 py-2 text-neutral-600">(belum ada barang dipilih)</td>
                                <td className="px-3 py-2 text-center text-neutral-600">-</td>
                              </tr>
                            );
                          }
                          return filtered.map((item: any, idx: number) => (
                            <tr
                              key={String(item.id ?? item.item_id ?? idx)}
                              className="bg-white"
                            >
                              <td className="px-3 py-2 text-center text-neutral-600">{idx + 1}</td>
                              <td className="px-3 py-2 text-neutral-600 text-center">
                                {item.name || item.item_name || "(Tanpa nama)"}
                              </td>
                              <td className="px-3 py-2 text-center text-neutral-600">
                                {item.unit_name || item.unit || "-"}
                              </td>
                            </tr>
                          ));
                        })()}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-neutral-primary-soft border border-neutral-200 rounded-lg p-3">
                  <h3 className="text-xs sm:text-sm font-semibold text-gray-800 mb-2">
                    Stock Opname Besar Rutin - Peralatan
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs sm:text-sm text-left text-body">
                      <thead className="bg-stone-200 text-neutral-600">
                        <tr>
                          <th className="px-3 py-2 text-center">No</th>
                          <th className="px-3 py-2 text-center">Nama Barang</th>
                          <th className="px-3 py-2 text-center">Satuan</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(() => {
                          const all = soItemsByKategori["BESAR_RUTIN"] || [];
                          const filtered = all.filter(
                            (it: any) =>
                              (it.category_name || "").toString().toLowerCase() === "peralatan"
                          );
                          if (filtered.length === 0) {
                            return (
                              <tr className="bg-white">
                                <td className="px-3 py-2 text-center text-gray-400">-</td>
                                <td className="px-3 py-2 text-gray-400">(belum ada barang dipilih)</td>
                                <td className="px-3 py-2 text-center text-gray-400">-</td>
                              </tr>
                            );
                          }
                          return filtered.map((item: any, idx: number) => (
                            <tr
                              key={String(item.id ?? item.item_id ?? idx)}
                              className="bg-white"
                            >
                              <td className="px-3 py-2 text-center text-neutral-600">{idx + 1}</td>
                              <td className="px-3 py-2 text-center text-neutral-600">
                                {item.name || item.item_name || "(Tanpa nama)"}
                              </td>
                              <td className="px-3 py-2 text-center text-neutral-600">
                                {item.unit_name || item.unit || "-"}
                              </td>
                            </tr>
                          ));
                        })()}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {kategoriMain === "Besar" && kategoriSub === "Khusus" && (
              <div className="space-y-3">
                <div className="bg-neutral-primary-soft border border-neutral-200 rounded-lg p-3">
                  <h3 className="text-xs sm:text-sm font-semibold text-gray-800 mb-2">
                    Stock Opname Besar Khusus - Bahan Baku
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs sm:text-sm text-left text-body">
                      <thead className="bg-stone-200 text-neutral-600">
                        <tr>
                          <th className="px-3 py-2 text-center">No</th>
                          <th className="px-3 py-2">Nama Barang</th>
                          <th className="px-3 py-2 text-center">Satuan</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(() => {
                          const all = soItemsByKategori["BESAR_KHUSUS"] || [];
                          const filtered = all.filter(
                            (it: any) =>
                              (it.category_name || "").toString().toLowerCase() === "bahan baku"
                          );
                          if (filtered.length === 0) {
                            return (
                              <tr className="bg-white">
                                <td className="px-3 py-2 text-center text-neutral-600">-</td>
                                <td className="px-3 py-2 text-neutral-600">(belum ada barang dipilih)</td>
                                <td className="px-3 py-2 text-center text-neutral-600">-</td>
                              </tr>
                            );
                          }
                          return filtered.map((item: any, idx: number) => (
                            <tr
                              key={String(item.id ?? item.item_id ?? idx)}
                              className="bg-white"
                            >
                              <td className="px-3 py-2 text-center text-neutral-600">{idx + 1}</td>
                              <td className="px-3 py-2 text-neutral-600">
                                {item.name || item.item_name || "(Tanpa nama)"}
                              </td>
                              <td className="px-3 py-2 text-center text-neutral-600">
                                {item.unit_name || item.unit || "-"}
                              </td>
                            </tr>
                          ));
                        })()}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-neutral-primary-soft border border-neutral-200 rounded-lg p-3">
                  <h3 className="text-xs sm:text-sm font-semibold text-gray-800 mb-2">
                    Stock Opname Besar Khusus - Peralatan
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs sm:text-sm text-left text-body">
                      <thead className="bg-stone-200 text-neutral-600">
                        <tr>
                          <th className="px-3 py-2 text-center">No</th>
                          <th className="px-3 py-2">Nama Barang</th>
                          <th className="px-3 py-2 text-center">Satuan</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(() => {
                          const all = soItemsByKategori["BESAR_KHUSUS"] || [];
                          const filtered = all.filter(
                            (it: any) =>
                              (it.category_name || "").toString().toLowerCase() === "peralatan"
                          );
                          if (filtered.length === 0) {
                            return (
                              <tr className="bg-white">
                                <td className="px-3 py-2 text-center text-neutral-600">-</td>
                                <td className="px-3 py-2 text-neutral-600">(belum ada barang dipilih)</td>
                                <td className="px-3 py-2 text-center text-neutral-600">-</td>
                              </tr>
                            );
                          }
                          return filtered.map((item: any, idx: number) => (
                            <tr
                              key={String(item.id ?? item.item_id ?? idx)}
                              className="bg-white"
                            >
                              <td className="px-3 py-2 text-center text-neutral-600">{idx + 1}</td>
                              <td className="px-3 py-2 text-neutral-600">
                                {item.name || item.item_name || "(Tanpa nama)"}
                              </td>
                              <td className="px-3 py-2 text-center text-neutral-600">
                                {item.unit_name || item.unit || "-"}
                              </td>
                            </tr>
                          ));
                        })()}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {showAturModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-4 p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-gray-900">
                {aturMode === "barang" ? "Atur Barang" : "Atur Jadwal"}
              </h3>
            </div>

            {aturMode === "jadwal" ? (
              editingNamaSoKategori ? (
                <div className="space-y-3 mb-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">
                      Nama SO
                    </label>
                    <input
                      type="text"
                      value={aturNamaSo}
                      onChange={(e) => setAturNamaSo(e.target.value)}
                      className="w-full px-3 py-2 border rounded-md text-sm text-gray-800"
                      placeholder="Isi nama SO..."
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3 mb-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">
                      Nama SO
                    </label>
                    <input
                      type="text"
                      value={aturNamaSo}
                      onChange={(e) => setAturNamaSo(e.target.value)}
                      className="w-full px-3 py-2 border rounded-md text-sm text-gray-800"
                      placeholder="Isi nama SO bebas..."
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Kategori
                    </label>
                    <select
                      value={aturKategori}
                      onChange={(e) => setAturKategori(e.target.value)}
                      className="w-full px-3 py-2 border rounded-md text-sm text-gray-800 bg-white"
                    >
                      <option value="">Pilih kategori...</option>
                      <option value="Bahan Baku">Bahan Baku</option>
                      <option value="Peralatan">Peralatan</option>
                      <option value="Besar Rutin">Besar Rutin</option>
                      <option value="Besar Khusus">Besar Khusus</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Periode
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="date"
                        value={aturPeriodeMonth}
                        onChange={(e) => {
                          const value = e.target.value;
                          setAturPeriodeMonth(value);
                          if (!value || !aturPeriodeDay) {
                            setAturPeriodeDates([]);
                            return;
                          }
                          const parts = value.split("-");
                          const yearStr = parts[0];
                          const monthStr = parts[1];
                          const year = parseInt(yearStr || "0", 10);
                          const month = parseInt(monthStr || "0", 10);
                          if (!year || !month) {
                            setAturPeriodeDates([]);
                            return;
                          }
                          const dayMap: Record<string, number> = {
                            Senin: 1,
                            Selasa: 2,
                            Rabu: 3,
                            Kamis: 4,
                            Jumat: 5,
                            Sabtu: 6,
                            Minggu: 0,
                          };
                          const targetDow = dayMap[aturPeriodeDay] ?? -1;
                          const dates: string[] = [];
                          for (let d = 1; d <= 31; d += 1) {
                            const current = new Date(year, month - 1, d);
                            if (current.getMonth() !== month - 1) break;
                            if (current.getDay() === targetDow) {
                              const mm = String(month).padStart(2, "0");
                              const dd = String(d).padStart(2, "0");
                              dates.push(`${year}-${mm}-${dd}`);
                            }
                          }
                          setAturPeriodeDates(dates);
                        }}
                        className="px-3 py-2 border rounded-md text-sm text-gray-800 w-1/2"
                      />
                      <select
                        value={aturPeriodeDay}
                        onChange={(e) => {
                          const value = e.target.value as
                            | "Senin"
                            | "Selasa"
                            | "Rabu"
                            | "Kamis"
                            | "Jumat"
                            | "Sabtu"
                            | "Minggu"
                            | "";
                          setAturPeriodeDay(value);
                          if (!value || !aturPeriodeMonth) {
                            setAturPeriodeDates([]);
                            return;
                          }
                          const parts = aturPeriodeMonth.split("-");
                          const yearStr = parts[0];
                          const monthStr = parts[1];
                          const year = parseInt(yearStr || "0", 10);
                          const month = parseInt(monthStr || "0", 10);
                          if (!year || !month) {
                            setAturPeriodeDates([]);
                            return;
                          }
                          const dayMap: Record<string, number> = {
                            Senin: 1,
                            Selasa: 2,
                            Rabu: 3,
                            Kamis: 4,
                            Jumat: 5,
                            Sabtu: 6,
                            Minggu: 0,
                          };
                          const targetDow = dayMap[value] ?? -1;
                          const dates: string[] = [];
                          for (let d = 1; d <= 31; d += 1) {
                            const current = new Date(year, month - 1, d);
                            if (current.getMonth() !== month - 1) break;
                            if (current.getDay() === targetDow) {
                              const mm = String(month).padStart(2, "0");
                              const dd = String(d).padStart(2, "0");
                              dates.push(`${year}-${mm}-${dd}`);
                            }
                          }
                          setAturPeriodeDates(dates);
                        }}
                        className="px-3 py-2 border rounded-md text-sm text-gray-800 w-1/2 bg-white"
                      >
                        <option value="">Pilih hari...</option>
                        <option value="Senin">Senin</option>
                        <option value="Selasa">Selasa</option>
                        <option value="Rabu">Rabu</option>
                        <option value="Kamis">Kamis</option>
                        <option value="Jumat">Jumat</option>
                        <option value="Sabtu">Sabtu</option>
                        <option value="Minggu">Minggu</option>
                      </select>
                    </div>
                    {aturPeriodeMonth && aturPeriodeDay && (
                      <div className="mt-2 text-[11px] text-gray-600 break-words">
                        {aturPeriodeDates.length === 0
                          ? "Tidak ada tanggal yang cocok di bulan ini."
                          : `Tanggal: ${aturPeriodeDates
                              .map((dt) => {
                                const parts = dt.split("-");
                                const rawDay = parts[2] || dt;
                                const parsed = parseInt(rawDay, 10);
                                return Number.isNaN(parsed) ? rawDay : String(parsed);
                              })
                              .join(", ")}`}
                      </div>
                    )}
                  </div>
                </div>
              )
            ) : aturMode === "tolerance" ? (
              <div className="space-y-3 mb-4">
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">
                    Banyak Waktu (hari)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={toleranceDays}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === "" || /^\d+$/.test(v)) {
                        setToleranceDays(v);
                      }
                    }}
                    className="w-full px-3 py-2 border rounded-md text-sm text-gray-800"
                    placeholder="Misal: 3"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">
                    Catatan
                  </label>
                  <textarea
                    value={toleranceNote}
                    onChange={(e) => setToleranceNote(e.target.value)}
                    className="w-full px-3 py-2 border rounded-md text-sm text-gray-800 resize-none min-h-[80px]"
                    placeholder="Catatan tambahan (opsional)"
                  />
                </div>
              </div>
            ) : (
              <div className="mb-4 space-y-3">
                {(() => {
                  const filteredBarangItems = barangItems.filter((item) => {
                    const categoryName = (item.category_name || "").toString().toLowerCase();

                    if (kategoriMain === "Bahan Baku") {
                      if (categoryName !== "bahan baku") return false;
                    } else if (kategoriMain === "Peralatan") {
                      if (categoryName !== "peralatan") return false;
                    } else if (kategoriMain === "Besar") {
                      // Untuk Besar Rutin & Besar Khusus, tampilkan semua barang
                      // dari kategori Bahan Baku dan Peralatan.
                      if (categoryName !== "bahan baku" && categoryName !== "peralatan") {
                        return false;
                      }
                    }

                    const q = barangSearch.trim().toLowerCase();
                    if (!q) return true;
                    const name = (item.name || item.item_name || "").toString().toLowerCase();
                    const sku = (item.sku || "").toString().toLowerCase();
                    return name.includes(q) || sku.includes(q);
                  });

                  return (
                    <>
                      <div className="relative">
                        {/* Checkbox pilih semua ditaruh di dalam search bar */}
                        <input
                          type="checkbox"
                          className="h-3.5 w-3.5 rounded border-gray-300 text-orange-500 focus:ring-orange-500 absolute left-2 top-1/2 -translate-y-1/2"
                          checked={
                            filteredBarangItems.length > 0 &&
                            filteredBarangItems.every((item) => {
                              const rawId = item.id || item.item_id || item.sku || "";
                              const itemId = String(rawId);
                              return selectedBarangIds.includes(itemId);
                            })
                          }
                          onChange={(e) => {
                            if (e.target.checked) {
                              const allIds = filteredBarangItems.map((item) => {
                                const rawId = item.id || item.item_id || item.sku || "";
                                return String(rawId);
                              });
                              setSelectedBarangIds(allIds);
                            } else {
                              const idsToClear = new Set(
                                filteredBarangItems.map((item) => {
                                  const rawId = item.id || item.item_id || item.sku || "";
                                  return String(rawId);
                                })
                              );
                              setSelectedBarangIds((prev) =>
                                prev.filter((id) => !idsToClear.has(id))
                              );
                            }
                          }}
                        />
                        <input
                          type="text"
                          value={barangSearch}
                          onChange={(e) => setBarangSearch(e.target.value)}
                          className="w-full pl-8 pr-3 py-2 border rounded-md text-sm text-gray-800"
                          placeholder="Cari nama barang atau SKU..."
                        />
                      </div>

                      <div className="border rounded-md max-h-72 overflow-auto mt-3">
                        {barangLoading ? (
                          <div className="px-3 py-4 text-xs text-gray-500 text-center">
                            Memuat daftar barang...
                          </div>
                        ) : barangItems.length === 0 ? (
                          <div className="px-3 py-4 text-xs text-gray-500 text-center">
                            Tidak ada data barang.
                          </div>
                        ) : filteredBarangItems.length === 0 ? (
                          <div className="px-3 py-4 text-xs text-gray-500 text-center">
                            Tidak ada barang yang cocok dengan filter.
                          </div>
                        ) : (
                          <ul className="divide-y divide-gray-100">
                            {filteredBarangItems.map((item) => {
                              const rawId = item.id || item.item_id || item.sku || "";
                              const itemId = String(rawId);
                              const checked = selectedBarangIds.includes(itemId);
                              return (
                                <li
                                  key={itemId}
                                  className="px-3 py-2 text-xs sm:text-sm flex items-center justify-between gap-2 cursor-pointer hover:bg-gray-50"
                                  onClick={() => {
                                    setSelectedBarangIds((prev) =>
                                      prev.includes(itemId)
                                        ? prev.filter((id) => id !== itemId)
                                        : [...prev, itemId]
                                    );
                                  }}
                                >
                                  <div className="flex items-center gap-2 flex-1 min-w-0">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => {
                                        setSelectedBarangIds((prev) =>
                                          prev.includes(itemId)
                                            ? prev.filter((id) => id !== itemId)
                                            : [...prev, itemId]
                                        );
                                      }}
                                      className="h-3.5 w-3.5 rounded border-gray-300 text-orange-500 focus:ring-orange-500 flex-shrink-0"
                                    />
                                    <div className="flex-1 min-w-0">
                                      <div className="font-medium text-gray-800 truncate">
                                        {item.name || item.item_name || "(Tanpa nama)"}
                                      </div>
                                      <div className="text-[11px] text-gray-500 truncate">  
                                        SKU: {item.sku || "-"}
                                      </div>
                                    </div>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    </>
                  );
                })()}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={closeAturModal}
                className="px-3 py-1.5 rounded-md border text-sm text-gray-700 hover:bg-gray-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (aturMode === "tolerance") {
                    const trimmed = toleranceDays.trim();
                    const num = trimmed === "" ? NaN : Number(trimmed);
                    if (!Number.isInteger(num) || num < 0) {
                      // Nilai tidak valid, abaikan simpan.
                      return;
                    }

                    try {
                      await fetch("/api/warehouse/so-tolerance", {
                        method: "POST",
                        headers: {
                          "Content-Type": "application/json",
                          Accept: "application/json",
                        },
                        body: JSON.stringify({
                          tolerance_days: num,
                          note: toleranceNote,
                        }),
                      }).catch(() => undefined);
                    } catch (e) {
                      console.error("Gagal menyimpan tolerance SO:", e);
                    }

                    closeAturModal();
                    return;
                  }

                  if (aturMode === "barang") {
                    const key = getCurrentKategoriKey();
                    if (key) {
                      const selected = barangItems.filter((item) => {
                        const rawId = item.id || item.item_id || item.sku || "";
                        const itemId = String(rawId);
                        if (!selectedBarangIds.includes(itemId)) return false;

                        const categoryName = (item.category_name || "").toString().toLowerCase();
                        if (kategoriMain === "Bahan Baku") {
                          return categoryName === "bahan baku";
                        }
                        if (kategoriMain === "Peralatan") {
                          return categoryName === "peralatan";
                        }
                        if (kategoriMain === "Besar") {
                          return (
                            categoryName === "bahan baku" || categoryName === "peralatan"
                          );
                        }
                        return true;
                      });

                      setSoItemsByKategori((prev) => ({
                        ...prev,
                        [key]: selected,
                      }));

                      // Simpan juga ke backend sebagai item wajib SO per kategori
                      try {
                        // Helper untuk kirim satu kategori detail ke API
                        const sendForCategory = async (
                          soCategory: string,
                          itemsForCategory: any[]
                        ) => {
                          const itemIds = itemsForCategory
                            .map((it) => String(it.item_id ?? it.id ?? ""))
                            .filter((id) => !!id);
                          await fetch("/api/warehouse/item-required-so", {
                            method: "POST",
                            headers: {
                              "Content-Type": "application/json",
                              Accept: "application/json",
                            },
                            body: JSON.stringify({
                              so_category: soCategory,
                              item_ids: itemIds,
                            }),
                          }).catch(() => undefined);
                        };

                        if (key === "BAHAN_BAKU") {
                          await sendForCategory("bahan_baku", selected);
                        } else if (key === "PERALATAN") {
                          await sendForCategory("peralatan", selected);
                        } else if (key === "BESAR_RUTIN") {
                          const bb = selected.filter(
                            (it: any) =>
                              (it.category_name || "").toString().toLowerCase() === "bahan baku"
                          );
                          const alat = selected.filter(
                            (it: any) =>
                              (it.category_name || "").toString().toLowerCase() === "peralatan"
                          );
                          if (bb.length > 0) {
                            await sendForCategory("besar_rutin_bahan_baku", bb);
                          }
                          if (alat.length > 0) {
                            await sendForCategory("besar_rutin_peralatan", alat);
                          }
                        } else if (key === "BESAR_KHUSUS") {
                          const bb = selected.filter(
                            (it: any) =>
                              (it.category_name || "").toString().toLowerCase() === "bahan baku"
                          );
                          const alat = selected.filter(
                            (it: any) =>
                              (it.category_name || "").toString().toLowerCase() === "peralatan"
                          );
                          if (bb.length > 0) {
                            await sendForCategory("besar_khusus_bahan_baku", bb);
                          }
                          if (alat.length > 0) {
                            await sendForCategory("besar_khusus_peralatan", alat);
                          }
                        }
                      } catch (err) {
                        console.error("Gagal menyimpan item wajib SO ke server:", err);
                      }
                    }

                    // Setelah berhasil menyimpan pilihan barang, tutup modal Atur Barang
                    closeAturModal();
                  } else if (aturMode === "jadwal") {
                    const nama = aturNamaSo.trim();
                    const kategori = aturKategori.trim();

                    if (!kategori) {
                      closeAturModal();
                      return;
                    }

                    // Jika sedang mode rename (ikon edit), hanya ganti nama di state,
                    // tanpa mengubah jadwal atau kirim ke backend.
                    if (editingNamaSoKategori) {
                      setSoSchedules((prev) =>
                        prev.map((row) =>
                          row.kategori === editingNamaSoKategori
                            ? { ...row, nama: nama || row.nama }
                            : row
                        )
                      );
                      setEditingNamaSoKategori(null);
                      closeAturModal();
                      return;
                    }

                    // Mode normal: buat / update jadwal sekaligus kirim ke backend
                    // Buat ringkasan tanggal dari periode yang dipilih
                    let tanggalDisplay = "";
                    if (aturPeriodeDay && aturPeriodeMonth) {
                      if (aturPeriodeDates.length > 0) {
                        // Jika terlalu banyak tanggal, tampilkan ringkasan pendek
                        if (aturPeriodeDates.length > 5) {
                          tanggalDisplay = `${aturPeriodeDay} (${aturPeriodeDates.length} tanggal di bulan ini)`;
                        } else {
                          tanggalDisplay = aturPeriodeDates.join(", ");
                        }
                      } else {
                        tanggalDisplay = `${aturPeriodeDay} (tidak ada tanggal cocok)`;
                      }
                    }

                    setSoSchedules((prev) => {
                      const existingIndex = prev.findIndex(
                        (row) => row.kategori === kategori
                      );

                      // Jika sudah ada jadwal untuk kategori ini, update barisnya
                      if (existingIndex !== -1) {
                        return prev.map((row, idx) => {
                          if (idx !== existingIndex) return row;
                          return {
                            ...row,
                            nama: nama || row.nama,
                            tanggalDisplay: tanggalDisplay || row.tanggalDisplay,
                            scheduleType: leftScheduleType,
                          };
                        });
                      }

                      // Jika belum ada, tambahkan baris baru
                      const newRow = {
                        id:
                          prev.length > 0
                            ? String(prev[prev.length - 1].id)
                            : "1",
                        nama: nama || kategori,
                        kategori,
                        tanggalDisplay: tanggalDisplay || "-",
                        scheduleType: leftScheduleType,
                        isActive: true,
                      };
                      return [...prev, newRow];
                    });

                    // Simpan juga pengaturan jadwal SO ke backend (tabel stock_opname_date)
                    try {
                      const categoryKey = (() => {
                        if (kategori === "Bahan Baku") return "bahan_baku";
                        if (kategori === "Peralatan") return "peralatan";
                        if (kategori === "Besar Rutin") return "besar_rutin";
                        if (kategori === "Besar Khusus") return "besar_khusus";
                        return "";
                      })();

                      if (categoryKey) {
                        // Tentukan pola jadwal berdasarkan tipe (harian/tanggal)
                        let dayOfWeek: string | null = null;
                        let dayOfMonth: number | null = null;

                        if (leftScheduleType === "harian") {
                          // Pakai hari yang dipilih di dropdown Periode
                          dayOfWeek = aturPeriodeDay || null;
                          dayOfMonth = null;
                        } else if (leftScheduleType === "tanggal") {
                          // Pakai tanggal (1-31) dari input date Periode
                          if (aturPeriodeMonth) {
                            const dt = new Date(aturPeriodeMonth);
                            const d = dt.getDate();
                            if (!Number.isNaN(d) && d >= 1 && d <= 31) {
                              dayOfMonth = d;
                            }
                          }
                          dayOfWeek = null;
                        }

                        await fetch("/api/warehouse/so-date", {
                          method: "POST",
                          headers: {
                            "Content-Type": "application/json",
                            Accept: "application/json",
                          },
                          body: JSON.stringify({
                            so_category: categoryKey,
                            schedule_type: leftScheduleType,
                            day_of_week: dayOfWeek,
                            day_of_month: dayOfMonth,
                          }),
                        }).catch(() => undefined);
                      }
                    } catch (err) {
                      console.error("Gagal menyimpan pengaturan jadwal SO ke server:", err);
                    }

                    closeAturModal();
                  }
                }}
                className="px-3 py-1.5 rounded-md bg-orange-500 text-white text-sm font-semibold hover:bg-orange-600"
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}

      {leftSaveSuccess && (
        <div className="fixed right-4 bottom-4 z-40">
          <div className="bg-white border border-green-300 shadow-lg rounded-lg px-4 py-3 flex items-center gap-3 min-w-[220px]">
            <div className="flex-1 text-sm text-green-700">
              Jadwal SO berhasil disimpan.
            </div>
            <button
              type="button"
              onClick={() => setLeftSaveSuccess(false)}
              className="text-xs font-semibold text-green-700 hover:text-green-900"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
