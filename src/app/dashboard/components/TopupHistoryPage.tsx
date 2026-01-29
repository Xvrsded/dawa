"use client";

import { useEffect, useMemo, useState } from "react";
import { TrashIcon } from "../../components/Icons";

type HistoryRow = {
  id: string;
  technician_id?: string | null;
  technician_name?: string | null;
  topup_id?: string | null;
  topup_code?: string | null;
  amount: number;
  created_at?: string | null;
  topup_description?: string | null;
  description?: string | null;
  approval_proof?: string | null;
};

export default function TopupHistoryPage() {
  const [rows, setRows] = useState<HistoryRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const handleDelete = async (topupId: string) => {
    if (!confirm("Yakin ingin memindahkan history ini ke Recycle Bin?")) return;
    try {
      const res = await fetch("/api/maintenance-operational/topup-history", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topup_id: topupId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Gagal menghapus");
      reload();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const reload = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await fetch("/api/maintenance-operational/topup-history?limit=300");
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || "Gagal memuat riwayat top up");
      setRows(Array.isArray(json?.data) ? json.data : []);
    } catch (e: any) {
      setError(e?.message || "Gagal memuat riwayat top up");
      setRows([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    reload();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => {
      const code = String(r.topup_code || "").toLowerCase();
      const tech = String(r.technician_name || "").toLowerCase();
      const desc = String(r.topup_description || "").toLowerCase();
      return code.includes(q) || tech.includes(q) || desc.includes(q);
    });
  }, [rows, search]);

  return (
    <div className="bg-white rounded-lg border border-[#e6eef7]">
      <div className="p-4 border-b border-[#e6eef7] flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-[#1d2430]">Riwayat Top Up</div>
          <div className="text-xs text-[#6e7787]">History top up (credit mutations) + bukti approval</div>
        </div>
        <div className="w-full md:w-72 h-10 flex items-center rounded-md border border-[#dfe7f3] bg-white">
          <div className="px-3 text-[#97a1b2]">🔍</div>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode/nama/deskripsi..."
            className="outline-none flex-1 h-full pr-3 text-xs md:text-sm"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="p-6 text-sm text-[#6e7787]">Memuat...</div>
      ) : error ? (
        <div className="p-4 text-sm text-red-700 bg-red-50 border-t border-red-100">{error}</div>
      ) : filtered.length === 0 ? (
        <div className="p-6 text-sm text-[#6e7787]">Belum ada riwayat top up.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-[#f5f7fb] text-left text-xs font-semibold text-[#4a5260] uppercase tracking-wide">
              <tr>
                <th className="px-4 py-3">Kode</th>
                <th className="px-4 py-3">Teknisi</th>
                <th className="px-4 py-3">Jumlah</th>
                <th className="px-4 py-3">Deskripsi</th>
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Bukti</th>
                <th className="px-4 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ecf0f8]">
              {filtered.map((r) => {
                const proofRaw = r.approval_proof || null;
                const proof = proofRaw
                  ? String(proofRaw).replace(
                      /^\/images\/topup_proof\//,
                      "/uploads/topup_proof/"
                    )
                  : null;
                return (
                  <tr key={r.id} className="bg-white">
                    <td className="px-4 py-3 text-xs md:text-sm font-medium text-[#1d2430] whitespace-nowrap">
                      {r.topup_code || "-"}
                    </td>
                    <td className="px-4 py-3 text-xs md:text-sm text-[#4a5260] whitespace-nowrap">
                      {r.technician_name || "-"}
                    </td>
                    <td className="px-4 py-3 text-xs md:text-sm text-[#1d2430] font-semibold whitespace-nowrap">
                      Rp {Number(r.amount || 0).toLocaleString("id-ID")}
                    </td>
                    <td className="px-4 py-3 text-xs md:text-sm text-[#4a5260] min-w-[240px]">
                      {r.topup_description || r.description || "-"}
                    </td>
                    <td className="px-4 py-3 text-xs md:text-sm text-[#4a5260] whitespace-nowrap">
                      {r.created_at ? new Date(r.created_at).toLocaleString("id-ID") : "-"}
                    </td>
                    <td className="px-4 py-3 text-xs md:text-sm text-[#4a5260]">
                      {proof ? (
                        <a
                          href={proof}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#1283e3] hover:underline"
                        >
                          Lihat Bukti
                        </a>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs md:text-sm text-[#4a5260]">
                      {r.topup_id ? (
                        <button
                          onClick={() => handleDelete(r.topup_id!)}
                          className="p-1 text-red-400 hover:text-red-600 transition-colors"
                          title="Hapus ke Recycle Bin"
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      ) : (
                        <span className="text-gray-300">-</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
