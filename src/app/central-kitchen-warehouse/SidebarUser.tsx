"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "../contexts/AuthContext";
import { useCashierState } from "./StateContext";

export default function SidebarUser({ sidebarOpen }: { sidebarOpen: boolean }) {
  const { user } = useAuth();
  const { setShowLogoutConfirm, setIsLogoutOpening } = useCashierState();

  const fullName = (user?.full_name as string) || user?.username || "";
  const firstName = fullName ? fullName.split(" ")[0] : user?.username || "";
  const phone = user?.phone || "";
  const initial = (firstName || "?").trim().charAt(0).toUpperCase() || "?";

  const [warehouseName, setWarehouseName] = useState<string>("");
  const [warehouseAddress, setWarehouseAddress] = useState<string>("");
  const [showProfileModal, setShowProfileModal] = useState(false);

  useEffect(() => {
    const loadWarehouseProfile = async () => {
      try {
        const res = await fetch("/api/warehouse/profile");
        const json = await res.json().catch(() => null as any);
        if (!res.ok || !json?.success || !json.data) return;

        const name = (json.data.warehouse_name as string) || "";
        const addr = (json.data.warehouse_address as string) || "";
        if (name) {
          setWarehouseName(name);
        }
        if (addr) {
          setWarehouseAddress(addr);
        }
      } catch {
        // Jika gagal, biarkan kosong (tidak menampilkan nama gudang)
      }
    };

    loadWarehouseProfile();
  }, []);

  const profileModal =
    showProfileModal &&
    typeof document !== "undefined" &&
    createPortal(
      <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50">
        <div className="bg-white rounded-xl shadow-xl max-w-sm w-[90%] p-5">
          <div className="flex items-start justify-between mb-3">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 mb-1">
                {fullName || "-"}
              </h2>
              <p className="text-sm text-gray-700 mb-1">
                <span className="font-medium">No. Telp:</span> {phone || "-"}
              </p>
              {warehouseName && (
                <p className="text-sm text-gray-700 mb-1">
                  <span className="font-medium">Gudang:</span> {warehouseName}
                </p>
              )}
              {warehouseAddress && (
                <p className="text-sm text-gray-700">
                  <span className="font-medium">Alamat:</span> {warehouseAddress}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowProfileModal(false)}
              className="text-gray-400 hover:text-gray-600 text-lg leading-none ml-3"
            >
              &times;
            </button>
          </div>
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={() => setShowProfileModal(false)}
              className="px-4 py-1.5 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>,
      document.body
    );

  return (
    <div className="bg-gradient-to-br from-[#1283e3] to-[#0f6bb8] p-4 lg:p-6 relative overflow-visible flex-shrink-0">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-20">
        <div className="absolute top-0 right-0 w-20 h-20 bg-white transform rotate-45"></div>
        <div className="absolute bottom-0 left-0 w-16 h-16 bg-white transform rotate-12"></div>
        <div className="absolute top-1/2 right-1/4 w-12 h-12 bg-white transform rotate-45"></div>
      </div>

      <div className="relative z-10">
        {/* Trigger: avatar + username membuka popup profile */}
        <button
          type="button"
          onClick={() => setShowProfileModal(true)}
          className={`w-full flex items-center ${
            sidebarOpen ? "space-x-3" : "justify-center"
          } mb-1 focus:outline-none`}
        >
          <div className="w-10 h-10 lg:w-12 lg:h-12 bg-white/20 rounded-full flex-shrink-0 flex items-center justify-center overflow-hidden">
            <span className="text-white font-bold text-sm lg:text-lg">
              {initial}
            </span>
          </div>
          <div className={`${sidebarOpen ? "block text-left" : "hidden"}`}>
            <p className="text-white text-sm lg:text-[16px] font-semibold truncate">
              {fullName || "-"}
            </p>
          </div>
        </button>

      </div>

      {/* Profile Modal via portal (di-render di document.body supaya tidak kehalang sidebar/menu) */}
      {profileModal}
    </div>
  );
}
