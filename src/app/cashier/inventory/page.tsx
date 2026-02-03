"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";

export default function InventoryRedirectPage() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // Cek URL sebelumnya untuk redirect yang lebih smart
    const referrer = document.referrer;
    const previousPath = sessionStorage.getItem('previousPath');
    
    // Redirect berdasarkan dari mana user datang
    if (referrer.includes('/cashier/POS') || previousPath?.includes('/cashier/POS')) {
      router.replace("/cashier/POS");
    } else if (referrer.includes('/cashier/transaksi') || previousPath?.includes('/cashier/transaksi')) {
      router.replace("/cashier/transaksi/transaksi-pelanggan");
    } else if (referrer.includes('/cashier/inventory/laporan') || previousPath?.includes('/cashier/inventory/laporan')) {
      router.replace("/cashier/inventory/laporan");
    } else if (referrer.includes('/cashier/inventory/riwayat') || previousPath?.includes('/cashier/inventory/riwayat')) {
      router.replace("/cashier/inventory/riwayat");
    } else if (referrer.includes('/cashier/cash-flow') || previousPath?.includes('/cashier/cash-flow')) {
      router.replace("/cashier/cash-flow");
    } else if (referrer.includes('/cashier/absensi') || previousPath?.includes('/cashier/absensi')) {
      router.replace("/cashier/absensi");
    } else {
      // Default redirect ke POS (menu pertama di sidebar)
      router.replace("/cashier/POS");
    }
  }, [router, pathname]);

  // Simpan current path untuk referensi berikutnya
  useEffect(() => {
    sessionStorage.setItem('previousPath', pathname);
  }, [pathname]);

  // Tidak render apa-apa karena langsung redirect
  return null;
}
