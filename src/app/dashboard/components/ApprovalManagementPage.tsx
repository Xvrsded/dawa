import { useEffect, useState, useMemo } from 'react';
import {
  CheckIcon,
  AlertTriangleIcon,
  XIcon,
  RotateCcwIcon,
  TrashIcon,
} from '../../components/Icons';

interface DeletedItem {
  id: string;
  name: string;
  data_type: string;
  created_at: string;
  updated_at: string;
  archived: boolean;

  // Counts
  dependency_count?: number;
  warehouse_name?: string;
  items_detail?: { item_name: string; qty: number; price?: number; total?: number }[];
}

type RecycleBinData = {
  outlet?: DeletedItem[];
  warehouse_sale?: DeletedItem[];
  stock_opname?: DeletedItem[];
  stock_opname_warehouse?: DeletedItem[];
  transaction?: DeletedItem[];
};

export default function ApprovalManagementPage() {
  const [activeTab, setActiveTab] = useState<'warehouse_sale' | 'stock_opname' | 'stock_opname_warehouse'>('warehouse_sale');
  const [deletedData, setDeletedData] = useState<RecycleBinData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [selectedForDetail, setSelectedForDetail] = useState<DeletedItem | null>(null);

  const items = useMemo(() => {
    switch (activeTab) {
      case 'stock_opname':
        return deletedData?.stock_opname || [];
      case 'stock_opname_warehouse':
        return deletedData?.stock_opname_warehouse || [];
      case 'warehouse_sale':
      default:
        return deletedData?.warehouse_sale || [];
    }
  }, [deletedData, activeTab]);

  useEffect(() => {
    fetchData(activeTab);
  }, [activeTab]);

  const fetchData = async (tab: string) => {
    try {
      setLoading(true);
      setError(null);
      // We fetch based on active tab
      const response = await fetch(`/api/recycle-bin?type=${tab}`);
      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Gagal mengambil data');
      }

      setDeletedData({ [tab]: result.data } as any);
    } catch (err: any) {
      console.error('Error fetching approval data:', err);
      setError(err.message || 'Gagal mengambil data approval');
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (item: DeletedItem, action: 'restore' | 'delete') => {
    if (action === 'delete') {
      if (!confirm(`Apakah Anda yakin MENYETUJUI penghapusan "${item.name}"? Data akan hilang permanen.`)) return;
    } else {
      if (!confirm(`Apakah Anda yakin MENOLAK penghapusan "${item.name}"? Data akan dikembalikan.`)) return;
    }

    try {
      setIsProcessing(true);
      const url = '/api/recycle-bin';
      const method = action === 'delete' ? 'DELETE' : 'PUT';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          type: activeTab,
        }),
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Gagal memproses');
      }

      setMessage({
        text: result.message || (action === 'delete' ? 'Berhasil dihapus permanen (Acc)' : 'Berhasil dikembalikan (Reject)'),
        type: 'success',
      });

      await fetchData(activeTab);

      setTimeout(() => setMessage(null), 3000);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center bg-white rounded-lg shadow-sm">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
        <p className="text-gray-500">Memuat data approval...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
        <h2 className="text-xl font-bold text-gray-800">Approval Management</h2>
        <p className="text-gray-500 text-sm">Setujui penghapusan (Hapus Permanen) atau Tolak (Restore)</p>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 flex items-center gap-2 text-red-700">
            <AlertTriangleIcon className="w-5 h-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {message && (
          <div className={`mt-4 p-3 rounded-lg flex items-center gap-2 ${message.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
            }`}>
            {message.type === 'success' ? <CheckIcon className="w-5 h-5" /> : <AlertTriangleIcon className="w-5 h-5" />}
            <span>{message.text}</span>
          </div>
        )}

        {/* Tabs section */}
        <div className="flex border-b border-gray-200 mt-6">
          <button
            onClick={() => setActiveTab('warehouse_sale')}
            className={`py-3 px-6 font-semibold text-sm transition-colors border-b-2 ${activeTab === 'warehouse_sale'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
          >
            Transaksi Warehouse
          </button>
          <button
            onClick={() => setActiveTab('stock_opname')}
            className={`py-3 px-6 font-semibold text-sm transition-colors border-b-2 ${activeTab === 'stock_opname'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
          >
            SO Outlet
          </button>
          <button
            onClick={() => setActiveTab('stock_opname_warehouse')}
            className={`py-3 px-6 font-semibold text-sm transition-colors border-b-2 ${activeTab === 'stock_opname_warehouse'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
          >
            SO Warehouse
          </button>
        </div>
      </div>

      {/* List */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        {items.length === 0 ? (
          <div className="p-12 text-center text-gray-500">
            <CheckIcon className="w-12 h-12 mx-auto text-green-200 mb-3" />
            <p>Tidak ada permintaan penghapusan yang menunggu persetujuan.</p>
          </div>
        ) : (
          <table className="w-full">
            <thead className="bg-gray-50 text-left">
              <tr>
                <th className="px-6 py-4 font-semibold text-gray-600 text-sm">Item</th>
                <th className="px-6 py-4 font-semibold text-gray-600 text-sm">Info</th>
                <th className="px-6 py-4 font-semibold text-gray-600 text-sm">Tanggal Hapus</th>
                <th className="px-6 py-4 font-semibold text-gray-600 text-sm text-right">Aksi Approval</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4">
                    <div className="font-medium text-gray-800">{item.name}</div>
                    <div className="text-xs text-gray-400 font-mono mt-1">{item.id}</div>
                    {item.warehouse_name && (
                      <div className="text-xs text-blue-600 mt-1 font-semibold">Gudang: {item.warehouse_name}</div>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                      {item.dependency_count || 0} items
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    {new Date(item.updated_at).toLocaleString('id-ID')}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => setSelectedForDetail(item)}
                        disabled={isProcessing}
                        className="px-3 py-1.5 bg-blue-100 text-blue-700 rounded-lg text-sm font-semibold hover:bg-blue-200 transition-colors disabled:opacity-50 flex items-center gap-1"
                        title="Lihat Detail Item"
                      >
                        <span>👁️ Detail</span>
                      </button>
                      <button
                        onClick={() => handleAction(item, 'delete')}
                        disabled={isProcessing}
                        className="px-3 py-1.5 bg-green-600 text-white rounded-lg text-sm font-semibold hover:bg-green-700 transition-colors disabled:opacity-50 flex items-center gap-1"
                        title="Setujui Penghapusan (Hapus Permanen)"
                      >
                        <CheckIcon className="w-4 h-4" />
                        <span>Acc (Hapus)</span>
                      </button>
                      <button
                        onClick={() => handleAction(item, 'restore')}
                        disabled={isProcessing}
                        className="px-3 py-1.5 bg-red-100 text-red-700 rounded-lg text-sm font-semibold hover:bg-red-200 transition-colors disabled:opacity-50 flex items-center gap-1"
                        title="Tolak Penghapusan (Kembalikan Data)"
                      >
                        <XIcon className="w-4 h-4" />
                        <span>Tolak (Restore)</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Detail Modal */}
      {selectedForDetail && (
        <>
          <div className="fixed inset-0 bg-black/40 z-40 backdrop-blur-sm" onClick={() => setSelectedForDetail(null)} />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-hidden flex flex-col">
              <div className="p-4 md:p-6 border-b border-gray-100 flex items-center justify-between bg-gray-50">
                <h3 className="text-lg md:text-xl font-bold text-gray-800">Detail Item</h3>
                <button onClick={() => setSelectedForDetail(null)} className="text-gray-400 hover:text-gray-600">
                  <XIcon className="w-6 h-6" />
                </button>
              </div>
              <div className="p-4 md:p-6 overflow-y-auto space-y-4 flex-1">
                <div className="space-y-2 text-sm text-gray-700">
                  <p><span className="font-semibold">ID:</span> {selectedForDetail.id}</p>
                  <p><span className="font-semibold">Nama:</span> {selectedForDetail.name}</p>
                  <p><span className="font-semibold">Gudang:</span> {selectedForDetail.warehouse_name || '-'}</p>
                  <p><span className="font-semibold">Dihapus Pada:</span> {new Date(selectedForDetail.updated_at || selectedForDetail.created_at).toLocaleString('id-ID')}</p>
                </div>

                <div className="mt-4">
                  <h4 className="font-bold text-gray-800 mb-2">Item Terkait ({selectedForDetail.dependency_count || 0})</h4>
                  {selectedForDetail.items_detail && selectedForDetail.items_detail.length > 0 ? (
                    <div className="overflow-x-auto rounded-lg border border-gray-200">
                      <table className="w-full text-sm text-left">
                        <thead className="bg-gray-100 text-gray-600">
                          <tr>
                            <th className="px-4 py-2 font-semibold">Nama Barang</th>
                            {activeTab === 'warehouse_sale' && <th className="px-4 py-2 font-semibold text-right">Harga</th>}
                            <th className="px-4 py-2 font-semibold text-center">Qty</th>
                            {activeTab !== 'warehouse_sale' && <th className="px-4 py-2 font-semibold text-center text-red-600">Rusak</th>}
                            {activeTab === 'stock_opname' && <th className="px-4 py-2 font-semibold text-center text-green-600">Sisa</th>}
                            {activeTab === 'warehouse_sale' && <th className="px-4 py-2 font-semibold text-right">Total</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {selectedForDetail.items_detail.map((dt: any, idx) => (
                            <tr key={idx} className="hover:bg-gray-50">
                              <td className="px-4 py-3 font-medium text-gray-800">{dt.item_name}</td>
                              {activeTab === 'warehouse_sale' && (
                                <td className="px-4 py-3 text-right text-gray-600">
                                  {dt.price ? `Rp ${Number(dt.price).toLocaleString('id-ID')}` : '-'}
                                </td>
                              )}
                              <td className="px-4 py-3 text-center">
                                <span className="bg-blue-100 text-blue-800 px-2.5 py-0.5 rounded-full text-xs font-semibold">
                                  {dt.qty}
                                </span>
                              </td>
                              {activeTab !== 'warehouse_sale' && (
                                <td className="px-4 py-3 text-center font-medium text-red-600">
                                  {dt.damaged || 0}
                                </td>
                              )}
                              {activeTab === 'stock_opname' && (
                                <td className="px-4 py-3 text-center font-medium text-green-600">
                                  {dt.remaining_stock ?? '-'}
                                </td>
                              )}
                              {activeTab === 'warehouse_sale' && (
                                <td className="px-4 py-3 text-right font-medium text-gray-800">
                                  {dt.total ? `Rp ${Number(dt.total).toLocaleString('id-ID')}` : '-'}
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                        {activeTab === 'warehouse_sale' && (
                          <tfoot className="bg-gray-50 font-semibold text-gray-800 border-t border-gray-200">
                            <tr>
                              <td colSpan={3} className="px-4 py-3 text-right">Grand Total:</td>
                              <td className="px-4 py-3 text-right">
                                Rp {selectedForDetail.items_detail.reduce((sum: number, item: { total?: number }) => sum + (Number(item.total) || 0), 0).toLocaleString('id-ID')}
                              </td>
                            </tr>
                          </tfoot>
                        )}
                      </table>
                    </div>
                  ) : (
                    <p className="text-gray-500 text-sm italic">Tidak ada detail item yang ditemukan.</p>
                  )}
                </div>
              </div>
              <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end">
                <button onClick={() => setSelectedForDetail(null)} className="px-4 py-2 bg-gray-200 text-gray-700 font-semibold rounded-lg hover:bg-gray-300 transition-colors">
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
