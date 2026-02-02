"use client";

export default function BarcodePage() {
  return (
    <div className="bg-white rounded-lg border border-[#e6eef7] overflow-hidden">
      <div className="px-6 py-4 border-b border-[#e6eef7]">
        <h1 className="text-xl font-semibold text-[#1d2430]">Cetak Barcode Produk</h1>
      </div>
      <div className="p-6 space-y-6">
        <div>
          <label className="block text-sm text-[#1d2430] mb-2">Produk</label>
          <input
            placeholder="Cari"
            className="w-full px-4 py-3 rounded-lg border border-[#e6eef7] focus:outline-none focus:ring-2 focus:ring-[#1283e3]"
          />
        </div>
        <div>
          <label className="block text-sm text-[#1d2430] mb-2">Atau Paket Produk</label>
          <input
            placeholder="Cari"
            className="w-full px-4 py-3 rounded-lg border border-[#e6eef7] focus:outline-none focus:ring-2 focus:ring-[#1283e3]"
          />
        </div>
        <div>
          <label className="block text-sm text-[#1d2430] mb-2">Qty</label>
          <input
            type="number"
            defaultValue={1}
            className="w-full px-4 py-3 rounded-lg border border-[#e6eef7] focus:outline-none focus:ring-2 focus:ring-[#1283e3]"
          />
        </div>
        <div>
          <button className="px-5 py-3 bg-[#1283e3] text-white font-medium rounded-lg">Terapkan</button>
        </div>
      </div>
    </div>
  );
}
