'use client';

import { useEffect, useState, useMemo } from 'react';
import {
  TrashIcon,
  CheckIcon,
  AlertTriangleIcon,
  XIcon,
  RotateCcwIcon,
  EyeIcon,
} from '../../components/Icons';

interface DeletedItem {
  id: string;
  name: string;
  data_type: string;
  created_at: string;
  updated_at: string;
  archived: boolean;
  recipe_count?: number;
  item_count?: number;
  promo_count?: number;
  keeper_count?: number;
  owner_count?: number;
  menu_count?: number;
  dependency_count?: number;
  attendance_count?: number;
  variable_count?: number;
}

interface DependencyDetail {
  type: string;
  icon: string;
  items: { label: string; count: number }[];
  deleteOrder: string;
}

interface RecycleBinData {
  menu: DeletedItem[];
  recipe: DeletedItem[];
  item: DeletedItem[];
  outlet: DeletedItem[];
  payment_method: DeletedItem[];
  customer: DeletedItem[];
  supplier: DeletedItem[];
  menu_category: DeletedItem[];
  item_category: DeletedItem[];
  topup_history: DeletedItem[];
  goods_receipt: DeletedItem[];
  warehouse_sale: DeletedItem[];

  cash_ledger: DeletedItem[];
  profit_loss: DeletedItem[];
  attendance: DeletedItem[];
}

