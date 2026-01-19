"use client";

import React, { useEffect, useRef, useState } from "react";

type SaveStatus = "loading" | "success" | "error";

interface SaveTransactionProgressModalProps {
  show: boolean;
  status: SaveStatus;
  error?: string;
  mode?: "transaction" | "cancel";
  onClose?: () => void;
  onRetry?: () => void;
  onBackToPayment?: () => void;
}

export default function SaveTransactionProgressModal({
  show,
  status,
  error,
  mode = "transaction",
  onClose,
  onRetry,
  onBackToPayment,
}: SaveTransactionProgressModalProps) {
  if (!show) return null;

  const isError = status === "error";
  const isSuccess = status === "success";
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<any>(null);
  const timersRef = useRef<any[]>([]);
  const [isRetrying, setIsRetrying] = useState(false);

  // Reset isRetrying when status changes
  useEffect(() => {
    if (status === "error" || status === "success") {
      setIsRetrying(false);
    }
  }, [status]);

  useEffect(() => {
    const delayMs = 500;
    const clearAll = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current = [];
    };
    const scheduleTo = (target: number) => {
      const milestones = [25, 50, 75, 90, 100];
      const start = progress;
      const seq = milestones.filter((m) => m > start && m <= target);
      seq.forEach((m, idx) => {
        const id: any = setTimeout(() => setProgress(m), delayMs * (idx + 1));
        timersRef.current.push(id);
      });
    };
    clearAll();
    if (status === "loading") {
      setProgress(0);
      scheduleTo(75);
    }
    if (status === "success" || status === "error") {
      scheduleTo(100);
    }
    return () => {
      clearAll();
    };
  }, [status]);

  const showError = isError && progress >= 100;
  const showSuccess = isSuccess && progress >= 100;

  const title = showError
    ? mode === "cancel" 
      ? "Gagal Menyimpan Pembatalan..."
      : "Gagal Menyimpan Pembelian..."
    : showSuccess
    ? mode === "cancel"
      ? "Berhasil Menyimpan Pembatalan..."
      : "Berhasil Menyimpan Pembelian..."
    : mode === "cancel"
    ? "Menyimpan Proses Pembatalan..."
    : "Menyimpan Proses Pembelian...";

  return (
    <div className="fixed inset-0 flex items-center justify-center p-4" style={{ zIndex: 70 }}>
      {/* Backdrop seperti ModalBase */}
      <div
        className="absolute inset-0 bg-black/60"
        onClick={onClose}
      />

      {/* Content wrapper seperti ModalBase */}
      <div className="relative w-full max-w-md">
        <div className="bg-white rounded-xl w-full p-6 shadow-2xl">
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
                stroke={showError ? "#EF4444" : showSuccess ? "#10B981" : "#3B82F6"}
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
                <svg
                  className="w-12 h-12 text-red-500"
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
              ) : showSuccess ? (
                <svg
                  className="w-12 h-12 text-green-500"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              ) : (
                <div className="text-3xl font-bold text-gray-700">
                  {progress}%
                </div>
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
              {title}
            </h3>
            {showError && error && (
              <p className="text-sm text-red-600 mt-2 max-w-xs">{error}</p>
            )}
            {!showError && !showSuccess && (
              <div className="flex items-center justify-center gap-1 mt-2">
                <div
                  className="w-2 h-2 bg-blue-600 rounded-full animate-bounce"
                  style={{ animationDelay: "0ms" }}
                ></div>
                <div
                  className="w-2 h-2 bg-blue-600 rounded-full animate-bounce"
                  style={{ animationDelay: "150ms" }}
                ></div>
                <div
                  className="w-2 h-2 bg-blue-600 rounded-full animate-bounce"
                  style={{ animationDelay: "300ms" }}
                ></div>
              </div>
            )}
          </div>
        </div>

        <div className="w-full bg-gray-200 rounded-full h-3 mb-6 overflow-hidden">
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
          {(isError || isSuccess) && progress === 100 && (
            <>
              {isError && (
                <>
                  {onRetry && (
                    <button
                      onClick={() => {
                        setIsRetrying(true);
                        onRetry();
                      }}
                      disabled={isRetrying}
                      className={`flex-1 px-4 py-2 rounded-lg text-white font-medium transition-colors ${
                        isRetrying
                          ? "bg-gray-400 cursor-not-allowed"
                          : "bg-blue-600 hover:bg-blue-700 cursor-pointer"
                      }`}
                    >
                      {isRetrying ? "Mencoba..." : "Coba Lagi"}
                    </button>
                  )}
                  <button
                    onClick={mode === "cancel" ? onClose : (onBackToPayment || onClose)}
                    className="flex-1 px-4 py-2 rounded-lg text-white font-medium transition-colors bg-red-600 hover:bg-red-700 cursor-pointer"
                  >
                    {mode === "cancel" ? "Tutup" : "Tutup"}
                  </button>
                </>
              )}
              {isSuccess && onClose && (
                <button
                  onClick={onClose}
                  className="flex-1 px-4 py-2 rounded-lg text-white font-medium transition-colors bg-green-600 hover:bg-green-700"
                >
                  Tutup
                </button>
              )}
            </>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
