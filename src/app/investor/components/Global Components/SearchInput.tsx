"use client";

import { SearchIcon, XIcon } from "lucide-react";
import { useState } from "react";

interface SearchInputProps {
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  sections: Array<{
    key: string;
    title: string;
    icon: React.ReactNode;
    items: string[];
  }>;
  setCurrentPage: (page: string) => void;
  setCurrentSubPage: (subPage: string) => void;
  setActiveTab: (tab: string) => void;
  setExpanded: (expanded: Record<string, boolean> | ((prev: Record<string, boolean>) => Record<string, boolean>)) => void;
}

export default function SearchInput({
  searchOpen,
  setSearchOpen,
  searchQuery,
  setSearchQuery,
  sections,
  setCurrentPage,
  setCurrentSubPage,
  setActiveTab,
  setExpanded,
}: SearchInputProps) {
  const filteredSections = sections.filter((section) => {
    const matchesTitle = section.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesItems = section.items.some((item) =>
      item.toLowerCase().includes(searchQuery.toLowerCase())
    );
    return matchesTitle || matchesItems;
  });

  const handleItemClick = (sectionKey: string, item?: string) => {
    if (sectionKey === "dashboard") {
      setCurrentPage("dashboard");
      setCurrentSubPage("");
      setActiveTab("produk");
    } else if (sectionKey === "pelanggan") {
      setCurrentPage("pelanggan");
      setCurrentSubPage("Pelanggan");
    } else if (sectionKey === "pin-sprint-dashboard") {
      setCurrentPage("pin-sprint-dashboard");
      setCurrentSubPage("Setting Pin Sprint Dashboard");
    } else if (sectionKey === "recycle-bin") {
      setCurrentPage("recycle-bin");
      setCurrentSubPage("");
    } else if (sectionKey === "info-bantuan") {
      setCurrentPage("info-bantuan");
      setCurrentSubPage("Info & Bantuan");
    } else if (item) {
      setCurrentPage(sectionKey);
      setCurrentSubPage(
        item === "Penjualan"
          ? "Penjualan:Pesanan Butuh Diproses"
          : item === "Pendapatan/Pengeluaran"
          ? "Pendapatan/Pengeluaran:Transaksi"
          : item
      );
      if (item === "Produk") setActiveTab("produk");
      setExpanded((s: Record<string, boolean>) => ({
        ...s,
        [sectionKey]: true,
      }));
    } else {
      setExpanded((s: Record<string, boolean>) => ({
        ...s,
        [sectionKey]: true,
      }));
    }
    setSearchOpen(false);
    setSearchQuery("");
  };

  if (!searchOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/30 animate-fade-in"
        onClick={() => setSearchOpen(false)}
      />
      <div className="fixed z-50 inset-x-0 top-16 mx-auto max-w-xl w-[92%] animate-slide-down">
        <div className="bg-white rounded-2xl shadow-xl border border-[#e6eef7] overflow-hidden search-modal-panel">
          <div
            className="flex items-center gap-2 px-4 py-3 border-b border-[#eef2f7] animate-fade-in-up"
            style={{ animationDelay: "0.1s" }}
          >
            <SearchIcon className="w-4 h-4 text-[#1283e3]" />
            <input
              id="smart-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari menu sidebar..."
              className="w-full outline-none text-sm placeholder:text-[#8a94a6]"
            />
            <button
              onClick={() => {
                setSearchOpen(false);
                setSearchQuery("");
              }}
              className="p-1 hover:bg-[#f2f7ff] rounded-lg transition-colors"
            >
              <XIcon className="w-4 h-4 text-[#64748b]" />
            </button>
          </div>

          <div className="max-h-80 overflow-y-auto">
            {searchQuery.trim() === "" ? (
              <div
                className="px-4 py-8 text-center text-[#64748b] animate-fade-in-up"
                style={{ animationDelay: "0.2s" }}
              >
                <SearchIcon className="w-8 h-8 mx-auto mb-2 text-[#94a3b8]" />
                <p className="text-sm">Ketik untuk mencari menu...</p>
              </div>
            ) : filteredSections.length === 0 ? (
              <div
                className="px-4 py-8 text-center text-[#64748b] animate-fade-in-up"
                style={{ animationDelay: "0.2s" }}
              >
                <p className="text-sm">Tidak ada hasil untuk "{searchQuery}"</p>
              </div>
            ) : (
              <div className="py-2">
                {filteredSections.map((section, sectionIndex) => (
                  <div
                    key={section.key}
                    className="animate-fade-in-up"
                    style={{ animationDelay: `${0.2 + sectionIndex * 0.05}s` }}
                  >
                    {/* Section title */}
                    <div
                      className="px-4 py-2 text-xs font-semibold text-[#64748b] uppercase tracking-wide cursor-pointer hover:bg-[#f2f7ff] transition-colors"
                      onClick={() => handleItemClick(section.key)}
                    >
                      {section.title}
                    </div>

                    {/* Section items */}
                    {section.items.length > 0 && (
                      <div className="mb-2">
                        {section.items
                          .filter((item) =>
                            item.toLowerCase().includes(searchQuery.toLowerCase())
                          )
                          .map((item, itemIndex) => (
                            <div
                              key={item}
                              className="px-4 py-2 text-sm text-[#1d2430] cursor-pointer hover:bg-[#f2f7ff] transition-colors animate-fade-in-up"
                              style={{
                                animationDelay: `${0.3 + sectionIndex * 0.05 + itemIndex * 0.02}s`,
                              }}
                              onClick={() => handleItemClick(section.key, item)}
                            >
                              {item}
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}