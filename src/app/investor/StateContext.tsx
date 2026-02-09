"use client";

import { ReactNode, useState, createContext, useContext } from "react";
import { useAuth } from "../contexts/AuthContext";
import {
  HomeIcon,
  PackageIcon,
  UsersIcon,
  ReceiptIcon,
  ClockIcon,
  ShoppingBagIcon,
  BarChart3Icon,
  TrendingUp,
  HistoryIcon,
  FileTextIcon,
  DollarSignIcon,
  Calendar,
  WrenchIcon,
  CheckSquareIcon,
  BanknoteIcon,
  WarehouseIcon,
  StoreIcon,
  HelpCircleIcon,
} from "lucide-react";

// Tipe untuk menu item
interface MenuItem {
  id: string;
  display: string;
  title: string;
  icon: React.ReactNode;
  level_menu: 1 | 2 | 3 | 4;
  relation_menu?: string;
  route_mode: "State" | "URL";
  route: string | boolean;
  children?: MenuItem[];
}

// Tipe untuk context
interface InvestorContextType {
  open: boolean;
  setOpen: (open: boolean) => void;
  currentPage: string;
  setCurrentPage: (page: string) => void;
  currentSubPage: string;
  setCurrentSubPage: (subPage: string) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  menuItems: MenuItem[];
  setMenuItems: (items: MenuItem[]) => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  setExpanded: (expanded: Record<string, boolean> | ((prev: Record<string, boolean>) => Record<string, boolean>)) => void;
  expanded: Record<string, boolean>;
  // Profile states
  profileDropdownOpen: boolean;
  setProfileDropdownOpen: (open: boolean) => void;
  showProfileModal: boolean;
  setShowProfileModal: (show: boolean) => void;
  profileEditMode: boolean;
  setProfileEditMode: (edit: boolean) => void;
  profileSubmitting: boolean;
  setProfileSubmitting: (submitting: boolean) => void;
  profileError: string | null;
  setProfileError: (error: string | null) => void;
  profileUsername: string;
  setProfileUsername: (username: string) => void;
  profileFullName: string;
  setProfileFullName: (fullName: string) => void;
  profileEmail: string;
  setProfileEmail: (email: string) => void;
  profilePhone: string;
  setProfilePhone: (phone: string) => void;
  // Password states
  showPasswordModal: boolean;
  setShowPasswordModal: (show: boolean) => void;
  passwordSubmitting: boolean;
  setPasswordSubmitting: (submitting: boolean) => void;
  passwordSuccess: boolean;
  setPasswordSuccess: (success: boolean) => void;
  passwordError: string | null;
  setPasswordError: (error: string | null) => void;
  newPassword: string;
  setNewPassword: (password: string) => void;
  confirmPassword: string;
  setConfirmPassword: (password: string) => void;
  showPasswords: boolean;
  setShowPasswords: (show: boolean) => void;
  // Logout states
  showLogoutConfirm: boolean;
  setShowLogoutConfirm: (show: boolean) => void;
  // List Menu State
  transactionState: boolean;
  setTransactionState: (state: boolean) => void;
  kepegawaianState: boolean;
  setKepegawaianState: (state: boolean) => void;
  laporanPembukuanState: boolean;
  setLaporanPembukuanState: (state: boolean) => void;
  maintenanceTeknisiState: boolean;
  setMaintenanceTeknisiState: (state: boolean) => void;
  warehouseState: boolean;
  setWarehouseState: (state: boolean) => void;
  // Sidebar states
  hoverSection: string | null;
  setHoverSection: (section: string | null) => void;
  hoverY: number;
  setHoverY: (y: number) => void;
  avatarBg: string;
  initial: string;
  user: any;
  reloadUser: () => Promise<void>;
  logout: () => void;
  ResetFitur: React.ComponentType<{ compact?: boolean }>;
}

// Context
const InvestorContext = createContext<InvestorContextType | null>(null);

export function useInvestorContext() {
  const context = useContext(InvestorContext);
  if (!context) {
    throw new Error("useInvestorContext must be used within InvestorProvider");
  }
  return context;
}

// Provider Component
interface InvestorProviderProps {
  children: ReactNode;
}

