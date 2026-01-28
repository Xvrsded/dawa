"use client";

import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";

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
  // Snapshot item per kategori yang sedang DITAMPILKAN di tabel Barang (terkait tombol Tampilkan)
  const [viewSoItemsByKategori, setViewSoItemsByKategori] = useState<Record<string, any[]>>({});
  const [showKategoriMenu, setShowKategoriMenu] = useState(false);
  const [showAturModeMenu, setShowAturModeMenu] = useState(false);
  const [aturBarangWarning, setAturBarangWarning] = useState("");
  const [leftSaveSuccess, setLeftSaveSuccess] = useState(false);
  const [kategoriMain, setKategoriMain] = useState<"Bahan Baku" | "Peralatan" | "Besar" | "">("");
  const [kategoriSub, setKategoriSub] = useState<"Rutin" | "Khusus" | "">("");
  const [selectedKategoriOption, setSelectedKategoriOption] = useState<string>("");
  const [categories, setCategories] = useState<
    { id: string; code: string; name: string; default_frequency: string }[]
  >([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [leftKategoriFilter, setLeftKategoriFilter] = useState<
    "" | "Bahan Baku" | "Peralatan" | "Besar Rutin" | "Besar Khusus"
  >("");
  // Tipe jadwal yang sedang DIPILIH di header Waktu
  const [leftScheduleType, setLeftScheduleType] =
    useState<"harian" | "tanggal" | "akhir_bulan">("harian");
  // Tipe jadwal yang dipakai untuk MENAMPILKAN tabel jadwal (commit ketika Tampilkan diklik)
  const [viewScheduleType, setViewScheduleType] =
    useState<"harian" | "tanggal" | "akhir_bulan">("harian");
  const [soSchedules, setSoSchedules] = useState<
    {
      id: string;
      nama: string;
      kategori: string;
      tanggalDisplay: string;
      scheduleType: "harian" | "tanggal" | "akhir_bulan";
      isActive: boolean;
      soCategoryCode: string;
    }[]
  >([]);
  const [leftScheduleDirty, setLeftScheduleDirty] = useState(false);
  const [showLeftKategoriMenu, setShowLeftKategoriMenu] = useState(false);
  const [showLeftScheduleMenu, setShowLeftScheduleMenu] = useState(false);
  const isLeftPanelLocked = false;
  const isRightPanelLocked = false;
  const [activeResultTab, setActiveResultTab] = useState<"jadwal" | "barang">("barang");
  const [pageLoading, setPageLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [showSaveConfirm, setShowSaveConfirm] = useState<boolean>(false);
  // hasShown: apakah hasil untuk kategori saat ini sudah diminta tampil?
  // hasShownOnce: apakah user sudah pernah menekan Tampilkan minimal sekali (kategori apa pun)?
  const [hasShown, setHasShown] = useState(false);
  const [hasShownOnce, setHasShownOnce] = useState(false);

  // State kategori yang sedang DITAMPILKAN di tabel hasil (bisa berbeda dengan pilihan dropdown saat user mengganti kategori).
  const [viewKategoriMain, setViewKategoriMain] = useState<string>("");
  const [viewKategoriSub, setViewKategoriSub] = useState<string>("");
  const [viewSelectedKategoriOption, setViewSelectedKategoriOption] = useState<string | null>(null);
  const [itemsReloadToken, setItemsReloadToken] = useState(0);
  const kategoriWrapperRef = useRef<HTMLDivElement | null>(null);
  const aturModeWrapperRef = useRef<HTMLDivElement | null>(null);
  const leftKategoriHeaderRef = useRef<HTMLTableCellElement | null>(null);

  const now = new Date();
  const currentMonthYearLabel = now.toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });

  const renderTableRows = () => {
  const key = getViewKategoriKey();
  
  // LOGIKA TAB BARANG
  if (activeResultTab === "barang") {
    const items = (key && viewSoItemsByKategori[key]) || [];
    
    if (items.length === 0) {
      return (
        <tr className="bg-white">
          <td colSpan={3} className="px-4 py-8 text-center text-gray-400 italic">
            Belum ada barang yang dipilih untuk kategori ini
          </td>
        </tr>
      );
    }

    return items.map((item: any, idx: number) => (
      <tr key={item.id ?? item.item_id ?? idx} className="hover:bg-blue-50/30 transition-colors">
        <td className="px-4 py-3 text-center text-gray-500 font-medium">{idx + 1}</td>
        <td className="px-4 py-3 text-gray-800">{item.name || item.item_name || "-"}</td>
        <td className="px-4 py-3 text-gray-700">
          {item.category_label || item.category_name || "-"}
        </td>
        <td className="px-4 py-3 text-center text-gray-600">{item.unit_name || item.unit || "-"}</td>
      </tr>
    ));
  }

  // LOGIKA TAB JADWAL
  const currentKategoriLabel = (() => {
    if (viewKategoriMain === "Bahan Baku") return "Bahan Baku";
    if (viewKategoriMain === "Peralatan") return "Peralatan";
    if (viewKategoriMain === "Besar" && viewKategoriSub === "Rutin") return "Besar Rutin";
    if (viewKategoriMain === "Besar" && viewKategoriSub === "Khusus") return "Besar Khusus";
    return "";
  })();

  const currentSoCategoryCode = (() => {
    if (!viewSelectedKategoriOption) return null;
    const label = viewSelectedKategoriOption;
    if (label === "Bahan Baku Harian") return "bahan_baku_harian";
    if (label === "Bahan Baku Mingguan") return "bahan_baku_mingguan";
    if (label === "Peralatan") return "peralatan";
    if (label === "Besar Rutin") return "besar_rutin";
    if (label === "Besar Khusus") return "besar_khusus";
    return null;
  })();

    const filteredSchedules = soSchedules.filter((r) => {
      if (currentKategoriLabel && r.kategori !== currentKategoriLabel) return false;
      if (r.scheduleType !== viewScheduleType) return false;
      if (currentSoCategoryCode && r.soCategoryCode !== currentSoCategoryCode) return false;
      return true;
    });

    if (filteredSchedules.length === 0) {
      return (
        <tr>
          <td colSpan={3} className="px-4 py-8 text-center text-gray-400 italic">
            Jadwal tidak ditemukan untuk kriteria ini
          </td>
        </tr>
      );
    }

    return filteredSchedules.map((row, idx) => (
      <tr key={row.id} className="hover:bg-blue-50/30 transition-colors">
        <td className="px-4 py-3 text-center text-gray-500 font-medium">{idx + 1}</td>
        <td className="px-4 py-3 text-center text-gray-800 font-medium">{row.tanggalDisplay || "-"}</td>
        <td className="px-4 py-3 text-center">
          <input
            type="checkbox"
            checked={row.isActive}
            onChange={() => {
              setSoSchedules((prev) =>
                prev.map((r) => (r.id === row.id ? { ...r, isActive: !row.isActive } : r))
              );
              setLeftScheduleDirty(true);
            }}
            className="h-4 w-4 text-emerald-600 rounded border-gray-300 focus:ring-emerald-500 cursor-pointer"
          />
        </td>
      </tr>
    ));
  };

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

  // Load master_stock_opname_category once for mapping label -> id
  useEffect(() => {
    const loadCategories = async () => {
      try {
        const res = await fetch("/api/warehouse/so-category", { cache: "no-store" });
        const json = await res.json().catch(() => null);
        if (res.ok && json?.success && Array.isArray(json.data)) {
          setCategories(
            json.data.map((row: any) => ({
              id: String(row.id),
              code: String(row.code),
              name: String(row.name),
              default_frequency: String(row.default_frequency),
            }))
          );
        } else {
          setCategories([]);
        }
      } catch (e) {
        console.error("Error fetching master_stock_opname_category:", e);
        setCategories([]);
      } finally {
        setPageLoading(false);
      }
    };

    loadCategories();
  }, []);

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
            // Gunakan so_category_code dari API untuk menentukan label kategori jadwal
            const code = String(row.so_category_code || row.so_category || "").toLowerCase();
            const kategori = (() => {
              if (code === "bahan_baku_harian" || code === "bahan_baku_mingguan") {
                return "Bahan Baku" as const;
              }
              if (code === "peralatan") return "Peralatan" as const;
              if (code === "besar_rutin") return "Besar Rutin" as const;
              if (code === "besar_khusus") return "Besar Khusus" as const;
              return "";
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
              soCategoryCode: code,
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
          soCategoryCode: string;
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
      } finally {
        setPageLoading(false);
      }
    };

    loadInitialSchedules();
  }, []);

  useEffect(() => {
    // Hanya jalan saat user memilih header 'Tanggal'
    if (leftScheduleType !== "tanggal") return;

    setSoSchedules((prev) => {
      // Cari semua jadwal harian aktif hanya untuk kategori yang memang butuh turunan ke tanggal
      // yaitu: bahan_baku_mingguan dan peralatan. Jangan sentuh bahan_baku_harian.
      const activeHarianByKategori: Record<string, string[]> = {};

      prev.forEach((row) => {
        if (
          row.scheduleType === "harian" &&
          row.isActive &&
          (row.soCategoryCode === "bahan_baku_mingguan" || row.soCategoryCode === "peralatan") &&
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
        // dan hanya untuk soCategoryCode yang memang menggunakan rule turunan tanggal dari harian.
        if (
          row.scheduleType !== "tanggal" ||
          !(row.kategori in allowedDatesByKategori) ||
          !(
            row.soCategoryCode === "bahan_baku_mingguan" ||
            row.soCategoryCode === "peralatan"
          )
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

  // Kontrol kanan (Waktu & + Atur Item) baru boleh dipakai setelah hasil kategori
  // dikomit lewat tombol Tampilkan (hasShown true & viewSelectedKategoriOption terisi).
  const canUseRightControls = hasKategoriSelected && hasShown && !!viewSelectedKategoriOption;

  const getCurrentKategoriKey = () => {
    if (kategoriMain === "Bahan Baku") return "BAHAN_BAKU";
    if (kategoriMain === "Peralatan") return "PERALATAN";
    if (kategoriMain === "Besar" && kategoriSub === "Rutin") return "BESAR_RUTIN";
    if (kategoriMain === "Besar" && kategoriSub === "Khusus") return "BESAR_KHUSUS";
    return "";
  };

  // Kategori key untuk hasil tampilan (mengacu ke viewKategoriMain/Sub)
  const getViewKategoriKey = () => {
    if (viewKategoriMain === "Bahan Baku") return "BAHAN_BAKU";
    if (viewKategoriMain === "Peralatan") return "PERALATAN";
    if (viewKategoriMain === "Besar" && viewKategoriSub === "Rutin") return "BESAR_RUTIN";
    if (viewKategoriMain === "Besar" && viewKategoriSub === "Khusus") return "BESAR_KHUSUS";
    return "";
  };

  // Mapping label kategori UI -> so_category code untuk API jadwal (so-date, so-schedule-set)
  const getScheduleSoCategoryCode = (): string | null => {
    if (!selectedKategoriOption) return null;
    const label = selectedKategoriOption;
    if (label === "Bahan Baku Harian") return "bahan_baku_harian";
    if (label === "Bahan Baku Mingguan") return "bahan_baku_mingguan";
    if (label === "Peralatan") return "peralatan";
    if (label === "Besar Rutin") return "besar_rutin";
    if (label === "Besar Khusus") return "besar_khusus";
    return null;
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
  // Default filter & tipe jadwal kiri per kombinasi kategori:
  // - Bahan Baku Harian   -> Tanggal
  // - Bahan Baku Mingguan -> Harian
  // - Peralatan           -> Akhir Bulan
  // - Besar Rutin         -> Akhir Bulan
  // - Besar Khusus        -> Tanggal
  useEffect(() => {
    if (kategoriMain === "Bahan Baku") {
      setLeftKategoriFilter("Bahan Baku");

      // Bedakan antara sub-kategori Bahan Baku Harian vs Mingguan berdasarkan label kategori yang dipilih
      if (selectedKategoriOption === "Bahan Baku Mingguan") {
        setLeftScheduleType("harian");
      } else {
        // Default untuk Bahan Baku Harian (atau jika belum jelas): tanggal
        setLeftScheduleType("tanggal");
      }
      return;
    }

    if (kategoriMain === "Peralatan") {
      setLeftKategoriFilter("Peralatan");
      setLeftScheduleType("akhir_bulan");
      return;
    }

    if (kategoriMain === "Besar" && kategoriSub === "Rutin") {
      setLeftKategoriFilter("Besar Rutin");
      setLeftScheduleType("akhir_bulan");
      return;
    }

    if (kategoriMain === "Besar" && kategoriSub === "Khusus") {
      setLeftKategoriFilter("Besar Khusus");
      setLeftScheduleType("tanggal");
      return;
    }
  }, [kategoriMain, kategoriSub, selectedKategoriOption]);

  const performSaveLeftSchedules = async () => {
    setSaving(true);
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
    } finally {
      setSaving(false);
    }
  };

  const handleSaveLeftSchedules = () => {
    setShowSaveConfirm(true);
  };

  // Load item wajib SO untuk panel kanan berdasarkan kategori YANG DITAMPILKAN (view),
  // dan hanya setelah user menekan Tampilkan. Hasilnya disimpan ke viewSoItemsByKategori
  // agar daftar di tabel Barang hanya berubah setelah Tampilkan.
  useEffect(() => {
    if (!hasShown || !viewSelectedKategoriOption) return;

    const key = getViewKategoriKey();
    if (!key) return;

    const loadRequiredItems = async () => {
      try {
        // Helper kecil untuk fetch by so_category
        const fetchByCategory = async (soCategory: string) => {
          const res = await fetch(
            `/api/warehouse/item-required-so?so_category=${encodeURIComponent(soCategory)}`
          );
          const json = await res.json().catch(() => null);
          if (!res.ok || !json?.success || !Array.isArray(json.data)) return [] as any[];
          return json.data as any[];
        };

        let merged: any[] = [];

        // Tentukan so_category berdasar kategori VIEW yang dikomit
        if (key === "BAHAN_BAKU") {
          const label = viewSelectedKategoriOption;
          const code = label === "Bahan Baku Mingguan" ? "bahan_baku_mingguan" : "bahan_baku_harian";
          merged = await fetchByCategory(code);
        } else if (key === "PERALATAN") {
          merged = await fetchByCategory("peralatan");
        } else if (key === "BESAR_RUTIN") {
          merged = await fetchByCategory("besar_rutin");
        } else if (key === "BESAR_KHUSUS") {
          merged = await fetchByCategory("besar_khusus");
        }

        // Simpan sebagai data master per kategori
        setSoItemsByKategori((prev) => ({
          ...prev,
          [key]: merged,
        }));

        // Dan sebagai snapshot tampilan untuk tabel Barang
        setViewSoItemsByKategori((prev) => ({
          ...prev,
          [key]: merged,
        }));
      } catch (err) {
        console.error("Error loading item_required_so for panel kanan:", err);
      }
    };

    loadRequiredItems();
  }, [hasShown, viewKategoriMain, viewKategoriSub, viewSelectedKategoriOption, itemsReloadToken]);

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
      <div className="mb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Kiri: Kategori & Waktu */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Tombol Kategori */}
            <div className="relative" ref={kategoriWrapperRef}>
              <button
                type="button"
                disabled={isRightPanelLocked}
                onClick={() => setShowKategoriMenu((p) => !p)}
                className="px-4 py-2 rounded-md bg-stone-200 hover:bg-stone-300 text-xs sm:text-sm font-semibold text-black"
              >
                {selectedKategoriOption || "Kategori"}
              </button>

              {!isRightPanelLocked && showKategoriMenu && (
                <div className="absolute z-40 mt-2 bg-white border rounded-md shadow">
                  {[
                    "Bahan Baku Harian",
                    "Bahan Baku Mingguan",
                    "Peralatan",
                    "Besar Rutin",
                    "Besar Khusus",
                  ].map((opt) => (
                    <button
                      key={opt}
                      className="block w-full px-4 py-2 text-left text-xs sm:text-sm hover:bg-gray-100 text-black"
                      onClick={() => {
                        // Jika sudah ada kategori terpilih tapi hasil belum pernah ditampilkan,
                        // jangan izinkan pindah kategori dulu sampai user menekan Tampilkan.
                        if (selectedKategoriOption && !hasShown && selectedKategoriOption !== opt) {
                          return;
                        }

                        // Ketika benar-benar mengganti kategori (atau memilih pertama kali),
                        // tandai bahwa hasil belum ditampilkan untuk kategori baru.
                        if (selectedKategoriOption !== opt) {
                          setHasShown(false);
                        }

                        setSelectedKategoriOption(opt);

                        // Mapping label -> kode kategori di master_stock_opname_category
                        const labelToCode: Record<string, string> = {
                          "Bahan Baku Harian": "bahan_baku_harian",
                          "Bahan Baku Mingguan": "bahan_baku_mingguan",
                          Peralatan: "peralatan",
                          "Besar Rutin": "besar_rutin",
                          "Besar Khusus": "besar_khusus",
                        };
                        const code = labelToCode[opt];
                        if (code) {
                          const cat = categories.find((c) => c.code === code);
                          setSelectedCategoryId(cat ? cat.id : null);
                        } else {
                          setSelectedCategoryId(null);
                        }

                        // Set kategoriMain / kategoriSub untuk konfigurasi & panel kanan (pilihan user)
                        if (opt === "Bahan Baku Harian" || opt === "Bahan Baku Mingguan") {
                          setKategoriMain("Bahan Baku");
                          setKategoriSub("");
                        } else if (opt === "Peralatan") {
                          setKategoriMain("Peralatan");
                          setKategoriSub("");
                        } else if (opt === "Besar Rutin") {
                          setKategoriMain("Besar");
                          setKategoriSub("Rutin");
                        } else if (opt === "Besar Khusus") {
                          setKategoriMain("Besar");
                          setKategoriSub("Khusus");
                        }

                        // Default tipe jadwal per kategori (pilihan header Waktu)
                        if (opt === "Bahan Baku Harian") {
                          setLeftScheduleType("tanggal");
                        } else if (opt === "Bahan Baku Mingguan") {
                          setLeftScheduleType("harian");
                        } else if (opt === "Peralatan" || opt === "Besar Rutin") {
                          setLeftScheduleType("akhir_bulan");
                        } else if (opt === "Besar Khusus") {
                          setLeftScheduleType("tanggal");
                        }

                        setShowKategoriMenu(false);
                      }}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Tombol Waktu */}
            <div className="relative" ref={aturModeWrapperRef}>
              <button
                type="button"
                disabled={!canUseRightControls || isRightPanelLocked}
                onClick={() => {
                  if (!canUseRightControls) {
                    setAturBarangWarning("Tekan Tampilkan terlebih dahulu");
                    return;
                  }
                  setShowAturModeMenu((p) => !p);
                }}
                className="px-4 py-2 rounded-md bg-stone-200 hover:bg-stone-300 text-xs sm:text-sm font-semibold text-black disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {leftScheduleType === "harian"
                  ? "Mingguan"
                  : leftScheduleType === "tanggal"
                  ? "Harian"
                  : "Bulanan"}
                <span className="ml-1 text-[10px]">▼</span>
              </button>

              {!isRightPanelLocked && showAturModeMenu && (
                <div className="absolute z-40 mt-2 bg-white border rounded-md shadow w-40 py-1">
                  {(() => {
                    // Jika kategori = Bahan Baku Harian atau Besar Khusus, hanya izinkan opsi 'tanggal'.
                    const options: ("harian" | "tanggal" | "akhir_bulan")[] =
                      selectedKategoriOption === "Bahan Baku Harian" ||
                      selectedKategoriOption === "Besar Khusus"
                        ? ["tanggal"]
                        : ["harian", "tanggal", "akhir_bulan"];

                    return options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={async () => {
                          const soCategoryCode = getScheduleSoCategoryCode();
                          setLeftScheduleType(opt as "harian" | "tanggal" | "akhir_bulan");
                          setShowAturModeMenu(false);

                          // Simpan pilihan jadwal aktif ke stock_opname_schedule_setting jika kategori valid
                          if (!soCategoryCode) return;
                          try {
                            await fetch("/api/warehouse/so-schedule-set", {
                              method: "POST",
                              headers: {
                                "Content-Type": "application/json",
                              },
                              body: JSON.stringify({
                                so_category: soCategoryCode,
                                active_schedule_type: opt,
                              }),
                            });
                          } catch (e) {
                            console.error("Error saving stock_opname_schedule_setting:", e);
                          }
                        }}
                        className={`block w-full px-4 py-2 text-left text-xs sm:text-sm hover:bg-gray-100 text-black ${
                          leftScheduleType === opt ? "bg-gray-100 font-semibold" : ""
                        }`}
                      >
                        {opt === "harian" ? "Mingguan" : opt === "tanggal" ? "Harian" : "Bulanan"}
                      </button>
                    ));
                  })()}
                </div>
              )}
            </div>
          </div>

          {/* Kanan: + Atur Item, + Toleransi & Tampilkan */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!canUseRightControls || isRightPanelLocked}
              onClick={() => {
                if (!canUseRightControls) {
                  setAturBarangWarning("Tekan Tampilkan terlebih dahulu");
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
                  .filter((id: string) => id);
                setSelectedBarangIds(existingIds);
                setAturMode("barang");
                setShowAturModal(true);
              }}
              className="px-4 py-2 rounded-md bg-blue-200 hover:bg-blue-300 text-xs sm:text-sm font-semibold text-black disabled:opacity-60 disabled:cursor-not-allowed"
            >
              + Atur Item
            </button>

            <button
              type="button"
              onClick={async () => {
                setAturMode("tolerance");
                try {
                  const res = await fetch("/api/warehouse/so-tolerance", {
                    method: "POST",
                    headers: {
                      "Content-Type": "application/json",
                      Accept: "application/json",
                    },
                    body: JSON.stringify({}),
                  });
                  const json = await res.json().catch(() => null);
                  if (res.ok && json?.success && json.data) {
                    const days = json.data.tolerance_days;
                    setToleranceDays(
                      days === null || days === undefined
                        ? "0"
                        : String(days)
                    );
                    setToleranceNote(json.data.note ?? "");
                  } else {
                    setToleranceDays("0");
                    setToleranceNote("");
                  }
                } catch {
                  setToleranceDays("0");
                  setToleranceNote("");
                }
                setShowAturModal(true);
              }}
              className="px-4 py-2 rounded-md bg-purple-200 hover:bg-purple-300 text-xs sm:text-sm font-semibold text-black"
            >
              + Toleransi
            </button>

            <button
              type="button"
              onClick={() => {
                // Commit kategori terpilih menjadi kategori tampilan
                setViewSelectedKategoriOption(selectedKategoriOption ?? null);
                setViewKategoriMain(kategoriMain);
                setViewKategoriSub(kategoriSub);

                // Commit juga tipe jadwal yang sedang dipilih ke tampilan tabel jadwal
                setViewScheduleType(leftScheduleType);

                // Paksa reload daftar item untuk kategori view dari backend
                setItemsReloadToken((prev) => prev + 1);

                setHasShown(true);
                setHasShownOnce(true);
              }}
              className="px-4 py-2 rounded-md bg-orange-500 text-white text-xs sm:text-sm font-semibold"
            >
              Tampilkan
            </button>
          </div>
        </div>
      </div>

      {(pageLoading || saving) && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/30 backdrop-blur-sm">
          <div className="flex flex-col items-center justify-center bg-white/80 rounded-lg px-6 py-4 shadow-lg">
            <div className="w-10 h-10 border-4 border-blue-200 border-t-blue-500 rounded-full animate-spin mb-3" />
            <p className="text-xs font-semibold text-gray-700">
              {pageLoading ? "Memuat data Master Setting SO..." : "Menyimpan perubahan..."}
            </p>
          </div>
        </div>
      )}

      {showSaveConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-sm mx-4 p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-2">Konfirmasi Perubahan Jadwal</h3>
            <p className="text-xs text-gray-600 mb-4">
              Yakin dengan perubahannya?
            </p>
            <div className="flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setShowSaveConfirm(false)}
                className="px-3 py-1.5 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  setShowSaveConfirm(false);
                  await performSaveLeftSchedules();
                }}
                className="px-3 py-1.5 rounded-md bg-orange-500 text-white font-semibold hover:bg-orange-600"
              >
                Yakin
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col gap-4">
        <div className="flex-1 bg-white rounded-lg border shadow-sm flex flex-col overflow-hidden">
          {/* 1. HEADER PANEL */}
          <div className="px-5 py-4 border-b flex items-center justify-between bg-gray-50/50">
            <div>
              <span className="text-md sm:text-md font-semibold text-gray-800">
                {currentMonthYearLabel}
              </span>
            </div>

            {/* Switcher Tab yang lebih tegas */}
            {hasShown && kategoriMain && (
              <div className="flex bg-gray-200 p-1 rounded-xl relative">
                {["jadwal", "barang"].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveResultTab(tab as "jadwal" | "barang")}
                    className={`relative z-10 px-4 py-1.5 rounded-lg text-xs font-bold transition-colors duration-300 flex-1 sm:flex-none min-w-[80px] ${
                      activeResultTab === tab ? "text-blue-600" : "text-gray-500 hover:text-gray-700"
                    }`}
                  >
                    {/* Label Tab */}
                    <span className="relative z-20 capitalize">{tab}</span>

                    {/* Background Putih yang Sliding */}
                    {activeResultTab === tab && (
                      <motion.div
                        layoutId="activeTab"
                        className="absolute inset-0 bg-white rounded-lg shadow-sm z-10"
                        transition={{ type: "spring", bounce: 0.2, duration: 0.5 }}
                      />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 2. KONTEN UTAMA */}
          <div className="flex-1 overflow-auto">
            {!hasShownOnce ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-10">
                <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mb-3">
                  <span className="text-gray-400">?</span>
                </div>
                <p className="text-sm text-gray-500 max-w-[200px]">
                  Pilih kategori dan atur jadwal, lalu tekan <span className="text-orange-500 font-semibold">Tampilkan</span>.
                </p>
              </div>
            ) : (
              <table className="w-full text-xs sm:text-sm text-left border-collapse">
                {/* Header Tabel Sticky */}
                <thead className="bg-gray-50 sticky top-0 z-10 border-b shadow-sm">
                  <tr>
                    <th className="px-4 py-3 font-semibold text-gray-600 w-12 text-center">No</th>
                    {activeResultTab === "barang" ? (
                      <>
                        <th className="px-4 py-3 font-semibold text-gray-600">Nama Item</th>
                        <th className="px-4 py-3 font-semibold text-gray-600">Kategori</th>
                        <th className="px-4 py-3 font-semibold text-gray-600 text-center">Satuan</th>
                      </>
                    ) : (
                      <>
                        <th className="px-4 py-3 font-semibold text-gray-600 text-center">Waktu Pelaksanaan</th>
                        <th className="px-4 py-3 font-semibold text-gray-600 text-center">Status Aktif</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {/* Render Rows (Pindahkan logika filter ke function terpisah untuk kerapihan) */}
                  {renderTableRows()}
                </tbody>
              </table>
            )}
          </div>

          {/* 3. FOOTER ACTION */}
          <div className="p-4 border-t bg-gray-50 flex justify-between items-center">
            <span className="text-[10px] text-gray-400 uppercase tracking-wider font-medium">
              {leftScheduleDirty ? "" : ""}
            </span>
            <button
              type="button"
              onClick={handleSaveLeftSchedules}
              disabled={!leftScheduleDirty}
              className="px-6 py-2 rounded-md bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:bg-gray-200 disabled:text-gray-400 transition-all shadow-sm"
            >
              Simpan Perubahan
            </button>
          </div>
        </div>
      </div>

      {showAturModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-4 p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-gray-900">
                {aturMode === "barang"
                  ? "Atur Barang"
                  : aturMode === "tolerance"
                  ? "Atur Toleransi"
                  : "Atur Jadwal"}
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
                          soCategoryCode: string,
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
                              // so_category sekarang di-backend dianggap sebagai master_stock_opname_category.code
                              so_category: soCategoryCode,
                              item_ids: itemIds,
                            }),
                          }).catch(() => undefined);
                        };

                        if (key === "BAHAN_BAKU") {
                          // Ikuti pilihan kategori: Harian vs Mingguan
                          const code =
                            selectedKategoriOption === "Bahan Baku Mingguan"
                              ? "bahan_baku_mingguan"
                              : "bahan_baku_harian";
                          await sendForCategory(code, selected);
                        } else if (key === "PERALATAN") {
                          await sendForCategory("peralatan", selected);
                        } else if (key === "BESAR_RUTIN") {
                          await sendForCategory("besar_rutin", selected);
                        } else if (key === "BESAR_KHUSUS") {
                          await sendForCategory("besar_khusus", selected);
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

                      // Jika belum ada, tambahkan baris baru.
                      // soCategoryCode tidak diketahui untuk baris yang baru dibuat manual di modal ini,
                      // sehingga diisi string kosong agar tidak mengganggu logika yang memakai soCategoryCode.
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
                        soCategoryCode: "",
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
