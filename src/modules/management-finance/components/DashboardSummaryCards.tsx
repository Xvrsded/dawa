import React from "react";

interface SummaryData {
  omzetTotal: number;
  omzetQris: number;
  omzetCash: number;
  omzetDiterima: number;
  persenQris: number;
  persenCash: number;
}

export default function DashboardSummaryCards({ data }: { data: SummaryData }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mb-6">
      <div className="bg-white border rounded-lg p-4 shadow-sm">
        <div className="text-xs text-gray-500 mb-1">Omzet Total</div>
        <div className="text-2xl font-bold text-blue-700">Rp {data.omzetTotal.toLocaleString("id-ID")}</div>
      </div>
      <div className="bg-white border rounded-lg p-4 shadow-sm">
        <div className="text-xs text-gray-500 mb-1">Omzet QRIS</div>
        <div className="text-2xl font-bold text-green-700">Rp {data.omzetQris.toLocaleString("id-ID")}</div>
      </div>
      <div className="bg-white border rounded-lg p-4 shadow-sm">
        <div className="text-xs text-gray-500 mb-1">Omzet Cash</div>
        <div className="text-2xl font-bold text-yellow-700">Rp {data.omzetCash.toLocaleString("id-ID")}</div>
      </div>
      <div className="bg-white border rounded-lg p-4 shadow-sm">
        <div className="text-xs text-gray-500 mb-1">Omzet Sudah Diterima</div>
        <div className="text-2xl font-bold text-emerald-700">Rp {data.omzetDiterima.toLocaleString("id-ID")}</div>
      </div>
      <div className="bg-white border rounded-lg p-4 shadow-sm">
        <div className="text-xs text-gray-500 mb-1">% Sukses Uang Diterima QRIS</div>
        <div className="text-2xl font-bold text-green-700">{data.persenQris}%</div>
      </div>
      <div className="bg-white border rounded-lg p-4 shadow-sm">
        <div className="text-xs text-gray-500 mb-1">% Sukses Uang Diterima Cash</div>
        <div className="text-2xl font-bold text-yellow-700">{data.persenCash}%</div>
      </div>
    </div>
  );
}
