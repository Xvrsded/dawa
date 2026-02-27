"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { useAuth } from "@/app/contexts/AuthContext";
import ModalBase from "./ModalBase";

export default function OutletKeeperNightReportReminder() {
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

    if (!user || !role.includes("penjaga")) return;

    const getJakartaParts = () => {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        weekday: "short",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).formatToParts(new Date());

      const get = (type: string) => parts.find((p) => p.type === type)?.value || "";
      const yyyy = get("year");
      const mm = get("month");
      const dd = get("day");
      const weekday = get("weekday");
      const hh = parseInt(get("hour"), 10);
      const min = parseInt(get("minute"), 10);
      return { dateKey: `${yyyy}-${mm}-${dd}`, weekday, hour: hh, minute: min };
    };

    const shouldShowNow = () => {
      const { dateKey, weekday, hour, minute } = getJakartaParts();
      const userId = user.id || "anonymous";
      const storageKey = `reminder-penjaga-outlet-23wib-${userId}-${dateKey}`;
      const alreadyShown = window.localStorage.getItem(storageKey) === "1";
      if (alreadyShown) return false;

      // Hindari double popup dengan reminder SO mingguan yang aktif khusus Sabtu jam 23:00 WIB.
      if (weekday === "Sat" && hour === 23) return false;

      if (hour > 23) return true;
      if (hour < 23) return false;
      return minute >= 0;
    };

    const markShown = () => {
      const { dateKey } = getJakartaParts();
      const userId = user.id || "anonymous";
      window.localStorage.setItem(`reminder-penjaga-outlet-23wib-${userId}-${dateKey}`, "1");
    };

    const checkAndShow = () => {
      if (shouldShowNow()) {
        markShown();
        setShow(true);
      }
    };

    checkAndShow();
    const intervalId = window.setInterval(checkAndShow, 60 * 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [user, isLoading]);

  const onClose = () => setShow(false);

  return (
    <ModalBase show={show} zIndex={90} onBackdropClick={onClose}>
      <div className="bg-white rounded-xl w-full max-w-md p-6 shadow-2xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-amber-100">
            <AlertTriangle className="w-5 h-5 text-amber-600" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-semibold text-slate-900">Pengingat Laporan Mingguan</div>
            <div className="text-sm text-slate-600">Sudah jam 23:00 WIB</div>
          </div>
        </div>

        <div className="text-sm text-slate-700">
          Pastikan laporan Stock Opname Bahan Baku mingguan sudah dikerjakan sebelum hari berganti.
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
