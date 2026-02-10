"use client";

import { useState } from "react";

type VoucherTab = "diskon" | "kupon" | "pos";

export default function VoucherDiscountPage() {
  const [tab, setTab] = useState<VoucherTab>("diskon");

  return (
    <div>
      {/* Tabs */}
      <div className="bg-white border-b border-[#e6eef7] mb-6">
        <div className="flex">
          {(
            [
              { key: "diskon", label: "Diskon Penjualan" },
              { key: "kupon", label: "Kupon Diskon" },
              { key: "pos", label: "Promosi (POS)" },
            ] as Array<{ key: VoucherTab; label: string }>
          ).map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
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

      {tab === "diskon" && <DiscountList />}
      {tab === "kupon" && <CouponList />}
      {tab === "pos" && <PosPromoList />}
    </div>
  );
}

function DiscountList() {
  return (
    <div className="bg-white rounded-lg border border-[#e6eef7] overflow-hidden">
      <div className="p-6 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-[#1d2430]">Daftar Diskon Penjualan</h2>
          <p className="text-sm text-[#7a8190]">0 Items</p>
        </div>
        <button className="px-4 py-2 rounded-lg bg-[#1283e3] text-white font-medium">+ Tambah</button>
      </div>

      <div className="px-6 pb-4">
        <select className="px-3 py-2 border border-[#e6eef7] rounded-lg">
          <option>10 Baris</option>
          <option>25 Baris</option>
          <option>50 Baris</option>
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-[#f8fafc] border-y border-[#e6eef7]">
            <tr>
              {(["Min. Order", "Diskon", "Mulai", "Kadaluwarsa"]).map((h) => (
                <th key={h} className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={4} className="px-4 py-12 text-center text-[#7a8190]">No Data</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-center gap-3 py-4 text-sm text-[#7a8190]">
        <button>‹</button>
        <button className="px-3 py-1 bg-[#1283e3] text-white rounded">1</button>
        <button>›</button>
        <span className="ml-2">Go to</span>
        <input type="number" defaultValue={1} className="w-16 px-2 py-1 border border-[#e6eef7] rounded text-center" />
      </div>
    </div>
  );
}

function CouponList() {
  return (
    <div className="bg-white rounded-lg border border-[#e6eef7] overflow-hidden">
      <div className="p-6 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-[#1d2430]">Daftar Kupon Diskon</h2>
          <p className="text-sm text-[#7a8190]">0 Item</p>
        </div>
        <button className="px-4 py-2 rounded-lg bg-[#1283e3] text-white font-medium">+ Tambah</button>
      </div>

      <div className="px-6 pb-4">
        <select className="px-3 py-2 border border-[#e6eef7] rounded-lg">
          <option>10 Baris</option>
          <option>25 Baris</option>
          <option>50 Baris</option>
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-[#f8fafc] border-y border-[#e6eef7]">
            <tr>
              {(["Kode", "Judul", "Diskon", "Mulai", "Berakhir", "Kadaluwarsa", "Penggunaan"]).map((h) => (
                <th key={h} className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">
                  {h} <span className="text-[#9aa5b1]">↕️</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={7} className="px-4 py-12 text-center text-[#7a8190]">No Data</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-center gap-3 py-4 text-sm text-[#7a8190]">
        <button>‹</button>
        <button className="px-3 py-1 bg-[#1283e3] text-white rounded">1</button>
        <button>›</button>
        <span className="ml-2">Go to</span>
        <input type="number" defaultValue={1} className="w-16 px-2 py-1 border border-[#e6eef7] rounded text-center" />
      </div>
    </div>
  );
}

function PosPromoList() {
  return (
    <div className="bg-white rounded-lg border border-[#e6eef7] p-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between mb-4">
        <div className="flex flex-1 items-center gap-3">
          <select className="px-3 py-2 border border-[#e6eef7] rounded-lg min-w-[160px]">
            <option>Tipe Promosi</option>
          </select>
          <select className="px-3 py-2 border border-[#e6eef7] rounded-lg min-w-[160px]">
            <option>Judul</option>
          </select>
          <div className="relative flex-1">
            <input
              placeholder="Cari"
              className="w-full pl-10 pr-4 py-2 border border-[#e6eef7] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3]"
            />
            <span className="absolute left-3 top-1/2 -translate-y-1/2">🔍</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button className="px-4 py-2 rounded-lg bg-[#1283e3] text-white font-medium">⬇ Salin Diskon</button>
          <button className="px-4 py-2 rounded-lg bg-[#32c455] text-white font-medium">+ Tambah</button>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-[#edf0f6] bg-[#f7f8fb] h-72 flex items-center justify-center">
        <div className="text-[#9aa5b1]">Belum ada promosi</div>
      </div>
    </div>
  );
}


