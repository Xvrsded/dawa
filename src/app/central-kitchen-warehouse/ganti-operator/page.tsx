"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useRouter } from "next/navigation";

export default function GantiOperatorPage() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [sessionStart, setSessionStart] = useState<Date | null>(null);
  const [transactionCount, setTransactionCount] = useState(0);

  // Get user's first name
  const fullName = (user?.full_name as string) || user?.username || "";
  const firstName = fullName ? fullName.split(" ")[0] : user?.username || "";
  const initial = (firstName || "?").trim().charAt(0).toUpperCase() || "?";

  // Get session start time from loginTime
  useEffect(() => {
    if (user?.loginTime) {
      setSessionStart(new Date(user.loginTime));
    }
  }, [user]);

  // Calculate session duration
  const getSessionDuration = () => {
    if (!sessionStart) return "0 menit";
    const now = new Date();
    const diffMs = now.getTime() - sessionStart.getTime();
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    if (hours > 0) {
      return `${hours} jam ${minutes} menit`;
    }
    return `${minutes} menit`;
  };

  // Get session start time (18:00 of current day or previous day if before 18:00)
  const getSessionStartTime = () => {
    const now = new Date();
    const today = new Date(now);
    today.setHours(18, 0, 0, 0);

    // If current time is before 18:00, session started at 18:00 yesterday
    if (now.getTime() < today.getTime()) {
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      return yesterday;
    }
    return today;
  };

  // Format time to WIB
  const formatTimeWIB = (date: Date) => {
    return (
      date.toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Jakarta",
      }) + " WIB"
    );
  };

  // Count transactions from 18:00 to 18:00 next day
  useEffect(() => {
    const countTransactions = async () => {
      try {
        const res = await fetch("/api/transaction");
        const json = await res.json();

        if (res.ok && json.success && Array.isArray(json.data)) {
          const sessionStartTime = getSessionStartTime();
          const sessionEnd = new Date(sessionStartTime);
          sessionEnd.setDate(sessionEnd.getDate() + 1);

          const count = json.data.filter((tx: any) => {
            const txDate = new Date(tx.created_at);
            return txDate >= sessionStartTime && txDate < sessionEnd;
          }).length;

          setTransactionCount(count);
        }
      } catch (error) {
        console.error("Error counting transactions:", error);
      }
    };

    countTransactions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogout = () => {
    setShowLogoutModal(true);
  };

  const confirmLogout = () => {
    logout();
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-gray-100">
      <div className="p-6">
        <div className="max-w-4xl mx-auto">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  Ganti Operator Gudang
                </h1>
                <p className="text-gray-600 mt-1">
                  Ubah operator yang sedang aktif
                </p>
              </div>
            </div>

            {/* Current Operator */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mb-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                Operator Saat Ini
              </h3>
              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                  <span className="text-blue-600 font-bold text-lg">
                    {initial}
                  </span>
                </div>
                <div>
                  <p className="text-lg font-semibold text-gray-900">
                    {firstName || user?.username || "-"}
                  </p>
                  <p className="text-sm text-gray-600">
                    {user?.role || "Kasir"}
                  </p>
                </div>
                <div className="ml-auto">
                  <span className="inline-flex items-center px-4 py-1.5 rounded-full text-sm font-semibold bg-green-200 text-green-800">
                    Aktif
                  </span>
                </div>
              </div>
            </div>

            {/* Logout Button */}
            <div className="mb-6">
              <button
                onClick={handleLogout}
                className="w-full bg-red-600 hover:bg-red-700 text-white font-semibold py-3 px-4 rounded-lg transition-colors flex items-center justify-center space-x-2"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                  />
                </svg>
                <span>Logout</span>
              </button>
            </div>

            {/* Session Info */}
            <div className="bg-gray-50 rounded-lg p-4">
              <h4 className="font-medium text-gray-900 mb-2">Informasi Sesi</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div>
                  <p className="text-gray-600">Mulai Sesi</p>
                  <p className="font-medium text-gray-900">
                    {formatTimeWIB(getSessionStartTime())}
                  </p>
                </div>
                <div>
                  <p className="text-gray-600">Durasi</p>
                  <p className="font-medium text-gray-900">
                    {sessionStart ? getSessionDuration() : "0 menit"}
                  </p>
                </div>
                <div>
                  <p className="text-gray-600">Transaksi Hari Ini</p>
                  <p className="font-medium text-gray-900">
                    {transactionCount} Transaksi
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Logout Confirmation Modal */}
      {showLogoutModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <div className="text-center">
              <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-yellow-100 mb-4">
                <svg
                  className="h-6 w-6 text-yellow-600"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z"
                  />
                </svg>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                Konfirmasi Logout
              </h3>
              <p className="text-sm text-gray-500 mb-6">
                Apakah anda yakin ingin Logout dari Akun ini?
              </p>
              <div className="flex space-x-3">
                <button
                  onClick={() => setShowLogoutModal(false)}
                  className="flex-1 bg-gray-300 text-gray-700 py-2 px-4 rounded-md text-sm font-medium hover:bg-gray-400 transition-colors"
                >
                  Batal
                </button>
                <button
                  onClick={confirmLogout}
                  className="flex-1 bg-red-600 text-white py-2 px-4 rounded-md text-sm font-medium hover:bg-red-700 transition-colors"
                >
                  Ya
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
