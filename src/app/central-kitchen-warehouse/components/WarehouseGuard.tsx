"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

interface WarehouseGuardProps {
  children: React.ReactNode;
}

interface SoToleranceData {
  id: string;
  tolerance_days: number;
  note: string | null;
  created_at: string;
  updated_at: string;
}

async function fetchTolerance(): Promise<SoToleranceData | null> {
  try {
    const res = await fetch("/api/warehouse/so-tolerance", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      // Body kosong artinya: mode read-only sesuai implementasi API
      body: JSON.stringify({}),
      cache: "no-store",
    });

    if (!res.ok) {
      return null;
    }

    const json = await res.json().catch(() => ({} as any));
    if (!json || !json.success || !json.data) {
      return null;
    }

    return json.data as SoToleranceData;
  } catch {
    return null;
  }
}

async function resetToleranceToZero(current: SoToleranceData | null) {
  try {
    const res = await fetch("/api/warehouse/so-tolerance", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tolerance_days: 0,
        note: current?.note ?? null,
      }),
    });

    if (!res.ok) {
      throw new Error("Failed to reset tolerance");
    }

    const json = await res.json().catch(() => ({} as any));
    if (!json || !json.success) {
      throw new Error("Failed to reset tolerance");
    }

    return true;
  } catch {
    return false;
  }
}

function isToleranceExpired(data: SoToleranceData | null): boolean {
  if (!data) return false;
  const days = Number(data.tolerance_days) || 0;
  if (days <= 0) return false;

  const updatedAt = new Date(data.updated_at ?? data.created_at);
  if (Number.isNaN(updatedAt.getTime())) return false;

  const expiry = new Date(updatedAt);
  expiry.setDate(expiry.getDate() + days);

  const now = new Date();
  return now > expiry;
}

export default function WarehouseGuard({ children }: WarehouseGuardProps) {
  const [checked, setChecked] = useState(false);
  const [lastData, setLastData] = useState<SoToleranceData | null>(null);
  const hasShownRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      const data = await fetchTolerance();
      if (cancelled) return;

      setLastData(data);
      setChecked(true);

      if (!hasShownRef.current && isToleranceExpired(data)) {
        hasShownRef.current = true;

        toast.warning("Toleransi SO sudah melewati batas", {
          position: "top-right",
          action: {
            label: "Reset",
            onClick: async () => {
              const ok = await resetToleranceToZero(data);
              if (ok) {
                setLastData((prev) =>
                  prev
                    ? {
                        ...prev,
                        tolerance_days: 0,
                      }
                    : prev
                );
                toast.success("Toleransi SO berhasil direset ke 0", {
                  position: "top-right",
                });
              } else {
                toast.error("Gagal mereset toleransi SO", {
                  position: "top-right",
                });
              }
            },
          },
        });
      }
    };

    run();

    return () => {
      cancelled = true;
    };
  }, []);

  return <>{children}</>;
}
