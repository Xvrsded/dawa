"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";

type SampleRow = Record<string, any>;

type TableOverview = {
    count: number;
};

type ProductOverview = {
  menu: TableOverview;
  item: TableOverview;
  recipe: TableOverview;
  unit: TableOverview;
  menu_category: TableOverview;
  item_category: TableOverview;
};

type TableConfig = {
    id: keyof ProductOverview;
    label: string;
    icon: string;
    description: string;
    columns: string[];
};

const TABLES: TableConfig[] = [
    { id: "menu", label: "Master Menu", icon: "🍱", description: "Daftar menu jual & resep.", columns: ["name", "created_at"] },
    { id: "item", label: "Master Item", icon: "📦", description: "Bahan baku & kemasan.", columns: ["name", "sku", "created_at"] },
    { id: "recipe", label: "Resep (BOM)", icon: "📜", description: "Hubungan bahan ke menu.", columns: ["name", "total_cost", "created_at"] },
    { id: "menu_category", label: "Kategori Menu", icon: "📁", description: "Pengelompokan menu.", columns: ["name", "created_at"] },
    { id: "item_category", label: "Kategori Item", icon: "📂", description: "Pengelompokan bahan.", columns: ["name", "created_at"] },
    { id: "unit", label: "Satuan (Unit)", icon: "⚖️", description: "Satuan (Kg, Pcs, dll).", columns: ["name", "code", "created_at"] },
];

