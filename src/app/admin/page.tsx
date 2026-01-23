"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../contexts/AuthContext";
import { useCashierState } from "./StateContext";
import Link from "next/link";

function StatCard({ title, value, icon, colorClass }: { title: string; value: string | number; icon: string; colorClass: string }) {
  return (
    <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 flex items-center gap-5 hover:shadow-xl hover:shadow-blue-500/5 transition-all group border-b-4 border-b-transparent hover:border-b-blue-500">
      <div className={`w-16 h-16 rounded-2xl ${colorClass} flex items-center justify-center text-3xl shadow-inner group-hover:scale-110 transition-transform`}>
        {icon}
      </div>
      <div>
        <p className="text-sm font-bold text-gray-400 uppercase tracking-widest">{title}</p>
        <p className="text-3xl font-black text-gray-900">{value}</p>
      </div>
    </div>
  );
}

function ShortcutCard({ title, icon, route, colorClass }: { title: string; icon: string; route: string; colorClass: string }) {
  return (
    <Link href={route} className="group">
      <div className="bg-white rounded-[32px] border border-gray-100 p-6 flex flex-col items-center text-center gap-4 hover:border-blue-400 hover:shadow-2xl hover:shadow-blue-500/10 transition-all cursor-pointer h-full relative overflow-hidden">
        <div className={`absolute -right-4 -top-4 w-16 h-16 ${colorClass} opacity-10 rounded-full blur-2xl group-hover:opacity-20 transition-opacity`}></div>
        <div className={`w-14 h-14 rounded-2xl ${colorClass} flex items-center justify-center text-2xl group-hover:rotate-12 transition-transform shadow-sm`}>
          {icon}
        </div>
        <p className="text-sm font-black text-gray-800 group-hover:text-blue-600 transition-colors uppercase tracking-tight">{title}</p>
      </div>
    </Link>
  );
}

