"use client";

import LaporanLabaRugiPage from "@/app/dashboard/components/LaporanLabaRugiPage";
import { useCashierState } from "../../StateContext";

export default function Page() {
  const { activeWarehouseId } = useCashierState();

  return (
    <div className="flex-1 min-w-0 bg-[#f5f7fb] p-4 sm:p-6 lg:p-8">
      <LaporanLabaRugiPage mode="warehouse" forcedWarehouseId={activeWarehouseId || ""} />
    </div>
  );
}
