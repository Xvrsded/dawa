"use client";

import React, { useState } from "react";
import { useSOWarning } from "../../SOWarningContext";
import { useRouter } from "next/navigation";
import SOSelectionModal from "./SOSelectionModal";

export default function WarningReportSO() {
  const { warnings, isVisible, dismissWarning, isLoading } = useSOWarning();
  const router = useRouter();
  const [showSelection, setShowSelection] = useState(false);

  if (!isVisible || warnings.length === 0) {
    return null;
  }

  const handleYes = () => {
    if (warnings.length === 1) {
      // Single warning - redirect directly
      const warning = warnings[0];
      dismissWarning(); // Tutup warning box sebelum navigasi
      router.push(`/cashier/inventory/laporan/${warning.url_code}`);
    } else {
      // Multiple warnings - show selection modal
      setShowSelection(true);
    }
  };

  const handleNo = () => {
    dismissWarning();
  };

  const handleSelectSO = (so: any) => {
    setShowSelection(false);
    dismissWarning(); // Tutup warning box setelah memilih SO
    // Navigation is handled in SOSelectionModal
  };

  return (
    <>
      {/* Main Warning Modal */}
      <div className="fixed inset-0 z-[400] flex items-center justify-center p-4">
        {/* Backdrop */}
        <div 
          className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          onClick={handleNo}
        />
        
        {/* Warning Card */}
        <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-md p-6 animate-fade-in">
          {/* Warning Icon */}
          <div className="flex items-center justify-center w-12 h-12 bg-orange-100 rounded-full mx-auto mb-4">
            <svg 
              className="w-6 h-6 text-orange-600" 
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
            >
              <path 
                strokeLinecap="round" 
                strokeLinejoin="round" 
                strokeWidth={2} 
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" 
              />
            </svg>
          </div>

          {/* Title */}
          <h3 className="text-lg font-semibold text-gray-900 text-center mb-2">
            Peringatan Stock Opname
          </h3>

          {/* Message */}
          <div className="space-y-2 mb-6">
            {warnings.length === 1 ? (
              <div className="text-center">
                <p className="text-sm text-gray-700">
                  Hari ini adalah waktu Laporan Stock Opname{" "}
                  <span className="font-semibold text-orange-600">{warnings[0].name}</span>
                  {warnings[0].is_tolerance && (
                    <span className="text-xs text-gray-500 block mt-1">
                      (Toleransi hingga {new Date(warnings[0].today_date).toLocaleDateString('id-ID', {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric'
                      })})
                    </span>
                  )}
                </p>
                <p className="text-sm text-gray-600 font-semibold mt-1">
                  Segera Laporan sebelum Waktu nya habis
                </p>
              </div>
            ) : (
              <div className="text-center">
                <p className="text-sm text-gray-700">
                  Ada <span className="font-semibold text-orange-600">{warnings.length}</span> Stock Opname yang perlu dilaporkan hari ini:
                </p>
                <ul className="text-xs text-gray-600 mt-2 space-y-1">
                  {warnings.map((warning, index) => (
                    <li key={`${warning.id}-${warning.date}`} className="flex items-center justify-center">
                      <span className="w-2 h-2 bg-orange-400 rounded-full mr-2"></span>
                      {warning.name}
                      {warning.is_tolerance && (
                        <span className="text-xs text-gray-500 ml-1">
                          (Toleransi)
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                <p className="text-sm text-gray-600 font-semibold mt-2">
                  Segera Laporan sebelum Waktu nya habis
                </p>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3">
            <button
              onClick={handleNo}
              className="flex-1 px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg font-semibold transition-colors cursor-pointer"
            >
              Tutup
            </button>
            <button
              onClick={handleYes}
              className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-semibold transition-colors cursor-pointer"
            >
              {warnings.length === 1 ? "Ya" : "Pilih SO"}
            </button>
          </div>

          {/* Loading State */}
          {isLoading && (
            <div className="absolute inset-0 bg-white/80 rounded-xl flex items-center justify-center">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-orange-600"></div>
            </div>
          )}
        </div>
      </div>

      {/* Selection Modal for Multiple Warnings */}
      {showSelection && (
        <SOSelectionModal
          warnings={warnings}
          onSelect={handleSelectSO}
          onDismiss={() => setShowSelection(false)}
        />
      )}
    </>
  );
}