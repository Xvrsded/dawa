"use client";

import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { useEffect, useMemo, useState } from "react";

type Outlet = {
  id: string;
  code?: string | null;
  name: string;
};

type OutletKeeper = {
  id: string;
  outlet_id: string;
  full_name: string;
  wa_number?: string | null;
};

type KeeperWithOutlet = OutletKeeper & {
  outlet_name: string;
  outlet_code: string;
};

function formatRupiah(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(safe);
}

function parseNumber(input: string): number {
  const cleaned = String(input || "")
    .replace(/[^0-9.,-]/g, "")
    .replace(/\./g, "")
    .replace(/,/g, ".");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function formatDateLocal(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function parseDateLocal(value: string): Date | null {
  if (!value) return null;
  const [y, m, d] = value.split("-").map((x) => Number(x));
  if (!y || !m || !d) return null;
  const dt = new Date(y, m - 1, d);
  if (!Number.isFinite(dt.getTime())) return null;
  return dt;
}

export default function SlipGajiPage() {
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [keepers, setKeepers] = useState<OutletKeeper[]>([]);

  const [showKeeperModal, setShowKeeperModal] = useState(false);
  const [keeperSearch, setKeeperSearch] = useState("");
  const [keepersLoading, setKeepersLoading] = useState(false);

  const [selectedKeeper, setSelectedKeeper] = useState<OutletKeeper | null>(null);

  const [bonusBulanan, setBonusBulanan] = useState<string>("");
  const [bonusHarian, setBonusHarian] = useState<string>("");
  const [bonusLoading, setBonusLoading] = useState(false);
    // ...existing code...

    const [uangMakan, setUangMakan] = useState<string>("");
    const [uangTraining, setUangTraining] = useState<string>("");
    const [potonganKasbon, setPotonganKasbon] = useState<string>("");
    const [hppPersen, setHppPersen] = useState<string>("");
    const [potonganHpp, setPotonganHpp] = useState<string>("");
    const [baseSalary, setBaseSalary] = useState<number>(0);

    const [meName, setMeName] = useState<string>("");
    const [hrName, setHrName] = useState<string>("");
    const [attendanceDaysThisMonth, setAttendanceDaysThisMonth] = useState<number>(0);
    const [isGeneratingExcel, setIsGeneratingExcel] = useState<boolean>(false);

    const [range, setRange] = useState<{ start: string; end: string }>(() => {
      const now = new Date();
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      return { start: formatDateLocal(start), end: formatDateLocal(end) };
    });

    // Fetch & sum bonus harian/bulanan dari API saat karyawan/range berubah
    useEffect(() => {
      const fetchAndSumBonus = async () => {
        if (!selectedKeeper?.id || !range.start || !range.end) {
          setBonusBulanan("");
          setBonusHarian("");
          return;
        }
        setBonusLoading(true);
        try {
          const params = (type) =>
            `outlet_keeper_id=${selectedKeeper.id}&bonus_type=${type}&start=${range.start}&end=${range.end}`;
          // Fetch bonus bulanan
          const resBulanan = await fetch(`/api/outlet-keeper-bonus?${params("monthly")}`);
          const jsonBulanan = await resBulanan.json().catch(() => ({}));
          const rowsBulanan = (jsonBulanan?.data || []) as any[];
          const sumBulanan = rowsBulanan.reduce((acc, r) => acc + Number(r.bonus || 0), 0);
          setBonusBulanan(sumBulanan ? String(sumBulanan) : "0");

          // Fetch bonus harian
          const resHarian = await fetch(`/api/outlet-keeper-bonus?${params("daily")}`);
          const jsonHarian = await resHarian.json().catch(() => ({}));
          const rowsHarian = (jsonHarian?.data || []) as any[];
          const sumHarian = rowsHarian.reduce((acc, r) => acc + Number(r.bonus || 0), 0);
          setBonusHarian(sumHarian ? String(sumHarian) : "0");
        } catch {
          setBonusBulanan("");
          setBonusHarian("");
        } finally {
          setBonusLoading(false);
        }
      };
      fetchAndSumBonus();
    }, [selectedKeeper?.id, range.start, range.end]);


  const daysInSelectedPeriod = useMemo(() => {
    if (!range.start || !range.end) return 0;
    const s = parseDateLocal(range.start);
    const e = parseDateLocal(range.end);
    if (!s || !e) return 0;

    if (s.getFullYear() === e.getFullYear() && s.getMonth() === e.getMonth()) {
      return new Date(s.getFullYear(), s.getMonth() + 1, 0).getDate();
    }

    const oneDay = 24 * 60 * 60 * 1000;
    const diff = Math.floor((e.getTime() - s.getTime()) / oneDay) + 1;
    return diff > 0 ? diff : 0;
  }, [range.end, range.start]);

  useEffect(() => {
    const loadOutlets = async () => {
      try {
        const res = await fetch("/api/outlet?limit=1000");
        const json = await res.json().catch(() => ({}));
        const rows = (json?.data || []) as any[];
        setOutlets(
          rows.map((r) => ({
            id: String(r.id),
            code: r.code ?? null,
            name: String(r.name || ""),
          }))
        );
      } catch {
        setOutlets([]);
      }
    };
    loadOutlets();
  }, []);

  useEffect(() => {
    const loadMe = async () => {
      try {
        const res = await fetch("/api/auth/me");
        const json = await res.json().catch(() => ({}));
        const name =
          (json?.user?.full_name && String(json.user.full_name)) ||
          (json?.user?.username && String(json.user.username)) ||
          "";
        setMeName(name);
      } catch {
        setMeName("");
        setHrName("");
      }
    };
    loadMe();
  }, []);

  useEffect(() => {
    if (!selectedKeeper?.id) {
      setAttendanceDaysThisMonth(0);
      return;
    }

    if (!range.start || !range.end) {
      setAttendanceDaysThisMonth(0);
      return;
    }

    const controller = new AbortController();
    const loadAttendance = async () => {
      try {
        const params = new URLSearchParams();
        params.set("start", range.start);
        params.set("end", range.end);
        params.set("outlet_keeper_id", String(selectedKeeper.id));

        const res = await fetch(`/api/outlet-attendance?${params.toString()}`, {
          signal: controller.signal,
        });
        const json = await res.json().catch(() => ({}));
        const rows = (json?.data || []) as any[];
        const hadir = rows.filter((r) => {
          const st = String(r?.status || "").trim().toLowerCase();
          return st === "hadir" || st === "present" || st === "late";
        }).length;
        setAttendanceDaysThisMonth(hadir);
      } catch (e: any) {
        if (e?.name !== "AbortError") setAttendanceDaysThisMonth(0);
      }
    };

    loadAttendance();
    return () => controller.abort();
  }, [range.end, range.start, selectedKeeper?.id]);

  useEffect(() => {
    if (!selectedKeeper?.id) {
      setBaseSalary(0);
      return;
    }

    const controller = new AbortController();
    const loadBaseSalary = async () => {
      try {
        const params = new URLSearchParams();
        if (selectedKeeper.outlet_id) params.set("outlet_id", String(selectedKeeper.outlet_id));
        if (selectedKeeper.full_name) params.set("q", selectedKeeper.full_name);

        const res = await fetch(`/api/outlet-keeper-salary?${params.toString()}`, {
          signal: controller.signal,
        });
        const json = await res.json().catch(() => ({}));
        const rows = (json?.data || []) as any[];
        const match = rows.find(
          (r) => String(r?.outlet_keeper_id || "") === String(selectedKeeper.id)
        );
        setBaseSalary(Number(match?.base_salary || 0));
      } catch (e: any) {
        if (e?.name !== "AbortError") setBaseSalary(0);
      }
    };

    loadBaseSalary();
    return () => controller.abort();
  }, [selectedKeeper?.id, selectedKeeper?.outlet_id, selectedKeeper?.full_name]);

  const handleGenerateExcel = async () => {
    if (!selectedKeeper) return;
    if (isGeneratingExcel) return;

    if (!range.start || !range.end) {
      alert("Rentang tanggal belum valid.");
      return;
    }

    setIsGeneratingExcel(true);
    try {
      const now = new Date();
      const bulanSaatIni = new Intl.DateTimeFormat("id-ID", { month: "long" }).format(now);

      const res = await fetch("/images/templates/Template Slip Gaji.xlsx");
      if (!res.ok) throw new Error(`Gagal mengambil template (HTTP ${res.status})`);
      const buffer = await res.arrayBuffer();

      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(buffer);

      const replaceMap: Record<string, string> = {
        "(Nama Karyawan)": selectedKeeper.full_name || "",
        "(Nama Outlet)": selectedOutlet?.name || "",
        "(No Cabang)": String(selectedOutlet?.code || ""),
        "(No HP Penjaga Outlet)": String(selectedKeeper.wa_number || ""),
        "(29/31 HARI)": `(${attendanceDaysThisMonth}/${daysInSelectedPeriod} HARI)`,
        "(Bulan saat ini)": bulanSaatIni,
        "(Nama Dari User Yang Sedang Login)": hrName || "",
      };

      wb.eachSheet((ws) => {
        ws.eachRow({ includeEmpty: true }, (row) => {
          row.eachCell({ includeEmpty: true }, (cell) => {
            const v = cell.value as any;
            if (typeof v === "string" && v) {
              let next = v;
              for (const [key, val] of Object.entries(replaceMap)) {
                if (next.includes(key)) next = next.split(key).join(val);
              }
              if (next !== v) cell.value = next;
            }
          });
        });
      });

      const out = await wb.xlsx.writeBuffer();
      const fileName = `Slip Gaji - ${selectedKeeper.full_name || "Karyawan"}.xlsx`;
      saveAs(
        new Blob([out], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
        fileName
      );
    } catch (e: any) {
      alert(e?.message || "Gagal generate Excel");
    } finally {
      setIsGeneratingExcel(false);
    }
  };

  useEffect(() => {
    if (!showKeeperModal) return;
    const controller = new AbortController();
    const loadKeepers = async () => {
      try {
        setKeepersLoading(true);
        const res = await fetch(`/api/outlet-keeper`, {
          signal: controller.signal,
        });
        const json = await res.json().catch(() => ({}));
        const rows = (json?.data || []) as any[];
        setKeepers(
          rows.map((r) => ({
            id: String(r.id || ""),
            outlet_id: String(r.outlet_id || ""),
            full_name: String(r.full_name || ""),
            wa_number: r.wa_number ? String(r.wa_number) : null,
          }))
        );
      } catch (e: any) {
        if (e?.name !== "AbortError") setKeepers([]);
      } finally {
        setKeepersLoading(false);
      }
    };
    loadKeepers();
    return () => controller.abort();
  }, [showKeeperModal]);

  const selectedOutlet = useMemo(() => {
    if (!selectedKeeper) return null;
    const outletId = selectedKeeper.outlet_id;
    return outlets.find((o) => String(o.id) === String(outletId)) || null;
  }, [outlets, selectedKeeper]);

  const filteredKeepers = useMemo<KeeperWithOutlet[]>(() => {
    const enriched = keepers.map((k) => {
      const outlet = outlets.find((o) => String(o.id) === String(k.outlet_id));
      return {
        ...k,
        outlet_name: String(outlet?.name || ""),
        outlet_code: String(outlet?.code || ""),
      };
    });

    const q = keeperSearch.trim().toLowerCase();
    if (!q) return enriched;

    return enriched.filter((k) => {
      const fields = [k.full_name, k.outlet_name, k.outlet_code, String(k.wa_number || "")];
      return fields.some((field) => field.toLowerCase().includes(q));
    });
  }, [keeperSearch, keepers, outlets]);

  const nTotalGaji = useMemo(
    () => (Number.isFinite(baseSalary) ? baseSalary : 0) * attendanceDaysThisMonth,
    [attendanceDaysThisMonth, baseSalary]
  );
  const nBonusBulanan = useMemo(() => parseNumber(bonusBulanan), [bonusBulanan]);
  const nBonusHarian = useMemo(() => parseNumber(bonusHarian), [bonusHarian]);
  const nUangMakan = useMemo(() => parseNumber(uangMakan), [uangMakan]);
  const nUangTraining = useMemo(() => parseNumber(uangTraining), [uangTraining]);
  const nPotonganKasbon = useMemo(
    () => parseNumber(potonganKasbon),
    [potonganKasbon]
  );
  const nPotonganHpp = useMemo(() => parseNumber(potonganHpp), [potonganHpp]);

  const totalBonus = useMemo(
    () => nBonusBulanan + nBonusHarian + nUangMakan + nUangTraining,
    [nBonusBulanan, nBonusHarian, nUangMakan, nUangTraining]
  );
  const totalPotongan = useMemo(
    () => nPotonganKasbon + nPotonganHpp,
    [nPotonganKasbon, nPotonganHpp]
  );
  const thp = useMemo(() => nTotalGaji + totalBonus - totalPotongan, [nTotalGaji, totalBonus, totalPotongan]);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-lg border border-[#e6eef7] p-6">
        <h1 className="text-lg font-semibold text-[#1d2430]">Slip Gaji</h1>
        <div className="mt-4">
          <label className="block text-sm mb-1">Pilih Karyawan</label>
          <button
            type="button"
            onClick={() => {
              setKeeperSearch("");
              setShowKeeperModal(true);
            }}
            className="border border-[#e6eef7] rounded-lg px-3 py-2 w-full text-left bg-white hover:bg-[#fafcff]"
          >
            {selectedKeeper ? selectedKeeper.full_name : "Pilih karyawan..."}
          </button>
          {!selectedKeeper && (
            <div className="mt-2 text-xs text-[#7a8190]">
              Pilih karyawan terlebih dahulu sebelum slip gaji ditampilkan.
            </div>
          )}
        </div>
      </div>

      {selectedKeeper && (
        <div className="space-y-4">
          <div className="bg-white rounded-lg border border-[#e6eef7] p-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-sm mb-1">Dari</label>
                <input
                  type="date"
                  value={range.start}
                  onChange={(e) => setRange((r) => ({ ...r, start: e.target.value }))}
                  className="border border-[#e6eef7] rounded-lg px-3 py-2 w-full"
                />
              </div>
              <div>
                <label className="block text-sm mb-1">Sampai</label>
                <input
                  type="date"
                  value={range.end}
                  onChange={(e) => setRange((r) => ({ ...r, end: e.target.value }))}
                  className="border border-[#e6eef7] rounded-lg px-3 py-2 w-full"
                />
              </div>
              <div className="sm:flex sm:items-end">
                <div className="text-xs text-[#7a8190] sm:ml-auto">
                  Total hadir: {attendanceDaysThisMonth} hari
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-[#e6eef7] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#eef2f7]">
              <div className="text-sm text-[#7a8190]">Ringkasan Slip Gaji</div>
              <div className="text-base font-semibold text-[#1d2430]">
                {selectedKeeper.full_name}
              </div>
            </div>

          <div className="p-6 overflow-auto">
            <div className="min-w-[560px]">
              <div className="grid grid-cols-2 border border-black">
                <div className="p-3 font-semibold border-b border-r border-black">NAMA :</div>
                <div className="p-3 border-b border-black">{selectedKeeper.full_name || "-"}</div>

                <div className="p-3 font-semibold border-b border-r border-black">OUTLET :</div>
                <div className="p-3 border-b border-black">{selectedOutlet?.name || "-"}</div>

                <div className="p-3 font-semibold border-b border-r border-black">No Cabang :</div>
                <div className="p-3 border-b border-black">{selectedOutlet?.code || "-"}</div>

                <div className="p-3 font-semibold border-b border-r border-black">No HP Crew Outlet :</div>
                <div className="p-3 border-b border-black">{selectedKeeper.wa_number || "-"}</div>
              </div>

              <div className="mt-4 grid grid-cols-2 border border-black">
                <div className="p-3 font-semibold border-b border-r border-black bg-white">
                  TOTAL GAJI ({attendanceDaysThisMonth}/{daysInSelectedPeriod} HARI):
                </div>
                <div className="p-3 border-b border-black bg-white text-right">
                  <input
                    value={String(nTotalGaji || 0)}
                    disabled
                    placeholder="0"
                    className="w-full text-right bg-transparent outline-none"
                  />
                  <div className="text-xs text-[#7a8190]">{formatRupiah(nTotalGaji)}</div>
                </div>

                <div className="p-3 font-semibold border-b border-r border-black bg-white">
                  BONUS BULANAN :
                </div>
                <div className="p-3 border-b border-black bg-white text-right">
                  <input
                    value={bonusBulanan}
                    onChange={(e) => setBonusBulanan(e.target.value)}
                    placeholder="0"
                    className="w-full text-right bg-white outline-none border border-black rounded px-2 py-1"
                    disabled={bonusLoading}
                  />
                  <div className="text-xs text-[#7a8190]">{formatRupiah(nBonusBulanan)}</div>
                </div>

                <div className="p-3 font-semibold border-b border-r border-black bg-white">
                  BONUS HARIAN :
                </div>
                <div className="p-3 border-b border-black bg-white text-right">
                  <input
                    value={bonusHarian}
                    onChange={(e) => setBonusHarian(e.target.value)}
                    placeholder="0"
                    className="w-full text-right bg-white outline-none border border-black rounded px-2 py-1"
                    disabled={bonusLoading}
                  />
                  <div className="text-xs text-[#7a8190]">{formatRupiah(nBonusHarian)}</div>
                </div>

                <div className="p-3 font-semibold border-b border-r border-black bg-white">
                  UANG MAKAN :
                </div>
                <div className="p-3 border-b border-black bg-white text-right">
                  <input
                    value={uangMakan}
                    onChange={(e) => setUangMakan(e.target.value)}
                    inputMode="numeric"
                    placeholder="0"
                    className="w-full text-right bg-white outline-none border border-black rounded px-2 py-1"
                  />
                  <div className="text-xs text-[#7a8190]">{formatRupiah(nUangMakan)}</div>
                </div>

                <div className="p-3 font-semibold border-b border-r border-black bg-white">
                  UANG TRAINING :
                </div>
                <div className="p-3 border-b border-black bg-white text-right">
                  <input
                    value={uangTraining}
                    onChange={(e) => setUangTraining(e.target.value)}
                    inputMode="numeric"
                    placeholder="0"
                    className="w-full text-right bg-white outline-none border border-black rounded px-2 py-1"
                  />
                  <div className="text-xs text-[#7a8190]">{formatRupiah(nUangTraining)}</div>
                </div>

                <div className="p-3 font-semibold border-b border-r border-black bg-white">
                  TOTAL BONUS
                </div>
                <div className="p-3 border-b border-black bg-white text-right font-semibold">
                  {formatRupiah(totalBonus)}
                </div>

                <div className="p-3 font-semibold border-b border-r border-black bg-white">
                  POTONGAN KASBON :
                </div>
                <div className="p-3 border-b border-black bg-white text-right">
                  <input
                    value={potonganKasbon}
                    onChange={(e) => setPotonganKasbon(e.target.value)}
                    disabled={false}
                    inputMode="numeric"
                    placeholder="0"
                    className="w-full text-right bg-white outline-none border border-black rounded px-2 py-1"
                  />
                  <div className="text-xs text-[#7a8190]">{formatRupiah(nPotonganKasbon)}</div>
                </div>

                <div className="p-3 font-semibold border-b border-r border-black bg-white">HPP</div>
                <div className="p-3 border-b border-black bg-white text-right">
                  <div className="flex items-center justify-end gap-2">
                    <input
                      value={hppPersen}
                      onChange={(e) => setHppPersen(e.target.value)}
                      disabled
                      placeholder="0"
                      className="w-24 text-right bg-transparent outline-none"
                    />
                    <span className="text-sm">%</span>
                  </div>
                </div>

                <div className="p-3 font-semibold border-b border-r border-black bg-white">
                  POTONGAN HPP :
                </div>
                <div className="p-3 border-b border-black bg-white text-right">
                  <input
                    value={potonganHpp}
                    onChange={(e) => setPotonganHpp(e.target.value)}
                    disabled
                    placeholder="0"
                    className="w-full text-right bg-transparent outline-none"
                  />
                  <div className="text-xs text-[#7a8190]">{formatRupiah(nPotonganHpp)}</div>
                </div>

                <div className="p-3 font-semibold border-b border-r border-black bg-white">
                  TOTAL POTONGAN
                </div>
                <div className="p-3 border-b border-black bg-white text-right font-semibold">
                  {formatRupiah(totalPotongan)}
                </div>

                <div className="p-3 font-semibold border-r border-black bg-white">
                  TOTAL PENERIMAAN (THP):
                </div>
                <div className="p-3 border-b border-black bg-white text-right font-bold">
                  {formatRupiah(thp)}
                </div>
              </div>

              <div className="border border-black border-t-0 bg-white p-3">
                <div className="text-xs text-[#7a8190]">Mengetahui,</div>
                <div className="mt-2 flex items-center gap-3">
                  <label className="font-semibold text-sm text-[#1d2430]">NAMA HR :</label>
                  <input
                    value={hrName}
                    onChange={(e) => setHrName(e.target.value)}
                    placeholder="Input nama HR"
                    className="w-full max-w-sm bg-white outline-none border border-black rounded px-2 py-1"
                  />
                </div>
              </div>

              <div className="mt-4 flex items-center justify-end">
                <button
                  type="button"
                  onClick={handleGenerateExcel}
                  disabled={isGeneratingExcel}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-medium"
                >
                  {isGeneratingExcel ? "Generating..." : "Generate Excel"}
                </button>
              </div>

            </div>
          </div>
          </div>
        </div>
      )}

      {showKeeperModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-white rounded-lg shadow-lg w-[92%] max-w-2xl p-4 md:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base md:text-lg font-semibold text-gray-900">
                Pilih Karyawan
              </h2>
              <button
                type="button"
                onClick={() => setShowKeeperModal(false)}
                className="px-3 py-1 text-sm rounded-md bg-gray-100 hover:bg-gray-200 text-gray-700"
              >
                Tutup
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-sm mb-1 font-medium">Cari</label>
                <input
                  value={keeperSearch}
                  onChange={(e) => setKeeperSearch(e.target.value)}
                  className="border border-[#e6eef7] rounded-lg px-3 py-2 w-full"
                  placeholder="Cari nama, outlet, kode outlet, atau no WA..."
                />
              </div>

              <div className="border border-[#e6eef7] rounded-lg overflow-hidden">
                <div className="max-h-[340px] overflow-auto">
                  {keepersLoading ? (
                    <div className="px-3 py-3 text-sm text-gray-500">Memuat...</div>
                  ) : filteredKeepers.length === 0 ? (
                    <div className="px-3 py-3 text-sm text-gray-500">Karyawan tidak ditemukan.</div>
                  ) : (
                    filteredKeepers.map((k) => (
                      <button
                        key={k.id}
                        type="button"
                        className="w-full text-left px-3 py-2 border-b border-[#f0f4f8] last:border-b-0 hover:bg-[#fafcff]"
                        onClick={() => {
                          setSelectedKeeper(k);
                          setShowKeeperModal(false);
                        }}
                      >
                        <div className="font-medium text-[#1d2430]">{k.full_name}</div>
                        <div className="text-xs text-[#7a8190]">
                          {k.outlet_name || "-"} {k.outlet_code ? `(${k.outlet_code})` : ""}
                        </div>
                        <div className="text-xs text-[#7a8190]">{k.wa_number || "-"}</div>
                      </button>
                    ))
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
