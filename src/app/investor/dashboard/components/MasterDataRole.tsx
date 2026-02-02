"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "../../../contexts/AuthContext";

const VIEW_ROLE_PERMISSION_ID = "6796282a-a3c5-4c7a-97b3-cc25c66208e9";
const EDIT_ROLE_PERMISSION_ID = "4717a498-fad5-4ab5-a3bc-628c233ccbc4";

export default function RolesPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [showAdd, setShowAdd] = useState(false);
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [roleName, setRoleName] = useState("");
  const [roleLevel, setRoleLevel] = useState("");
  const [rolesData, setRolesData] = useState<
    Array<{ id: string; name: string; level: number }>
  >([]);
  const [isListLoading, setIsListLoading] = useState(false);
  const [levelFilter, setLevelFilter] = useState<string>("");
  const [showEdit, setShowEdit] = useState(false);
  const [editDirty, setEditDirty] = useState(false);
  const [editId, setEditId] = useState<string>("");
  const [editName, setEditName] = useState("");
  const [editLevel, setEditLevel] = useState("");
  const [showEditCloseConfirm, setShowEditCloseConfirm] = useState(false);
  const [overlay, setOverlay] = useState<{
    visible: boolean;
    text: string;
    type: "loading" | "success" | "error";
  }>({ visible: false, text: "", type: "loading" });
  const [hasViewRolePermission, setHasViewRolePermission] =
    useState<boolean | null>(null);
  const [hasEditRolePermission, setHasEditRolePermission] =
    useState<boolean | null>(null);
  const [permissionLoading, setPermissionLoading] = useState(false);
  const [permissionError, setPermissionError] = useState(false);
  const [permissionRetryKey, setPermissionRetryKey] = useState(0);
  const [showContent, setShowContent] = useState(false);

  // Fetch roles from API
  const fetchRoles = async () => {
    try {
      setIsListLoading(true);
      const res = await fetch("/api/admin/roles", { cache: "no-store" });
      const json = await res.json();
      if (!json?.success)
        throw new Error(json?.message || "Gagal memuat data role");
      setRolesData(
        (json.data || []) as Array<{ id: string; name: string; level: number }>
      );
    } catch (e) {
      console.error(e);
    } finally {
      setIsListLoading(false);
    }
  };

  useEffect(() => {
    fetchRoles();
  }, []);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;

    const checkPermission = async () => {
      if (!user?.id) {
        if (!cancelled) {
          setHasViewRolePermission(false);
          setHasEditRolePermission(false);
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
            setHasViewRolePermission(false);
            setHasEditRolePermission(false);
          }
          return;
        }

        const viewRes = await fetch(
          `/api/admin/permissions?id=${VIEW_ROLE_PERMISSION_ID}`,
          { cache: "no-store" }
        );
        if (!viewRes.ok) throw new Error("Failed to load view permission");
        const viewJson = await viewRes.json().catch(() => null);
        const viewStates = viewJson?.data?.role_states || {};

        if (!cancelled) setHasViewRolePermission(!!viewStates[roleId]);

        const editRes = await fetch(
          `/api/admin/permissions?id=${EDIT_ROLE_PERMISSION_ID}`,
          { cache: "no-store" }
        );
        if (!editRes.ok) throw new Error("Failed to load edit permission");
        const editJson = await editRes.json().catch(() => null);
        const editStates = editJson?.data?.role_states || {};

        if (!cancelled) setHasEditRolePermission(!!editStates[roleId]);
      } catch {
        if (!cancelled) {
          setPermissionError(true);
          setHasViewRolePermission(null);
          setHasEditRolePermission(null);
        }
      } finally {
        if (!cancelled) setPermissionLoading(false);
      }
    };

    checkPermission();

    return () => {
      cancelled = true;
    };
  }, [authLoading, user, permissionRetryKey]);

  useEffect(() => {
    if (hasViewRolePermission) {
      setShowContent(false);
      const timer = setTimeout(() => {
        setShowContent(true);
      }, 1000);
      return () => clearTimeout(timer);
    }
    if (hasViewRolePermission === false) {
      setShowContent(false);
    }
  }, [hasViewRolePermission]);

  // Derived view: search + level filter + sort by highest level
  const filteredRoles = rolesData
    .filter((r) => r.name.toLowerCase().includes(searchTerm.toLowerCase()))
    .filter((r) =>
      levelFilter === "" ? true : r.level === Number(levelFilter)
    )
    .sort((a, b) => b.level - a.level);

  const getLevelLabel = (level: number) => {
    const labels: { [key: number]: string } = {
      5: "superadmin",
      4: "management",
      3: "SPV",
      2: "teknisi",
      1: "warehouse",
      0: "penjaga-outlet",
    };
    return labels[level] || "";
  };

  // Reset halaman saat filter/pencarian/page size berubah
  useEffect(() => {
    setCurrentPage(1);
  }, [entriesPerPage, searchTerm, levelFilter]);

  // Dirty state tracking for modal form
  useEffect(() => {
    const dirty = !!roleName || !!roleLevel;
    setIsDirty(dirty);
  }, [roleName, roleLevel]);

  // Persist flag for sidebar navigation guard (add or edit)
  useEffect(() => {
    if ((showAdd && isDirty) || (showEdit && editDirty))
      localStorage.setItem("adminRoleFormDirty", "true");
    else localStorage.removeItem("adminRoleFormDirty");
  }, [isDirty, showAdd, showEdit, editDirty]);

  // Warn on refresh/URL change when any form dirty
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (isDirty || (showEdit && editDirty)) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty, showEdit, editDirty]);

  const resetForm = () => {
    setRoleName("");
    setRoleLevel("");
    localStorage.removeItem("adminRoleFormDirty");
  };

  const requestClose = () => {
    if (!isDirty) {
      setShowAdd(false);
      resetForm();
      return;
    }
    setShowCloseConfirm(true);
  };

  const confirmClose = () => {
    resetForm();
    setShowAdd(false);
    setShowCloseConfirm(false);
  };

  const cancelClose = () => setShowCloseConfirm(false);

  // Edit modal helpers
  useEffect(() => {
    const dirty = !!editName || !!editLevel;
    setEditDirty(dirty);
  }, [editName, editLevel]);

  const openEdit = (r: { id: string; name: string; level: number }) => {
    setEditId(r.id);
    setEditName(r.name);
    setEditLevel(String(r.level));
    setShowEdit(true);
  };

  const resetEdit = () => {
    setEditId("");
    setEditName("");
    setEditLevel("");
  };

  const requestEditClose = () => {
    if (!editDirty) {
      setShowEdit(false);
      resetEdit();
      return;
    }
    setShowEditCloseConfirm(true);
  };

  const confirmEditClose = () => {
    resetEdit();
    setShowEdit(false);
    setShowEditCloseConfirm(false);
  };

  const cancelEditClose = () => setShowEditCloseConfirm(false);

  if (permissionError) {
    return (
      <div className="min-h-screen bg-gray-100 p-6">
        <div className="max-w-7xl mx-auto">
          <div className="bg-white rounded-lg shadow-sm p-8 mt-10 text-center">
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-800 mb-4">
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
    hasViewRolePermission === null ||
    (hasViewRolePermission === true && !showContent)
  ) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <span className="font-semibold text-md sm:text-lg text-gray-600">
          Memuat...
        </span>
      </div>
    );
  }

  if (hasViewRolePermission === false) {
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
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">Roles</h1>
        </div>

        {/* Action Buttons */}
        <div className="bg-white rounded-lg shadow-sm p-4 mb-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex gap-2">
                <button className="btn-neo btn-purple px-3 py-2 rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-purple-300 cursor-pointer">
                  Copy
                </button>
                <button className="btn-neo btn-purple px-3 py-2 rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-purple-300 cursor-pointer">
                  CSV
                </button>
                <button className="btn-neo btn-purple px-3 py-2 rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-purple-300 cursor-pointer">
                  Excel
                </button>
                <button className="btn-neo btn-purple px-3 py-2 rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-purple-300 cursor-pointer">
                  PDF
                </button>
                <button className="btn-neo btn-purple px-3 py-2 rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-purple-300 cursor-pointer">
                  Print
                </button>
              </div>
            </div>

            <div className="flex items-center gap-4">
              {hasEditRolePermission !== false && (
                <button
                  onClick={() => setShowAdd(true)}
                  className="btn-neo btn-teal px-4 py-2 rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-300 cursor-pointer"
                >
                  Tambah Role
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Filters Buttons */}
        <div className="bg-white rounded-lg shadow-sm p-4 mb-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {/* Search Data */}
              <div className="flex items-center gap-2">
                <label className="text-sm font-semibold text-gray-700">
                  Search:
                </label>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="px-3 py-1.5 border border-gray-300 rounded-lg text-gray-700 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                  placeholder="Search..."
                />
              </div>
            </div>

            {/* Filter Level */}
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-gray-700">
                Filter Level:
              </span>
              <select
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-purple-500 cursor-pointer"
              >
                <option className="cursor-pointer" value="">
                  Semua
                </option>
                {Array.from({ length: 12 }, (_, i) => i - 5).map((lv) => (
                  <option key={lv} value={lv}>
                    {lv}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className=" flex flex-row items-center justify-between p-4 border-b border-gray-200">
            {/* Entire Page */}
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-gray-700">Show</span>
              <select
                value={entriesPerPage}
                onChange={(e) => {
                  setEntriesPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="px-3 py-2 border border-gray-300 rounded text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-purple-500 cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <span className="text-sm font-semibold text-gray-700">
                entries
              </span>
            </div>
          </div>

          {/* Tabel Tampilan Role */}
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    No.
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    Nama
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    Level
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {isListLoading ? (
                  <tr className="bg-white">
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">
                      -
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">
                      Memuat...
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">
                      Memuat...
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm">
                      {hasEditRolePermission !== false && (
                      <div className="flex gap-2">
                        {/* Update Data (disabled while loading) */}
                        <button
                          disabled
                          className="w-8 h-8 bg-blue-400 text-white rounded flex items-center justify-center opacity-50 cursor-not-allowed"
                          title="Update Data"
                        >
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
                              d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                            />
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                            />
                          </svg>
                        </button>

                        {/* Hapus Data (disabled while loading) */}
                        <button
                          disabled
                          className="w-8 h-8 bg-red-400 text-white rounded flex items-center justify-center opacity-50 cursor-not-allowed"
                          title="Hapus Data"
                        >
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
                              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                            />
                          </svg>
                        </button>
                      </div>
                      )}
                    </td>
                  </tr>
                ) : (
                  (() => {
                    const total = filteredRoles.length;
                    const start = (currentPage - 1) * entriesPerPage;
                    const end = Math.min(start + entriesPerPage, total);
                    const pageRoles = filteredRoles.slice(start, end);
                    return pageRoles.map((role, index) => (
                      <tr
                        key={role.id}
                        className={index % 2 === 0 ? "bg-white" : "bg-gray-50"}
                      >
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">
                          {start + index + 1}.
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">
                          {role.name}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">
                          {role.level}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm">
                          {hasEditRolePermission !== false && (
                          <div className="flex gap-2">
                            {/* Update Data */}
                            <button
                              onClick={() => openEdit(role)}
                              className="w-8 h-8 bg-blue-600 hover:bg-blue-700 text-white rounded flex items-center justify-center transition-colors cursor-pointer"
                              title="Update Data"
                            >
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
                                  d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                                />
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                                />
                              </svg>
                            </button>

                            {/* Hapus Data */}
                            <button
                              onClick={async () => {
                                if (role.level === 5) return; // extra guard

                                const ok = confirm(
                                  "Apakah Anda Yakin Ingin Menghapus Roles ini?"
                                );
                                if (!ok) return;
                                try {
                                  setOverlay({
                                    visible: true,
                                    text: "Menghapus Role...",
                                    type: "loading",
                                  });
                                  const res = await fetch(
                                    `/api/admin/roles?id=${role.id}`,
                                    { method: "DELETE" }
                                  );
                                  const json = await res.json();
                                  if (!json?.success)
                                    throw new Error(
                                      json?.message || "Gagal menghapus role"
                                    );
                                  await fetchRoles();
                                  setOverlay({
                                    visible: true,
                                    text: "Berhasil menghapus role",
                                    type: "success",
                                  });
                                } catch (e: any) {
                                  setOverlay({
                                    visible: true,
                                    text: e?.message || "Gagal menghapus role",
                                    type: "error",
                                  });
                                } finally {
                                  setTimeout(
                                    () =>
                                      setOverlay({
                                        visible: false,
                                        text: "",
                                        type: "loading",
                                      }),
                                    1000
                                  );
                                }
                              }}
                              className={`w-8 h-8 text-white rounded flex items-center justify-center transition-colors
                                ${role.level === 5
                                  ? "bg-gray-400 cursor-not-allowed opacity-60"
                                  : "bg-red-600 hover:bg-red-700 cursor-pointer"
                                }`}
                              title={
                                role.level === 5
                                  ? "Super Admin tidak dapat dihapus"
                                  : "Hapus Data"
                              }                            >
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
                                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                />
                              </svg>
                            </button>
                          </div>
                          )}
                        </td>
                      </tr>
                    ));
                  })()
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {(() => {
            const total = filteredRoles.length;
            const pageCount = Math.max(
              1,
              Math.ceil(total / entriesPerPage) || 1
            );
            const startNum =
              total === 0 ? 0 : (currentPage - 1) * entriesPerPage + 1;
            const endNum = Math.min(currentPage * entriesPerPage, total);
            const pages = Array.from({ length: pageCount }, (_, i) => i + 1);
            return (
              <div className="px-4 py-3 border-t border-gray-200 flex items-center justify-between">
                <div className="text-sm text-gray-700">
                  Showing{" "}
                  <span className="font-semibold">
                    {total === 0 ? 0 : startNum}
                  </span>{" "}
                  to <span className="font-semibold">{endNum}</span> of{" "}
                  <span className="font-semibold">{total}</span> entries
                </div>
                <div className="flex gap-2 items-center">
                  <button
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className={`px-3 py-1 text-sm rounded cursor-pointer font-semibold ${
                      currentPage === 1
                        ? "text-gray-700 bg-gray-200 cursor-not-allowed"
                        : "text-gray-700 bg-white border border-gray-300 hover:bg-gray-400"
                    }`}
                  >
                    Previous
                  </button>
                  <div className="flex gap-1">
                    {pages.map((p) => (
                      <button
                        key={p}
                        onClick={() => setCurrentPage(p)}
                        className={`px-3 py-1 text-sm rounded cursor-pointer font-semibold ${
                          p === currentPage
                            ? "text-white bg-blue-600 hover:bg-blue-700"
                            : "text-gray-700 bg-white border border-gray-300 hover:bg-gray-50"
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() =>
                      setCurrentPage((p) => Math.min(pageCount, p + 1))
                    }
                    disabled={currentPage === pageCount}
                    className={`px-3 py-1 text-sm rounded cursor-pointer font-semibold ${
                      currentPage === pageCount
                        ? "text-gray-700 bg-gray-200 cursor-not-allowed"
                        : "text-gray-700 bg-white border border-gray-300 hover:bg-gray-400"
                    }`}
                  >
                    Next
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Tambah Role Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50">
          <div className="bg-white w-full max-w-3xl mx-4 rounded-2xl shadow-xl text-gray-800 flex flex-col">
            <div className="px-6 py-4 flex items-center justify-between">
              <h2 className="text-xl font-semibold">Tambah Role Baru</h2>
              <button
                onClick={requestClose}
                className="text-gray-600 hover:text-red-600 font-semibold px-2 py-1 rounded cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-sm font-semibold text-gray-800">
                    Nama:
                  </label>
                  <input
                    value={roleName}
                    onChange={(e) => setRoleName(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 cursor-pointer"
                    placeholder="Masukkan Nama"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-semibold text-gray-800">
                    Level
                  </label>
                  <input
                    value={roleLevel}
                    onChange={(e) => {
                      const v = e.target.value.replace(/[^0-9]/g, "");
                      setRoleLevel(v);
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800 cursor-pointer"
                    placeholder="Masukkan Level"
                  />
                </div>
              </div>
            </div>
            <div className="px-6 py-4 flex items-center justify-end gap-2 bg-gray-50 rounded-b-2xl">
              <button
                onClick={requestClose}
                className="px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white cursor-pointer"
              >
                Batal
              </button>

              {/* Simpan Data */}
              <button
                onClick={async () => {
                  if (!roleName) {
                    alert("Nama tidak boleh kosong.");
                    return;
                  }
                  if (!roleLevel) {
                    alert("Level wajib diisi angka.");
                    return;
                  }
                  try {
                    setOverlay({
                      visible: true,
                      text: "Membuat Role Baru...",
                      type: "loading",
                    });
                    const res = await fetch("/api/admin/roles", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        name: roleName.trim(),
                        level: Number(roleLevel),
                      }),
                    });
                    const json = await res.json();
                    if (!json?.success)
                      throw new Error(json?.message || "Gagal membuat role");
                    setOverlay({
                      visible: true,
                      text: "Role berhasil dibuat",
                      type: "success",
                    });
                    setShowAdd(false);
                    resetForm();
                    await fetchRoles();
                  } catch (e: any) {
                    setOverlay({
                      visible: true,
                      text: e?.message || "Gagal membuat role",
                      type: "error",
                    });
                  } finally {
                    setTimeout(
                      () =>
                        setOverlay({
                          visible: false,
                          text: "",
                          type: "loading",
                        }),
                      1000
                    );
                  }
                }}
                className="px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white cursor-pointer"
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Role Modal */}
      {showEdit && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50">
          <div className="bg-white w-full max-w-3xl mx-4 rounded-2xl shadow-xl text-gray-800 flex flex-col">
            <div className="px-6 py-4 flex items-center justify-between">
              <h2 className="text-xl font-semibold">Update Role</h2>
              <button
                onClick={requestEditClose}
                className="text-gray-600 hover:text-red-600 font-semibold px-2 py-1 rounded cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-sm font-semibold text-gray-800">
                    Nama:
                  </label>
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3 py-2 border b-rder-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                    placeholder="Masukkan Nama"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-semibold text-gray-800">
                    Level:
                  </label>
                  <input
                    value={editLevel}
                    onChange={(e) => {
                      const v = e.target.value.replace(/[^0-9]/g, "");
                      setEditLevel(v);
                    }}
                    className="w-full px-3 py-2 border b0rder-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-800"
                    placeholder="Masukkan Level"
                  />
                </div>
              </div>
            </div>
            <div className="px-6 py-4 flex items-center justify-end gap-2 bg-gray-50 rounded-b-2xl">
              <button
                onClick={requestEditClose}
                className="px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={async () => {
                  if (!editId) return;
                  if (!editName) {
                    alert("Nama tidak boleh kosong.");
                    return;
                  }
                  if (!editLevel) {
                    alert("Level wajib diisi angka.");
                    return;
                  }
                  const ok = confirm(
                    "Apakah Anda Yakin ingin Mengupdate Data Ini? (Perubahan akan berlaku untuk seterusnya setelah di Simpan)"
                  );
                  if (!ok) return;
                  try {
                    setOverlay({
                      visible: true,
                      text: "Mengupdate Role...",
                      type: "loading",
                    });
                    const res = await fetch("/api/admin/roles", {
                      method: "PUT",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        id: editId,
                        name: editName.trim(),
                        level: Number(editLevel),
                      }),
                    });
                    const json = await res.json();
                    if (!json?.success)
                      throw new Error(json?.message || "Gagal update role");
                    setOverlay({
                      visible: true,
                      text: "Role berhasil diupdate",
                      type: "success",
                    });
                    setShowEdit(false);
                    resetEdit();
                    await fetchRoles();
                  } catch (e: any) {
                    setOverlay({
                      visible: true,
                      text: e?.message || "Gagal update role",
                      type: "error",
                    });
                  } finally {
                    setTimeout(
                      () =>
                        setOverlay({
                          visible: false,
                          text: "",
                          type: "loading",
                        }),
                      1000
                    );
                  }
                }}
                className="px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white cursor-pointer"
              >
                Simpan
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

      {showEditCloseConfirm && (
        <div className="fixed inset-0 z-[10001] flex items-center justify-center bg-black/60">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md text-gray-800">
            <p className="text-base">
              Apakah Anda Yakin Ingin Membatalkan Update dari Data ini?
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={cancelEditClose}
                className="px-4 py-2 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-800"
              >
                Batal
              </button>
              <button
                onClick={confirmEditClose}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white"
              >
                Ya
              </button>
            </div>
          </div>
        </div>
      )}

      {overlay.visible && (
        <div className="fixed inset-0 z-[10002] flex items-center justify-center bg-black/50">
          <div
            className={`px-6 py-4 rounded-xl shadow-xl ${
              overlay.type === "loading"
                ? "bg-white text-gray-800"
                : overlay.type === "success"
                ? "bg-green-600 text-white"
                : "bg-red-600 text-white"
            }`}
          >
            <p className="text-base font-medium">{overlay.text}</p>
          </div>
        </div>
      )}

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
    </div>
  );
}
