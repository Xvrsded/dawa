"use client";

import React from "react";
import ModalBase from "./ModalBase";

interface SuratJalanSuccessModalProps {
  show: boolean;
  outletName?: string | null;
  warehouseSaleId?: string | null;
  onClose: () => void;
}

export default function SuratJalanSuccessModal({
  show,
  outletName,
  warehouseSaleId,
  onClose,
}: SuratJalanSuccessModalProps) {
  const outlet = outletName || "Outlet";

  return (
    <ModalBase show={show} zIndex={70} onBackdropClick={onClose}>
      <div className="bg-white rounded-xl w-full p-6 shadow-2xl">
        <div className="flex justify-center mb-4">
          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center">
            <svg
              className="w-8 h-8 text-emerald-600"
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
          </div>
        </div>

        <div className="text-center mb-5">
          <h2 className="text-lg font-semibold text-gray-900 mb-1">
            Surat Jalan Berhasil Dibuat
          </h2>
        </div>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-1"
          >
            Tutup
          </button>
        </div>
      </div>
    </ModalBase>
  );
}
