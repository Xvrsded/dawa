"use client";

interface TabNavigationProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

export default function TabNavigation({ activeTab, onTabChange }: TabNavigationProps) {
  const tabs = [
    { key: "produk", label: "Produk" },
    { key: "kategori", label: "Kategori" },
    { key: "promo", label: "Promo" },
  ];

  return (
    <div className="bg-white border-b border-[#e6eef7] mb-6">
      <div className="flex">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => onTabChange(tab.key)}
            className={`px-6 py-3 font-medium transition-colors ${
              activeTab === tab.key
                ? "bg-[#e9f6ff] text-[#1283e3] border-b-2 border-[#1283e3]"
                : "text-[#7a8190] hover:text-[#1d2430] hover:bg-[#f8fafc]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
    </div>
  );
}
