"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "../../../contexts/AuthContext";

const VIEW_TENANT_PERMISSION_ID = "96726a35-7e90-41c7-93e5-512f1f13c472";
const EDIT_TENANT_PERMISSION_ID = "a72b9e38-d9a6-4594-abae-9db244d83954";

type User = {
  id: string;
  username: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  role_name?: string | null;
  is_active: boolean;
  created_at: string;
};

export default function TenantPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [confirmModal, setConfirmModal] = useState<{
    show: boolean;
    userId: string | null;
    userName: string;
    isActive: boolean;
  }>({
    show: false,
    userId: null,
    userName: "",
    isActive: false,
  });
  const [loadingOverlay, setLoadingOverlay] = useState<{
    show: boolean;
    message: string;
  }>({
    show: false,
    message: "",
  });
  const [successOverlay, setSuccessOverlay] = useState<{
    show: boolean;
    message: string;
  }>({
    show: false,
    message: "",
  });
  const [hasViewTenantPermission, setHasViewTenantPermission] =
    useState<boolean | null>(null);
  const [hasEditTenantPermission, setHasEditTenantPermission] =
    useState<boolean | null>(null);
  const [permissionLoading, setPermissionLoading] = useState(false);
  const [permissionError, setPermissionError] = useState(false);
  const [permissionRetryKey, setPermissionRetryKey] = useState(0);
  const [showContent, setShowContent] = useState(false);

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: currentPage.toString(),
        pageSize: entriesPerPage.toString(),
        ...(searchTerm && { search: searchTerm }),
      });

      const response = await fetch(`/api/admin/user?${params}`);
      const result = await response.json();

      if (result.success) {
        setUsers(result.data || []);
        setTotal(result.total || 0);
      } else {
        console.error("Failed to fetch users:", result.message);
      }
    } catch (error) {
      console.error("Error fetching users:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [currentPage, entriesPerPage, searchTerm]);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;

    const checkPermission = async () => {
      if (!user?.id) {
        if (!cancelled) {
          setHasViewTenantPermission(false);
          setHasEditTenantPermission(false);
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
            setHasViewTenantPermission(false);
            setHasEditTenantPermission(false);
          }
          return;
        }

        const viewRes = await fetch(
          `/api/admin/permissions?id=${VIEW_TENANT_PERMISSION_ID}`,
          { cache: "no-store" }
        );
        if (!viewRes.ok) throw new Error("Failed to load view permission");
        const viewJson = await viewRes.json().catch(() => null);
        const viewStates = viewJson?.data?.role_states || {};

        if (!cancelled) setHasViewTenantPermission(!!viewStates[roleId]);

        const editRes = await fetch(
          `/api/admin/permissions?id=${EDIT_TENANT_PERMISSION_ID}`,
          { cache: "no-store" }
        );
        if (!editRes.ok) throw new Error("Failed to load edit permission");
        const editJson = await editRes.json().catch(() => null);
        const editStates = editJson?.data?.role_states || {};

        if (!cancelled) setHasEditTenantPermission(!!editStates[roleId]);
      } catch {
        if (!cancelled) {
          setPermissionError(true);
          setHasViewTenantPermission(null);
          setHasEditTenantPermission(null);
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
    if (hasViewTenantPermission) {
      setShowContent(false);
      const timer = setTimeout(() => {
        setShowContent(true);
      }, 1000);
      return () => clearTimeout(timer);
    }
    if (hasViewTenantPermission === false) {
      setShowContent(false);
    }
  }, [hasViewTenantPermission]);

  const formatDate = (dateString: string) => {
    if (!dateString) return "-";
    const date = new Date(dateString);
    const day = date.getDate().toString().padStart(2, "0");
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  };

  const handleToggleStatus = (user: User) => {
    setConfirmModal({
      show: true,
      userId: user.id,
      userName: user.full_name || user.username,
      isActive: user.is_active,
    });
  };

  const handleConfirmToggle = async () => {
    if (!confirmModal.userId) return;

    setConfirmModal({ ...confirmModal, show: false });
    setLoadingOverlay({
      show: true,
      message: confirmModal.isActive
        ? "Menonaktifkan User"
        : "Mengaktifkan User",
    });

    try {
      const response = await fetch(
        `/api/admin/user?id=${confirmModal.userId}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            is_active: !confirmModal.isActive,
          }),
        }
      );

      const result = await response.json();

      if (result.success) {
        setLoadingOverlay({ show: false, message: "" });
        setSuccessOverlay({
          show: true,
          message: confirmModal.isActive
            ? "Berhasil Menonaktifkan User"
            : "Berhasil Mengaktifkan User",
        });

        setTimeout(() => {
          setSuccessOverlay({ show: false, message: "" });
          fetchUsers();
        }, 2000);
      } else {
        setLoadingOverlay({ show: false, message: "" });
        alert(result.message || "Gagal mengubah status user");
      }
    } catch (error) {
      setLoadingOverlay({ show: false, message: "" });
      console.error("Error updating user status:", error);
      alert("Terjadi kesalahan saat mengubah status user");
    }
  };

  const totalPages = Math.ceil(total / entriesPerPage);
  const startEntry = total === 0 ? 0 : (currentPage - 1) * entriesPerPage + 1;
  const endEntry = Math.min(currentPage * entriesPerPage, total);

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
    hasViewTenantPermission === null ||
    (hasViewTenantPermission === true && !showContent)
  ) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <span className="font-semibold text-md sm:text-lg text-gray-600">
          Memuat...
        </span>
      </div>
    );
  }

  if (hasViewTenantPermission === false) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-3 sm:p-6">
        <div className="max-w-7xl mx-auto">
          <div className="bg-white rounded-lg shadow-sm p-8 mt-10 text-center">
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-800 mb-4">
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
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-800 mb-2">
              Tenant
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
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-4 mb-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-gray-800">
                    Show
                  </span>
                  <select
                    value={entriesPerPage}
                    onChange={(e) => {
                      setEntriesPerPage(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="px-2 py-1 border border-gray-300 rounded text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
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
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <label className="text-sm font-semibold text-gray-800">
                    Search:
                  </label>
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Search..."
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="bg-white rounded-lg shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border border-gray-300">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs text-white font-semibold uppercase tracking-wider cursor-pointer bg-blue-500 hover:bg-blue-600">
                      <div className="flex items-center text-center gap-1">
                        No.
                      </div>
                    </th>
                    <th className="px-4 py-3 text-left text-xs text-white font-semibold uppercase tracking-wider cursor-pointer bg-blue-500 hover:bg-blue-600">
                      <div className="flex items-center gap-1">Username</div>
                    </th>
                    <th className="px-4 py-3 text-left text-xs text-white font-semibold uppercase tracking-wider cursor-pointer bg-blue-500 hover:bg-blue-600">
                      <div className="flex items-center gap-1">Nama</div>
                    </th>
                    <th className="px-4 py-3 text-left text-xs text-white font-semibold uppercase tracking-wider cursor-pointer bg-blue-500 hover:bg-blue-600">
                      <div className="flex items-center gap-1">Email</div>
                    </th>
                    <th className="px-4 py-3 text-left text-xs text-white font-semibold uppercase tracking-wider cursor-pointer bg-blue-500 hover:bg-blue-600">
                      <div className="flex items-center gap-1">No. Telepon</div>
                    </th>
                    <th className="px-4 py-3 text-left text-xs text-white font-semibold uppercase tracking-wider cursor-pointer bg-blue-500 hover:bg-blue-600">
                      <div className="flex items-center gap-1">Dibuat</div>
                    </th>
                    <th className="px-4 py-3 text-left text-xs text-white font-semibold uppercase tracking-wider cursor-pointer bg-blue-500 hover:bg-blue-600">
                      <div className="flex items-center gap-1">Status</div>
                    </th>
                    <th className="px-4 py-3 text-left text-xs text-white font-semibold uppercase tracking-wider cursor-pointer bg-blue-500 hover:bg-blue-600">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {isLoading ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-6 text-center text-sm text-gray-500"
                      >
                        Memuat data...
                      </td>
                    </tr>
                  ) : users.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-6 text-center text-sm text-gray-500"
                      >
                        Tidak ada data
                      </td>
                    </tr>
                  ) : (
                    users.map((user, index) => (
                      <tr
                        key={user.id}
                        className={index % 2 === 0 ? "bg-white" : "bg-gray-50"}
                      >
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">
                          {startEntry + index}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">
                          {user.username}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">
                          {user.full_name || "-"}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">
                          {user.email || "-"}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">
                          {user.phone || "-"}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-700">
                          {formatDate(user.created_at)}
                        </td>
                        <td className="text-center px-4 py-3 whitespace-nowrap text-sm">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${
                              user.is_active
                                ? "bg-green-100 text-green-800"
                                : "bg-red-100 text-red-800"
                            }`}
                          >
                            {user.is_active ? "Aktif" : "Nonaktif"}
                          </span>
                        </td>
                        <td className="text-center px-4 py-3 whitespace-nowrap text-sm">
                          {user.role_name?.toLowerCase() === "super admin" ? (
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-orange-100 text-orange-700 cursor-not-allowed">
                              Admin
                            </span>
                          ) : hasEditTenantPermission !== false ? (
                            <button
                              onClick={() => handleToggleStatus(user)}
                              className={`px-3 py-1 rounded text-xs font-semibold transition-colors ${
                                user.is_active
                                  ? "bg-red-500 hover:bg-red-600 text-white"
                                  : "bg-green-500 hover:bg-green-600 text-white"
                              } cursor-pointer`}
                            >
                              {user.is_active ? "Nonaktifkan" : "Aktifkan"}
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="px-4 py-3 border-t border-gray-200 flex items-center justify-between">
              <div className="text-sm text-gray-700">
                Showing {startEntry} to {endEntry} of {total} entries
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() =>
                    setCurrentPage((prev) => Math.max(1, prev - 1))
                  }
                  disabled={currentPage === 1 || isLoading}
                  className={`px-3 py-1 text-sm rounded ${
                    currentPage === 1 || isLoading
                      ? "text-gray-400 bg-gray-100 cursor-not-allowed"
                      : "text-gray-700 bg-white border border-gray-300 hover:bg-gray-50"
                  }`}
                >
                  Previous
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter((page) => {
                    if (totalPages <= 7) return true;
                    if (page === 1 || page === totalPages) return true;
                    if (Math.abs(page - currentPage) <= 1) return true;
                    return false;
                  })
                  .map((page, index, array) => {
                    if (index > 0 && array[index - 1] !== page - 1) {
                      return (
                        <React.Fragment key={`ellipsis-${page}`}>
                          <span className="px-3 py-1 text-sm text-gray-400">
                            ...
                          </span>
                          <button
                            onClick={() => setCurrentPage(page)}
                            className={`px-3 py-1 text-sm rounded ${
                              currentPage === page
                                ? "text-white bg-purple-600"
                                : "text-gray-700 bg-white border border-gray-300 hover:bg-gray-50"
                            }`}
                          >
                            {page}
                          </button>
                        </React.Fragment>
                      );
                    }
                    return (
                      <button
                        key={page}
                        onClick={() => setCurrentPage(page)}
                        className={`px-3 py-1 text-sm rounded ${
                          currentPage === page
                            ? "text-white bg-purple-600"
                            : "text-gray-700 bg-white border border-gray-300 hover:bg-gray-50"
                        }`}
                      >
                        {page}
                      </button>
                    );
                  })}
                <button
                  onClick={() =>
                    setCurrentPage((prev) => Math.min(totalPages, prev + 1))
                  }
                  disabled={currentPage === totalPages || isLoading}
                  className={`px-3 py-1 text-sm rounded ${
                    currentPage === totalPages || isLoading
                      ? "text-gray-400 bg-gray-100 cursor-not-allowed"
                      : "text-gray-700 bg-white border border-gray-300 hover:bg-gray-50"
                  }`}
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmModal.show && (
        <div className="fixed inset-0 bg-black/50 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">
              Konfirmasi
            </h3>
            <p className="text-sm text-gray-600 mb-6">
              {confirmModal.isActive
                ? "Apakah Anda Yakin ingin Menonaktifkan Akun ini?"
                : "Apakah Anda Yakin ingin Mengaktifkan Akun ini?"}
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() =>
                  setConfirmModal({ ...confirmModal, show: false })
                }
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded hover:bg-gray-200 transition-colors"
              >
                Batal
              </button>
              <button
                onClick={handleConfirmToggle}
                className={`px-4 py-2 text-sm font-medium text-white rounded transition-colors ${
                  confirmModal.isActive
                    ? "bg-red-500 hover:bg-red-600"
                    : "bg-green-500 hover:bg-green-600"
                }`}
              >
                Ya
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Loading Overlay */}
      {loadingOverlay.show && (
        <div className="fixed inset-0 bg-black/50 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
            <p className="text-sm font-medium text-gray-800">
              {loadingOverlay.message}
            </p>
          </div>
        </div>
      )}

      {/* Success Overlay */}
      {successOverlay.show && (
        <div className="fixed inset-0 bg-black/50 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4 text-center">
            <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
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
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>
            <p className="text-sm font-medium text-gray-800">
              {successOverlay.message}
            </p>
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
    </>
  );
}
