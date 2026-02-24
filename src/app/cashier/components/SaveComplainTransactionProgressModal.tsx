"use client";

import React from "react";

type Status = "loading" | "success" | "error";

interface Props {
  show: boolean;
  status: Status;
  title?: string;
  message?: string;
  error?: string;
  onClose?: () => void;
}

export default function SaveComplainTransactionProgressModal({
  show,
  status,
  title = "Mengirim Laporan Complain",
  message,
  error,
  onClose,
}: Props) {
  if (!show) return null;

  return (
    <div className="fixed inset-0 z-[400] flex items-center justify-center bg-black/50 p-4 transition-opacity">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-5">
        <div className="flex items-start gap-3">
          <div>
            {status === "loading" && (
              <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mt-1" />
            )}
            {status === "success" && (
              <div className="w-6 h-6 rounded-full bg-green-500 mt-1" />
            )}
            {status === "error" && (
              <div className="w-6 h-6 rounded-full bg-red-500 mt-1" />
            )}
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
            <div className="mt-2 text-sm text-gray-700">
              {status === "loading" && (message || "Mohon tunggu sebentar...")}
              {status === "success" && (
                <span>Complain Berhasil, Silakan Tunggu Hingga Pihak Pengirim Merespon</span>
              )}
              {status === "error" && <span>Mengirim Complain Gagal, Coba Lagi</span>}
            </div>
          </div>
        </div>
        {status !== "loading" && (
          <div className="mt-5 text-right">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700"
            >
              Tutup
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
