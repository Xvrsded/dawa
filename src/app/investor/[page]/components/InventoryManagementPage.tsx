"use client";

import { useState, useEffect } from "react";

interface InventoryPageProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

interface InventoryItem {
  id: string;
  [key: string]: any;
}

export default function InventoryPage({ activeTab, onTabChange }: InventoryPageProps) {
  const [currentTable, setCurrentTable] = useState("goods-receipt");
  const [data, setData] = useState<InventoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  type FieldConfig = {
    key: string;
    label: string;
    type: string;
    options?: string;
    required?: boolean;
  };

  const tableConfigs: Record<string, { title: string; apiEndpoint: string; fields: FieldConfig[] }> = {
    "goods-receipt": {
      title: "Goods Receipt",
      apiEndpoint: "/api/goods-receipt",
      fields: [
        { key: "warehouse_id", label: "Warehouse", type: "select", options: "warehouse" },
        { key: "supplier_id", label: "Supplier", type: "select", options: "supplier" },
        { key: "invoice_number", label: "Nomor Invoice", type: "text" },
        { key: "received_at", label: "Tanggal Diterima", type: "datetime-local" },
        { key: "status", label: "Status", type: "text" },
        { key: "note", label: "Catatan", type: "textarea" },
      ]
    },
    "goods-issue": {
      title: "Goods Issue",
      apiEndpoint: "/api/goods-issue",
      fields: [
        { key: "warehouse_id", label: "Warehouse", type: "select", options: "warehouse" },
        { key: "outlet_id", label: "Outlet", type: "select", options: "outlet" },
        { key: "issued_at", label: "Tanggal Keluar", type: "datetime-local" },
        { key: "status", label: "Status", type: "text" },
        { key: "note", label: "Catatan", type: "textarea" },
      ]
    },
    "transaction": {
      title: "Transaction",
      apiEndpoint: "/api/transaction",
      fields: [
        { key: "outlet_id", label: "Outlet", type: "select", options: "outlet" },
        { key: "customer_id", label: "Customer", type: "select", options: "customer" },
        { key: "order_number", label: "Nomor Order", type: "text" },
        { key: "total_amount", label: "Total Amount", type: "number" },
        { key: "total_cost", label: "Total Cost", type: "number" },
        { key: "discount_amount", label: "Discount Amount", type: "number" },
        { key: "payment_method", label: "Payment Method", type: "text" },
        { key: "note", label: "Catatan", type: "textarea" },
      ]
    },
    "recipe": {
      title: "Recipe",
      apiEndpoint: "/api/recipe",
      fields: [
        { key: "menu_id", label: "Menu", type: "select", options: "menu" },
        { key: "name", label: "Nama Recipe", type: "text" },
        { key: "total_cost", label: "Total Cost", type: "number" },
        { key: "selling_price", label: "Selling Price", type: "number" },
        { key: "head_cost", label: "Head Cost", type: "number" },
        { key: "modal_plus_head", label: "Modal Plus Head", type: "number" },
        { key: "hpp_percent", label: "HPP Percent", type: "number" },
      ]
    },
    "maintenance-job": {
      title: "Maintenance Job",
      apiEndpoint: "/api/maintenance-job",
      fields: [
        { key: "outlet_id", label: "Outlet", type: "select", options: "outlet" },
        { key: "requested_at", label: "Tanggal Request", type: "datetime-local" },
        { key: "title", label: "Judul", type: "text" },
        { key: "description", label: "Deskripsi", type: "textarea" },
        { key: "priority", label: "Prioritas", type: "text" },
        { key: "status", label: "Status", type: "text" },
        { key: "assigned_at", label: "Tanggal Assign", type: "datetime-local" },
        { key: "completed_at", label: "Tanggal Selesai", type: "datetime-local" },
        { key: "resolution_note", label: "Catatan Resolusi", type: "textarea" },
        { key: "actual_cost", label: "Actual Cost", type: "number" },
      ]
    },
  };

  const currentConfig = tableConfigs[currentTable as keyof typeof tableConfigs];

  // Fetch data from API
  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoading(true);
        const response = await fetch(currentConfig.apiEndpoint);
        if (response.ok) {
          const result = await response.json();
          setData(result);
        } else {
          console.error('Failed to fetch data');
        }
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [currentTable, currentConfig.apiEndpoint]);

  const handleAddItem = async (itemData: any) => {
    try {
      const response = await fetch(currentConfig.apiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(itemData)
      });

      if (response.ok) {
        const newItem = await response.json();
        setData(prev => [...prev, newItem]);
        setIsAddModalOpen(false);
      } else {
        console.error('Failed to add item');
      }
    } catch (error) {
      console.error('Error adding item:', error);
    }
  };

  const handleEditItem = async (itemData: any) => {
    if (!editingItem) return;
    
    try {
      const response = await fetch(currentConfig.apiEndpoint, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: editingItem.id,
          ...itemData
        })
      });

      if (response.ok) {
        const updatedItem = await response.json();
        setData(prev => prev.map(item => item.id === editingItem.id ? updatedItem : item));
        setEditingItem(null);
      } else {
        console.error('Failed to update item');
      }
    } catch (error) {
      console.error('Error updating item:', error);
    }
  };

  const handleDeleteItem = async (id: string) => {
    try {
      const response = await fetch(currentConfig.apiEndpoint, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id })
      });

      if (response.ok) {
        setData(prev => prev.filter(item => item.id !== id));
        setDeleteConfirmId(null);
      } else {
        console.error('Failed to delete item');
      }
    } catch (error) {
      console.error('Error deleting item:', error);
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="bg-white rounded-lg border border-[#e6eef7] mb-6">
        <div className="p-6 border-b border-[#e6eef7]">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-2xl font-semibold text-[#1d2430]">Inventory Management</h1>
            <button 
              onClick={() => setIsAddModalOpen(true)}
              className="flex items-center gap-2 bg-[#1283e3] text-white px-4 py-2 rounded-lg hover:bg-[#0f6bb8] transition-colors"
            >
              <span>+</span>
              <span>Tambah {currentConfig.title}</span>
            </button>
          </div>
          
          {/* Table Selection */}
          <div className="flex flex-wrap gap-2">
            {Object.entries(tableConfigs).map(([key, config]) => (
              <button
                key={key}
                onClick={() => setCurrentTable(key)}
                className={`px-3 py-2 rounded-lg text-sm transition-colors ${
                  currentTable === key
                    ? 'bg-[#1283e3] text-white'
                    : 'bg-white border border-[#e6eef7] text-[#1d2430] hover:bg-[#f5f7fb]'
                }`}
              >
                {config.title}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-[#f8fafc] border-b border-[#e6eef7]">
              <tr>
                <th className="px-4 py-3 text-left">
                  <input type="checkbox" className="rounded" />
                </th>
                {currentConfig.fields.map(field => (
                  <th key={field.key} className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">
                    {field.label}
                  </th>
                ))}
                <th className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={currentConfig.fields.length + 2} className="px-4 py-8 text-center">
                    <div className="flex items-center justify-center gap-3">
                      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#1283e3]"></div>
                      <span className="text-[#7a8190]">Memuat data...</span>
                    </div>
                  </td>
                </tr>
              ) : data.length === 0 ? (
                <tr>
                  <td colSpan={currentConfig.fields.length + 2} className="px-4 py-8 text-center text-[#7a8190]">
                    Tidak ada data
                  </td>
                </tr>
              ) : (
                data.map((item) => (
                  <tr key={item.id} className="border-b border-[#f1f5f9] hover:bg-[#f8fafc]">
                    <td className="px-4 py-3">
                      <input type="checkbox" className="rounded" />
                    </td>
                    {currentConfig.fields.map(field => (
                      <td key={field.key} className="px-4 py-3 text-[#1d2430]">
                        {field.key.includes('amount') || field.key.includes('cost') || field.key.includes('price') ? (
                          item[field.key] ? `Rp ${item[field.key].toLocaleString('id-ID')}` : '-'
                        ) : field.key === 'warehouse_id' ? (
                          item.warehouse_name || '-'
                        ) : field.key === 'supplier_id' ? (
                          item.supplier_name || '-'
                        ) : field.key === 'outlet_id' ? (
                          item.outlet_name || '-'
                        ) : field.key === 'customer_id' ? (
                          item.customer_name || '-'
                        ) : field.key === 'menu_id' ? (
                          item.menu_name || '-'
                        ) : (
                          item[field.key] || '-'
                        )}
                      </td>
                    ))}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => setEditingItem(item)}
                          className="text-[#1283e3] hover:text-[#0f6bb8] text-sm"
                        >
                          ✏️
                        </button>
                        <button 
                          onClick={() => setDeleteConfirmId(item.id)}
                          className="text-red-500 hover:text-red-700 text-sm"
                        >
                          🗑️
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {(isAddModalOpen || editingItem) && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-[#e6eef7]">
              <h2 className="text-xl font-semibold text-[#1d2430]">
                {editingItem ? `Edit ${currentConfig.title}` : `Tambah ${currentConfig.title}`}
              </h2>
              <button
                onClick={() => {
                  setIsAddModalOpen(false);
                  setEditingItem(null);
                }}
                className="text-[#7a8190] hover:text-[#1d2430] text-2xl"
              >
                ×
              </button>
            </div>

            <form 
              onSubmit={(e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const data = Object.fromEntries(formData.entries());
                
                if (editingItem) {
                  handleEditItem(data);
                } else {
                  handleAddItem(data);
                }
              }}
              className="p-6 space-y-4"
            >
              {currentConfig.fields.map(field => (
                <div key={field.key}>
                  <label className="block text-sm font-medium text-[#1d2430] mb-2">
                    {field.label} {field.required && '*'}
                  </label>
                  {field.type === 'textarea' ? (
                    <textarea
                      name={field.key}
                      defaultValue={editingItem?.[field.key] || ''}
                      className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                      rows={3}
                    />
                  ) : field.type === 'select' ? (
                    <select
                      name={field.key}
                      defaultValue={editingItem?.[field.key] || ''}
                      className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                    >
                      <option value="">Pilih {field.label}</option>
                      {/* Options will be loaded dynamically */}
                    </select>
                  ) : (
                    <input
                      type={field.type}
                      name={field.key}
                      defaultValue={editingItem?.[field.key] || ''}
                      required={field.required}
                      className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
                    />
                  )}
                </div>
              ))}

              <div className="flex items-center justify-end gap-3 pt-6 border-t border-[#e6eef7]">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setEditingItem(null);
                  }}
                  className="px-4 py-2 text-[#7a8190] border border-[#e6eef7] rounded-lg hover:bg-[#f5f7fb] transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#1283e3] text-white rounded-lg hover:bg-[#0f6bb8] transition-colors"
                >
                  {editingItem ? 'Update' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
            <div className="p-6">
              <h3 className="text-lg font-semibold text-[#1d2430] mb-4">
                Konfirmasi Hapus
              </h3>
              <p className="text-[#7a8190] mb-6">
                Apakah Anda yakin ingin menghapus data ini? Tindakan ini tidak dapat dibatalkan.
              </p>
              <div className="flex items-center justify-end gap-3">
                <button
                  onClick={() => setDeleteConfirmId(null)}
                  className="px-4 py-2 text-[#7a8190] border border-[#e6eef7] rounded-lg hover:bg-[#f5f7fb] transition-colors"
                >
                  Batal
                </button>
                <button
                  onClick={() => handleDeleteItem(deleteConfirmId)}
                  className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
                >
                  Hapus
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
