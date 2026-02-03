"use client";

import { useState } from "react";

export default function BrandPage() {
  const [brandName, setBrandName] = useState("");
  const [commission, setCommission] = useState("");

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Left Panel - Add Brand Form */}
      <div className="bg-white rounded-lg border border-[#e6eef7] p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-[#1d2430]">Tambah Brand</h2>
          <button 
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              brandName 
                ? "bg-[#1283e3] text-white hover:bg-[#0f6bb8]" 
                : "bg-[#e6eef7] text-[#7a8190] cursor-not-allowed"
            }`}
            disabled={!brandName}
          >
            <span className="mr-2">✓</span>
            Simpan
          </button>
        </div>

        <div className="space-y-6">
          {/* Brand Name */}
          <div>
            <label className="block text-sm font-medium text-[#1d2430] mb-2">
              Nama Brand *
            </label>
            <input
              type="text"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="Nama brand produk Anda"
              className="w-full px-3 py-2 border border-[#e6eef7] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
            />
          </div>

          {/* Commission */}
          <div>
            <label className="block text-sm font-medium text-[#1d2430] mb-2">
              Komisi
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={commission}
                onChange={(e) => setCommission(e.target.value)}
                placeholder="Cukup hanya masukki"
                className="flex-1 px-3 py-2 border border-[#e6eef7] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent"
              />
              <span className="px-3 py-2 bg-[#f8fafc] border border-[#e6eef7] rounded-lg text-[#1d2430] font-medium">
                %
              </span>
            </div>
            <p className="text-xs text-[#7a8190] mt-1">
              Komisi untuk karyawan (Pelayan/Kasir) dari penjualan produk
            </p>
          </div>
        </div>
      </div>

      {/* Right Panel - Brand List */}
      <div className="bg-white rounded-lg border border-[#e6eef7] p-6">
        <h2 className="text-xl font-semibold text-[#1d2430] mb-4">Daftar Merek</h2>
        
        <div className="border-2 border-dashed border-[#e6eef7] rounded-lg p-8 text-center">
          <div className="text-[#7a8190] text-lg">No brands added yet</div>
          <div className="text-sm text-[#7a8190] mt-2">
            Add your first brand using the form on the left
          </div>
        </div>
      </div>
    </div>
  );
}
