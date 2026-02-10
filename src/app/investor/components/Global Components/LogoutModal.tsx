"use client";

import { LogOutIcon } from "lucide-react";

interface LogoutModalProps {
  showLogoutConfirm: boolean;
  setShowLogoutConfirm: (show: boolean) => void;
  logout: () => void;
}

export default function LogoutModal({
  showLogoutConfirm,
  setShowLogoutConfirm,
  logout,
}: LogoutModalProps) {
  if (!showLogoutConfirm) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-black/30"
        onClick={() => setShowLogoutConfirm(false)}
      />
      <div className="fixed z-50 inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-sm w-[90%]">
        <div className="bg-white rounded-2xl shadow-xl border border-[#e6eef7] overflow-hidden">
          <div className="p-6 text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-100 flex items-center justify-center">
              <LogOutIcon className="w-8 h-8 text-red-600" />
            </div>
            <h3 className="text-lg font-semibold text-[#1d2430] mb-2">
              Konfirmasi Logout
            </h3>
            <p className="text-[#7a8190] mb-6">
              Apakah Anda yakin ingin keluar dari akun ini?
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowLogoutConfirm(false)}
                className="flex-1 px-4 py-2 text-[#7a8190] border border-[#e6eef7] rounded-lg hover:bg-[#f8fafc] transition-colors"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  setShowLogoutConfirm(false);
                  logout();
                }}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}