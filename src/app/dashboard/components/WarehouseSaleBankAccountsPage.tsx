"use client";

import { useEffect, useMemo, useState } from "react";

type BankAccountRow = {
  id: string;
  bank_name: string;
  account_number: string;
  account_name: string;
  created_at?: string | null;
  updated_at?: string | null;
  archived?: boolean;
};

export default function WarehouseSaleBankAccountsPage() {
  const [rows, setRows] = useState<BankAccountRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editing, setEditing] = useState<BankAccountRow | null>(null);

  const reload = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await fetch("/api/warehouse-sale-bank-accounts", {
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok)
        throw new Error(json?.error || "Gagal memuat rekening bank");
      setRows(Array.isArray(json?.data) ? json.data : []);
    } catch (e: any) {
      setError(e?.message || "Gagal memuat rekening bank");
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
      const bank = String(r.bank_name || "").toLowerCase();
      const num = String(r.account_number || "").toLowerCase();
      const name = String(r.account_name || "").toLowerCase();
      return bank.includes(q) || num.includes(q) || name.includes(q);
    });
  }, [rows, search]);

  const openAdd = () => {
    setIsAddOpen(true);
    setEditing(null);
  };

  const openEdit = (row: BankAccountRow) => {
    setEditing(row);
    setIsAddOpen(false);
  };

  const closeForm = () => {
    setIsAddOpen(false);
    setEditing(null);
  };

  const submitForm = async (payload: {
    bank_name: string;
    account_number: string;
    account_name: string;
  }) => {
    try {
      const isEdit = Boolean(editing?.id);
      const res = await fetch("/api/warehouse-sale-bank-accounts", {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isEdit ? { id: editing!.id, ...payload } : payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || "Gagal menyimpan data");
      await reload();
      closeForm();
    } catch (e: any) {
      alert(e?.message || "Gagal menyimpan data");
    }
  };

  const doDelete = async (id: string) => {
    try {
      const ok = window.confirm("Yakin mau HAPUS rekening ini?");
      if (!ok) return;
      const res = await fetch("/api/warehouse-sale-bank-accounts", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || "Gagal menghapus data");
      await reload();
    } catch (e: any) {
      alert(e?.message || "Gagal menghapus data");
    }
  };

  return (
    <div className="bg-white rounded-lg border border-[#e6eef7]">
      <div className="p-4 border-b border-[#e6eef7] flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-[#1d2430]">
            Rekening Bank Transaksi Warehouse
          </div>
          <div className="text-xs text-[#6e7787]">
            Data rekening untuk pembayaran/transfer transaksi warehouse
          </div>
        </div>
        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="w-full md:w-72 h-10 flex items-center rounded-md border border-[#dfe7f3] bg-white">
            <div className="px-3 text-[#97a1b2]">🔍</div>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari bank/no rekening/nama..."
              className="outline-none flex-1 h-full pr-3 text-xs md:text-sm"
            />
          </div>
          <button
            type="button"
            onClick={openAdd}
            className="h-10 px-4 rounded-md text-xs md:text-sm font-semibold bg-[#1283e3] text-white hover:bg-[#0f6bb8]"
          >
            + Tambah
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="p-6 text-sm text-[#6e7787]">Memuat...</div>
      ) : error ? (
        <div className="p-4 text-sm text-red-700 bg-red-50 border-t border-red-100">
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-6 text-sm text-[#6e7787]">
          Belum ada rekening bank.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-[#f5f7fb] text-left text-xs font-semibold text-[#4a5260] uppercase tracking-wide">
              <tr>
                <th className="px-4 py-3">Bank</th>
                <th className="px-4 py-3">No Rekening</th>
                <th className="px-4 py-3">Nama Rekening</th>
                <th className="px-4 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ecf0f8]">
              {filtered.map((r) => (
                <tr key={r.id} className="bg-white">
                  <td className="px-4 py-3 text-xs md:text-sm font-medium text-[#1d2430] whitespace-nowrap">
                    {r.bank_name}
                  </td>
                  <td className="px-4 py-3 text-xs md:text-sm text-[#4a5260] whitespace-nowrap">
                    {r.account_number}
                  </td>
                  <td className="px-4 py-3 text-xs md:text-sm text-[#4a5260] whitespace-nowrap">
                    {r.account_name}
                  </td>
                  <td className="px-4 py-3 text-xs md:text-sm text-[#4a5260] whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(r)}
                        className="px-3 py-2 rounded-md text-xs font-semibold border border-[#dfe7f3] bg-white hover:bg-[#f5f7fb]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => doDelete(r.id)}
                        className="px-3 py-2 rounded-md text-xs font-semibold border border-red-200 bg-white text-red-600 hover:bg-red-50"
                      >
                        Hapus
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(isAddOpen || editing) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-lg bg-white border border-[#e6eef7]">
            <div className="p-4 border-b border-[#e6eef7] flex items-center justify-between">
              <div className="text-sm font-semibold text-[#1d2430]">
                {editing ? "Edit Rekening" : "Tambah Rekening"}
              </div>
              <button
                type="button"
                onClick={closeForm}
                className="text-[#6e7787] hover:text-red-600"
              >
                ✕
              </button>
            </div>

            <form
              className="p-4 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                submitForm({
                  bank_name: String(fd.get("bank_name") || ""),
                  account_number: String(fd.get("account_number") || ""),
                  account_name: String(fd.get("account_name") || ""),
                });
              }}
            >
              <div>
                <div className="text-xs font-semibold text-[#4a5260] mb-1">
                  Bank
                </div>
                <input
                  name="bank_name"
                  defaultValue={editing?.bank_name || ""}
                  className="w-full h-10 border border-[#dfe7f3] rounded-md px-3 text-sm outline-none focus:border-[#1283e3]"
                  placeholder="BCA / Mandiri / BRI ..."
                  required
                />
              </div>

              <div>
                <div className="text-xs font-semibold text-[#4a5260] mb-1">
                  No Rekening
                </div>
                <input
                  name="account_number"
                  defaultValue={editing?.account_number || ""}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  className="w-full h-10 border border-[#dfe7f3] rounded-md px-3 text-sm outline-none focus:border-[#1283e3]"
                  placeholder="Nomor rekening"
                  onChange={(e) => {
                    e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "");
                  }}
                  required
                />
              </div>

              <div>
                <div className="text-xs font-semibold text-[#4a5260] mb-1">
                  Nama Rekening
                </div>
                <input
                  name="account_name"
                  defaultValue={editing?.account_name || ""}
                  className="w-full h-10 border border-[#dfe7f3] rounded-md px-3 text-sm outline-none focus:border-[#1283e3]"
                  placeholder="Nama pemilik rekening"
                  required
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeForm}
                  className="px-3 py-2 rounded-md text-xs font-semibold border border-[#dfe7f3] bg-white hover:bg-[#f5f7fb]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-3 py-2 rounded-md text-xs font-semibold bg-[#1283e3] text-white hover:bg-[#0f6bb8]"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
