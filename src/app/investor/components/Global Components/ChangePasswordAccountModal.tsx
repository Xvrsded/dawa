"use client";

import { LockIcon, EyeIcon, EyeOffIcon, CheckCircleIcon } from "lucide-react";
import { useState } from "react";

interface ChangePasswordAccountModalProps {
  showPasswordModal: boolean;
  setShowPasswordModal: (show: boolean) => void;
  passwordSubmitting: boolean;
  setPasswordSubmitting: (submitting: boolean) => void;
  passwordSuccess: boolean;
  setPasswordSuccess: (success: boolean) => void;
  passwordError: string | null;
  setPasswordError: (error: string | null) => void;
  newPassword: string;
  setNewPassword: (password: string) => void;
  confirmPassword: string;
  setConfirmPassword: (password: string) => void;
  showPasswords: boolean;
  setShowPasswords: (show: boolean) => void;
}

export default function ChangePasswordAccountModal({
  showPasswordModal,
  setShowPasswordModal,
  passwordSubmitting,
  setPasswordSubmitting,
  passwordSuccess,
  setPasswordSuccess,
  passwordError,
  setPasswordError,
  newPassword,
  setNewPassword,
  confirmPassword,
  setConfirmPassword,
  showPasswords,
  setShowPasswords,
}: ChangePasswordAccountModalProps) {
  if (!showPasswordModal) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
        onClick={() => {
          if (!passwordSubmitting) {
            setShowPasswordModal(false);
          }
        }}
      />
      <div className="fixed z-50 inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-md w-[95%]">
        <div className="relative bg-white rounded-3xl shadow-2xl border border-[#e6eef7] overflow-hidden transform transition-all duration-500 ease-out">
          {/* Header with animated gradient */}
          <div className="relative h-24 bg-gradient-to-br from-[#1283e3] via-[#0f6bb8] to-[#1a7fc4] bg-[length:300%_300%] animate-gradient-shift">
            <div className="absolute inset-0 bg-black/10"></div>
            <div className="absolute inset-0 bg-gradient-to-t from-transparent to-white/20"></div>
            
            {/* Close button */}
            <button
              type="button"
              onClick={() => {
                if (!passwordSubmitting) {
                  setShowPasswordModal(false);
                }
              }}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center text-white hover:bg-white/30 transition-all duration-200 cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            
            {/* Header content */}
            <div className="absolute bottom-4 left-6 right-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
                  <LockIcon className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-xl font-bold text-white">Ubah Password</h3>
              </div>
            </div>
          </div>
          
          {/* Content */}
          <div className="px-6 pb-6 pt-6">
            {passwordSuccess ? (
              <div className="py-8 flex flex-col items-center justify-center text-center">
                <div className="w-20 h-20 bg-gradient-to-br from-green-400 to-green-600 rounded-full flex items-center justify-center mb-6 ring-8 ring-green-50 shadow-lg">
                  <CheckCircleIcon className="w-10 h-10 text-white animate-bounce-short" />
                </div>
                <h4 className="text-2xl font-bold text-gray-900 mb-3">
                  Password Diperbarui!
                </h4>
                <p className="text-gray-600 leading-relaxed max-w-sm">
                  Password baru Anda telah berhasil disimpan.<br />
                  Sesi login Anda tetap aktif.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Default password button */}
                <div className="flex justify-start">
                  <button
                    type="button"
                    onClick={() => {
                      setNewPassword("P@sswoD!1");
                      setConfirmPassword("P@sswoD!1");
                      setPasswordError(null);
                    }}
                    className="text-xs uppercase tracking-wider font-bold px-3 py-2 bg-amber-50 text-amber-600 border border-amber-200 rounded-lg hover:bg-amber-100 transition-all duration-200 cursor-pointer"
                  >
                    Set Default: P@sswoD!1
                  </button>
                </div>

                {/* Password fields */}
                <div className="space-y-4">
                  <div className="group">
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Password Baru
                    </label>
                    <div className="relative">
                      <input
                        type={showPasswords ? "text" : "password"}
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent transition-all duration-200 text-gray-900 placeholder-gray-400 pr-12"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimal 4 karakter"
                        disabled={passwordSubmitting}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswords(!showPasswords)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#1283e3] transition-colors p-1"
                      >
                        {showPasswords ? <EyeOffIcon className="w-5 h-5" /> : <EyeIcon className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>

                  <div className="group">
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Konfirmasi Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPasswords ? "text" : "password"}
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent transition-all duration-200 text-gray-900 placeholder-gray-400 pr-12"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Ulangi password baru"
                        disabled={passwordSubmitting}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswords(!showPasswords)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#1283e3] transition-colors p-1"
                      >
                        {showPasswords ? <EyeOffIcon className="w-5 h-5" /> : <EyeIcon className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Error message */}
                {passwordError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm animate-fade-in">
                    {passwordError}
                  </div>
                )}

                {/* Action buttons */}
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowPasswordModal(false)}
                    className="flex-1 px-6 py-3 bg-gray-100 text-gray-700 font-semibold rounded-xl hover:bg-gray-200 transition-all duration-200 cursor-pointer"
                    disabled={passwordSubmitting}
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (newPassword !== confirmPassword) {
                        setPasswordError("Konfirmasi password tidak cocok");
                        return;
                      }
                      if (newPassword.length < 4) {
                        setPasswordError("Password minimal 4 karakter");
                        return;
                      }

                      setPasswordSubmitting(true);
                      setPasswordError(null);
                      try {
                        const res = await fetch("/api/user/password", {
                          method: "PUT",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ newPassword }),
                        });
                        const json = await res.json().catch(() => ({}));
                        if (!res.ok) throw new Error(json.error || "Gagal mengubah password");
                        
                        setPasswordSuccess(true);
                        setTimeout(() => {
                           setShowPasswordModal(false);
                        }, 2000);
                      } catch (err: any) {
                        setPasswordError(err.message);
                      } finally {
                        setPasswordSubmitting(false);
                      }
                    }}
                    className="flex-1 px-6 py-3 bg-gradient-to-r from-[#1283e3] via-[#0f6bb8] to-[#1283e3] bg-[length:200%_100%] animate-gradient-shift text-white font-semibold rounded-xl hover:from-[#0f6bb8] hover:to-[#1283e3] transition-all duration-200 transform hover:scale-[1.02] shadow-lg disabled:opacity-60 disabled:cursor-not-allowed disabled:transform-none cursor-pointer"
                    disabled={passwordSubmitting}
                  >
                    {passwordSubmitting ? (
                      <span className="flex items-center justify-center gap-2">
                        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                        Menyimpan...
                      </span>
                    ) : (
                      "Simpan"
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}