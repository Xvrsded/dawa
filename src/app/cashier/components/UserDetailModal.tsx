"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/app/contexts/AuthContext";
import { useCashierState } from "../StateContext";

type OutletInfo = {
  id?: string | null;
  name?: string | null;
  code?: string | null;
  address?: string | null;
  phone?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  gps_tolerance_meters?: number | null;
};

export default function UserDetailModal() {
  const { user } = useAuth();
  const { showUserDetail, setShowUserDetail, sidebarOpen } = useCashierState();
  const detailCardRef = useRef<HTMLDivElement | null>(null);
  const [outletInfo, setOutletInfo] = useState<OutletInfo | null>(null);
  const [isLoadingOutlet, setIsLoadingOutlet] = useState(false);
  const [outletError, setOutletError] = useState<string | null>(null);

  const fullName = (user?.full_name as string) || user?.username || "";
  const firstName = fullName ? fullName.split(" ")[0] : user?.username || "";
  const phone = user?.phone || "";
  const initial = (firstName || "?").trim().charAt(0).toUpperCase() || "?";

  const profileSummary = {
    name: fullName || "-",
    username: user?.username || "-",
    role: user?.role || "-",
    phone: phone || "-",
    email: user?.email || "-",
  };

  const fetchOutletInfo = useCallback(async () => {
    try {
      setIsLoadingOutlet(true);
      setOutletError(null);
      const response = await fetch("/api/outlet/current", {
        cache: "no-store",
      });
      if (!response.ok) {
        throw new Error("Gagal memuat data outlet");
      }
      const data = await response.json();
      const outletData = data?.data ?? data?.outlet ?? data ?? null;
      if (!outletData) {
        setOutletError("Data outlet tidak tersedia.");
        setOutletInfo(null);
        return;
      }
      setOutletInfo(outletData);
    } catch (error) {
      setOutletError(
        error instanceof Error ? error.message : "Gagal memuat data outlet"
      );
    } finally {
      setIsLoadingOutlet(false);
    }
  }, []);

  useEffect(() => {
    if (showUserDetail && !outletInfo && !isLoadingOutlet && !outletError) {
      fetchOutletInfo();
    }
  }, [
    showUserDetail,
    outletInfo,
    isLoadingOutlet,
    outletError,
    fetchOutletInfo,
  ]);

  useEffect(() => {
    if (!showUserDetail) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (detailCardRef.current && !detailCardRef.current.contains(target)) {
        setShowUserDetail(false);
      }
    };

    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [showUserDetail, setShowUserDetail]);

  if (!showUserDetail) return null;

  const detailPositionClass = sidebarOpen
    ? "left-0 right-0 top-full mt-3"
    : "left-0 top-full mt-3 ";

  const arrowPositionClass = sidebarOpen ? "left-6 lg:left-9" : "left-3";

  return (
    <div className="fixed inset-0 z-[9998] pointer-events-none">
      <div
        className={`absolute ${
          sidebarOpen ? "left-4 top-18 lg:top-23" : "top-19 lg:top-21 left-3 sm:block hidden"
        } pointer-events-auto`}
      >
        <div
          ref={detailCardRef}
          className={`relative ${detailPositionClass} z-[9999]`}
        >
          <div className="relative rounded-2xl bg-white/95 text-slate-700 shadow-2xl px-4 py-4 border border-white/40 backdrop-blur-md min-w-[260px] max-w-[320px] sm:max-w-[360px] z-50">
            {/* Arrow */}
            <div
              className={`absolute ${arrowPositionClass} -top-2 w-4 h-4 bg-white/95 border border-white/40 rotate-45 z-10`}
            ></div>
            {/* Content */}
            <div className="space-y-3 text-sm z-20 whitespace-normal break-words">
              <div className="rounded-lg bg-slate-50 px-3 py-2 border border-slate-100">
                <p className="text-xs text-slate-400 uppercase tracking-wide">
                  Profil
                </p>
                <p className="text-xs text-slate-800 mt-1" title="Nama Kasir">
                  <span className="font-semibold">Nama:</span>{" "}
                  {profileSummary.name}
                </p>
                <p className="text-xs text-slate-800 mt-1" title="Username">
                  <span className="font-semibold">Username:</span> @
                  {profileSummary.username}
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2">
                <div className="rounded-lg bg-slate-50 px-3 py-2 border border-slate-100">
                  <p className="text-xs text-slate-400 uppercase">Role</p>
                  <p
                    className="text-xs font-medium text-slate-700 mt-1"
                    title="Role"
                  >
                    <span className="font-semibold">Role:</span>{" "}
                    {profileSummary.role}
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50 px-3 py-2 border border-slate-100">
                  <p className="text-xs text-slate-400 uppercase">Kontak</p>
                  <p
                    className="text-xs font-medium text-slate-700 mt-1"
                    title="Whatsapp User"
                  >
                    <span className="font-semibold">Whatsapp:</span>{" "}
                    {profileSummary.phone}
                  </p>
                  {profileSummary.email !== "-" && (
                    <p
                      className="text-xs text-slate-500 mt-0.5"
                      title="Email User"
                    >
                      <span className="font-semibold">Email:</span>{" "}
                      {profileSummary.email}
                    </p>
                  )}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 px-3 py-2 border border-slate-100">
                <p className="text-xs text-slate-400 uppercase mb-1">Outlet</p>
                {isLoadingOutlet ? (
                  <p className="text-slate-500">Memuat data outlet...</p>
                ) : outletError ? (
                  <p className="text-red-500 text-xs">{outletError}</p>
                ) : outletInfo ? (
                  <div className="space-y-1">
                    <p
                      className="text-xs font-medium text-slate-700"
                      title="Nama Outlet"
                    >
                      <span className="font-semibold">Nama:</span>{" "}
                      {outletInfo?.name || "-"}
                    </p>
                    {outletInfo?.code && (
                      <p className="text-xs text-slate-500" title="Kode Outlet">
                        <span className="font-semibold">Kode:</span>{" "}
                        {outletInfo.code}
                      </p>
                    )}
                    {outletInfo?.address && (
                      <p
                        className="text-xs text-slate-500 leading-snug"
                        title="Alamat Outlet"
                      >
                        <span className="font-semibold">Alamat:</span>{" "}
                        {outletInfo.address}
                      </p>
                    )}
                    {outletInfo?.phone && (
                      <p
                        className="text-xs text-slate-500"
                        title="Whatsapp Outlet"
                      >
                        <span className="font-semibold">Whatsapp:</span>{" "}
                        {outletInfo.phone}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-slate-500 text-xs">
                    Data outlet tidak tersedia.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
