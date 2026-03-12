"use client";

import React from "react";
import ModalBase from "./ModalBase";

export type PrintStage =
  | "preparing"
  | "connecting"
  | "formatting"
  | "sending"
  | "printing"
  | "complete"
  | "error";

interface PrintProgressModalProps {
  show: boolean;
  progress: number; // 0-100
  stage: PrintStage;
  error?: string;
  onCancel?: () => void;
}

const STAGE_INFO: Record<PrintStage, { label: string; percentage: number }> = {
  preparing: { label: "Menyiapkan...", percentage: 0 },
  connecting: { label: "Menghubungkan...", percentage: 25 },
  formatting: { label: "Memformat Struk...", percentage: 40 },
  sending: { label: "Mengirim Data...", percentage: 75 },
  printing: { label: "Mencetak...", percentage: 90 },
  complete: { label: "Selesai Mencetak", percentage: 100 },
  error: { label: "Gagal Mencetak", percentage: 100 },
};

export default function PrintProgressModal({
  show,
  progress,
  stage,
  error,
  onCancel,
}: PrintProgressModalProps) {
  if (!show) return null;

  const stageInfo = STAGE_INFO[stage];
  const displayProgress = progress > 0 ? progress : stageInfo.percentage;
  const isError = stage === "error";
  const isComplete = stage === "complete";
  const showError = isError && displayProgress >= 100;
  const showComplete = isComplete && displayProgress >= 100;
  const canCancel = !showComplete && !showError && onCancel;

  return (
    <ModalBase show={show} zIndex={500} onBackdropClick={undefined}>
      <div className="bg-white rounded-xl w-full p-6 shadow-2xl">
        {/* Progress Circle */}
        <div className="flex flex-col items-center mb-6">
          <div className="relative w-32 h-32 mb-4">
            {/* Background Circle */}
            <svg className="w-32 h-32 transform -rotate-90">
              <circle
                cx="64"
                cy="64"
                r="56"
                stroke="#E5E7EB"
                strokeWidth="8"
                fill="none"
              />
              {/* Progress Circle */}
              <circle
                cx="64"
                cy="64"
                r="56"
                stroke={
                  showError ? "#EF4444" : showComplete ? "#10B981" : "#3B82F6"
                }
                strokeWidth="8"
                fill="none"
                strokeDasharray={`${2 * Math.PI * 56}`}
                strokeDashoffset={`${
                  2 * Math.PI * 56 * (1 - displayProgress / 100)
                }`}
                strokeLinecap="round"
                className="transition-all duration-500 ease-out"
              />
            </svg>

            {/* Percentage or Icon */}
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
              ) : showComplete ? (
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
                  {Math.round(displayProgress)}%
                </div>
              )}
            </div>
          </div>

          {/* Stage Label */}
          <div className="text-center">
            <h3
              className={`text-xl font-semibold mb-2 ${
                showError
                  ? "text-red-600"
                  : showComplete
                  ? "text-green-600"
                  : "text-gray-900"
              }`}
            >
              {stageInfo.label}
            </h3>

            {/* Error Message */}
            {showError && error && (
              <p className="text-sm text-red-600 mt-2 max-w-xs">{error}</p>
            )}

            {/* Loading Animation */}
            {!showError && !showComplete && (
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

        {/* Progress Bar */}
        <div className="w-full bg-gray-200 rounded-full h-3 mb-6 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ease-out ${
              showError
                ? "bg-red-500"
                : showComplete
                ? "bg-green-500"
                : "bg-blue-600"
            }`}
            style={{ width: `${displayProgress}%` }}
          />
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3">
          {canCancel && (
            <button
              onClick={onCancel}
              className="flex-1 px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 font-medium transition-colors"
            >
              Batal
            </button>
          )}

          {showComplete && (
            <button
              onClick={onCancel}
              className="flex-1 px-4 py-2 rounded-lg bg-green-600 text-white hover:bg-green-700 font-medium transition-colors"
            >
              Tutup
            </button>
          )}

          {showError && (
            <button
              onClick={onCancel}
              className="flex-1 px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700 font-medium transition-colors"
            >
              Tutup
            </button>
          )}
        </div>
      </div>
    </ModalBase>
  );
}
