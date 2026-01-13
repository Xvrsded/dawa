"use client";

export default function AddonsPage() {
  return (
    <div className="bg-white rounded-lg border border-[#e6eef7]">
      <div className="p-6 border-b border-[#e6eef7] flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-[#1d2430]">Daftar Produk Tambahan</h2>
          <p className="text-sm text-[#7a8190]">0 Add-On Produk</p>
        </div>
        <div className="flex items-center gap-3">
          <button className="px-4 py-2 rounded-lg bg-[#1283e3] text-white font-medium flex items-center gap-2">
            <span>📋</span>
            Salin Add-ons
          </button>
          <button className="px-4 py-2 rounded-lg bg-[#1283e3] text-white font-medium flex items-center gap-2">
            <span>📥</span>
            Import
          </button>
          <button className="px-4 py-2 rounded-lg bg-[#1283e3] text-white font-medium flex items-center gap-2">
            <span>+</span>
            Tambah
          </button>
        </div>
      </div>

      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <select className="px-3 py-2 border border-[#e6eef7] rounded-lg">
            <option>10 Baris</option>
            <option>25 Baris</option>
            <option>50 Baris</option>
          </select>
          <div className="relative">
            <input
              type="text"
              placeholder="Cari"
              className="pl-10 pr-4 py-2 border border-[#e6eef7] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
            />
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7a8190]">🔍</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-[#f8fafc] border-b border-[#e6eef7]">
              <tr>
                <th className="px-4 py-3 text-left">
                  <input type="checkbox" />
                </th>
                <th className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">Nama Produk</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">Harga</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan={3} className="px-4 py-12 text-center text-[#7a8190]">No Data</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between mt-4 text-sm text-[#7a8190]">
          <span>Total 0</span>
          <div className="flex items-center gap-2">
            <button className="p-2">←</button>
            <button className="px-3 py-1 bg-[#1283e3] text-white rounded">1</button>
            <button className="p-2">→</button>
            <span className="ml-4">Go to</span>
            <input type="number" className="w-16 px-2 py-1 border border-[#e6eef7] rounded text-center" defaultValue={1} />
          </div>
        </div>
      </div>
    </div>
  );
}


