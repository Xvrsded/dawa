"use client";

import React, { useEffect, useState } from "react";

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
    password?: string;
    passwordError?: string;
  }>({
    show: false,
    userId: null,
    userName: "",
    isActive: false,
    password: "",
    passwordError: "",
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

    if (!confirmModal.password) {
      setConfirmModal({ ...confirmModal, passwordError: "Password verifikasi wajib diisi!" });
      return;
    }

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
            adminPassword: confirmModal.password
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
        setConfirmModal((prev) => ({ ...prev, show: true, passwordError: result.message || "Gagal mengubah status user" }));
      }
    } catch (error) {
      setLoadingOverlay({ show: false, message: "" });
      console.error("Error updating user status:", error);
      setConfirmModal((prev) => ({ ...prev, show: true, passwordError: "Terjadi kesalahan saat mengubah status user" }));
    }
  };

  const totalPages = Math.ceil(total / entriesPerPage);
  const startEntry = total === 0 ? 0 : (currentPage - 1) * entriesPerPage + 1;
  const endEntry = Math.min(currentPage * entriesPerPage, total);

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
                          ) : (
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
                          )}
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
              Konfirmasi {confirmModal.isActive ? "Nonaktifkan" : "Aktifkan"} Akun
            </h3>
            <p className="text-sm text-gray-600 mb-4">
              {confirmModal.isActive
                ? "Apakah Anda Yakin ingin Menonaktifkan Akun ini?"
                : "Apakah Anda Yakin ingin Mengaktifkan Akun ini?"}
            </p>
            {confirmModal.passwordError && (
              <div className="mb-4 bg-red-50 text-red-600 text-sm p-3 rounded-lg border border-red-200">
                {confirmModal.passwordError}
              </div>
            )}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Verifikasi Password Super Admin <span className="text-red-500">*</span>
              </label>
              <input
                type="password"
                autoComplete="new-password"
                value={confirmModal.password || ""}
                onChange={(e) => setConfirmModal({ ...confirmModal, password: e.target.value, passwordError: "" })}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Masukkan password..."
              />
            </div>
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
