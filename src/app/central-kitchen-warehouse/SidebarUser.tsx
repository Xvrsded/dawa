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
        <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-[90%] overflow-hidden transition-all">
          {/* Header dengan Gradient / Background Tipis */}
          <div className="relative h-20 bg-gradient-to-r from-blue-500 to-indigo-600">
            <button
              type="button"
              onClick={() => setShowProfileModal(false)}
              className="absolute top-3 right-3 p-1.5 rounded-full bg-white/20 text-white hover:bg-white/40 transition-colors backdrop-blur-md"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Content Section */}
          <div className="px-6 pb-6 pt-1">
            <div className="relative -mt-12 mb-4 flex justify-center">
              {/* Avatar Placeholder */}
              <div className="w-20 h-20 bg-white rounded-2xl shadow-lg flex items-center justify-center border-4 border-white overflow-hidden">
                <div className="w-full h-full bg-blue-50 flex items-center justify-center text-blue-600 font-bold text-2xl uppercase">
                  {(fullName || "U").charAt(0)}
                </div>
              </div>
            </div>

            <div className="text-center mb-6">
              <h2 className="text-xl font-bold text-gray-900 leading-tight">
                {fullName || "Informasi User"}
              </h2>
            </div>

            <div className="space-y-4">
              {/* Detail Item: Telepon */}
              <div className="flex items-center gap-4 p-3 rounded-2xl bg-gray-50 hover:bg-gray-100 transition-colors">
                <div className="p-2 bg-white rounded-xl shadow-sm text-blue-500">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                  </svg>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-gray-400 tracking-tight">No. Telepon</p>
                  <p className="text-sm font-semibold text-gray-700">{phone || "-"}</p>
                </div>
              </div>

              {/* Detail Item: Gudang */}
              {warehouseName && (
                <div className="flex items-center gap-4 p-3 rounded-2xl bg-gray-50 hover:bg-gray-100 transition-colors">
                  <div className="p-2 bg-white rounded-xl shadow-sm text-indigo-500">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-gray-400 tracking-tight">Gudang</p>
                    <p className="text-sm font-semibold text-gray-700">{warehouseName}</p>
                  </div>
                </div>
              )}

              {/* Detail Item: Alamat */}
              {warehouseAddress && (
                <div className="flex items-start gap-4 p-3 rounded-2xl bg-gray-50 hover:bg-gray-100 transition-colors">
                  <div className="p-2 bg-white rounded-xl shadow-sm text-rose-500 mt-0.5">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-gray-400 tracking-tight">Alamat</p>
                    <p className="text-sm font-semibold text-gray-700 leading-relaxed">{warehouseAddress}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-8">
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="w-full py-3 px-4 rounded-2xl bg-gray-900 text-white text-sm font-bold shadow-lg hover:bg-gray-800 transition-all active:scale-[0.98]"
              >
                Tutup Profil
              </button>
            </div>
          </div>
        </div>
      </div>,
      document.body
    );


  return (
    <div className="bg-gradient-to-br from-[#1283e3] to-[#0f6bb8] p-4 lg:p-6 relative overflow-visible flex-shrink-0">
      <div className="absolute inset-0 opacity-20">
        <div className="absolute top-0 right-0 w-20 h-20 bg-white transform rotate-45"></div>
        <div className="absolute bottom-0 left-0 w-16 h-16 bg-white transform rotate-12"></div>
        <div className="absolute top-1/2 right-1/4 w-12 h-12 bg-white transform rotate-45"></div>
      </div>
      <div className="relative z-10">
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
      {profileModal}
    </div>
  );
}
