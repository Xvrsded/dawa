"use client";

import { useEffect, useState } from "react";

type Outlet = {
  id: string;
  name: string;
  kode: string;
  penjaga: string;
  wa: string;
  status: "available" | "pending" | "approved";
};

const dummyOutlets: Outlet[] = [
  { id: "1", name: "Outlet Dawa 1", kode: "ODW-001", penjaga: "Budi", wa: "081234567890", status: "available" },
  { id: "2", name: "Outlet Dawa 2", kode: "ODW-002", penjaga: "Siti", wa: "081298765432", status: "available" },
  { id: "3", name: "Outlet Dawa 3", kode: "ODW-003", penjaga: "Rina", wa: "081212345678", status: "pending" },
  { id: "4", name: "Outlet Dawa 4", kode: "ODW-004", penjaga: "Andi", wa: "081223344556", status: "approved" },
];


export default function SetupOutletPage() {
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [myOutlet, setMyOutlet] = useState<Outlet | null>(null);

  useEffect(() => {
    setOutlets(dummyOutlets);
    if (typeof window !== "undefined") {
      const savedId = localStorage.getItem("myOutletId") || "";
      if (savedId) {
        const found = dummyOutlets.find((o) => o.id === savedId);
        if (found) setMyOutlet(found);
      }
    }
  }, []);

  // Ganti outlet (reset pilihan)
  const handleGantiOutlet = () => {
    setMyOutlet(null);
    setSelectedId("");
    if (typeof window !== "undefined") {
      localStorage.removeItem("myOutletId");
    }
  };

  // Ajukan sebagai AR
  const handleAjukan = () => {
    if (!selectedId) return;
    const outlet = outlets.find((o) => o.id === selectedId);
    if (!outlet) return;
    setMyOutlet({ ...outlet, status: "pending" });
    if (typeof window !== "undefined") {
      localStorage.setItem("myOutletId", selectedId);
    }
  };

  return (
    <div className="bg-white rounded-xl shadow p-6">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold text-indigo-800">Setup Outlet</h1>
        {myOutlet && (
          <button
            className="px-3 py-1 rounded bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold text-sm"
            onClick={handleGantiOutlet}
            type="button"
          >Ganti Outlet</button>
        )}
      </div>
      <p className="text-slate-600 mb-4">Pilih outlet yang akan menjadi tanggung jawab Anda sebagai Collector/AR. Pengajuan akan diverifikasi oleh management.</p>

      {myOutlet ? (
        <div className="mb-4 p-4 rounded-lg bg-indigo-50 border border-indigo-200">
          <div className="font-semibold text-indigo-800">Outlet diajukan:</div>
          <div className="text-lg font-bold mb-1">{myOutlet.name} <span className="text-xs text-slate-500">({myOutlet.kode})</span></div>
          <div className="text-sm mb-1">Penjaga: <span className="font-semibold text-slate-700">{myOutlet.penjaga}</span> | WA: <a href={`https://wa.me/${myOutlet.wa.replace(/^0/, '62')}`} target="_blank" rel="noopener" className="text-green-600 underline">{myOutlet.wa}</a></div>
          <div className="text-sm mb-2">
            Status: {myOutlet.status === "pending" ? <span className="text-amber-600 font-semibold">Menunggu verifikasi</span> : myOutlet.status === "approved" ? <span className="text-green-600 font-semibold">Disetujui</span> : <span className="text-slate-500">Belum diajukan</span>}
          </div>
          {/* Tombol ajukan selalu tampil, disable jika sudah diajukan */}
          <button
            className={`mt-2 px-4 py-2 rounded font-bold text-white ${myOutlet.status === "pending" || myOutlet.status === "approved" ? "bg-gray-400 cursor-not-allowed" : "bg-indigo-600 hover:bg-indigo-700"}`}
            disabled={myOutlet.status === "pending" || myOutlet.status === "approved"}
            onClick={() => {
              if (myOutlet.status === "available") handleAjukan();
            }}
          >Ajukan sebagai AR</button>
        </div>
      ) : (
        <div className="mb-4">
          <div className="mb-2 font-semibold text-indigo-700">Pilih Outlet:</div>
          <select
            className="w-full border border-indigo-300 rounded-lg px-3 py-2 text-indigo-900 focus:ring-2 focus:ring-indigo-400 focus:outline-none mb-4"
            value={selectedId}
            onChange={e => setSelectedId(e.target.value)}
          >
            <option value="">-- Pilih Outlet --</option>
            {outlets.map((o) => (
              <option key={o.id} value={o.id}>{o.name} ({o.kode})</option>
            ))}
          </select>
          <button
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-6 py-2 rounded-lg shadow transition-all disabled:bg-indigo-300"
            disabled={!selectedId}
            onClick={handleAjukan}
          >Ajukan sebagai AR</button>
        </div>
      )}
    </div>
  );
}
