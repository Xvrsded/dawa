"use client";

import { useEffect, useMemo, useState } from "react";

type TopupRow = {
  id: string;
  topup_code?: string;
  requested_by?: string | null;
  technician_name?: string | null;
  amount: number;
  description?: string | null;
  status: string;
  requested_at?: string | null;
};

export default function TopupApprovalPage() {
  const [rows, setRows] = useState<TopupRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [files, setFiles] = useState<Record<string, File | null>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const reload = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await fetch("/api/maintenance-operational/topups?status=requested");
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || "Gagal memuat top up");
      setRows(Array.isArray(json?.data) ? json.data : []);
    } catch (e: any) {
      setError(e?.message || "Gagal memuat top up");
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
      const desc = String(r.description || "").toLowerCase();
      return code.includes(q) || tech.includes(q) || desc.includes(q);
    });
  }, [rows, search]);

  const submitDecision = async (id: string, decision: "approved" | "rejected") => {
    const file = files[id];
    if (!file) {
      alert("Bukti top up wajib diupload dulu");
      return;
    }

    const ok = window.confirm(
      decision === "approved"
        ? "Yakin mau SETUJUI top up ini?"
        : "Yakin mau TOLAK top up ini?"
    );
    if (!ok) return;

    try {
      setBusyId(id);
      const form = new FormData();
      form.append("decision", decision);
      form.append("proof", file);

      const res = await fetch(`/api/maintenance-operational/topups/${id}/decision`, {
        method: "POST",
        body: form,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || "Gagal memproses top up");

      setFiles((prev) => ({ ...prev, [id]: null }));
      await reload();
    } catch (e: any) {
      alert(e?.message || "Gagal memproses top up");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="bg-white rounded-lg border border-[#e6eef7]">
      <div className="p-4 border-b border-[#e6eef7] flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-[#1d2430]">Persetujuan Top Up</div>
          <div className="text-xs text-[#6e7787]">Top up saldo teknisi (status: requested)</div>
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
        <div className="p-6 text-sm text-[#6e7787]">Tidak ada top up yang menunggu persetujuan.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-[#f5f7fb] text-left text-xs font-semibold text-[#4a5260] uppercase tracking-wide">
              <tr>
                <th className="px-4 py-3">Kode</th>
                <th className="px-4 py-3">Teknisi</th>
                <th className="px-4 py-3">Jumlah</th>
                <th className="px-4 py-3">Deskripsi</th>
                <th className="px-4 py-3">Waktu Request</th>
                <th className="px-4 py-3">Bukti</th>
                <th className="px-4 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ecf0f8]">
              {filtered.map((r) => {
                const busy = busyId === r.id;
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
                      {r.description || "-"}
                    </td>
                    <td className="px-4 py-3 text-xs md:text-sm text-[#4a5260] whitespace-nowrap">
                      {r.requested_at
                        ? new Date(r.requested_at).toLocaleString("id-ID")
                        : "-"}
                    </td>
                    <td className="px-4 py-3 text-xs md:text-sm text-[#4a5260]">
                      <input
                        type="file"
                        accept="image/*"
                        disabled={busy}
                        onChange={(e) => {
                          const f = e.target.files?.[0] || null;
                          setFiles((prev) => ({ ...prev, [r.id]: f }));
                        }}
                      />
                      {files[r.id] ? (
                        <div className="text-[11px] text-[#6e7787] mt-1 truncate max-w-[240px]">
                          {files[r.id]?.name}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-xs md:text-sm text-[#4a5260] whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => submitDecision(r.id, "approved")}
                          className={`px-3 py-2 rounded-md text-xs font-semibold border transition-colors ${
                            busy
                              ? "bg-[#e6eef7] text-[#7a8190] border-[#e6eef7] cursor-not-allowed"
                              : "bg-[#1283e3] text-white border-[#1283e3] hover:bg-[#0f6bb8]"
                          }`}
                        >
                          Setujui
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => submitDecision(r.id, "rejected")}
                          className={`px-3 py-2 rounded-md text-xs font-semibold border transition-colors ${
                            busy
                              ? "bg-[#e6eef7] text-[#7a8190] border-[#e6eef7] cursor-not-allowed"
                              : "bg-white text-red-600 border-red-200 hover:bg-red-50"
                          }`}
                        >
                          Tolak
                        </button>
                      </div>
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
