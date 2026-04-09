import React from "react";

interface SetoranRow {
  id: string;
  outlet: string;
  penjaga: string;
  ar: string;
  omzetHarian: number;
  outstandingHarian: number;
  setoranHarian: number;
  omzetAkm: number;
  outstandingAkm: number;
  setoranAkm: number;
  statusVisit: string;
  statusVerif1: string;
  statusVerif2: string;
}

export default function DashboardSetoranTable({ data }: { data: SetoranRow[] }) {
  return (
    <div className="overflow-x-auto mt-6">
      <table className="min-w-[1200px] w-full border">
        <thead>
          <tr className="bg-gray-100">
            <th className="border p-2">No</th>
            <th className="border p-2">No Tiket</th>
            <th className="border p-2">Nama Outlet</th>
            <th className="border p-2">Nama Penjaga</th>
            <th className="border p-2">Nama AR</th>
            <th className="border p-2">Omzet Harian</th>
            <th className="border p-2">Outstanding Harian</th>
            <th className="border p-2">Setoran Harian</th>
            <th className="border p-2">Omzet Akumulasi</th>
            <th className="border p-2">Outstanding Akumulasi</th>
            <th className="border p-2">Setoran Akumulasi</th>
            <th className="border p-2">Status Input</th>
            <th className="border p-2">Status Verifikasi 1</th>
            <th className="border p-2">Status Verifikasi 2</th>
            <th className="border p-2">Aksi</th>
          </tr>
        </thead>
        <tbody>
          {data.length === 0 ? (
            <tr><td colSpan={15} className="text-center p-4 text-gray-400">Belum ada data</td></tr>
          ) : data.map((row, i) => (
            <tr key={row.id}>
              <td className="border p-2">{i + 1}</td>
              <td className="border p-2">{row.id}</td>
              <td className="border p-2">{row.outlet}</td>
              <td className="border p-2">{row.penjaga}</td>
              <td className="border p-2">{row.ar}</td>
              <td className="border p-2 text-right">{row.omzetHarian.toLocaleString("id-ID")}</td>
              <td className="border p-2 text-right">{row.outstandingHarian.toLocaleString("id-ID")}</td>
              <td className="border p-2 text-right">{row.setoranHarian.toLocaleString("id-ID")}</td>
              <td className="border p-2 text-right">{row.omzetAkm.toLocaleString("id-ID")}</td>
              <td className="border p-2 text-right">{row.outstandingAkm.toLocaleString("id-ID")}</td>
              <td className="border p-2 text-right">{row.setoranAkm.toLocaleString("id-ID")}</td>
              <td className="border p-2">{row.statusVisit}</td>
              <td className="border p-2">{row.statusVerif1}</td>
              <td className="border p-2">{row.statusVerif2}</td>
              <td className="border p-2 text-center">
                <button className="bg-emerald-600 text-white px-2 py-1 rounded">Verifikasi 3</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
