"use client";

import { useState, useEffect } from "react";
import { useAuth } from "../../../contexts/AuthContext";

type PencairanTab = "pencairan" | "penjualan";

interface PencairanDanaPageProps {
  onTabChange?: (tab: PencairanTab) => void;
}

export default function PencairanDanaPage({ onTabChange }: PencairanDanaPageProps) {
  const [activeTab, setActiveTab] = useState<PencairanTab>("pencairan");

  useEffect(() => {
    onTabChange?.(activeTab);
  }, [activeTab, onTabChange]);

  const tabs: Array<{ key: PencairanTab; label: string }> = [
    { key: "pencairan", label: "Pencairan Dana" },
    { key: "penjualan", label: "Penjualan Online" },
  ];

  return (
    <div className="bg-white rounded-lg border border-[#e6eef7]">
      {/* Tabs */}
      <div className="flex border-b border-[#e6eef7]">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-6 py-3 font-medium transition-colors ${
              activeTab === tab.key
                ? "bg-[#e9f6ff] text-[#1283e3] border-b-2 border-[#1283e3]"
                : "text-[#7a8190] hover:text-[#1d2430] hover:bg-[#f8fafc]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      {activeTab === "pencairan" && <PencairanContent />}
      {activeTab === "penjualan" && <PenjualanOnlineContent />}
    </div>
  );
}

function PencairanContent() {
  return (
    <div className="p-6">
      {/* Controls */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <button className="h-9 px-3 rounded-md border border-[#e6eef7] bg-white text-[#1d2430] flex items-center gap-2">
            <span>⬇️</span>
            <span>Semua</span>
            <span className="text-[#97a1b2]">▾</span>
          </button>
        </div>
        <div>
          <button className="h-9 px-3 rounded-md border border-[#e6eef7] bg-white text-[#1d2430] flex items-center gap-2">
            <span>🗓️</span>
            <span>26 Sep 25 - 26 Sep 25</span>
            <span className="text-[#97a1b2]">▾</span>
          </button>
        </div>
      </div>

      {/* Empty State */}
      <div className="flex flex-col items-center justify-center py-16">
        <div className="relative mb-8">
          {/* Background shapes */}
          <div className="absolute -top-4 -right-4 w-32 h-32 bg-gradient-to-br from-[#e3f2fd] to-[#f3e5f5] rounded-full opacity-60"></div>
          <div className="absolute -bottom-2 -left-2 w-24 h-24 bg-gradient-to-tr from-[#e8f5e8] to-[#fff3e0] rounded-full opacity-40"></div>
          
          {/* Main illustration */}
          <div className="relative w-48 h-48 bg-gradient-to-br from-[#e3f2fd] to-[#f0f8ff] rounded-full flex items-center justify-center">
            <div className="w-32 h-32 bg-white rounded-full flex items-center justify-center shadow-lg">
              <div className="text-6xl">💼</div>
            </div>
            {/* Dots above wallet */}
            <div className="absolute -top-2 left-1/2 transform -translate-x-1/2 flex gap-1">
              <div className="w-2 h-2 bg-[#1283e3] rounded-full"></div>
              <div className="w-2 h-2 bg-[#1283e3] rounded-full"></div>
              <div className="w-2 h-2 bg-[#1283e3] rounded-full"></div>
            </div>
          </div>
          
          {/* Polar bear peeking */}
          <div className="absolute -right-8 top-1/2 transform -translate-y-1/2 text-6xl">🐻‍❄️</div>
        </div>

        <div className="text-center max-w-md">
          <h3 className="text-xl font-semibold text-[#1d2430] mb-2">
            Daftar settlement akan muncul di sini
          </h3>
          <p className="text-[#7a8190] leading-relaxed">
            Settlement akan berhasil jika akun bank Anda tersedia dan valid. Settlement yang belum dibayarkan akan ditambah pada periode yang akan datang
          </p>
        </div>
      </div>
    </div>
  );
}

function PenjualanOnlineContent() {
  const { user } = useAuth();
  const displayName = (user?.full_name || user?.username || "-");
  return (
    <div className="p-6 space-y-6">
      {/* Bank Account Section */}
      <div className="bg-white border border-[#e6eef7] rounded-lg p-4 flex items-center justify-between">
        <div className="flex-1">
          <div className="font-semibold text-[#1d2430] mb-1">{displayName}</div>
          <div className="text-sm text-[#7a8190] mb-1">Tambah Akun Bank</div>
          <div className="text-sm text-[#7a8190]">Sediakan untuk menerima dana settlement</div>
        </div>
        <button className="bg-[#39b54a] text-white px-4 py-2 rounded-md font-semibold">
          Tambah
        </button>
      </div>

      {/* Filter Controls */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button className="h-9 px-3 rounded-md border border-[#e6eef7] bg-white text-[#1d2430] flex items-center gap-2">
            <span>Tanggal order</span>
            <span className="text-[#97a1b2]">▾</span>
          </button>
          <button className="h-9 px-3 rounded-md border border-[#e6eef7] bg-white text-[#1d2430] flex items-center gap-2">
            <span>Semua Pembayaran</span>
            <span className="text-[#97a1b2]">▾</span>
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button className="h-9 px-3 rounded-md border border-[#e6eef7] bg-white text-[#1d2430] flex items-center gap-2">
            <span>🗓️</span>
            <span>26 Sep 25 - 26 Sep 25</span>
            <span className="text-[#97a1b2]">▾</span>
          </button>
          <button className="h-9 w-9 rounded-md border border-[#e6eef7] bg-white flex items-center justify-center">
            <span className="text-[#7a8190]">⋮</span>
          </button>
        </div>
      </div>

      {/* Empty State */}
      <div className="flex flex-col items-center justify-center py-16">
        <div className="relative mb-8">
          {/* Background arc */}
          <div className="absolute -top-8 left-1/2 transform -translate-x-1/2 w-80 h-40 bg-gradient-to-b from-[#e3f2fd] to-transparent rounded-t-full opacity-60"></div>
          
          {/* Cloud shapes */}
          <div className="absolute -top-4 -left-8 w-24 h-16 bg-white rounded-full opacity-80 shadow-sm"></div>
          <div className="absolute -top-4 -right-8 w-24 h-16 bg-white rounded-full opacity-80 shadow-sm"></div>
          
          {/* Icons on clouds */}
          <div className="absolute -top-2 -left-6 w-8 h-8 bg-[#e3f2fd] rounded-full flex items-center justify-center">
            <div className="w-4 h-4 bg-[#1283e3] rounded-full"></div>
          </div>
          <div className="absolute -top-2 -right-6 w-8 h-8 bg-white rounded-full flex items-center justify-center">
            <div className="text-lg">🐻‍❄️</div>
          </div>
          
          {/* Main wallet icon */}
          <div className="relative w-48 h-48 bg-gradient-to-br from-[#e3f2fd] to-[#f0f8ff] rounded-full flex items-center justify-center">
            <div className="w-32 h-32 bg-white rounded-full flex items-center justify-center shadow-lg">
              <div className="text-6xl">💼</div>
            </div>
            {/* Dots above wallet */}
            <div className="absolute -top-2 left-1/2 transform -translate-x-1/2 flex gap-1">
              <div className="w-2 h-2 bg-[#1283e3] rounded-full"></div>
              <div className="w-2 h-2 bg-[#1283e3] rounded-full"></div>
              <div className="w-2 h-2 bg-[#1283e3] rounded-full"></div>
            </div>
          </div>
        </div>

        <div className="text-center max-w-md">
          <h3 className="text-xl font-semibold text-[#1d2430] mb-2">
            Daftar settlement akan muncul di sini
          </h3>
          <p className="text-[#7a8190] leading-relaxed">
            Settlement akan berhasil jika akun bank Anda tersedia dan valid. Settlement yang belum dibayarkan akan ditambah pada periode yang akan datang
          </p>
        </div>
      </div>
    </div>
  );
}
