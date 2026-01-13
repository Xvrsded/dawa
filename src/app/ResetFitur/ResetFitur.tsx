"use client";

import React from "react";
import { useAppVersion } from "../hooks/useAppVersion";

interface ResetFiturProps {
  compact?: boolean; // when sidebar collapsed
}

export default function ResetFitur({ compact }: ResetFiturProps) {
  const { storedVersion, year, hasUpdate, updateVersion, triggerRefresh } = useAppVersion();

  const handleClick = () => {
    updateVersion();
    triggerRefresh();
  };

  return (
    <div className="mt-auto p-3 pt-2 pb-4">
      <div
        className={`flex items-center ${compact ? "justify-center" : "gap-3"}`}
      >
        <button
          onClick={handleClick}
          title="Ctrl+Shift+R"
          className={`w-8 h-8 rounded-full ${
            hasUpdate
              ? "bg-red-600 hover:bg-red-700 active:bg-red-800"
              : "bg-red-500 hover:bg-red-600 active:bg-red-700"
          } shadow text-white flex items-center justify-center transition-colors cursor-pointer`}
        >
          <svg
            className={`w-4 sm:w-5 h-4 sm:h-5`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
        </button>
        <span
          className={`text-xs text-gray-500 font-semibold select-none ${
            compact ? "hidden" : "block"
          }`}
        >
          {`V${storedVersion}-${year}`}
        </span>
      </div>
    </div>
  );
}
