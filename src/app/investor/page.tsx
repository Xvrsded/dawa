"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../contexts/AuthContext";

export default function InvestorPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    // Jika masih loading, tunggu dulu
    if (isLoading) return;

    // Jika tidak ada user, arahkan ke login
    if (!user) {
      router.push("/login");
      return;
    }

    // Cek role user
    const role = (user?.role || "").toLowerCase().trim();

    // Jika role bukan investor, arahkan ke halaman yang sesuai
    if (role !== "investor") {
      if (role === "super admin" || role === "superadmin") {
        router.push("/admin/data-master/user");
      } else if (role === "management" || role.includes("management")) {
        router.push("/dashboard");
      } else if (role === "penjaga outlet" || role.includes("penjaga")) {
        router.push("/cashier/POS");
      } else if (role.includes("warehouse")) {
        router.push("/central-kitchen-warehouse");
      } else if (role.includes("teknisi")) {
        router.push("/technician");
      } else {
        // Default fallback
        router.push("/dashboard");
      }
      return;
    }

    // Jika role investor, arahkan ke dashboard investor
    router.push("/investor/dashboard");
  }, [user, isLoading, router]);

  // Tampilkan loading screen
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#1283e3] via-[#0f6bb8] to-[#0a5a9a] flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white mx-auto mb-4"></div>
        <p className="text-white text-lg">Mengarahkan ke Dashboard Investor...</p>
      </div>
    </div>
  );
}