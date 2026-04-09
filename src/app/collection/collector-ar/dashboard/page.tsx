"use client";

import React from "react";

// Dummy data antrian penagihan (outlet harian)
const dummyAntrian = [
  {
    id: "C-CB-027-26-03-26-000001",
    outlet: "DAWA Sudirman",
    nominal: 1200000,
    status: "Belum Ditagih",
    statusColor: "bg-yellow-100 text-yellow-700 border-yellow-300",
    statusIcon: "⏳",
  },
  {
    id: "C-CB-027-26-03-26-000002",
    outlet: "DAWA Kemang",
    nominal: 850000,
    status: "Sudah Ditagih",
    statusColor: "bg-green-100 text-green-700 border-green-300",
    statusIcon: "✔️",
  },
];

export default function DashboardCollectorAR() {
  return (
    <div className="max-w-5xl mx-auto p-6">
      <div className="rounded-xl bg-[#0e8ff6] px-6 py-4 mb-6 flex items-center gap-2 shadow">
        <h1 className="text-2xl font-extrabold text-white flex items-center gap-2 m-0">
          <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 7v4a1 1 0 001 1h3m10-5v4a1 1 0 01-1 1h-3m-4 4h4m-2 0v4m0 0H7a2 2 0 01-2-2v-4m10 6h2a2 2 0 002-2v-4" /></svg>
          Dashboard Antrian Penagihan
        </h1>
      </div>
      <div className="bg-white rounded-2xl shadow-lg border border-blue-100 p-0 overflow-x-auto">
        <table className="min-w-full divide-y divide-blue-200">
          <thead className="bg-blue-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-bold text-blue-900 uppercase tracking-wider">No Tiket</th>
              <th className="px-4 py-3 text-left text-xs font-bold text-blue-900 uppercase tracking-wider">Outlet</th>
              <th className="px-4 py-3 text-right text-xs font-bold text-blue-900 uppercase tracking-wider">Nominal</th>
              <th className="px-4 py-3 text-left text-xs font-bold text-blue-900 uppercase tracking-wider">Status</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-blue-50">
            {dummyAntrian.length === 0 ? (
              <tr>
                <td colSpan={4} className="text-center text-gray-400 italic py-8">Tidak ada antrian penagihan.</td>
              </tr>
            ) : (
              dummyAntrian.map((item) => (
                <tr key={item.id} className="hover:bg-blue-50 transition-all">
                  <td className="px-4 py-3 font-bold text-blue-700 whitespace-nowrap">{item.id}</td>
                  <td className="px-4 py-3 text-gray-800 whitespace-nowrap">{item.outlet}</td>
                  <td className="px-4 py-3 text-right font-bold text-lg text-teal-700 whitespace-nowrap">Rp {item.nominal.toLocaleString("id-ID")}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold border ${item.statusColor}`}>
                      <span className="text-lg">{item.statusIcon}</span> {item.status}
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
