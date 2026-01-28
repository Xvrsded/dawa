"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";

export default function InventoryRedirectPage() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // Redirect ke halaman inventory root untuk menghindari loop
    if (pathname !== "/cashier/inventory") {
      router.replace("/cashier/inventory");
    }
  }, [router, pathname]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
        <p className="text-gray-600">Mengarahkan ke halaman inventory...</p>
      </div>
    </div>
  );
}
