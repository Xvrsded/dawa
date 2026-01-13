"use client";

import React from "react";
import ModalBase from "./ModalBase";
import PrinterLoadingType1 from "./PrinterLoadingType1";
import PrinterLoadingType2 from "./PrinterLoadingType2";
import PrinterLoadingType3 from "./PrinterLoadingType3";
import PrinterLoadingType4 from "./PrinterLoadingType4";

export interface PrinterLoadingModalProps {
  type: 1 | 2 | 3 | 4;
  status: "loading" | "success" | "failed";
  toggleMode?: "activate" | "deactivate"; // untuk type 4
  show: boolean;
  onClose?: () => void;
}

const LOADING_MESSAGES: Record<
  number,
  Record<"loading" | "success" | "failed", string>
> = {
  1: {
    loading: "Menerapkan Setting Printer ke Pengaturan",
    success: "Sukses Menerapkan Setting Printer ke Pengaturan",
    failed: "Gagal Menerapkan Setting Printer ke Pengaturan",
  },
  2: {
    loading: "Reload Setting Printer, Menghubungkan Kembali",
    success: "Reload Sukses, Menerapkan Kembali Setting Printer ke Pengaturan",
    failed: "Gagal Menghubungkan Kembali Setting Printer ke Pengaturan",
  },
  3: {
    loading: "Koneksi Tiba-tiba Terputus, Mencoba Menghubungkan Kembali",
    success:
      "Reconnect Sukses, Menerapkan Kembali Setting Printer ke Pengaturan",
    failed: "Reconnect Gagal, Memutuskan Setting Printer dari Pengaturan",
  },
  4: {
    loading: "", // Will be set dynamically based on toggleMode
    success: "", // Will be set dynamically based on toggleMode
    failed: "", // Will be set dynamically based on toggleMode
  },
};

const TOGGLE_MESSAGES: Record<
  string,
  Record<"loading" | "success" | "failed", string>
> = {
  deactivate: {
    loading: "Menonaktifkan Setting Printer dari Pengaturan",
    success:
      "Menonaktifkan Settingan Sukses, Printer sudah tidak terhubung lagi ke Pengaturan",
    failed:
      "Menonaktifkan Settingan Gagal, Menghubungkan Kembali Settingan Printer dari Pengaturan",
  },
  activate: {
    loading: "Mengaktifkan Kembali Setting Printer Ke Pengaturan",
    success:
      "Mengaktifkan Settingan Sukses, Printer sudah Terhubung Kembali ke Pengaturan",
    failed: "Mengaktifkan Settingan Gagal, Settingan Kembali ke Mode Nonaktif",
  },
};

export default function PrinterLoadingModal({
  type,
  status,
  toggleMode,
  show,
  onClose,
}: PrinterLoadingModalProps) {
  if (!show) return null;

  // Resolve message
  const message =
    type === 4 && toggleMode
      ? TOGGLE_MESSAGES[toggleMode][status]
      : LOADING_MESSAGES[type][status];

  // Delegate to type-specific component
  if (type === 1) {
      return (
      <PrinterLoadingType1
        show={show}
        status={status}
        onClose={onClose}
        message={message}
      />
    );
  }
  if (type === 2) {
      return (
      <PrinterLoadingType2
        show={show}
        status={status}
        onClose={onClose}
        message={message}
      />
    );
  }
  if (type === 3) {
      return (
      <PrinterLoadingType3
        show={show}
        status={status}
        onClose={onClose}
        message={message}
      />
    );
  }
  // type 4 requires toggleMode
  return (
    <PrinterLoadingType4
      show={show}
      status={status}
      toggleMode={toggleMode || "activate"}
      onClose={onClose}
      message={message}
    />
  );
}
