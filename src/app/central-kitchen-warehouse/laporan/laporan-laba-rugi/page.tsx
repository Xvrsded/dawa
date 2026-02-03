"use client";

import LaporanLabaRugiPage from "@/app/dashboard/components/LaporanLabaRugiPage";

export default function Page() {
  return (
    <div className="flex-1 min-w-0 bg-[#f5f7fb] p-4 sm:p-6 lg:p-8">
      <LaporanLabaRugiPage mode="warehouse" />
    </div>
  );
}
