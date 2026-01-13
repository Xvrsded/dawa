"use client";

import React, { useEffect, useRef, useState } from "react";
import ModalBase from "./ModalBase";

type SaveStatus = "loading" | "success" | "error";

interface SaveCashProgressModalProps {
  show: boolean;
  status: SaveStatus;
  jenis: string; // "masuk" | "keluar"
  error?: string;
  onClose?: () => void;
}

export default function SaveCashProgressModal({
  show,
  status,
  jenis,
  error,
  onClose,
}: SaveCashProgressModalProps) {
  if (!show) return null;

  const isError = status === "error";
  const isSuccess = status === "success";
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<any>(null);

  useEffect(() => {
    const delayMs = 500;
    // reset timer for repeatable flow
    if (timerRef.current) clearTimeout(timerRef.current);
    if (status === "loading") {
      setProgress(0);
      const steps = [25, 50, 75];
      let i = 0;
      const run = () => {
        if (i < steps.length) {
          setProgress(steps[i]);
          i += 1;
          timerRef.current = setTimeout(run, delayMs);
        }
      };
      timerRef.current = setTimeout(run, delayMs);
    }
    if (status === "success") {
      if (timerRef.current) clearTimeout(timerRef.current);
      // smooth final step to 100
      if (progress < 100) {
        timerRef.current = setTimeout(() => setProgress(100), delayMs);
      } else {
        setProgress(100);
      }
    }
    if (status === "error") {
      if (timerRef.current) clearTimeout(timerRef.current);
      setProgress(0);
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [status]);

  const title = isError
    ? `Gagal Menyimpan Laporan Kas ${jenis}...`
    : isSuccess
    ? `Berhasil Menyimpan Laporan Stock Opname ${jenis}...`
    : `Menyimpan Laporan Kas ${jenis}...`;

  return (
    <ModalBase show={show} zIndex={60} onBackdropClick={undefined}>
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
                stroke={isError ? "#EF4444" : isSuccess ? "#10B981" : "#3B82F6"}
                strokeWidth="8"
                fill="none"
                strokeDasharray={`${2 * Math.PI * 56}`}
                strokeDashoffset={`${2 * Math.PI * 56 * (1 - progress / 100)}`}
                strokeLinecap="round"
                className="transition-all duration-500 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              {isError ? (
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
              ) : isSuccess ? (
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
                isError
                  ? "text-red-600"
                  : isSuccess
                  ? "text-green-600"
                  : "text-gray-900"
              }`}
            >
              {title}
            </h3>
            {isError && error && (
              <p className="text-sm text-red-600 mt-2 max-w-xs">{error}</p>
            )}
            {!isError && !isSuccess && (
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
              isError
                ? "bg-red-500"
                : isSuccess
                ? "bg-green-500"
                : "bg-blue-600"
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="flex gap-3">
          {(isError || isSuccess) && (
            <button
              onClick={onClose}
              className={`flex-1 px-4 py-2 rounded-lg text-white font-medium transition-colors ${
                isError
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
}