export default function InvestorProvider({ children }: InvestorProviderProps) {
  const { user, reloadUser, logout } = useAuth();
  
  // Navigation states
  const [open, setOpen] = useState(true);
  const [currentPage, setCurrentPage] = useState("dashboard");
  const [currentSubPage, setCurrentSubPage] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("dashboard");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  // Profile states
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileEditMode, setProfileEditMode] = useState(false);
  const [profileSubmitting, setProfileSubmitting] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileUsername, setProfileUsername] = useState("");
  const [profileFullName, setProfileFullName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [profilePhone, setProfilePhone] = useState("");

  // Password states
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);

  // List Menu State
  const [transactionState, setTransactionState] = useState(false);
  const [kepegawaianState, setKepegawaianState] = useState(false);
  const [laporanPembukuanState, setLaporanPembukuanState] = useState(false);
  const [maintenanceTeknisiState, setMaintenanceTeknisiState] = useState(false);
  const [warehouseState, setWarehouseState] = useState(false);

  // Logout states
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  // Sidebar states
  const [hoverSection, setHoverSection] = useState<string | null>(null);
  const [hoverY, setHoverY] = useState(0);

  // Menu items dengan struktur dinamis
  const [menuItems, setMenuItems] = useState<MenuItem[]>([
    {
      id: "dashboard",
      display: "Dashboard",
      title: "Dashboard",
      icon: <HomeIcon className="w-5 h-5" />,
      level_menu: 1,
      route_mode: "URL",
      route: "/investor/dashboard"
    },
    {
      id: "produk",
      display: "Produk",
      title: "Produk",
      icon: <PackageIcon className="w-5 h-5" />,
      level_menu: 1,
      route_mode: "URL",
      route: "/investor/produk"
    },
    {
      id: "transaction",
      display: "Transaksi & Pembayaran",
      title: "Transaksi & Pembayaran",
      icon: <ReceiptIcon className="w-5 h-5" />,
      level_menu: 1,
      route_mode: "State",
      route: transactionState
    },
    {
      id: "transaction-history",
      display: "History Transaksi Outlet",
      title: "History Transaksi Outlet",
      icon: <UsersIcon className="w-5 h-5" />,
      level_menu: 2,
      relation_menu: "transaction",
      route_mode: "URL",
      route: "/investor/transaction-history-outlet"
    },
    {
      id: "customer",
      display: "Pelanggan Dawa",
      title: "Pelanggan",
      icon: <UsersIcon className="w-5 h-5" />,
      level_menu: 1,
      route_mode: "URL",
      route: "/investor/customer-outlet"
    },
    {
      id: "kepegawaian",
      display: "Kepegawaian",
      title: "Kepegawaian",
      icon: <ClockIcon className="w-5 h-5" />,
      level_menu: 1,
      route_mode: "State",
      route: kepegawaianState
    },
    {
      id: "absence",
      display: "Absensi Karyawan",
      title: "Absensi",
      icon: <ClockIcon className="w-5 h-5" />,
      level_menu: 2,
      relation_menu: "kepegawaian",
      route_mode: "URL",
      route: "/investor/absensi"
    },
    {
      id: "laporan-pembukuan",
      display: "Laporan & Pembukuan",
      title: "Laporan & Pembukuan",
      icon: <BarChart3Icon className="w-5 h-5" />,
      level_menu: 1,
      route_mode: "State",
      route: laporanPembukuanState
    },
    {
      id: "riwayat-laporan-penjualan-outlet",
      display: "Riwayat Laporan Penjualan Outlet",
      title: "Laporan Penjualan Outlet",
      icon: <TrendingUp className="w-5 h-5" />,
      level_menu: 2,
      relation_menu: "laporan-pembukuan",
      route_mode: "URL",
      route: "/investor/history-laporan-penjualan-outlet"
    },
    {
      id: "riwayat-pembelian-penjualan-outlet",
      display: "Riwayat Laporan Pembelian Outlet",
      title: "Laporan Pembelian Outlet",
      icon: <ShoppingBagIcon className="w-5 h-5" />,
      level_menu: 2,
      relation_menu: "laporan-pembukuan",
      route_mode: "URL",
      route: "/investor/history-laporan-pembelian-outlet"
    },
    {
      id: "riwayat-laporan-penjualan-warehouse",
      display: "Riwayat Laporan Penjualan Warehouse",
      title: "Laporan Penjualan WH",
      icon: <WarehouseIcon className="w-5 h-5" />,
      level_menu: 2,
      relation_menu: "laporan-pembukuan",
      route_mode: "URL",
      route: "/investor/history-laporan-penjualan-wh"
    },
    {
      id: "riwayat-laporan-pembelian-warehouse",
      display: "Riwayat Laporan Pembelian Warehouse",
      title: "Laporan Pembelian WH",
      icon: <WarehouseIcon className="w-5 h-5" />,
      level_menu: 2,
      relation_menu: "laporan-pembukuan",
      route_mode: "URL",
      route: "/investor/history-laporan-pembelian-wh"
    },
    {
      id: "laporan-laba-rugi",
      display: "Laporan Laba Rugi",
      title: "Laporan Laba Rugi",
      icon: <DollarSignIcon className="w-5 h-5" />,
      level_menu: 2,
      relation_menu: "laporan-pembukuan",
      route_mode: "URL",
      route: "/investor/laporan-laba-rugi"
    },
    {
      id: "laporan-laba-rugi-bulanan",
      display: "Laporan Laba Rugi Bulanan",
      title: "Laporan Laba Rugi Bulanan",
      icon: <Calendar className="w-5 h-5" />,
      level_menu: 2,
      relation_menu: "laporan-pembukuan",
      route_mode: "URL",
      route: "/investor/laporan-laba-rugi-bulanan"
    },
    {
      id: "maintenance-teknisi",
      display: "Maintenance / Teknisi Ops",
      title: "Maintenance / Teknisi Ops",
      icon: <WrenchIcon className="w-5 h-5" />,
      level_menu: 1,
      route_mode: "State",
      route: maintenanceTeknisiState
    },
    {
      id: "approval-petty-cash",
      display: "Approval Petty Cash",
      title: "Approval Petty Cash",
      icon: <CheckSquareIcon className="w-5 h-5" />,
      level_menu: 2,
      relation_menu: "maintenance-teknisi",
      route_mode: "URL",
      route: "/investor/approval-petty-cash"
    },
    {
      id: "history-petty-cash",
      display: "History Petty Cash",
      title: "History Petty Cash",
      icon: <HistoryIcon className="w-5 h-5" />,
      level_menu: 2,
      relation_menu: "maintenance-teknisi",
      route_mode: "URL",
      route: "/investor/history-petty-cash"
    },
    {
      id: "rekening-bank-petty-cash",
      display: "Rekening Bank Petty Cash",
      title: "Rekening Bank Petty Cash",
      icon: <BanknoteIcon className="w-5 h-5" />,
      level_menu: 2,
      relation_menu: "maintenance-teknisi",
      route_mode: "URL",
      route: "/investor/rekening-bank-petty-cash"
    },
    {
      id: "warehouse",
      display: "Warehouse",
      title: "Warehouse",
      icon: <WarehouseIcon className="w-5 h-5" />,
      level_menu: 1,
      route_mode: "State",
      route: warehouseState
    },
    {
      id: "history-rekening-bank-warehouse",
      display: "Rekening Bank Transaksi Warehouse",
      title: "Rekening Bank Transaksi Warehouse",
      icon: <StoreIcon className="w-5 h-5" />,
      level_menu: 2,
      relation_menu: "warehouse",
      route_mode: "URL",
      route: "/investor/history-rekening-bank-wh"
    },
    {
      id: "info-bantuan",
      display: "Info & Bantuan",
      title: "Info & Bantuan",
      icon: <HelpCircleIcon className="w-5 h-5" />,
      level_menu: 1,
      route_mode: "URL",
      route: "/investor/info-bantuan"
    }
  ]);

  // Avatar calculations
  const avatarBg = user?.username ? `hsl(${(user.username.charCodeAt(0) * 137.5) % 360}, 70%, 50%)` : "#1283e3";
  const initial = (user?.full_name || user?.username || "U").charAt(0).toUpperCase();

  // Mock ResetFitur component
  const ResetFitur: React.ComponentType<{ compact?: boolean }> = () => null;

  return (
    <InvestorContext.Provider value={{
      // Navigation states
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
      setMenuItems,
      activeTab,
      setActiveTab,
      setExpanded,
      expanded,
      // Profile states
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
      // Password states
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
      // Logout states
      showLogoutConfirm,
      setShowLogoutConfirm,
      // List Menu State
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
      // Sidebar states
      hoverSection,
      setHoverSection,
      hoverY,
      setHoverY,
      // User and utility
      avatarBg,
      initial,
      user,
      reloadUser,
      logout,
      ResetFitur
    }}>
      {children}
    </InvestorContext.Provider>
  );
}