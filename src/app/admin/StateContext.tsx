"use client";

import React, { createContext, useContext, useState } from "react";
import { useAuth } from "@/app/contexts/AuthContext";

type AdminStateContextValue = {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  activeMenu: string;
  setActiveMenu: (menu: string) => void;
  dataMasterOpen: boolean;
  setDataMasterOpen: (open: boolean) => void;
  resetDataOpen: boolean;
  setResetDataOpen: (open: boolean) => void;
  pengaturanOpen: boolean;
  setPengaturanOpen: (open: boolean) => void;
  managementFinanceOpen: boolean;
  setManagementFinanceOpen: (open: boolean) => void;
  isPageLoading: boolean;
  setIsPageLoading: (loading: boolean) => void;
  showUserDetail: boolean;
  setShowUserDetail: (show: boolean) => void;
};

const CashierStateContext = createContext<AdminStateContextValue | undefined>(
  undefined
);

export function CashierStateProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState("Data Master");
  const [dataMasterOpen, setDataMasterOpen] = useState(false);
  const [resetDataOpen, setResetDataOpen] = useState(false);
  const [pengaturanOpen, setPengaturanOpen] = useState(false);
  const [isPageLoading, setIsPageLoading] = useState(false);
  const [showUserDetail, setShowUserDetail] = useState<boolean>(false);
  const [managementFinanceOpen, setManagementFinanceOpen] = useState(false);

  const value: AdminStateContextValue = {
    sidebarOpen,
    setSidebarOpen,
    activeMenu,
    setActiveMenu,
    dataMasterOpen,
    setDataMasterOpen,
    resetDataOpen,
    setResetDataOpen,
    pengaturanOpen,
    setPengaturanOpen,
    managementFinanceOpen,
    setManagementFinanceOpen,
    isPageLoading,
    setIsPageLoading,
    showUserDetail,
    setShowUserDetail,
  };

  return (
    <CashierStateContext.Provider value={value}>
      {children}
    </CashierStateContext.Provider>
  );
}

export function useCashierState() {
  const ctx = useContext(CashierStateContext);
  if (!ctx) {
    throw new Error("useCashierState must be used within CashierStateProvider");
  }
  return ctx;
}
