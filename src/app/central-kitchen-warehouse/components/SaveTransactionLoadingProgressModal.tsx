"use client";

import React from "react";
import ModalBase from "./ModalBase";

interface Props {
  show: boolean;
  message?: string;
  onRetry?: () => void;
  onClose?: () => void;
}

export default function SaveTransactionLoadingProgressModal({
  show,
  message,
  onRetry,
  onClose,
}: Props) {
  if (!show) return null;

  return (
    <ModalBase show={show} zIndex={80} onBackdropClick={undefined}>
      <div className="bg-white rounded-xl w-full p-6 shadow-2xl max-w-md mx-auto">
        <div className="flex flex-col items-center mb-6">
          <div className="w-20 h-20 mb-4 flex items-center justify-center rounded-full bg-red-50">
            <svg
              className="w-10 h-10 text-red-600"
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
          </div>

          <div className="text-center">
            <h3 className="text-xl font-semibold mb-2 text-red-600">
              Transaksi Gagal di kirim, Coba lagi!
            </h3>
            {message && (
              <p className="text-sm text-red-600 mt-2 max-w-xs">{message}</p>
            )}
          </div>
        </div>

        <div className="flex gap-3">
          <button
            onClick={onRetry}
            className="flex-1 px-4 py-2 rounded-lg text-white font-medium bg-blue-600 hover:bg-blue-700"
          >
            Coba lagi
          </button>
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 rounded-lg text-gray-700 font-medium bg-gray-200 hover:bg-gray-300"
          >
            Tutup
          </button>
        </div>
      </div>
    </ModalBase>
  );
}
