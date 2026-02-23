// Di taurh di sini Loading nya, oke

"use client";

import React, { useEffect, useRef, useState } from "react";
import ModalBase from "../ModalBase";

type DraftSaveStatus = "loading" | "success" | "error";

interface SaveDraftOpnameModalProps {
  show: boolean;
  status: DraftSaveStatus;
  jenis: string;
  error?: string;
  onClose?: () => void;
}

const SaveDraftOpnameModal: React.FC<SaveDraftOpnameModalProps> = ({
  show,
  status,
  jenis,
  error,
  onClose,
}) => {
  if (!show) return null;

  const isError = status === "error";
  const isSuccess = status === "success";
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<any>(null);
  const timersRef = useRef<any[]>([]);

  useEffect(() => {
    const delayMs = 400;

    const clearAll = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current = [];
    };

    clearAll();

    if (!show) {
      setProgress(0);
      return;
    }

    if (status === "loading") {
      // Mulai selalu dari 0 setiap kali proses simpan draft baru
      setProgress(0);
      const milestones = [30, 60, 90];
      milestones.forEach((m, idx) => {
        const id: any = setTimeout(() => setProgress(m), delayMs * (idx + 1));
        timersRef.current.push(id);
      });
    }

    if (status === "success" || status === "error") {
      // Pastikan selalu sampai ke 100% saat selesai (sukses/gagal)
      const id: any = setTimeout(() => setProgress(100), delayMs);
      timersRef.current.push(id);
    }

    return () => {
      clearAll();
    };
  }, [status, show]);

  const showError = isError && progress >= 100;
  const showSuccess = isSuccess && progress >= 100;

  const title = showError
    ? `Gagal Menyimpan Draft Stock Opname ${jenis}...`
    : showSuccess
    ? `Draft Stock Opname ${jenis} Berhasil Disimpan...`
    : `Menyimpan Draft Stock Opname ${jenis}...`;

  const description = showError
    ? error || "Terjadi kesalahan saat menyimpan draft."
    : showSuccess
    ? `Draft untuk ${jenis} sudah tersimpan di server.`
    : `Mohon tunggu, sistem sedang menyimpan draft untuk ${jenis}...`;

  return (
    <ModalBase show={show} zIndex={70} onBackdropClick={undefined}>
      <div className="bg-white rounded-xl w-full max-w-md p-6 shadow-2xl">
        <div className="flex flex-col items-center mb-6">
          <div className="relative w-32 h-32 mb-4">
            <svg className="w-32 h-32 transform -rotate-90">
              <circle
                cx="64"
                cy="64"
                r="56"
                stroke="#E5E7EB"
                strokeWidth="8"
                fill="none"
              />
              <circle
                cx="64"
                cy="64"
                r="56"
                stroke={
                  showError ? "#EF4444" : showSuccess ? "#10B981" : "#3B82F6"
                }
                strokeWidth="8"
                fill="none"
                strokeDasharray={`${2 * Math.PI * 56}`}
                strokeDashoffset={`${2 * Math.PI * 56 * (1 - progress / 100)}`}
                strokeLinecap="round"
                className="transition-all duration-500 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              {showError ? (
                <span className="text-4xl font-semibold text-red-500">!</span>
              ) : showSuccess ? (
                <span className="text-4xl font-semibold text-green-500">✓</span>
              ) : (
                <span className="text-2xl font-bold text-gray-700">
                  {progress}%
                </span>
              )}
            </div>
          </div>

          <div className="text-center">
            <h3
              className={`text-xl font-semibold mb-2 ${
                showError
                  ? "text-red-600"
                  : showSuccess
                  ? "text-green-600"
                  : "text-gray-900"
              }`}
            >
              <span className="inline-flex items-center justify-center gap-2">
                <span
                  className={`inline-flex items-center justify-center w-6 h-6 rounded-full border text-sm font-extrabold ${
                    showError
                      ? "border-red-200 bg-red-50 text-red-600"
                      : showSuccess
                      ? "border-amber-200 bg-amber-50 text-amber-700"
                      : "border-gray-200 bg-gray-50 text-gray-700"
                  }`}
                  aria-hidden="true"
                >
                  !
                </span>
                <span>{title}</span>
              </span>
            </h3>
            <p className="text-sm text-gray-700 mt-1 mx-auto max-w-sm text-center whitespace-pre-line">
              {description}
            </p>
          </div>
        </div>

        <div className="w-full bg-gray-200 rounded-full h-3 mb-4 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ease-out ${
              showError
                ? "bg-red-500"
                : showSuccess
                ? "bg-green-500"
                : "bg-blue-600"
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="flex gap-3">
          {(showError || showSuccess) && (
            <button
              onClick={onClose}
              className={`flex-1 px-4 py-2 rounded-lg text-white font-medium transition-colors ${
                showError
                  ? "bg-red-600 hover:bg-red-700"
                  : "bg-green-600 hover:bg-green-700"
              }`}
            >
              Tutup
            </button>
          )}
        </div>
      </div>
    </ModalBase>
  );
};

export default SaveDraftOpnameModal;