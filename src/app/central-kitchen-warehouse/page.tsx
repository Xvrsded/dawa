"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../contexts/AuthContext";

export default function CentralKitchenWarehousePage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading) {
      const role = (user?.role as string) || "";
      const roleLc = role.toLowerCase();
      const allowed =
        roleLc === "warehouse" || roleLc === "central-kitchen-warehouse";
      if (!user || !allowed) {
        router.push("/login");
        return;
      }

      router.replace("/central-kitchen-warehouse/forecast/forecasting-warehouse");
    }
  }, [user, isLoading, router]);

  return (
    <div className="min-h-screen bg-[#f5f7fb] flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#1283e3] mx-auto mb-4"></div>
        <span className="sr-only">Memuat...</span>
      </div>
    </div>
  );
}