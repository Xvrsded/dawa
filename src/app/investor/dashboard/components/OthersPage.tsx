"use client";

import { useState } from "react";
import TabNavigation from "./TabNavigation";
import BrandPage from "./BrandPage";
import SpecificationPage from "./SpecificationPage";
import AddonsPage from "./AddonsPage";

interface OthersPageProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

export default function OthersPage({ activeTab, onTabChange }: OthersPageProps) {
  const [activeSubMenu, setActiveSubMenu] = useState("brand");

  const subMenus = [
    { key: "brand", label: "Brand", icon: "🏷️" },
    { key: "spesifikasi", label: "Spesifikasi", icon: "📋" },
    { key: "addons", label: "Add-Ons Produk", icon: "➕" },
  ];

  const renderSubMenuContent = () => {
    switch (activeSubMenu) {
      case "brand":
        return <BrandPage />;
      case "spesifikasi":
        return <SpecificationPage />;
      case "addons":
        return <AddonsPage />;
      default:
        return <BrandPage />;
    }
  };

  return (
    <div>
      <TabNavigation activeTab={activeTab} onTabChange={onTabChange} />
      
      <div className="grid grid-cols-1 lg:grid-cols-[250px_1fr] gap-6">
        {/* Left Sidebar Menu */}
        <div className="bg-white rounded-lg border border-[#e6eef7] p-4">
          <h3 className="font-semibold text-[#1d2430] mb-4">Menu</h3>
          <div className="space-y-2">
            {subMenus.map((menu) => (
              <div
                key={menu.key}
                onClick={() => setActiveSubMenu(menu.key)}
                className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-colors ${
                  activeSubMenu === menu.key
                    ? "bg-[#e9f6ff] text-[#1283e3]"
                    : "text-[#7a8190] hover:bg-[#f8fafc]"
                }`}
              >
                <span>{menu.icon}</span>
                <span className="font-medium">{menu.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Main Content */}
        <div>
          {renderSubMenuContent()}
        </div>
      </div>
    </div>
  );
}
