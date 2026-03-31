"use client";

import { useEffect, useMemo, useState } from "react";

type SalaryRow = {
  id: string;
  outlet_keeper_id: string;
  nama_karyawan: string;
  outlet_id: string;
  outlet_name: string;
  base_salary: number;
  salary_type: string;
};

type EmployeeOption = {
  id: string;
  name: string;
  outletName: string;
};

type Outlet = { id: string; name: string };

type BonusRule = {
  id: string;
  bonus_period: "daily" | "monthly";
  start_omset: number;
  omset_step: number;
  start_bonus: number;
  bonus_step: number;
};

function formatRupiah(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(value);
}

function labelSalaryType(type: string): string {
  if (type === "daily") return "Harian";
  if (type === "weekly") return "Mingguan";
  if (type === "monthly") return "Bulanan";
  return type;
}

export default function DataGajiKaryawanPage() {
  const [activeTab, setActiveTab] = useState<"gaji" | "bonus">("gaji");

  // Filters
  const [selectedOutlet, setSelectedOutlet] = useState("");
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [showEmployeeModal, setShowEmployeeModal] = useState(false);
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);
  const [tempSelectedEmployeeIds, setTempSelectedEmployeeIds] = useState<string[]>([]);
  const [reloadKey, setReloadKey] = useState(0);

  // Bulk salary settings modal
  const [showSalaryModal, setShowSalaryModal] = useState(false);
  const [salaryEmployeeIds, setSalaryEmployeeIds] = useState<string[]>([]);
  const [salaryEmployeeSearch, setSalaryEmployeeSearch] = useState("");
  const [salaryBase, setSalaryBase] = useState("");
  const [salaryType, setSalaryType] = useState("daily");
  const [salarySaving, setSalarySaving] = useState(false);
  const [salaryError, setSalaryError] = useState<string | null>(null);
  const [salarySuccess, setSalarySuccess] = useState<string | null>(null);

  // Tab 1 state
  const [rows, setRows] = useState<SalaryRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Tab 2: Bonus Karyawan state
  const [bonusRules, setBonusRules] = useState<BonusRule[]>([]);
  const [bonusLoading, setBonusLoading] = useState(false);
  const [bonusError, setBonusError] = useState<string | null>(null);

  const employeeOptions = useMemo<EmployeeOption[]>(() => {
    const map = new Map<string, { name: string; outletName: string }>();
    rows.forEach((r) => {
      const id = String(r.outlet_keeper_id || r.id);
      const name = String(r.nama_karyawan || "-");
      const outletName = String(r.outlet_name || "-");
      if (!map.has(id)) map.set(id, { name, outletName });
    });
    return Array.from(map.entries())
      .map(([id, value]) => ({ id, name: value.name, outletName: value.outletName }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [rows]);

  const filteredEmployeeOptions = useMemo(() => {
    const s = employeeSearch.trim().toLowerCase();
    if (!s) return employeeOptions;
    return employeeOptions.filter((e) => e.name.toLowerCase().includes(s));
  }, [employeeOptions, employeeSearch]);

  const salaryModalEmployeeOptions = useMemo(() => {
    const s = salaryEmployeeSearch.trim().toLowerCase();
    if (!s) return employeeOptions;
    return employeeOptions.filter((e) => e.name.toLowerCase().includes(s));
  }, [employeeOptions, salaryEmployeeSearch]);

  const currentSalaryByKeeperId = useMemo(() => {
    const m = new Map<string, { base: number; type: string }>();
    rows.forEach((r) => {
      m.set(String(r.outlet_keeper_id || r.id), {
        base: Number(r.base_salary || 0),
        type: String(r.salary_type || "daily"),
      });
    });
    return m;
  }, [rows]);

  // Fetch bonus rules
  useEffect(() => {
    if (activeTab !== "bonus") return;
    const controller = new AbortController();
    const fetchBonus = async () => {
      setBonusLoading(true);
      setBonusError(null);
      try {
        const res = await fetch("/api/outlet-keeper-bonus-rules", { signal: controller.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        setBonusRules((json.data || []) as BonusRule[]);
      } catch (e: any) {
        if (e?.name !== "AbortError") setBonusError(e?.message || "Gagal memuat data bonus");
      } finally {
        setBonusLoading(false);
      }
    };
    fetchBonus();
    return () => controller.abort();
  }, [activeTab]);

  // Fetch outlets
  useEffect(() => {
    const fetchOutlets = async () => {
      try {
        const res = await fetch("/api/outlet?limit=1000");
        if (!res.ok) return;
        const json = await res.json();
        setOutlets((json.data || []) as Outlet[]);
      } catch {
        // silent
      }
    };
    fetchOutlets();
  }, []);

  // Fetch salary data
  useEffect(() => {
    if (activeTab !== "gaji") return;
    const controller = new AbortController();
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (selectedOutlet) params.set("outlet_id", selectedOutlet);
        const res = await fetch(`/api/outlet-keeper-salary?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        setRows((json.data || []) as SalaryRow[]);
      } catch (e: any) {
        if (e?.name !== "AbortError") setError(e?.message || "Gagal memuat data");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
    return () => controller.abort();
  }, [activeTab, selectedOutlet, reloadKey]);

  useEffect(() => {
    const validIds = new Set(employeeOptions.map((e) => e.id));
    setSelectedEmployeeIds((prev) => prev.filter((id) => validIds.has(id)));
    setTempSelectedEmployeeIds((prev) => prev.filter((id) => validIds.has(id)));
    setSalaryEmployeeIds((prev) => prev.filter((id) => validIds.has(id)));
  }, [employeeOptions]);

  const filtered = useMemo(
    () =>
      rows.filter((r) => {
        const keeperId = String(r.outlet_keeper_id || r.id);
        const okEmployee = selectedEmployeeIds.length === 0 || selectedEmployeeIds.includes(keeperId);
        const okOutlet = !selectedOutlet || r.outlet_id === selectedOutlet;
        return okEmployee && okOutlet;
      }),
    [rows, selectedEmployeeIds, selectedOutlet]
  );

  const selectedEmployeesLabel = useMemo(() => {
    if (selectedEmployeeIds.length === 0) return "Semua karyawan";
    if (selectedEmployeeIds.length === 1) {
      const found = employeeOptions.find((e) => e.id === selectedEmployeeIds[0]);
      return found ? `${found.name} (${found.outletName || "-"})` : "1 karyawan dipilih";
    }
    return `${selectedEmployeeIds.length} karyawan dipilih`;
  }, [employeeOptions, selectedEmployeeIds]);

  const openEmployeeModal = () => {
    setTempSelectedEmployeeIds(selectedEmployeeIds);
    setEmployeeSearch("");
    setShowEmployeeModal(true);
  };

  const openSalaryModal = () => {
    setSalaryError(null);
    setSalarySuccess(null);
    setSalaryEmployeeIds([]);
    setSalaryEmployeeSearch("");
    setSalaryBase("");
    setSalaryType("daily");
    setShowSalaryModal(true);
  };

  const handleSaveBulkSalary = async () => {
    setSalaryError(null);
    setSalarySuccess(null);

    if (salaryEmployeeIds.length === 0) {
      setSalaryError("Pilih minimal 1 karyawan.");
      return;
    }

    const baseNum = Number(salaryBase);
    if (!Number.isFinite(baseNum) || baseNum < 0) {
      setSalaryError("Gaji pokok harus berupa angka >= 0.");
      return;
    }

    setSalarySaving(true);
    try {
      const res = await fetch("/api/outlet-keeper-salary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          outletKeeperIds: salaryEmployeeIds,
          base_salary: baseNum,
          salary_type: salaryType,
        }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || `Gagal menyimpan (HTTP ${res.status})`);
      }

      setSalarySuccess(`Berhasil update ${json.updatedCount || 0} karyawan.`);
      setReloadKey((v) => v + 1);

      setTimeout(() => {
        setShowSalaryModal(false);
      }, 600);
    } catch (e: any) {
      setSalaryError(e?.message || "Gagal menyimpan gaji karyawan");
    } finally {
      setSalarySaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Bar — sama seperti AbsensiKaryawanPage */}
      {activeTab === "gaji" && (
        <div className="flex flex-col sm:flex-row sm:items-end gap-3 mb-4">
          <div>
            <label className="block text-sm mb-1">Cari Karyawan</label>
            <button
              type="button"
              onClick={openEmployeeModal}
              className="border border-[#e6eef7] rounded-lg px-3 h-10 w-56 bg-white text-left flex items-center justify-between gap-2"
            >
              <span className="truncate">{selectedEmployeesLabel}</span>
            </button>
          </div>
          <div>
            <label className="block text-sm mb-1">Pilih Outlet</label>
            <select
              value={selectedOutlet}
              onChange={(e) => setSelectedOutlet(e.target.value)}
              className="border border-[#e6eef7] rounded-lg px-3 h-10 w-56"
            >
              <option value="">Semua Outlet</option>
              {outlets.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:ml-auto flex items-end gap-2">
            <button
              type="button"
              onClick={openSalaryModal}
              disabled={loading || employeeOptions.length === 0}
              className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-4 h-10 rounded-lg text-sm font-medium transition-colors"
            >
              Atur Gaji Karyawan
            </button>
            <button
              type="button"
              onClick={() => {
                if (filtered.length === 0) return;
                const header = ["No.", "Nama Karyawan", "Outlet", "Gaji Pokok", "Periode Gaji"];
                const csvRows = [
                  header.join(","),
                  ...filtered.map((row, idx) =>
                    [
                      idx + 1,
                      `"${row.nama_karyawan}"`,
                      `"${row.outlet_name}"`,
                      row.base_salary,
                      labelSalaryType(row.salary_type),
                    ].join(",")
                  ),
                ];
                const blob = new Blob([csvRows.join("\n")], { type: "text/csv" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "Gaji_Karyawan.csv";
                a.click();
                URL.revokeObjectURL(url);
              }}
              disabled={loading || filtered.length === 0}
              className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 h-10 rounded-lg text-sm font-medium transition-colors"
            >
              Export ke Excel
            </button>
          </div>
        </div>
      )}

      {/* Tab selector — gaya sama seperti Absensi */}
      <div className="flex gap-1 border-b border-[#e6eef7]">
        <button
          type="button"
          onClick={() => setActiveTab("gaji")}
          className={`px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === "gaji"
              ? "border-b-2 border-blue-600 text-blue-600"
              : "text-[#7a8190] hover:text-[#1d2430]"
          }`}
        >
          Gaji Karyawan
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("bonus")}
          className={`px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === "bonus"
              ? "border-b-2 border-blue-600 text-blue-600"
              : "text-[#7a8190] hover:text-[#1d2430]"
          }`}
        >
          Bonus Karyawan
        </button>
      </div>

      {/* Tab 1: Gaji Karyawan */}
      {activeTab === "gaji" && (
        <>
          {error && (
            <div className="text-red-600 text-sm px-2 py-1 bg-red-50 rounded border border-red-200">
              {error}
            </div>
          )}
          <div className="bg-white rounded-lg border border-[#e6eef7] overflow-auto">
            <table className="min-w-[680px] w-full text-sm">
              <thead>
                <tr className="bg-[#f6f7f9] text-[#1d2430]">
                  <th className="text-left px-4 py-2 border-b">No.</th>
                  <th className="text-left px-4 py-2 border-b">Nama Karyawan</th>
                  <th className="text-left px-4 py-2 border-b">Outlet</th>
                  <th className="text-left px-4 py-2 border-b">Gaji Pokok</th>
                  <th className="text-left px-4 py-2 border-b">Periode Gaji</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[#7a8190]">
                      Memuat data...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[#7a8190]">
                      Tidak ada data
                    </td>
                  </tr>
                ) : (
                  filtered.map((row, idx) => (
                    <tr key={row.id} className="hover:bg-[#fafcff]">
                      <td className="px-4 py-2 border-b text-[#7a8190]">{idx + 1}</td>
                      <td className="px-4 py-2 border-b font-medium text-[#1d2430]">
                        {row.nama_karyawan || "-"}
                      </td>
                      <td className="px-4 py-2 border-b text-[#1d2430]">
                        {row.outlet_name || "-"}
                      </td>
                      <td className="px-4 py-2 border-b text-[#1d2430]">
                        {formatRupiah(row.base_salary)}
                      </td>
                      <td className="px-4 py-2 border-b text-[#1d2430]">
                        {labelSalaryType(row.salary_type)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Tab 2: Bonus Karyawan */}
      {activeTab === "bonus" && (
        <div className="space-y-4">
          {bonusLoading && (
            <div className="text-sm text-[#7a8190] px-2 py-4 text-center">Memuat data...</div>
          )}
          {bonusError && (
            <div className="text-red-600 text-sm px-2 py-1 bg-red-50 rounded border border-red-200">{bonusError}</div>
          )}
          {!bonusLoading && bonusRules.length === 0 && !bonusError && (
            <div className="bg-white rounded-lg border border-[#e6eef7] px-6 py-10 text-center text-[#7a8190]">
              <p className="text-sm">Tidak ada aturan bonus ditemukan.</p>
            </div>
          )}
          {bonusRules.map((rule) => {
            const isDaily = rule.bonus_period === "daily";
            const label = isDaily ? "Bonus Harian" : "Bonus Bulanan";
            const startOmset = Number(rule.start_omset);
            const omsetStep = Number(rule.omset_step);
            const startBonus = Number(rule.start_bonus);
            const bonusStep = Number(rule.bonus_step);
            const tiers = Array.from({ length: 8 }, (_, i) => ({
              omset: startOmset + i * omsetStep,
              bonus: startBonus + i * bonusStep,
            }));
            return (
              <div key={rule.id} className="bg-white rounded-lg border border-[#e6eef7] overflow-hidden">
                <div className="px-4 py-3 bg-[#f6f7f9] border-b border-[#e6eef7]">
                  <span className="font-semibold text-sm text-[#1d2430]">{label}</span>
                </div>
                <div className="px-4 py-3 text-xs text-[#7a8190] border-b border-[#e6eef7]">
                  Mulai omset {formatRupiah(rule.start_omset)}, setiap kenaikan {formatRupiah(rule.omset_step)}
                  &nbsp;&mdash;&nbsp;
                  Bonus mulai {formatRupiah(rule.start_bonus)}, naik {formatRupiah(rule.bonus_step)} per tier
                </div>
                <div className="overflow-auto">
                  <table className="min-w-[320px] w-full text-sm">
                    <thead>
                      <tr className="bg-[#fafcff] text-[#1d2430]">
                        <th className="text-left px-4 py-2 border-b font-medium">Minimal Omset</th>
                        <th className="text-left px-4 py-2 border-b font-medium">Bonus Didapat</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tiers.map((tier, idx) => (
                        <tr key={idx} className="hover:bg-[#fafcff]">
                          <td className="px-4 py-2 border-b text-[#1d2430]">{formatRupiah(tier.omset)}</td>
                          <td className="px-4 py-2 border-b text-emerald-700 font-medium">{formatRupiah(tier.bonus)}</td>
                        </tr>
                      ))}
                      <tr>
                        <td colSpan={2} className="px-4 py-2 text-xs text-[#7a8190] italic">dan seterusnya...</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showEmployeeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-white rounded-lg shadow-lg w-[92%] max-w-2xl p-4 md:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base md:text-lg font-semibold text-gray-900">
                Pilih Karyawan
              </h2>
              <button
                type="button"
                onClick={() => setShowEmployeeModal(false)}
                className="px-3 py-1 text-sm rounded-md bg-gray-100 hover:bg-gray-200 text-gray-700"
              >
                Tutup
              </button>
            </div>

            <div className="space-y-3">
              <input
                value={employeeSearch}
                onChange={(e) => setEmployeeSearch(e.target.value)}
                placeholder="Cari karyawan..."
                className="border border-[#e6eef7] rounded-lg px-3 h-10 w-full"
              />

              <div className="flex items-center justify-between mb-2">
                <button
                  type="button"
                  onClick={() => setTempSelectedEmployeeIds(filteredEmployeeOptions.map((e) => e.id))}
                  className="text-sm text-blue-600 hover:underline"
                >
                  Pilih Semua
                </button>
                <button
                  type="button"
                  className="text-sm text-gray-600 hover:underline"
                  onClick={() => setTempSelectedEmployeeIds([])}
                >
                  Kosongkan
                </button>
              </div>

              <div className="border border-[#e6eef7] rounded-lg overflow-hidden">
                <div className="max-h-[260px] overflow-auto">
                  {filteredEmployeeOptions.length === 0 ? (
                    <div className="px-3 py-3 text-sm text-gray-500">Karyawan tidak ditemukan.</div>
                  ) : (
                    filteredEmployeeOptions.map((emp) => {
                      const checked = tempSelectedEmployeeIds.includes(emp.id);
                      return (
                        <label
                          key={emp.id}
                          className="flex items-start gap-3 px-3 py-2 border-b border-[#f0f4f8] last:border-b-0 hover:bg-[#fafcff] cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setTempSelectedEmployeeIds((prev) => [...new Set([...prev, emp.id])]);
                              } else {
                                setTempSelectedEmployeeIds((prev) => prev.filter((id) => id !== emp.id));
                              }
                            }}
                            className="mt-1 accent-[#8b5cf6]"
                          />
                          <span className="text-sm text-gray-900">{emp.name} ({emp.outletName || "-"})</span>
                        </label>
                      );
                    })
                  )}
                </div>
                <div className="px-3 py-2 bg-[#f6f7f9] text-xs text-gray-600 flex items-center justify-between">
                  <div>Terpilih: {tempSelectedEmployeeIds.length}</div>
                  <button
                    type="button"
                    onClick={() => setTempSelectedEmployeeIds([])}
                    className="text-xs text-gray-700 hover:underline"
                  >
                    Kosongkan Semua
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4">
              <button
                type="button"
                onClick={() => {
                  setTempSelectedEmployeeIds([]);
                  setEmployeeSearch("");
                }}
                className="px-4 py-2 text-gray-600 font-medium hover:text-gray-900 transition-colors"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedEmployeeIds(tempSelectedEmployeeIds);
                  setShowEmployeeModal(false);
                }}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
              >
                Terapkan
              </button>
            </div>
          </div>
        </div>
      )}

      {showSalaryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-white rounded-lg shadow-lg w-[92%] max-w-2xl p-4 md:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base md:text-lg font-semibold text-gray-900">
                Atur Gaji Karyawan
              </h2>
              <button
                type="button"
                onClick={() => {
                  if (salarySaving) return;
                  setShowSalaryModal(false);
                }}
                className="px-3 py-1 text-sm rounded-md bg-gray-100 hover:bg-gray-200 text-gray-700"
              >
                Tutup
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-sm mb-1 font-medium">Pilih Karyawan (bisa lebih dari 1)</label>
                <input
                  value={salaryEmployeeSearch}
                  onChange={(e) => setSalaryEmployeeSearch(e.target.value)}
                  className="border border-[#e6eef7] rounded-lg px-3 h-10 w-full mb-2"
                  placeholder="Cari karyawan..."
                />
                <div className="flex items-center justify-between mb-2">
                  <button
                    type="button"
                    onClick={() => {
                      const ids = salaryModalEmployeeOptions.map((e) => e.id);
                      setSalaryEmployeeIds((prev) => {
                        const set = new Set(prev);
                        ids.forEach((id) => set.add(id));
                        return Array.from(set);
                      });
                    }}
                    className="text-sm text-blue-600 hover:underline"
                    disabled={salaryModalEmployeeOptions.length === 0}
                  >
                    Pilih Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const ids = new Set(salaryModalEmployeeOptions.map((e) => e.id));
                      setSalaryEmployeeIds((prev) => prev.filter((id) => !ids.has(id)));
                    }}
                    className="text-sm text-gray-600 hover:underline"
                  >
                    Kosongkan
                  </button>
                </div>
                <div className="border border-[#e6eef7] rounded-lg overflow-hidden">
                  <div className="max-h-[260px] overflow-auto">
                    {salaryModalEmployeeOptions.length === 0 ? (
                      <div className="px-3 py-3 text-sm text-gray-500">Karyawan tidak ditemukan.</div>
                    ) : (
                      salaryModalEmployeeOptions.map((emp) => {
                        const checked = salaryEmployeeIds.includes(emp.id);
                        const currentSalary = currentSalaryByKeeperId.get(emp.id);
                        return (
                          <label
                            key={emp.id}
                            className="flex items-start gap-3 px-3 py-2 border-b border-[#f0f4f8] last:border-b-0 hover:bg-[#fafcff] cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const on = e.target.checked;
                                setSalaryEmployeeIds((prev) => {
                                  if (on) return prev.includes(emp.id) ? prev : [...prev, emp.id];
                                  return prev.filter((id) => id !== emp.id);
                                });
                              }}
                              className="mt-1"
                            />
                            <div className="flex-1">
                              <div className="text-sm text-gray-900">{emp.name} ({emp.outletName || "-"})</div>
                              <div className="text-xs text-gray-500">
                                {currentSalary
                                  ? `Gaji saat ini: ${formatRupiah(currentSalary.base)} / ${labelSalaryType(currentSalary.type)}`
                                  : "Gaji saat ini: -"}
                              </div>
                            </div>
                          </label>
                        );
                      })
                    )}
                  </div>
                  <div className="px-3 py-2 bg-[#f6f7f9] text-xs text-gray-600 flex items-center justify-between">
                    <div>Terpilih: {salaryEmployeeIds.length}</div>
                    <button
                      type="button"
                      onClick={() => setSalaryEmployeeIds([])}
                      className="text-xs text-gray-700 hover:underline"
                    >
                      Kosongkan Semua
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm mb-1 font-medium">Gaji Pokok</label>
                <input
                  type="number"
                  value={salaryBase}
                  onChange={(e) => setSalaryBase(e.target.value)}
                  className="border border-[#e6eef7] rounded-lg px-3 h-10 w-full"
                  placeholder="Masukkan gaji pokok"
                  min={0}
                />
              </div>

              <div>
                <label className="block text-sm mb-1 font-medium">Periode Gaji</label>
                <select
                  value={salaryType}
                  onChange={(e) => setSalaryType(e.target.value)}
                  className="border border-[#e6eef7] rounded-lg px-3 h-10 w-full"
                >
                  <option value="daily">Harian</option>
                  <option value="weekly">Mingguan</option>
                  <option value="monthly">Bulanan</option>
                </select>
              </div>

              {salaryError && (
                <div className="text-sm text-red-600">{salaryError}</div>
              )}
              {salarySuccess && (
                <div className="text-sm text-emerald-700">{salarySuccess}</div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    if (salarySaving) return;
                    setShowSalaryModal(false);
                  }}
                  className="px-4 py-2 text-gray-600 font-medium hover:text-gray-900 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSaveBulkSalary}
                  disabled={salarySaving}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                >
                  {salarySaving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
