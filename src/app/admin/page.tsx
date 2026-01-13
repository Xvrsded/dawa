"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../contexts/AuthContext";
import { useCashierState } from "./StateContext";

function CashierPageContent() {
  const { sidebarOpen, setSidebarOpen } = useCashierState();

  const [contentReady, setContentReady] = useState(false);

  const router = useRouter();
  const { user, logout, isLoading: authLoading } = useAuth();
  const [authTimeoutPassed, setAuthTimeoutPassed] = useState(false);

  useEffect(() => {
    if (!authLoading) {
      const normalized = String(user?.role || "").toLowerCase().replace(/\s+/g, " ").trim();
      const isSuperAdmin = normalized === "super admin" || normalized === "superadmin";
      if (!user || !isSuperAdmin) {
        router.push("/login");
      }
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    try {
      localStorage.setItem("sidebarOpen", String(sidebarOpen));
    } catch {}
  }, [sidebarOpen]);

  useEffect(() => {
    const timer = setTimeout(() => setContentReady(true), 200);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!authLoading) return;
    const t = setTimeout(() => setAuthTimeoutPassed(true), 3000);
    return () => clearTimeout(t);
  }, [authLoading]);

  if (authLoading && !authTimeoutPassed) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!contentReady) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-12 h-12 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin"></div>
          <p className="text-gray-600">Loading content...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Area Konten Utama */}
      <div className="flex-1 bg-white w-full"></div>
    </>
  );
}

export default function CashierPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <CashierPageContent />
    </Suspense>
  );
}