export default function ResetProdukPage() {
  const [overview, setOverview] = useState<ProductOverview | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<"GRID" | "DETAIL">("GRID");
  const [selectedTableId, setSelectedTableId] = useState<keyof ProductOverview | null>(null);
  
  const [previewData, setPreviewData] = useState<SampleRow[]>([]);
  const [previewTotal, setPreviewTotal] = useState(0);
  const [previewPage, setPreviewPage] = useState(1);
  const [loadingPreview, setLoadingPreview] = useState(false);
  
  // Search State
  const [searchQuery, setSearchQuery] = useState("");
  const searchTimeout = useRef<NodeJS.Timeout | null>(null);

  // Modals
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [targetReset, setTargetReset] = useState<TableConfig | "all" | null>(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const [singleDeleteId, setSingleDeleteId] = useState<string | null>(null);
  const [singleDeleteLoading, setSingleDeleteLoading] = useState(false);

  // Password modal untuk hapus per baris
  const [singleDeleteTarget, setSingleDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [singleDeletePassword, setSingleDeletePassword] = useState("");
  const [singleDeleteError, setSingleDeleteError] = useState<string | null>(null);

  const fetchOverview = async () => {
    setLoadingOverview(true);
    try {
      const res = await fetch("/api/admin/reset-products", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Gagal memuat ringkasan data");
      setOverview(json.data);
    } catch (e: any) {
      setErrorMsg(e?.message);
    } finally {
      setLoadingOverview(false);
    }
  };

  const fetchTableData = useCallback(async (tableId: string, page: number, search: string = "") => {
    setLoadingPreview(true);
    try {
      const res = await fetch(`/api/admin/reset-products?table=${tableId}&page=${page}&search=${encodeURIComponent(search)}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Gagal memuat pratinjau data");
      setPreviewData(json.data);
      setPreviewTotal(json.total);
      setPreviewPage(json.page);
    } catch (e: any) {
      console.error(e);
    } finally {
      setLoadingPreview(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, []);

  const goToDetail = (tableId: keyof ProductOverview) => {
    setSelectedTableId(tableId);
    setViewMode("DETAIL");
    setPreviewPage(1);
    setSearchQuery("");
    fetchTableData(tableId, 1, "");
  };

  const goBack = () => {
    setViewMode("GRID");
    setSelectedTableId(null);
    setPreviewData([]);
    setSearchQuery("");
    fetchOverview();
  };

  const handlePageChange = (newPage: number) => {
    if (selectedTableId) fetchTableData(selectedTableId, newPage, searchQuery);
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearchQuery(val);
    
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    
    searchTimeout.current = setTimeout(() => {
        if (selectedTableId) fetchTableData(selectedTableId, 1, val);
    }, 500);
  };

  const openConfirm = (target: TableConfig | "all") => {
    setTargetReset(target);
    setAdminPassword("");
    setSubmitError(null);
    setSubmitSuccess(null);
    setConfirmOpen(true);
  };

  const closeConfirm = () => {
    if (submitting) return;
    setConfirmOpen(false);
    setTargetReset(null);
    setAdminPassword("");
  };

  const doReset = async () => {
    if (!targetReset) return;
    setSubmitting(true);
    setSubmitError(null);
    const target = targetReset === "all" ? "all" : targetReset.id;
    try {
      const res = await fetch("/api/admin/reset-products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: adminPassword, target }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error || "Gagal reset data");
      setSubmitSuccess(`Berhasil reset.`);
      setTimeout(() => { closeConfirm(); goBack(); }, 1000);
    } catch (e: any) {
      setSubmitError(e?.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSingleDelete = (id: string, name: string) => {
    // Buka modal password
    setSingleDeleteTarget({ id, name });
    setSingleDeletePassword("");
    setSingleDeleteError(null);
  };

  const handleConfirmSingleDelete = async () => {
    if (!singleDeleteTarget || !singleDeletePassword) return;
    setSingleDeleteLoading(true);
    setSingleDeleteId(singleDeleteTarget.id);
    setSingleDeleteError(null);
    try {
      const res = await fetch(`/api/admin/reset-products?table=${selectedTableId}&id=${singleDeleteTarget.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: singleDeletePassword }),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json?.error || "Gagal hapus");
      }
      setSingleDeleteTarget(null);
      setSingleDeletePassword("");
      await fetchTableData(selectedTableId!, previewPage, searchQuery);
    } catch (e: any) {
      setSingleDeleteError(e.message);
    } finally {
      setSingleDeleteLoading(false);
      setSingleDeleteId(null);
    }
  };

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString("id-ID", {
        day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit"
      });
    } catch { return dateStr; }
  };

  const selectedConfig = selectedTableId ? TABLES.find(t => t.id === selectedTableId) : null;

  return (
    <div className="min-h-screen bg-gray-50 text-gray-800 p-4 md:p-6 lg:p-8 font-sans">
      <div className="max-w-6xl mx-auto">
        
        {/* Simple Breadcrumb / Nav */}
        <div className="flex items-center gap-2 mb-6 text-[10px] font-bold uppercase tracking-widest text-gray-400">
            <span className="hover:text-gray-900 cursor-pointer" onClick={goBack}>ADMIN</span>
            <span>/</span>
            <span className={viewMode === "GRID" ? "text-gray-900" : "hover:text-gray-900 cursor-pointer text-blue-500"} onClick={goBack}>RESET PRODUK</span>
            {viewMode === "DETAIL" && selectedConfig && (
                <>
                    <span>/</span>
                    <span className="text-gray-900">{selectedConfig.label}</span>
                </>
            )}
        </div>

        {/* Back Button for Detail View */}
        {viewMode === "DETAIL" && (
            <button 
                onClick={goBack}
                className="mb-4 flex items-center gap-2 text-xs font-bold text-gray-500 hover:text-blue-600 transition-colors group p-1"
            >
                <span className="bg-white border border-gray-200 rounded-lg w-7 h-7 flex items-center justify-center shadow-sm group-hover:border-blue-200 group-hover:bg-blue-50 transition-all">←</span>
                KEMBALI KE MENU UTAMA
            </button>
        )}

        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
            <div>
                <h1 className="text-2xl font-black text-gray-900">
                    {viewMode === "DETAIL" && selectedConfig ? (
                        <div className="flex items-center gap-3">
                            <span className="text-3xl">{selectedConfig.icon}</span>
                            <span>{selectedConfig.label}</span>
                        </div>
                    ) : (
                        "Pembersihan Data Produk"
                    )}
                </h1>
                <p className="text-xs text-gray-500 mt-1">
                    {viewMode === "DETAIL" ? "Kelola data master secara spesifik sebelum melakukan pembersihan." : "Hapus data master produk secara bertahap atau sekaligus."}
                </p>
            </div>
            {viewMode === "GRID" && (
                <button 
                    onClick={() => openConfirm("all")}
                    className="px-5 py-2.5 bg-red-600 text-white rounded-lg text-xs font-black shadow-lg hover:bg-black transition-all"
                >
                    🔥 RESET SEMUA PRODUK
                </button>
            )}
        </div>

        {errorMsg && (
          <div className="mb-6 p-4 bg-red-50 border border-red-100 text-red-700 rounded-xl text-xs font-bold animate-in fade-in duration-300">
             🚨 Error: {errorMsg}
          </div>
        )}

        {/* GRID VIEW */}
        {viewMode === "GRID" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 animate-in fade-in duration-500">
                {TABLES.map((table) => {
                    const count = overview?.[table.id]?.count ?? 0;
                    return (
                        <div 
                            key={table.id}
                            onClick={() => goToDetail(table.id)}
                            className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm hover:shadow-xl hover:border-blue-500 transition-all cursor-pointer group relative overflow-hidden"
                        >
                            <div className="flex items-center gap-4 mb-4">
                                <span className="text-3xl transform group-hover:scale-125 transition-transform duration-500">{table.icon}</span>
                                <div>
                                    <h3 className="font-black text-sm text-gray-900">{table.label}</h3>
                                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-tighter italic">MASTER DATA</p>
                                </div>
                            </div>
                            <p className="text-[11px] text-gray-500 leading-relaxed h-8 line-clamp-2">{table.description}</p>
                            <div className="mt-6 flex items-center justify-between">
                                <span className="text-[10px] font-black bg-blue-50 text-blue-600 px-3 py-1 rounded-full border border-blue-100">
                                    {loadingOverview ? "..." : count.toLocaleString()} Data
                                </span>
                                <span className="text-xs font-black text-gray-300 group-hover:text-blue-500 group-hover:translate-x-1 transition-all">LIHAT →</span>
                            </div>
                        </div>
                    );
                })}
            </div>
        )}

        {/* DETAIL VIEW */}
        {viewMode === "DETAIL" && selectedConfig && (
            <div className="animate-in fade-in duration-500">
                {/* Search & Actions Bar */}
                <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="relative flex-1 max-w-md">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">🔍</span>
                        <input autoComplete="off"  
                            type="text"
                            placeholder={`Cari di ${selectedConfig.label}...`}
                            value={searchQuery}
                            onChange={handleSearchChange}
                            className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-bold focus:outline-none focus:border-blue-500 focus:bg-white transition-all shadow-inner"
                        />
                    </div>
                    <button 
                        onClick={() => openConfirm(selectedConfig)}
                        className="px-4 py-2 bg-red-100 text-red-600 border border-red-200 rounded-lg text-[10px] font-black hover:bg-red-600 hover:text-white transition-all shadow-sm"
                    >
                        RESET TABEL {selectedConfig.label.toUpperCase()}
                    </button>
                </div>

                <div className="bg-white rounded-2xl border border-gray-100 shadow-xl overflow-hidden">
                    <div className="overflow-x-auto min-h-[400px] relative">
                        {loadingPreview && (
                            <div className="absolute inset-0 bg-white/50 backdrop-blur-[1px] z-10 flex items-center justify-center">
                                <div className="w-8 h-8 border-[3px] border-gray-200 border-t-blue-600 rounded-full animate-spin shadow-lg"></div>
                            </div>
                        )}
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-gray-900 text-white font-black uppercase tracking-widest text-[9px]">
                                    <th className="px-6 py-4 w-12 text-center">#</th>
                                    {selectedConfig.columns.map(col => (
                                        <th key={col} className="px-6 py-4">{col.replace('_', ' ')}</th>
                                    ))}
                                    <th className="px-6 py-4 text-right">Tindakan</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 text-gray-700">
                                {previewData.length > 0 ? previewData.map((row, idx) => (
                                    <tr key={idx} className="hover:bg-blue-50/30 transition-colors">
                                        <td className="px-6 py-4 text-center text-gray-300 font-bold">{(previewPage - 1) * 10 + idx + 1}</td>
                                        {selectedConfig.columns.map(col => (
                                            <td key={col} className="px-6 py-4 font-bold">
                                                {col === 'created_at' ? formatDate(row[col]) : (col === 'total_cost' ? `Rp ${Number(row[col]).toLocaleString()}` : (row[col]?.toString() || '-'))}
                                            </td>
                                        ))}
                                        <td className="px-6 py-4 text-right">
                                            <button 
                                                onClick={() => handleSingleDelete(row.id, row.name || row.id)}
                                                disabled={singleDeleteLoading && singleDeleteId === row.id}
                                                className="px-3 py-1.5 text-[10px] font-black text-red-400 hover:text-red-700 hover:bg-red-50 border border-transparent rounded-lg transition-all"
                                            >
                                                {singleDeleteId === row.id ? "..." : "HAPUS"}
                                            </button>
                                        </td>
                                    </tr>
                                )) : (
                                    <tr>
                                        <td colSpan={selectedConfig.columns.length + 2} className="px-6 py-32 text-center">
                                            <div className="text-4xl grayscale opacity-20 mb-3">🔎</div>
                                            <p className="text-gray-400 font-black uppercase tracking-widest text-[10px]">Data tidak ditemukan sesuai kriteria.</p>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Footer Detail / Pagination */}
                <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <p className="text-[10px] font-bold text-gray-400 italic">
                        * Data ditampilkan per 10 baris. Total ditemukan: <span className="text-gray-900">{previewTotal}</span>
                    </p>
                    <div className="flex items-center gap-2 bg-white p-1 rounded-xl shadow-sm border border-gray-100">
                        <button 
                            disabled={previewPage <= 1 || loadingPreview}
                            onClick={() => handlePageChange(previewPage - 1)}
                            className="w-10 h-10 rounded-lg bg-gray-50 hover:bg-gray-100 flex items-center justify-center text-xs font-black disabled:opacity-30 transition-all border border-gray-100"
                        >
                            ←
                        </button>
                        <div className="px-4 text-[11px] font-black text-gray-600">
                            Halaman {previewPage} / {Math.ceil(previewTotal / 10) || 1}
                        </div>
                        <button 
                            disabled={previewPage >= Math.ceil(previewTotal / 10) || loadingPreview}
                            onClick={() => handlePageChange(previewPage + 1)}
                            className="w-10 h-10 rounded-lg bg-gray-50 hover:bg-gray-100 flex items-center justify-center text-xs font-black disabled:opacity-30 transition-all border border-gray-100"
                        >
                            →
                        </button>
                    </div>
                </div>
            </div>
        )}

        {/* Modal password hapus per baris */}
        {singleDeleteTarget && (
          <div className="fixed inset-0 z-[1001] flex items-center justify-center bg-gray-900/60 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-sm border border-gray-100">
              <h3 className="text-base font-black text-gray-900 mb-1">Konfirmasi Hapus</h3>
              <p className="text-xs text-gray-500 mb-4">
                Hapus item: <span className="font-bold text-gray-800">{singleDeleteTarget.name}</span>?
              </p>
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] block mb-2">Password Otoritas</label>
              <input autoComplete="new-password" 
                type="password"
                value={singleDeletePassword}
                onChange={(e) => setSingleDeletePassword(e.target.value)}
                className="w-full px-4 py-3 border-2 border-gray-100 rounded-xl text-sm font-bold bg-gray-50 focus:outline-none focus:border-red-500 focus:bg-white transition-all"
                placeholder="••••"
                autoFocus
              />
              {singleDeleteError && (
                <div className="mt-3 p-3 bg-red-50 text-red-700 text-xs font-bold border border-red-100 rounded-xl">
                  {singleDeleteError}
                </div>
              )}
              <div className="flex gap-3 mt-5">
                <button
                  onClick={() => setSingleDeleteTarget(null)}
                  disabled={singleDeleteLoading}
                  className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-500 font-black text-xs rounded-xl transition-all uppercase tracking-widest"
                >
                  Batal
                </button>
                <button
                  onClick={handleConfirmSingleDelete}
                  disabled={singleDeleteLoading || !singleDeletePassword}
                  className="flex-[1.5] py-3 bg-red-600 hover:bg-black text-white font-black text-xs rounded-xl transition-all uppercase tracking-widest disabled:opacity-50"
                >
                  {singleDeleteLoading ? "Menghapus..." : "Ya, Hapus"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Reusable Security Modal */}
        {confirmOpen && targetReset && (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-gray-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-300">
            <div className="bg-white rounded-3xl shadow-2xl p-8 w-full max-sm:max-w-[320px] max-w-sm border border-gray-100">
              <div className="flex flex-col items-center mb-8">
                <div className="w-16 h-16 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center text-4xl mb-4 shadow-inner">
                    {targetReset === "all" ? "🔥" : targetReset.icon}
                </div>
                <h3 className="text-lg font-black text-gray-900 tracking-tight text-center">Verifikasi Keamanan</h3>
                <div className="mt-1 px-3 py-0.5 rounded-full bg-red-100 text-red-600 font-bold text-[9px] uppercase tracking-widest">Aksi Irreversible</div>
              </div>

              <p className="text-xs text-gray-600 text-center font-bold mb-8 italic opacity-80 leading-relaxed">
                Konfirmasi penghapusan data <span className="text-red-600 uppercase font-black">{targetReset === "all" ? "Seluruh Sistem Produk" : targetReset.label}</span>? 
              </p>

              <div className="mb-8">
                <label className="text-[10px] font-black text-gray-400 uppercase mb-2 block tracking-[0.2em] ml-1 text-center">Password Otoritas</label>
                <input autoComplete="new-password" 
                  type="password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  className="w-full px-5 py-4 border-2 border-gray-100 rounded-2xl text-lg font-black bg-gray-50 focus:outline-none focus:border-red-500 focus:bg-white transition-all text-center tracking-[0.3em]"
                  placeholder="••••"
                  autoFocus
                />
              </div>

              {submitError && (
                <div className="mb-4 p-3 bg-red-50 text-red-700 text-[10px] font-black text-center border border-red-100 rounded-xl animate-shake">
                  {submitError}
                </div>
              )}
              {submitSuccess && (
                <div className="mb-4 p-3 bg-green-50 text-green-700 text-[10px] font-black text-center border border-green-100 rounded-xl">
                  PROSES BERHASIL
                </div>
              )}

              <div className="flex gap-3">
                <button
                  onClick={closeConfirm}
                  disabled={submitting}
                  className="flex-1 py-4 bg-gray-100 hover:bg-gray-200 text-gray-500 font-black text-[10px] rounded-2xl transition-all uppercase tracking-widest shadow-sm active:scale-95"
                >
                  Batal
                </button>
                <button
                  onClick={doReset}
                  disabled={submitting || !adminPassword}
                  className="flex-[1.5] py-4 bg-red-600 hover:bg-black text-white font-black text-[10px] rounded-2xl transition-all shadow-xl uppercase tracking-widest active:scale-95"
                >
                  {submitting ? "Processing" : "RESET DATA"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      
      <style jsx global>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          75% { transform: translateX(5px); }
        }
        .animate-shake {
          animation: shake 0.2s ease-in-out 0s 2;
        }
      `}</style>
    </div>
  );
}
