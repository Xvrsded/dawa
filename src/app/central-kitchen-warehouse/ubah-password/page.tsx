"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { LockIcon, EyeIcon, EyeSlashIcon, CheckCircleIcon, AlertTriangleIcon } from "../../components/Icons";

export default function UbahPasswordPage() {
  const router = useRouter();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!newPassword || newPassword.length < 4) {
      setError("Password baru minimal 4 karakter");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Konfirmasi password tidak cocok");
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch("/api/user/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        setSuccess("Password berhasil diubah!");
        setNewPassword("");
        setConfirmPassword("");
        
        // Redirect after success (optional, or just stay)
        // setTimeout(() => router.push("/central-kitchen-warehouse"), 2000);
      } else {
        setError(data.error || "Gagal mengubah password");
      }
    } catch (err) {
      setError("Terjadi kesalahan sistem");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50/50 p-4 md:p-8 flex flex-col items-center justify-start pt-10 md:pt-16">
      
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {/* Header Sederhana */}
        <div className="px-6 py-5 border-b border-gray-100 bg-white flex items-center gap-4">
          <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center text-blue-600">
             <LockIcon className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-gray-900">Ubah Password</h1>
            <p className="text-sm text-gray-500">Amankan akun Anda</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 md:p-8 space-y-6">
          
          {/* Notifications */}
          {error && (
            <div className="p-4 bg-red-50 text-red-700 text-sm rounded-xl border border-red-100 flex items-start gap-3">
              <AlertTriangleIcon className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-4 bg-green-50 text-green-700 text-sm rounded-xl border border-green-100 flex items-start gap-3">
              <CheckCircleIcon className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          {/* Inputs */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-gray-700">Password Baru</label>
              <div className="relative">
                <input
                  type={showPasswords ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-4 py-2.5 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm text-gray-800"
                  placeholder="Min. 4 karakter"
                  disabled={isSubmitting}
                />
                <button
                  type="button"
                  onClick={() => setShowPasswords(!showPasswords)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showPasswords ? <EyeSlashIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-gray-700">Konfirmasi Password</label>
              <input
                type={showPasswords ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-4 py-2.5 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm text-gray-800"
                placeholder="Ulangi password"
                disabled={isSubmitting}
              />
            </div>

            {/* Default Password Quick Action */}
            <div className="pt-1">
               <button 
                 type="button"
                 onClick={() => {
                   setNewPassword("P@sswoD!");
                   setConfirmPassword("P@sswoD!");
                   setShowPasswords(true);
                   setError(null);
                 }}
                 className="text-xs text-blue-600 hover:text-blue-700 font-medium hover:underline flex items-center gap-1"
               >
                 <span>⚡ Gunakan password default (P@sswoD!)</span>
               </button>
            </div>
          </div>

          {/* Actions */}
          <div className="pt-2 flex flex-col-reverse sm:flex-row gap-3">
             <button
              type="button"
              onClick={() => {
                  setNewPassword("");
                  setConfirmPassword("");
                  setError(null);
                  setSuccess(null);
              }}
              disabled={isSubmitting}
              className="flex-1 px-4 py-2.5 bg-white border border-gray-300 text-gray-700 font-semibold rounded-lg hover:bg-gray-50 transition-colors text-sm disabled:opacity-50"
            >
              Reset
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-sm transition-colors disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm"
            >
              {isSubmitting ? (
                 <>
                   <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                   <span>Menyimpan...</span>
                 </>
              ) : (
                 <span>Simpan Password</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
