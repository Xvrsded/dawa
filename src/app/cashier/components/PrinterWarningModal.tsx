"use client";

import React, { useState, useEffect } from "react";

interface PrinterWarningModalProps {
  isOpen: boolean;
  onGoToSettings: () => void;
  onDismiss: () => void;
}

export default function PrinterWarningModal({
  isOpen,
  onGoToSettings,
  onDismiss,
}: PrinterWarningModalProps) {
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  if (!isOpen || !isClient) return null;

  return (
    <div className="fixed inset-0 z-9999 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-lg w-full max-w-md p-6 shadow-xl">
        <div className="flex items-center justify-center text-center space-x-3 mb-4">
          <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
            <svg
              className="w-6 h-6 text-red-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>
          <h3 className="text-lg font-bold text-gray-900">
            Printer Belum Terkoneksi
          </h3>
        </div>
        <p className="text-gray-700 text-center mb-6">
          Printer Anda belum terkoneksikan dengan Printer, segera Hubungkan
          ke Printer di Pengaturan
        </p>
        <div className="flex space-x-3">
          <button
            onClick={onGoToSettings}
            className="flex-1 bg-blue-600 text-white font-semibold py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
          >
            Iya, Setuju
          </button>
          <button
            onClick={onDismiss}
            className="flex-1 bg-gray-200 text-gray-800 font-semibold py-2 px-4 rounded-lg hover:bg-gray-300 transition-colors cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}