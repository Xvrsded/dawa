"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/app/contexts/AuthContext";

interface SODraftResultModalProps {
  show: boolean;
  onClose: () => void;
  currentSection?: string;
  opnameResults?: any[];
  draftOpnameResults?: any[];
  onDraftDeleted?: () => void; // Add callback for when draft is deleted
  onDraftEdit?: (draft: any) => void; // Add callback for when draft is edited
  isEditingDraft?: boolean; // Add prop to sync with edit mode from parent
  editingDraftId?: string | null; // Add prop to sync with editing draft ID from parent
}

const SODraftResultModal: React.FC<SODraftResultModalProps> = ({
  show,
  onClose,
  currentSection = "",
  opnameResults = [],
  draftOpnameResults = [],
  onDraftDeleted,
  onDraftEdit,
  isEditingDraft = false,
  editingDraftId = null
}) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<"hasil" | "draft">("hasil");
  const [editingDraftIdState, setEditingDraftId] = useState<string | null>(editingDraftId);
  const [loadingDraftId, setLoadingDraftId] = useState<string | null>(null);
  const [loadingDeleteId, setLoadingDeleteId] = useState<string | null>(null);

  // Reset editingDraftId when modal is opened/closed
  useEffect(() => {
    setEditingDraftId(null);
  }, [show]);

  if (!show) return null;

  // Helper function to normalize opname type
  const normalizeOpnameType = (type: string): string | null => {
    if (!type) return null;
    const typeMap: Record<string, string> = {
      "bahan_baku_harian": "bahan_baku_harian",
      "bahan_baku_mingguan": "bahan_baku_mingguan",
      "peralatan": "peralatan",
      "besar_rutin": "besar_rutin",
      "besar_khusus": "besar_khusus"
    };
    return typeMap[type] || null;
  };

  // Get current inventory type based on section
  const getCurrentInventoryType = (): string | null => {
    if (currentSection.startsWith("laporan")) {
      if (currentSection.endsWith("bahan_baku_harian")) return "bahan_baku_harian";
      if (currentSection.endsWith("bahan_baku_mingguan")) return "bahan_baku_mingguan";
      if (currentSection.endsWith("peralatan")) return "peralatan";
      if (currentSection.endsWith("besar_rutin")) return "besar_rutin";
      if (currentSection.endsWith("besar_khusus")) return "besar_khusus";
    }
    return null;
  };

  // Filter results based on current page and user
  const filteredResults = (() => {
    if (!user) return [];
    const userId = user.id;
    const currentType = getCurrentInventoryType();

    return opnameResults.filter((r: any) => {
      const norm = normalizeOpnameType(r.opname_type);
      if (!norm) return false;
      if (currentType && norm !== currentType) return false;
      if (r.user_id !== userId) return false;
      // Tidak filter berdasarkan tanggal, karena data sudah difilter 1 bulan dari API
      return true;
    });
  })();

  // Filter drafts based on current page and user
  const filteredDrafts = (() => {
    if (!user) return [];
    const userId = user.id;
    const currentType = getCurrentInventoryType();
    
    return draftOpnameResults.filter((r: any) => {
      const norm = normalizeOpnameType(r.opname_type);
      if (!norm) return false;
      if (currentType && norm !== currentType) return false;
      if (r.user_id !== userId) return false;
      return true;
    });
  })();

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: '2-digit', 
      year: 'numeric'
    }).replace(/\//g, '-');
  };

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString);
    const datePart = date.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).replace(/\//g, '-');
    const timePart = date.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
    return `${datePart}, ${timePart}`;
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Handle delete draft
  const handleDeleteDraft = async (draftId: string) => {
    try {
      const response = await fetch(`/api/stock-opname?id=${draftId}`, {
        method: 'DELETE',
      });

      const result = await response.json();

      if (result.success) {
        // Call callback to refresh data instead of reloading page
        if (onDraftDeleted) {
          onDraftDeleted();
        }
      } else {
        alert(`Gagal menghapus draft: ${result.message}`);
      }
    } catch (error) {
      console.error('Error deleting draft:', error);
      alert('Terjadi kesalahan saat menghapus draft');
    }
  };

  // Handle edit draft
  const handleEditDraft = (draft: any) => {
    if (onDraftEdit) {
      onDraftEdit(draft);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-[400]"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[80vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg text-gray-800 font-semibold">
              Notifikasi Stock Opname
            </h3>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-red-500 transition-colors"
            >
              <svg
                className="w-6 h-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          {/* Tabs */}
          <div className="flex border-b mb-4">
            <button
              onClick={() => setActiveTab("hasil")}
              className={`relative px-4 py-2 font-medium transition-colors ${
                activeTab === "hasil"
                  ? "text-blue-600 border-b-2 border-blue-600"
                  : "text-gray-500 hover:text-gray-700"
              } cursor-pointer`}
            >
              Hasil ({filteredResults.length})
              {filteredResults.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-blue-500 text-white text-[10px] leading-4 text-center font-bold">
                  {filteredResults.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab("draft")}
              className={`relative px-4 py-2 font-medium transition-colors ${
                activeTab === "draft"
                  ? "text-blue-600 border-b-2 border-blue-600"
                  : "text-gray-500 hover:text-gray-700"
              } cursor-pointer`}
            >
              Draft ({filteredDrafts.length})
              {filteredDrafts.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] leading-4 text-center font-bold">
                  {filteredDrafts.length}
                </span>
              )}
            </button>
          </div>

          {/* Content */}
          <div className="max-h-96 overflow-y-auto">
            {activeTab === "hasil" ? (
              filteredResults.length > 0 ? (
                <div className="space-y-3">
                  {filteredResults
                    .sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                    .map((result: any, index: number) => {
                      const theme = result.theme_config || {};
                      return (
                        <div 
                          key={index} 
                          className={`border rounded-lg p-4 hover:bg-gray-50 ${theme.borderColor || 'border-gray-300'}`}
                          style={{ backgroundColor: theme.bgColor === 'bg-green-50' ? '#f0fdf4' : 
                                       theme.bgColor === 'bg-emerald-50' ? '#ecfdf5' :
                                       theme.bgColor === 'bg-blue-50' ? '#eff6ff' :
                                       theme.bgColor === 'bg-orange-50' ? '#fff7ed' :
                                       theme.bgColor === 'bg-red-50' ? '#fef2f2' : '#f9fafb' }}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-2">
                                <span className="text-lg">{theme.icon || '📋'}</span>
                                <h4 className={`font-semibold ${theme.textColor || 'text-gray-900'}`}>
                                  {theme.displayName || result.opname_type?.replace(/_/g, ' ').toUpperCase() || 'Stock Opname'}
                                </h4>
                              </div>
                              
                              <div className="grid grid-cols-1 md:grid-cols-4 gap-2 text-sm">
                                <div>
                                  <span className="text-gray-700 font-semibold text-sm">No. Laporan:</span>
                                  <p className="font-medium text-gray-900 mt-1">{result.report_number || '-'}</p>
                                </div>
                                <div>
                                  <span className="text-gray-700 font-semibold text-sm">Tanggal:</span>
                                  <p className="font-medium text-gray-900 mt-1">{formatDate(result.opname_date || result.created_at)}</p>
                                </div>
                                <div>
                                  <span className="text-gray-700 font-semibold text-sm">Periode:</span>
                                  <p className="font-medium text-gray-900 mt-1">{result.periode || '-'}</p>
                                </div>
                                <div>
                                  <span className="text-gray-700 font-semibold text-sm">Status:</span>
                                  <div className="mt-1">
                                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800`}>
                                      Success
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              ) : (
                <div className="text-center text-gray-500 py-8">
                  <div className="mb-4">
                    <svg className="w-12 h-12 mx-auto text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <p>Belum ada hasil laporan</p>
                  <p className="text-sm mt-2">Hasil stock opname akan muncul di sini</p>
                </div>
              )
            ) : (
              filteredDrafts.length > 0 ? (
                <div className="space-y-3">
                  {filteredDrafts
                    .sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                    .map((draft: any, index: number) => {
                      const theme = draft.theme_config || {};
                      return (
                        <div 
                          key={index} 
                          className={`border rounded-lg p-4 hover:bg-gray-50 ${theme.borderColor || 'border-gray-300'}`}
                          style={{ backgroundColor: theme.bgColor === 'bg-green-50' ? '#f0fdf4' : 
                                       theme.bgColor === 'bg-emerald-50' ? '#ecfdf5' :
                                       theme.bgColor === 'bg-blue-50' ? '#eff6ff' :
                                       theme.bgColor === 'bg-orange-50' ? '#fff7ed' :
                                       theme.bgColor === 'bg-red-50' ? '#fef2f2' : '#f9fafb' }}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-2">
                                <span className="text-lg">{theme.icon || '📋'}</span>
                                <h4 className={`font-semibold ${theme.textColor || 'text-gray-900'}`}>
                                  {theme.displayName || draft.opname_type?.replace(/_/g, ' ').toUpperCase() || 'Stock Opname'}
                                </h4>
                              </div>
                              
                              <div className="grid grid-cols-1 md:grid-cols-4 gap-2 text-sm mb-3">
                                <div>
                                  <span className=" font-semibold text-gray-600">No. Laporan:</span>
                                  <p className="font-medium text-gray-900 mt-1">{draft.report_number || '-'}</p>
                                </div>
                                <div>
                                  <span className=" font-semibold text-gray-600">Tanggal:</span>
                                  <p className="font-medium text-gray-900 mt-1">{formatDate(draft.created_at)}</p>
                                </div>
                                <div>
                                  <span className=" font-semibold text-gray-600">Periode:</span>
                                  <p className="font-medium text-gray-900 mt-1">{draft.periode ? formatDateTime(draft.periode) : '-'}</p>
                                </div>
                                <div>
                                  <span className=" font-semibold text-gray-600">Status:</span>
                                  <div className="mt-1">
                                    <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-yellow-100 text-yellow-800">
                                      Draft
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {draft.note && (
                                <div className="text-sm font-semibold text-gray-600 mb-5">
                                  <span className="text-gray-500">Catatan:</span> {draft.note}
                                </div>
                              )}

                              <div className="flex gap-2">
                                <button
                                  onClick={() => {
                                    if (!loadingDraftId && !isEditingDraft) {
                                      setLoadingDraftId(draft.id);
                                      handleEditDraft(draft);
                                      setTimeout(() => setLoadingDraftId(null), 1000);
                                    }
                                  }}
                                  disabled={isEditingDraft || loadingDraftId === draft.id}
                                  className={`px-3 py-1 text-sm font-semibold rounded transition-colors ${
                                    isEditingDraft || loadingDraftId === draft.id
                                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                      : 'bg-blue-500 text-white hover:bg-blue-600 cursor-pointer'
                                  }`}
                                >
                                  {loadingDraftId === draft.id ? 'Loading...' : 
                                   isEditingDraft && editingDraftId === draft.id ? 'Sedang Diedit' : 'Edit'}
                                </button>
                                <button
                                  onClick={() => {
                                    if (!loadingDeleteId && !isEditingDraft) {
                                      if (window.confirm('Apakah Anda yakin ingin menghapus draft ini?')) {
                                        setLoadingDeleteId(draft.id);
                                        handleDeleteDraft(draft.id);
                                        setTimeout(() => setLoadingDeleteId(null), 1000);
                                      }
                                    }
                                  }}
                                  disabled={isEditingDraft || loadingDeleteId === draft.id}
                                  className={`px-3 py-1 text-sm font-semibold rounded transition-colors ${
                                    isEditingDraft || loadingDeleteId === draft.id
                                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                      : 'bg-red-500 text-white hover:bg-red-600 cursor-pointer'
                                  }`}
                                >
                                  {loadingDeleteId === draft.id ? 'Loading...' : 'Hapus'}
                                </button>
                              </div>
                              {editingDraftId === draft.id && (
                                <p className="mt-1 text-xs text-yellow-800">
                                  Draft ini sedang dalam mode edit. Tombol tidak dapat diklik.
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              ) : (
                <div className="text-center text-gray-500 py-8">
                  <div className="mb-4">
                    <svg className="w-12 h-12 mx-auto text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <p>Belum ada draft</p>
                  <p className="text-sm mt-2">Draft stock opname akan muncul di sini</p>
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SODraftResultModal;