"use client";

import React from "react";
import { useAuth } from "../contexts/AuthContext";
import { useCashierState } from "./StateContext";

export default function SidebarUser({ sidebarOpen }: { sidebarOpen: boolean }) {
  const { user } = useAuth();
  const { setShowUserDetail } = useCashierState();
  const profileButtonRef = React.useRef<HTMLButtonElement | null>(null);

  const normalizedRole = (user?.role || "")
    .toString()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  const isSuperAdmin = normalizedRole === "super admin" || normalizedRole === "superadmin";
  if (!isSuperAdmin) return null;

  const fullName = (user?.full_name as string) || user?.username || "";
  const firstName = fullName ? fullName.split(" ")[0] : user?.username || "";
  const initial = (firstName || "?").trim().charAt(0).toUpperCase() || "?";

  const profileSummary = {
    name: fullName || "-",
    username: user?.username || "-",
    role: user?.role || "-",
  };

  const handleToggleDetails = () => {
    setShowUserDetail(true);
  };

  const buttonClassName = [
    "flex items-center bg-white/10 hover:bg-white/20 transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 cursor-pointer",
    sidebarOpen
      ? "w-full px-3 py-2 space-x-2 justify-start rounded-xl"
      : "w-13 h-13 p-1 justify-center rounded-full",
  ].join(" ");

  return (
    <div className="bg-gradient-to-br from-[#1283e3] to-[#0f6bb8] p-4 lg:p-6 relative overflow-visible flex-shrink-0">
      {/* Background Pattern with Smooth Animation */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div
          className={`absolute ${
            sidebarOpen ? "-top-16 -right-20" : "-top-20 -right-24"
          } w-40 h-40 rounded-full bg-white/15 blur-3xl animate-float-slow`}
        ></div>
        <div
          className={`absolute ${
            sidebarOpen ? "-bottom-20 -left-16" : "-bottom-24 -left-24"
          } w-36 h-36 rounded-full bg-white/10 blur-3xl animate-float-reverse`}
        ></div>
        <div
          className={`absolute ${
            sidebarOpen ? "top-6 left-10" : "top-8 left-1/2 -translate-x-1/2"
          } w-48 h-48 border border-white/15 rounded-[28px] rotate-12 backdrop-blur-sm animate-float-delayed`}
        ></div>
      </div>

      <div className="relative z-10">
        <div
          className={`flex items-center ${
            sidebarOpen ? "space-x-3" : "justify-center"
          }`}
        >
          <button
            // ref={profileButtonRef}
            // onClick={handleToggleDetails}
            className={buttonClassName}
          >
            <div
              className={`${
                sidebarOpen ? "w-10 h-10 lg:w-12 lg:h-12" : "w-13 h-13"
              } bg-white/25 rounded-full flex-shrink-0 flex items-center justify-center overflow-hidden border border-white/30`}
            >
              <span className="text-white font-bold text-sm lg:text-lg">
                {initial}
              </span>
            </div>
            <div className={`${sidebarOpen ? "flex-1" : "hidden"}`}>
              <p className="text-white text-sm lg:text-[16px] font-semibold truncate">
                {profileSummary.name}
              </p>
              <p className="text-white/80 text-xs lg:text-sm">
                {profileSummary.role}
              </p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
