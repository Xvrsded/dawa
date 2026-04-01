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
  outlet_id?: string | null;
  outlet_keeper_id?: string | null;
  bonus_period: "daily" | "monthly";
  start_omset: number;
  omset_step: number;
  start_bonus: number;
  bonus_step: number;
  max_omset?: number | null;
  max_bonus?: number | null;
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
  
  // Filter states for bonus tab
  const [bonusSearchQuery, setBonusSearchQuery] = useState("");
  const [bonusEmployeeFilter, setBonusEmployeeFilter] = useState("");
  const [bonusEmployeeSearch, setBonusEmployeeSearch] = useState(""); // For search input in employee filter
  const [bonusLimitFilter, setBonusLimitFilter] = useState(""); // "unlimited", "limited", ""

  // Bonus rule form modal state
  const [showBonusModal, setShowBonusModal] = useState(false);
  const [bonusFormData, setBonusFormData] = useState({
    outlet_id: "",
    outlet_keeper_id: "",
    // Data untuk bonus harian
    daily_id: "", // ID untuk update
    daily_start_omset: "",
    daily_omset_step: "",
    daily_start_bonus: "",
    daily_bonus_step: "",
    // Data untuk bonus bulanan
    monthly_id: "", // ID untuk update
    monthly_start_omset: "",
    monthly_omset_step: "",
    monthly_start_bonus: "",
    monthly_bonus_step: "",
  });
  const [bonusFormSaving, setBonusFormSaving] = useState(false);
  const [bonusFormError, setBonusFormError] = useState<string | null>(null);
  
  // State untuk unlimited bonus modal (terpisah)
  const [showUnlimitedModal, setShowUnlimitedModal] = useState(false);
  const [unlimitedBonusSearch, setUnlimitedBonusSearch] = useState("");
  const [selectedUnlimitedIds, setSelectedUnlimitedIds] = useState<string[]>([]);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 3;

  // Max omset modal state
  const [showMaxOmsetModal, setShowMaxOmsetModal] = useState(false);
  const [maxOmsetOutletSearch, setMaxOmsetOutletSearch] = useState("");
  const [selectedOutletIds, setSelectedOutletIds] = useState<string[]>([]);
  const [dailyBonusRows, setDailyBonusRows] = useState(5);
  const [monthlyBonusRows, setMonthlyBonusRows] = useState(5);
  const [selectedDailyBonus, setSelectedDailyBonus] = useState<{omset: number, bonus: number} | null>(null);
  const [selectedMonthlyBonus, setSelectedMonthlyBonus] = useState<{omset: number, bonus: number} | null>(null);
  const [maxOmsetModalLoading, setMaxOmsetModalLoading] = useState(false);

  // State untuk menyimpan data karyawan langsung dari outlet_keeper
  const [allEmployees, setAllEmployees] = useState<{id: string, full_name: string, outlet_id: string}[]>([]);

  const employeeOptions = useMemo<EmployeeOption[]>(() => {
    const map = new Map<string, { name: string; outletName: string }>();
    
    // Gabungkan data dari salary records dan data karyawan langsung
    rows.forEach((r) => {
      const id = String(r.outlet_keeper_id || r.id);
      const name = String(r.nama_karyawan || "-");
      const outletName = String(r.outlet_name || "-");
      if (!map.has(id)) {
        map.set(id, { name, outletName });
      }
    });
    
    // Tambahkan karyawan yang belum ada salary record
    allEmployees.forEach((emp) => {
      const id = String(emp.id);
      const name = String(emp.full_name || "-");
      const outlet = outlets.find(o => o.id === emp.outlet_id);
      const outletName = outlet ? outlet.name : "-";
      if (!map.has(id)) {
        map.set(id, { name, outletName });
      }
    });
    
    return Array.from(map.entries())
      .map(([id, value]) => ({ id, name: value.name, outletName: value.outletName }))
      .filter(emp => emp.name && emp.name.trim() !== "" && emp.name !== "-") // Filter out employees without proper names
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [rows, allEmployees, outlets]);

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

  // Filtered options for unlimited bonus selection - hanya karyawan
  const filteredUnlimitedOptions = useMemo(() => {
    const s = unlimitedBonusSearch.trim().toLowerCase();
    
    // Hanya tampilkan karyawan, tidak termasuk outlet
    const allOptions = employeeOptions.map(emp => ({
      id: emp.id,
      name: emp.name,
      type: 'employee' as const,
      outletName: emp.outletName
    }));
    
    if (!s) return allOptions;
    return allOptions.filter((option) => 
      option.name.toLowerCase().includes(s) || 
      option.outletName.toLowerCase().includes(s)
    );
  }, [employeeOptions, unlimitedBonusSearch]);

  // Filtered outlets for max omset modal
  const filteredOutletsForMaxOmset = useMemo(() => {
    const s = maxOmsetOutletSearch.trim().toLowerCase();
    
    // Hanya tampilkan karyawan, tidak termasuk outlet
    const allOptions = employeeOptions.map(emp => ({
      id: emp.id,
      name: emp.name,
      type: 'employee' as const,
      outletName: emp.outletName
    }));
    
    if (!s) return allOptions;
    return allOptions.filter((option) => 
      option.name.toLowerCase().includes(s) || 
      option.outletName.toLowerCase().includes(s)
    );
  }, [employeeOptions, maxOmsetOutletSearch]);

  // Generate bonus tiers for max omset modal
  const generateBonusTiers = (formData: any, period: 'daily' | 'monthly', rows: number) => {
    const startOmsetKey = period === 'daily' ? 'daily_start_omset' : 'monthly_start_omset';
    const omsetStepKey = period === 'daily' ? 'daily_omset_step' : 'monthly_omset_step';
    const startBonusKey = period === 'daily' ? 'daily_start_bonus' : 'monthly_start_bonus';
    const bonusStepKey = period === 'daily' ? 'daily_bonus_step' : 'monthly_bonus_step';

    const startOmset = Number(formData[startOmsetKey]) || 0;
    const omsetStep = Number(formData[omsetStepKey]) || 0;
    const startBonus = Number(formData[startBonusKey]) || 0;
    const bonusStep = Number(formData[bonusStepKey]) || 0;

    if (!startOmset || !omsetStep || !startBonus || !bonusStep) return [];

    return Array.from({ length: rows }, (_, i) => ({
      omset: startOmset + i * omsetStep,
      bonus: startBonus + i * bonusStep,
    }));
  };

  const filteredBonusRules = useMemo(() => {
    let filtered = bonusRules;

    // Filter berdasarkan search query
    if (bonusSearchQuery.trim()) {
      const query = bonusSearchQuery.trim().toLowerCase();
      filtered = filtered.filter((rule) => {
        // Cari berdasarkan nama karyawan
        if (rule.outlet_keeper_id) {
          const employee = employeeOptions.find(emp => emp.id === rule.outlet_keeper_id);
          if (employee && employee.name.toLowerCase().includes(query)) {
            return true;
          }
          if (employee && employee.outletName.toLowerCase().includes(query)) {
            return true;
          }
        }
        
        // Cari berdasarkan nama outlet jika rule untuk outlet
        if (rule.outlet_id && !rule.outlet_keeper_id) {
          const outlet = outlets.find(o => o.id === rule.outlet_id);
          if (outlet && outlet.name.toLowerCase().includes(query)) {
            return true;
          }
        }
        
        // Cari berdasarkan periode bonus
        if (rule.bonus_period.toLowerCase().includes(query)) {
          return true;
        }
        
        return false;
      });
    }

    // Filter berdasarkan karyawan
    if (bonusEmployeeFilter) {
      filtered = filtered.filter((rule) => rule.outlet_keeper_id === bonusEmployeeFilter);
    }

    // Filter berdasarkan batasan - perbaiki logika
    if (bonusLimitFilter === "unlimited") {
      filtered = filtered.filter((rule) => rule.max_omset === null && rule.max_bonus === null);
    } else if (bonusLimitFilter === "limited") {
      filtered = filtered.filter((rule) => rule.max_omset !== null || rule.max_bonus !== null);
    }

    return filtered;
  }, [bonusRules, bonusSearchQuery, bonusEmployeeFilter, bonusLimitFilter, employeeOptions, outlets]);

  // Group bonus rules by employee - perbaiki grouping
  const groupedBonusRules = useMemo(() => {
    const groups = new Map();
    
    filteredBonusRules.forEach(rule => {
      const key = rule.outlet_keeper_id || `outlet_${rule.outlet_id}` || 'general';
      if (!groups.has(key)) {
        groups.set(key, {
          employeeId: rule.outlet_keeper_id,
          outletId: rule.outlet_id,
          daily: null,
          monthly: null
        });
      }
      
      const group = groups.get(key);
      if (rule.bonus_period === 'daily') {
        group.daily = rule;
      } else if (rule.bonus_period === 'monthly') {
        group.monthly = rule;
      }
    });
    
    return Array.from(groups.values());
  }, [filteredBonusRules]);

  // Pagination logic
  const totalPages = Math.ceil(groupedBonusRules.length / itemsPerPage);
  const paginatedBonusRules = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return groupedBonusRules.slice(startIndex, endIndex);
  }, [groupedBonusRules, currentPage, itemsPerPage]);

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [bonusSearchQuery, bonusEmployeeFilter, bonusLimitFilter]);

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
        // Pastikan json.data adalah array
        const data = json.data;
        if (Array.isArray(data)) {
          setBonusRules(data as BonusRule[]);
          
          // Auto-fill form data dari bonus rules yang ada - hanya ambil general rules
          const dailyRule = data.find((rule: BonusRule) => 
            rule.bonus_period === 'daily' && 
            rule.outlet_keeper_id === null && 
            rule.outlet_id === null
          );
          const monthlyRule = data.find((rule: BonusRule) => 
            rule.bonus_period === 'monthly' && 
            rule.outlet_keeper_id === null && 
            rule.outlet_id === null
          );
          
          console.log('Found rules for form:', { dailyRule, monthlyRule });
          
          setBonusFormData({
            outlet_id: "",
            outlet_keeper_id: "",
            daily_id: dailyRule ? String(dailyRule.id) : "",
            daily_start_omset: dailyRule ? String(dailyRule.start_omset) : "",
            daily_omset_step: dailyRule ? String(dailyRule.omset_step) : "",
            daily_start_bonus: dailyRule ? String(dailyRule.start_bonus) : "",
            daily_bonus_step: dailyRule ? String(dailyRule.bonus_step) : "",
            monthly_id: monthlyRule ? String(monthlyRule.id) : "",
            monthly_start_omset: monthlyRule ? String(monthlyRule.start_omset) : "",
            monthly_omset_step: monthlyRule ? String(monthlyRule.omset_step) : "",
            monthly_start_bonus: monthlyRule ? String(monthlyRule.start_bonus) : "",
            monthly_bonus_step: monthlyRule ? String(monthlyRule.bonus_step) : "",
          });
        } else {
          // Jika bukan array, set sebagai array kosong
          console.warn('API returned non-array data:', data);
          setBonusRules([]);
        }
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

  // Fetch all employees from outlet_keeper table
  useEffect(() => {
    const fetchAllEmployees = async () => {
      try {
        const res = await fetch("/api/outlet-keeper");
        if (!res.ok) return;
        
        const json = await res.json();
        if (json.ok && Array.isArray(json.data)) {
          setAllEmployees(json.data);
        }
      } catch (error) {
        console.error('Failed to fetch employees:', error);
      }
    };
    fetchAllEmployees();
  }, []);

  // Fetch salary data (untuk mendapatkan data karyawan)
  useEffect(() => {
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
  }, [selectedOutlet, reloadKey]); // Hapus dependency activeTab agar selalu load

  useEffect(() => {
    const validIds = new Set(employeeOptions.map((e) => e.id));
    setSelectedEmployeeIds((prev) => prev.filter((id) => validIds.has(id)));
    setTempSelectedEmployeeIds((prev) => prev.filter((id) => validIds.has(id)));
    setSalaryEmployeeIds((prev) => prev.filter((id) => validIds.has(id)));
  }, [employeeOptions]);

  // Function to reload bonus rules
  const reloadBonusRules = async () => {
    setBonusLoading(true);
    setBonusError(null);
    try {
      const res = await fetch("/api/outlet-keeper-bonus-rules");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const data = json.data;
      if (Array.isArray(data)) {
        setBonusRules(data as BonusRule[]);
        
        // Update form data juga - hanya ambil general rules
        const dailyRule = data.find((rule: BonusRule) => 
          rule.bonus_period === 'daily' && 
          rule.outlet_keeper_id === null && 
          rule.outlet_id === null
        );
        const monthlyRule = data.find((rule: BonusRule) => 
          rule.bonus_period === 'monthly' && 
          rule.outlet_keeper_id === null && 
          rule.outlet_id === null
        );
        
        console.log('Reloaded rules for form:', { dailyRule, monthlyRule });
        
        setBonusFormData({
          outlet_id: "",
          outlet_keeper_id: "",
          daily_id: dailyRule ? String(dailyRule.id) : "",
          daily_start_omset: dailyRule ? String(dailyRule.start_omset) : "",
          daily_omset_step: dailyRule ? String(dailyRule.omset_step) : "",
          daily_start_bonus: dailyRule ? String(dailyRule.start_bonus) : "",
          daily_bonus_step: dailyRule ? String(dailyRule.bonus_step) : "",
          monthly_id: monthlyRule ? String(monthlyRule.id) : "",
          monthly_start_omset: monthlyRule ? String(monthlyRule.start_omset) : "",
          monthly_omset_step: monthlyRule ? String(monthlyRule.omset_step) : "",
          monthly_start_bonus: monthlyRule ? String(monthlyRule.start_bonus) : "",
          monthly_bonus_step: monthlyRule ? String(monthlyRule.bonus_step) : "",
        });
      } else {
        console.warn('API returned non-array data:', data);
        setBonusRules([]);
      }
    } catch (e: any) {
      setBonusError(e?.message || "Gagal memuat data bonus");
    } finally {
      setBonusLoading(false);
    }
  };

  // Function to delete bonus rule
  const deleteBonusRule = async (id: string) => {
    if (!confirm("Apakah Anda yakin ingin menghapus aturan bonus ini?")) return;
    
    try {
      const res = await fetch("/api/outlet-keeper-bonus-rules", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || `Gagal menghapus (HTTP ${res.status})`);
      }
      
      // Reload data
      await reloadBonusRules();
    } catch (e: any) {
      alert(e?.message || "Gagal menghapus aturan bonus");
    }
  };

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
          {/* Header dengan tombol ubah dan atur maksimal omset */}
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold text-[#1d2430]">Aturan Bonus Karyawan</h3>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  // Reset state
                  setUnlimitedBonusSearch("");
                  setSelectedUnlimitedIds([]);
                  setShowUnlimitedModal(true);
                }}
                className="px-4 py-2 bg-purple-600 text-white text-sm rounded-lg hover:bg-purple-700 transition-colors"
              >
                Atur Bonus Unlimited
              </button>
              <button
                type="button"
                onClick={() => {
                  // Reset state
                  setMaxOmsetOutletSearch("");
                  setSelectedOutletIds([]);
                  setDailyBonusRows(5);
                  setMonthlyBonusRows(5);
                  setSelectedDailyBonus(null);
                  setSelectedMonthlyBonus(null);
                  setMaxOmsetModalLoading(true);
                  setShowMaxOmsetModal(true);
                  
                  // Ensure data is loaded
                  setTimeout(() => {
                    setMaxOmsetModalLoading(false);
                  }, 500);
                }}
                disabled={bonusLoading || (!bonusFormData.daily_start_omset && !bonusFormData.monthly_start_omset)}
                className="px-4 py-2 bg-orange-600 text-white text-sm rounded-lg hover:bg-orange-700 transition-colors disabled:opacity-50"
                title={(!bonusFormData.daily_start_omset && !bonusFormData.monthly_start_omset) ? "Isi data bonus terlebih dahulu" : ""}
              >
                Atur Maksimal Omset
              </button>
              <button
                type="button"
                onClick={() => {
                  // Tidak perlu reset form data karena sudah auto-fill dari useEffect
                  setBonusFormError(null);
                  setShowBonusModal(true);
                }}
                className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors"
              >
                Ubah Aturan Bonus
              </button>
            </div>
          </div>

          {/* Filter Bar untuk Bonus Karyawan */}
          <div className="flex flex-col sm:flex-row sm:items-end gap-3 mb-4">
            <div>
              <label className="block text-sm mb-1">Cari Bonus</label>
              <input
                type="text"
                value={bonusSearchQuery}
                onChange={(e) => setBonusSearchQuery(e.target.value)}
                placeholder="Cari berdasarkan nama karyawan atau outlet..."
                className="border border-[#e6eef7] rounded-lg px-3 h-10 w-64"
              />
            </div>
            <div>
              <label className="block text-sm mb-1">Filter Karyawan</label>
              <div className="relative">
                <input
                  type="text"
                  value={bonusEmployeeSearch}
                  onChange={(e) => setBonusEmployeeSearch(e.target.value)}
                  placeholder="Cari karyawan..."
                  className="border border-[#e6eef7] rounded-lg px-3 h-10 w-56"
                />
                {bonusEmployeeSearch && (
                  <div className="absolute top-full left-0 right-0 bg-white border border-[#e6eef7] rounded-lg mt-1 max-h-48 overflow-y-auto z-10 shadow-lg">
                    {employeeOptions
                      .filter(emp => 
                        emp.name.toLowerCase().includes(bonusEmployeeSearch.toLowerCase()) ||
                        emp.outletName.toLowerCase().includes(bonusEmployeeSearch.toLowerCase())
                      )
                      .map((emp) => (
                        <div
                          key={emp.id}
                          onClick={() => {
                            setBonusEmployeeFilter(emp.id);
                            setBonusEmployeeSearch(emp.name);
                          }}
                          className="px-3 py-2 hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-b-0"
                        >
                          <div className="text-sm font-medium text-gray-900">{emp.name}</div>
                          <div className="text-xs text-gray-500">{emp.outletName}</div>
                        </div>
                      ))
                    }
                    {employeeOptions.filter(emp => 
                      emp.name.toLowerCase().includes(bonusEmployeeSearch.toLowerCase()) ||
                      emp.outletName.toLowerCase().includes(bonusEmployeeSearch.toLowerCase())
                    ).length === 0 && (
                      <div className="px-3 py-2 text-sm text-gray-500">Tidak ada karyawan ditemukan</div>
                    )}
                  </div>
                )}
                {bonusEmployeeFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setBonusEmployeeFilter("");
                      setBonusEmployeeSearch("");
                    }}
                    className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
            <div>
              <label className="block text-sm mb-1">Filter Batasan</label>
              <select
                value={bonusLimitFilter}
                onChange={(e) => setBonusLimitFilter(e.target.value)}
                className="border border-[#e6eef7] rounded-lg px-3 h-10 w-48"
              >
                <option value="">Semua Batasan</option>
                <option value="unlimited">Unlimited</option>
                <option value="limited">Ada Batasan</option>
              </select>
            </div>
            <div className="sm:ml-auto">
              <button
                type="button"
                onClick={() => {
                  setBonusSearchQuery("");
                  setBonusEmployeeFilter("");
                  setBonusEmployeeSearch("");
                  setBonusLimitFilter("");
                }}
                className="bg-gray-500 hover:bg-gray-600 text-white px-4 h-10 rounded-lg text-sm font-medium transition-colors"
              >
                Reset Filter
              </button>
            </div>
          </div>

          {bonusLoading && (
            <div className="text-sm text-[#7a8190] px-2 py-4 text-center">Memuat data...</div>
          )}
          {bonusError && (
            <div className="text-red-600 text-sm px-2 py-1 bg-red-50 rounded border border-red-200">{bonusError}</div>
          )}
          {!bonusLoading && Array.isArray(groupedBonusRules) && groupedBonusRules.length === 0 && !bonusError && (
            <div className="bg-white rounded-lg border border-[#e6eef7] px-6 py-10 text-center text-[#7a8190]">
              <p className="text-sm">
                {bonusSearchQuery || bonusEmployeeFilter || bonusLimitFilter 
                  ? "Tidak ada aturan bonus yang sesuai dengan filter." 
                  : "Tidak ada aturan bonus ditemukan."
                }
              </p>
              <p className="text-xs mt-2">Klik "Ubah Aturan Bonus" untuk membuat aturan baru.</p>
            </div>
          )}
          
          {/* Bonus Rules Display */}
          {Array.isArray(paginatedBonusRules) && paginatedBonusRules.map((group, groupIndex) => {
            // Cari nama karyawan dan outlet
            const employeeName = group.employeeId 
              ? employeeOptions.find(e => e.id === group.employeeId)?.name || "Karyawan tidak ditemukan"
              : null;
            const outletName = group.employeeId 
              ? employeeOptions.find(e => e.id === group.employeeId)?.outletName || "Outlet tidak ditemukan"
              : group.outletId 
                ? outlets.find(o => o.id === group.outletId)?.name || "Outlet tidak ditemukan"
                : null;
            
            return (
              <div key={groupIndex} className="bg-white rounded-lg border border-[#e6eef7] overflow-hidden">
                {/* Header */}
                <div className="px-4 py-3 bg-[#f6f7f9] border-b border-[#e6eef7]">
                  <div>
                    {employeeName ? (
                      <div>
                        <span className="font-semibold text-sm text-[#1d2430]">Karyawan: {employeeName}</span>
                        <div className="text-xs text-[#7a8190] mt-1">{outletName}</div>
                      </div>
                    ) : outletName ? (
                      <span className="font-semibold text-sm text-[#1d2430]">Outlet: {outletName}</span>
                    ) : (
                      <span className="font-semibold text-sm text-[#1d2430]">Aturan Umum</span>
                    )}
                  </div>
                </div>

                {/* Bonus Harian dan Bulanan - Layout Kiri Kanan */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 p-4">
                  {/* Bonus Harian */}
                  <div>
                    <h4 className="text-sm font-semibold text-[#1d2430] mb-3">Bonus Harian</h4>
                    {group.daily ? (
                      <div>
                        <div className="text-xs text-[#7a8190] mb-3 space-y-1">
                          <div>Mulai omset {formatRupiah(group.daily.start_omset)}</div>
                          <div>Kenaikan {formatRupiah(group.daily.omset_step)}</div>
                          <div>Bonus mulai {formatRupiah(group.daily.start_bonus)}</div>
                          <div>Naik {formatRupiah(group.daily.bonus_step)} per tier</div>
                          {(group.daily.max_omset || group.daily.max_bonus) && (
                            <div className="pt-1 border-t border-[#e6eef7]">
                              {group.daily.max_omset && <div className="text-orange-600">Max omset: {formatRupiah(group.daily.max_omset)}</div>}
                              {group.daily.max_bonus && <div className="text-orange-600">Max bonus: {formatRupiah(group.daily.max_bonus)}</div>}
                            </div>
                          )}
                        </div>
                        <div className="overflow-auto">
                          <table className="min-w-full text-xs">
                            <thead>
                              <tr className="bg-[#fafcff] text-[#1d2430]">
                                <th className="text-left px-2 py-1 border-b font-medium">Minimal Omset</th>
                                <th className="text-left px-2 py-1 border-b font-medium">Bonus</th>
                              </tr>
                            </thead>
                            <tbody>
                              {(() => {
                                const startOmset = Number(group.daily.start_omset);
                                const omsetStep = Number(group.daily.omset_step);
                                const startBonus = Number(group.daily.start_bonus);
                                const bonusStep = Number(group.daily.bonus_step);
                                const maxOmset = group.daily.max_omset ? Number(group.daily.max_omset) : null;
                                const maxBonus = group.daily.max_bonus ? Number(group.daily.max_bonus) : null;
                                
                                const tiers = [];
                                for (let i = 0; i < 5; i++) {
                                  const omset = startOmset + i * omsetStep;
                                  const bonus = startBonus + i * bonusStep;
                                  
                                  if (maxOmset && omset > maxOmset) break;
                                  const finalBonus = maxBonus && bonus > maxBonus ? maxBonus : bonus;
                                  
                                  tiers.push({ omset, bonus: finalBonus });
                                  if (maxBonus && bonus >= maxBonus) break;
                                }
                                
                                return tiers.map((tier, idx) => (
                                  <tr key={idx} className="hover:bg-[#fafcff]">
                                    <td className="px-2 py-1 border-b text-[#1d2430]">{formatRupiah(tier.omset)}</td>
                                    <td className="px-2 py-1 border-b text-emerald-700 font-medium">{formatRupiah(tier.bonus)}</td>
                                  </tr>
                                ));
                              })()}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-[#7a8190] italic">Tidak ada aturan bonus harian</div>
                    )}
                  </div>

                  {/* Bonus Bulanan */}
                  <div>
                    <h4 className="text-sm font-semibold text-[#1d2430] mb-3">Bonus Bulanan</h4>
                    {group.monthly ? (
                      <div>
                        <div className="text-xs text-[#7a8190] mb-3 space-y-1">
                          <div>Mulai omset {formatRupiah(group.monthly.start_omset)}</div>
                          <div>Kenaikan {formatRupiah(group.monthly.omset_step)}</div>
                          <div>Bonus mulai {formatRupiah(group.monthly.start_bonus)}</div>
                          <div>Naik {formatRupiah(group.monthly.bonus_step)} per tier</div>
                          {(group.monthly.max_omset || group.monthly.max_bonus) && (
                            <div className="pt-1 border-t border-[#e6eef7]">
                              {group.monthly.max_omset && <div className="text-orange-600">Max omset: {formatRupiah(group.monthly.max_omset)}</div>}
                              {group.monthly.max_bonus && <div className="text-orange-600">Max bonus: {formatRupiah(group.monthly.max_bonus)}</div>}
                            </div>
                          )}
                        </div>
                        <div className="overflow-auto">
                          <table className="min-w-full text-xs">
                            <thead>
                              <tr className="bg-[#fafcff] text-[#1d2430]">
                                <th className="text-left px-2 py-1 border-b font-medium">Minimal Omset</th>
                                <th className="text-left px-2 py-1 border-b font-medium">Bonus</th>
                              </tr>
                            </thead>
                            <tbody>
                              {(() => {
                                const startOmset = Number(group.monthly.start_omset);
                                const omsetStep = Number(group.monthly.omset_step);
                                const startBonus = Number(group.monthly.start_bonus);
                                const bonusStep = Number(group.monthly.bonus_step);
                                const maxOmset = group.monthly.max_omset ? Number(group.monthly.max_omset) : null;
                                const maxBonus = group.monthly.max_bonus ? Number(group.monthly.max_bonus) : null;
                                
                                const tiers = [];
                                for (let i = 0; i < 5; i++) {
                                  const omset = startOmset + i * omsetStep;
                                  const bonus = startBonus + i * bonusStep;
                                  
                                  if (maxOmset && omset > maxOmset) break;
                                  const finalBonus = maxBonus && bonus > maxBonus ? maxBonus : bonus;
                                  
                                  tiers.push({ omset, bonus: finalBonus });
                                  if (maxBonus && bonus >= maxBonus) break;
                                }
                                
                                return tiers.map((tier, idx) => (
                                  <tr key={idx} className="hover:bg-[#fafcff]">
                                    <td className="px-2 py-1 border-b text-[#1d2430]">{formatRupiah(tier.omset)}</td>
                                    <td className="px-2 py-1 border-b text-emerald-700 font-medium">{formatRupiah(tier.bonus)}</td>
                                  </tr>
                                ));
                              })()}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-[#7a8190] italic">Tidak ada aturan bonus bulanan</div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Pagination Controls */}
          {groupedBonusRules.length > 0 && totalPages > 1 && (
            <div className="flex items-center justify-between mt-6 px-4 py-3 bg-white rounded-lg border border-[#e6eef7]">
              <div className="text-sm text-[#7a8190]">
                Halaman {currentPage} dari {totalPages} • {groupedBonusRules.length} total aturan
              </div>
              
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1 text-sm border border-[#e6eef7] rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  ← Sebelumnya
                </button>
                
                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                    let page;
                    if (totalPages <= 5) {
                      page = i + 1;
                    } else if (currentPage <= 3) {
                      page = i + 1;
                    } else if (currentPage >= totalPages - 2) {
                      page = totalPages - 4 + i;
                    } else {
                      page = currentPage - 2 + i;
                    }
                    
                    return (
                      <button
                        key={page}
                        type="button"
                        onClick={() => setCurrentPage(page)}
                        className={`px-3 py-1 text-sm rounded transition-colors ${
                          currentPage === page
                            ? 'bg-blue-600 text-white'
                            : 'border border-[#e6eef7] hover:bg-gray-50'
                        }`}
                      >
                        {page}
                      </button>
                    );
                  })}
                </div>
                
                <button
                  type="button"
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1 text-sm border border-[#e6eef7] rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Selanjutnya →
                </button>
              </div>
            </div>
          )}

          {/* Show total count when no pagination needed */}
          {groupedBonusRules.length > 0 && totalPages <= 1 && (
            <div className="mt-4 text-center text-sm text-[#7a8190]">
              {groupedBonusRules.length} aturan bonus ditemukan
            </div>
          )}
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

      {/* Bonus Rule Modal */}
      {showBonusModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-white rounded-lg shadow-lg w-[92%] max-w-2xl p-4 md:p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base md:text-lg font-semibold text-gray-900">
                Ubah Aturan Bonus
              </h2>
              <button
                type="button"
                onClick={() => setShowBonusModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>

            {bonusFormError && (
              <div className="mb-4 text-red-600 text-sm px-2 py-1 bg-red-50 rounded border border-red-200">
                {bonusFormError}
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBonusFormError(null);
                setBonusFormSaving(true);

                try {
                  const promises = [];
                  
                  console.log('Form data before submission:', bonusFormData);
                  
                  // Update ALL existing bonus rules with new values
                  const allBonusRules = bonusRules;
                  
                  // Update semua daily rules
                  if (bonusFormData.daily_start_omset && bonusFormData.daily_omset_step && 
                      bonusFormData.daily_start_bonus && bonusFormData.daily_bonus_step) {
                    
                    const dailyRules = allBonusRules.filter(rule => rule.bonus_period === 'daily');
                    
                    for (const rule of dailyRules) {
                      promises.push(
                        fetch("/api/outlet-keeper-bonus-rules", {
                          method: "PUT",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            id: rule.id,
                            outlet_id: rule.outlet_id,
                            outlet_keeper_id: rule.outlet_keeper_id,
                            bonus_period: "daily",
                            start_omset: Number(bonusFormData.daily_start_omset),
                            omset_step: Number(bonusFormData.daily_omset_step),
                            start_bonus: Number(bonusFormData.daily_start_bonus),
                            bonus_step: Number(bonusFormData.daily_bonus_step),
                            max_omset: rule.max_omset, // Pertahankan max_omset yang ada
                            max_bonus: rule.max_bonus, // Pertahankan max_bonus yang ada
                          }),
                        })
                      );
                    }
                    
                    console.log(`Updating ${dailyRules.length} daily bonus rules`);
                  }

                  // Update semua monthly rules
                  if (bonusFormData.monthly_start_omset && bonusFormData.monthly_omset_step && 
                      bonusFormData.monthly_start_bonus && bonusFormData.monthly_bonus_step) {
                    
                    const monthlyRules = allBonusRules.filter(rule => rule.bonus_period === 'monthly');
                    
                    for (const rule of monthlyRules) {
                      promises.push(
                        fetch("/api/outlet-keeper-bonus-rules", {
                          method: "PUT",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            id: rule.id,
                            outlet_id: rule.outlet_id,
                            outlet_keeper_id: rule.outlet_keeper_id,
                            bonus_period: "monthly",
                            start_omset: Number(bonusFormData.monthly_start_omset),
                            omset_step: Number(bonusFormData.monthly_omset_step),
                            start_bonus: Number(bonusFormData.monthly_start_bonus),
                            bonus_step: Number(bonusFormData.monthly_bonus_step),
                            max_omset: rule.max_omset, // Pertahankan max_omset yang ada
                            max_bonus: rule.max_bonus, // Pertahankan max_bonus yang ada
                          }),
                        })
                      );
                    }
                    
                    console.log(`Updating ${monthlyRules.length} monthly bonus rules`);
                  }

                  if (promises.length === 0) {
                    throw new Error("Minimal isi satu periode bonus (harian atau bulanan)");
                  }

                  const responses = await Promise.all(promises);
                  
                  // Check semua response dengan logging yang lebih detail
                  for (let i = 0; i < responses.length; i++) {
                    const res = responses[i];
                    const json = await res.json().catch(() => ({}));
                    
                    console.log(`Response ${i + 1}:`, {
                      status: res.status,
                      ok: res.ok,
                      json: json
                    });
                    
                    if (!res.ok || !json?.success) {
                      throw new Error(json?.error || `Gagal menyimpan (HTTP ${res.status})`);
                    }
                  }

                  setShowBonusModal(false);
                  await reloadBonusRules();
                  
                  // Show success message
                  const totalUpdated = promises.length;
                  alert(`Berhasil memperbarui ${totalUpdated} aturan bonus!`);
                } catch (e: any) {
                  setBonusFormError(e?.message || "Gagal menyimpan aturan bonus");
                } finally {
                  setBonusFormSaving(false);
                }
              }}
              className="space-y-6"
            >
              {/* Bonus Harian */}
              <div className="border border-[#e6eef7] rounded-lg p-4">
                <h3 className="text-sm font-semibold text-[#1d2430] mb-3">Bonus Harian</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm mb-1 font-medium">Omset Awal</label>
                    <input
                      type="number"
                      value={bonusFormData.daily_start_omset}
                      onChange={(e) => setBonusFormData(prev => ({ ...prev, daily_start_omset: e.target.value }))}
                      className="border border-[#e6eef7] rounded-lg px-3 h-10 w-full"
                      placeholder="Contoh: 1000000"
                      min={0}
                    />
                  </div>

                  <div>
                    <label className="block text-sm mb-1 font-medium">Kenaikan Omset</label>
                    <input
                      type="number"
                      value={bonusFormData.daily_omset_step}
                      onChange={(e) => setBonusFormData(prev => ({ ...prev, daily_omset_step: e.target.value }))}
                      className="border border-[#e6eef7] rounded-lg px-3 h-10 w-full"
                      placeholder="Contoh: 500000"
                      min={0}
                    />
                  </div>

                  <div>
                    <label className="block text-sm mb-1 font-medium">Bonus Awal</label>
                    <input
                      type="number"
                      value={bonusFormData.daily_start_bonus}
                      onChange={(e) => setBonusFormData(prev => ({ ...prev, daily_start_bonus: e.target.value }))}
                      className="border border-[#e6eef7] rounded-lg px-3 h-10 w-full"
                      placeholder="Contoh: 50000"
                      min={0}
                    />
                  </div>

                  <div>
                    <label className="block text-sm mb-1 font-medium">Kenaikan Bonus</label>
                    <input
                      type="number"
                      value={bonusFormData.daily_bonus_step}
                      onChange={(e) => setBonusFormData(prev => ({ ...prev, daily_bonus_step: e.target.value }))}
                      className="border border-[#e6eef7] rounded-lg px-3 h-10 w-full"
                      placeholder="Contoh: 25000"
                      min={0}
                    />
                  </div>
                </div>
              </div>

              {/* Bonus Bulanan */}
              <div className="border border-[#e6eef7] rounded-lg p-4">
                <h3 className="text-sm font-semibold text-[#1d2430] mb-3">Bonus Bulanan</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm mb-1 font-medium">Omset Awal</label>
                    <input
                      type="number"
                      value={bonusFormData.monthly_start_omset}
                      onChange={(e) => setBonusFormData(prev => ({ ...prev, monthly_start_omset: e.target.value }))}
                      className="border border-[#e6eef7] rounded-lg px-3 h-10 w-full"
                      placeholder="Contoh: 10000000"
                      min={0}
                    />
                  </div>

                  <div>
                    <label className="block text-sm mb-1 font-medium">Kenaikan Omset</label>
                    <input
                      type="number"
                      value={bonusFormData.monthly_omset_step}
                      onChange={(e) => setBonusFormData(prev => ({ ...prev, monthly_omset_step: e.target.value }))}
                      className="border border-[#e6eef7] rounded-lg px-3 h-10 w-full"
                      placeholder="Contoh: 2000000"
                      min={0}
                    />
                  </div>

                  <div>
                    <label className="block text-sm mb-1 font-medium">Bonus Awal</label>
                    <input
                      type="number"
                      value={bonusFormData.monthly_start_bonus}
                      onChange={(e) => setBonusFormData(prev => ({ ...prev, monthly_start_bonus: e.target.value }))}
                      className="border border-[#e6eef7] rounded-lg px-3 h-10 w-full"
                      placeholder="Contoh: 200000"
                      min={0}
                    />
                  </div>

                  <div>
                    <label className="block text-sm mb-1 font-medium">Kenaikan Bonus</label>
                    <input
                      type="number"
                      value={bonusFormData.monthly_bonus_step}
                      onChange={(e) => setBonusFormData(prev => ({ ...prev, monthly_bonus_step: e.target.value }))}
                      className="border border-[#e6eef7] rounded-lg px-3 h-10 w-full"
                      placeholder="Contoh: 100000"
                      min={0}
                    />
                  </div>
                </div>
              </div>

              {/* Info Section */}
              <div className="border border-blue-200 rounded-lg p-4 bg-blue-50">
                <h3 className="text-sm font-semibold text-blue-800 mb-2">ℹ️ Informasi Penting</h3>
                <div className="text-xs text-blue-700 space-y-1">
                  <p>• Perubahan aturan bonus ini akan mempengaruhi SEMUA outlet dan karyawan</p>
                  <p>• Aturan yang sudah ada akan diperbarui dengan nilai baru</p>
                  <p>• Gunakan "Atur Bonus Unlimited" untuk memberikan bonus tanpa batas (mengganti aturan lama)</p>
                  <p>• Gunakan "Atur Maksimal Omset" untuk membatasi bonus tertentu (mengganti aturan lama)</p>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => setShowBonusModal(false)}
                  className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
                  disabled={bonusFormSaving}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                  disabled={bonusFormSaving}
                >
                  {bonusFormSaving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Max Omset Modal */}
      {showMaxOmsetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-white rounded-lg shadow-lg w-[95%] max-w-4xl p-4 md:p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base md:text-lg font-semibold text-gray-900">
                Atur Maksimal Omset & Bonus
              </h2>
              <button
                type="button"
                onClick={() => setShowMaxOmsetModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>

            <div className="space-y-6">
              {/* Pilih Outlet */}
              <div>
                <label className="block text-sm mb-2 font-medium">Pilih Karyawan yang Akan Dibatasi</label>
                
                {/* Search Input */}
                <div className="mb-3">
                  <input
                    type="text"
                    value={maxOmsetOutletSearch}
                    onChange={(e) => setMaxOmsetOutletSearch(e.target.value)}
                    className="border border-[#e6eef7] rounded-lg px-3 h-10 w-full"
                    placeholder="Cari karyawan..."
                  />
                </div>

                {/* Outlet Checkboxes */}
                <div className="border border-[#e6eef7] rounded-lg max-h-48 overflow-y-auto">
                  {/* Header dengan Pilih Semua */}
                  <div className="p-3 border-b border-[#e6eef7] bg-[#f6f7f9]">
                    <label className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={filteredOutletsForMaxOmset.length > 0 && selectedOutletIds.length === filteredOutletsForMaxOmset.length}
                        onChange={(e) => {
                          if (e.target.checked) {
                            // Pilih semua
                            setSelectedOutletIds(filteredOutletsForMaxOmset.map(option => option.id));
                          } else {
                            // Kosongkan semua
                            setSelectedOutletIds([]);
                          }
                        }}
                        className="rounded border-gray-300"
                      />
                      <span className="text-sm font-medium text-gray-900">
                        Pilih Semua ({filteredOutletsForMaxOmset.length})
                      </span>
                    </label>
                  </div>
                  
                  <div className="p-3 space-y-2">
                    {maxOmsetModalLoading ? (
                      <div className="text-center py-6">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mx-auto mb-2"></div>
                        <div className="text-sm text-gray-500">Memuat data...</div>
                      </div>
                    ) : filteredOutletsForMaxOmset.length === 0 ? (
                      <div className="text-sm text-gray-500 text-center py-4">
                        {maxOmsetOutletSearch ? "Tidak ada karyawan yang cocok" : "Tidak ada karyawan tersedia"}
                      </div>
                    ) : (
                      filteredOutletsForMaxOmset.map((option) => (
                        <label key={option.id} className="flex items-start space-x-2 cursor-pointer hover:bg-gray-50 p-2 rounded">
                          <input
                            type="checkbox"
                            checked={selectedOutletIds.includes(option.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedOutletIds(prev => [...prev, option.id]);
                              } else {
                                setSelectedOutletIds(prev => prev.filter(id => id !== option.id));
                              }
                            }}
                            className="rounded border-gray-300 mt-1"
                          />
                          <div className="flex-1">
                            <div className="text-sm text-gray-900 font-medium flex items-center gap-2">
                              {option.name}
                              {(() => {
                                const dailyRule = bonusRules.find(rule => 
                                  rule.bonus_period === 'daily' && 
                                  rule.outlet_keeper_id === option.id
                                );
                                const monthlyRule = bonusRules.find(rule => 
                                  rule.bonus_period === 'monthly' && 
                                  rule.outlet_keeper_id === option.id
                                );
                                
                                if (dailyRule || monthlyRule) {
                                  const isUnlimited = (dailyRule && dailyRule.max_omset === null && dailyRule.max_bonus === null) ||
                                                    (monthlyRule && monthlyRule.max_omset === null && monthlyRule.max_bonus === null);
                                  const isLimited = (dailyRule && (dailyRule.max_omset !== null || dailyRule.max_bonus !== null)) ||
                                                  (monthlyRule && (monthlyRule.max_omset !== null || monthlyRule.max_bonus !== null));
                                  
                                  if (isUnlimited) {
                                    return <span className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded">Unlimited</span>;
                                  } else if (isLimited) {
                                    return <span className="text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded">Limited</span>;
                                  } else {
                                    return <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">Default</span>;
                                  }
                                }
                                return <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded">Default</span>;
                              })()}
                            </div>
                            <div className="text-xs text-gray-500">
                              Karyawan - {option.outletName}
                            </div>
                          </div>
                        </label>
                      ))
                    )}
                  </div>
                  <div className="px-3 py-2 bg-[#f6f7f9] text-xs text-gray-600 flex items-center justify-between border-t border-[#e6eef7]">
                    <div>Terpilih: {selectedOutletIds.length} karyawan</div>
                    <button
                      type="button"
                      onClick={() => setSelectedOutletIds([])}
                      className="text-xs text-gray-700 hover:underline"
                    >
                      Kosongkan Semua
                    </button>
                  </div>
                </div>
              </div>

              {/* Bonus Tables */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Bonus Harian */}
                <div>
                  <h3 className="text-sm font-semibold text-[#1d2430] mb-2">Maksimal Bonus Harian</h3>
                  <p className="text-xs text-gray-500 mb-3">Klik baris di tabel untuk memilih maksimal bonus</p>
                  <div className="border border-[#e6eef7] rounded-lg overflow-hidden">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-[#fafcff] text-[#1d2430]">
                          <th className="text-left px-3 py-2 border-b font-medium">Minimal Omset</th>
                          <th className="text-left px-3 py-2 border-b font-medium">Bonus Didapat</th>
                        </tr>
                      </thead>
                      <tbody>
                        {generateBonusTiers(bonusFormData, 'daily', dailyBonusRows).map((tier, idx) => (
                          <tr 
                            key={idx} 
                            className={`cursor-pointer hover:bg-blue-50 ${
                              selectedDailyBonus?.omset === tier.omset && selectedDailyBonus?.bonus === tier.bonus 
                                ? 'bg-blue-100' 
                                : ''
                            }`}
                            onClick={() => setSelectedDailyBonus(tier)}
                          >
                            <td className="px-3 py-2 border-b text-[#1d2430]">{formatRupiah(tier.omset)}</td>
                            <td className="px-3 py-2 border-b text-emerald-700 font-medium">{formatRupiah(tier.bonus)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {generateBonusTiers(bonusFormData, 'daily', dailyBonusRows).length === 0 && (
                      <div className="p-4 text-center text-sm text-gray-500">
                        Isi data bonus harian terlebih dahulu
                      </div>
                    )}
                    {generateBonusTiers(bonusFormData, 'daily', dailyBonusRows).length > 0 && (
                      <div className="p-3 border-t border-[#e6eef7] text-center">
                        <button
                          type="button"
                          onClick={() => setDailyBonusRows(prev => prev + 5)}
                          className="text-sm text-blue-600 hover:text-blue-800"
                        >
                          + Tampilkan 5 Baris Lagi
                        </button>
                      </div>
                    )}
                  </div>
                  {selectedDailyBonus && (
                    <div className="mt-2 text-xs text-green-600">
                      ✓ Dipilih: Max omset {formatRupiah(selectedDailyBonus.omset)}, Max bonus {formatRupiah(selectedDailyBonus.bonus)}
                    </div>
                  )}
                </div>

                {/* Bonus Bulanan */}
                <div>
                  <h3 className="text-sm font-semibold text-[#1d2430] mb-2">Maksimal Bonus Bulanan</h3>
                  <p className="text-xs text-gray-500 mb-3">Klik baris di tabel untuk memilih maksimal bonus</p>
                  <div className="border border-[#e6eef7] rounded-lg overflow-hidden">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-[#fafcff] text-[#1d2430]">
                          <th className="text-left px-3 py-2 border-b font-medium">Minimal Omset</th>
                          <th className="text-left px-3 py-2 border-b font-medium">Bonus Didapat</th>
                        </tr>
                      </thead>
                      <tbody>
                        {generateBonusTiers(bonusFormData, 'monthly', monthlyBonusRows).map((tier, idx) => (
                          <tr 
                            key={idx} 
                            className={`cursor-pointer hover:bg-blue-50 ${
                              selectedMonthlyBonus?.omset === tier.omset && selectedMonthlyBonus?.bonus === tier.bonus 
                                ? 'bg-blue-100' 
                                : ''
                            }`}
                            onClick={() => setSelectedMonthlyBonus(tier)}
                          >
                            <td className="px-3 py-2 border-b text-[#1d2430]">{formatRupiah(tier.omset)}</td>
                            <td className="px-3 py-2 border-b text-emerald-700 font-medium">{formatRupiah(tier.bonus)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {generateBonusTiers(bonusFormData, 'monthly', monthlyBonusRows).length === 0 && (
                      <div className="p-4 text-center text-sm text-gray-500">
                        Isi data bonus bulanan terlebih dahulu
                      </div>
                    )}
                    {generateBonusTiers(bonusFormData, 'monthly', monthlyBonusRows).length > 0 && (
                      <div className="p-3 border-t border-[#e6eef7] text-center">
                        <button
                          type="button"
                          onClick={() => setMonthlyBonusRows(prev => prev + 5)}
                          className="text-sm text-blue-600 hover:text-blue-800"
                        >
                          + Tampilkan 5 Baris Lagi
                        </button>
                      </div>
                    )}
                  </div>
                  {selectedMonthlyBonus && (
                    <div className="mt-2 text-xs text-green-600">
                      ✓ Dipilih: Max omset {formatRupiah(selectedMonthlyBonus.omset)}, Max bonus {formatRupiah(selectedMonthlyBonus.bonus)}
                    </div>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-2 pt-4 border-t border-[#e6eef7]">
                <button
                  type="button"
                  onClick={() => setShowMaxOmsetModal(false)}
                  className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (selectedOutletIds.length === 0 || (!selectedDailyBonus && !selectedMonthlyBonus)) {
                      return;
                    }

                    try {
                      const promises = [];

                      // Buat bonus rules baru untuk setiap karyawan yang dipilih
                      for (const employeeId of selectedOutletIds) {
                        // Dapatkan outlet_id dari data karyawan
                        const employee = allEmployees.find(emp => emp.id === employeeId);
                        const outletId = employee ? employee.outlet_id : null;
                        
                        console.log('Processing employee for max omset:', employeeId, 'outlet:', outletId);
                        
                        // Cari existing rules untuk karyawan ini
                        const existingDailyRule = bonusRules.find(rule => 
                          rule.bonus_period === 'daily' && 
                          rule.outlet_keeper_id === employeeId
                        );
                        const existingMonthlyRule = bonusRules.find(rule => 
                          rule.bonus_period === 'monthly' && 
                          rule.outlet_keeper_id === employeeId
                        );
                        
                        // Hapus existing rules jika ada
                        if (existingDailyRule) {
                          console.log('Deleting existing daily rule:', existingDailyRule.id);
                          promises.push(
                            fetch("/api/outlet-keeper-bonus-rules", {
                              method: "DELETE",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ id: existingDailyRule.id }),
                            })
                          );
                        }
                        
                        if (existingMonthlyRule) {
                          console.log('Deleting existing monthly rule:', existingMonthlyRule.id);
                          promises.push(
                            fetch("/api/outlet-keeper-bonus-rules", {
                              method: "DELETE",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ id: existingMonthlyRule.id }),
                            })
                          );
                        }
                        
                        // Buat limited rules baru
                        if (selectedDailyBonus) {
                          const dailyRule = bonusRules.find(rule => rule.bonus_period === 'daily' && !rule.outlet_keeper_id);
                          if (dailyRule) {
                            console.log('Creating new limited daily rule for employee:', employeeId);
                            promises.push(
                              fetch("/api/outlet-keeper-bonus-rules", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  outlet_id: outletId,
                                  outlet_keeper_id: employeeId,
                                  bonus_period: "daily",
                                  start_omset: dailyRule.start_omset,
                                  omset_step: dailyRule.omset_step,
                                  start_bonus: dailyRule.start_bonus,
                                  bonus_step: dailyRule.bonus_step,
                                  max_omset: selectedDailyBonus.omset,
                                  max_bonus: selectedDailyBonus.bonus,
                                }),
                              })
                            );
                          }
                        }

                        if (selectedMonthlyBonus) {
                          const monthlyRule = bonusRules.find(rule => rule.bonus_period === 'monthly' && !rule.outlet_keeper_id);
                          if (monthlyRule) {
                            console.log('Creating new limited monthly rule for employee:', employeeId);
                            promises.push(
                              fetch("/api/outlet-keeper-bonus-rules", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  outlet_id: outletId,
                                  outlet_keeper_id: employeeId,
                                  bonus_period: "monthly",
                                  start_omset: monthlyRule.start_omset,
                                  omset_step: monthlyRule.omset_step,
                                  start_bonus: monthlyRule.start_bonus,
                                  bonus_step: monthlyRule.bonus_step,
                                  max_omset: selectedMonthlyBonus.omset,
                                  max_bonus: selectedMonthlyBonus.bonus,
                                }),
                              })
                            );
                          }
                        }
                      }

                      // Execute all promises
                      const responses = await Promise.all(promises);
                      
                      // Check all responses
                      for (const res of responses) {
                        const json = await res.json().catch(() => ({}));
                        if (!res.ok || !json?.success) {
                          throw new Error(json?.error || `Gagal menyimpan (HTTP ${res.status})`);
                        }
                      }

                      // Success - close modal and reload data
                      setShowMaxOmsetModal(false);
                      await reloadBonusRules();
                      
                      alert(`Berhasil mengatur batasan maksimal untuk ${selectedOutletIds.length} karyawan`);
                    } catch (error: any) {
                      console.error('Error saving max omset settings:', error);
                      alert(error?.message || 'Gagal menyimpan pengaturan maksimal omset');
                    }
                  }}
                  className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700"
                  disabled={selectedOutletIds.length === 0 || (!selectedDailyBonus && !selectedMonthlyBonus)}
                >
                  Ubah ke Bonus Terbatas
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Unlimited Bonus Modal - Terpisah */}
      {showUnlimitedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-white rounded-lg shadow-lg w-[92%] max-w-2xl p-4 md:p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base md:text-lg font-semibold text-gray-900">
                Atur Bonus Unlimited
              </h2>
              <button
                type="button"
                onClick={() => setShowUnlimitedModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div className="border border-purple-200 rounded-lg p-4 bg-purple-50">
                <h3 className="text-sm font-semibold text-purple-800 mb-2">ℹ️ Tentang Bonus Unlimited</h3>
                <div className="text-xs text-purple-700 space-y-1">
                  <p>• Karyawan dengan bonus unlimited tidak memiliki batasan maksimal omset dan bonus</p>
                  <p>• Bonus akan terus bertambah sesuai dengan kenaikan omset</p>
                  <p>• Jika karyawan sudah memiliki aturan bonus (terbatas/unlimited), aturan lama akan diganti</p>
                  <p>• Pilih karyawan yang akan mendapat privilege unlimited ini</p>
                </div>
              </div>

              {/* Search Input */}
              <div>
                <label className="block text-sm mb-1 font-medium">Cari Karyawan</label>
                <input
                  type="text"
                  value={unlimitedBonusSearch}
                  onChange={(e) => setUnlimitedBonusSearch(e.target.value)}
                  className="border border-[#e6eef7] rounded-lg px-3 h-10 w-full"
                  placeholder="Cari karyawan..."
                />
              </div>

              {/* Select All Controls */}
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    const allIds = filteredUnlimitedOptions.map(option => option.id);
                    setSelectedUnlimitedIds(prev => {
                      const newSet = new Set(prev);
                      allIds.forEach(id => newSet.add(id));
                      return Array.from(newSet);
                    });
                  }}
                  className="text-sm text-purple-600 hover:text-purple-800 font-medium"
                >
                  Pilih Semua ({filteredUnlimitedOptions.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const filteredIds = new Set(filteredUnlimitedOptions.map(option => option.id));
                    setSelectedUnlimitedIds(prev => prev.filter(id => !filteredIds.has(id)));
                  }}
                  className="text-sm text-gray-600 hover:text-gray-800"
                >
                  Kosongkan
                </button>
              </div>

              {/* Options List */}
              <div className="border border-[#e6eef7] rounded-lg max-h-64 overflow-y-auto">
                {filteredUnlimitedOptions.length === 0 ? (
                  <div className="p-4 text-sm text-gray-500 text-center">
                    {unlimitedBonusSearch ? "Tidak ada hasil ditemukan" : "Tidak ada data tersedia"}
                  </div>
                ) : (
                  <div className="p-2 space-y-1">
                    {filteredUnlimitedOptions.map((option) => (
                      <label
                        key={option.id}
                        className="flex items-start space-x-2 cursor-pointer hover:bg-purple-50 p-2 rounded"
                      >
                        <input
                          type="checkbox"
                          checked={selectedUnlimitedIds.includes(option.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedUnlimitedIds(prev => [...prev, option.id]);
                            } else {
                              setSelectedUnlimitedIds(prev => prev.filter(id => id !== option.id));
                            }
                          }}
                          className="rounded border-purple-300 text-purple-600 mt-1"
                        />
                        <div className="flex-1">
                          <div className="text-sm font-medium text-gray-900 flex items-center gap-2">
                            👤 {option.name}
                            {(() => {
                              const dailyRule = bonusRules.find(rule => 
                                rule.bonus_period === 'daily' && 
                                rule.outlet_keeper_id === option.id
                              );
                              const monthlyRule = bonusRules.find(rule => 
                                rule.bonus_period === 'monthly' && 
                                rule.outlet_keeper_id === option.id
                              );
                              
                              if (dailyRule || monthlyRule) {
                                const isUnlimited = (dailyRule && dailyRule.max_omset === null && dailyRule.max_bonus === null) ||
                                                  (monthlyRule && monthlyRule.max_omset === null && monthlyRule.max_bonus === null);
                                const isLimited = (dailyRule && (dailyRule.max_omset !== null || dailyRule.max_bonus !== null)) ||
                                                (monthlyRule && (monthlyRule.max_omset !== null || monthlyRule.max_bonus !== null));
                                
                                if (isUnlimited) {
                                  return <span className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded">Unlimited</span>;
                                } else if (isLimited) {
                                  return <span className="text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded">Limited</span>;
                                } else {
                                  return <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">Default</span>;
                                }
                              }
                              return <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded">Default</span>;
                            })()}
                          </div>
                          <div className="text-xs text-gray-500">
                            Karyawan - {option.outletName}
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* Selected Count */}
              <div className="text-sm text-purple-600">
                Terpilih: {selectedUnlimitedIds.length} karyawan
                {selectedUnlimitedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedUnlimitedIds([])}
                    className="ml-2 text-purple-800 hover:underline"
                  >
                    Kosongkan Semua
                  </button>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-2 pt-4 border-t border-[#e6eef7]">
                <button
                  type="button"
                  onClick={() => setShowUnlimitedModal(false)}
                  className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (selectedUnlimitedIds.length === 0) {
                      alert("Pilih minimal 1 karyawan");
                      return;
                    }

                    try {
                      const promises = [];

                      // Untuk setiap karyawan yang dipilih, hapus rules yang ada dan buat yang baru
                      for (const employeeId of selectedUnlimitedIds) {
                        // Get outlet_id from employee data
                        const employee = allEmployees.find(emp => emp.id === employeeId);
                        const outletId = employee ? employee.outlet_id : null;
                        
                        console.log('Processing employee:', employeeId, 'outlet:', outletId);
                        
                        // Cari existing rules untuk karyawan ini
                        const existingDailyRule = bonusRules.find(rule => 
                          rule.bonus_period === 'daily' && 
                          rule.outlet_keeper_id === employeeId
                        );
                        const existingMonthlyRule = bonusRules.find(rule => 
                          rule.bonus_period === 'monthly' && 
                          rule.outlet_keeper_id === employeeId
                        );
                        
                        // Hapus existing rules jika ada
                        if (existingDailyRule) {
                          console.log('Deleting existing daily rule:', existingDailyRule.id);
                          promises.push(
                            fetch("/api/outlet-keeper-bonus-rules", {
                              method: "DELETE",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ id: existingDailyRule.id }),
                            })
                          );
                        }
                        
                        if (existingMonthlyRule) {
                          console.log('Deleting existing monthly rule:', existingMonthlyRule.id);
                          promises.push(
                            fetch("/api/outlet-keeper-bonus-rules", {
                              method: "DELETE",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ id: existingMonthlyRule.id }),
                            })
                          );
                        }
                        
                        // Buat unlimited rules baru
                        // Create unlimited daily rule if daily bonus is configured
                        if (bonusFormData.daily_start_omset) {
                          console.log('Creating new unlimited daily rule for employee:', employeeId);
                          promises.push(
                            fetch("/api/outlet-keeper-bonus-rules", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                outlet_id: outletId,
                                outlet_keeper_id: employeeId,
                                bonus_period: "daily",
                                start_omset: Number(bonusFormData.daily_start_omset),
                                omset_step: Number(bonusFormData.daily_omset_step),
                                start_bonus: Number(bonusFormData.daily_start_bonus),
                                bonus_step: Number(bonusFormData.daily_bonus_step),
                                max_omset: null, // Unlimited
                                max_bonus: null, // Unlimited
                              }),
                            })
                          );
                        }
                        
                        // Create unlimited monthly rule if monthly bonus is configured
                        if (bonusFormData.monthly_start_omset) {
                          console.log('Creating new unlimited monthly rule for employee:', employeeId);
                          promises.push(
                            fetch("/api/outlet-keeper-bonus-rules", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                outlet_id: outletId,
                                outlet_keeper_id: employeeId,
                                bonus_period: "monthly",
                                start_omset: Number(bonusFormData.monthly_start_omset),
                                omset_step: Number(bonusFormData.monthly_omset_step),
                                start_bonus: Number(bonusFormData.monthly_start_bonus),
                                bonus_step: Number(bonusFormData.monthly_bonus_step),
                                max_omset: null, // Unlimited
                                max_bonus: null, // Unlimited
                              }),
                            })
                          );
                        }
                      }

                      // Execute all promises
                      const responses = await Promise.all(promises);
                      
                      // Check all responses
                      for (const res of responses) {
                        const json = await res.json().catch(() => ({}));
                        if (!res.ok || !json?.success) {
                          throw new Error(json?.error || `Gagal menyimpan (HTTP ${res.status})`);
                        }
                      }

                      // Success - close modal and reload data
                      setShowUnlimitedModal(false);
                      await reloadBonusRules();
                      
                      // Reset selections
                      setSelectedUnlimitedIds([]);
                      setUnlimitedBonusSearch("");
                      
                      alert(`Berhasil mengatur bonus unlimited untuk ${selectedUnlimitedIds.length} karyawan`);
                    } catch (error: any) {
                      console.error('Error saving unlimited bonus:', error);
                      alert(error?.message || 'Gagal menyimpan bonus unlimited');
                    }
                  }}
                  className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
                  disabled={selectedUnlimitedIds.length === 0}
                >
                  Ubah ke Bonus Unlimited
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
