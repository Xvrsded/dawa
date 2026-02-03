"use client";

import { useState } from "react";

type SpecialTab = "special" | "collection" | "lookbook";

export default function SpecialTypePage() {
  const [tab, setTab] = useState<SpecialTab>("special");

  return (
    <div>
      {/* Tabs */}
      <div className="bg-white border-b border-[#e6eef7] mb-6">
        <div className="flex">
          {(
            [
              { key: "special", label: "Tipe Special" },
              { key: "collection", label: "Koleksi" },
              { key: "lookbook", label: "Look Book" },
            ] as Array<{ key: SpecialTab; label: string }>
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

      {tab === "special" && <SpecialList />}
      {tab === "collection" && <CollectionList />}
      {tab === "lookbook" && <LookbookList />}
    </div>
  );
}

function SpecialList() {
  const [menu, setMenu] = useState<
    "unggulan" | "rilis" | "sale" | "populer" | "habis" | "preorder" | "bahan"
  >("unggulan");

  const menus = [
    { key: "unggulan", label: "Unggulan", icon: "💡" },
    { key: "rilis", label: "Rilis Terbaru", icon: "⚙️" },
    { key: "sale", label: "Sale", icon: "🏷️" },
    { key: "populer", label: "Populer", icon: "🖼️" },
    { key: "habis", label: "Habis Stok", icon: "🚫" },
    { key: "preorder", label: "Pre-order", icon: "📅" },
    { key: "bahan", label: "Bahan Mentah", icon: "💧", locked: true },
  ] as Array<{ key: string; label: string; icon: string; locked?: boolean }>;

  const titleMap: Record<string, { title: string; subtitle: string }> = {
    unggulan: { title: "Daftar Produk Unggulan", subtitle: "0 Produk Unggulan" },
    rilis: { title: "Rilis Terbaru", subtitle: "0 Produk" },
    sale: { title: "Sale", subtitle: "0 Produk" },
    populer: { title: "Populer", subtitle: "0 Produk" },
    habis: { title: "Habis Stok", subtitle: "0 Produk" },
    preorder: { title: "Pre-order", subtitle: "0 Produk" },
    bahan: { title: "Bahan Mentah", subtitle: "Terkunci" },
  };

  const header = titleMap[menu];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4">
      {/* Left menu */}
      <div className="bg-white rounded-lg border border-[#e6eef7]">
        <div className="px-4 py-3 border-b border-[#e6eef7] font-semibold">Menu</div>
        <div className="p-2">
          {menus.map((m) => (
            <button
              key={m.key}
              onClick={() => !m.locked && setMenu(m.key as any)}
              className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-left mb-1 transition-colors ${
                m.locked
                  ? "text-[#9aa5b1] cursor-not-allowed bg-[#f8fafc]"
                  : menu === m.key
                  ? "bg-[#e9f6ff] text-[#1283e3]"
                  : "text-[#1d2430] hover:bg-[#f8fafc]"
              }`}
            >
              <span>{m.icon}</span>
              <span className="flex-1">{m.label}</span>
              {m.locked && <span>🔒</span>}
            </button>
          ))}
        </div>
      </div>

      {/* Main */}
      <div className="bg-white rounded-lg border border-[#e6eef7]">
        <div className="p-6 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-[#1d2430]">{header.title}</h2>
            <p className="text-sm text-[#7a8190]">{header.subtitle}</p>
          </div>
          <div className="flex items-center gap-3">
            <button className="px-4 py-2 rounded-lg bg-[#1283e3] text-white font-medium">+ Tambah</button>
            <div className="relative">
              <input
                placeholder="Cari produk"
                className="pl-10 pr-4 py-2 border border-[#e6eef7] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3]"
              />
              <span className="absolute left-3 top-1/2 -translate-y-1/2">🔍</span>
            </div>
          </div>
        </div>
        <div className="px-6 pb-4">
          <select className="px-3 py-2 border border-[#e6eef7] rounded-lg">
            <option>5 Baris</option>
            <option>10 Baris</option>
            <option>25 Baris</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-[#f8fafc] border-b border-[#e6eef7]">
              <tr>
                {["Nama", "SKU", "Grup", "Aksi"].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">
                    {h} <span className="text-[#9aa5b1]">↕️</span>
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
          <button>◀</button>
          <button className="px-3 py-1 bg-[#1283e3] text-white rounded">1</button>
          <button>▶</button>
          <span className="ml-2">Go to</span>
          <input type="number" defaultValue={1} className="w-16 px-2 py-1 border border-[#e6eef7] rounded text-center" />
        </div>
      </div>
    </div>
  );
}

function CollectionList() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Tambah Koleksi */}
      <div className="bg-white rounded-lg border border-[#e6eef7]">
        <div className="px-6 py-4 border-b border-[#e6eef7]">
          <h3 className="text-lg font-semibold text-[#1d2430]">Tambah Koleksi</h3>
        </div>
        <div className="p-6">
          <div className="flex items-center justify-end mb-6">
            <button
              className="px-4 py-2 rounded-lg bg-[#edf2f7] text-[#9aa5b1] font-medium cursor-not-allowed"
              disabled
            >
              ✓ Simpan
            </button>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1d2430] mb-2">
              Nama Koleksi <span className="text-[#ff5f57]">*</span>
            </label>
            <input
              type="text"
              className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3]"
              placeholder=""
            />
            <p className="text-xs text-[#9aa5b1] mt-2">
              Nama koleksi produk, e.g. Koleksi Hari Raya, dll
            </p>
          </div>
        </div>
      </div>

      {/* Daftar Koleksi */}
      <div className="bg-white rounded-lg border border-[#e6eef7]">
        <div className="px-6 py-4 border-b border-[#e6eef7]">
          <h3 className="text-lg font-semibold text-[#1d2430]">Daftar Koleksi</h3>
        </div>
        <div className="p-6 text-[#7a8190]">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#f8fafc] border-b border-[#e6eef7]">
                <tr>
                  {['Nama', 'Jumlah Produk', 'Status', 'Aksi'].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">
                      {h} <span className="text-[#9aa5b1]">↕️</span>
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
        </div>
      </div>
    </div>
  );
}

function LookbookList() {
  const [menu, setMenu] = useState<'lookbook' | 'group'>('lookbook');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4">
      {/* Left menu */}
      <div className="bg-white rounded-lg border border-[#e6eef7]">
        <div className="px-4 py-3 border-b border-[#e6eef7] font-semibold">Menu</div>
        <div className="p-2">
          {[
            { key: 'lookbook', label: 'Look Book' },
            { key: 'group', label: 'Grup Look Book' },
          ].map((m) => (
            <button
              key={m.key}
              onClick={() => setMenu(m.key as any)}
              className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-left mb-1 transition-colors ${
                menu === m.key ? 'bg-[#e9f6ff] text-[#1283e3]' : 'text-[#1d2430] hover:bg-[#f8fafc]'
              }`}
            >
              <span className="flex-1">{m.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main content */}
      {menu === 'lookbook' && (
        <div className="bg-white rounded-lg border border-[#e6eef7]">
          <div className="p-6 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold text-[#1d2430]">Daftar Lookbook</h2>
              <p className="text-sm text-[#7a8190]">0 Look Book</p>
            </div>
            <div className="flex items-center gap-3">
              <button className="px-4 py-2 rounded-lg bg-[#1283e3] text-white font-medium">+ Tambah</button>
              <div className="relative">
                <input
                  placeholder="Cari"
                  className="pl-10 pr-4 py-2 border border-[#e6eef7] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3]"
                />
                <span className="absolute left-3 top-1/2 -translate-y-1/2">🔍</span>
              </div>
            </div>
          </div>
          <div className="px-6 pb-4 flex items-center">
            <select className="px-3 py-2 border border-[#e6eef7] rounded-lg">
              <option>10 Baris</option>
              <option>25 Baris</option>
              <option>50 Baris</option>
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#f8fafc] border-b border-[#e6eef7]">
                <tr>
                  {['Nama', 'Grup', 'Status'].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">
                      {h} <span className="text-[#9aa5b1]">↕️</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td colSpan={3} className="px-4 py-12 text-center text-[#7a8190]">No Data</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-center gap-3 py-4 text-sm text-[#7a8190]">
            <button>◀</button>
            <button className="px-3 py-1 bg-[#1283e3] text-white rounded">1</button>
            <button>▶</button>
            <span className="ml-2">Go to</span>
            <input type="number" defaultValue={1} className="w-16 px-2 py-1 border border-[#e6eef7] rounded text-center" />
          </div>
        </div>
      )}

      {menu === 'group' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Tambah Lookbook */}
          <div className="bg-white rounded-lg border border-[#e6eef7]">
            <div className="px-6 py-4 border-b border-[#e6eef7]">
              <h3 className="text-lg font-semibold text-[#1d2430]">Tambah Lookbook</h3>
            </div>
            <div className="p-6">
              <div className="flex items-center justify-end mb-6">
                <button
                  className="px-4 py-2 rounded-lg bg-[#edf2f7] text-[#9aa5b1] font-medium cursor-not-allowed"
                  disabled
                >
                  ✓ Simpan
                </button>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#1d2430] mb-2">
                  Nama Grup Lookbook <span className="text-[#ff5f57]">*</span>
                </label>
                <input
                  type="text"
                  className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3]"
                  placeholder=""
                />
                <p className="text-xs text-[#9aa5b1] mt-2">Nama lookbook produk Anda</p>
              </div>
            </div>
          </div>

          {/* Daftar Lookbook */}
          <div className="bg-white rounded-lg border border-[#e6eef7]">
            <div className="px-6 py-4 border-b border-[#e6eef7]">
              <h3 className="text-lg font-semibold text-[#1d2430]">Daftar Lookbook</h3>
            </div>
            <div className="p-6 text-[#7a8190]">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-[#f8fafc] border-b border-[#e6eef7]">
                    <tr>
                      {['Nama', 'Jumlah', 'Status', 'Aksi'].map((h) => (
                        <th key={h} className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">
                          {h} <span className="text-[#9aa5b1]">↕️</span>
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
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

