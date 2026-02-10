"use client";

import { MenuIcon, SearchIcon } from "lucide-react";
import { useInvestorContext } from "../../StateContext";
import SearchInput from "./SearchInput";
import PinSignal from "@/app/pin-signal/PinSignal";

export default function TopBar() {
  const {
    open,
    setOpen,
    currentPage,
    currentSubPage,
    searchOpen,
    setSearchOpen,
    searchQuery,
    setSearchQuery,
    menuItems,
  } = useInvestorContext();

  // Generate dynamic breadcrumb based on current route and menuItems
  const generateBreadcrumb = () => {
    const breadcrumb = [];
    
    // Find current page item (level 1)
    const currentPageItem = menuItems.find(item => 
      item.id === currentPage && item.level_menu === 1
    );
    
    if (currentPageItem) {
      // Add level 1 display
      breadcrumb.push(currentPageItem.display);
      
      // Find sub-item if currentSubPage exists
      if (currentSubPage) {
        const subItem = menuItems.find(item => 
          item.display === currentSubPage && 
          item.relation_menu === currentPage
        );
        
        if (subItem) {
          // Add level 2 display
          breadcrumb.push(subItem.display);
          
          // Find nested sub-items if any (level 3+)
          const nestedSubItems = menuItems.filter(item => 
            item.relation_menu === subItem.id
          );
          
          if (nestedSubItems.length > 0) {
            // Check if currentSubPage matches any nested item
            const nestedItem = nestedSubItems.find(item => 
              item.display === currentSubPage
            );
            
            if (nestedItem) {
              breadcrumb.push(nestedItem.display);
            }
          }
        }
      }
    }
    
    return breadcrumb.join(" > ");
  };

  return (
    <>
      <div
        className={`sticky top-0 z-30 h-14 bg-[#1283e3] text-white flex items-center px-2 sm:px-4 shadow transition-[margin] duration-300 ease-in-out ${
          open ? "md:ml-72" : "md:ml-16"
        }`}
      >
        <button
          aria-label="menu"
          className="mr-2 sm:mr-3"
          onClick={() => setOpen(!open)}
        >
          <MenuIcon className="w-5 h-5 sm:w-6 sm:h-6 cursor-pointer" />
        </button>

        <div
          className={`font-semibold text-sm sm:text-lg lg:text-xl truncate flex-1 min-w-0 ${
            open ? "hidden md:block" : ""
          }`}
        >
          {generateBreadcrumb()}
        </div>
        <div
          className={`ml-auto items-center gap-1 sm:gap-2 lg:gap-4 ${
            open ? "hidden md:flex" : "flex"
          }`}
        >
          {/* Pencari Pintar pill - hidden on mobile */}
          <button
            onClick={() => {
              setSearchOpen(true);
              setTimeout(() => {
                const el = document.getElementById("smart-search-input");
                el?.focus();
              }, 0);
            }}
            className="hidden lg:flex items-center gap-2 bg-white/20 rounded-full h-9 pl-3 pr-4 hover:bg-white/30 active:scale-95 transition-all duration-200 ease-out"
          >
            <SearchIcon className="w-4 h-4 text-white/95" />
            <span className="text-white font-semibold">Pencari Pintar</span>
          </button>
          {/* Search icon for mobile */}
          <button
            onClick={() => {
              setSearchOpen(true);
              setTimeout(() => {
                const el = document.getElementById("smart-search-input");
                el?.focus();
              }, 0);
            }}
            className="lg:hidden p-1 hover:bg-white/20 active:scale-95 rounded transition-all duration-200 ease-out"
          >
            <SearchIcon className="w-5 h-5" />
          </button>
          
          {/* Signal Indicator */}
          <PinSignal showLatency={true} className="ml-2" />
        </div>
      </div>

      {/* Search Input Component */}
      {/* <SearchInput
        searchOpen={searchOpen}
        setSearchOpen={setSearchOpen}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        sections={menuItems}
        setCurrentPage={() => {}}
        setCurrentSubPage={() => {}}
        setActiveTab={() => {}}
        setExpanded={() => {}}
      /> */}
    </>
  );
}