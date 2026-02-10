"use client";

import { ChevronDownIcon, UserIcon, LockIcon, LogOutIcon } from "lucide-react";
import { useRef, useState } from "react";
import { useInvestorContext } from "../../StateContext";
import ResetFitur from "../../../ResetFitur/ResetFitur";

export default function Sidebar() {
  const {
    open,
    currentPage,
    currentSubPage,
    menuItems,
    expanded,
    setExpanded,
    setCurrentPage,
    setCurrentSubPage,
    setActiveTab,
    user,
    avatarBg,
    initial,
    // State setters for menu items
    transactionState,
    setTransactionState,
    kepegawaianState,
    setKepegawaianState,
    laporanPembukuanState,
    setLaporanPembukuanState,
    maintenanceTeknisiState,
    setMaintenanceTeknisiState,
    warehouseState,
    setWarehouseState,
    // Profile states
    profileDropdownOpen,
    setProfileDropdownOpen,
    showProfileModal,
    setShowProfileModal,
    profileEditMode,
    setProfileEditMode,
    profileError,
    setProfileError,
    profileUsername,
    setProfileUsername,
    profilePhone,
    setProfilePhone,
    profileEmail,
    setProfileEmail,
    // Password states
    showPasswordModal,
    setShowPasswordModal,
    passwordError,
    setPasswordError,
    passwordSuccess,
    setPasswordSuccess,
    newPassword,
    setNewPassword,
    confirmPassword,
    setConfirmPassword,
    // Logout states
    showLogoutConfirm,
    setShowLogoutConfirm,
    // Hover states
    hoverSection,
    setHoverSection,
    hoverY,
    setHoverY,
  } = useInvestorContext();

  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [hoveredItem, setHoveredItem] = useState<string | null>(null);

  const clearHoverTimeout = () => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
  };

  const handleMouseEnter = (itemId: string) => {
    clearHoverTimeout();
    setHoveredItem(itemId);
  };

  const handleMouseLeave = () => {
    clearHoverTimeout();
    hoverTimeoutRef.current = setTimeout(() => {
      setHoveredItem(null);
    }, 100);
  };

  // Group menu items by level and relation
  const mainMenuItems = menuItems.filter(item => item.level_menu === 1);
  const getSubItems = (parentId: string) => {
    return menuItems.filter(item => item.relation_menu === parentId);
  };

  const handleMenuClick = (menuItem: any) => {
    if (menuItem.route_mode === "State") {
      // Toggle expanded state for State mode menus - only if has children
      const subItems = getSubItems(menuItem.id);
      if (subItems.length > 0) {
        // Close all other dropdowns and toggle current one
        setExpanded(prev => {
          const newExpanded = { ...prev };
          // Close all other menu items
          Object.keys(newExpanded).forEach(key => {
            if (key !== menuItem.id) {
              newExpanded[key] = false;
            }
          });
          // Toggle current menu item
          newExpanded[menuItem.id] = !prev[menuItem.id];
          return newExpanded;
        });
      }
    } else {
      // Navigate for URL mode menus
      setCurrentPage(menuItem.id);
      setCurrentSubPage("");
      setActiveTab(menuItem.id);
    }
  };

  const handleSubItemClick = (subItem: any) => {
    setCurrentPage(subItem.relation_menu);
    setCurrentSubPage(subItem.display);
    setActiveTab(subItem.relation_menu);
  };

  const isMenuActive = (menuItem: any) => {
    if (menuItem.route_mode === "State") {
      // Check if the expanded state is true for State mode menus
      return expanded[menuItem.id] || false;
    } else {
      // Check current page for URL mode menus
      return currentPage === menuItem.id;
    }
  };

  const isSubItemActive = (subItem: any) => {
    return currentPage === subItem.relation_menu && currentSubPage === subItem.display;
  };

  return (
    <div
      className={`fixed inset-y-0 left-0 ${
        open ? "w-72" : "w-16"
      } bg-white border-r border-[#e6eef7] transition-all duration-300 ease-in-out z-30 ${
        open ? "translate-x-0" : "-translate-x-full"
      } md:translate-x-0`}
    >
      {open ? (
        <div className="h-full flex flex-col">
          <div className="px-4 pt-4 mb-3">
          
          </div>

          {/* Navigation items */}
          <div className="px-4 text-sm text-[#1c2331] flex-1 pr-3 scroll-smooth">
            {mainMenuItems.map((menuItem) => {
              const subItems = getSubItems(menuItem.id);
              const isActive = isMenuActive(menuItem);
              const isExpanded = expanded[menuItem.id];

              return (
                <div key={menuItem.id} className="mb-1">
                  <button
                    className={`w-full flex items-center justify-between rounded-xl px-3 py-3 mb-2 transition-all duration-300 ease-in-out ${
                      isActive
                        ? "bg-[#eef5ff] text-[#1283e3]"
                        : "text-[#1d2430]/90 hover:bg-[#e9f6ff]"
                    } cursor-pointer`}
                    onClick={() => handleMenuClick(menuItem)}
                    aria-current={isActive ? "page" : undefined}
                  >
                    <div className="flex items-center gap-3">
                      {menuItem.icon}
                      <span className="font-medium">{menuItem.title}</span>
                    </div>
                    {subItems.length > 0 && (
                      <ChevronDownIcon
                        className={`w-4 h-4 transition-transform duration-300 ${
                          isExpanded ? "rotate-180" : ""
                        }`}
                      />
                    )}
                  </button>

                  {/* Sub items dropdown */}
                  {subItems.length > 0 && (
                    <div
                      className={`rounded-2xl border border-[#edf1f6] bg-[#f6f7f9] transition-all duration-300 ease-in-out overflow-hidden ${
                        menuItem.route_mode === "State" && isActive
                          ? "max-h-[800px] opacity-100"
                          : menuItem.route_mode === "URL"
                          ? "max-h-[800px] opacity-100"
                          : "max-h-0 opacity-0"
                      }`}
                    >
                      <ul className="py-2">
                        {subItems.map((subItem, index) => (
                          <li key={subItem.id}>
                            <button
                              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-all duration-300 ease-in-out ${
                                isSubItemActive(subItem)
                                  ? "bg-[#e9f6ff] text-[#1283e3]"
                                  : "hover:bg-[#f2f7ff] text-[#1d2430]/90"
                              } cursor-pointer`}
                              onClick={() => handleSubItemClick(subItem)}
                              style={{
                                marginLeft: `${subItem.level_menu * 8}px`,
                              }}
                            >
                              {subItem.icon}
                              <span className="font-medium text-sm">
                                {subItem.title}
                              </span>
                            </button>
                            {index < subItems.length - 1 && (
                              <div className="h-px bg-gray-200 my-1 mx-3"></div>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* ResetFitur at bottom of expanded sidebar */}
          <ResetFitur />
        </div>
      ) : (
        /* Compact mode - only icons with dropdown */
        <div className="h-full flex flex-col items-center py-4">
          <div className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold shadow-lg mb-6">
            {initial}
          </div>
          <div className="flex flex-col gap-4 relative">
            {mainMenuItems.map((menuItem) => {
              const subItems = getSubItems(menuItem.id);
              const isActive = isMenuActive(menuItem);
              const isExpanded = expanded[menuItem.id];
              
              return (
                <div key={menuItem.id} className="relative">
                  <button
                    className={`w-10 h-10 rounded-lg flex items-center justify-center transition-all duration-300 ease-in-out ${
                      isActive
                        ? "bg-[#eef5ff] text-[#1283e3]"
                        : "hover:bg-[#e9f6ff] text-[#1d2430]"
                    }`}
                    onClick={() => handleMenuClick(menuItem)}
                    title={menuItem.title}
                    onMouseEnter={() => handleMouseEnter(menuItem.id)}
                    onMouseLeave={handleMouseLeave}
                  >
                    {menuItem.icon}
                  </button>

                  {/* Hover box for URL mode */}
                  {hoveredItem === menuItem.id && menuItem.route_mode === "URL" && (
                    <div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 bg-[#1d2430] text-white px-3 py-2 rounded-lg text-sm whitespace-nowrap z-50">
                      {menuItem.title}
                    </div>
                  )}

                  {/* Dropdown for State mode with children */}
                  {subItems.length > 0 && isExpanded && (
                    <div className="absolute left-full ml-2 top-0 bg-white border border-[#e6eef7] rounded-lg shadow-lg min-w-[200px] z-50">
                      <ul className="py-2">
                        {subItems.map((subItem, index) => (
                          <li key={subItem.id}>
                            <button
                              className={`w-full flex items-center gap-3 px-3 py-2 text-sm transition-all duration-300 ease-in-out ${
                                isSubItemActive(subItem)
                                  ? "bg-[#e9f6ff] text-[#1283e3]"
                                  : "hover:bg-[#f2f7ff] text-[#1d2430]"
                              }`}
                              onClick={() => handleSubItemClick(subItem)}
                            >
                              {subItem.icon}
                              <span className="font-medium">
                                {subItem.title}
                              </span>
                            </button>
                            {index < subItems.length - 1 && (
                              <div className="h-px bg-[#edf1f6] my-1 mx-3"></div>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* ResetFitur at bottom of sidebar */}
          <ResetFitur compact />
        </div>
      )}
    </div>
  );
}
