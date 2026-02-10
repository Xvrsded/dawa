"use client";

import { useEffect, useState } from "react";

type SalesTabKey = "butuh" | "selesai" | "pengembalian" | "dibatalkan";

export default function SalesPage({
  initialTab = "butuh",
  onTabChange,
}: {
  initialTab?: SalesTabKey;
  onTabChange?: (tab: SalesTabKey, title: string) => void;
}) {
  const [active, setActive] = useState<SalesTabKey>(initialTab);

  const tabs: Array<{ key: SalesTabKey; label: string }> = [
    { key: "butuh", label: "Butuh Diproses" },
    { key: "selesai", label: "Selesai" },
    { key: "pengembalian", label: "Pengembalian" },
    { key: "dibatalkan", label: "Dibatalkan" },
  ];

  useEffect(() => {
    const titleMap: Record<SalesTabKey, string> = {
      butuh: "Pesanan Butuh Diproses",
      selesai: "Pesanan Selesai",
      pengembalian: "Pengembalian",
      dibatalkan: "Pesanan Dibatalkan",
    };
    onTabChange?.(active, titleMap[active]);
  }, [active, onTabChange]);

  return (
    <div className="flex flex-col">
      {/* Top tabs */}
      <div className="bg-white border-b border-[#e6eef7] mb-4">
        <div className="flex">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setActive(t.key)}
              className={`px-6 py-3 font-medium transition-colors ${
                active === t.key
                  ? "bg-[#e9f6ff] text-[#1283e3] border-b-2 border-[#1283e3]"
                  : "text-[#7a8190] hover:text-[#1d2430] hover:bg-[#f8fafc]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Header */}
      <div className="text-xl font-semibold text-[#1d2430] mb-2">
        {active === "butuh" && "Pesanan butuh diproses"}
        {active === "selesai" && "Pesanan selesai"}
        {active === "pengembalian" && "Pengembalian"}
        {active === "dibatalkan" && "Pesanan dibatalkan"}
      </div>
      <div className="text-sm text-[#7a8190] mb-3">0 Pesanan</div>

      {/* Toolbar */}
      <div className="flex items-center gap-3 mb-4">
        <button className="h-10 px-3 rounded-md bg-white border border-[#dfe7f3] flex items-center gap-2 text-[#1d2430]">
          <span>Status order</span>
          <span>▾</span>
        </button>
        <button className="h-10 px-3 rounded-md bg-white border border-[#dfe7f3] flex items-center gap-2">
          <span>←</span>
          <span>All Time ▾</span>
          <span>→</span>
        </button>
        <div className="ml-auto flex items-center gap-3">
          <button className="h-10 px-4 rounded-md bg-white border border-[#dfe7f3]">Perbarui Status (CSV)</button>
          <button className="h-10 px-4 rounded-md bg-[#1283e3] text-white font-semibold">+ Tambah</button>
          <div className="h-10 w-64 flex items-center rounded-md border border-[#dfe7f3] bg-white">
            <div className="px-3 text-[#97a1b2]">🔍</div>
            <input placeholder="Cari Pesanan" className="outline-none flex-1 h-full pr-3 text-sm" />
          </div>
        </div>
      </div>

      {/* Empty state */}
      <div className="rounded-xl border border-[#e6eef7] bg-white p-10 text-center text-[#1d2430]">
        <div className="mx-auto mb-6 w-40 h-40 rounded-full bg-[#eef5ff] flex items-center justify-center text-5xl text-[#1283e3]">🛒</div>
        <div className="max-w-2xl mx-auto text-lg leading-relaxed">
          Belum ada penjualan yang butuh di proses. Pemesanan produk oleh outlet-outletmu akan muncul di sini
        </div>
      </div>
    </div>
  );
}


