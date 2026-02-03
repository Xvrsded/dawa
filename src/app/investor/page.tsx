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
        router.replace("/admin/data-master/user");
      } else if (role === "management" || role.includes("management")) {
        router.replace("/dashboard");
      } else if (role === "penjaga outlet" || role.includes("penjaga")) {
        router.replace("/cashier/POS");
      } else if (role.includes("warehouse")) {
        router.replace("/central-kitchen-warehouse");
      } else if (role.includes("teknisi")) {
        router.replace("/technician");
      } else {
        // Default fallback
        router.replace("/dashboard");
      }
      return;
    }

    // Jika role investor, arahkan ke dashboard investor
    router.replace("/investor/dashboard");
  }, [user, isLoading, router]);

  // Tidak render apa-apa karena langsung redirect
  return null;
}