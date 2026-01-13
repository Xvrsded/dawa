"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./contexts/AuthContext";

export default function Home() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading) {
      if (user) {
        // Redirect based on DB-driven user role
        const role = (user.role || "").toLowerCase();
        if (role === "management" || role === "super admin") {
          router.push("/dashboard");
        } else if (role === "penjaga outlet" || role === "cashier") {
          router.push("/cashier");
        } else if (
          role === "warehouse" ||
          role === "central-kitchen-warehouse"
        ) {
          router.push("/central-kitchen-warehouse");
        } else if (role === "teknisi" || role === "technician") {
          router.push("/technician");
        } else {
          // Jika role tidak dikenali, tetap arahkan ke dashboard management
          router.push("/dashboard");
        }
      } else {
        // No user logged in, redirect to login
        router.push("/login");
      }
    }
  }, [user, isLoading, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#f5f7fb] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#1283e3] mx-auto mb-4"></div>
          <p className="text-gray-600">Memuat...</p>
        </div>
      </div>
    );
  }

  return null;
}
