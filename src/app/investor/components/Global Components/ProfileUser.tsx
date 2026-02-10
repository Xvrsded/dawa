"use client";

import { UserIcon, LockIcon, LogOutIcon } from "lucide-react";

interface ProfileUserProps {
  profileDropdownOpen: boolean;
  setProfileDropdownOpen: (open: boolean) => void;
  user: any;
  setProfileUsername: (username: string) => void;
  setProfilePhone: (phone: string) => void;
  setProfileEmail: (email: string) => void;
  setProfileEditMode: (edit: boolean) => void;
  setProfileError: (error: string | null) => void;
  setShowProfileModal: (show: boolean) => void;
  setNewPassword: (password: string) => void;
  setConfirmPassword: (password: string) => void;
  setPasswordError: (error: string | null) => void;
  setPasswordSuccess: (success: boolean) => void;
  setShowPasswordModal: (show: boolean) => void;
  setShowLogoutConfirm: (show: boolean) => void;
}

export default function ProfileUser({
  profileDropdownOpen,
  setProfileDropdownOpen,
  user,
  setProfileUsername,
  setProfilePhone,
  setProfileEmail,
  setProfileEditMode,
  setProfileError,
  setShowProfileModal,
  setNewPassword,
  setConfirmPassword,
  setPasswordError,
  setPasswordSuccess,
  setShowPasswordModal,
  setShowLogoutConfirm,
}: ProfileUserProps) {
  return (
    <div className="relative">
      {/* Profile Dropdown Menu */}
      <div
        className={`${profileDropdownOpen ? "mt-3" : "mt-0"} overflow-hidden smooth-dropdown transition-all duration-300 ease-in-out ${
          profileDropdownOpen
            ? "max-h-96 opacity-100"
            : "max-h-0 opacity-0"
        }`}
      >
        <div className="bg-white/10 rounded-lg p-2 space-y-1">
          <button
            onClick={() => {
              // init profile form value ketika modal dibuka
              setProfileUsername(user?.username || "");
              setProfilePhone(user?.phone || "");
              setProfileEmail(user?.email || "");
              setProfileEditMode(false);
              setProfileError(null);
              setShowProfileModal(true);
              setProfileDropdownOpen(false);
            }}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/20 transition-all duration-200 ease-in-out text-left cursor-pointer"
          >
            <UserIcon className="w-4 h-4" />
            <span>Profil</span>
          </button>
          <button
            onClick={() => {
              setNewPassword("");
              setConfirmPassword("");
              setPasswordError(null);
              setPasswordSuccess(false);
              setShowPasswordModal(true);
              setProfileDropdownOpen(false);
            }}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/20 transition-all duration-200 ease-in-out text-left cursor-pointer"
          >
            <LockIcon className="w-4 h-4" />
            <span>Ubah Password</span>
          </button>
          <button
            onClick={() => setShowLogoutConfirm(true)}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-red-500/20 transition-all duration-200 ease-in-out text-left cursor-pointer text-red-200"
          >
            <LogOutIcon className="w-4 h-4" />
            <span>Keluar</span>
          </button>
        </div>
      </div>
    </div>
  );
}