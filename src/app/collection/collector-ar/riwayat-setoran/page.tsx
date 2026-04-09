"use client";



import React, { useState } from "react";

// Dummy data sesuai kebutuhan atasan
const dummyRiwayat = [
  {
    id: "TKT-001",
    outlet: "DAWA Sudirman",
    waktuTerima: "31/3/2026, 11.02.17",
    waktuSetor: "1/4/2026, 11.02.17",
    nominal: 450000,
    statusFinance: "Menunggu Verifikasi",
    statusFinanceIcon: "⏳",
    statusFinanceColor: "text-yellow-600",
  },
  // Tambah data lain jika perlu
];

export default function RiwayatSetoranPage() {
  const [riwayat] = useState(dummyRiwayat);

  return (
    <div className="max-w-5xl mx-auto p-6">
      <h1 className="text-2xl font-extrabold text-blue-900 mb-6 flex items-center gap-2">
        <svg className="w-7 h-7 text-blue-600" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M8 17l4 4 4-4m0-5V3m-8 9v6a2 2 0 002 2h8a2 2 0 002-2v-6" /></svg>
        Riwayat Proses Setoran
      </h1>
      <div className="bg-white rounded-2xl shadow-lg border border-blue-100 p-0 overflow-x-auto">
        <table className="min-w-full divide-y divide-blue-200">
          <thead className="bg-blue-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-bold text-blue-900 uppercase tracking-wider">No Tiket</th>
              <th className="px-4 py-3 text-left text-xs font-bold text-blue-900 uppercase tracking-wider">Outlet</th>
              <th className="px-4 py-3 text-left text-xs font-bold text-blue-900 uppercase tracking-wider">Waktu Terima (V1)</th>
              <th className="px-4 py-3 text-left text-xs font-bold text-blue-900 uppercase tracking-wider">Waktu Setor (V2)</th>
              <th className="px-4 py-3 text-right text-xs font-bold text-blue-900 uppercase tracking-wider">Nominal</th>
              <th className="px-4 py-3 text-left text-xs font-bold text-blue-900 uppercase tracking-wider">Status Finance (V3)</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-blue-50">
            {dummyRiwayat.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center text-gray-400 italic py-8">Belum ada riwayat setoran.</td>
              </tr>
            ) : (
              dummyRiwayat.map((item) => (
                <tr key={item.id} className="hover:bg-blue-50 transition-all">
                  <td className="px-4 py-3 font-bold text-blue-700 whitespace-nowrap">{item.id}</td>
                  <td className="px-4 py-3 text-gray-800 whitespace-nowrap">{item.outlet}</td>
                  <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{item.waktuTerima}</td>
                  <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{item.waktuSetor}</td>
                  <td className="px-4 py-3 text-right font-bold text-lg text-teal-700 whitespace-nowrap">Rp {item.nominal.toLocaleString("id-ID")}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold border border-yellow-300 bg-yellow-50 ${item.statusFinanceColor}`}>
                      <span className="text-lg">{item.statusFinanceIcon}</span> {item.statusFinance}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