export default function RecycleBinPage() {
  const [deletedData, setDeletedData] = useState<RecycleBinData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<keyof RecycleBinData>('menu');
  const [selectedForDelete, setSelectedForDelete] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState<{
    id: string;
    type: string;
    name: string;
    item?: DeletedItem;
  } | null>(null);
  const [deleteMessage, setDeleteMessage] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreMessage, setRestoreMessage] = useState<string | null>(null);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [isDeleting, setIsDeleting] = useState(false);

  // Batch Selection State
  const [isBatchDeleting, setIsBatchDeleting] = useState(false);
  const [isBatchRestoring, setIsBatchRestoring] = useState(false);
  const [showBatchDeleteConfirm, setShowBatchDeleteConfirm] = useState(false);

  const tabs = [
    { key: 'menu' as const, label: 'Produk', icon: '🍽️' },
    { key: 'recipe' as const, label: 'Resep', icon: '📝' },
    { key: 'outlet' as const, label: 'Outlet', icon: '🏪' },
    { key: 'payment_method' as const, label: 'Metode Pembayaran', icon: '💳' },
    { key: 'customer' as const, label: 'Pelanggan', icon: '👥' },
    { key: 'supplier' as const, label: 'Supplier', icon: '🚚' },
    { key: 'menu_category' as const, label: 'Kategori Produk', icon: '📂' },
    { key: 'topup_history' as const, label: 'Petty Cash', icon: '💸' },
    { key: 'goods_receipt' as const, label: 'Pembelian WH', icon: '📥' },
    { key: 'cash_ledger' as const, label: 'Buku Kas', icon: '💸' },
    { key: 'profit_loss' as const, label: 'Laporan L/R', icon: '📊' },
    { key: 'attendance' as const, label: 'Absensi', icon: '👤' },
    // Item Category moved to Warehouse Recycle Bin
  ];

  useEffect(() => {
    fetchDeletedData();
  }, []);

  const fetchDeletedData = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch('/api/recycle-bin?type=all');
      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Gagal mengambil data');
      }

      setDeletedData(result.data);
    } catch (err: any) {
      console.error('Error fetching deleted data:', err);
      setError(err.message || 'Gagal mengambil data recycle bin');
    } finally {
      setLoading(false);
    }
  };

  const allItems = useMemo(() => {
    if (!deletedData) return [];
    return deletedData[activeTab] || [];
  }, [deletedData, activeTab]);

  const totalPages = Math.ceil(allItems.length / itemsPerPage);

  const currentItems = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return allItems.slice(start, start + itemsPerPage);
  }, [allItems, currentPage]);

  // Reset pagination when changing tabs
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab]);

  // Reset selection when changing tabs
  useEffect(() => {
    setSelectedForDelete(new Set());
  }, [activeTab]);

  const getDependencyInfo = (item: DeletedItem): string[] => {
    const info: string[] = [];
    if (item.recipe_count && item.recipe_count > 0) {
      info.push(`${item.recipe_count} resep`);
    }
    if (item.item_count && item.item_count > 0) {
      info.push(`${item.item_count} item`);
    }
    if (item.promo_count && item.promo_count > 0) {
      info.push(`${item.promo_count} promo`);
    }
    if (item.keeper_count && item.keeper_count > 0) {
      info.push(`${item.keeper_count} penjaga outlet`);
    }
    if (item.owner_count && item.owner_count > 0) {
      info.push(`${item.owner_count} pemilik outlet`);
    }
    if (item.menu_count && item.menu_count > 0) {
      info.push(`${item.menu_count} produk`);
    }
    return info;
  };

  const getDeleteHierarchy = (type: string, item: DeletedItem): DependencyDetail => {
    const hierarchies: Record<string, DependencyDetail> = {
      menu: {
        type: 'Produk',
        icon: '🍽️',
        items: [
          { label: 'Recipe Items', count: item.item_count || 0 },
          { label: 'Recipes', count: item.recipe_count || 0 },
          { label: 'Promo Items', count: item.promo_count || 0 },
        ],
        deleteOrder: '1. Promo Items → 2. Recipe Items → 3. Recipes → 4. Produk',
      },
      recipe: {
        type: 'Recipe',
        icon: '📝',
        items: [
          { label: 'Recipe Items', count: item.item_count || 0 },
        ],
        deleteOrder: '1. Recipe Items → 2. Recipe',
      },
      item: {
        type: 'Barang',
        icon: '📦',
        items: [
          { label: 'Recipe Items (menggunakan barang ini)', count: item.recipe_count || 0 },
        ],
        deleteOrder: '1. Recipe Items → 2. Item',
      },

      outlet: {
        type: 'Outlet',
        icon: '🏪',
        items: [
          { label: 'Outlet Keepers', count: item.keeper_count || 0 },
          { label: 'Outlet Owners', count: item.owner_count || 0 },
          { label: 'Transaksi Penjualan (SEMUA)', count: 999 }, // Estimasi / Warning
          { label: 'Data Stok & Keuangan', count: 999 },
        ],
        deleteOrder: '1. Keepers, Owners, Transaksi, Stok, Keuangan → 2. Outlet',
      },
      payment_method: {
        type: 'Metode Pembayaran',
        icon: '💳',
        items: [
          { label: 'Transaksi Penjualan Terkait', count: 999 }
        ],
        deleteOrder: '1. Transaksi Penjualan → 2. Metode Pembayaran',
      },
      customer: {
        type: 'Pelanggan',
        icon: '👥',
        items: [
          { label: 'Riwayat Transaksi Pelanggan', count: 999 }
        ],
        deleteOrder: '1. Riwayat Transaksi → 2. Pelanggan',
      },
      supplier: {
        type: 'Supplier',
        icon: '🚚',
        items: [
          { label: 'Riwayat Penerimaan Barang (Goods Receipt)', count: 999 }
        ],
        deleteOrder: '1. Goods Receipt → 2. Supplier',
      },
      menu_category: {
        type: 'Kategori Produk',
        icon: '📂',
        items: [
          { label: 'SEMUA PRODUK di kategori ini', count: item.menu_count || 0 },
          { label: 'Resep & Bahan Baku Terkait', count: 999 },
          { label: 'Transaksi Penjualan Terkait', count: 999 },
        ],
        deleteOrder: '1. Transaksi, Resep, Promo → 2. Produk → 3. Kategori Produk',
      },
      topup_history: {
        type: 'Petty Cash',
        icon: '💸',
        items: [
          { label: 'Mutasi Saldo (Credit)', count: 1 }
        ],
        deleteOrder: '1. Mutasi Saldo → 2. Petty Cash',
      },
      goods_receipt: {
        type: 'Pembelian WH',
        icon: '📥',
        items: [{ label: 'Item Pembelian', count: item.dependency_count || 0 }],
        deleteOrder: '1. Item Pembelian → 2. Laporan',
      },
      warehouse_sale: {
        type: 'Penjualan WH',
        icon: '📤',
        items: [{ label: 'Item Penjualan', count: item.dependency_count || 0 }],
        deleteOrder: '1. Item Penjualan → 2. Laporan',
      },

      cash_ledger: {
        type: 'Buku Kas',
        icon: '💸',
        items: [],
        deleteOrder: 'Langsung dihapus',
      },
      profit_loss: {
        type: 'Laporan L/R',
        icon: '📊',
        items: [{ label: 'Variabel L/R', count: item.variable_count || 0 }],
        deleteOrder: '1. Variabel L/R → 2. Laporan',
      },
      attendance: {
        type: 'Absensi',
        icon: '👤',
        items: [],
        deleteOrder: 'Langsung dihapus permanen',
      },

      // item_category moved to warehouse recycle bin
    };

    return hierarchies[type] || {
      type: 'Unknown',
      icon: '❓',
      items: [],
      deleteOrder: 'Unknown',
    };
  };

  const handleDeletePermanent = async (item: DeletedItem) => {
    setConfirmDelete({
      id: item.id,
      type: activeTab,
      name: item.name,
      item: item,
    });
  };

  const confirmDeletePermanent = async () => {
    if (!confirmDelete) return;

    try {
      setIsDeleting(true);
      const response = await fetch('/api/recycle-bin', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: confirmDelete.id,
          type: confirmDelete.type,
        }),
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error ? `${result.message}: ${result.error}` : (result.message || 'Gagal menghapus'));
      }

      setDeleteMessage(result.message);
      setConfirmDelete(null);
      setSelectedForDelete(new Set());

      // Refresh data
      await fetchDeletedData();

      setTimeout(() => setDeleteMessage(null), 3000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleRestore = async (item: DeletedItem) => {
    try {
      setIsRestoring(true);
      const response = await fetch('/api/recycle-bin', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          type: activeTab,
        }),
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Gagal mengembalikan');
      }

      setRestoreMessage(result.message);

      // Refresh data
      await fetchDeletedData();

      setTimeout(() => setRestoreMessage(null), 3000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsRestoring(false);
    }
  };

  const executeBatchDeletePermanent = async () => {
    if (selectedForDelete.size === 0) return;

    try {
      setIsBatchDeleting(true);
      // Kirim request SEQUENTIAL (satu per satu) — bukan paralel
      let failCount = 0;
      const failedErrors: string[] = [];
      for (const id of Array.from(selectedForDelete)) {
        const res = await fetch('/api/recycle-bin', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, type: activeTab }),
        });
        if (!res.ok) {
          failCount++;
          try {
            const errData = await res.json();
            const errMsg = errData?.constraint || errData?.detail || errData?.message || `HTTP ${res.status}`;
            console.error(`[DELETE FAIL] id=${id}:`, errData);
            failedErrors.push(`id=${id}: ${errMsg}`);
          } catch {
            failedErrors.push(`id=${id}: HTTP ${res.status}`);
          }
        }
      }

      const successCount = selectedForDelete.size - failCount;
      if (failCount > 0) {
        const firstErr = failedErrors[0] || '';
        setError(`${failCount} item gagal dihapus. Error: ${firstErr}`);
        console.error('Failed items:', failedErrors);
      } else {
        setDeleteMessage(`${successCount} item berhasil dihapus permanen`);
        setTimeout(() => setDeleteMessage(null), 3000);
      }
      setSelectedForDelete(new Set());
      await fetchDeletedData();
    } catch (err: any) {
      setError(err.message || "Gagal menghapus beberapa item");
    } finally {
      setIsBatchDeleting(false);
    }
  };

  const handleBatchRestore = async () => {
    if (selectedForDelete.size === 0) return;

    try {
      setIsBatchRestoring(true);
      // Kirim request SEQUENTIAL (satu per satu) — bukan paralel
      let failCount = 0;
      for (const id of Array.from(selectedForDelete)) {
        const res = await fetch('/api/recycle-bin', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, type: activeTab }),
        });
        if (!res.ok) failCount++;
      }

      const successCount = selectedForDelete.size - failCount;
      setRestoreMessage(
        failCount > 0
          ? `${successCount} item berhasil dipulihkan, ${failCount} gagal`
          : `${successCount} item berhasil dipulihkan`
      );
      setSelectedForDelete(new Set());
      await fetchDeletedData();

      setTimeout(() => setRestoreMessage(null), 3000);
    } catch (err: any) {
      setError(err.message || "Gagal memulihkan beberapa item");
    } finally {
      setIsBatchRestoring(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 bg-white rounded-3xl border border-[#e6eef7] shadow-xl">
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#1283e3] mx-auto mb-4"></div>
            <p className="text-gray-600">Memuat data recycle bin...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 md:p-0">
      {/* Header */}
      <div className="bg-white rounded-xl border border-[#e6eef7] shadow-sm overflow-hidden">
        <div className="h-16 md:h-20 bg-white border-b border-[#eef2f7] flex items-center px-4 md:px-6 gap-3 md:gap-4">
          <div className="w-10 md:w-12 h-10 md:h-12 bg-red-50 rounded-xl flex items-center justify-center flex-shrink-0">
            <TrashIcon className="w-5 md:w-6 h-5 md:h-6 text-red-500" />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-lg md:text-xl font-bold text-[#1d2430] truncate">Recycle Bin</h1>
            <p className="text-[#7a8190] text-xs md:text-sm">Kelola data yang telah dihapus</p>
          </div>
        </div>

        {/* Messages */}
        <div className="px-4 md:px-8 py-3 space-y-2">
          {error && (
            <div className="p-3 md:p-4 bg-red-50 border border-red-200 rounded-lg md:rounded-xl flex items-start gap-3 animate-pulse">
              <AlertTriangleIcon className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-red-800 font-semibold text-sm md:text-base">Error</p>
                <p className="text-red-700 text-xs md:text-sm break-words">{error}</p>
              </div>
              <button
                onClick={() => setError(null)}
                className="text-red-600 hover:text-red-800 flex-shrink-0"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>
          )}

          {deleteMessage && (
            <div className="p-3 md:p-4 bg-green-50 border border-green-200 rounded-lg md:rounded-xl flex items-start gap-3 animate-fade-in">
              <CheckIcon className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
              <p className="text-green-800 font-semibold text-sm md:text-base">{deleteMessage}</p>
            </div>
          )}

          {restoreMessage && (
            <div className="p-3 md:p-4 bg-blue-50 border border-blue-200 rounded-lg md:rounded-xl flex items-start gap-3 animate-fade-in">
              <CheckIcon className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <p className="text-blue-800 font-semibold text-sm md:text-base">{restoreMessage}</p>
            </div>
          )}

        </div>

        {/* Batch Actions Bar */}
        {selectedForDelete.size > 0 && (
          <div className="px-4 md:px-8 py-3 bg-blue-50 border-b border-blue-100 flex flex-col md:flex-row items-center justify-between gap-3 animate-fade-in transition-all">
            <div className="flex items-center gap-3">
              <span className="bg-blue-600 text-white rounded-full min-w-[1.5rem] h-6 px-1.5 flex items-center justify-center text-xs font-bold">
                {selectedForDelete.size}
              </span>
              <span className="text-sm font-semibold text-blue-900">
                dari {allItems.length} item terpilih
              </span>
              <button
                onClick={() => setSelectedForDelete(new Set())}
                className="text-xs text-blue-600 hover:text-blue-800 underline font-medium"
              >
                Batalkan semua
              </button>
            </div>
            <div className="flex gap-2 w-full md:w-auto">
              <button
                onClick={() => handleBatchRestore()}
                disabled={isBatchRestoring || isBatchDeleting}
                className="flex-1 md:flex-none px-4 py-2 bg-white border border-blue-200 text-blue-700 hover:bg-blue-100 rounded-lg text-sm font-bold transition-all shadow-sm flex items-center justify-center gap-2"
              >
                {isBatchRestoring ? (
                  <div className="w-3 h-3 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <RotateCcwIcon className="w-4 h-4" />
                )}
                <span>Pulihkan Terpilih</span>
              </button>
              <button
                onClick={() => setShowBatchDeleteConfirm(true)}
                disabled={isBatchRestoring || isBatchDeleting}
                className="flex-1 md:flex-none px-4 py-2 bg-red-600 text-white hover:bg-red-700 rounded-lg text-sm font-bold transition-all shadow-sm flex items-center justify-center gap-2"
              >
                {isBatchDeleting ? (
                  <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <TrashIcon className="w-4 h-4" />
                )}
                <span>Hapus Terpilih</span>
              </button>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="px-4 md:px-8 pt-4 md:pt-6 pb-3 md:pb-4 border-t border-[#eef2f7] overflow-x-auto scrollbar-hide">
          <div className="flex gap-1.5 md:gap-2 min-w-min md:min-w-0 md:flex-wrap">
            {tabs.map((tab) => {
              const count = deletedData?.[tab.key]?.length || 0;
              return (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-3 md:px-4 py-2 rounded-lg whitespace-nowrap font-semibold transition-all text-xs md:text-sm flex items-center gap-1.5 md:gap-2 ${activeTab === tab.key
                    ? 'bg-gradient-to-r from-[#1283e3] to-[#0f6bb3] text-white shadow-lg'
                    : 'bg-[#f0f4f8] text-[#485367] hover:bg-[#e6ecf5]'
                    }`}
                >
                  <span className="text-base md:text-lg">{tab.icon}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                  {count > 0 && (
                    <span
                      className={`ml-0.5 px-1.5 md:px-2 py-0.5 rounded-full text-xs font-bold ${activeTab === tab.key
                        ? 'bg-white/30 text-white'
                        : 'bg-[#1283e3]/10 text-[#1283e3]'
                        }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="bg-white rounded-xl border border-[#e6eef7] shadow-sm overflow-hidden">
        {currentItems.length === 0 ? (
          <div className="py-12 md:py-16 px-4 text-center">
            <div className="w-16 md:w-20 h-16 md:h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-3 md:mb-4 shadow-sm">
              <TrashIcon className="w-8 md:w-10 h-8 md:h-10 text-gray-400" />
            </div>
            <p className="text-gray-600 font-semibold mb-1 text-sm md:text-base">Tidak ada data</p>
            <p className="text-gray-400 text-xs md:text-sm">
              Tidak ada {tabs.find((t) => t.key === activeTab)?.label.toLowerCase()} yang dihapus
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-[#eef2f7]">
                <tr>
                  <th className="px-4 md:px-6 py-3 md:py-4 w-10">
                    <input
                      type="checkbox"
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                      checked={allItems.length > 0 && allItems.every(i => selectedForDelete.has(i.id))}
                      ref={el => {
                        if (el) {
                          const someSelected = allItems.some(i => selectedForDelete.has(i.id));
                          const allSelected = allItems.every(i => selectedForDelete.has(i.id));
                          el.indeterminate = someSelected && !allSelected;
                        }
                      }}
                      onChange={(e) => {
                        const newSet = new Set(selectedForDelete);
                        if (e.target.checked) {
                          // Select SEMUA item di tab ini (semua halaman)
                          allItems.forEach(i => newSet.add(i.id));
                        } else {
                          // Deselect semua
                          allItems.forEach(i => newSet.delete(i.id));
                        }
                        setSelectedForDelete(newSet);
                      }}
                    />
                  </th>
                  <th className="px-4 md:px-6 py-3 md:py-4 text-left text-xs md:text-sm font-bold text-[#485367]">
                    Nama
                  </th>
                  <th className="px-4 md:px-6 py-3 md:py-4 text-left text-xs md:text-sm font-bold text-[#485367] hidden sm:table-cell">
                    Dependency
                  </th>
                  <th className="px-4 md:px-6 py-3 md:py-4 text-left text-xs md:text-sm font-bold text-[#485367] hidden md:table-cell">
                    Dihapus pada
                  </th>
                  <th className="px-4 md:px-6 py-3 md:py-4 text-right text-xs md:text-sm font-bold text-[#485367]">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef2f7]">
                {currentItems.map((item) => {
                  const deps = getDependencyInfo(item);
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-[#fafbfc] transition-colors duration-200"
                    >
                      <td className="px-4 md:px-6 py-3 md:py-4">
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                            checked={selectedForDelete.has(item.id)}
                            onChange={(e) => {
                              const newSet = new Set(selectedForDelete);
                              if (e.target.checked) {
                                newSet.add(item.id);
                              } else {
                                newSet.delete(item.id);
                              }
                              setSelectedForDelete(newSet);
                            }}
                          />
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-2 h-2 bg-[#1283e3] rounded-full flex-shrink-0"></div>
                            <p className="font-semibold text-[#1d2430] text-xs md:text-sm truncate">
                              {item.name}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 md:px-6 py-3 md:py-4 hidden sm:table-cell">
                        {deps.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {deps.slice(0, 2).map((dep, idx) => (
                              <span
                                key={idx}
                                className="px-2 py-1 bg-yellow-50 text-yellow-700 text-xs rounded-full border border-yellow-200 font-medium"
                              >
                                {dep}
                              </span>
                            ))}
                            {deps.length > 2 && (
                              <span
                                title={deps.slice(2).join(', ')}
                                className="px-2 py-1 bg-yellow-50 text-yellow-700 text-xs rounded-full border border-yellow-200 font-medium cursor-help"
                              >
                                +{deps.length - 2}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-400 text-xs md:text-sm">-</span>
                        )}
                      </td>
                      <td className="px-4 md:px-6 py-3 md:py-4 hidden md:table-cell">
                        <p className="text-xs md:text-sm text-[#7a8190] font-medium">
                          {new Date(item.updated_at || item.created_at).toLocaleDateString('id-ID', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </td>
                      <td className="px-4 md:px-6 py-3 md:py-4">
                        <div className="flex gap-1.5 md:gap-2 justify-end flex-row">
                          <button
                            onClick={() => handleRestore(item)}
                            disabled={isRestoring}
                            className="px-2 md:px-3 py-1.5 md:py-2 bg-blue-50 hover:bg-blue-100 active:bg-blue-200 text-blue-600 font-bold rounded-lg text-xs md:text-sm transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                            title="Kembalikan data"
                          >
                            <RotateCcwIcon className="w-4 h-4" />
                            <span className="hidden md:inline">Pulihkan</span>
                          </button>
                          <button
                            onClick={() => handleDeletePermanent(item)}
                            disabled={isDeleting}
                            className="px-2 md:px-3 py-1.5 md:py-2 bg-red-50 hover:bg-red-100 active:bg-red-200 text-red-600 font-bold rounded-lg text-xs md:text-sm transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                            title="Hapus permanen"
                          >
                            <TrashIcon className="w-4 h-4" />
                            <span className="hidden md:inline">Hapus</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Controls */}
        {allItems.length > itemsPerPage && (
          <div className="px-4 md:px-8 py-4 border-t border-[#eef2f7] flex items-center justify-between bg-gray-50">
            <div className="text-sm text-gray-600">
              Menampilkan <span className="font-bold">{(currentPage - 1) * itemsPerPage + 1}</span> sampai <span className="font-bold">{Math.min(currentPage * itemsPerPage, allItems.length)}</span> dari <span className="font-bold">{allItems.length}</span> data
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-gray-600 text-sm font-medium hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                // Logic simple untuk menampilkan page number, bisa diimprove
                let p = i + 1;
                if (totalPages > 5 && currentPage > 3) {
                  p = currentPage - 2 + i;
                }
                if (p > totalPages) return null;

                return (
                  <button
                    key={p}
                    onClick={() => setCurrentPage(p)}
                    className={`w-8 h-8 rounded-lg text-sm font-medium transition-colors ${currentPage === p
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white border border-gray-300 text-gray-600 hover:bg-gray-50'
                      }`}
                  >
                    {p}
                  </button>
                )
              })}
              <button
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
                className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-gray-600 text-sm font-medium hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <>
          <div
            className="fixed inset-0 bg-black/40 md:bg-black/50 z-40 backdrop-blur-sm"
            onClick={() => setConfirmDelete(null)}
          />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6">
            <div className="bg-white rounded-2xl md:rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-gradient-to-r from-red-50 to-orange-50 border-b border-red-200 p-4 md:p-6">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-10 md:w-12 h-10 md:h-12 bg-red-100 rounded-full flex items-center justify-center flex-shrink-0">
                      <AlertTriangleIcon className="w-6 md:w-7 h-6 md:h-7 text-red-600" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-lg md:text-xl font-bold text-[#1d2430]">
                        Hapus Permanen?
                      </h3>
                      <p className="text-xs md:text-sm text-[#7a8190] truncate">
                        "{confirmDelete.name}"
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setConfirmDelete(null)}
                    className="text-gray-400 hover:text-gray-600 transition-colors flex-shrink-0"
                  >
                    <XIcon className="w-5 md:w-6 h-5 md:h-6" />
                  </button>
                </div>
              </div>

              <div className="p-4 md:p-6 space-y-4">
                {/* Delete Hierarchy */}
                {confirmDelete.item && (() => {
                  const hierarchy = getDeleteHierarchy(confirmDelete.type, confirmDelete.item);
                  const hasDependencies = hierarchy.items.length > 0 && hierarchy.items.some(i => i.count > 0);

                  return (
                    <div className="space-y-3 md:space-y-4">
                      {/* Delete Order */}
                      <div className="bg-gradient-to-br from-red-50 to-red-100/50 border border-red-200 rounded-xl p-4 space-y-3">
                        <p className="text-xs font-bold text-red-700 uppercase tracking-wide mb-3">
                          📋 Urutan Penghapusan
                        </p>
                        <div className="space-y-2">
                          {hierarchy.deleteOrder.split(' → ').map((step, idx) => (
                            <div key={idx} className="flex items-start gap-3">
                              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-red-500 to-red-600 text-white text-xs flex items-center justify-center font-bold flex-shrink-0 shadow-md">
                                {idx + 1}
                              </div>
                              <span className="text-sm md:text-base text-[#1d2430] font-medium pt-0.5">
                                {step}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Dependencies */}
                      {hasDependencies && (
                        <div className="bg-gradient-to-br from-orange-50 to-orange-100/50 border border-orange-200 rounded-xl p-4 space-y-3">
                          <p className="text-xs font-bold text-orange-700 uppercase tracking-wide mb-3">
                            ⚠️ Data Yang Akan Terhapus
                          </p>
                          <div className="space-y-2">
                            {hierarchy.items.map((item, idx) => (
                              item.count > 0 && (
                                <div key={idx} className="flex items-center gap-3 bg-white rounded-lg p-2.5">
                                  <div className="w-2 h-2 rounded-full bg-orange-500 flex-shrink-0"></div>
                                  <div className="flex-1 min-w-0">
                                    <span className="text-xs md:text-sm text-[#485367]">
                                      <span className="font-bold text-orange-700">{item.count}</span>
                                      {' '}
                                      <span>{item.label}</span>
                                    </span>
                                  </div>
                                </div>
                              )
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Warning */}
                      <div className="bg-red-50 border-l-4 border-red-600 rounded-lg p-4 flex gap-3">
                        <div className="text-2xl flex-shrink-0">🔴</div>
                        <div>
                          <p className="text-xs md:text-sm text-red-800">
                            <span className="font-bold">PERHATIAN:</span> Tindakan ini{' '}
                            <span className="font-bold underline">TIDAK DAPAT DIBATALKAN</span>.
                            {hasDependencies && (
                              <span> Semua data terkait di atas juga akan dihapus secara otomatis.</span>
                            )}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Buttons */}
                <div className="flex gap-2 md:gap-3 pt-4 md:pt-6 border-t border-[#eef2f7]">
                  <button
                    onClick={() => setConfirmDelete(null)}
                    disabled={isDeleting}
                    className="flex-1 px-4 py-2.5 md:py-3 border border-[#d0d8e6] rounded-lg font-bold text-[#485367] hover:bg-[#f9fafb] active:bg-[#f0f4f8] transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed text-sm md:text-base"
                  >
                    Batal
                  </button>
                  <button
                    onClick={confirmDeletePermanent}
                    disabled={isDeleting}
                    className="flex-1 px-4 py-2.5 md:py-3 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 active:from-red-800 active:to-red-900 text-white rounded-lg font-bold transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm md:text-base shadow-lg hover:shadow-xl"
                  >
                    {isDeleting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                        <span>Menghapus...</span>
                      </>
                    ) : (
                      <>
                        <TrashIcon className="w-4 h-4 md:w-5 md:h-5" />
                        <span>Ya, Hapus Permanen</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Batch Delete Confirmation Modal */}
      {showBatchDeleteConfirm && (
        <>
          <div
            className="fixed inset-0 bg-black/40 md:bg-black/50 z-40 backdrop-blur-sm"
            onClick={() => setShowBatchDeleteConfirm(false)}
          />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6">
            <div className="bg-white rounded-2xl md:rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-gradient-to-r from-red-50 to-orange-50 border-b border-red-200 p-4 md:p-6">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-10 md:w-12 h-10 md:h-12 bg-red-100 rounded-full flex items-center justify-center flex-shrink-0">
                      <AlertTriangleIcon className="w-6 md:w-7 h-6 md:h-7 text-red-600" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-lg md:text-xl font-bold text-[#1d2430]">
                        Hapus Permanen {selectedForDelete.size} Item?
                      </h3>
                      <p className="text-xs md:text-sm text-[#7a8190] truncate">
                        Tindakan ini tidak dapat dibatalkan.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowBatchDeleteConfirm(false)}
                    className="text-gray-400 hover:text-gray-600 transition-colors flex-shrink-0"
                  >
                    <XIcon className="w-5 md:w-6 h-5 md:h-6" />
                  </button>
                </div>
              </div>

              <div className="p-4 md:p-6 space-y-4">
                {/* Delete Hierarchy */}
                {(() => {
                  const selectedItems = allItems.filter(i => selectedForDelete.has(i.id));
                  const aggregatedItem = selectedItems.reduce((acc, curr) => ({
                    ...acc,
                    recipe_count: (acc.recipe_count || 0) + (curr.recipe_count || 0),
                    item_count: (acc.item_count || 0) + (curr.item_count || 0),
                    promo_count: (acc.promo_count || 0) + (curr.promo_count || 0),
                    keeper_count: (acc.keeper_count || 0) + (curr.keeper_count || 0),
                    owner_count: (acc.owner_count || 0) + (curr.owner_count || 0),
                    menu_count: (acc.menu_count || 0) + (curr.menu_count || 0),
                    dependency_count: (acc.dependency_count || 0) + (curr.dependency_count || 0),
                    attendance_count: (acc.attendance_count || 0) + (curr.attendance_count || 0),
                    variable_count: (acc.variable_count || 0) + (curr.variable_count || 0),
                  }), {} as Partial<DeletedItem>) as DeletedItem;

                  const hierarchy = getDeleteHierarchy(activeTab, aggregatedItem);
                  const hasDependencies = hierarchy.items.length > 0 && hierarchy.items.some(i => i.count > 0);

                  return (
                    <div className="space-y-3 md:space-y-4">
                      {/* Delete Order */}
                      <div className="bg-gradient-to-br from-red-50 to-red-100/50 border border-red-200 rounded-xl p-4 space-y-3">
                        <p className="text-xs font-bold text-red-700 uppercase tracking-wide mb-3">
                          📋 Urutan Penghapusan
                        </p>
                        <div className="space-y-2">
                          {hierarchy.deleteOrder.split(' → ').map((step, idx) => (
                            <div key={idx} className="flex items-start gap-3">
                              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-red-500 to-red-600 text-white text-xs flex items-center justify-center font-bold flex-shrink-0 shadow-md">
                                {idx + 1}
                              </div>
                              <span className="text-sm md:text-base text-[#1d2430] font-medium pt-0.5">
                                {step}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Dependencies */}
                      {hasDependencies && (
                        <div className="bg-gradient-to-br from-orange-50 to-orange-100/50 border border-orange-200 rounded-xl p-4 space-y-3">
                          <p className="text-xs font-bold text-orange-700 uppercase tracking-wide mb-3">
                            ⚠️ Total Data Yang Akan Terhapus
                          </p>
                          <div className="space-y-2">
                            {hierarchy.items.map((item, idx) => (
                              item.count > 0 && (
                                <div key={idx} className="flex items-center gap-3 bg-white rounded-lg p-2.5">
                                  <div className="w-2 h-2 rounded-full bg-orange-500 flex-shrink-0"></div>
                                  <div className="flex-1 min-w-0">
                                    <span className="text-xs md:text-sm text-[#485367]">
                                      <span className="font-bold text-orange-700">
                                        {item.count >= 999 ? 'Semua' : item.count}
                                      </span>
                                      {' '}
                                      <span>{item.label}</span>
                                    </span>
                                  </div>
                                </div>
                              )
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Warning */}
                      <div className="bg-red-50 border-l-4 border-red-600 rounded-lg p-4 flex gap-3">
                        <div className="text-2xl flex-shrink-0">🔴</div>
                        <div>
                          <p className="text-xs md:text-sm text-red-800">
                            <span className="font-bold">PERHATIAN:</span> Penghapusan {selectedForDelete.size} item ini{' '}
                            <span className="font-bold underline">TIDAK DAPAT DIBATALKAN</span>.
                            {hasDependencies && (
                              <span> Semua data terkait di atas juga akan dihapus secara otomatis.</span>
                            )}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Buttons */}
                <div className="flex gap-2 md:gap-3 pt-4 md:pt-6 border-t border-[#eef2f7]">
                  <button
                    onClick={() => setShowBatchDeleteConfirm(false)}
                    disabled={isBatchDeleting}
                    className="flex-1 px-4 py-2.5 md:py-3 border border-[#d0d8e6] rounded-lg font-bold text-[#485367] hover:bg-[#f9fafb] active:bg-[#f0f4f8] transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed text-sm md:text-base"
                  >
                    Batal
                  </button>
                  <button
                    onClick={() => {
                      setShowBatchDeleteConfirm(false);
                      executeBatchDeletePermanent();
                    }}
                    disabled={isBatchDeleting}
                    className="flex-1 px-4 py-2.5 md:py-3 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 active:from-red-800 active:to-red-900 text-white rounded-lg font-bold transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm md:text-base shadow-lg hover:shadow-xl"
                  >
                    {isBatchDeleting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                        <span>Menghapus...</span>
                      </>
                    ) : (
                      <>
                        <TrashIcon className="w-4 h-4 md:w-5 md:h-5" />
                        <span>Ya, Hapus {selectedForDelete.size} Item Permanen</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
