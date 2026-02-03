"use client";

export default function SpecificationPage() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Left - Form */}
      <div className="bg-white rounded-lg border border-[#e6eef7]">
        <div className="flex items-center justify-between p-6 border-b border-[#e6eef7]">
          <h2 className="text-xl font-semibold text-[#1d2430]">Tambah Spesifikasi</h2>
          <button
            disabled
            className="px-4 py-2 rounded-lg bg-[#e6eef7] text-[#9aa5b1] font-medium cursor-not-allowed flex items-center gap-2"
          >
            <span>✓</span>
            Simpan
          </button>
        </div>
        <div className="p-6">
          <label className="block text-sm font-medium text-[#1d2430] mb-2">
            Nama <span className="text-[#1283e3]">*</span>
          </label>
          <input
            type="text"
            placeholder="Nama Spesifikasi Produk"
            className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
          />
          <p className="text-xs text-[#7a8190] mt-2">Nama Spesifikasi Produk</p>
        </div>
      </div>

      {/* Right - List */}
      <div className="bg-white rounded-lg border border-[#e6eef7] p-6">
        <h2 className="text-xl font-semibold text-[#1d2430] mb-4">Daftar Spesifikasi</h2>
        <div className="text-[#7a8190]">Belum ada data</div>
      </div>
    </div>
  );
}


