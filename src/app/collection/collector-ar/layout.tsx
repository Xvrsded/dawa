"use client";

import React from "react";
import { CashierStateProvider } from "../../admin/StateContext";

export default function CollectorLayout({ children }: { children: React.ReactNode }) {
  return (
    <CashierStateProvider>
      <div className="flex min-h-screen bg-[#0e8ff6]">
        <main className="flex-1 p-6 bg-[#f6fafd]">{children}</main>
      </div>
    </CashierStateProvider>
  );
}
