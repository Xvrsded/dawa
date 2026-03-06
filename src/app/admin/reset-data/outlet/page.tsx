"use client";

import React, { useEffect, useMemo, useState } from "react";

type OutletRow = {
  id: string;
  code?: string | null;
  name?: string | null;
  address?: string | null;
  phone?: string | null;
  technician_name?: string | null;
  keeper_names?: string | null;
  created_at?: string | null;
};

export default function ResetDataOutletPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState<OutletRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resettingId, setResettingId] = useState<string | null>(null);

  const maxPage = useMemo(() => {
    return Math.max(1, Math.ceil(total / entriesPerPage));
  }, [total, entriesPerPage]);

  useEffect(() => {
    if (page > maxPage) setPage(maxPage);
  }, [page, maxPage]);

  useEffect(() => {
    let ignore = false;

    const load = async () => {
      try {
        setLoading(true);
        setError(null);

        const params = new URLSearchParams();
        if (searchTerm) params.set("search", searchTerm);
        params.set("page", String(page));
        params.set("limit", String(entriesPerPage));

        const res = await fetch(`/api/outlet?${params.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json().catch(() => null);

        if (!res.ok || !json?.success) {
          throw new Error(json?.error || "Gagal memuat data outlet");
        }

        if (!ignore) {
          setRows(Array.isArray(json.data) ? json.data : []);
          const t = Number(json?.pagination?.total || 0);
          setTotal(Number.isFinite(t) ? t : 0);
        }
      } catch (e: any) {
        if (!ignore) {
          setRows([]);
          setTotal(0);
          setError(e?.message || "Gagal memuat data outlet");
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    load();
    return () => {
      ignore = true;
    };
  }, [searchTerm, page, entriesPerPage]);

  const handleResetOutlet = async (outlet: OutletRow) => {
    const label = outlet?.name || outlet?.code || "outlet ini";
    const ok = typeof window !== "undefined"
      ? window.confirm(`Apakah Anda yakin ingin mereset (arsip) ${label}?`)
      : true;
    if (!ok) return;

    try {
      setResettingId(outlet.id);
      const res = await fetch(`/api/outlet?id=${encodeURIComponent(outlet.id)}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Gagal mereset outlet");
      }

      setRows((prev) => prev.filter((r) => r.id !== outlet.id));
      setTotal((prev) => Math.max(0, prev - 1));
    } catch (e: any) {
      alert(e?.message || "Terjadi kesalahan saat mereset outlet");
    } finally {
      setResettingId(null);
    }
  };

  return (
    <div className="p-4 sm:p-6">
      <div className="bg-white shadow rounded-lg overflow-hidden">
        <div className="px-4 py-4 border-b border-gray-200 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="font-semibold text-gray-800">Reset Data Outlet</div>

          <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
            <input autoComplete="off" 
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              placeholder="Cari code / nama outlet..."
              className="w-full sm:w-72 px-3 py-2 border rounded-md text-sm"
            />

            <select
              value={entriesPerPage}
              onChange={(e) => {
                setEntriesPerPage(Number(e.target.value));
                setPage(1);
              }}
              className="px-3 py-2 border rounded-md text-sm"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="px-4 py-3 bg-red-50 text-red-700 text-sm border-b border-red-100">
            {error}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Code</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Outlet</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Alamat</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Telepon</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Teknisi</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Penjaga</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Aksi</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td className="px-4 py-4 text-sm text-gray-500" colSpan={7}>
                    Memuat data...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td className="px-4 py-4 text-sm text-gray-500" colSpan={7}>
                    Tidak ada data.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">{r.code || "-"}</td>
                    <td className="px-4 py-3 text-sm text-gray-700">{r.name || "-"}</td>
                    <td className="px-4 py-3 text-sm text-gray-700">{r.address || "-"}</td>
                    <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">{r.phone || "-"}</td>
                    <td className="px-4 py-3 text-sm text-gray-700">{r.technician_name || "-"}</td>
                    <td className="px-4 py-3 text-sm text-gray-700">{r.keeper_names || "-"}</td>
                    <td className="px-4 py-3 text-sm text-gray-700 text-right whitespace-nowrap">
                      <button
                        onClick={() => handleResetOutlet(r)}
                        disabled={resettingId === r.id}
                        className={`px-3 py-1.5 text-sm rounded font-semibold ${
                          resettingId === r.id
                            ? "bg-gray-300 text-gray-600 cursor-not-allowed"
                            : "bg-red-600 text-white hover:bg-red-700 cursor-pointer"
                        }`}
                      >
                        {resettingId === r.id ? "Memproses..." : "Reset"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-blue-400 bg-blue-500 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm font-semibold text-white">
            Showing {total === 0 ? 0 : (page - 1) * entriesPerPage + 1} to{" "}
            {Math.min(page * entriesPerPage, total)} of {total} entries
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className={`px-3 py-1 text-sm rounded font-semibold ${
                page <= 1
                  ? "text-blue-500 bg-white hover:bg-gray-100 cursor-not-allowed"
                  : "text-blue-500 bg-white hover:bg-gray-100 cursor-pointer"
              }`}
            >
              Previous
            </button>
            <span className="px-3 py-1 text-sm font-semibold text-white">{page}</span>
            <button
              onClick={() => setPage((p) => Math.min(maxPage, p + 1))}
              disabled={page >= maxPage}
              className={`px-3 py-1 text-sm rounded font-semibold ${
                page >= maxPage
                  ? "text-blue-500 bg-white hover:bg-gray-100 cursor-not-allowed"
                  : "text-blue-500 bg-white hover:bg-gray-100 cursor-pointer"
              }`}
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
