"use client";

import React, { useEffect, useState } from "react";
import * as XLSX from "xlsx";

export default function UserPage() {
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
  const [passwordError, setPasswordError] = useState<string>("");
  const [showPassword, setShowPassword] = useState(false);
  const [roleId, setRoleId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [warehouseAdminFullName, setWarehouseAdminFullName] = useState("");
  const [warehouseAdminWaNumber, setWarehouseAdminWaNumber] = useState("");
  const [managementAdminFullName, setManagementAdminFullName] = useState("");
  const [managementAdminWaNumber, setManagementAdminWaNumber] = useState("");
  const [technicianFullName, setTechnicianFullName] = useState("");
  const [technicianWaNumber, setTechnicianWaNumber] = useState("");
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
  const [deletePassword, setDeletePassword] = useState("");
  const [originalEditData, setOriginalEditData] = useState<any | null>(null);

  const [showLimitModal, setShowLimitModal] = useState(false);
  const [limitData, setLimitData] = useState<any[]>([]); // Menyimpan data role lokal untuk diedit
  const [isSavingLimit, setIsSavingLimit] = useState(false);

  const [isImportMode, setIsImportMode] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const [showClearAllModal, setShowClearAllModal] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);

  // State untuk modal konfirmasi bersihkan user per role
  const [showClearRoleModal, setShowClearRoleModal] = useState(false);
  const [selectedRoleToClear, setSelectedRoleToClear] = useState<{ id: string, name: string } | null>(null);
  const [rolePassword, setRolePassword] = useState("");

  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [warehousesLoading, setWarehousesLoading] = useState(false);

  const validateStrongPassword = (pwRaw: string) => {
    const pw = String(pwRaw || "");
    if (pw.length < 8) return "Password minimal 8 karakter.";
    if (!/[A-Z]/.test(pw)) return "Password harus mengandung minimal 1 huruf kapital.";
    if (!/[0-9]/.test(pw)) return "Password harus mengandung minimal 1 angka.";
    if (!/[^A-Za-z0-9]/.test(pw)) return "Password harus mengandung minimal 1 simbol.";
    return "";
  };

  const selectedRoleName = (roles.find((r) => r.id === roleId)?.name || "").toString().trim().toLowerCase();
  const isWarehouseRole = selectedRoleName === "warehouse";
  const isManagementRole = selectedRoleName === "management";
  const isTechnicianRole = selectedRoleName === "teknisi" || selectedRoleName === "technician";

  const handleImportExcel = async (e: any) => {
    const file = e.target?.files?.[0] || (e.dataTransfer && e.dataTransfer.files[0]);
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        setSubmitting(true);
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: "binary" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const data = XLSX.utils.sheet_to_json(ws);

        if (data.length === 0) throw new Error("File Excel kosong!");

        for (const row of data as any[]) {
          const targetRole = roles.find(
            (r) => r.name.toLowerCase() === row.role_name?.toLowerCase()
          );

          if (!targetRole) continue;

          // Validasi Kuota (Guard)
          if (targetRole.max_users > 0 && Number(targetRole.user_count) >= targetRole.max_users) {
            alert(`Kuota ${targetRole.name} penuh, melewati user ${row.username}`);
            continue;
          }

          // Kirim ke API dan Cek Respon
          const res = await fetch("/api/admin/user", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              username: String(row.username || ""),
              full_name: String(row.full_name || ""),
              email: String(row.email || ""),
              phone: String(row.phone || ""),
              password: String(row.password || ""),
              role_id: targetRole.id,
              is_active: true,
            }),
          });

          if (!res.ok) {
            const err = await res.json();
            throw new Error(`Gagal menyimpan ${row.username}: ${err.message}`);
          }

          targetRole.user_count = Number(targetRole.user_count) + 1;
        }

        setSubmitSuccess("Import Selesai!");
        setReloadFlag((prev) => prev + 1);
        setShowAdd(false);
        setIsImportMode(false);
      } catch (error: any) {
        setSubmitError(error.message || "Gagal memproses file Excel.");
      } finally {
        setSubmitting(false);
        // Reset pesan success otomatis setelah 3 detik
        setTimeout(() => setSubmitSuccess(null), 3000);
        if (e.target && "value" in e.target) {
          e.target.value = "";
        }
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleClearAllUsers = async () => {
    if (!adminPassword) {
      alert("Silakan masukkan password verifikasi.");
      return;
    }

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

      // Update tampilan modal limit secara lokal
      setLimitData(prev => prev.map(r =>
        r.name.toLowerCase() !== 'super admin' ? { ...r, user_count: 0 } : r
      ));

    } catch (e: any) {
      alert(e.message);
    } finally {
      setIsVerifying(false);
      setTimeout(() => setSubmitSuccess(null), 2000);
    }
  };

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
        (isWarehouseRole && (!!warehouseId || !!warehouseAdminFullName || !!warehouseAdminWaNumber)) ||
        (isManagementRole && (!!managementAdminFullName || !!managementAdminWaNumber)) ||
        (isTechnicianRole && (!!technicianFullName || !!technicianWaNumber)) ||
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
        originalEditData.warehouseId !== warehouseId ||
        originalEditData.warehouseAdminFullName !== warehouseAdminFullName ||
        originalEditData.warehouseAdminWaNumber !== warehouseAdminWaNumber ||
        originalEditData.managementAdminFullName !== managementAdminFullName ||
        originalEditData.managementAdminWaNumber !== managementAdminWaNumber ||
        originalEditData.technicianFullName !== technicianFullName ||
        originalEditData.technicianWaNumber !== technicianWaNumber ||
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
    warehouseId,
    warehouseAdminFullName,
    warehouseAdminWaNumber,
    managementAdminFullName,
    managementAdminWaNumber,
    technicianFullName,
    technicianWaNumber,
    isWarehouseRole,
    isManagementRole,
    isTechnicianRole,
    isActive,
    showAdd,
    showEdit,
    originalEditData,
  ]);

  // Fungsi untuk membuka modal limit dan menyalin data roles ke state lokal
  const openLimitModal = () => {
    setLimitData(roles.map(r => ({ ...r, max_users: r.max_users || 0 })));
    setShowLimitModal(true);
  };

  // Handler saat angka kuota diubah di dalam modal
  const handleLimitInputChange = (id: string, value: string) => {
    setLimitData(prev => prev.map(r =>
      r.id === id ? { ...r, max_users: parseInt(value) || 0 } : r
    ));
  };

  // Simpan perubahan limit ke database (Looping PUT API)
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
      setReloadFlag(prev => prev + 1); // Refresh data roles
      setShowLimitModal(false);
    } catch (error) {
      setSubmitError("Gagal memperbarui limit");
    } finally {
      setIsSavingLimit(false);
      setTimeout(() => setSubmitSuccess(null), 2000);
    }
  };

  // Bersihkan semua user dalam satu role - buka modal konfirmasi password
  const clearRoleUsers = (roleId: string, roleName: string) => {
    setSelectedRoleToClear({ id: roleId, name: roleName });
    setShowClearRoleModal(true);
  };

  // Fungsi untuk handle konfirmasi bersihkan user per role dengan password
  const handleClearRoleUsers = async () => {
    if (!rolePassword) {
      alert("Silakan masukkan password verifikasi.");
      return;
    }

    if (!selectedRoleToClear) return;

    try {
      setIsVerifying(true);
      const res = await fetch(`/api/admin/roles?id=${selectedRoleToClear.id}&action=clear_users`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: rolePassword })
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.message);

      setSubmitSuccess(json.message);
      setReloadFlag(prev => prev + 1);

      setLimitData(prev => prev.map(r =>
        r.id === selectedRoleToClear.id ? { ...r, user_count: 0 } : r
      ));

      setShowClearRoleModal(false);
      setSelectedRoleToClear(null);
      setRolePassword("");

    } catch (e: any) {
      alert(e.message);
    } finally {
      setIsVerifying(false);
      setTimeout(() => setSubmitSuccess(null), 2000);
    }
  };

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

  // Menjaga agar limitData di dalam modal selalu sinkron dengan data roles terbaru
  useEffect(() => {
    if (showLimitModal) {
      setLimitData(roles.map(r => ({ ...r, max_users: r.max_users || 0 })));
    }
  }, [roles]);

  const resetForm = () => {
    setUsername("");
    setFullName("");
    setPhone("");
    setEmail("");
    setPassword("");
    setRoleId("");
    setWarehouseId("");
    setWarehouseAdminFullName("");
    setWarehouseAdminWaNumber("");
    setManagementAdminFullName("");
    setManagementAdminWaNumber("");
    setTechnicianFullName("");
    setTechnicianWaNumber("");
    setIsActive(true);
    localStorage.removeItem("adminUserFormDirty");
  };

  const openCreateModal = () => {
    setEditMode("create");
    resetForm();
    setPhone("+62");
    setShowAdd(true);
  };

  const openEditModal = async (u: any) => {
    setSelectedUser(u);
    setUsername(u.username || "");
    setFullName(u.full_name || "");
    setPhone(u.phone || "+62");
    setEmail(u.email || "");
    setPassword("");
    setRoleId(u.role_id || "");
    setWarehouseId("");
    setWarehouseAdminFullName("");
    setWarehouseAdminWaNumber("");
    setManagementAdminFullName("");
    setManagementAdminWaNumber("");
    setTechnicianFullName("");
    setTechnicianWaNumber("");
    setIsActive(u.is_active !== false); // Default true if null/undefined
    setOriginalEditData({
      username: u.username || "",
      fullName: u.full_name || "",
      phone: u.phone || "+62",
      email: u.email || "",
      roleId: u.role_id || "",
      warehouseId: "",
      warehouseAdminFullName: "",
      warehouseAdminWaNumber: "",
      managementAdminFullName: "",
      managementAdminWaNumber: "",
      technicianFullName: "",
      technicianWaNumber: "",
      isActive: u.is_active !== false,
    });

    try {
      if (!u?.id) throw new Error("User tidak valid");
      const res = await fetch(`/api/admin/user?id=${encodeURIComponent(u.id)}`, { cache: "no-store" });
      const json = await res.json();
      if (json?.success && json?.data) {
        const d = json.data;
        setWarehouseId(d.warehouse_id || "");
        setWarehouseAdminFullName(d.warehouse_admin_full_name || "");
        setWarehouseAdminWaNumber(d.warehouse_admin_wa_number || "");
        setManagementAdminFullName(d.management_admin_full_name || "");
        setManagementAdminWaNumber(d.management_admin_wa_number || "");
        setTechnicianFullName(d.technician_full_name || "");
        setTechnicianWaNumber(d.technician_wa_number || "");
        setOriginalEditData({
          username: u.username || "",
          fullName: u.full_name || "",
          phone: u.phone || "+62",
          email: u.email || "",
          roleId: u.role_id || "",
          warehouseId: d.warehouse_id || "",
          warehouseAdminFullName: d.warehouse_admin_full_name || "",
          warehouseAdminWaNumber: d.warehouse_admin_wa_number || "",
          managementAdminFullName: d.management_admin_full_name || "",
          managementAdminWaNumber: d.management_admin_wa_number || "",
          technicianFullName: d.technician_full_name || "",
          technicianWaNumber: d.technician_wa_number || "",
          isActive: u.is_active !== false,
        });
      }
    } catch {
      // ignore
    }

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

  // Fetch roles
  useEffect(() => {
    let ignore = false;
    const loadRoles = async () => {
      try {
        setRolesLoading(true);
        const res = await fetch(`/api/admin/roles`, { cache: "no-store" });
        const json = await res.json();
        if (!ignore && json?.success) {
          const data = Array.isArray(json.data) ? json.data : [];
          // sort desc by level (highest first)
          data.sort(
            (a: any, b: any) => Number(b.level || 0) - Number(a.level || 0)
          );
          setRoles(data);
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
  }, [reloadFlag]);

  // Fetch users with search/filter/pagination
  useEffect(() => {
    let ignore = false;
    const loadUsers = async () => {
      try {
        setLoadingUsers(true);
        const params = new URLSearchParams();
        if (searchTerm) params.set("search", searchTerm);
        if (roleFilter) params.set("role_id", roleFilter);
        params.set("page", String(page));
        params.set("pageSize", String(entriesPerPage));
        const res = await fetch(`/api/admin/user?${params.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!ignore && json?.success) {
          setUsers(Array.isArray(json.data) ? json.data : []);
          setTotal(Number(json.total || 0));
        }
      } catch {
        if (!ignore) {
          setUsers([]);
          setTotal(0);
        }
      } finally {
        if (!ignore) setLoadingUsers(false);
      }
    };
    loadUsers();
    return () => {
      ignore = true;
    };
  }, [searchTerm, roleFilter, page, entriesPerPage, reloadFlag]);

  // Fetch warehouses (for WAREHOUSE role selection)
  useEffect(() => {
    let ignore = false;
    const loadWarehouses = async () => {
      try {
        setWarehousesLoading(true);
        const res = await fetch(`/api/warehouse`, { cache: "no-store" });
        const json = await res.json();
        if (!ignore) {
          const data = Array.isArray(json) ? json : (Array.isArray(json?.data) ? json.data : []);
          setWarehouses(data);
        }
      } catch (e) {
        if (!ignore) setWarehouses([]);
      } finally {
        if (!ignore) setWarehousesLoading(false);
      }
    };
    loadWarehouses();
    return () => {
      ignore = true;
    };
  }, [reloadFlag]);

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

  const handleExportCSV = () => {
    if (!users || users.length === 0) return;

    const headers = [
      "No.",
      "Username",
      "No. Telepon",
      "Email",
      "Role",
      "Status",
      "Dibuat Pada",
    ];

    const rows = users.map((u, index) => [
      (page - 1) * entriesPerPage + index + 1,
      u.username || "",
      u.phone || "-",
      u.email || "-",
      u.role_name || "-",
      u.is_active !== false ? "Aktif" : "Nonaktif",
      u.created_at ? new Date(u.created_at).toLocaleString('id-ID') : "-",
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
      "No. Telepon",
      "Email",
      "Role",
      "Status",
      "Dibuat Pada",
    ];

    const data = [
      headers,
      ...users.map((u, index) => [
        (page - 1) * entriesPerPage + index + 1,
        u.username || "",
        u.phone || "-",
        u.email || "-",
        u.role_name || "-",
        u.is_active !== false ? "Aktif" : "Nonaktif",
        u.created_at ? new Date(u.created_at).toLocaleString('id-ID') : "-",
      ]),
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(data);

    ws["!cols"] = [
      { wch: 6 },
      { wch: 20 },
      { wch: 18 },
      { wch: 28 },
      { wch: 16 },
      { wch: 12 },
      { wch: 20 },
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
        const created = u.created_at ? new Date(u.created_at).toLocaleString('id-ID') : "-";
        return `
        <tr>
          <td style="padding:6px;border:1px solid #e6eef7">${no}</td>
          <td style="padding:6px;border:1px solid #e6eef7">${u.username || ""
          }</td>
          <td style="padding:6px;border:1px solid #e6eef7">${u.phone || "-"
          }</td>
          <td style="padding:6px;border:1px solid #e6eef7">${u.email || "-"
          }</td>
          <td style="padding:6px;border:1px solid #e6eef7">${u.role_name || "-"
          }</td>
          <td style="padding:6px;border:1px solid #e6eef7">${status}</td>
          <td style="padding:6px;border:1px solid #e6eef7">${created}</td>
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
                <th>No. Telepon</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Dibuat Pada</th>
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
                  <button className="btn-neo btn-purple px-3 py-2 rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-purple-300 cursor-pointer">
                    Copy
                  </button>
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
                  <button className="btn-neo btn-purple px-3 py-2 rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-purple-300 cursor-pointer">
                    Print
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-4">
                {/* Tombol Atur Jumlah User */}
                <button
                  onClick={openLimitModal}
                  className="btn-neo btn-purple px-4 py-2 rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-purple-300 cursor-pointer"
                >
                  Atur Jumlah User
                </button>
                {/* Tombol Tambah User */}
                <button
                  onClick={openCreateModal}
                  className="btn-neo btn-teal px-4 py-2 rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-300 cursor-pointer"
                >
                  Tambah User Baru
                </button>
              </div>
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
                    <th className="px-4 py-3 text-left text-xs font-semibold text-white uppercase tracking-wider bg-blue-500 hover:bg-blue-600">
                      <div className="flex items-center gap-1">Dibuat Pada</div>
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-white uppercase tracking-wider bg-blue-500 hover:bg-blue-600">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {loadingUsers ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-6 text-center text-sm font-semibold text-gray-800"
                      >
                        Memuat data...
                      </td>
                    </tr>
                  ) : users.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-6 text-center text-sm font-semibold text-gray-800"
                      >
                        Tidak ada data
                      </td>
                    </tr>
                  ) : (
                    users.map((u, index) => (
                      <tr
                        key={u.id}
                        className={index % 2 === 0 ? "bg-white" : "bg-gray-50"}
                      >
                        <td className="px-4 py-3 whitespace-nowrap text-sm font-semibold text-gray-800">
                          {(page - 1) * entriesPerPage + index + 1}.
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">
                          {u.username}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">
                          {u.phone || "-"}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">
                          {u.email || "-"}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">
                          {u.role_name || "-"}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${u.is_active !== false
                              ? "bg-green-100 text-green-800"
                              : "bg-red-100 text-red-800"
                              }`}
                          >
                            {u.is_active !== false ? "Aktif" : "Nonaktif"}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">
                           {u.created_at ? new Date(u.created_at).toLocaleString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                           }) : "-"}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm">
                          <div className="flex items-center gap-2 justify-center">
                            <button
                              onClick={() => {
                                setSelectedUser(u);
                                setShowView(true);
                                setViewDetail(null);
                                setViewPasswordMask("");
                                setViewDetailError(null);
                              }}
                              className="w-8 h-8 rounded-lg bg-cyan-400 hover:bg-cyan-500 flex items-center justify-center text-white text-xs font-semibold cursor-pointer"
                              title="Lihat Data"
                            >
                              👁️
                            </button>
                            <button
                              onClick={() => {
                                openEditModal(u);
                              }}
                              className="w-8 h-8 rounded-lg bg-blue-500 hover:bg-blue-600 flex items-center justify-center text-white text-xs font-semibold cursor-pointer"
                              title="Update Data"
                            >
                              ✏️
                            </button>
                            <button
                              onClick={() => {
                                if (u.role_name === "superadmin") return; // Cegah klik
                                setSelectedUser(u);
                                setDeletePassword("");
                                setShowDeleteConfirm(true);
                              }}
                              disabled={u.role_name === "super admin"} // disable jika superadmin
                              className={`w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-semibold
    ${u.role_name === "super admin"
                                  ? "bg-gray-400 cursor-not-allowed" // style disabled
                                  : "bg-red-500 hover:bg-red-600 cursor-pointer"
                                }
  `}
                              title={
                                u.role_name === "super admin"
                                  ? "Super Admin tidak bisa dihapus"
                                  : "Hapus Data"
                              }
                            >
                              🗑️
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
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
                  <div className="space-y-4">
                    <div className="border border-gray-200 rounded-xl p-4 bg-gray-50">
                      <div className="text-sm font-semibold text-gray-800 mb-3">
                        Informasi Akun Pengguna
                      </div>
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
                              onChange={(e) => {
                                const value = e.target.value;
                                setPassword(value);
                                if (!value) {
                                  setPasswordError("");
                                } else {
                                  setPasswordError(validateStrongPassword(value));
                                }
                              }}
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
                          <p className="text-xs text-gray-500">Minimal 8 karakter, mengandung huruf kapital, angka, dan simbol.</p>
                          {passwordError && (
                            <p className="text-xs text-red-600">{passwordError}</p>
                          )}
                        </div>
                        <div className="space-y-1">
                          <label className="text-sm font-semibold text-gray-800">Pilih Role:</label>
                          <select
                            value={roleId}
                            onChange={(e) => {
                              setRoleId(e.target.value);
                              setWarehouseId("");
                              setWarehouseAdminFullName("");
                              setWarehouseAdminWaNumber("");
                              setManagementAdminFullName("");
                              setManagementAdminWaNumber("");
                              setTechnicianFullName("");
                              setTechnicianWaNumber("");
                            }}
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
                        <div className="space-y-1">
                          <label className="text-sm font-semibold text-gray-800">Status Aktif:</label>
                          <div className="flex items-center gap-3 py-2">
                            <button
                              type="button"
                              onClick={() => setIsActive(!isActive)}
                              className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${isActive ? 'bg-green-500' : 'bg-gray-200'}`}
                            >
                              <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${isActive ? 'translate-x-5' : 'translate-x-0'}`} />
                            </button>
                            <span className="text-sm text-gray-700">{isActive ? 'Aktif' : 'Nonaktif'}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {isWarehouseRole && (
                      <div className="border border-gray-200 rounded-xl p-4 bg-gray-50">
                        <div className="text-sm font-semibold text-gray-800 mb-3">
                          Informasi Admin Warehouse
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="space-y-1">
                            <label className="text-sm font-semibold text-gray-800">Pilih Warehouse:</label>
                            <select
                              value={warehouseId}
                              onChange={(e) => setWarehouseId(e.target.value)}
                              disabled={warehousesLoading}
                              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 cursor-pointer"
                            >
                              <option value="">{warehousesLoading ? "Memuat warehouse..." : "Pilih Warehouse"}</option>
                              {warehouses.map((w) => (
                                <option key={w.id} value={w.id}>
                                  {(w.name || "-").toString().toUpperCase()}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-sm font-semibold text-gray-800">Nama Admin Warehouse:</label>
                            <input
                              value={warehouseAdminFullName}
                              onChange={(e) => setWarehouseAdminFullName(e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                              placeholder="Masukkan Nama Admin Warehouse"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-sm font-semibold text-gray-800">No. WhatsApp Admin:</label>
                            <input
                              value={warehouseAdminWaNumber}
                              onChange={(e) => setWarehouseAdminWaNumber(e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                              placeholder="Masukkan No WhatsApp"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {isManagementRole && (
                      <div className="border border-gray-200 rounded-xl p-4 bg-gray-50">
                        <div className="text-sm font-semibold text-gray-800 mb-3">
                          Informasi Admin Management
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="space-y-1">
                            <label className="text-sm font-semibold text-gray-800">Nama Admin Management:</label>
                            <input
                              value={managementAdminFullName}
                              onChange={(e) => setManagementAdminFullName(e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                              placeholder="Masukkan Nama Admin Management"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-sm font-semibold text-gray-800">No. WhatsApp Admin:</label>
                            <input
                              value={managementAdminWaNumber}
                              onChange={(e) => setManagementAdminWaNumber(e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                              placeholder="Masukkan No WhatsApp"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {isTechnicianRole && (
                      <div className="border border-gray-200 rounded-xl p-4 bg-gray-50">
                        <div className="text-sm font-semibold text-gray-800 mb-3">
                          Informasi Teknisi
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="space-y-1">
                            <label className="text-sm font-semibold text-gray-800">Nama Teknisi:</label>
                            <input
                              value={technicianFullName}
                              onChange={(e) => setTechnicianFullName(e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                              placeholder="Masukkan Nama Teknisi"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-sm font-semibold text-gray-800">No. WhatsApp Teknisi:</label>
                            <input
                              value={technicianWaNumber}
                              onChange={(e) => setTechnicianWaNumber(e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                              placeholder="Masukkan No WhatsApp"
                            />
                          </div>
                        </div>
                      </div>
                    )}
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
                        const pwErr = validateStrongPassword(password);
                        if (pwErr) {
                          setPasswordError(pwErr);
                          alert(pwErr);
                          return;
                        }
                        if (!roleId) { alert("Pilih role"); return; }
                        if (isWarehouseRole && !warehouseId) { alert("Pilih warehouse"); return; }
                        if (isWarehouseRole && !warehouseAdminFullName.trim()) { alert("Nama Admin Warehouse wajib diisi"); return; }
                        if (isWarehouseRole && !warehouseAdminWaNumber.trim()) { alert("No. WhatsApp Admin wajib diisi"); return; }
                        if (isManagementRole && !managementAdminFullName.trim()) { alert("Nama Admin Management wajib diisi"); return; }
                        if (isManagementRole && !managementAdminWaNumber.trim()) { alert("No. WhatsApp Admin wajib diisi"); return; }
                        if (isTechnicianRole && !technicianFullName.trim()) { alert("Nama Teknisi wajib diisi"); return; }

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
                          !!password ||
                          (isWarehouseRole && (!!warehouseId || !!warehouseAdminFullName || !!warehouseAdminWaNumber));
                        const changedWithManagement =
                          changed ||
                          (isManagementRole && (!!managementAdminFullName || !!managementAdminWaNumber));

                        const changedWithRoleExtras =
                          changedWithManagement ||
                          (isTechnicianRole && (!!technicianFullName || !!technicianWaNumber));

                        if (!changedWithRoleExtras) {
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
                <div className="space-y-4">
                  <div className="border border-gray-200 rounded-xl p-4 bg-gray-50">
                    <div className="text-sm font-semibold text-gray-800 mb-3">
                      Informasi Akun Pengguna
                    </div>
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
                      </div>
                      <div className="space-y-1">
                        <label className="text-sm font-semibold text-gray-800">
                          Pilih Role:
                        </label>
                        <select
                          value={roleId}
                          onChange={(e) => {
                            setRoleId(e.target.value);
                            setWarehouseId("");
                            setWarehouseAdminFullName("");
                            setWarehouseAdminWaNumber("");
                            setManagementAdminFullName("");
                            setManagementAdminWaNumber("");
                            setTechnicianFullName("");
                            setTechnicianWaNumber("");
                          }}
                          className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 cursor-pointer"
                        >
                          <option value="">Pilih Role</option>
                          {roles.map((r) => {
                            const isFull = r.max_users > 0 && Number(r.user_count) >= r.max_users && r.id !== originalEditData?.roleId;
                            return (
                              <option key={r.id} value={r.id} disabled={isFull} className={isFull ? "text-red-400 bg-gray-50" : ""}>
                                {r.name.toUpperCase()} {r.max_users > 0 ? ` (${r.user_count}/${r.max_users})` : " (Unlimited)"}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-sm font-semibold text-gray-800">
                          Status Akun:
                        </label>
                        <div className="flex items-center gap-3 py-2">
                          <button
                            type="button"
                            onClick={() => setIsActive(!isActive)}
                            className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${isActive ? 'bg-green-500' : 'bg-gray-200'}`}
                          >
                            <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${isActive ? 'translate-x-5' : 'translate-x-0'}`} />
                          </button>
                          <span className="text-sm text-gray-700">{isActive ? 'Aktif' : 'Nonaktif'}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {isWarehouseRole && (
                    <div className="border border-gray-200 rounded-xl p-4 bg-gray-50">
                      <div className="text-sm font-semibold text-gray-800 mb-3">
                        Informasi Admin Warehouse
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-1">
                          <label className="text-sm font-semibold text-gray-800">Pilih Warehouse:</label>
                          <select
                            value={warehouseId}
                            onChange={(e) => setWarehouseId(e.target.value)}
                            disabled={warehousesLoading}
                            className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 cursor-pointer"
                          >
                            <option value="">{warehousesLoading ? "Memuat warehouse..." : "Pilih Warehouse"}</option>
                            {warehouses.map((w) => (
                              <option key={w.id} value={w.id}>
                                {(w.name || "-").toString().toUpperCase()}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-sm font-semibold text-gray-800">Nama Admin Warehouse:</label>
                          <input
                            value={warehouseAdminFullName}
                            onChange={(e) => setWarehouseAdminFullName(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                            placeholder="Masukkan Nama Admin Warehouse"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-sm font-semibold text-gray-800">No. WhatsApp Admin:</label>
                          <input
                            value={warehouseAdminWaNumber}
                            onChange={(e) => setWarehouseAdminWaNumber(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                            placeholder="Masukkan No WhatsApp"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {isManagementRole && (
                    <div className="border border-gray-200 rounded-xl p-4 bg-gray-50">
                      <div className="text-sm font-semibold text-gray-800 mb-3">
                        Informasi Admin Management
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-1">
                          <label className="text-sm font-semibold text-gray-800">Nama Admin Management:</label>
                          <input
                            value={managementAdminFullName}
                            onChange={(e) => setManagementAdminFullName(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                            placeholder="Masukkan Nama Admin Management"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-sm font-semibold text-gray-800">No. WhatsApp Admin:</label>
                          <input
                            value={managementAdminWaNumber}
                            onChange={(e) => setManagementAdminWaNumber(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                            placeholder="Masukkan No WhatsApp"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {isTechnicianRole && (
                    <div className="border border-gray-200 rounded-xl p-4 bg-gray-50">
                      <div className="text-sm font-semibold text-gray-800 mb-3">
                        Informasi Teknisi
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-1">
                          <label className="text-sm font-semibold text-gray-800">Nama Teknisi:</label>
                          <input
                            value={technicianFullName}
                            onChange={(e) => setTechnicianFullName(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                            placeholder="Masukkan Nama Teknisi"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-sm font-semibold text-gray-800">No. WhatsApp Teknisi:</label>
                          <input
                            value={technicianWaNumber}
                            onChange={(e) => setTechnicianWaNumber(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                            placeholder="Masukkan No WhatsApp"
                          />
                        </div>
                      </div>
                    </div>
                  )}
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

                    if (isWarehouseRole && !warehouseId) {
                      alert("Pilih warehouse");
                      return;
                    }
                    if (isWarehouseRole && !warehouseAdminFullName.trim()) {
                      alert("Nama Admin Warehouse wajib diisi");
                      return;
                    }
                    if (isWarehouseRole && !warehouseAdminWaNumber.trim()) {
                      alert("No. WhatsApp Admin wajib diisi");
                      return;
                    }

                    if (isManagementRole && !managementAdminFullName.trim()) {
                      alert("Nama Admin Management wajib diisi");
                      return;
                    }
                    if (isManagementRole && !managementAdminWaNumber.trim()) {
                      alert("No. WhatsApp Admin wajib diisi");
                      return;
                    }

                    if (isTechnicianRole && !technicianFullName.trim()) {
                      alert("Nama Teknisi wajib diisi");
                      return;
                    }

                    // LOGIC GUARD: Cek Kuota Role (Jika Role Berubah)
                    if (roleId !== originalEditData?.roleId) {
                      const selectedRoleObj = roles.find((r) => r.id === roleId);
                      if (selectedRoleObj && selectedRoleObj.max_users > 0) {
                        if (Number(selectedRoleObj.user_count) >= selectedRoleObj.max_users) {
                          alert(`Gagal: Kuota untuk role ${selectedRoleObj.name} sudah penuh (Maks: ${selectedRoleObj.max_users} user).`);
                          return;
                        }
                      }
                    }
                    // cek apakah ada perubahan dibanding data awal
                    const changed =
                      !originalEditData ||
                      originalEditData.username !== username ||
                      originalEditData.fullName !== fullName ||
                      originalEditData.phone !== phone ||
                      originalEditData.email !== email ||
                      originalEditData.roleId !== roleId ||
                      originalEditData.warehouseId !== warehouseId ||
                      originalEditData.warehouseAdminFullName !== warehouseAdminFullName ||
                      originalEditData.warehouseAdminWaNumber !== warehouseAdminWaNumber ||
                      originalEditData.managementAdminFullName !== managementAdminFullName ||
                      originalEditData.managementAdminWaNumber !== managementAdminWaNumber ||
                      originalEditData.technicianFullName !== technicianFullName ||
                      originalEditData.technicianWaNumber !== technicianWaNumber ||
                      originalEditData.isActive !== isActive ||
                      !!password; // password diisi berarti perubahan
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

              <div className="border-t pt-4 mt-2">
                <div className="text-sm sm:text-[15px] md:text-[16px] font-semibold text-gray-800 mb-1">
                  Password
                </div>
                {viewLoading ? (
                  <div className="text-ms text-gray-600">
                    Memuat password...
                  </div>
                ) : (
                  <div className="text-sm font-mono break-all bg-gray-50 border rounded px-3 py-2 min-h-[3rem] flex items-center">
                    {viewPasswordMask || "(tidak tersedia)"}
                  </div>
                )}
                {viewDetailError && (
                  <div className="text-sm text-red-600 mt-1">
                    {viewDetailError}
                  </div>
                )}
                <div className="mt-1 text-[12px] text-gray-800">
                  Password disimpan secara aman dan tidak dapat ditampilkan!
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
              <p className="text-base font-semibold mb-2">Konfirmasi Hapus</p>
              <p className="text-sm text-gray-600 mb-4">
                Apakah Anda Yakin ingin Menghapus Data Ini? Data yang dihapus tidak dapat dikembalikan.
              </p>
              {deleteError && (
                <div className="mb-4 bg-red-50 text-red-600 text-sm p-3 rounded-lg border border-red-200">
                  {deleteError}
                </div>
              )}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Verifikasi Password Super Admin <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3">
                    <svg
                      className="w-5 h-5 text-gray-400"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                      />
                    </svg>
                  </span>
                  <input
                    type="password"
                    autoComplete="new-password"
                    name="deleteAuthPwd"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-300 rounded-lg text-gray-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    placeholder="Masukkan password admin..."
                  />
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button
                  onClick={() => {
                    setShowDeleteConfirm(false);
                    setSelectedUser(null);
                    setDeleteError(null);
                    setDeleteMessage(null);
                    setDeletePassword("");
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
                      if (!deletePassword) {
                        setDeleteError("Password verifikasi wajib diisi");
                        return;
                      }
                      setSubmitting(true);
                      setSubmitSuccess("Menghapus Data...");
                      const res = await fetch(
                        `/api/admin/user?id=${encodeURIComponent(
                          selectedUser.id
                        )}`,
                        {
                          method: "DELETE",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ password: deletePassword })
                        }
                      );
                      const json = await res.json().catch(() => ({}));
                      if (!res.ok || !json?.success)
                        throw new Error(json?.message || "Data Gagal di Hapus");
                      setSubmitSuccess("Data Berhasil di Hapus!");
                      setPage(1);
                      setReloadFlag((x) => x + 1);
                      setTimeout(() => {
                        setShowDeleteConfirm(false);
                        setSelectedUser(null);
                        setSubmitSuccess(null);
                        setDeletePassword("");
                      }, 1500);
                    } catch (e: any) {
                      setDeleteError(e?.message || "Data Gagal di Hapus");
                      setSubmitError(null); 
                      // If making request failed globally, we can setSubmitError, but deleteError renders in modal inline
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
                      if (editMode === "create") {
                        const pwErr = validateStrongPassword(password);
                        if (pwErr) {
                          setPasswordError(pwErr);
                          throw new Error(pwErr);
                        }
                      } else if (password) {
                        const pwErr = validateStrongPassword(password);
                        if (pwErr) {
                          setPasswordError(pwErr);
                          throw new Error(pwErr);
                        }
                      }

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
                            warehouse_id: isWarehouseRole ? warehouseId : undefined,
                            warehouse_admin_full_name: isWarehouseRole ? warehouseAdminFullName : undefined,
                            warehouse_admin_wa_number: isWarehouseRole ? warehouseAdminWaNumber : undefined,
                            management_admin_full_name: isManagementRole ? managementAdminFullName : undefined,
                            management_admin_wa_number: isManagementRole ? managementAdminWaNumber : undefined,
                            technician_full_name: isTechnicianRole ? technicianFullName : undefined,
                            technician_wa_number: isTechnicianRole ? technicianWaNumber : undefined,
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
                              warehouse_id: isWarehouseRole ? warehouseId : undefined,
                              warehouse_admin_full_name: isWarehouseRole ? warehouseAdminFullName : undefined,
                              warehouse_admin_wa_number: isWarehouseRole ? warehouseAdminWaNumber : undefined,
                              management_admin_full_name: isManagementRole ? managementAdminFullName : undefined,
                              management_admin_wa_number: isManagementRole ? managementAdminWaNumber : undefined,
                              technician_full_name: isTechnicianRole ? technicianFullName : undefined,
                              technician_wa_number: isTechnicianRole ? technicianWaNumber : undefined,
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
        {/* MODAL ATUR JUMLAH USER (BARU) */}
        {/* ========================================================= */}
        {showLimitModal && (
          <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50">
            <div className="bg-white w-full max-w-4xl mx-4 rounded-2xl shadow-xl text-gray-800 flex flex-col max-h-[90vh]">
              <div className="px-6 py-4 flex items-center justify-between border-b">
                <h2 className="text-xl font-bold text-gray-800">Atur Limit Jumlah User per Role</h2>
                <button onClick={() => setShowLimitModal(false)} className="text-gray-500 hover:text-red-600 text-xl font-bold p-2">✕</button>
              </div>

              <div className="p-6 overflow-y-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead className="bg-gray-100 text-gray-700 uppercase text-xs font-bold">
                    <tr>
                      <th className="px-4 py-3 border">No.</th>
                      <th className="px-4 py-3 border">Nama Role</th>
                      <th className="px-4 py-3 border">Kuota User (Limit)</th>
                      <th className="px-4 py-3 border text-center">Total Terdaftar</th>
                      <th className="px-4 py-3 border text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {limitData
                      .filter(r => r.name.toLowerCase() !== 'super admin') // Filter Super Admin
                      .map((r, idx) => {
                        return (
                          <tr key={r.id} className="hover:bg-gray-50 text-gray-800">
                            <td className="px-4 py-3 border font-semibold">{idx + 1}.</td>
                            <td className="px-4 py-3 border font-medium capitalize">{r.name}</td>
                            <td className="px-4 py-3 border">
                              <input
                                type="number"
                                value={r.max_users}
                                onChange={(e) => handleLimitInputChange(r.id, e.target.value)}
                                className="w-full px-2 py-1 border rounded focus:ring-2 focus:ring-blue-400 outline-none"
                                min="0"
                              />
                            </td>
                            <td className="px-4 py-3 border text-center">
                              <span className={`font-bold ${Number(r.user_count) >= r.max_users && r.max_users > 0 ? 'text-red-600' : 'text-blue-600'}`}>
                                {r.user_count || 0}
                              </span>
                            </td>
                            <td className="px-4 py-3 border text-center">
                              <button
                                onClick={() => clearRoleUsers(r.id, r.name)}
                                className="bg-red-100 text-red-600 px-3 py-1 rounded-md text-xs font-bold hover:bg-red-600 hover:text-white transition-colors"
                              >
                                Bersihkan User
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                  {/* ROW TAMBAHAN DI PALING BAWAH */}
                  <tfoot className="bg-gray-50 font-bold text-gray-800">
                    <tr>
                      <td colSpan={3} className="px-4 py-4 border text-right uppercase tracking-wider">
                        Jumlah Total User Terdaftar:
                      </td>
                      <td className="px-4 py-4 border text-center text-lg text-blue-700">
                        {limitData.reduce((acc, curr) => acc + Number(curr.user_count), 0)}
                      </td>
                      <td className="px-4 py-4 border text-center">
                        <button
                          onClick={() => setShowClearAllModal(true)}
                          className="bg-red-600 text-white px-4 py-2 rounded-lg text-xs font-black hover:bg-red-800 shadow-lg transition-all uppercase"
                        >
                          Bersihkan Semua
                        </button>
                      </td>
                    </tr>
                  </tfoot>
                </table>
                <p className="mt-4 text-xs text-gray-500 italic">* Masukkan angka 0 jika ingin kuota tidak terbatas (unlimited).</p>
              </div>

              <div className="px-6 py-4 bg-gray-50 flex justify-end gap-3 rounded-b-2xl">
                <button
                  onClick={() => setShowLimitModal(false)}
                  className="px-4 py-2 rounded-lg bg-gray-300 hover:bg-gray-400 text-gray-800 font-semibold"
                >
                  Batal
                </button>
                <button
                  onClick={saveAllLimits}
                  disabled={isSavingLimit}
                  className="px-6 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white font-bold disabled:bg-gray-400"
                >
                  {isSavingLimit ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </div>
          </div>
        )}

        {showClearAllModal && (
          <div className="fixed inset-0 z-[10001] flex items-center justify-center bg-black/70">
            <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-md text-gray-800 border-2 border-red-500">
              <h3 className="text-xl font-black text-red-600 mb-2 uppercase italic">Peringatan Keras!</h3>
              <p className="text-sm text-gray-600 mb-6">
                Anda akan menghapus <b>SELURUH</b> akun pengguna di semua role kecuali Super Admin.
                Tindakan ini tidak dapat dibatalkan. Silakan masukkan password Anda untuk konfirmasi:
              </p>

              <input
                type="password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-red-500 outline-none mb-4"
                placeholder="Masukkan Password Super Admin"
              />

              <div className="flex justify-end gap-3">
                <button
                  onClick={() => { setShowClearAllModal(false); setAdminPassword(""); }}
                  className="px-4 py-2 text-gray-500 font-bold hover:text-gray-800"
                >
                  Batal
                </button>
                <button
                  onClick={handleClearAllUsers}
                  disabled={isVerifying}
                  className="px-6 py-2 bg-red-600 text-white font-bold rounded-lg hover:bg-red-700 disabled:bg-gray-400"
                >
                  {isVerifying ? "Memproses..." : "YA, HAPUS SEMUA"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Konfirmasi Bersihkan User Per Role */}
        {showClearRoleModal && selectedRoleToClear && (
          <div className="fixed inset-0 z-[10001] flex items-center justify-center bg-black/70">
            <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-md text-gray-800 border-2 border-red-500">
              <h3 className="text-xl font-black text-red-600 mb-2 uppercase italic">⚠️ Peringatan Keras!</h3>
              <p className="text-sm text-gray-600 mb-6">
                Anda akan menghapus <b>SEMUA</b> akun pengguna dengan role <b className="text-red-600">{selectedRoleToClear.name}</b>.
                Tindakan ini tidak dapat dibatalkan. Silakan masukkan password Anda untuk konfirmasi:
              </p>

              <input
                type="password"
                value={rolePassword}
                onChange={(e) => setRolePassword(e.target.value)}
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-red-500 outline-none mb-4"
                placeholder="Masukkan Password Super Admin"
              />

              <div className="flex justify-end gap-3">
                <button
                  onClick={() => {
                    setShowClearRoleModal(false);
                    setSelectedRoleToClear(null);
                    setRolePassword("");
                  }}
                  className="px-4 py-2 text-gray-500 font-bold hover:text-gray-800"
                >
                  Batal
                </button>
                <button
                  onClick={handleClearRoleUsers}
                  disabled={isVerifying}
                  className="px-6 py-2 bg-red-600 text-white font-bold rounded-lg hover:bg-red-700 disabled:bg-gray-400"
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
