"use client";

import { useEffect, useState } from "react";

type IETab = "transaksi" | "tipe";

export default function IncomeExpensePage({
  initialTab = "transaksi",
  onTabChange,
}: {
  initialTab?: IETab;
  onTabChange?: (tab: IETab, title: string) => void;
}) {
  const [tab, setTab] = useState<IETab>(initialTab);

  useEffect(() => {
    const title = tab === "transaksi" ? "Transaksi" : "Tipe Transaksi";
    onTabChange?.(tab, title);
  }, [tab, onTabChange]);

  return (
    <div className="flex flex-col">
      {/* Tabs */}
      <div className="bg-white border-b border-[#e6eef7] mb-4">
        <div className="flex">
          {[
            { key: "transaksi", label: "Transaksi" },
            { key: "tipe", label: "Tipe Transaksi" },
          ].map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key as IETab)}
              className={`px-6 py-3 font-medium transition-colors ${
                tab === t.key
                  ? "bg-[#e9f6ff] text-[#1283e3] border-b-2 border-[#1283e3]"
                  : "text-[#7a8190] hover:text-[#1d2430] hover:bg-[#f8fafc]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === "transaksi" && (
        <div className="flex flex-col">
          <div className="text-xl font-semibold text-[#1d2430] mb-2">Transaksi</div>
          <div className="text-sm text-[#7a8190] mb-3">0 Transaksi</div>

          {/* Actions */}
          <div className="flex items-center gap-3 mb-4">
            <button className="h-10 px-4 rounded-md bg-[#f56565] text-white font-semibold">− Pengeluaran</button>
            <button className="h-10 px-4 rounded-md bg-[#39b54a] text-white font-semibold">+ Pendapatan</button>
            <button className="h-10 px-4 rounded-md bg-white border border-[#dfe7f3]">Export Excel</button>
          </div>

          {/* Filters */}
          <div className="flex items-center gap-3 mb-4">
            <button className="h-10 px-3 rounded-md bg-white border border-[#dfe7f3] flex items-center gap-2">
              <span>5 Baris</span>
              <span>▾</span>
            </button>
            <div className="h-10 w-64 flex items-center rounded-md border border-[#dfe7f3] bg-white">
              <div className="px-3 text-[#97a1b2]">🔍</div>
              <input placeholder="Cari" className="outline-none flex-1 h-full pr-3 text-sm" />
            </div>
            <button className="h-10 px-3 rounded-md bg-white border border-[#dfe7f3] flex items-center gap-2">
              <span>📅</span>
              <span>24 Sep 25 - 24 Sep 25 ▾</span>
            </button>
          </div>

          {/* Table placeholder */}
          <div className="rounded-xl border border-[#e6eef7] bg-white p-6 text-center text-[#7a8190]">
            No Data
          </div>
        </div>
      )}

      {tab === "tipe" && (
        <div className="flex flex-col">
          <div className="text-xl font-semibold text-[#1d2430] mb-2">Tipe Transaksi</div>
          <div className="text-sm text-[#7a8190] mb-3">0 Tipe</div>

          {/* Actions row */}
          <div className="flex items-center gap-3 mb-4">
            <button className="h-10 px-4 rounded-md bg-white text-[#1283e3] border border-[#dfe7f3] flex items-center gap-2">
              <span>⬆️</span>
              <span>Import</span>
            </button>
            <button className="h-10 px-4 rounded-md bg-[#1283e3] text-white font-semibold">+ Tambah</button>
          </div>

          {/* Filters */}
          <div className="flex items-center gap-3 mb-3">
            <button className="h-10 px-3 rounded-md bg-white border border-[#dfe7f3] flex items-center gap-2">
              <span>5 Baris</span>
              <span>▾</span>
            </button>
            <div className="ml-auto h-10 w-80 flex items-center rounded-md border border-[#dfe7f3] bg-white">
              <div className="px-3 text-[#97a1b2]">🔍</div>
              <input placeholder="Cari" className="outline-none flex-1 h-full pr-3 text-sm" />
            </div>
          </div>

          {/* Table */}
          <div className="rounded-xl border border-[#e6eef7] bg-white overflow-hidden">
            <div className="grid grid-cols-[1fr_200px_120px] px-4 py-3 text-[#1d2430] font-medium border-b border-[#eef2f7]">
              <div>Nama</div>
              <div>Tipe Transaksi</div>
              <div>Aksi</div>
            </div>
            <div className="p-8 text-center text-[#7a8190]">No Data</div>
          </div>

          {/* Pagination */}
          <div className="flex items-center gap-3 mt-4 text-[#1d2430]">
            <button className="px-2 py-1 rounded hover:bg-[#f1f5fb]">‹</button>
            <button className="px-2 py-1 rounded hover:bg-[#f1f5fb]">›</button>
            <div className="ml-2">Go to</div>
            <input className="w-14 h-9 border border-[#dfe7f3] rounded text-center" defaultValue={1} />
          </div>
        </div>
      )}
    </div>
  );
}


