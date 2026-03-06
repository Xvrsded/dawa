"use client";

import React from "react";
import Image from "next/image";
import { useCashierState } from "./StateContext";

export default function SidebarUser({ sidebarOpen, setSidebarOpen }: { sidebarOpen: boolean; setSidebarOpen: (val: boolean) => void }) {
  const { isDarkMode } = useCashierState();

  return (
    <div className={`p-4 lg:p-6 relative overflow-visible flex-shrink-0 border-b transition-colors duration-300 ${isDarkMode
      ? "bg-[#1e293b] border-[#334155]"
      : "bg-white border-gray-100"
      }`}>
      <div className="relative z-10">
        <div
          className={`flex items-center ${sidebarOpen ? "space-x-3" : "justify-center"
            }`}
        >
          {/* Logo Container */}
          <div
            className={`flex items-center ${sidebarOpen ? "space-x-3 w-full" : "justify-center"
              }`}
          >
            <div className={`flex items-center flex-1 ${sidebarOpen ? "space-x-3" : "justify-center"}`}>
              {/* Logo Image */}
              <div
                className={`${sidebarOpen ? "w-12 h-12 lg:w-14 lg:h-14" : "w-10 h-10"
                  } rounded-lg flex-shrink-0 flex items-center justify-center overflow-hidden p-1.5 shadow-lg transition-colors duration-300 ${isDarkMode ? "bg-[#0f172a]" : "bg-white"
                  }`}
              >
                <Image
                  src="/images/logos/logo2.png"
                  alt="Le Kasira Logo"
                  width={56}
                  height={56}
                  className="w-full h-full object-contain"
                  priority
                />
              </div>

              {/* Brand Name */}
              <div className={`${sidebarOpen ? "block" : "hidden"}`}>
                <p className="text-2xl lg:text-2xl font-bold tracking-normal -mb-1" style={{ color: '#07a6ad' }}>
                  Le Kasira
                </p>
                <p className={`text-xs lg:text-sm transition-colors duration-300 ${isDarkMode ? "text-slate-400" : "text-gray-600"
                  }`}>
                  Cashier System
                </p>
              </div>
            </div>

            {/* Close Button on Mobile */}
            {sidebarOpen && (
              <button
                type="button"
                className="sm:hidden block p-2 text-gray-500 hover:text-gray-700 transition-colors bg-gray-100 hover:bg-gray-200 rounded-md"
                onClick={() => setSidebarOpen(false)}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
