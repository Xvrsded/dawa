"use client";

export default function DepositPage() {
  return (
    <div className="space-y-4">
      {/* Hero card */}
      <div className="bg-gradient-to-br from-[#0a7ed6] to-[#0b66ae] rounded-xl text-white p-8 shadow border border-[#e6eef7]/10">
        <h1 className="text-3xl font-semibold mb-2">Deposit</h1>
        <p className="text-white/90 max-w-3xl">Mudahkan pembayaran pelanggan Anda dengan Deposit</p>
      </div>

      {/* Toolbar */}
      <div className="bg-white rounded-xl border border-[#e6eef7] p-4">
        <div className="flex items-center justify-between">
          <div className="text-xl font-semibold text-[#1d2430]">Deposit</div>
          <div className="flex items-center gap-3">
            <button className="flex items-center gap-2 bg-white border border-[#d7e6ff] rounded px-4 py-2 text-[#1d2430]">
              <span>⚙️</span>
              <span>Pengaturan</span>
            </button>
            <button className="flex items-center gap-2 bg-white border border-[#d7e6ff] rounded px-4 py-2 text-[#1d2430]">
              <span>⇅</span>
              <span>Filter</span>
            </button>
            <div className="relative hidden md:block">
              <input
                placeholder="Cari"
                className="pl-10 pr-4 py-2 border border-[#e6eef7] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] w-80"
              />
              <span className="absolute left-3 top-1/2 -translate-y-1/2">🔍</span>
            </div>
            <button className="px-4 py-2 rounded-lg bg-[#32c455] text-white font-medium">+ Tambah</button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-[#e6eef7] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-[#f8fafc] border-b border-[#e6eef7]">
              <tr>
                {['Nama', 'Nominal', 'Harga Jual', 'Masa berlaku', 'Tampilkan di POS?', 'Aktif'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-sm font-medium text-[#1d2430]">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan={6} className="px-4 py-12">
                  <div className="flex flex-col items-center justify-center text-[#7a8190]">
                    <div className="w-24 h-24 rounded-full bg-[#f1f6ff] mb-3" />
                    <div className="font-medium mb-1">Belum ada data</div>
                    <div className="text-sm">Tambahkan deposit baru untuk mulai</div>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
