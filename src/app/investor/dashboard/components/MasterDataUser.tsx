"use client";

import React, { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { useAuth } from "../../../contexts/AuthContext";

const VIEW_USER_PERMISSION_ID = "4bfbe618-5fb9-4a78-b6c5-594ab9b44eef";
const EDIT_USER_PERMISSION_ID = "5546c285-ce85-4a1e-8456-4501728db8b5";

export default function UserPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [showAdd, setShowAdd] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [roleId, setRoleId] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [roles, setRoles] = useState<any[]>([]);
  const [rolesLoading, setRolesLoading] = useState(false);
  const [roleFilter, setRoleFilter] = useState("");
  const [users, setUsers] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [showCreateConfirm, setShowCreateConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [reloadFlag, setReloadFlag] = useState(0);
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  const [showView, setShowView] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [viewLoading, setViewLoading] = useState(false);
  const [viewDetail, setViewDetail] = useState<any | null>(null);
  const [viewPasswordMask, setViewPasswordMask] = useState("");
  const [viewDetailError, setViewDetailError] = useState<string | null>(null);
  const [editMode, setEditMode] = useState<"create" | "update">("create"); // kept for logic reuse if needed
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteMessage, setDeleteMessage] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [originalEditData, setOriginalEditData] = useState<any | null>(null);
  const [hasViewUserPermission, setHasViewUserPermission] = useState<boolean | null>(null);
  const [hasEditUserPermission, setHasEditUserPermission] = useState<boolean | null>(null);
  const [permissionLoading, setPermissionLoading] = useState(false);
  const [permissionError, setPermissionError] = useState(false);
  const [permissionRetryKey, setPermissionRetryKey] = useState(0);
  const [showContent, setShowContent] = useState(false);

  const [showLimitModal, setShowLimitModal] = useState(false);
  const [limitData, setLimitData] = useState<any[]>([]);
  const [isSavingLimit, setIsSavingLimit] = useState(false);
  const [isImportMode, setIsImportMode] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [showClearAllModal, setShowClearAllModal] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);

  // Compute dirty state when any field changes
  useEffect(() => {
    if (showAdd) {
      // For create mode, check if any field is filled
      const dirty =
        !!username ||
        !!fullName ||
        (!!phone && phone !== "+62") ||
        !!email ||
        !!password ||
        !!roleId ||
        !isActive; // isActive default true, so if false it's a change
      setIsDirty(dirty);
    } else if (showEdit && originalEditData) {
      // For edit mode, check if any field changed from original
      const dirty =
        originalEditData.username !== username ||
        originalEditData.fullName !== fullName ||
        originalEditData.phone !== phone ||
        originalEditData.email !== email ||
        originalEditData.roleId !== roleId ||
        originalEditData.isActive !== isActive ||
        !!password; // password change is always dirty
      setIsDirty(dirty);
    } else {
      setIsDirty(false);
    }
  }, [
    username,
    fullName,
    phone,
    email,
    password,
    roleId,
    isActive,
    showAdd,
    showEdit,
    originalEditData,
  ]);

  // Persist dirty flag for cross-component navigation checks (e.g., Sidebar)
  useEffect(() => {
    if ((showAdd || showEdit) && isDirty) {
      localStorage.setItem("adminUserFormDirty", "true");
    } else {
      localStorage.removeItem("adminUserFormDirty");
    }
  }, [isDirty, showAdd, showEdit]);

  // Warn on browser refresh/URL change when dirty
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  const resetForm = () => {
    setUsername("");
    setFullName("");
    setPhone("");
    setEmail("");
    setPassword("");
    setRoleId("");
    setIsActive(true);
    localStorage.removeItem("adminUserFormDirty");
  };

  const openCreateModal = () => {
    setEditMode("create");
    resetForm();
    setPhone("+62");
    setShowAdd(true);
  };

  const openEditModal = (u: any) => {
    setSelectedUser(u);
    setUsername(u.username || "");
    setFullName(u.full_name || "");
    setPhone(u.phone || "+62");
    setEmail(u.email || "");
    setPassword("");
    setRoleId(u.role_id || "");
    setIsActive(u.is_active !== false); // Default true if null/undefined
    setOriginalEditData({
      username: u.username || "",
      fullName: u.full_name || "",
      phone: u.phone || "+62",
      email: u.email || "",
      roleId: u.role_id || "",
      isActive: u.is_active !== false,
    });
    setShowEdit(true);
  };

  const requestClose = () => {
    if (!isDirty) {
      setShowAdd(false);
      setShowEdit(false);
      resetForm();
      setOriginalEditData(null);
      return;
    }
    setShowCloseConfirm(true);
  };

  const confirmClose = () => {
    resetForm();
    setShowAdd(false);
    setShowEdit(false);
    setOriginalEditData(null);
    setShowCloseConfirm(false);
  };

  const cancelClose = () => setShowCloseConfirm(false);

  const handleSetDefaultPassword = () => {
    if (!roleId) {
      alert("Silakan pilih Role terlebih dahulu.");
      return;
    }

    const selectedRole = roles.find((r) => r.id === roleId);
    if (!selectedRole) {
      alert("Role tidak ditemukan.");
      return;
    }

    const roleName = String(selectedRole.name || "").toLowerCase().trim();
    if (roleName === "teknisi") {
      setPassword("P@ssword!");
    } else if (roleName === "warehouse") {
      setPassword("P@sswoD!");
    } else {
      alert(`Tidak ada password default untuk role: ${selectedRole.name}`);
    }
  };

  const normalizedCurrentRole = useMemo(() => {
    const raw = (user as any)?.role ? String((user as any).role) : "";
    return raw.toLowerCase().trim();
  }, [user]);

  // Fetch roles
  useEffect(() => {
    let ignore = false;
    const loadRoles = async () => {
      try {
        setRolesLoading(true);
        const res = await fetch(`/api/admin/roles`, { cache: "no-store" });
        const json = await res.json();

        if (!ignore && json?.success) {
          const raw = Array.isArray(json.data) ? json.data : [];
          const allowed = new Set([
            "teknisi",
            "warehouse",
          ]);

          const managementAllowed = new Set([
            "teknisi",
            "warehouse",
          ]);

          let filtered = raw.filter((r: any) => {
            const nameNorm = String(r.name || "").toLowerCase();
            if (!allowed.has(nameNorm) && nameNorm !== "management") return false;
            // Jika yang login adalah management, sembunyikan role management dan super admin dari pilihan
            if (normalizedCurrentRole === "management") {
              return managementAllowed.has(nameNorm);
            }

            // Logika filter untuk Super Admin (Sembunyikan role sendiri agar tidak terhapus/diedit)
            return nameNorm !== "super admin" && nameNorm !== "superadmin";
          });

          // Urutkan berdasarkan level tertinggi agar tampilan rapi
          filtered.sort((a: any, b: any) => Number(b.level || 0) - Number(a.level || 0));
          setRoles(filtered);
        }
      } catch (error) {
        console.error("Gagal memuat roles:", error);
      } finally {
        if (!ignore) setRolesLoading(false);
      }
    };

    loadRoles();
    return () => {
      ignore = true;
    };
  }, [normalizedCurrentRole, reloadFlag]); // Memicu update saat login atau ada perubahan data

  useEffect(() => {
    let cancelled = false;
    const checkPermission = async () => {
      if (!user?.id) {
        if (!cancelled) {
          setHasViewUserPermission(false);
          setHasEditUserPermission(false);
        }
        return;
      }
      const roleName = normalizedCurrentRole;
      // Allow management, super admin, or empty role (fallback for users without role set)
      if (roleName === "management" || roleName === "super admin" || roleName === "") {
        if (!cancelled) {
          setHasViewUserPermission(true);
          setHasEditUserPermission(true);
          setPermissionLoading(false);
        }
        return;
      }
      setPermissionLoading(true);
      setPermissionError(false);
      try {
        const userRes = await fetch(`/api/user?id=${user.id}`, {
          cache: "no-store",
        });
        const userJson = await userRes.json().catch(() => null);
        const roleId =
          userJson?.data?.role_id ?? userJson?.role_id ?? null;
        if (!roleId) {
          if (!cancelled) {
            setHasViewUserPermission(false);
            setHasEditUserPermission(false);
          }
          return;
        }

        const permRes = await fetch(
          `/api/admin/permissions?id=${VIEW_USER_PERMISSION_ID}`,
          { cache: "no-store" }
        );
        if (!permRes.ok) throw new Error("Failed to load view permission");
        const permJson = await permRes.json().catch(() => null);
        const roleStates = permJson?.data?.role_states || {};
        if (!cancelled) setHasViewUserPermission(!!roleStates[roleId]);

        const editPermRes = await fetch(
          `/api/admin/permissions?id=${EDIT_USER_PERMISSION_ID}`,
          { cache: "no-store" }
        );
        if (!editPermRes.ok)
          throw new Error("Failed to load edit permission");
        const editPermJson = await editPermRes.json().catch(() => null);
        const editRoleStates = editPermJson?.data?.role_states || {};
        if (!cancelled)
          setHasEditUserPermission(!!editRoleStates[roleId]);
      } catch {
        if (!cancelled) {
          setPermissionError(true);
          setHasViewUserPermission(null);
          setHasEditUserPermission(null);
        }
      } finally {
        if (!cancelled) setPermissionLoading(false);
      }
    };

    if (!authLoading && user) {
      checkPermission();
    }

    return () => {
      cancelled = true;
    };
  }, [authLoading, user, permissionRetryKey]);

  useEffect(() => {
    if (hasViewUserPermission) {
      setShowContent(false);
      const timer = setTimeout(() => {
        setShowContent(true);
      }, 1000);
      return () => clearTimeout(timer);
    }
    if (hasViewUserPermission === false) {
      setShowContent(false);
    }
  }, [hasViewUserPermission]);

  // Fetch users with search/filter/pagination
  useEffect(() => {
    let ignore = false;
    const loadUsers = async () => {
      try {
        setLoadingUsers(true);
        const params = new URLSearchParams();

        // LOGIC BARU: Jika Management dan filter "Semua", 
        // kita harus memberitahu API untuk hanya mengambil teknisi/warehouse.
        // Catatan: Ini mengasumsikan API Anda mendukung pengiriman multiple role_id atau logic scope.

        if (searchTerm) params.set("search", searchTerm);

        // Jika ada filter spesifik yang dipilih user
        if (roleFilter) {
          params.set("role_id", roleFilter);
        }
        // Jika Management sedang memilih "Semua"
        else if (normalizedCurrentRole === "management") {
          // Kita ambil semua ID role yang diizinkan (teknisi & warehouse) dari state 'roles'
          const allowedRoleIds = roles
            .filter(r => ["teknisi", "warehouse"].includes(r.name.toLowerCase().trim()))
            .map(r => r.id);

          // Kirim sebagai parameter (sesuaikan dengan kemampuan API backend Anda)
          if (allowedRoleIds.length > 1) {
            // Contoh jika API support array/comma separated:
            params.set("role_id", allowedRoleIds.join(","));
          } else if (allowedRoleIds.length === 1) {
            params.set("role_id", allowedRoleIds[0]);
          }
        }

        params.set("page", String(page));
        params.set("pageSize", String(entriesPerPage));

        const res = await fetch(`/api/admin/user?${params.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json();

        if (!ignore && json?.success) {
          // Tidak perlu lagi memfilter rawData secara manual di sini 
          // karena API seharusnya sudah mengembalikan data yang benar.
          setUsers(json.data || []);
          setTotal(Number(json.total || 0));
        }
      } catch {
        if (!ignore) { setUsers([]); setTotal(0); }
      } finally {
        if (!ignore) setLoadingUsers(false);
      }
    };

    // Pastikan roles sudah terisi sebelum memanggil loadUsers untuk Management
    if (roles.length > 0 || normalizedCurrentRole !== "management") {
      loadUsers();
    }

    return () => { ignore = true; };
  }, [searchTerm, roleFilter, page, entriesPerPage, reloadFlag, normalizedCurrentRole, roles]);

  useEffect(() => {
    let ignore = false;
    const resetViewState = () => {
      setViewDetail(null);
      setViewPasswordMask("");
      setViewDetailError(null);
    };

    if (showView && selectedUser?.id) {
      const fetchDetail = async () => {
        try {
          setViewLoading(true);
          setViewDetailError(null);
          const res = await fetch(`/api/user?id=${selectedUser.id}`, {
            cache: "no-store",
          });
          if (!res.ok) {
            throw new Error("Gagal mengambil detail user");
          }
          const json = await res.json();
          if (ignore) return;
          const detail = json?.data ?? json;
          setViewDetail(detail || null);
          const len = detail?.password ? String(detail.password).length : 0;
          setViewPasswordMask(len > 0 ? "*".repeat(len) : "");
        } catch (error: any) {
          if (ignore) return;
          setViewDetail(null);
          setViewPasswordMask("");
          setViewDetailError(
            error?.message || "Gagal memuat password pengguna"
          );
        } finally {
          if (!ignore) setViewLoading(false);
        }
      };
      fetchDetail();
    } else {
      resetViewState();
    }

    return () => {
      ignore = true;
    };
  }, [showView, selectedUser?.id]);

  // --- A. Logika Atur Limit & Kuota ---
  const openLimitModal = () => {
    // Management hanya bisa atur limit role yang muncul di state 'roles' (Teknisi & Warehouse)
    setLimitData(roles.map(r => ({ ...r, max_users: r.max_users || 0 })));
    setShowLimitModal(true);
  };

  const handleLimitInputChange = (id: string, value: string) => {
    setLimitData(prev => prev.map(r =>
      r.id === id ? { ...r, max_users: parseInt(value) || 0 } : r
    ));
  };

  const saveAllLimits = async () => {
    try {
      setIsSavingLimit(true);
      const promises = limitData.map(role =>
        fetch(`/api/admin/roles`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: role.id, max_users: role.max_users })
        })
      );
      await Promise.all(promises);
      setSubmitSuccess("Limit user berhasil diperbarui!");
      setReloadFlag(prev => prev + 1); // Memperbarui data roles secara global
      setShowLimitModal(false);
    } catch {
      setSubmitError("Gagal memperbarui limit");
    } finally {
      setIsSavingLimit(false);
      setTimeout(() => setSubmitSuccess(null), 2000);
    }
  };

  // --- B. Logika Pembersihan User ---
  const clearRoleUsers = async (roleId: string, roleName: string) => {
    if (!confirm(`Apakah Anda yakin ingin menghapus SEMUA user dengan role ${roleName}?`)) return;
    try {
      setSubmitting(true);
      const res = await fetch(`/api/admin/roles?id=${roleId}&action=clear_users`, { method: "DELETE" });
      const json = await res.json();
      if (!json.success) throw new Error(json.message);

      setSubmitSuccess(json.message);
      setReloadFlag(prev => prev + 1);
      // Update angka di modal secara instan
      setLimitData(prev => prev.map(r => r.id === roleId ? { ...r, user_count: 0 } : r));
    } catch (e: any) {
      setSubmitError(e.message);
    } finally {
      setSubmitting(false);
      setTimeout(() => setSubmitSuccess(null), 2000);
    }
  };

  const handleClearAllUsers = async () => {
    if (!adminPassword) { alert("Silakan masukkan password verifikasi."); return; }
    try {
      setIsVerifying(true);
      const res = await fetch(`/api/admin/roles?action=clear_all_users&id=mass-action`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: adminPassword })
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.message);

      setSubmitSuccess(json.message);
      setReloadFlag(prev => prev + 1);
      setShowClearAllModal(false);
      setAdminPassword("");
      // Set semua count menjadi 0 kecuali super admin
      setLimitData(prev => prev.map(r => r.name.toLowerCase() !== 'super admin' ? { ...r, user_count: 0 } : r));
    } catch (e: any) {
      alert(e.message);
    } finally {
      setIsVerifying(false);
      setTimeout(() => setSubmitSuccess(null), 2000);
    }
  };

  // --- C. Logika Import Excel ---
  const handleImportExcel = async (e: any) => {
    const file = e.target?.files?.[0] || (e.dataTransfer && e.dataTransfer.files[0]);
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        setSubmitting(true);
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: "binary" });
        const data = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
        if (data.length === 0) throw new Error("File Excel kosong!");

        for (const row of data as any[]) {
          const targetRole = roles.find(r => r.name.toLowerCase() === row.role_name?.toLowerCase());
          if (!targetRole) continue;

          // Guard Kuota
          if (targetRole.max_users > 0 && Number(targetRole.user_count) >= targetRole.max_users) {
            alert(`Kuota ${targetRole.name} penuh, melewati user ${row.username}`);
            continue;
          }

          const res = await fetch("/api/admin/user", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...row,
              role_id: targetRole.id,
              is_active: true,
              phone: String(row.phone || ""),
              password: String(row.password || "")
            }),
          });

          if (!res.ok) {
            const err = await res.json();
            throw new Error(`Gagal menyimpan ${row.username}: ${err.message}`);
          }
          // Update count lokal agar looping akurat
          targetRole.user_count = Number(targetRole.user_count) + 1;
        }
        setSubmitSuccess("Import Selesai!");
        setReloadFlag(p => p + 1);
        setShowAdd(false);
        setIsImportMode(false);
      } catch (err: any) {
        setSubmitError(err.message);
      } finally {
        setSubmitting(false);
        setTimeout(() => setSubmitSuccess(null), 3000); // Pesan hilang otomatis
        if (e.target && "value" in e.target) e.target.value = "";
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleExportCSV = () => {
    if (!users || users.length === 0) return;

    const headers = [
      "No.",
      "Username",
      "Nama",
      "No. Telepon",
      "Email",
      "Role",
      "Status",
    ];

    const rows = users.map((u, index) => [
      (page - 1) * entriesPerPage + index + 1,
      u.username || "",
      u.full_name || "-",
      u.phone || "-",
      u.email || "-",
      u.role_name || "-",
      u.is_active !== false ? "Aktif" : "Nonaktif",
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value).replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\r\n");

    const blob = new Blob(["\ufeff" + csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `data_user_${new Date()
      .toISOString()
      .split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportExcel = () => {
    if (!users || users.length === 0) return;

    const headers = [
      "No.",
      "Username",
      "Nama",
      "No. Telepon",
      "Email",
      "Role",
      "Status",
    ];

    const data = [
      headers,
      ...users.map((u, index) => [
        (page - 1) * entriesPerPage + index + 1,
        u.username || "",
        u.full_name || "-",
        u.phone || "-",
        u.email || "-",
        u.role_name || "-",
        u.is_active !== false ? "Aktif" : "Nonaktif",
      ]),
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(data);

    ws["!cols"] = [
      { wch: 6 },
      { wch: 20 },
      { wch: 25 },
      { wch: 18 },
      { wch: 28 },
      { wch: 16 },
      { wch: 12 },
    ];

    XLSX.utils.book_append_sheet(wb, ws, "Data User");
    XLSX.writeFile(
      wb,
      `data_user_${new Date().toISOString().split("T")[0]}.xlsx`
    );
  };

  const handleExportPDF = () => {
    if (!users || users.length === 0) return;

    const win = window.open("", "_blank");
    if (!win) return;

    const rows = users
      .map((u, index) => {
        const no = (page - 1) * entriesPerPage + index + 1;
        const status = u.is_active !== false ? "Aktif" : "Nonaktif";
        return `
        <tr>
          <td style="padding:6px;border:1px solid #e6eef7">${no}</td>
          <td style="padding:6px;border:1px solid #e6eef7">${u.username || ""
          }</td>
          <td style="padding:6px;border:1px solid #e6eef7">${u.full_name || "-"
          }</td>
          <td style="padding:6px;border:1px solid #e6eef7">${u.phone || "-"
          }</td>
          <td style="padding:6px;border:1px solid #e6eef7">${u.email || "-"
          }</td>
          <td style="padding:6px;border:1px solid #e6eef7">${u.role_name || "-"
          }</td>
          <td style="padding:6px;border:1px solid #e6eef7">${status}</td>
        </tr>`;
      })
      .join("");

    win.document.write(`
      <html>
        <head>
          <title>Data User</title>
          <style>
            body { font-family: Arial, Helvetica, sans-serif; color: #1d2430; }
            h1 { font-size: 18px; margin-bottom: 12px; }
            table { border-collapse: collapse; width: 100%; font-size: 12px; }
            th { background: #f8fafc; border: 1px solid #e6eef7; padding: 6px; text-align: left; }
          </style>
        </head>
        <body>
          <h1>Data User</h1>
          <table>
            <thead>
              <tr>
                <th>No.</th>
                <th>Username</th>
                <th>Nama</th>
                <th>No. Telepon</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${rows}
            </tbody>
          </table>
        </body>
      </html>
    `);
    win.document.close();
    win.focus();
    win.print();
  };

  if (permissionError) {
    return (
      <div className="min-h-screen bg-gray-100 p-6">
        <div className="max-w-7xl mx-auto">
          <div className="bg-white rounded-lg shadow-sm p-8 mt-10 text-center">
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-red-600 mb-4">
              Halaman Gagal Di muat
            </h1>
            <button
              onClick={() => {
                setPermissionError(false);
                setPermissionRetryKey((k) => k + 1);
              }}
              className="mt-4 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (
    authLoading ||
    permissionLoading ||
    hasViewUserPermission === null ||
    (hasViewUserPermission === true && !showContent)
  ) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <span className="font-semibold text-md sm:text-lg text-gray-600">
          Memuat...
        </span>
      </div>
    );
  }

  if (hasViewUserPermission === false) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-3 sm:p-6">
        <div className="max-w-7xl mx-auto">
          <div className="bg-white rounded-lg shadow-sm p-8 mt-10 text-center">
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-800">
              Anda Tidak Punya Akses Ke Halaman Ini!!
            </h1>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="min-h-screen bg-gray-100 p-6">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="mb-6">
            <h1 className="text-xl md:text-2xl lg:text-3xl font-bold text-gray-800 mb-2">
              user
            </h1>
          </div>

          {/* Action Buttons */}
          <div className="bg-white rounded-lg shadow-sm p-4 mb-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex gap-2">
                  <button
                    onClick={handleExportCSV}
                    className="btn-neo btn-purple px-3 py-2 rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-purple-300 cursor-pointer"
                  >
                    CSV
                  </button>
                  <button
                    onClick={handleExportExcel}
                    className="btn-neo btn-purple px-3 py-2 rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-purple-300 cursor-pointer"
                  >
                    Excel
                  </button>
                  <button
                    onClick={handleExportPDF}
                    className="btn-neo btn-purple px-3 py-2 rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-purple-300 cursor-pointer"
                  >
                    PDF
                  </button>
                </div>
              </div>

              {/* SISI KANAN: Tombol Aksi Tambah & Limit */}
              {/* SISI KANAN: Tombol Aksi Tambah & Limit (HIDDEN PER USER REQUEST) */}
              
              {hasEditUserPermission !== false && (
                <div className="flex items-center gap-4">
                  <button
                    onClick={openLimitModal}
                    className="btn-neo btn-purple px-4 py-2 rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-purple-300 cursor-pointer"
                  >
                    {normalizedCurrentRole === "management" ? "Lihat Jumlah User" : "Atur Jumlah User"}
                  </button>
                  {/* <button
                    onClick={openCreateModal}
                    className="btn-neo btn-teal px-4 py-2 rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-300 cursor-pointer"
                  >
                    Tambah User Baru
                  </button> */}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-4 mb-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <label className="text-sm font-semibold text-gray-800">
                    Pencarian:
                  </label>
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => {
                      setPage(1);
                      setSearchTerm(e.target.value);
                    }}
                    className="px-3 py-1.5 border border-gray-300 rounded-lg text-gray-700 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Cari username, email, telepon"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-gray-800">
                  Filter Role:
                </span>
                <select
                  value={roleFilter}
                  onChange={(e) => {
                    setPage(1);
                    setRoleFilter(e.target.value);
                  }}
                  className="px-3 py-2 border border-gray-300 rounded text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option className="cursor-pointer" value="">
                    Semua
                  </option>
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="bg-white rounded-lg shadow-sm overflow-hidden">
            <div className="p-4 border-b border-gray-200">
              {/* show entire */}
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-gray-800">
                  Show
                </span>
                <select
                  value={entriesPerPage}
                  onChange={(e) => {
                    setPage(1);
                    setEntriesPerPage(Number(e.target.value));
                  }}
                  className="px-2 py-1 border border-gray-300 text-gray-800 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
                <span className="text-sm font-semibold text-gray-800">
                  entries
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-white uppercase tracking-wider bg-blue-500 hover:bg-blue-600">
                      <div className="flex items-center gap-1">
                        No.
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4"
                          />
                        </svg>
                      </div>
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-white uppercase tracking-wider bg-blue-500 hover:bg-blue-600">
                      <div className="flex items-center gap-1">Username</div>
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-white uppercase tracking-wider bg-blue-500 hover:bg-blue-600">
                      <div className="flex items-center gap-1">Nama</div>
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-white uppercase tracking-wider bg-blue-500 hover:bg-blue-600">
                      <div className="flex items-center gap-1">No. Telepon</div>
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-white uppercase tracking-wider bg-blue-500 hover:bg-blue-600">
                      <div className="flex items-center gap-1">Email</div>
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-white uppercase tracking-wider bg-blue-500 hover:bg-blue-600">
                      <div className="flex items-center gap-1">Role</div>
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-white uppercase tracking-wider bg-blue-500 hover:bg-blue-600">
                      <div className="flex items-center gap-1">Status</div>
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-white uppercase tracking-wider bg-blue-500 hover:bg-blue-600">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {loadingUsers ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-6 text-center text-sm font-semibold text-gray-800">
                        Memuat data...
                      </td>
                    </tr>
                  ) : users.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-6 text-center text-sm font-semibold text-gray-800">
                        Tidak ada data
                      </td>
                    </tr>
                  ) : (
                    users.map((u: any, index: number) => {
                      const roleNameNorm = String(u.role_name || "").toLowerCase().trim();
                      const isHighLevel = roleNameNorm === "management" || roleNameNorm === "super admin";
                      const canEditDelete = hasEditUserPermission !== false && !(normalizedCurrentRole === "management" && isHighLevel);

                      return (
                        <tr key={u.id || index} className={index % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                          <td className="px-4 py-3 whitespace-nowrap text-sm font-semibold text-gray-800">
                            {(page - 1) * entriesPerPage + index + 1}.
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">{u.username}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">{u.full_name || "-"}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">{u.phone || "-"}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">{u.email || "-"}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700 capitalize">{u.role_name || "-"}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${u.is_active !== false ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                              }`}>
                              {u.is_active !== false ? "Aktif" : "Nonaktif"}
                            </span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm flex justify-center gap-2">
                            <button
                              onClick={() => { setSelectedUser(u); setShowView(true); }}
                              className="w-8 h-8 rounded-md border border-gray-300 flex items-center justify-center text-gray-700 hover:bg-gray-100 cursor-pointer shadow-sm"
                              title="Lihat Data"
                            >
                              👁️
                            </button>
                            {canEditDelete && (
                              <>
                                <button
                                  onClick={() => openEditModal(u)}
                                  className="w-8 h-8 rounded-md border border-gray-300 flex items-center justify-center text-gray-700 hover:bg-gray-100 cursor-pointer shadow-sm"
                                  title="Update Data"
                                >
                                  ✏️
                                </button>
                                <button
                                  onClick={() => { setSelectedUser(u); setShowDeleteConfirm(true); }}
                                  className="w-8 h-8 rounded-md border border-red-200 flex items-center justify-center text-red-600 hover:bg-red-50 cursor-pointer shadow-sm"
                                  title="Hapus Data"
                                >
                                  🗑️
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="px-4 py-3 border-t border-blue-400 bg-blue-500 flex items-center justify-between">
              <div className="text-sm font-semibold text-white">
                Showing {total === 0 ? 0 : (page - 1) * entriesPerPage + 1} to{" "}
                {Math.min(page * entriesPerPage, total)} of {total} entries
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className={`px-3 py-1 text-sm rounded font-semibold ${page <= 1
                    ? "text-blue-500 bg-white hover:bg-gray-100 cursor-not-allowed"
                    : "text-blue-500 bg-white hover:bg-gray-100 cursor-pointer"
                    }`}
                >
                  Previous
                </button>
                <span className="px-3 py-1 text-sm font-semibold text-white">
                  {page}
                </span>
                <button
                  onClick={() => {
                    const maxPage = Math.max(
                      1,
                      Math.ceil(total / entriesPerPage)
                    );
                    setPage((p) => Math.min(maxPage, p + 1));
                  }}
                  disabled={
                    page >= Math.max(1, Math.ceil(total / entriesPerPage))
                  }
                  className={`px-3 py-1 text-sm rounded font-semibold ${page >= Math.max(1, Math.ceil(total / entriesPerPage))
                    ? "text-blue-500 bg-white hover:bg-gray-100 cursor-not-allowed"
                    : "text-blue-500 bg-white hover:bg-gray-100 cursor-pointer"
                    }`}
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Create User Modal */}
        {showAdd && (
          <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50">
            <div className="bg-white w-full max-w-3xl mx-4 rounded-2xl shadow-xl text-gray-800 flex flex-col transition-all">

              {/* HEADER MODAL */}
              <div className="px-6 py-4 flex items-center justify-between border-b">
                <h2 className="text-md sm:text-lg md:text-xl font-semibold text-gray-800">
                  {isImportMode ? "Import Pengguna via Excel" : "Tambah Pengguna"}
                </h2>
                <button
                  onClick={() => {
                    requestClose();
                    setIsImportMode(false);
                  }}
                  className="text-gray-800 hover:text-red-600 font-semibold px-2 py-1 rounded cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* BODY MODAL */}
              <div className="p-6">
                {!isImportMode ? (
                  /* --- TAMPILAN 1: FORM MANUAL (DEFAULT) --- */
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 space-y-0">
                    <div className="space-y-1">
                      <label className="text-sm font-semibold text-gray-800">Username:</label>
                      <input
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                        placeholder="Masukkan Username"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-sm font-semibold text-gray-800">Nama Lengkap:</label>
                      <input
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                        placeholder="Masukkan Nama Lengkap"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-sm font-semibold text-gray-800">No Telepon (+62):</label>
                      <input
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                        placeholder="+62xxxxxxxxxx"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-sm font-semibold text-gray-800">Email:</label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                        placeholder="Masukkan Email"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-sm font-semibold text-gray-800">Password:</label>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                          placeholder="Masukkan Password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500"
                        >
                          {showPassword ? "👁️" : "🙈"}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={handleSetDefaultPassword}
                        className="mt-1 text-[11px] font-bold text-blue-600 hover:text-blue-800 underline uppercase tracking-tight"
                      >
                        Gunakan Password Default
                      </button>
                    </div>
                    <div className="space-y-1">
                      <label className="text-sm font-semibold text-gray-800">Pilih Role:</label>
                      <select
                        value={roleId}
                        onChange={(e) => setRoleId(e.target.value)}
                        className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 cursor-pointer"
                      >
                        <option value="">Pilih Role</option>
                        {roles.map((r) => {
                          const isFull = r.max_users > 0 && Number(r.user_count) >= r.max_users;
                          return (
                            <option key={r.id} value={r.id} disabled={isFull} className={isFull ? "text-red-400 bg-gray-50" : ""}>
                              {r.name.toUpperCase()} {r.max_users > 0 ? ` (${r.user_count}/${r.max_users})` : " (Unlimited)"}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>
                ) : (
                  /* --- TAMPILAN 2: DRAG & DROP AREA --- */
                  <div
                    onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      const file = e.dataTransfer.files[0];
                      if (file) handleImportExcel({ target: { files: [file] } } as any);
                    }}
                    onClick={() => document.getElementById('fileInputImport')?.click()}
                    className={`border-2 border-dashed rounded-xl p-12 flex flex-col items-center justify-center cursor-pointer transition-all duration-300 ${isDragging ? "border-blue-500 bg-blue-50 scale-[1.02]" : "border-gray-300 bg-gray-50 hover:bg-gray-100"
                      }`}
                  >
                    <input
                      type="file"
                      id="fileInputImport"
                      className="hidden"
                      accept=".xlsx, .xls"
                      onChange={handleImportExcel}
                    />
                    <div className="bg-blue-100 p-4 rounded-full mb-4">
                      <svg className="w-10 h-10 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                      </svg>
                    </div>
                    <p className="text-gray-700 font-bold text-lg text-center">Tarik & Lepas file Excel di sini</p>
                    <p className="text-gray-400 text-sm mt-2">Atau klik untuk menelusuri file (.xlsx atau .xls)</p>
                  </div>
                )}
              </div>

              {/* FOOTER MODAL */}
              <div className="px-6 py-4 flex items-center justify-between bg-gray-50 rounded-b-2xl border-t">
                {/* SISI KIRI: Navigasi Mode */}
                <div>
                  {!isImportMode ? (
                    <button
                      onClick={() => setIsImportMode(true)}
                      className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-lg transition-all shadow-md cursor-pointer"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                      </svg>
                      Import dari Excel
                    </button>
                  ) : (
                    <button
                      onClick={() => setIsImportMode(false)}
                      className="text-blue-600 hover:text-blue-800 text-sm font-bold flex items-center gap-1 cursor-pointer"
                    >
                      ← Kembali ke Input Manual
                    </button>
                  )}
                </div>

                {/* SISI KANAN: Aksi Utama */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      requestClose();
                      setIsImportMode(false);
                    }}
                    className="px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white font-semibold cursor-pointer"
                  >
                    Batal
                  </button>

                  {/* Tombol Simpan hanya muncul di mode Manual */}
                  {!isImportMode && (
                    <button
                      onClick={() => {
                        setSubmitError(null);

                        // Validasi Input Dasar
                        if (!username) { alert("Username wajib diisi"); return; }
                        if (!password) { alert("Password wajib diisi"); return; }
                        if (!roleId) { alert("Pilih role"); return; }

                        // LOGIC GUARD: Cek Kuota Role (Tambah User Baru)
                        const selectedRoleObj = roles.find((r) => r.id === roleId);
                        if (selectedRoleObj && selectedRoleObj.max_users > 0) {
                          // Jika jumlah user saat ini sudah mencapai atau melebihi limit
                          if (Number(selectedRoleObj.user_count) >= selectedRoleObj.max_users) {
                            alert(`Gagal: Kuota untuk role ${selectedRoleObj.name} sudah penuh (Maks: ${selectedRoleObj.max_users} user).`);
                            return;
                          }
                        }

                        // Cek Perubahan (Dirty Check)
                        const changed =
                          !!username ||
                          !!fullName ||
                          !!phone ||
                          !!email ||
                          !!roleId ||
                          !!password;

                        if (!changed) {
                          alert("Data tidak boleh kosong.");
                          return;
                        }

                        setEditMode("create");
                        setShowCreateConfirm(true);
                      }}
                      className="px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white font-semibold cursor-pointer"
                    >
                      Simpan
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Update User Modal */}
        {showEdit && selectedUser && (
          <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50">
            <div
              className={`bg-white w-full max-w-3xl mx-4 rounded-2xl shadow-xl text-gray-800 flex flex-col`}
            >
              <div className="px-6 py-4 border-b flex items-center justify-between">
                <h2 className="text-md sm:text-lg md:text-xl font-semibold text-gray-800">
                  Update Data User
                </h2>
                <button
                  onClick={requestClose}
                  className="text-gray-800 hover:text-red-600 font-semibold px-2 py-1 rounded cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <div className={`p-6 space-y-6`}>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-sm font-semibold text-gray-800">
                      Username:
                    </label>
                    <input
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                      placeholder="Masukkan Username"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-semibold text-gray-800">
                      Nama Lengkap:
                    </label>
                    <input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                      placeholder="Masukkan Nama Lengkap"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-semibold text-gray-800">
                      No Telepon (+62):
                    </label>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                      placeholder="+62xxxxxxxxxx"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-semibold text-gray-800">
                      Email:
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                      placeholder="Masukkan Email"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-semibold text-gray-800">
                      Password Baru:
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                        placeholder="Masukkan Password Baru"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-800"
                      >
                        {showPassword ? (
                          <svg
                            className="w-5 h-5"
                            fill="currentColor"
                            viewBox="0 0 20 20"
                          >
                            <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                            <path
                              fillRule="evenodd"
                              d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z"
                              clipRule="evenodd"
                            />
                          </svg>
                        ) : (
                          <svg
                            className="w-5 h-5"
                            fill="currentColor"
                            viewBox="0 0 20 20"
                          >
                            <path
                              fillRule="evenodd"
                              d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z"
                              clipRule="evenodd"
                            />
                            <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z" />
                          </svg>
                        )}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={handleSetDefaultPassword}
                      className="mt-1 text-[11px] font-bold text-blue-600 hover:text-blue-800 underline uppercase tracking-tight"
                    >
                      Gunakan Password Default
                    </button>
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-semibold text-gray-800">
                      Pilih Role:
                    </label>
                    <select
                      value={roleId}
                      onChange={(e) => setRoleId(e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 cursor-pointer"
                    >
                      <option value="">Pilih Role</option>
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
              <div className="px-6 py-4 flex items-center justify-end gap-2 bg-gray-50 rounded-b-2xl">
                <button
                  onClick={requestClose}
                  className="px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  onClick={() => {
                    setSubmitError(null);
                    if (!username) {
                      alert("Username wajib diisi");
                      return;
                    }
                    if (phone && !/^\+?\d{6,}$/.test(phone)) {
                      alert("No Telepon tidak valid");
                      return;
                    }
                    if (!roleId) {
                      alert("Pilih role");
                      return;
                    }
                    // cek apakah ada perubahan dibanding data awal
                    const changed =
                      !originalEditData ||
                      originalEditData.username !== username ||
                      originalEditData.fullName !== fullName ||
                      originalEditData.phone !== phone ||
                      originalEditData.email !== email ||
                      originalEditData.roleId !== roleId ||
                      originalEditData.isActive !== isActive ||
                      !!password;
                    if (!changed) {
                      alert("Tidak ada perubahan data untuk diupdate.");
                      return;
                    }
                    setEditMode("update");
                    setShowCreateConfirm(true);
                  }}
                  className="px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white font-semibold cursor-pointer"
                >
                  Simpan
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Lihat Data */}
        {showView && selectedUser && (
          <div className="fixed inset-0 z-[10005] flex items-center justify-center bg-black/50">
            <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-lg text-gray-800">
              <h2 className="text-md sm:text-lg md:text-xl font-semibold text-gray-800 mb-4">
                Detail User
              </h2>
              <div className="space-y-1 text-sm sm:text-[15px] md:text-[16px] mb-4">
                <div>
                  <span className="font-semibold">Username:</span>{" "}
                  {selectedUser.username}
                </div>
                <div>
                  <span className="font-semibold">Nama Lengkap:</span>{" "}
                  {selectedUser.full_name || "-"}
                </div>
                <div>
                  <span className="font-semibold">Email:</span>{" "}
                  {selectedUser.email || "-"}
                </div>
                <div>
                  <span className="font-semibold">No. Telepon:</span>{" "}
                  {selectedUser.phone || "-"}
                </div>
                <div>
                  <span className="font-semibold">Role:</span>{" "}
                  {selectedUser.role_name || "-"}
                </div>
                <div>
                  <span className="font-semibold">Status:</span>{" "}
                  <span
                    className={`text-sm sm:text-[14px] px-2.5 py-0.5 rounded-full font-semibold ${selectedUser.is_active
                      ? "bg-green-100 text-green-800"
                      : "bg-red-100 text-red-800"
                      }`}
                  >
                    {selectedUser.is_active !== false ? "Aktif" : "Nonaktif"}
                  </span>
                </div>
              </div>
              <div className="mt-6 flex justify-end">
                <button
                  onClick={() => {
                    setShowView(false);
                    setSelectedUser(null);
                    setViewDetail(null);
                    setViewPasswordMask("");
                    setViewDetailError(null);
                  }}
                  className="px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white font-semibold text-sm cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        )}

        {showDeleteConfirm && selectedUser && (
          <div className="fixed inset-0 z-[10005] flex items-center justify-center bg-black/50">
            <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md text-gray-800">
              <p className="text-base">
                Apakah Anda Yakin ingin Menghapus Data Ini?
              </p>
              <div className="mt-6 flex justify-end gap-3">
                <button
                  onClick={() => {
                    setShowDeleteConfirm(false);
                    setSelectedUser(null);
                    setDeleteError(null);
                    setDeleteMessage(null);
                  }}
                  className="px-4 py-2 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-800 text-sm"
                >
                  Batal
                </button>
                <button
                  onClick={async () => {
                    if (!selectedUser?.id) return;
                    try {
                      setDeleteLoading(true);
                      setDeleteError(null);
                      setDeleteMessage(null);
                      // global overlay style: use submitSuccess/submitError pattern via temporary submitting flag
                      setSubmitting(true);
                      setSubmitSuccess("Menghapus Data...");
                      const res = await fetch(
                        `/api/admin/user?id=${encodeURIComponent(
                          selectedUser.id
                        )}`,
                        {
                          method: "DELETE",
                        }
                      );
                      const json = await res.json();
                      if (!json?.success)
                        throw new Error(json?.message || "Data Gagal di Hapus");
                      setSubmitSuccess("Data Berhasil di Hapus!");
                      setPage(1);
                      setReloadFlag((x) => x + 1);
                      setTimeout(() => {
                        setShowDeleteConfirm(false);
                        setSelectedUser(null);
                        setSubmitSuccess(null);
                      }, 1500);
                    } catch (e: any) {
                      setSubmitError(e?.message || "Data Gagal di Hapus");
                    } finally {
                      setDeleteLoading(false);
                      setSubmitting(false);
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm disabled:opacity-50"
                >
                  {deleteLoading ? "Menghapus..." : "Ya"}
                </button>
              </div>
            </div>
          </div>
        )}

        {showCreateConfirm && (
          <div className="fixed inset-0 z-[10010] flex items-center justify-center bg-black/60">
            <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md text-gray-800">
              {editMode === "create" ? (
                <p className="text-base">
                  Anda akan Membuat User Baru dengan nama <b>{username}</b> dan
                  Role nya{" "}
                  <b>{roles.find((r) => r.id === roleId)?.name || "-"}</b>, oke?
                </p>
              ) : (
                <p className="text-base">
                  Perubahan User ini akan berlaku untuk seterusnya ketika anda
                  klik <b>Ya</b>. Lanjutkan?
                </p>
              )}
              <div className="mt-6 flex justify-end gap-3">
                <button
                  onClick={() => setShowCreateConfirm(false)}
                  className="px-4 py-2 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-800"
                >
                  Batal
                </button>
                <button
                  onClick={async () => {
                    setSubmitting(true);
                    setSubmitError(null);
                    try {
                      let res: Response;
                      let json: any;
                      if (editMode === "create") {
                        res = await fetch("/api/admin/user", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            username,
                            full_name: fullName,
                            email,
                            phone,
                            password,
                            role_id: roleId,
                            is_active: isActive,
                          }),
                        });
                        json = await res.json();
                        if (!json?.success)
                          throw new Error(
                            json?.message || "Gagal menambah user"
                          );
                        setSubmitSuccess("Berhasil menambah user");
                      } else {
                        if (!selectedUser?.id)
                          throw new Error("User tidak valid");
                        res = await fetch(
                          `/api/admin/user?id=${encodeURIComponent(
                            selectedUser.id
                          )}`,
                          {
                            method: "PUT",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              username,
                              full_name: fullName,
                              email,
                              phone,
                              password: password || undefined,
                              role_id: roleId,
                              is_active: isActive,
                            }),
                          }
                        );
                        json = await res.json();
                        if (!json?.success)
                          throw new Error(
                            json?.message || "Gagal memperbarui user"
                          );
                        setSubmitSuccess("Data user telah berhasil di Update");
                      }
                      setShowCreateConfirm(false);
                      setShowAdd(false);
                      resetForm();
                      // refresh list
                      setPage(1);
                      setReloadFlag((x) => x + 1);
                    } catch (e: any) {
                      setSubmitError(
                        e?.message ||
                        (editMode === "create"
                          ? "Gagal menambah user"
                          : "Data Gagal di Update")
                      );
                    } finally {
                      setSubmitting(false);
                      setTimeout(() => setSubmitSuccess(null), 2000);
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white"
                >
                  Ya
                </button>
              </div>
            </div>
          </div>
        )}

        {submitting && (
          <div className="fixed inset-0 z-[10020] flex items-center justify-center bg-black/50">
            <div className="bg-white rounded-lg px-6 py-4 shadow text-gray-800">
              Mengirim data...
            </div>
          </div>
        )}
        {submitSuccess && (
          <div className="fixed inset-0 z-[10020] flex items-center justify-center bg-black/40">
            <div className="bg-green-600 text-white rounded-lg px-6 py-4 shadow">
              {submitSuccess}
            </div>
          </div>
        )}
        {submitError && (
          <div className="fixed inset-0 z-[10020] flex items-center justify-center bg-black/40">
            <div className="bg-white rounded-lg px-6 py-4 shadow text-gray-800">
              <div className="font-semibold text-red-600 mb-2">Gagal</div>
              <div className="text-sm mb-4">{submitError}</div>
              <div className="flex justify-end">
                <button
                  onClick={() => setSubmitError(null)}
                  className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white"
                >
                  OK
                </button>
              </div>
            </div>
          </div>
        )}

        {showCloseConfirm && (
          <div className="fixed inset-0 z-[10001] flex items-center justify-center bg-black/60">
            <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md text-gray-800">
              <p className="text-base">
                Apakah Anda Yakin Ingin Keluar saat sadeng Mengisi Form ini?
              </p>
              <div className="mt-6 flex justify-end gap-3">
                <button
                  onClick={cancelClose}
                  className="px-4 py-2 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-800"
                >
                  Batal
                </button>
                <button
                  onClick={confirmClose}
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white"
                >
                  Ya
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODAL ATUR LIMIT JUMLAH USER */}
        {/* ========================================================= */}
        {showLimitModal && (
          <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white w-full max-w-4xl rounded-2xl shadow-xl text-gray-800 flex flex-col max-h-[90vh]">
              <div className="px-6 py-4 flex items-center justify-between border-b bg-gray-50 rounded-t-2xl">
                <h2 className="text-xl font-bold">
                  {normalizedCurrentRole === "management" ? "Lihat Limit Jumlah User per Role" : "Atur Limit Jumlah User per Role"}
                </h2>
                <button onClick={() => setShowLimitModal(false)} className="text-gray-500 hover:text-red-600 text-2xl font-bold p-2">✕</button>
              </div>

              <div className="p-6 overflow-y-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead className="bg-gray-100 uppercase text-xs font-bold text-gray-700">
                    <tr>
                      <th className="px-4 py-3 border">No.</th>
                      <th className="px-4 py-3 border">Nama Role</th>
                      <th className="px-4 py-3 border">Kuota (Limit)</th>
                      <th className="px-4 py-3 border text-center">Total Terdaftar</th>
                      {normalizedCurrentRole !== "management" && (
                        <th className="px-4 py-3 border text-center">Aksi</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {limitData.map((r, idx) => {
                      const isSuperAdmin = r.name.toLowerCase() === 'super admin';
                      const isManagement = normalizedCurrentRole === "management";
                      return (
                        <tr key={r.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-4 py-3 border font-semibold">{idx + 1}.</td>
                          <td className="px-4 py-3 border font-medium capitalize">{r.name}</td>
                          <td className="px-4 py-3 border">
                            {isManagement ? (
                              <span className="font-semibold text-gray-800">
                                {r.max_users === 0 ? "Unlimited" : r.max_users}
                              </span>
                            ) : (
                              <input
                                type="number"
                                value={r.max_users}
                                onChange={(e) => handleLimitInputChange(r.id, e.target.value)}
                                className="w-full px-2 py-1 border rounded focus:ring-2 focus:ring-blue-500 outline-none"
                                min="0"
                                disabled={isSuperAdmin}
                              />
                            )}
                          </td>
                          <td className="px-4 py-3 border text-center">
                            <span className={`font-bold ${Number(r.user_count) >= r.max_users && r.max_users > 0 ? 'text-red-600' : 'text-blue-600'}`}>
                              {r.user_count || 0}
                            </span>
                          </td>
                          {!isManagement && (
                            <td className="px-4 py-3 border text-center">
                              {!isSuperAdmin ? (
                                <button
                                  onClick={() => clearRoleUsers(r.id, r.name)}
                                  className="bg-red-100 text-red-600 px-3 py-1 rounded-md text-xs font-bold hover:bg-red-600 hover:text-white transition-all"
                                >
                                  Bersihkan User
                                </button>
                              ) : (
                                <span className="text-gray-400 italic text-xs font-medium">Aksi Dibatasi</span>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                  {/* FOOTER TABEL: Menampilkan Total dan Aksi Massal */}
                  <tfoot className="bg-gray-50 font-bold text-gray-800">
                    <tr>
                      {/* Menggabungkan 3 kolom pertama (No, Nama Role, dan Kuota User) */}
                      <td
                        colSpan={3}
                        className="px-4 py-4 border text-right uppercase tracking-wider text-xs md:text-sm"
                      >
                        Jumlah Total User Terdaftar:
                      </td>

                      {/* Menampilkan total penjumlahan user_count dari state limitData secara real-time */}
                      <td className="px-4 py-4 border text-center text-lg text-blue-700 font-black">
                        {limitData.reduce((acc, curr) => acc + Number(curr.user_count || 0), 0)}
                      </td>

                      {/* Kolom Aksi untuk tombol "Bersihkan Semua" - hanya untuk Super Admin */}
                      {normalizedCurrentRole !== "management" && (
                        <td className="px-4 py-4 border text-center">
                          <button
                            onClick={() => setShowClearAllModal(true)}
                            className="bg-red-600 text-white px-3 py-2 rounded-lg text-[10px] md:text-xs font-black hover:bg-red-800 shadow-md transition-all uppercase leading-tight tracking-tighter"
                          >
                            Bersihkan Semua
                          </button>
                        </td>
                      )}
                    </tr>
                  </tfoot>
                </table>
                <p className="mt-4 text-xs text-gray-500 italic">* Masukkan angka 0 jika ingin kuota tidak terbatas (unlimited).</p>
              </div>

              <div className="px-6 py-4 bg-gray-50 flex justify-end gap-3 border-t rounded-b-2xl">
                <button
                  onClick={() => setShowLimitModal(false)}
                  className="px-4 py-2 rounded-lg bg-gray-300 hover:bg-gray-400 text-gray-800 font-semibold"
                >
                  {normalizedCurrentRole === "management" ? "Tutup" : "Batal"}
                </button>
                {normalizedCurrentRole !== "management" && (
                  <button
                    onClick={saveAllLimits}
                    disabled={isSavingLimit}
                    className="px-6 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white font-bold disabled:bg-gray-400 shadow-md transition-all"
                  >
                    {isSavingLimit ? "Menyimpan..." : "Simpan Perubahan"}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* MODAL VERIFIKASI PASSWORD UNTUK BERSIHKAN SEMUA */}
        {showClearAllModal && (
          <div className="fixed inset-0 z-[10001] flex items-center justify-center bg-black/70 p-4">
            <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-md text-gray-800 border-2 border-red-500 mx-auto">
              <h3 className="text-xl font-black text-red-600 mb-2 uppercase italic tracking-tight">⚠️ Peringatan Keras!</h3>
              <p className="text-sm text-gray-600 mb-6 font-medium">
                Anda akan menghapus <b>SELURUH</b> akun pengguna di semua role kecuali Super Admin.
                Tindakan ini tidak dapat dibatalkan. Silakan masukkan password Anda untuk konfirmasi:
              </p>

              <input
                type="password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-red-500 outline-none mb-4 shadow-inner"
                placeholder="Masukkan Password Super Admin"
              />

              <div className="flex justify-end gap-3">
                <button
                  onClick={() => { setShowClearAllModal(false); setAdminPassword(""); }}
                  className="px-4 py-2 text-gray-500 font-bold hover:text-gray-800 transition-colors"
                >
                  Batal
                </button>
                <button
                  onClick={handleClearAllUsers}
                  disabled={isVerifying}
                  className="px-6 py-2 bg-red-600 text-white font-bold rounded-lg hover:bg-red-700 disabled:bg-gray-400 shadow-md transition-all"
                >
                  {isVerifying ? "Memproses..." : "YA, HAPUS SEMUA"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Animated gradient + glow styles for action buttons */}
      <style jsx>{`
        @keyframes gradientShift {
          0% {
            background-position: 0% 50%;
          }
          50% {
            background-position: 100% 50%;
          }
          100% {
            background-position: 0% 50%;
          }
        }
        @keyframes glowPulse {
          0%,
          100% {
            box-shadow: 0 0 0px rgba(0, 0, 0, 0);
          }
          50% {
            box-shadow: 0 0 18px var(--glow-color, rgba(0, 0, 0, 0.25));
          }
        }
        .btn-neo {
          color: #fff;
          background-size: 200% 200%;
          transition: transform 0.2s ease, filter 0.2s ease;
          will-change: transform, filter, background-position;
        }
        .btn-neo:hover {
          transform: translateY(-1px);
          filter: brightness(1.05);
        }
        .btn-neo:active {
          transform: translateY(0);
          filter: brightness(0.98);
        }

        .btn-neo.btn-teal {
          --glow-color: rgba(20, 184, 166, 0.45);
          background-image: linear-gradient(90deg, #0d9488, #14b8a6, #0ea5e9);
          animation: gradientShift 6s ease infinite,
            glowPulse 2.4s ease-in-out infinite;
        }
        .btn-neo.btn-purple {
          --glow-color: rgba(168, 85, 247, 0.45);
          background-image: linear-gradient(90deg, #7c3aed, #a855f7, #db2777);
          animation: gradientShift 6s ease infinite,
            glowPulse 2.4s ease-in-out infinite;
        }
      `}</style>
    </>
  );
}
