"use client";

import { ReactNode } from "react";
import TopBar from "./components/Global Components/TopBar";
import Sidebar from "./components/Global Components/Sidebar";
import LogoutModal from "./components/Global Components/LogoutModal";
import ChangePasswordAccountModal from "./components/Global Components/ChangePasswordAccountModal";
// import ProfileDetailModal from "./components/Global Components/ProfileDetailmodal";
// import ProfileUser from "./components/Global Components/ProfileUser";
import InvestorProvider, { useInvestorContext } from "./StateContext";

interface InvestorLayoutProps {
  children: ReactNode;
}

function InvestorLayoutContent({ children }: InvestorLayoutProps) {
  const {
    open,
    setOpen,
    currentPage,
    setCurrentPage,
    currentSubPage,
    setCurrentSubPage,
    searchOpen,
    setSearchOpen,
    searchQuery,
    setSearchQuery,
    menuItems,
    activeTab,
    expanded,
    setExpanded,
    profileDropdownOpen,
    setProfileDropdownOpen,
    showProfileModal,
    setShowProfileModal,
    profileEditMode,
    setProfileEditMode,
    profileSubmitting,
    setProfileSubmitting,
    profileError,
    setProfileError,
    profileUsername,
    setProfileUsername,
    profileFullName,
    setProfileFullName,
    profileEmail,
    setProfileEmail,
    profilePhone,
    setProfilePhone,
    showPasswordModal,
    setShowPasswordModal,
    passwordSubmitting,
    setPasswordSubmitting,
    passwordSuccess,
    setPasswordSuccess,
    passwordError,
    setPasswordError,
    newPassword,
    setNewPassword,
    confirmPassword,
    setConfirmPassword,
    showPasswords,
    setShowPasswords,
    showLogoutConfirm,
    setShowLogoutConfirm,
    hoverSection,
    setHoverSection,
    hoverY,
    setHoverY,
    avatarBg,
    initial,
    user,
    reloadUser,
    logout,
  } = useInvestorContext();

  return (
    <div className="min-h-screen bg-[#f5f7fb] text-[#212121]">
      {/* TopBar */}
      <TopBar />

      {/* Sidebar */}
      <Sidebar />

      {/* Logout Modal */}
      <LogoutModal
        showLogoutConfirm={showLogoutConfirm}
        setShowLogoutConfirm={setShowLogoutConfirm}
        logout={logout}
      />

      {/* Change Password Modal */}
      <ChangePasswordAccountModal
        showPasswordModal={showPasswordModal}
        setShowPasswordModal={setShowPasswordModal}
        passwordSubmitting={passwordSubmitting}
        setPasswordSubmitting={setPasswordSubmitting}
        passwordSuccess={passwordSuccess}
        setPasswordSuccess={setPasswordSuccess}
        passwordError={passwordError}
        setPasswordError={setPasswordError}
        newPassword={newPassword}
        setNewPassword={setNewPassword}
        confirmPassword={confirmPassword}
        setConfirmPassword={setConfirmPassword}
        showPasswords={showPasswords}
        setShowPasswords={setShowPasswords}
      />

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        {children}
      </main>
    </div>
  );
}

export default function InvestorLayout({ children }: InvestorLayoutProps) {
  return (
    <InvestorProvider>
      <InvestorLayoutContent>{children}</InvestorLayoutContent>
    </InvestorProvider>
  );
}