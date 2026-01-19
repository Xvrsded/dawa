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
  const { user, reloadUser } = useAuth();
  const { showUserDetail, setShowUserDetail, sidebarOpen } = useCashierState();
  const detailCardRef = useRef<HTMLDivElement | null>(null);
  const [outletInfo, setOutletInfo] = useState<OutletInfo | null>(null);
  const [isLoadingOutlet, setIsLoadingOutlet] = useState(false);
  const [outletError, setOutletError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editFullName, setEditFullName] = useState<string>("");
  const [editPhone, setEditPhone] = useState<string>("");
  const [editEmail, setEditEmail] = useState<string>("");
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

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

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showUserDetail, setShowUserDetail]);

  const startEdit = () => {
    setEditFullName((user?.full_name as string) || "");
    setEditPhone(user?.phone || "");
    setEditEmail(user?.email || "");
    setSaveError(null);
    setIsEditing(true);
  };

  const cancelEdit = () => {
    setIsEditing(false);
    setSaveError(null);
  };

  const handleSave = async () => {
    if (!user?.id) {
      setSaveError("User ID tidak ditemukan");
      return;
    }

    try {
      setIsSaving(true);
      setSaveError(null);
      const res = await fetch(`/api/admin/user?id=${user.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: editFullName,
          phone: editPhone,
          email: editEmail,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        const msg = data?.message || "Gagal menyimpan profil";
        throw new Error(msg);
      }

      await reloadUser();
      setIsEditing(false);
    } catch (err: any) {
      setSaveError(err?.message || "Gagal menyimpan profil");
    } finally {
      setIsSaving(false);
    }
  };

  if (!showUserDetail) return null;

  const detailPositionClass = sidebarOpen
    ? "left-0 right-0 top-full mt-3"
    : "left-0 top-full mt-3";

  const arrowPositionClass = sidebarOpen ? "left-7" : "left-9";

  return (
    <div className="fixed inset-0 z-[9998] pointer-events-none">
      <div
        className={`absolute ${
          sidebarOpen ? "left-4" : "left-4"
        } bottom-20 pointer-events-auto`}
      >
        <div
          ref={detailCardRef}
          className={`relative ${detailPositionClass} z-[9999]`}
        >
          <div className="relative rounded-2xl bg-white/95 text-slate-700 shadow-2xl px-4 py-4 border border-white/40 backdrop-blur-md min-w-[260px] z-50">
            {/* Arrow */}
            <div
              className={`absolute ${arrowPositionClass} -top-2 w-4 h-4 bg-white border border-white/40 rotate-45 z-10`}
            ></div>
            {/* Content */}
            <div className="space-y-3 text-sm z-20">
              <div className="rounded-lg bg-slate-50 px-3 py-2 border border-slate-100 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-400 uppercase tracking-wide">
                    Profil
                  </p>
                  {isEditing ? (
                    <>
                      <div className="mt-1">
                        <label className="text-[11px] text-slate-500 font-semibold">
                          Nama Lengkap
                        </label>
                        <input
                          className="mt-0.5 w-full rounded-md border border-slate-200 px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                          value={editFullName}
                          onChange={(e) => setEditFullName(e.target.value)}
                          placeholder="Masukkan nama lengkap"
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <p
                        className="text-xs text-slate-800 mt-1"
                        title="Nama Kasir"
                      >
                        <span className="font-semibold">Nama:</span>{" "}
                        {profileSummary.name}
                      </p>
                      <p
                        className="text-xs text-slate-800 mt-1"
                        title="Username"
                      >
                        <span className="font-semibold">Username: </span> @
                        {profileSummary.username}
                      </p>
                    </>
                  )}
                </div>
                {!isEditing && (
                  <button
                    type="button"
                    onClick={startEdit}
                    className="ml-2 rounded-md bg-blue-500 px-2 py-1 text-[11px] font-semibold text-white hover:bg-blue-600"
                  >
                    Edit
                  </button>
                )}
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
                  {isEditing ? (
                    <>
                      <div className="mt-1">
                        <label className="text-[11px] text-slate-500 font-semibold">
                          Whatsapp
                        </label>
                        <input
                          className="mt-0.5 w-full rounded-md border border-slate-200 px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                          placeholder="Masukkan nomor Whatsapp"
                        />
                      </div>
                      <div className="mt-2">
                        <label className="text-[11px] text-slate-500 font-semibold">
                          Email
                        </label>
                        <input
                          className="mt-0.5 w-full rounded-md border border-slate-200 px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                          type="email"
                          value={editEmail}
                          onChange={(e) => setEditEmail(e.target.value)}
                          placeholder="Masukkan email"
                        />
                      </div>
                    </>
                  ) : (
                    <>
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
                    </>
                  )}
                  {isEditing && (
                    <div className="mt-3 flex items-center justify-end gap-2">
                      {saveError && (
                        <span className="flex-1 text-[11px] text-red-500 truncate">
                          {saveError}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={cancelEdit}
                        className="rounded-md border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                        disabled={isSaving}
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={handleSave}
                        className="rounded-md bg-green-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-green-700 disabled:opacity-60"
                        disabled={isSaving}
                      >
                        {isSaving ? "Menyimpan..." : "Simpan"}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
