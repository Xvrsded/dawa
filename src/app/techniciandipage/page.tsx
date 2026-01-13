"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function Techniciandipage() {
  const router = useRouter();

  useEffect(() => {
    // Redirect to the main technician page
    router.replace("/technician");
  }, [router]);

  return (
    <div className="min-h-screen bg-[#f5f7fb] flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#1283e3] mx-auto mb-4"></div>
        <p className="text-gray-600">Mengalihkan ke halaman teknisi...</p>
      </div>
    </div>
  );
}
