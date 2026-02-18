"use client";

import React, { useEffect, useId, useState } from "react";

export default function PengaturanWarehousePage() {
  const switchId = useId();
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch("/api/admin/warehouse-auto-verify", {
          method: "GET",
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || json?.success === false) {
          throw new Error(json?.message || "Gagal memuat pengaturan");
        }

        const raw = String(json?.data?.value ?? "false").trim().toLowerCase();
        const val = raw === "true";
        if (!cancelled) setEnabled(val);
      } catch (e: any) {
        if (!cancelled) setError(e?.message || "Gagal memuat pengaturan");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, []);

  const onToggle = async (next: boolean) => {
    if (saving) return;
    setError(null);
    setEnabled(next);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/warehouse-auto-verify", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ enabled: next }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || "Gagal menyimpan pengaturan");
      }
    } catch (e: any) {
      setEnabled((prev) => !prev);
      setError(e?.message || "Gagal menyimpan pengaturan");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4">
      <div className="w-full">
        <h1 className="text-lg font-semibold">Pengaturan Warehouse</h1>

        <div className="mt-4 w-full rounded-lg border border-[#e7dcd2] bg-[#fbf6f0] p-4">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="text-base font-semibold text-gray-900">
                Auto Verifikasi Pengiriman
              </div>
              <div className="mt-1 text-sm text-gray-600">
                Otomatis verifikasi pengiriman warehouse ke outlet.
              </div>
            </div>

            <div className="shrink-0">
              <label htmlFor={switchId} className="inline-flex items-center cursor-pointer select-none">
                <input
                  id={switchId}
                  type="checkbox"
                  className="sr-only"
                  checked={enabled}
                  disabled={loading || saving}
                  onChange={(e) => onToggle(e.target.checked)}
                />
                <span
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    enabled ? "bg-emerald-400" : "bg-gray-300"
                  } ${(loading || saving) ? "opacity-60" : "opacity-100"}`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                      enabled ? "translate-x-5" : "translate-x-1"
                    }`}
                  />
                </span>
              </label>
            </div>
          </div>

          {error && (
            <div className="mt-3 text-sm text-red-600">{error}</div>
          )}
          {(loading || saving) && (
            <div className="mt-2 text-xs text-gray-500">
              {loading ? "Memuat..." : "Menyimpan..."}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
