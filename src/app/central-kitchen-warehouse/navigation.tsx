"use client";

import React, { useEffect, useState, useRef } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useAuth } from "../contexts/AuthContext";
import { useCashierState } from "./StateContext";
import PinSignal from "../pin-signal/PinSignal";

export default function Navigation() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, logout } = useAuth();
  const {
    sidebarOpen,
    setSidebarOpen,
    displayedSection,
    currentSection,
    activeMenu,
    setActiveMenu,
    activeTab,
    setActiveTab,
    drafts,
    showLogoutConfirm,
    setShowLogoutConfirm,
    isLogoutClosing,
    setIsLogoutClosing,
    isLogoutOpening,
    setIsLogoutOpening,
    showDraftPage,
    setShowDraftPage,
    setCurrentSection,
    setDisplayedSection,
    isPageLoading,
    activeWarehouseId,
    activeWarehouseName,
    hasNotSentPoWarning,
    setHasNotSentPoWarning,
    hasUnreceivedPoWarning,
    setHasUnreceivedPoWarning,
    hasPartialReceivedPoWarning,
    setHasPartialReceivedPoWarning,
  } = useCashierState();

  const [tickerOffset, setTickerOffset] = useState(0);
  const [isInteracting, setIsInteracting] = useState(false);

  const trackRef = useRef<HTMLDivElement>(null);
  const itemRef = useRef<HTMLSpanElement>(null);
  const contentWidthRef = useRef(0);
  const lastTimeRef = useRef<number | null>(null);
  const containerWidthRef = useRef(0);
  const tickerTouchStartXRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Muat status PO untuk ticker warning (approved, sent & partial_received) per gudang aktif (global)
  useEffect(() => {
    if (!activeWarehouseId) {
      setHasNotSentPoWarning(false);
      setHasUnreceivedPoWarning(false);
      setHasPartialReceivedPoWarning(false);
      return;
    }

    const controller = new AbortController();

    const loadPoWarnings = async () => {
      try {
        const params = new URLSearchParams();
        params.set("warehouse_id", activeWarehouseId);
        params.set("status", "approved,sent,partial_received");
        const res = await fetch(
          `/api/warehouse/purchase-orders?${params.toString()}`,
          { signal: controller.signal }
        );
        const json = await res.json().catch(() => null as any);
        if (!res.ok || json?.success === false) {
          setHasNotSentPoWarning(false);
          setHasUnreceivedPoWarning(false);
          setHasPartialReceivedPoWarning(false);
          return;
        }
        const data: any[] = Array.isArray(json?.data) ? json.data : [];
        setHasNotSentPoWarning(data.some((po) => po.status === "approved"));
        setHasUnreceivedPoWarning(data.some((po) => po.status === "sent"));
        setHasPartialReceivedPoWarning(
          data.some((po) => po.status === "partial_received")
        );
      } catch (e: any) {
        if (e?.name === "AbortError") return;
        console.error("Gagal memuat status PO untuk ticker", e);
        setHasNotSentPoWarning(false);
        setHasUnreceivedPoWarning(false);
        setHasPartialReceivedPoWarning(false);
      }
    };

    loadPoWarnings();
    return () => controller.abort();
  }, [activeWarehouseId]);

  useEffect(() => {
    if (isInteracting) return;

    let raf: number;

    const step = (timestamp: number) => {
      if (lastTimeRef.current == null) {
        lastTimeRef.current = timestamp;
      }

      const dt = timestamp - lastTimeRef.current;
      lastTimeRef.current = timestamp;

      const pixelsPerSecond = 50;
      const delta = (pixelsPerSecond * dt) / 1000;

      setTickerOffset((prev) => {
        const trackWidth = trackRef.current?.scrollWidth || 0;
        const containerWidth = containerRef.current?.offsetWidth || 0;
        if (trackWidth <= 0) return prev;
        let next = prev - delta;
        if (next < -trackWidth) {
          next = containerWidth;
        }
        return next;
      });

      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      lastTimeRef.current = null;
    };
  }, [isInteracting]);

  useEffect(() => {
    const measure = () => {
      if (itemRef.current) {
        contentWidthRef.current = itemRef.current.offsetWidth;
      }
      if (containerRef.current) {
        containerWidthRef.current = containerRef.current.offsetWidth;
      }
    };

    measure();
    const observer = new ResizeObserver(measure);
    if (itemRef.current) observer.observe(itemRef.current);
    if (containerRef.current) observer.observe(containerRef.current);

    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      observer.disconnect();
    };
  }, [activeWarehouseName]);

  const handleTickerWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsInteracting(true);

    const speed = 0.8;
    const delta = e.deltaY * speed;

    setTickerOffset((prev) => {
      const contentWidth = contentWidthRef.current;
      const containerWidth = containerWidthRef.current;
      if (!contentWidth) return prev;
      let next = prev - delta;
      return next;
    });

    clearTimeout((handleTickerWheel as any)._t);
    (handleTickerWheel as any)._t = setTimeout(() => {
      setIsInteracting(false);
    }, 250);
  };

  const handleTickerTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches && e.touches.length > 0) {
      tickerTouchStartXRef.current = e.touches[0].clientX;
      setIsInteracting(true);
    }
  };

  const handleTickerTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (tickerTouchStartXRef.current === null) return;
    
    const x = e.touches[0].clientX;
    const delta = x - tickerTouchStartXRef.current;

    setTickerOffset((prev) => {
      return prev + delta; 
    });

    tickerTouchStartXRef.current = x;
  };

  const handleTickerTouchEnd = () => {
    tickerTouchStartXRef.current = null;
    setTimeout(() => setIsInteracting(false), 200);
  };

  const getBreadcrumb = () => {
    return displayedSection; 
  };

  const handleMenuClick = (menuName: string) => { console.log("Menu clicked:", menuName); };
  const handleLogout = () => {
    setIsLogoutOpening(true);
    setTimeout(() => { setShowLogoutConfirm(true); setIsLogoutOpening(false); }, 150);
  };
  const closeLogoutModal = () => {
    setIsLogoutClosing(true);
    setTimeout(() => { setShowLogoutConfirm(false); setIsLogoutClosing(false); }, 300);
  };
  const confirmLogout = () => {
    setIsLogoutClosing(true);
    setTimeout(() => { logout(); router.push("/login"); }, 300);
  };
  const openDraftPage = () => { setShowDraftPage(true); };

  return (
    <>
      <div className="sticky top-0 bg-[#1283e3] text-white shadow-lg z-40">
        <div className="px-2 sm:px-4 lg:px-8">
          <div className="flex flex-wrap items-center gap-y-1 sm:flex-nowrap sm:justify-between min-h-12 sm:min-h-16">
            {/* Left Side */}
            <div className="flex items-center space-x-2 sm:space-x-4 min-w-0">
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="p-2 hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
              >
                <svg className="w-5 h-5 sm:w-6 sm:h-6 translate-y-0.5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M3 5a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM3 10a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM3 15a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" clipRule="evenodd"/>
                </svg>
              </button>

              {!isPageLoading && (
                <button
                  onClick={() => handleMenuClick(displayedSection)}
                  className="text-sm sm:text-base font-semibold translate-y-0.5 truncate max-w-[160px] sm:max-w-none"
                >
                  {getBreadcrumb()}
                </button>
              )}
            </div>

            <div className="flex space-x-1" />

            {/* Right Side */}
            <div className="flex items-center gap-2 ml-auto flex-wrap sm:flex-nowrap">
              <PinSignal showLatency={true} className="mr-1" />
              {!isPageLoading && currentSection === "Point of Sale" && (
                <button onClick={openDraftPage} className="relative pl-1 p-2 hover:bg-white/10 rounded-lg transition-colors translate-y-0.5 cursor-pointer" title="Buka Draft">
                   <svg className="w-4 h-4 sm:w-6 sm:h-6 translate-x-0.5" fill="currentColor" viewBox="0 0 20 20">
                     <path d="M6 2h8a1 1 0 011 1v1a1 1 0 01-.293.707L12.414 8l2.293 3.293A1 1 0 0115 12v1a1 1 0 01-1 1H6a1 1 0 01-1-1v-1a1 1 0 01.293-.707L7.586 8 5.293 4.707A1 1 0 015 4V3a1 1 0 011-1zm1 2l2.5 3L7 10H13l-2.5-3L13 4H7z" />
                   </svg>
                   {(drafts || []).length > 0 && (
                     <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-4 w-4 sm:h-5 sm:w-5 flex items-center justify-center">
                       {(drafts || []).length}
                     </span>
                   )}
                </button>
              )}
              <button onClick={handleLogout} className="ml-1 px-2 sm:px-3 py-1.5 flex items-center gap-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer text-xs sm:text-sm">
                <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H9m4 4v1a2 2 0 01-2 2H6a2 2 0 01-2-2V7a2 2 0 012-2h5a2 2 0 012 2v1"/>
                </svg>
                <span className="hidden sm:inline font-medium">Logout</span>
              </button>
            </div>
          </div>

          {false && activeWarehouseName && (
            <div 
              ref={containerRef} 
              onWheel={handleTickerWheel}
              onTouchStart={handleTickerTouchStart}
              onTouchMove={handleTickerTouchMove}
              onTouchEnd={handleTickerTouchEnd}
              className="overflow-hidden bg-blue-600/10 py-1 cursor-grab active:cursor-grabbing touch-pan-y relative z-10" 
            >
              <div
                ref={trackRef}
                className="flex w-max items-center gap-0 whitespace-nowrap select-none [will-change:transform]"
                style={{ transform: `translateX(${tickerOffset}px)` }}
              >
                {/* Gunakan span pertama sebagai anchor ukuran konten ticker */}
                <span ref={itemRef} className="px-1 text-xs sm:text-sm"></span>

                {/* Separator dan warning: PO belum dikirim (approved) */}
                {hasNotSentPoWarning && (
                  <>
                    <span className="px-1 text-xs sm:text-sm"> | </span>
                    <span className="px-4 font-semibold text-lg lg:text-lg text-green-400">
                      Ada PO yang belum dikirim
                    </span>
                  </>
                )}

                {/* Separator dan warning: PO belum diterima (sent) */}
                {hasUnreceivedPoWarning && (
                  <>
                    <span className="px-1 text-xs sm:text-sm"> | </span>
                    <span className="px-4 font-semibold text-lg lg:text-lg text-red-700">
                      Ada PO yang belum diterima
                    </span>
                  </>
                )}

                {/* Separator dan warning: PO diterima sebagian (partial_received) */}
                {hasPartialReceivedPoWarning && (
                  <>
                    <span className="px-1 text-xs sm:text-sm"> | </span>
                    <span className="px-4 font-semibold text-lg lg:text-lg text-yellow-400">
                      Ada PO yang hanya diterima sebagian 
                    </span>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Logout Confirmation Modal */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 bg-black/80 bg-opacity-50 flex items-center justify-center z-50">
          <div className={`bg-white rounded-lg p-6 max-w-sm w-full mx-4 transform transition-all duration-300 ${isLogoutClosing ? "scale-95 opacity-0" : isLogoutOpening ? "scale-95 opacity-0" : "scale-100 opacity-100"}`}>
            <div className="flex flex-col h-full">
              <div className="text-center">
                <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
                  <svg className="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">Ingin Keluar?</h3>
                </div>
                <div className="flex justify-between mt-2">
                  <button onClick={closeLogoutModal} className="mr-2 bg-gray-200 text-gray-700 py-2 px-4 rounded-md text-sm font-medium hover:bg-gray-300 transition-colors cursor-pointer">Tidak</button>
                  <button onClick={confirmLogout} className="ml-2 bg-red-600 text-white py-2 px-4 rounded-md text-sm font-medium hover:bg-red-700 transition-colors cursor-pointer">Iya</button>
                </div>
              </div>
            </div>
        </div>
      )}
    </>
  );
}