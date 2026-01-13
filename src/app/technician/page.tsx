"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useRouter } from "next/navigation";
import { PlusIcon, TrashIcon, EditIcon } from "../components/Icons";

interface Technician {
  id: string;
  name: string;
  whatsapp: string;
  branchPIC: string;
}

type JobStatus = "menunggu" | "disetujui" | "dikerjakan" | "selesai";

interface JobItem {
  id: string;
  title: string;
  priority: "Rendah" | "Sedang" | "Tinggi";
  createdAt: string;
  status: JobStatus;
  approvedAt?: string;
  workingAt?: string;
  finishedAt?: string;
  assignedTechnicianIds?: string[]; // required when status = dikerjakan/selesai
  completionNote?: string; // required to finish
  completionCostRp?: number; // required to finish
}

export default function TechnicianPage() {
  const { user, logout, isLoading } = useAuth();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState("Dashboard");
  const [currentSection, setCurrentSection] = useState<string>("Dashboard");
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const displayName = (user?.full_name || user?.username || "-");
  const initial = useMemo(
    () => (displayName.trim().charAt(0) || "?").toLowerCase(),
    [displayName]
  );
  const [technicians, setTechnicians] = useState<Technician[]>([
    {
      id: "1",
      name: "Rama",
      whatsapp: "+62 812-1111-1111",
      branchPIC: "Jakarta",
    },
    {
      id: "2",
      name: "Sari",
      whatsapp: "+62 812-2222-2222",
      branchPIC: "Bandung",
    },
    {
      id: "3",
      name: "Adi",
      whatsapp: "+62 812-3333-3333",
      branchPIC: "Surabaya",
    },
    {
      id: "4",
      name: "Budi",
      whatsapp: "+62 812-4444-4444",
      branchPIC: "Medan",
    },
    {
      id: "5",
      name: "Citra",
      whatsapp: "+62 812-5555-5555",
      branchPIC: "Yogyakarta",
    },
    {
      id: "6",
      name: "Dedi",
      whatsapp: "+62 812-6666-6666",
      branchPIC: "Semarang",
    },
    {
      id: "7",
      name: "Eka",
      whatsapp: "+62 812-7777-7777",
      branchPIC: "Makassar",
    },
    {
      id: "8",
      name: "Fira",
      whatsapp: "+62 812-8888-8888",
      branchPIC: "Palembang",
    },
    {
      id: "9",
      name: "Gita",
      whatsapp: "+62 812-9999-9999",
      branchPIC: "Denpasar",
    },
    {
      id: "10",
      name: "Hadi",
      whatsapp: "+62 812-1010-1010",
      branchPIC: "Manado",
    },
  ]);
  const [newTechnician, setNewTechnician] = useState({
    name: "",
    whatsapp: "",
    branchPIC: "",
  });
  const [editTechnicianModal, setEditTechnicianModal] = useState<{
    open: boolean;
    id?: string;
    name: string;
    whatsapp: string;
    branchPIC: string;
  }>({ open: false, id: undefined, name: "", whatsapp: "", branchPIC: "" });
  const [deleteConfirm, setDeleteConfirm] = useState<{
    open: boolean;
    id?: string;
    name?: string;
  }>({ open: false });
  const [formError, setFormError] = useState<string>("");

  const formatPhoneToIndonesia = (input: string) => {
    const digits = (input || "").replace(/[^0-9]/g, "");
    let rest = digits;
    if (rest.startsWith("62")) {
      rest = rest.slice(2);
    } else if (rest.startsWith("0")) {
      rest = rest.slice(1);
    }
    // Grouping: 3-4-4-... as needed
    const g1 = rest.slice(0, 3);
    const g2 = rest.slice(3, 7);
    const g3 = rest.slice(7, 11);
    const gExtra = rest.slice(11);
    const parts: string[] = [];
    if (g1) parts.push(g1);
    if (g2) parts.push(g2);
    if (g3) parts.push(g3);
    if (gExtra) {
      // chunk remaining by 4s
      for (let i = 0; i < gExtra.length; i += 4) {
        parts.push(gExtra.slice(i, i + 4));
      }
    }
    const formatted = parts.join("-");
    return `+62 ${formatted}`.trimEnd();
  };

  // Jobs demo data and status management
  const [jobs, setJobs] = useState<JobItem[]>([
    {
      id: "PR001",
      title: "Perbaikan Printer Canon Pixma",
      priority: "Tinggi",
      createdAt: "2025-10-12T09:30:00Z",
      status: "menunggu",
    },
    {
      id: "SRV002",
      title: "Maintenance Server Database",
      priority: "Sedang",
      createdAt: "2025-10-12T10:15:00Z",
      status: "disetujui",
    },
    {
      id: "SW003",
      title: "Installasi Software Office",
      priority: "Rendah",
      createdAt: "2025-10-12T11:00:00Z",
      status: "dikerjakan",
      workingAt: "2025-10-12T12:00:00Z",
      assignedTechnicianIds: ["1"],
    },
    {
      id: "NET004",
      title: "Setup Jaringan WiFi Kantor",
      priority: "Tinggi",
      createdAt: "2025-10-12T13:30:00Z",
      status: "menunggu",
    },
    {
      id: "HDW005",
      title: "Perbaikan Harddisk Rusak",
      priority: "Sedang",
      createdAt: "2025-10-12T14:00:00Z",
      status: "disetujui",
    },
    {
      id: "MON006",
      title: "Kalibrasi Monitor Warna",
      priority: "Rendah",
      createdAt: "2025-10-12T15:15:00Z",
      status: "dikerjakan",
      workingAt: "2025-10-12T16:00:00Z",
      assignedTechnicianIds: ["2", "3"],
    },
    {
      id: "UPS007",
      title: "Maintenance UPS Server",
      priority: "Tinggi",
      createdAt: "2025-10-12T16:30:00Z",
      status: "menunggu",
    },
    {
      id: "CAM008",
      title: "Installasi Kamera CCTV",
      priority: "Sedang",
      createdAt: "2025-10-12T17:00:00Z",
      status: "disetujui",
    },
    {
      id: "KEY009",
      title: "Perbaikan Keyboard Mechanical",
      priority: "Rendah",
      createdAt: "2025-10-12T18:00:00Z",
      status: "menunggu",
    },
    {
      id: "ROU010",
      title: "Konfigurasi Router Baru",
      priority: "Tinggi",
      createdAt: "2025-10-12T19:00:00Z",
      status: "dikerjakan",
      workingAt: "2025-10-12T20:00:00Z",
      assignedTechnicianIds: ["4"],
    },
  ]);

  // History after finished
  const [history, setHistory] = useState<JobItem[]>([
    {
      id: "COM001",
      title: "Perbaikan Laptop Lenovo ThinkPad",
      priority: "Tinggi",
      createdAt: "2025-10-10T09:00:00Z",
      status: "selesai",
      approvedAt: "2025-10-10T10:00:00Z",
      workingAt: "2025-10-10T11:00:00Z",
      finishedAt: "2025-10-10T15:30:00Z",
      assignedTechnicianIds: ["1", "2"],
      completionNote: "Ganti RAM 8GB, install ulang Windows 11, update driver",
      completionCostRp: 850000,
    },
    {
      id: "COM002",
      title: "Setup Server Baru",
      priority: "Sedang",
      createdAt: "2025-10-09T08:30:00Z",
      status: "selesai",
      approvedAt: "2025-10-09T09:00:00Z",
      workingAt: "2025-10-09T10:00:00Z",
      finishedAt: "2025-10-09T17:00:00Z",
      assignedTechnicianIds: ["3"],
      completionNote:
        "Install Ubuntu Server 22.04, konfigurasi Apache, MySQL, PHP",
      completionCostRp: 1200000,
    },
    {
      id: "COM003",
      title: "Perbaikan Printer HP LaserJet",
      priority: "Rendah",
      createdAt: "2025-10-08T14:00:00Z",
      status: "selesai",
      approvedAt: "2025-10-08T14:30:00Z",
      workingAt: "2025-10-08T15:00:00Z",
      finishedAt: "2025-10-08T16:30:00Z",
      assignedTechnicianIds: ["4"],
      completionNote:
        "Ganti cartridge toner, bersihkan roller, kalibrasi warna",
      completionCostRp: 450000,
    },
    {
      id: "COM004",
      title: "Installasi Software Adobe Creative Suite",
      priority: "Sedang",
      createdAt: "2025-10-07T10:00:00Z",
      status: "selesai",
      approvedAt: "2025-10-07T10:30:00Z",
      workingAt: "2025-10-07T11:00:00Z",
      finishedAt: "2025-10-07T13:00:00Z",
      assignedTechnicianIds: ["5"],
      completionNote:
        "Install Photoshop, Illustrator, Premiere Pro, After Effects",
      completionCostRp: 300000,
    },
    {
      id: "COM005",
      title: "Perbaikan Monitor Dell 24 inch",
      priority: "Tinggi",
      createdAt: "2025-10-06T11:00:00Z",
      status: "selesai",
      approvedAt: "2025-10-06T11:30:00Z",
      workingAt: "2025-10-06T12:00:00Z",
      finishedAt: "2025-10-06T14:00:00Z",
      assignedTechnicianIds: ["6", "7"],
      completionNote: "Ganti panel LCD, perbaiki backlight, kalibrasi warna",
      completionCostRp: 1500000,
    },
    {
      id: "COM006",
      title: "Setup Jaringan LAN Kantor",
      priority: "Tinggi",
      createdAt: "2025-10-05T08:00:00Z",
      status: "selesai",
      approvedAt: "2025-10-05T08:30:00Z",
      workingAt: "2025-10-05T09:00:00Z",
      finishedAt: "2025-10-05T16:00:00Z",
      assignedTechnicianIds: ["8", "9"],
      completionNote: "Install kabel UTP, setup switch, konfigurasi IP static",
      completionCostRp: 2000000,
    },
    {
      id: "COM007",
      title: "Maintenance AC Server Room",
      priority: "Sedang",
      createdAt: "2025-10-04T13:00:00Z",
      status: "selesai",
      approvedAt: "2025-10-04T13:30:00Z",
      workingAt: "2025-10-04T14:00:00Z",
      finishedAt: "2025-10-04T15:30:00Z",
      assignedTechnicianIds: ["10"],
      completionNote: "Bersihkan filter, isi freon, cek sensor suhu",
      completionCostRp: 750000,
    },
    {
      id: "COM008",
      title: "Perbaikan Mouse Wireless Logitech",
      priority: "Rendah",
      createdAt: "2025-10-03T15:00:00Z",
      status: "selesai",
      approvedAt: "2025-10-03T15:30:00Z",
      workingAt: "2025-10-03T16:00:00Z",
      finishedAt: "2025-10-03T16:30:00Z",
      assignedTechnicianIds: ["1"],
      completionNote: "Ganti baterai, bersihkan sensor, update driver",
      completionCostRp: 150000,
    },
  ]);

  // Modals state
  const [assignModal, setAssignModal] = useState<{
    open: boolean;
    jobId?: string;
    selectedTechIds: Set<string>;
  }>({ open: false, jobId: undefined, selectedTechIds: new Set() });
  const [finishModal, setFinishModal] = useState<{
    open: boolean;
    jobId?: string;
    note: string;
    cost: string;
  }>({ open: false, jobId: undefined, note: "", cost: "" });
  const [detailModal, setDetailModal] = useState<{
    open: boolean;
    job?: JobItem;
  }>({ open: false, job: undefined });

  // Check authentication
  useEffect(() => {
    if (!isLoading) {
      const role = (user?.role || "").toLowerCase();
      const allowed = role === "teknisi" || role === "technician";
      if (!user || !allowed) {
        router.push("/login");
      }
    }
  }, [user, isLoading, router]);

  // Sidebar menu items
  const menuItems = [
    {
      name: "Dashboard",
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z"
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M8 5a2 2 0 012-2h4a2 2 0 012 2v6H8V5z"
          />
        </svg>
      ),
      active: true,
    },
    {
      name: "Riwayat Perbaikan",
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
          />
        </svg>
      ),
    },
    {
      name: "Teknisi",
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
          />
        </svg>
      ),
    },
    {
      name: "Info & Bantuan",
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M13 16h-1v-4h-1m2-4h.01M12 6a9 9 0 100 18 9 9 0 000-18z"
          />
        </svg>
      ),
    },
  ];

  const handleMenuClick = (menuName: string) => {
    setActiveMenu(menuName);
    setCurrentSection(menuName);
    if (menuName === "Info & Bantuan") {
      router.push("/technician/info-bantuan");
    }
  };

  // Persist sidebar open state across pages and defaults to open on desktop
  useEffect(() => {
    try {
      const saved =
        typeof window !== "undefined"
          ? localStorage.getItem("sidebarOpen")
          : null;
      if (saved === null) {
        // Default: open on desktop, closed on mobile
        const isDesktop =
          typeof window !== "undefined" && window.innerWidth >= 1024;
        setSidebarOpen(isDesktop);
      } else {
        setSidebarOpen(saved === "true");
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      if (typeof window !== "undefined") {
        localStorage.setItem("sidebarOpen", String(sidebarOpen));
      }
    } catch {}
  }, [sidebarOpen]);

  // Load teknisi from localStorage once
  useEffect(() => {
    try {
      const raw =
        typeof window !== "undefined"
          ? localStorage.getItem("technicians")
          : null;
      if (raw) {
        const parsed = JSON.parse(raw) as Technician[];
        if (Array.isArray(parsed) && parsed.length >= 0) setTechnicians(parsed);
      }
    } catch {}
  }, []);

  // Persist teknisi every change
  useEffect(() => {
    try {
      if (typeof window !== "undefined") {
        localStorage.setItem("technicians", JSON.stringify(technicians));
      }
    } catch {}
  }, [technicians]);

  const validateTechnician = (data: {
    name: string;
    whatsapp: string;
    branchPIC: string;
  }) => {
    const name = data.name.trim();
    const whatsapp = data.whatsapp.trim();
    const branchPIC = data.branchPIC.trim();
    if (!name || !whatsapp || !branchPIC) return "Semua field wajib diisi";
    // simple WA validation: must contain digits and optional +, spaces, dashes
    const normalized = formatPhoneToIndonesia(whatsapp);
    const onlyDigits = normalized.replace(/[^0-9]/g, "");
    if (onlyDigits.length < 11) return "Nomor WA tidak valid"; // +62 plus minimal 9 digits
    return "";
  };

  const handleAddTechnician = () => {
    const err = validateTechnician(newTechnician);
    if (err) {
      setFormError(err);
      return;
    }
    const technician: Technician = {
      id: Date.now().toString(),
      name: newTechnician.name.trim(),
      whatsapp: newTechnician.whatsapp.trim(),
      branchPIC: newTechnician.branchPIC.trim(),
    };
    setTechnicians([...technicians, technician]);
    setNewTechnician({ name: "", whatsapp: "", branchPIC: "" });
    setFormError("");
  };

  const handleDeleteTechnician = (id: string) => {
    setTechnicians(technicians.filter((tech) => tech.id !== id));
  };

  const openEditTechnician = (tech: Technician) => {
    setEditTechnicianModal({
      open: true,
      id: tech.id,
      name: tech.name,
      whatsapp: tech.whatsapp,
      branchPIC: tech.branchPIC,
    });
    setFormError("");
  };

  const submitEditTechnician = () => {
    if (!editTechnicianModal.id) return;
    const payload = {
      name: editTechnicianModal.name,
      whatsapp: editTechnicianModal.whatsapp,
      branchPIC: editTechnicianModal.branchPIC,
    };
    const err = validateTechnician(payload);
    if (err) {
      setFormError(err);
      return;
    }
    setTechnicians((prev) =>
      prev.map((t) =>
        t.id === editTechnicianModal.id
          ? {
              ...t,
              name: payload.name.trim(),
              whatsapp: payload.whatsapp.trim(),
              branchPIC: payload.branchPIC.trim(),
            }
          : t
      )
    );
    setEditTechnicianModal({
      open: false,
      id: undefined,
      name: "",
      whatsapp: "",
      branchPIC: "",
    });
    setFormError("");
  };

  // Status transitions
  const approveJob = (jobId: string) => {
    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? { ...j, status: "disetujui", approvedAt: new Date().toISOString() }
          : j
      )
    );
  };

  const openAssignTechnician = (jobId: string) => {
    setAssignModal({ open: true, jobId, selectedTechIds: new Set() });
  };

  const submitAssignTechnician = () => {
    if (!assignModal.jobId) return;
    const selected = Array.from(assignModal.selectedTechIds);
    if (selected.length === 0) return; // guard; button disabled in UI
    setJobs((prev) =>
      prev.map((j) =>
        j.id === assignModal.jobId
          ? {
              ...j,
              status: "dikerjakan",
              workingAt: new Date().toISOString(),
              assignedTechnicianIds: selected,
            }
          : j
      )
    );
    setAssignModal({
      open: false,
      jobId: undefined,
      selectedTechIds: new Set(),
    });
  };

  const openFinishJob = (jobId: string) => {
    setFinishModal({ open: true, jobId, note: "", cost: "" });
  };

  const submitFinishJob = () => {
    if (!finishModal.jobId) return;
    const note = finishModal.note.trim();
    const costNumber = Number(
      (finishModal.cost || "").toString().replace(/[^0-9.-]/g, "")
    );
    if (!note || !Number.isFinite(costNumber) || costNumber < 0) return; // guard; button disabled
    setJobs((prev) => prev.filter((j) => j.id !== finishModal.jobId));
    setHistory((prev) => [
      ...prev,
      ...jobs
        .filter((j) => j.id === finishModal.jobId)
        .map(
          (j): JobItem => ({
            ...j,
            status: "selesai" as JobStatus,
            finishedAt: new Date().toISOString(),
            completionNote: note,
            completionCostRp: Math.round(costNumber),
          })
        ),
    ]);
    setFinishModal({ open: false, jobId: undefined, note: "", cost: "" });
  };

  const openJobDetail = (job: JobItem) => {
    setDetailModal({ open: true, job });
  };

  // Dashboard metrics
  const techniciansOnJobIds = useMemo(() => {
    const ids = new Set<string>();
    jobs.forEach((j) => {
      if (j.status === "dikerjakan" && j.assignedTechnicianIds)
        j.assignedTechnicianIds.forEach((id) => ids.add(id));
    });
    return ids;
  }, [jobs]);

  const totalOnJob = techniciansOnJobIds.size;
  const totalStandby = technicians.length - totalOnJob;
  const totalRunning = jobs.filter((j) => j.status === "dikerjakan").length;
  const totalWaiting = jobs.filter((j) => j.status === "menunggu").length;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#1283e3] mx-auto mb-4"></div>
          <p className="text-gray-600">Memuat...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        ></div>
      )}

      {/* Sidebar */}
      <div
        className={`${sidebarOpen ? "w-80" : "w-16"} lg:${
          sidebarOpen ? "w-80" : "w-16"
        } transition-all duration-300 bg-white shadow-lg fixed lg:fixed z-50 lg:z-auto h-full overflow-hidden`}
      >
        <div className="h-full flex flex-col">
          {/* Sidebar Header - Blue Section */}
          <div className="bg-gradient-to-br from-[#1283e3] to-[#0f6bb8] p-4 lg:p-6 relative overflow-hidden">
            {/* Background Pattern */}
            <div className="absolute inset-0 opacity-20">
              <div className="absolute top-0 right-0 w-20 h-20 bg-white transform rotate-45"></div>
              <div className="absolute bottom-0 left-0 w-16 h-16 bg-white transform rotate-12"></div>
              <div className="absolute top-1/2 right-1/4 w-12 h-12 bg-white transform rotate-45"></div>
            </div>

            <div className="relative z-10">
              <div
                className={`flex items-center ${
                  sidebarOpen ? "space-x-3" : "justify-center"
                } mb-4`}
              >
                <div className="w-10 h-10 lg:w-12 lg:h-12 bg-white/20 rounded-full flex items-center justify-center">
                  <span className="text-white font-bold text-sm lg:text-lg">
                    {initial}
                  </span>
                </div>
                <div className={`${sidebarOpen ? "block" : "hidden"}`}>
                  <p className="text-white text-xs lg:text-sm font-medium truncate">
                    {displayName}
                  </p>
                  <p className="text-white/80 text-xs">teknisi</p>
                </div>
              </div>
            </div>
          </div>

          {/* Sidebar Menu */}
          <div className="flex-1 bg-white overflow-hidden">
            <div className="p-2 lg:p-4 space-y-1 h-full overflow-y-auto scrollbar-hide">
              {menuItems.map((item, index) => (
                <div key={item.name}>
                  <button
                    onClick={() => handleMenuClick(item.name)}
                    className={`w-full flex items-center ${
                      sidebarOpen
                        ? "space-x-3 px-3 lg:px-4"
                        : "justify-center px-2 lg:px-4"
                    } py-2 lg:py-3 rounded-lg text-left transition-colors ${
                      activeMenu === item.name
                        ? "bg-blue-50 text-[#1283e3]"
                        : "text-gray-700 hover:bg-gray-50"
                    }`}
                    title={!sidebarOpen ? item.name : undefined}
                  >
                    <span className="text-gray-600">{item.icon}</span>
                    <span
                      className={`font-medium text-sm lg:text-base ${
                        sidebarOpen ? "block" : "hidden"
                      } truncate`}
                    >
                      {item.name}
                    </span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div
        className={`flex-1 flex flex-col ${
          sidebarOpen ? "lg:ml-80" : "lg:ml-16"
        } transition-all duration-300`}
      >
        {/* Top Navigation Bar */}
        <div className="bg-[#1283e3] text-white shadow-lg">
          <div className="px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-12 sm:h-16">
              {/* Left Side */}
              <div className="flex items-center space-x-2 sm:space-x-4">
                <button
                  onClick={() => setSidebarOpen(!sidebarOpen)}
                  className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                >
                  <svg
                    className="w-5 h-5 sm:w-6 sm:h-6"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M3 5a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM3 10a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM3 15a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
                <span className="text-sm sm:text-base font-medium">
                  {currentSection}
                </span>
              </div>

              {/* Right Side */}
              <div className="flex items-center space-x-2 sm:space-x-4">
                <button
                  onClick={() => setShowLogoutConfirm(true)}
                  className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                  title="Logout"
                >
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                    />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 p-4 sm:p-6 lg:p-8">
          {/* Dashboard Content (now includes Antrian Pekerjaan) */}
          {activeMenu === "Dashboard" && (
            <div className="space-y-6">
              <div className="bg-white rounded-lg border border-gray-200 p-6">
                <h2 className="text-2xl font-bold text-gray-900 mb-4">
                  Dashboard Teknisi
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <div className="bg-blue-50 rounded-lg p-4">
                    <div className="flex items-center">
                      <div className="p-2 bg-blue-100 rounded-lg">
                        <svg
                          className="w-6 h-6 text-blue-600"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M5 13l4 4L19 7"
                          />
                        </svg>
                      </div>
                      <div className="ml-4">
                        <p className="text-sm font-medium text-gray-600">
                          Total teknisi standby
                        </p>
                        <p className="text-2xl font-bold text-gray-900">
                          {Math.max(totalStandby, 0)}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="bg-green-50 rounded-lg p-4">
                    <div className="flex items-center">
                      <div className="p-2 bg-green-100 rounded-lg">
                        <svg
                          className="w-6 h-6 text-green-600"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M13 16h-1v-4h-1m2-4h.01M12 6a9 9 0 100 18 9 9 0 000-18z"
                          />
                        </svg>
                      </div>
                      <div className="ml-4">
                        <p className="text-sm font-medium text-gray-600">
                          Total teknisi on job
                        </p>
                        <p className="text-2xl font-bold text-gray-900">
                          {totalOnJob}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="bg-yellow-50 rounded-lg p-4">
                    <div className="flex items-center">
                      <div className="p-2 bg-yellow-100 rounded-lg">
                        <svg
                          className="w-6 h-6 text-yellow-600"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                          />
                        </svg>
                      </div>
                      <div className="ml-4">
                        <p className="text-sm font-medium text-gray-600">
                          Total antrian pekerja running
                        </p>
                        <p className="text-2xl font-bold text-gray-900">
                          {totalRunning}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="bg-purple-50 rounded-lg p-4">
                    <div className="flex items-center">
                      <div className="p-2 bg-purple-100 rounded-lg">
                        <svg
                          className="w-6 h-6 text-purple-600"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M12 9v2m0 4h.01M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                          />
                        </svg>
                      </div>
                      <div className="ml-4">
                        <p className="text-sm font-medium text-gray-600">
                          Total antrian pekerjaan/belum disetujui
                        </p>
                        <p className="text-2xl font-bold text-gray-900">
                          {totalWaiting}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Pekerjaan Terbaru section removed as requested */}

              {/* Antrian Pekerjaan (moved from sidebar tab) */}
              <div className="bg-white rounded-lg border border-gray-200 p-6">
                <h2 className="text-2xl font-bold text-gray-900 mb-6">
                  Antrian Pekerjaan
                </h2>
                <div className="space-y-4">
                  {jobs.map((job) => (
                    <div
                      key={job.id}
                      className="border border-gray-200 rounded-lg p-4"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="font-semibold text-gray-900">
                            {job.title}
                          </h3>
                          <p className="text-sm text-gray-600">
                            ID: #{job.id} - Prioritas: {job.priority}
                          </p>
                          <p className="text-sm text-gray-500">
                            Status: {job.status}
                          </p>
                          {job.assignedTechnicianIds &&
                            job.assignedTechnicianIds.length > 0 && (
                              <p className="text-xs text-gray-500">
                                Teknisi:{" "}
                                {job.assignedTechnicianIds
                                  .map(
                                    (id) =>
                                      technicians.find((t) => t.id === id)?.name
                                  )
                                  .filter(Boolean)
                                  .join(", ")}
                              </p>
                            )}
                        </div>
                        <div className="flex gap-2">
                          {job.status === "menunggu" && (
                            <button
                              onClick={() => approveJob(job.id)}
                              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                            >
                              Setujui
                            </button>
                          )}
                          {job.status === "disetujui" && (
                            <button
                              onClick={() => openAssignTechnician(job.id)}
                              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                            >
                              Kerjakan
                            </button>
                          )}
                          {job.status === "dikerjakan" && (
                            <button
                              onClick={() => openFinishJob(job.id)}
                              className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                            >
                              Selesai
                            </button>
                          )}
                          <button
                            onClick={() => openJobDetail(job)}
                            className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                          >
                            Detail
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Riwayat Perbaikan Content */}
          {activeMenu === "Riwayat Perbaikan" && (
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-6">
                Riwayat Perbaikan
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-4 font-semibold text-gray-900">
                        ID Pekerjaan
                      </th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-900">
                        Deskripsi
                      </th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-900">
                        Status
                      </th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-900">
                        Tanggal Selesai
                      </th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-900">
                        Teknisi
                      </th>
                      <th className="text-left py-3 px-4 font-semibold text-gray-900">
                        Rincian
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.length === 0 && (
                      <tr>
                        <td className="py-3 px-4 text-gray-500" colSpan={6}>
                          Belum ada riwayat.
                        </td>
                      </tr>
                    )}
                    {history.map((item) => (
                      <tr
                        key={item.id}
                        className="border-b border-gray-100 hover:bg-gray-50"
                      >
                        <td className="py-3 px-4 text-gray-900">#{item.id}</td>
                        <td className="py-3 px-4 text-gray-600">
                          {item.title}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-1 bg-green-100 text-green-800 text-xs rounded-full">
                            Selesai
                          </span>
                        </td>
                        <td className="py-3 px-4 text-gray-600">
                          {new Date(item.finishedAt || "").toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-gray-600">
                          {(item.assignedTechnicianIds || [])
                            .map(
                              (id) => technicians.find((t) => t.id === id)?.name
                            )
                            .filter(Boolean)
                            .join(", ")}
                        </td>
                        <td className="py-3 px-4 text-gray-600">
                          {item.completionNote} - Rp{" "}
                          {item.completionCostRp?.toLocaleString("id-ID")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Teknisi Content */}
          {activeMenu === "Teknisi" && (
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              {/* Add Technician Form */}
              <div className="mb-8">
                <h2 className="text-xl font-bold text-gray-900 mb-4">
                  Tambah Teknisi
                </h2>
                <div className="flex flex-col sm:flex-row gap-4 items-end">
                  <div className="flex-1">
                    <input
                      type="text"
                      placeholder="Nama teknisi"
                      value={newTechnician.name}
                      onChange={(e) =>
                        setNewTechnician({
                          ...newTechnician,
                          name: e.target.value,
                        })
                      }
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent text-gray-900 placeholder-gray-400"
                    />
                  </div>
                  <div className="flex-1">
                    <input
                      type="text"
                      placeholder="No. WA"
                      value={newTechnician.whatsapp}
                      onChange={(e) =>
                        setNewTechnician({
                          ...newTechnician,
                          whatsapp: formatPhoneToIndonesia(e.target.value),
                        })
                      }
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent text-gray-900 placeholder-gray-400"
                    />
                  </div>
                  <div className="flex-1">
                    <input
                      type="text"
                      placeholder="PIC cabang"
                      value={newTechnician.branchPIC}
                      onChange={(e) =>
                        setNewTechnician({
                          ...newTechnician,
                          branchPIC: e.target.value,
                        })
                      }
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] focus:border-transparent text-gray-900 placeholder-gray-400"
                    />
                  </div>
                  <button
                    onClick={handleAddTechnician}
                    className="bg-[#1283e3] text-white px-6 py-3 rounded-lg hover:bg-[#0f6bb8] transition-colors flex items-center gap-2 font-medium"
                  >
                    <PlusIcon className="w-4 h-4" />
                    Tambah
                  </button>
                </div>
                {formError && (
                  <p className="text-red-600 text-sm mt-3">{formError}</p>
                )}
              </div>

              {/* Technician List Table */}
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  Daftar Teknisi
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-200">
                        <th className="text-left py-3 px-4 font-semibold text-gray-900">
                          NAMA
                        </th>
                        <th className="text-left py-3 px-4 font-semibold text-gray-900">
                          NO. WA
                        </th>
                        <th className="text-left py-3 px-4 font-semibold text-gray-900">
                          PIC CABANG
                        </th>
                        <th className="text-left py-3 px-4 font-semibold text-gray-900">
                          AKSI
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {technicians.map((technician) => (
                        <tr
                          key={technician.id}
                          className="border-b border-gray-100 hover:bg-gray-50"
                        >
                          <td className="py-3 px-4 text-gray-900">
                            {technician.name}
                          </td>
                          <td className="py-3 px-4 text-gray-600">
                            {technician.whatsapp}
                          </td>
                          <td className="py-3 px-4 text-gray-600">
                            {technician.branchPIC}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex gap-2">
                              <button
                                onClick={() => openEditTechnician(technician)}
                                className="p-2 text-[#1283e3] hover:bg-blue-50 rounded-lg transition-colors"
                              >
                                <EditIcon className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() =>
                                  setDeleteConfirm({
                                    open: true,
                                    id: technician.id,
                                    name: technician.name,
                                  })
                                }
                                className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              >
                                <TrashIcon className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Logout Confirmation Modal */}
      {showLogoutConfirm && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/30"
            onClick={() => setShowLogoutConfirm(false)}
          />
          <div className="fixed z-50 inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-sm w-[90%]">
            <div className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
              <div className="p-6 text-center">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-100 flex items-center justify-center">
                  <svg
                    className="w-8 h-8 text-red-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                    />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  Konfirmasi Logout
                </h3>
                <p className="text-gray-600 mb-6">
                  Apakah Anda yakin ingin keluar dari akun ini?
                </p>
                <div className="flex gap-3">
                  <button
                    onClick={() => setShowLogoutConfirm(false)}
                    className="flex-1 px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    onClick={() => {
                      setShowLogoutConfirm(false);
                      logout();
                    }}
                    className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                  >
                    Ya, Keluar
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
      {/* Assign Technician Modal */}
      {assignModal.open && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/30"
            onClick={() =>
              setAssignModal({
                open: false,
                jobId: undefined,
                selectedTechIds: new Set(),
              })
            }
          />
          <div className="fixed z-50 inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-lg w-[92%]">
            <div className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
              <div className="p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  Pilih Teknisi
                </h3>
                <p className="text-sm text-gray-600 mb-4">
                  Wajib pilih minimal satu teknisi untuk mulai mengerjakan.
                </p>
                <div className="max-h-64 overflow-y-auto space-y-2">
                  {technicians.map((t) => {
                    const checked = assignModal.selectedTechIds.has(t.id);
                    return (
                      <label
                        key={t.id}
                        className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const set = new Set(assignModal.selectedTechIds);
                            if (e.target.checked) set.add(t.id);
                            else set.delete(t.id);
                            setAssignModal((prev) => ({
                              ...prev,
                              selectedTechIds: set,
                            }));
                          }}
                        />
                        <span className="text-gray-800">
                          {t.name}{" "}
                          <span className="text-gray-400 text-xs">
                            ({t.branchPIC})
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
                <div className="mt-6 flex gap-3">
                  <button
                    onClick={() =>
                      setAssignModal({
                        open: false,
                        jobId: undefined,
                        selectedTechIds: new Set(),
                      })
                    }
                    className="flex-1 px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    onClick={submitAssignTechnician}
                    disabled={assignModal.selectedTechIds.size === 0}
                    className={`flex-1 px-4 py-2 rounded-lg text-white transition-colors ${
                      assignModal.selectedTechIds.size === 0
                        ? "bg-blue-300 cursor-not-allowed"
                        : "bg-blue-600 hover:bg-blue-700"
                    }`}
                  >
                    Mulai Kerjakan
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Edit Technician Modal */}
      {editTechnicianModal.open && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/30"
            onClick={() =>
              setEditTechnicianModal({
                open: false,
                id: undefined,
                name: "",
                whatsapp: "",
                branchPIC: "",
              })
            }
          />
          <div className="fixed z-50 inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-lg w-[92%]">
            <div className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
              <div className="p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  Edit Teknisi
                </h3>
                <div className="space-y-4">
                  <input
                    value={editTechnicianModal.name}
                    onChange={(e) =>
                      setEditTechnicianModal((prev) => ({
                        ...prev,
                        name: e.target.value,
                      }))
                    }
                    placeholder="Nama teknisi"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] text-gray-900 placeholder-gray-400"
                  />
                  <input
                    value={editTechnicianModal.whatsapp}
                    onChange={(e) =>
                      setEditTechnicianModal((prev) => ({
                        ...prev,
                        whatsapp: formatPhoneToIndonesia(e.target.value),
                      }))
                    }
                    placeholder="No. WA"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] text-gray-900 placeholder-gray-400"
                  />
                  <input
                    value={editTechnicianModal.branchPIC}
                    onChange={(e) =>
                      setEditTechnicianModal((prev) => ({
                        ...prev,
                        branchPIC: e.target.value,
                      }))
                    }
                    placeholder="PIC cabang"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] text-gray-900 placeholder-gray-400"
                  />
                  {formError && (
                    <p className="text-red-600 text-sm">{formError}</p>
                  )}
                </div>
                <div className="mt-6 flex gap-3">
                  <button
                    onClick={() =>
                      setEditTechnicianModal({
                        open: false,
                        id: undefined,
                        name: "",
                        whatsapp: "",
                        branchPIC: "",
                      })
                    }
                    className="flex-1 px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    onClick={submitEditTechnician}
                    className="flex-1 px-4 py-2 rounded-lg text-white bg-[#1283e3] hover:bg-[#0f6bb8] transition-colors"
                  >
                    Simpan
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm.open && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/30"
            onClick={() => setDeleteConfirm({ open: false })}
          />
          <div className="fixed z-50 inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-sm w-[90%]">
            <div className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
              <div className="p-6 text-center">
                <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-red-100 flex items-center justify-center">
                  <svg
                    className="w-7 h-7 text-red-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 9v2m0 4h.01M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  Hapus teknisi?
                </h3>
                <p className="text-gray-600 mb-6">{deleteConfirm.name}</p>
                <div className="flex gap-3">
                  <button
                    onClick={() => setDeleteConfirm({ open: false })}
                    className="flex-1 px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    onClick={() => {
                      if (deleteConfirm.id)
                        handleDeleteTechnician(deleteConfirm.id);
                      setDeleteConfirm({ open: false });
                    }}
                    className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Finish Job Modal */}
      {finishModal.open && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/30"
            onClick={() =>
              setFinishModal({
                open: false,
                jobId: undefined,
                note: "",
                cost: "",
              })
            }
          />
          <div className="fixed z-50 inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-lg w-[92%]">
            <div className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
              <div className="p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  Detail Pekerjaan
                </h3>
                <p className="text-sm text-gray-600 mb-4">
                  Wajib isi informasi kebutuhan material/pekerjaan dan nilai
                  biaya (Rp).
                </p>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm text-gray-700 mb-1">
                      Informasi Detail
                    </label>
                    <textarea
                      value={finishModal.note}
                      onChange={(e) =>
                        setFinishModal((prev) => ({
                          ...prev,
                          note: e.target.value,
                        }))
                      }
                      rows={4}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] text-gray-900 placeholder-gray-400"
                      placeholder="Contoh: ganti cartridge, bersihkan roller, kalibrasi..."
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-700 mb-1">
                      Biaya (Rp)
                    </label>
                    <input
                      value={finishModal.cost}
                      onChange={(e) =>
                        setFinishModal((prev) => ({
                          ...prev,
                          cost: e.target.value,
                        }))
                      }
                      placeholder="cth: 250000"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1283e3] text-gray-900 placeholder-gray-400"
                    />
                  </div>
                </div>
                <div className="mt-6 flex gap-3">
                  <button
                    onClick={() =>
                      setFinishModal({
                        open: false,
                        jobId: undefined,
                        note: "",
                        cost: "",
                      })
                    }
                    className="flex-1 px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    onClick={submitFinishJob}
                    disabled={
                      !finishModal.note.trim() ||
                      !(
                        Number(
                          (finishModal.cost || "")
                            .toString()
                            .replace(/[^0-9.-]/g, "")
                        ) > -1
                      )
                    }
                    className={`flex-1 px-4 py-2 rounded-lg text-white transition-colors ${
                      !finishModal.note.trim() ||
                      Number(
                        (finishModal.cost || "")
                          .toString()
                          .replace(/[^0-9.-]/g, "")
                      ) < 0 ||
                      isNaN(
                        Number(
                          (finishModal.cost || "")
                            .toString()
                            .replace(/[^0-9.-]/g, "")
                        )
                      )
                        ? "bg-purple-300 cursor-not-allowed"
                        : "bg-purple-600 hover:bg-purple-700"
                    }`}
                  >
                    Selesaikan
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Job Detail Modal */}
      {detailModal.open && detailModal.job && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/30"
            onClick={() => setDetailModal({ open: false, job: undefined })}
          />
          <div className="fixed z-50 inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-2xl w-[92%]">
            <div className="bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
              <div className="p-6">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">
                  Detail Pekerjaan
                </h3>
                <div className="space-y-2 text-sm text-gray-700">
                  <p>
                    <span className="text-gray-500">ID:</span> #
                    {detailModal.job.id}
                  </p>
                  <p>
                    <span className="text-gray-500">Deskripsi:</span>{" "}
                    {detailModal.job.title}
                  </p>
                  <p>
                    <span className="text-gray-500">Prioritas:</span>{" "}
                    {detailModal.job.priority}
                  </p>
                  <p>
                    <span className="text-gray-500">Status:</span>{" "}
                    {detailModal.job.status}
                  </p>
                  {detailModal.job.assignedTechnicianIds &&
                    detailModal.job.assignedTechnicianIds.length > 0 && (
                      <p>
                        <span className="text-gray-500">Teknisi:</span>{" "}
                        {(detailModal.job.assignedTechnicianIds || [])
                          .map(
                            (id) => technicians.find((t) => t.id === id)?.name
                          )
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                    )}
                  {detailModal.job.finishedAt && (
                    <>
                      <p>
                        <span className="text-gray-500">Selesai:</span>{" "}
                        {new Date(detailModal.job.finishedAt).toLocaleString()}
                      </p>
                      {typeof detailModal.job.completionCostRp === "number" && (
                        <p>
                          <span className="text-gray-500">Biaya:</span> Rp{" "}
                          {detailModal.job.completionCostRp.toLocaleString(
                            "id-ID"
                          )}
                        </p>
                      )}
                      {detailModal.job.completionNote && (
                        <p>
                          <span className="text-gray-500">Catatan:</span>{" "}
                          {detailModal.job.completionNote}
                        </p>
                      )}
                    </>
                  )}
                </div>
                <div className="mt-6 text-right">
                  <button
                    onClick={() =>
                      setDetailModal({ open: false, job: undefined })
                    }
                    className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
