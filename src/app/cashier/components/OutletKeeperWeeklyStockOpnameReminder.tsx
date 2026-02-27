"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { useAuth } from "@/app/contexts/AuthContext";
import ModalBase from "./ModalBase";

export default function OutletKeeperWeeklyStockOpnameReminder() {
  const { user, isLoading } = useAuth();
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isLoading) return;

    const role = (user?.role || "")
      .toString()
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();

    if (!user || !role.includes("penjaga")) {
      setShow(false);
      return;
    }

    let cancelled = false;

    const getJakartaDateKey = () =>
      new Date().toLocaleDateString("en-CA", {
        timeZone: "Asia/Jakarta",
      });

    const isSaturdayAt23WIB = () => {
      const now = new Date();

      const weekday = now.toLocaleString("en-US", {
        timeZone: "Asia/Jakarta",
        weekday: "short",
      });

      const hour = Number(
        now.toLocaleString("en-US", {
          timeZone: "Asia/Jakarta",
          hour: "2-digit",
          hour12: false,
        })
      );

      return weekday === "Sat" && hour === 23;
    };

    const tick = async () => {
      if (!isSaturdayAt23WIB()) {
        setShow(false);
        return;
      }

      const today = getJakartaDateKey();

      try {
        const res = await fetch(
          `/api/stock-opname?status=success&so_category=bahan_baku_mingguan`,
          { cache: "no-store" }
        );
        const json = await res.json().catch(() => ({}));
        if (cancelled) return;

        if (!res.ok || !json?.success || !Array.isArray(json?.data)) {
          // Jika API gagal, jangan mematikan popup secara permanen.
          return;
        }

        const hasReportedToday = json.data.some((row: any) => {
          const createdAtKey = row?.created_at
            ? new Date(row.created_at).toLocaleDateString("en-CA", {
                timeZone: "Asia/Jakarta",
              })
            : "";

          if (createdAtKey) return createdAtKey === today;

          const fallbackOpnameKey = row?.opname_date
            ? new Date(row.opname_date).toLocaleDateString("en-CA", {
                timeZone: "Asia/Jakarta",
              })
            : "";
          return fallbackOpnameKey === today;
        });

        // Hanya boleh muncul di hari Sabtu jam 23:00 WIB.
        setShow(!hasReportedToday);
      } catch (e) {
        // Jika network error, jangan mematikan popup secara permanen.
        return;
      }
    };

    tick();
    const intervalId = window.setInterval(tick, 60 * 1000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [user, isLoading]);

  const onClose = () => setShow(false);

  return (
    <ModalBase show={show} zIndex={95} onBackdropClick={onClose}>
      <div className="bg-white rounded-xl w-full max-w-md p-6 shadow-2xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-amber-100">
            <AlertTriangle className="w-5 h-5 text-amber-600" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-semibold text-slate-900">
              Pengingat Stock Opname Mingguan
            </div>
            <div className="text-sm text-slate-600">
              Anda belum melakukan Stock Opname Bahan Baku Mingguan
            </div>
          </div>
        </div>

        <div className="text-sm text-slate-700">
          Silakan selesaikan laporan Stock Opname Mingguan hari ini. Reminder ini akan
          muncul kembali setiap 1 menit sampai laporan berhasil dikirim.
        </div>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold transition-colors"
          >
            Mengerti
          </button>
        </div>
      </div>
    </ModalBase>
  );
}
