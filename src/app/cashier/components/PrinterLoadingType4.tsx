"use client";

import React from "react";
import ModalBase from "./ModalBase";

export interface PrinterLoadingType4Props {
  status: "loading" | "success" | "failed";
  toggleMode: "activate" | "deactivate";
  show: boolean;
  onClose?: () => void;
  message: string;
}

export default function PrinterLoadingType4({
  status,
  toggleMode,
  show,
  onClose,
  message,
}: PrinterLoadingType4Props) {
  if (!show) return null;

  const renderIcon = () => {
    if (status === "loading") {
      return (
        <svg
          className="w-12 h-12 text-blue-600 animate-spin"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            cx="12"
            cy="12"
            r="9"
            stroke="currentColor"
            strokeWidth="2"
            opacity="0.25"
          />
          <path d="M12 3a9 9 0 010 18" stroke="currentColor" strokeWidth="2" />
        </svg>
      );
    } else if (status === "success") {
      return (
        <svg
          className="w-12 h-12 text-green-600"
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
      );
    } else {
      return (
        <svg
          className="w-12 h-12 text-red-600"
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
      );
    }
  };

  const colors =
    status === "success"
      ? { border: "border-green-500", text: "text-green-700" }
      : status === "failed"
      ? { border: "border-red-500", text: "text-red-700" }
      : { border: "border-blue-500", text: "text-blue-700" };

  return (
    <ModalBase show={show} zIndex={70} onBackdropClick={undefined}>
      <div
        className={`bg-white rounded-xl w-full p-6 shadow-2xl border-2 ${colors.border}`}
      >
        <div className="flex justify-center mb-4">{renderIcon()}</div>
        <div className="text-center mb-4">
          <p className={`text-base font-medium ${colors.text}`}>{message}</p>
        </div>
        {(status === "success" || status === "failed") && onClose && (
          <div className="mt-4 flex justify-center">
            <button
              onClick={onClose}
              className={`px-6 py-2 rounded-lg font-medium transition-colors ${
                status === "success"
                  ? "bg-green-600 text-white hover:bg-green-700"
                  : "bg-red-600 text-white hover:bg-red-700"
              }`}
            >
              Tutup
            </button>
          </div>
        )}
        {status !== "loading" && !onClose && (
          <p className="text-xs text-gray-500 text-center mt-4">
            Menutup dalam 2 detik...
          </p>
        )}
      </div>
    </ModalBase>
  );
}