function CashierPageContent() {
  const { sidebarOpen } = useCashierState();
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  
  const [contentReady, setContentReady] = useState(false);
  const [stats, setStats] = useState({ users: 0, roles: 0, menus: 0, items: 0 });
  const [loadingStats, setLoadingStats] = useState(true);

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
    const fetchDashboardData = async () => {
      try {
        setLoadingStats(true);
        const [userRes, roleRes, prodRes] = await Promise.all([
          fetch("/api/admin/user?pageSize=1"),
          fetch("/api/admin/roles"),
          fetch("/api/admin/reset-products")
        ]);

        const [userJson, roleJson, prodJson] = await Promise.all([
          userRes.json(),
          roleRes.json(),
          prodRes.json()
        ]);

        setStats({
          users: userJson?.total || 0,
          roles: roleJson?.data?.length || 0,
          menus: prodJson?.data?.menu || 0,
          items: prodJson?.data?.item || 0
        });
      } catch (err) {
        console.error("Dashboard stats fetch failed", err);
      } finally {
        setLoadingStats(false);
        setContentReady(true);
      }
    };

    if (user) fetchDashboardData();
  }, [user]);

  if (authLoading || !contentReady) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center space-y-6">
          <div className="w-16 h-16 border-4 border-blue-500/10 border-t-blue-600 rounded-full animate-spin shadow-lg"></div>
          <p className="text-gray-400 font-black uppercase tracking-widest text-sm">Menyiapkan Dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 sm:p-8 lg:p-12 bg-gray-50/50 min-h-screen">
      {/* Header Section */}
      <div className="mb-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
            <h1 className="text-3xl sm:text-4xl font-black text-gray-900 tracking-tight">
                Admin Dashboard
            </h1>
            <p className="text-gray-500 mt-2 font-medium">Selamat datang, <span className="text-blue-600 font-bold">{user?.full_name || user?.username}</span>. Kendalikan sistem Anda dari sini.</p>
        </div>
        <div className="flex items-center gap-3 bg-white px-4 py-2 rounded-2xl shadow-sm border border-gray-100">
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
            </span>
            <span className="text-sm font-bold text-gray-700 uppercase tracking-wider">Sistem Online</span>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 mb-12">
        <StatCard 
          title="Total User" 
          value={stats.users} 
          icon="👥" 
          colorClass="bg-blue-50 text-blue-600 underline-blue-500" 
        />
        <StatCard 
          title="Role Akses" 
          value={stats.roles} 
          icon="🧩" 
          colorClass="bg-purple-50 text-purple-600" 
        />
        <StatCard 
          title="Menu Produk" 
          value={stats.menus} 
          icon="🍱" 
          colorClass="bg-orange-50 text-orange-600" 
        />
        <StatCard 
          title="Item Barang" 
          value={stats.items} 
          icon="📦" 
          colorClass="bg-emerald-50 text-emerald-600" 
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-10">
        {/* Quick Actions */}
        <div className="xl:col-span-1">
          <h3 className="text-xl font-black text-gray-900 mb-6 flex items-center gap-3">
              <span className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white text-sm">⚡</span>
              Quick Actions
          </h3>
          <div className="grid grid-cols-2 gap-5">
            <ShortcutCard 
              title="Tambah User" 
              icon="👤" 
              route="/admin/data-master/user" 
              colorClass="bg-blue-50 text-blue-600" 
            />
            <ShortcutCard 
              title="Atur Role" 
              icon="🛡️" 
              route="/admin/data-master/roles" 
              colorClass="bg-purple-50 text-purple-600" 
            />
            <ShortcutCard 
              title="Tenants" 
              icon="🏢" 
              route="/admin/data-master/tenant" 
              colorClass="bg-indigo-50 text-indigo-600" 
            />
            <ShortcutCard 
              title="Hak Akses" 
              icon="🔐" 
              route="/admin/data-master/permissions" 
              colorClass="bg-emerald-50 text-emerald-600" 
            />
          </div>
        </div>

        {/* System & Pembersihan (Reset Section) */}
        <div className="xl:col-span-2">
          <h3 className="text-xl font-black text-gray-900 mb-6 flex items-center gap-3">
              <span className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center text-white text-sm">🧹</span>
              System & Pembersihan 
              <span className="text-[10px] font-black bg-red-100 text-red-600 px-3 py-1 rounded-full uppercase tracking-tighter ml-auto">Privilege Tinggi</span>
          </h3>
          <div className="bg-white rounded-[40px] border border-red-50 p-8 shadow-2xl shadow-red-500/5">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6">
              {[
                { n: "Reset Produk", i: "🍱", r: "/admin/reset-produk" },
                { n: "Petty Cash", i: "💸", r: "/admin/hapus-saldo-teknisi" },
                { n: "Absensi", i: "🕒", r: "/admin/reset-data-absen" },
                { n: "Customer", i: "🫂", r: "/admin/reset-data-customer" },
                { n: "Stock Opname", i: "📊", r: "/admin/reset-stock-opname" },
                { n: "Maintenance", i: "🛠️", r: "/admin/reset-db-tiket-maintenance" },
                { n: "Kas Masuk", i: "💰", r: "/admin/reset-kas-masuk-outlet" },
                { n: "Kas Keluar", i: "🧾", r: "/admin/reset-kas-keluar-outlet" },
              ].map((item) => (
                <Link key={item.n} href={item.r} className="flex flex-col items-center p-4 rounded-3xl hover:bg-red-50/50 transition-all text-center border-2 border-transparent hover:border-red-100 group relative">
                  <div className="text-3xl mb-3 group-hover:scale-125 transition-transform group-hover:-translate-y-1">{item.i}</div>
                  <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest group-hover:text-red-700 transition-colors">{item.n}</span>
                </Link>
              ))}
            </div>
            <div className="mt-8 flex items-start gap-4 p-5 bg-red-50/30 rounded-3xl border border-red-100/50">
              <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shadow-sm">⚠️</div>
              <p className="text-xs text-red-800 leading-relaxed font-bold italic opacity-80">
                Data yang telah dihapus melalui panel pembersihan tidak dapat dikembalikan. Selalu patuhi protokol perusahaan sebelum melakukan pembersihan data massal.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CashierPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-gray-400 font-bold animate-pulse">MEMUAT MODUL ADMIN...</div>}>
      <CashierPageContent />
    </Suspense>
  );
}
