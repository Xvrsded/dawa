"use client";

import React from "react";
import { useRouter } from "next/navigation";

interface SOSelectionModalProps {
  warnings: Array<{
    id: string;
    code: string;
    name: string;
    description: string;
    mode: string;
    date: string;
    today_date: string;
    is_tolerance: boolean;
    related_to?: string;
    url_code: string;
    user_id?: string;
    outlet_id?: string;
  }>;
  onSelect: (so: any) => void;
  onDismiss: () => void;
}

export default function SOSelectionModal({ warnings, onSelect, onDismiss }: SOSelectionModalProps) {
  const router = useRouter();

  const handleSelectSO = (warning: any) => {
    onSelect(warning);
    router.push(`/cashier/inventory/laporan/${warning.url_code}`);
  };

  return (
    <div className="fixed inset-0 z-[400] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onDismiss}
      />
      
      {/* Selection Modal */}
      <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-lg p-6 animate-fade-in max-h-[80vh] overflow-y-auto">
        {/* Header */}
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
              d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" 
            />
          </svg>
        </div>

        <h3 className="text-lg font-semibold text-gray-900 text-center mb-2">
          Pilih Stock Opname
        </h3>
        
        <p className="text-sm text-gray-600 text-center mb-6">
          Ada beberapa Stock Opname yang perlu dilaporkan hari ini. Pilih salah satu:
        </p>

        {/* SO Options */}
        <div className="space-y-3 mb-6">
          {warnings.map((warning) => (
            <div
              key={`${warning.id}-${warning.date}`}
              className="border border-gray-200 rounded-lg p-4 hover:border-orange-300 hover:bg-orange-50 transition-colors cursor-pointer"
              onClick={() => handleSelectSO(warning)}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <h4 className="font-semibold text-gray-900 text-sm">
                    {warning.name}
                  </h4>
                  {warning.description && (
                    <p className="text-xs text-gray-600 mt-1">
                      {warning.description}
                    </p>
                  )}
                  <div className="mt-2 space-y-1">
                    <p className="text-xs text-gray-500">
                      <span className="font-medium">Tanggal:</span>{" "}
                      {new Date(warning.date).toLocaleDateString('id-ID', {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric'
                      })}
                    </p>
                  </div>
                </div>
                <div className="ml-3 flex justify-center items-center">
                  <svg 
                    className="w-5 h-5 text-gray-400" 
                    fill="none" 
                    stroke="currentColor" 
                    viewBox="0 0 24 24"
                  >
                    <path 
                      strokeLinecap="round" 
                      strokeLinejoin="round" 
                      strokeWidth={2} 
                      d="M9 5l7 7-7 7" 
                    />
                  </svg>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3">
          <button
            onClick={onDismiss}
            className="flex-1 px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg font-semibold transition-colors cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
