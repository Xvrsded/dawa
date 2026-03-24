"use client";

import { useState, useEffect, useRef } from "react";
import * as XLSX from 'xlsx';

import { 
  SearchIcon, 
  BuildingIcon,
  UserIcon,
  CheckIcon,
  XIcon,
  DownloadIcon,
  AlertCircleIcon
} from "../../components/Icons";

interface Outlet {
  id: string;
  name: string;
  code: string;
}

interface Warehouse {
  id: string;
  name: string;
  address?: string | null;
}

interface Admin {
  id: string;
  user_id: string;
  full_name: string;
  wa_number?: string;
}

interface WarehouseAdmin {
  warehouse_admin_id: string;
  warehouse_id: string;
  full_name: string;
  wa_number?: string;
}

export default function LaporanLabaRugiPage() {
  const [selectedOutlet, setSelectedOutlet] = useState("");
  const [selectedWarehouse, setSelectedWarehouse] = useState("");
  const [reportType, setReportType] = useState<"management" | "warehouse">("management");
  const [outletDropdownOpen, setOutletDropdownOpen] = useState(false);
  const [outletSearch, setOutletSearch] = useState("");
  const outletDropdownRef = useRef<HTMLDivElement | null>(null);
  const [warehouseDropdownOpen, setWarehouseDropdownOpen] = useState(false);
  const [warehouseSearch, setWarehouseSearch] = useState("");
  const warehouseDropdownRef = useRef<HTMLDivElement | null>(null);
  const [selectedAdmin, setSelectedAdmin] = useState("");
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [showDataCheck, setShowDataCheck] = useState(false);
  const [dataComplete, setDataComplete] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isCheckingData, setIsCheckingData] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [warehouseAdmins, setWarehouseAdmins] = useState<WarehouseAdmin[]>([]);
  const [isLoadingPenjualan, setIsLoadingPenjualan] = useState(false);
  const [isLoadingPembelian, setIsLoadingPembelian] = useState(false);
  const [isLoadingStokAwal, setIsLoadingStokAwal] = useState(false);
  const [formData, setFormData] = useState({
    // Penjualan & COGS
    penjualan: "",
    stokAwal: "",
    pembelianBahanBaku: "",
    stokAkhir: "",
    
    // Pengeluaran
    bebanPerlengkapanDapur: "",
    bebanPerlengkapanKasir: "",
    biayaSewa: "",
    bebanGaji: "",
    bebanLainLain: "",
    biayaUtilitas: "",
    
    // Arus Kas
    kasAwal: "",
    persediaanBaru: "",
    peralatan: ""
  });

  useEffect(() => {
    const loadMe = async () => {
      try {
        const res = await fetch("/api/auth/me");
        const json = await res.json().catch(() => null as any);
        const uid = json?.user?.id ? String(json.user.id) : "";
        setCurrentUserId(uid);
      } catch {
        setCurrentUserId("");
      }
    };
    loadMe();
  }, []);

  // Load admins from API
  useEffect(() => {
    const fetchAdmins = async () => {
      try {
        const res = await fetch('/api/admin');
        const data = await res.json();
        if (data?.success && Array.isArray(data.data)) {
          setAdmins(data.data);
        } else {
          setAdmins([]);
        }
      } catch (e) {
        console.error('Error fetching admins:', e);
        setAdmins([]);
      }
    };
    fetchAdmins();
  }, []);

  // Load warehouse admins from API (warehouse_admin)
  useEffect(() => {
    const fetchWarehouseAdmins = async () => {
      try {
        const res = await fetch('/api/warehouse/admin');
        const data = await res.json().catch(() => null);
        const rows = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
        setWarehouseAdmins(rows);
      } catch (e) {
        console.error('Error fetching warehouse admins:', e);
        setWarehouseAdmins([]);
      }
    };
    fetchWarehouseAdmins();
  }, []);

  // Fetch outlets
  useEffect(() => {
    const fetchOutlets = async () => {
      try {
        const response = await fetch('/api/outlet');
        const data = await response.json();
        if (data.success) {
          setOutlets(data.data);
        }
      } catch (error) {
        console.error('Error fetching outlets:', error);
      }
    };
    fetchOutlets();
  }, []);

  // Fetch warehouses
  useEffect(() => {
    const fetchWarehouses = async () => {
      try {
        const response = await fetch('/api/warehouse');
        const data = await response.json();
        const rows = Array.isArray(data) ? data : data?.data || [];
        setWarehouses(rows);
      } catch (error) {
        console.error('Error fetching warehouses:', error);
      }
    };
    fetchWarehouses();
  }, []);

  useEffect(() => {
    if (!outletDropdownOpen) return;
    const onDocMouseDown = (e: MouseEvent) => {
      const root = outletDropdownRef.current;
      if (!root) return;
      if (root.contains(e.target as Node)) return;
      setOutletDropdownOpen(false);
    };
    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
  }, [outletDropdownOpen]);

  useEffect(() => {
    if (!warehouseDropdownOpen) return;
    const onDocMouseDown = (e: MouseEvent) => {
      const root = warehouseDropdownRef.current;
      if (!root) return;
      if (root.contains(e.target as Node)) return;
      setWarehouseDropdownOpen(false);
    };
    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
  }, [warehouseDropdownOpen]);


  const handleOutletSelect = (outletId: string) => {
    if (!outletId) {
      setSelectedOutlet("");
      setShowDataCheck(false);
      setDataComplete(false);
      setShowForm(false);
      setSelectedAdmin("");
      setOutletDropdownOpen(false);
      setOutletSearch("");
      return;
    }

    setSelectedOutlet(outletId);
    setShowDataCheck(false);
    setDataComplete(false);
    setShowForm(false);
    setSelectedAdmin("");
    setOutletDropdownOpen(false);
    setOutletSearch("");
    checkDataKelengkapan(outletId);
  };

  const handleWarehouseSelect = (warehouseId: string) => {
    setSelectedWarehouse(warehouseId);
    setShowDataCheck(false);
    setDataComplete(false);
    setShowForm(false);
    setSelectedAdmin("");
    setWarehouseDropdownOpen(false);
    setWarehouseSearch("");
    if (!warehouseId) {
      return;
    }

    // Untuk mode warehouse, untuk sementara tidak ada pengecekan kelengkapan data otomatis.
    // Form tetap bisa diisi manual.
    setShowDataCheck(true);
    setDataComplete(true);
  };

  const handleAdminSelect = (admin: string) => {
    setSelectedAdmin(admin);
    if (dataComplete) {
      setShowForm(true);
      // Saat form akan ditampilkan, ambil otomatis nilai penjualan bulan berjalan
      // Hanya untuk laporan management (berbasis outlet)
      if (reportType === 'management' && selectedOutlet) {
        fetchPenjualanBulanIni(selectedOutlet);
        fetchPembelianBahanBakuBulanIni(selectedOutlet);
        fetchStokAwalDariStockOpnameBulanLalu(selectedOutlet);
      }
    }
  };

  useEffect(() => {
    if (!showDataCheck) return;
    if (!dataComplete) return;
    if (selectedAdmin) return;
    if (!currentUserId) return;

    if (reportType !== "management") return;

    const match = admins.find((a: any) => String(a.user_id) === String(currentUserId));
    if (!match?.full_name) return;
    handleAdminSelect(String(match.full_name));
  }, [showDataCheck, dataComplete, selectedAdmin, currentUserId, reportType, admins]);

  // Helper untuk format tanggal YYYY-MM-DD
  const formatDate = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const checkDataKelengkapan = async (outletId: string) => {
    setIsCheckingData(true);
    setShowDataCheck(false);
    setDataComplete(false);

    // Outlet demo khusus: jika kode outlet DEMO-001 maka selalu dianggap lengkap
    const outletDemo = outlets.find((o) => o.id === outletId);
    if (outletDemo?.code === 'DEMO-001') {
      setIsCheckingData(false);
      setShowDataCheck(true);
      setDataComplete(true);
      return;
    }

    try {
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);

      const startDate = formatDate(firstDay);
      const endDate = formatDate(lastDay);

      const paramsPenjualan = new URLSearchParams({
        outlet_id: outletId,
        start_date: startDate,
        end_date: endDate,
        page: '1',
        limit: '5000',
      });

      const paramsPembelian = new URLSearchParams({
        outlet_id: outletId,
        start_date: startDate,
        end_date: endDate,
      });

      const [penjualanRes, pembelianRes, opnameRes] = await Promise.all([
        fetch(`/api/laporan-penjualan?${paramsPenjualan.toString()}`),
        fetch(`/api/warehouse-sale-summary?${paramsPembelian.toString()}`),
        fetch('/api/stock-opname'),
      ]);

      let hasSales = false;
      if (penjualanRes.ok) {
        const penjualanData = await penjualanRes.json();
        const rows = Array.isArray(penjualanData.data) ? penjualanData.data : [];
        const totalPenjualan = rows.reduce((sum: number, row: any) => sum + Number(row.total_amount || 0), 0);
        hasSales = totalPenjualan > 0;
      }

      let hasPurchases = false;
      if (pembelianRes.ok) {
        const pembelianData = await pembelianRes.json();
        const totalAmount = Number(pembelianData?.data?.total_amount || 0);
        hasPurchases = totalAmount > 0;
      }

      let hasStockOpname = false;
      if (opnameRes.ok) {
        const opnameData = await opnameRes.json();
        const rows = Array.isArray(opnameData.data) ? opnameData.data : [];
        const thisMonth = now.getMonth();
        const thisYear = now.getFullYear();

        hasStockOpname = rows.some((row: any) => {
          if (!row.opname_date) return false;
          const d = new Date(row.opname_date);
          return (
            row.outlet_id === outletId &&
            d.getMonth() === thisMonth &&
            d.getFullYear() === thisYear
          );
        });
      }

      setDataComplete(hasSales && hasPurchases && hasStockOpname);
    } catch (e) {
      console.error('Error checking profit & loss data completeness:', e);
      setDataComplete(false);
    } finally {
      setIsCheckingData(false);
      setShowDataCheck(true);
    }
  };

  const fetchStokAwalDariStockOpnameBulanLalu = async (outletId: string) => {
    try {
      setIsLoadingStokAwal(true);
      const res = await fetch(`/api/stock-opname?outlet_id=${encodeURIComponent(outletId)}`);
      if (!res.ok) {
        console.error('Gagal mengambil data stock opname untuk stok awal, status:', res.status);
        return;
      }

      const data = await res.json();
      const rows = Array.isArray(data.data) ? data.data : [];

      const now = new Date();
      const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const prevMonth = prevMonthDate.getMonth();
      const prevYear = prevMonthDate.getFullYear();

      let latestOpname: any = null;

      for (const row of rows) {
        if (!row.opname_date) continue;
        if (row.outlet_id !== outletId) continue;

        const d = new Date(row.opname_date);
        if (d.getMonth() === prevMonth && d.getFullYear() === prevYear) {
          if (!latestOpname || new Date(latestOpname.opname_date) < d) {
            latestOpname = row;
          }
        }
      }

      if (!latestOpname || !Array.isArray(latestOpname.items)) {
        return;
      }

      const totalQty = latestOpname.items.reduce((sum: number, item: any) => {
        return sum + Number(item.qty || 0);
      }, 0);

      setFormData(prev => ({
        ...prev,
        stokAwal: totalQty.toString(),
      }));
    } catch (e) {
      console.error('Error fetching previous month opening stock from stock opname:', e);
    } finally {
      setIsLoadingStokAwal(false);
    }
  };

  // Ambil total penjualan bulan berjalan dari API laporan-penjualan
  const fetchPenjualanBulanIni = async (outletId: string) => {
    try {
      setIsLoadingPenjualan(true);
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);

      const startDate = formatDate(firstDay);
      const endDate = formatDate(lastDay);

      const params = new URLSearchParams({
        outlet_id: outletId,
        start_date: startDate,
        end_date: endDate,
        page: '1',
        limit: '5000',
      });

      const res = await fetch(`/api/laporan-penjualan?${params.toString()}`);
      if (!res.ok) {
        console.error('Gagal mengambil data penjualan untuk laporan L/R, status:', res.status);
        return;
      }

      const data = await res.json();
      const rows = Array.isArray(data.data) ? data.data : [];
      const totalPenjualan = rows.reduce((sum: number, row: any) => sum + Number(row.total_amount || 0), 0);

      setFormData(prev => ({
        ...prev,
        penjualan: totalPenjualan.toString(),
      }));
    } catch (e) {
      console.error('Error fetching monthly sales for profit & loss:', e);
    } finally {
      setIsLoadingPenjualan(false);
    }
  };

  // Ambil total pembelian bahan baku bulan berjalan dari warehouse_sale
  const fetchPembelianBahanBakuBulanIni = async (outletId: string) => {
    try {
      setIsLoadingPembelian(true);
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);

      const startDate = formatDate(firstDay);
      const endDate = formatDate(lastDay);

      const params = new URLSearchParams({
        outlet_id: outletId,
        start_date: startDate,
        end_date: endDate,
      });

      const res = await fetch(`/api/warehouse-sale-summary?${params.toString()}`);
      if (!res.ok) {
        console.error('Gagal mengambil pembelian bahan baku untuk laporan L/R, status:', res.status);
        return;
      }

      const data = await res.json();
      const totalAmount = Number(data?.data?.total_amount || 0);
      const bebanPerlengkapanDapur = Number(data?.data?.beban_perlengkapan_dapur_total || 0);
      const bebanPerlengkapanKasir = Number(data?.data?.beban_perlengkapan_kasir_total || 0);
      const biayaUtilitas = Number(data?.data?.biaya_utilitas_total || 0);

      setFormData(prev => ({
        ...prev,
        pembelianBahanBaku: totalAmount.toString(),
        bebanPerlengkapanDapur: bebanPerlengkapanDapur.toString(),
        bebanPerlengkapanKasir: bebanPerlengkapanKasir.toString(),
        biayaUtilitas: biayaUtilitas.toString(),
      }));
    } catch (e) {
      console.error('Error fetching monthly raw material purchase for profit & loss:', e);
    } finally {
      setIsLoadingPembelian(false);
    }
  };

  const handleFormSubmit = async () => {
    setIsGenerating(true);
    
    try {
      // Calculate values based on Excel structure
      const penjualan = parseInt(formData.penjualan || "0");
      const stokAwal = parseInt(formData.stokAwal || "0");
      const pembelianBahanBaku = parseInt(formData.pembelianBahanBaku || "0");
      const stokAkhir = parseInt(formData.stokAkhir || "0");
      
      const bahanBakuTersedia = stokAwal + pembelianBahanBaku;
      const stokTerpakai = bahanBakuTersedia - stokAkhir;
      const labaKotor = penjualan - stokTerpakai;
      
      const totalPengeluaran = 
        parseInt(formData.bebanPerlengkapanDapur || "0") +
        parseInt(formData.bebanPerlengkapanKasir || "0") +
        parseInt(formData.biayaSewa || "0") +
        parseInt(formData.bebanGaji || "0") +
        parseInt(formData.bebanLainLain || "0") +
        parseInt(formData.biayaUtilitas || "0");
      
      const labaBersih = labaKotor - totalPengeluaran;
      
      const kasAwal = parseInt(formData.kasAwal || "0");
      const persediaanBaru = parseInt(formData.persediaanBaru || "0");
      const peralatan = parseInt(formData.peralatan || "0");
      
      const sisaKas = kasAwal + labaBersih - persediaanBaru - peralatan;

      // Create variables array
      const variables = [
        { variable_name: "Penjualan", variable_type: "revenue", amount: penjualan },
        { variable_name: "Stok Awal", variable_type: "cost", amount: stokAwal },
        { variable_name: "Pembelian Bahan Baku", variable_type: "cost", amount: pembelianBahanBaku },
        { variable_name: "Stok Akhir", variable_type: "cost", amount: stokAkhir },
        { variable_name: "Beban Perlengkapan Dapur", variable_type: "expense", amount: parseInt(formData.bebanPerlengkapanDapur || "0") },
        { variable_name: "Beban Perlengkapan Kasir", variable_type: "expense", amount: parseInt(formData.bebanPerlengkapanKasir || "0") },
        { variable_name: "Biaya Sewa", variable_type: "expense", amount: parseInt(formData.biayaSewa || "0") },
        { variable_name: "Beban Gaji", variable_type: "expense", amount: parseInt(formData.bebanGaji || "0") },
        { variable_name: "Beban Lain-Lain", variable_type: "expense", amount: parseInt(formData.bebanLainLain || "0") },
        { variable_name: "Biaya Utilitas", variable_type: "expense", amount: parseInt(formData.biayaUtilitas || "0") },
        { variable_name: "Kas Awal", variable_type: "cash", amount: kasAwal },
        { variable_name: "Persediaan Baru", variable_type: "cash", amount: persediaanBaru },
        { variable_name: "Peralatan", variable_type: "cash", amount: peralatan }
      ];

      // Create profit loss report
      const reportData = {
        outlet_id: selectedOutlet,
        report_month: new Date().getMonth() + 1,
        report_year: new Date().getFullYear(),
        total_revenue: penjualan,
        total_expense: totalPengeluaran,
        gross_profit: labaKotor,
        net_profit: labaBersih,
        variables: variables,
        report_type: reportType,
      };

      const response = await fetch('/api/laporan-laba-rugi', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(reportData),
      });

      const result = await response.json();

      if (result.success) {
        // Load template and fill in values
        const periodText = new Date().toLocaleString('id-ID', { month: 'long', year: 'numeric' }).toUpperCase();
        const templateUrl = '/images/templates/Template Laba Rugi.xlsx';

        const tmplResp = await fetch(templateUrl);
        const tmplBuffer = await tmplResp.arrayBuffer();
        const wb = XLSX.read(tmplBuffer, { type: 'array' });
        const sheetName = wb.SheetNames[0];
        const ws = wb.Sheets[sheetName];

        // Helper: find a cell containing exact text, return its address
        const findCellByValue = (value: string) => {
          const range = XLSX.utils.decode_range(ws['!ref'] || 'A1');
          for (let R = range.s.r; R <= range.e.r; R++) {
            for (let C = range.s.c; C <= range.e.c; C++) {
              const addr = XLSX.utils.encode_cell({ r: R, c: C });
              const cell = ws[addr];
              if (cell && (cell.v === value || String(cell.v).trim() === value)) {
                return { r: R, c: C };
              }
            }
          }
          return null;
        };

        // Helper: write number to column next to label (assumes amount is in the next column)
        const setAmountNextToLabel = (label: string, amount: number) => {
          const pos = findCellByValue(label);
          if (pos) {
            const targetAddr = XLSX.utils.encode_cell({ r: pos.r, c: pos.c + 1 });
            ws[targetAddr] = { t: 'n', v: amount } as any;
          }
        };

        // Helper: replace placeholder text anywhere in sheet
        const replacePlaceholder = (placeholder: string, text: string) => {
          const range = XLSX.utils.decode_range(ws['!ref'] || 'A1');
          for (let R = range.s.r; R <= range.e.r; R++) {
            for (let C = range.s.c; C <= range.e.c; C++) {
              const addr = XLSX.utils.encode_cell({ r: R, c: C });
              const cell = ws[addr];
              if (cell && typeof cell.v === 'string' && cell.v.includes(placeholder)) {
                ws[addr] = { t: 's', v: cell.v.replace(placeholder, text) } as any;
              }
            }
          }
        };

        // Fill header placeholders if template uses them
        replacePlaceholder('{{OUTLET}}',
          reportType === 'management'
            ? outlets.find(o => o.id === selectedOutlet)?.name || ''
            : warehouses.find(w => w.id === selectedWarehouse)?.name || ''
        );
        replacePlaceholder('{{ADMIN}}',
          reportType === 'management'
            ? admins.find(a => a.id === selectedAdmin)?.full_name || ''
            : warehouseAdmins.find(a => a.full_name === selectedAdmin)?.full_name || ''
        );
        replacePlaceholder('{{PERIODE}}', periodText);

        // Map and fill main Profit & Loss numbers by label
        setAmountNextToLabel('Penjualan', penjualan);
        setAmountNextToLabel('Stok Awal', stokAwal);
        setAmountNextToLabel('Pembelian Bahan Baku', pembelianBahanBaku);
        setAmountNextToLabel('Stok Akhir', stokAkhir);
        setAmountNextToLabel('Stok yang terpakai', stokTerpakai);
        setAmountNextToLabel('Laba Kotor', labaKotor);

        // Expenses
        setAmountNextToLabel('Beban Perlengkapan Dapur', parseInt(formData.bebanPerlengkapanDapur || '0'));
        setAmountNextToLabel('Beban Perlengkapan Kasir', parseInt(formData.bebanPerlengkapanKasir || '0'));
        setAmountNextToLabel('Biaya Sewa', parseInt(formData.biayaSewa || '0'));
        setAmountNextToLabel('Beban Gaji', parseInt(formData.bebanGaji || '0'));
        setAmountNextToLabel('Beban Lain-Lain', parseInt(formData.bebanLainLain || '0'));
        setAmountNextToLabel('Biaya Utilitas', parseInt(formData.biayaUtilitas || '0'));
        setAmountNextToLabel('Total Pengeluaran', totalPengeluaran);
        setAmountNextToLabel('Laba Bersih', labaBersih);

        // Cash Flow
        setAmountNextToLabel('Kas Awal', kasAwal);
        setAmountNextToLabel('Persediaan baru', persediaanBaru);
        setAmountNextToLabel('Peralatan', peralatan);
        setAmountNextToLabel('Total', kasAwal + labaBersih);
        setAmountNextToLabel('Sisa kas', sisaKas);

        // Write file preserving template formatting
        XLSX.writeFile(wb, `laporan_laba_rugi_${new Date().toISOString().split('T')[0]}.xlsx`);
        
        // Reset form
        setFormData({
          penjualan: "",
          stokAwal: "",
          pembelianBahanBaku: "",
          stokAkhir: "",
          bebanPerlengkapanDapur: "",
          bebanPerlengkapanKasir: "",
          biayaSewa: "",
          bebanGaji: "",
          bebanLainLain: "",
          biayaUtilitas: "",
          kasAwal: "",
          persediaanBaru: "",
          peralatan: ""
        });
        
        setShowForm(false);
        setShowDataCheck(false);
        setSelectedOutlet("");
        setSelectedWarehouse("");
        setSelectedAdmin("");
      }
    } catch (error) {
      console.error('Error generating report:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1d2430]">
            {reportType === "management"
              ? "Laporan Laba Rugi Management"
              : "Laporan Laba Rugi Warehouse"}
          </h1>
          <p className="text-[#7a8190] mt-1">
            {reportType === "management"
              ? "Dashboard untuk membuat laporan laba rugi cabang (management) berdasarkan data transaksi"
              : "Dashboard untuk membuat laporan laba rugi gudang (warehouse) berdasarkan data transaksi"}
          </p>
        </div>
      </div>

      {/* Create New Report */}
      <div className="bg-white rounded-lg border border-[#e6eef7] p-6">
        <h3 className="text-lg font-semibold text-[#1d2430] mb-6">Buat Laporan Laba Rugi Baru</h3>
        {/* Step 0: Pilih Jenis Laporan */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-[#1d2430] mb-2">
            Pilih Jenis Laporan
          </label>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                setReportType("management");
                setSelectedWarehouse("");
                setSelectedOutlet("");
                setSelectedAdmin("");
                setShowDataCheck(false);
                setDataComplete(false);
                setShowForm(false);
                setFormData({
                  penjualan: "",
                  stokAwal: "",
                  pembelianBahanBaku: "",
                  stokAkhir: "",
                  bebanPerlengkapanDapur: "",
                  bebanPerlengkapanKasir: "",
                  biayaSewa: "",
                  bebanGaji: "",
                  bebanLainLain: "",
                  biayaUtilitas: "",
                  kasAwal: "",
                  persediaanBaru: "",
                  peralatan: "",
                });
              }}
              className={`px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                reportType === "management"
                  ? "border-[#1283e3] bg-[#e7f3ff] text-[#1283e3]"
                  : "border-[#e6eef7] text-[#1d2430] hover:border-[#1283e3] hover:bg-[#f8fafc]"
              }`}
            >
              Laporan Laba Rugi Management
            </button>
            <button
              type="button"
              onClick={() => {
                setReportType("warehouse");
                setSelectedWarehouse("");
                setSelectedOutlet("");
                setSelectedAdmin("");
                setShowDataCheck(false);
                setDataComplete(false);
                setShowForm(false);
                setFormData({
                  penjualan: "",
                  stokAwal: "",
                  pembelianBahanBaku: "",
                  stokAkhir: "",
                  bebanPerlengkapanDapur: "",
                  bebanPerlengkapanKasir: "",
                  biayaSewa: "",
                  bebanGaji: "",
                  bebanLainLain: "",
                  biayaUtilitas: "",
                  kasAwal: "",
                  persediaanBaru: "",
                  peralatan: "",
                });
              }}
              className={`px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                reportType === "warehouse"
                  ? "border-[#1283e3] bg-[#e7f3ff] text-[#1283e3]"
                  : "border-[#e6eef7] text-[#1d2430] hover:border-[#1283e3] hover:bg-[#f8fafc]"
              }`}
            >
              Laporan Laba Rugi Warehouse
            </button>
          </div>
        </div>
        
        {/* Step 1: Select Outlet / Warehouse */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-[#1d2430] mb-2">
            {reportType === 'management' ? 'Pilih Outlet' : 'Pilih Warehouse'}
          </label>
          <div className="relative">
            {reportType === 'management' ? (
              <div ref={outletDropdownRef} className="relative">
                <button
                  type="button"
                  onClick={() => setOutletDropdownOpen((v) => !v)}
                  className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent bg-white flex items-center justify-between gap-2"
                >
                  <span className="truncate text-left">
                    {selectedOutlet
                      ? `${outlets.find((o) => String(o.id) === String(selectedOutlet))?.name || "-"} (${outlets.find((o) => String(o.id) === String(selectedOutlet))?.code || ""})`
                      : "Pilih Outlet..."}
                  </span>
                  <span className="text-[#6e7787]">▾</span>
                </button>

                {outletDropdownOpen && (
                  <div className="absolute z-50 mt-1 w-full rounded-lg border border-[#e6eef7] bg-white shadow-[0_8px_20px_rgba(15,23,42,0.10)]">
                    <div className="p-2 border-b border-[#e6eef7]">
                      <input
                        value={outletSearch}
                        onChange={(e) => setOutletSearch(e.target.value)}
                        placeholder="Cari outlet..."
                        className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                      />
                    </div>
                    <div className="max-h-60 overflow-auto py-1">
                      <button
                        type="button"
                        onClick={() => {
                          handleOutletSelect("");
                          setOutletDropdownOpen(false);
                          setOutletSearch("");
                        }}
                        className={`w-full text-left px-3 py-2 text-sm hover:bg-[#f3f6fc] ${
                          !selectedOutlet ? "bg-[#e9f6ff] text-[#1283e3]" : "text-[#1d2430]"
                        }`}
                      >
                        Pilih Outlet...
                      </button>

                      {outlets
                        .filter((o) => {
                          const q = outletSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            o.name.toLowerCase().includes(q) ||
                            o.code.toLowerCase().includes(q)
                          );
                        })
                        .map((outlet) => (
                          <button
                            key={outlet.id}
                            type="button"
                            onClick={() => {
                              handleOutletSelect(outlet.id);
                              setOutletDropdownOpen(false);
                              setOutletSearch("");
                            }}
                            className={`w-full text-left px-3 py-2 text-sm hover:bg-[#f3f6fc] ${
                              String(selectedOutlet) === String(outlet.id)
                                ? "bg-[#e9f6ff] text-[#1283e3]"
                                : "text-[#1d2430]"
                            }`}
                          >
                            {outlet.name} ({outlet.code})
                          </button>
                        ))}

                      {outlets.filter((o) => {
                        const q = outletSearch.trim().toLowerCase();
                        if (!q) return false;
                        return !(
                          o.name.toLowerCase().includes(q) ||
                          o.code.toLowerCase().includes(q)
                        );
                      }).length === outlets.length && outletSearch.trim() !== "" && (
                        <div className="px-3 py-2 text-sm text-[#7a8190]">Tidak ada outlet</div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div ref={warehouseDropdownRef} className="relative">
                <button
                  type="button"
                  onClick={() => setWarehouseDropdownOpen((v) => !v)}
                  className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent bg-white flex items-center justify-between gap-2"
                >
                  <span className="truncate text-left">
                    {selectedWarehouse
                      ? `${warehouses.find((w) => String(w.id) === String(selectedWarehouse))?.name || "-"}`
                      : "Pilih Warehouse..."}
                  </span>
                  <span className="text-[#6e7787]">▾</span>
                </button>

                {warehouseDropdownOpen && (
                  <div className="absolute z-50 mt-1 w-full rounded-lg border border-[#e6eef7] bg-white shadow-[0_8px_20px_rgba(15,23,42,0.10)]">
                    <div className="p-2 border-b border-[#e6eef7]">
                      <input
                        value={warehouseSearch}
                        onChange={(e) => setWarehouseSearch(e.target.value)}
                        placeholder="Cari warehouse..."
                        className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                      />
                    </div>
                    <div className="max-h-60 overflow-auto py-1">
                      <button
                        type="button"
                        onClick={() => {
                          handleWarehouseSelect("");
                          setWarehouseDropdownOpen(false);
                          setWarehouseSearch("");
                        }}
                        className={`w-full text-left px-3 py-2 text-sm hover:bg-[#f3f6fc] ${
                          !selectedWarehouse ? "bg-[#e9f6ff] text-[#1283e3]" : "text-[#1d2430]"
                        }`}
                      >
                        Pilih Warehouse...
                      </button>

                      {warehouses
                        .filter((w) => {
                          const q = warehouseSearch.trim().toLowerCase();
                          if (!q) return true;
                          return w.name.toLowerCase().includes(q);
                        })
                        .map((wh) => (
                          <button
                            key={wh.id}
                            type="button"
                            onClick={() => {
                              handleWarehouseSelect(wh.id);
                              setWarehouseDropdownOpen(false);
                              setWarehouseSearch("");
                            }}
                            className={`w-full text-left px-3 py-2 text-sm hover:bg-[#f3f6fc] ${
                              String(selectedWarehouse) === String(wh.id)
                                ? "bg-[#e9f6ff] text-[#1283e3]"
                                : "text-[#1d2430]"
                            }`}
                          >
                            {wh.name}
                          </button>
                        ))}

                      {warehouses.filter((w) => {
                        const q = warehouseSearch.trim().toLowerCase();
                        if (!q) return false;
                        return !w.name.toLowerCase().includes(q);
                      }).length === warehouses.length && warehouseSearch.trim() !== "" && (
                        <div className="px-3 py-2 text-sm text-[#7a8190]">Tidak ada warehouse</div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
            <BuildingIcon className="absolute right-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-[#7a8190] pointer-events-none" />
          </div>
        </div>

        {/* Data Check */}
        {reportType === 'management' && isCheckingData && (
          <div className="mb-6 p-4 bg-[#f8fafc] rounded-lg">
            <div className="flex items-center gap-3">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-[#1283e3]"></div>
              <span className="text-[#7a8190]">Memeriksa kelengkapan data...</span>
            </div>
          </div>
        )}

        {showDataCheck && (
          <div className="mb-6">
            {dataComplete ? (
              <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                <div className="flex items-center gap-3">
                  <CheckIcon className="w-5 h-5 text-green-600" />
                  <div>
                    <p className="font-medium text-green-800">Data Lengkap</p>
                    <p className="text-sm text-green-600">Semua data transaksi tersedia untuk periode ini</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                <div className="flex items-center gap-3">
                  <AlertCircleIcon className="w-5 h-5 text-yellow-600" />
                  <div>
                    <p className="font-medium text-yellow-800">Data Tidak Lengkap</p>
                    <p className="text-sm text-yellow-600">Beberapa data transaksi masih kurang untuk periode ini</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step 2: Admin */}
        {showDataCheck && (
          <div className="mb-6">
            <label className="block text-sm font-medium text-[#1d2430] mb-2">
              Admin
            </label>

            {selectedAdmin ? (
              <div className="p-3 rounded-lg border border-[#e6eef7] bg-[#f8fafc]">
                <div className="flex items-center gap-3 text-[#1d2430]">
                  <UserIcon className="w-5 h-5" />
                  <span className="font-medium">{selectedAdmin}</span>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {(reportType === 'management'
                  ? admins
                  : warehouseAdmins.filter((wa) => wa.warehouse_id === selectedWarehouse)
                 ).map((admin: any) => (
                  <button
                    key={reportType === 'management' ? admin.id : admin.warehouse_admin_id}
                    onClick={() => handleAdminSelect(admin.full_name)}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      selectedAdmin === admin.full_name
                        ? 'border-[#1283e3] bg-[#e7f3ff] text-[#1283e3]'
                        : 'border-[#e6eef7] hover:border-[#1283e3] hover:bg-[#f8fafc]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <UserIcon className="w-5 h-5" />
                      <span className="font-medium">{admin.full_name}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Step 3: Form Data Laba Rugi */}
        {showForm && (
          <div className="mt-6 border-t border-[#e6eef7] pt-6 space-y-6">
            <div>
              <h4 className="text-md font-semibold text-[#1d2430] mb-4">Data Penjualan &amp; COGS</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#1d2430] mb-1">Penjualan</label>
                  <input
                    type="number"
                    value={formData.penjualan}
                    readOnly
                    onChange={() => {}}
                    className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent bg-gray-100 cursor-not-allowed"
                    placeholder="0"
                  />
                  {isLoadingPenjualan && (
                    <p className="text-xs text-[#7a8190] mt-1">Menghitung penjualan bulan ini...</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1d2430] mb-1">Stok Awal</label>
                  <input
                    type="number"
                    value={formData.stokAwal}
                    onChange={(e) => setFormData({ ...formData, stokAwal: e.target.value })}
                    disabled
                    className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                    placeholder="0"
                  />
                  {isLoadingStokAwal && (
                    <p className="text-xs text-[#7a8190] mt-1">Mengambil stok awal dari stock opname bulan lalu...</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1d2430] mb-1">Pembelian Bahan Baku</label>
                  <input
                    type="number"
                    value={formData.pembelianBahanBaku}
                    readOnly
                    onChange={() => {}}
                    className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent bg-gray-100 cursor-not-allowed"
                    placeholder="0"
                  />
                  {isLoadingPembelian && (
                    <p className="text-xs text-[#7a8190] mt-1">Menghitung pembelian bahan baku bulan ini...</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1d2430] mb-1">Stok Akhir</label>
                  <input
                    type="number"
                    value={formData.stokAkhir}
                    onChange={(e) => setFormData({ ...formData, stokAkhir: e.target.value })}
                    disabled
                    className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                    placeholder="0"
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-[#e6eef7] pt-6">
              <h4 className="text-md font-semibold text-[#1d2430] mb-4">Data Pengeluaran</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#1d2430] mb-1">Beban Perlengkapan Dapur</label>
                  <input
                    type="number"
                    value={formData.bebanPerlengkapanDapur}
                    onChange={(e) => setFormData({ ...formData, bebanPerlengkapanDapur: e.target.value })}
                    disabled
                    className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1d2430] mb-1">Beban Perlengkapan Kasir</label>
                  <input
                    type="number"
                    value={formData.bebanPerlengkapanKasir}
                    onChange={(e) => setFormData({ ...formData, bebanPerlengkapanKasir: e.target.value })}
                    disabled
                    className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1d2430] mb-1">Biaya Sewa</label>
                  <input
                    type="number"
                    value={formData.biayaSewa}
                    onChange={(e) => setFormData({ ...formData, biayaSewa: e.target.value })}
                    className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1d2430] mb-1">Beban Gaji</label>
                  <input
                    type="number"
                    value={formData.bebanGaji}
                    onChange={(e) => setFormData({ ...formData, bebanGaji: e.target.value })}
                    disabled
                    className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1d2430] mb-1">Beban Lain-Lain</label>
                  <input
                    type="number"
                    value={formData.bebanLainLain}
                    onChange={(e) => setFormData({ ...formData, bebanLainLain: e.target.value })}
                    className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1d2430] mb-1">Biaya Utilitas</label>
                  <input
                    type="number"
                    value={formData.biayaUtilitas}
                    onChange={(e) => setFormData({ ...formData, biayaUtilitas: e.target.value })}
                    disabled
                    className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                    placeholder="0"
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-[#e6eef7] pt-6">
              <h4 className="text-md font-semibold text-[#1d2430] mb-4">Arus Kas</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#1d2430] mb-1">Kas Awal</label>
                  <input
                    type="number"
                    value={formData.kasAwal}
                    onChange={(e) => setFormData({ ...formData, kasAwal: e.target.value })}
                    className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1d2430] mb-1">Persediaan Baru</label>
                  <input
                    type="number"
                    value={formData.persediaanBaru}
                    onChange={(e) => setFormData({ ...formData, persediaanBaru: e.target.value })}
                    disabled
                    className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1d2430] mb-1">Peralatan</label>
                  <input
                    type="number"
                    value={formData.peralatan}
                    onChange={(e) => setFormData({ ...formData, peralatan: e.target.value })}
                    className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                    placeholder="0"
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-3 pt-6">
              <button
                onClick={handleFormSubmit}
                disabled={isGenerating}
                className="flex items-center gap-2 bg-[#1283e3] text-white px-6 py-2 rounded-lg hover:bg-[#0f6bb8] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isGenerating ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    <span>Memproses...</span>
                  </>
                ) : (
                  <>
                    <DownloadIcon className="w-4 h-4" />
                    <span>Simpan Dan Generate Excel</span>
                  </>
                )}
              </button>
              <button
                onClick={() => setShowForm(false)}
                className="px-6 py-2 border border-[#e6eef7] text-[#7a8190] rounded-lg hover:bg-[#f8fafc] transition-colors"
              >
                Batal
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}