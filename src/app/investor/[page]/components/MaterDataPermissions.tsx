"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../../../contexts/AuthContext";

const VIEW_PERMISSION_ID = "7ce1d43f-5286-445b-924b-f0b7e357629e";
const EDIT_PERMISSION_ID = "ab327c39-7e46-44fb-9d5a-0fae53094c5e";

type RoleRow = {
  id: string;
  name: string;
  level: number | null;
};

type RoleStateMap = Record<string, boolean>;

type PermissionRow = {
  id: string;
  name: string;
  description: string | null;
  role_states: RoleStateMap;
};

function compareRoleStates(a: RoleStateMap, b: RoleStateMap): boolean {
  const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  for (const key of keys) {
    if (!!a?.[key] !== !!b?.[key]) return false;
  }
  return true;
}

export default function PermissionsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [permissionRows, setPermissionRows] = useState<PermissionRow[]>([]);
  const [initialSnapshot, setInitialSnapshot] = useState<
    Record<string, RoleStateMap>
  >({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [hasViewPermission, setHasViewPermission] = useState<boolean | null>(
    null
  );
  const [hasEditPermission, setHasEditPermission] = useState<boolean | null>(
    null
  );
  const [permissionLoading, setPermissionLoading] = useState(false);
  const [permissionError, setPermissionError] = useState(false);
  const [permissionRetryKey, setPermissionRetryKey] = useState(0);
  const [showContent, setShowContent] = useState(false);
  const superAdminRoleIds = useMemo(
    () =>
      roles
        .filter((role) => role.name?.toLowerCase().trim() === "super admin")
        .map((role) => role.id),
    [roles]
  );

  useEffect(() => {
    if (!superAdminRoleIds.length) return;
    setPermissionRows((prev) =>
      prev.map((permission) => {
        const nextStates = { ...permission.role_states };
        let changed = false;
        superAdminRoleIds.forEach((roleId) => {
          if (!nextStates[roleId]) {
            nextStates[roleId] = true;
            changed = true;
          }
        });
        return changed
          ? { ...permission, role_states: nextStates }
          : permission;
      })
    );
  }, [superAdminRoleIds]);

  const loadData = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const [rolesRes, permissionsRes] = await Promise.all([
        fetch("/api/admin/roles", { signal }),
        fetch("/api/admin/permissions", { signal }),
      ]);

      if (!rolesRes.ok) throw new Error("Gagal memuat data role");
      if (!permissionsRes.ok) throw new Error("Gagal memuat data permission");

      const rolesJson = await rolesRes.json();
      const permissionsJson = await permissionsRes.json();

      const sortedRoles: RoleRow[] = (rolesJson.data ?? [])
        .map((role: any) => ({
          id: role.id,
          name: role.name,
          level: role.level ?? null,
        }))
        .sort((a: RoleRow, b: RoleRow) => (b.level ?? 0) - (a.level ?? 0));

      const superAdmins = sortedRoles
        .filter((role) => role.name?.toLowerCase().trim() === "super admin")
        .map((role) => role.id);

      const normalizedPermissions: PermissionRow[] = (
        permissionsJson.data ?? []
      ).map((permission: any) => {
        const state: RoleStateMap = { ...(permission.role_states ?? {}) };
        superAdmins.forEach((roleId) => {
          state[roleId] = true;
        });
        return {
          id: permission.id,
          name: permission.name,
          description: permission.description,
          role_states: state,
        };
      });

      const snapshot = normalizedPermissions.reduce<
        Record<string, RoleStateMap>
      >((acc, permission) => {
        acc[permission.id] = { ...permission.role_states };
        return acc;
      }, {});

      setRoles(sortedRoles);
      setPermissionRows(normalizedPermissions);
      setInitialSnapshot(snapshot);
    } catch (error: any) {
      if (error?.name === "AbortError") return;
      setErrorMessage(error?.message ?? "Terjadi kesalahan");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;

    const checkPermission = async () => {
      if (!user?.id) {
        if (!cancelled) {
          setHasViewPermission(false);
          setHasEditPermission(false);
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
            setHasViewPermission(false);
            setHasEditPermission(false);
          }
          return;
        }

        const permRes = await fetch(
          `/api/admin/permissions?id=${VIEW_PERMISSION_ID}`,
          { cache: "no-store" }
        );
        if (!permRes.ok) throw new Error("Failed to load view permission");
        const permJson = await permRes.json().catch(() => null);
        const roleStates = permJson?.data?.role_states || {};

        if (!cancelled) setHasViewPermission(!!roleStates[roleId]);

        const editPermRes = await fetch(
          `/api/admin/permissions?id=${EDIT_PERMISSION_ID}`,
          { cache: "no-store" }
        );
        if (!editPermRes.ok)
          throw new Error("Failed to load edit permission");
        const editPermJson = await editPermRes.json().catch(() => null);
        const editRoleStates = editPermJson?.data?.role_states || {};

        if (!cancelled) setHasEditPermission(!!editRoleStates[roleId]);
      } catch {
        if (!cancelled) {
          setPermissionError(true);
          setHasViewPermission(null);
          setHasEditPermission(null);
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
    if (hasViewPermission) {
      setShowContent(false);
      const timer = setTimeout(() => {
        setShowContent(true);
      }, 1000);
      return () => clearTimeout(timer);
    }
    if (hasViewPermission === false) {
      setShowContent(false);
    }
  }, [hasViewPermission]);

  useEffect(() => {
    const controller = new AbortController();
    loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const sortedPermissions = useMemo(() => {
    return [...permissionRows].sort((a, b) => a.name.localeCompare(b.name));
  }, [permissionRows]);

  const isDirty = useMemo(() => {
    if (!permissionRows.length) return false;
    return permissionRows.some((permission) => {
      const snapshot = initialSnapshot[permission.id] ?? {};
      return !compareRoleStates(snapshot, permission.role_states);
    });
  }, [permissionRows, initialSnapshot]);

  const togglePermission = (permissionId: string, roleId: string) => {
    if (superAdminRoleIds.includes(roleId)) return;
    setPermissionRows((prev) =>
      prev.map((permission) => {
        if (permission.id !== permissionId) return permission;
        const roleStates = {
          ...permission.role_states,
        };
        roleStates[roleId] = !roleStates[roleId];
        return { ...permission, role_states: roleStates };
      })
    );
  };

  const handleSave = async () => {
    if (!isDirty) return;
    setIsSaving(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const payload = {
        permissions: permissionRows.map((permission) => ({
          id: permission.id,
          roles: roles.map((role) => ({
            roleId: role.id,
            isActive: superAdminRoleIds.includes(role.id)
              ? true
              : !!permission.role_states?.[role.id],
          })),
        })),
      };

      const response = await fetch("/api/admin/permissions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorJson = await response.json().catch(() => null);
        throw new Error(errorJson?.message ?? "Gagal menyimpan data");
      }

      const snapshot = permissionRows.reduce<Record<string, RoleStateMap>>(
        (acc, permission) => {
          acc[permission.id] = { ...permission.role_states };
          return acc;
        },
        {}
      );
      setInitialSnapshot(snapshot);
      setSuccessMessage("Hak akses berhasil disimpan.");
      await loadData();
    } catch (error: any) {
      setErrorMessage(error.message ?? "Gagal menyimpan data");
    } finally {
      setIsSaving(false);
    }
  };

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
    hasViewPermission === null ||
    (hasViewPermission === true && !showContent)
  ) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <span className="font-semibold text-md sm:text-lg text-gray-600">
          Memuat...
        </span>
      </div>
    );
  }

  if (hasViewPermission === false) {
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
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-4">
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-800">
            Permissions
          </h1>
        </div>

        <div className="mb-6 bg-white rounded-lg shadow-sm p-4">
          <p className="text-sm text-gray-500">
            Pengaturan hak akses berdasarkan role & level, data terhubung
            langsung ke database.
          </p>
        </div>

        {(errorMessage || successMessage) && (
          <div
            className={`mb-4 rounded-lg border px-4 py-3 text-sm ${
              errorMessage
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-green-200 bg-green-50 text-green-700"
            }`}
          >
            {errorMessage ?? successMessage}
          </div>
        )}

        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="p-6 space-y-4">
                <div className="h-6 w-1/3 animate-pulse rounded bg-gray-200" />
                <div className="h-32 w-full animate-pulse rounded bg-gray-200" />
              </div>
            ) : (
              <table className="w-full">
                <thead>
                  <tr className="bg-blue-400 border border-gray-300 divide-gray-300 divide-x">
                    <th className="px-4 py-3 text-center text-[14px] font-semibold text-white tracking-wider">
                      Level
                    </th>
                    {roles.map((role) => (
                      <th
                        key={`level-${role.id}`}
                        className="px-4 py-3 text-center text-[14px] font-semibold text-white uppercase tracking-wider"
                      >
                        {role.level ?? "-"}
                      </th>
                    ))}
                    <th
                      className="px-4 py-3 text-left text-sm font-medium text-transparent"
                      aria-hidden="true"
                    >
                      &nbsp;
                    </th>
                  </tr>
                  <tr className="bg-blue-500 border-b-none border-t border-l border-r border-gray-300">
                    <th className="px-4 py-2 text-center text-[14px] font-semibold text-white tracking-wider border border-gray-300">
                      Role
                    </th>
                    {roles.map((role) => (
                      <th
                        key={`role-${role.id}`}
                        className="px-4 py-2 text-center text-[14px] font-semibold text-white tracking-wider border-b-none border-t-none border-l border-r border-gray-300"
                      >
                        {role.name}
                      </th>
                    ))}
                    <th
                      className="px-4 py-2 text-left text-[14px] font-medium text-transparent"
                      aria-hidden="true"
                    >
                      &nbsp;
                    </th>
                  </tr>
                  <tr className="border-b border border-gray-300">
                    <th className="bg-blue-400 px-4 py-2 text-center text-[14px] font-semibold text-white tracking-wider border border-gray-300">
                      Hak Akses
                    </th>
                    {roles.map((role) => (
                      <th
                        key={`empty-${role.id}`}
                        className="bg-blue-500 px-4 py-2 text-center text-xs font-medium text-gray-500 border-b border-t border-l-none border-r-none border-gray-300"
                      >
                        &nbsp;
                      </th>
                    ))}
                    <th className="bg-blue-500 px-4 py-2 text-left text-xs font-medium text-gray-500 border-b border-t border-l-none border-r-none border-gray-300">
                      &nbsp;
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {sortedPermissions.length === 0 ? (
                    <tr>
                      <td
                        colSpan={roles.length + 2}
                        className="px-4 py-6 text-center text-sm font-semibold text-gray-700"
                      >
                        Tidak ada hak akses terdaftar.
                      </td>
                    </tr>
                  ) : (
                    sortedPermissions.map((permission, index) => (
                      <tr
                        key={permission.id}
                        className={`
                          ${index % 2 === 0 ? "bg-white" : "bg-blue-100"}
                        `}
                      >
                        <td className="``border border-gray-300 **:px-4 py-3 whitespace-nowrap text-sm text-gray-700">
                          <div className="font-semibold text-gray-900">
                            {permission.name}
                          </div>
                          {permission.description && (
                            <div className="text-xs text-gray-500">
                              {permission.description}
                            </div>
                          )}
                        </td>
                        {roles.map((role) => (
                          <td
                            key={`${permission.id}-${role.id}`}
                            className="px-4 py-3 whitespace-nowrap text-center"
                          >
                            <input
                              type="checkbox"
                              checked={
                                superAdminRoleIds.includes(role.id)
                                  ? true
                                  : !!permission.role_states?.[role.id]
                              }
                              disabled={
                                superAdminRoleIds.includes(role.id) ||
                                hasEditPermission === false
                              }
                              onChange={() =>
                                togglePermission(permission.id, role.id)
                              }
                              className={`w-5 h-5 text-blue-600 border-gray-300 rounded focus:ring-blue-500 ${
                                superAdminRoleIds.includes(role.id) ||
                                hasEditPermission === false
                                  ? "cursor-not-allowed opacity-70"
                                  : "cursor-pointer"
                              }`}
                              title={
                                superAdminRoleIds.includes(role.id)
                                  ? "Super Admin selalu memiliki semua permission"
                                  : undefined
                              }
                            />
                          </td>
                        ))}
                        <th
                          className="px-4 py-2 text-left text-xs font-medium text-transparent"
                          aria-hidden="true"
                        >
                          &nbsp;
                        </th>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-4">
          <div
            className={`text-xs ${isDirty ? "text-red-500" : "text-gray-500"}`}
          >
            {isDirty
              ? "Ada Perubahan yang Belum Disimpan."
              : "Semua Perubahan Telah Tersimpan."}
          </div>
          <button
            onClick={handleSave}
            disabled={!isDirty || isSaving || isLoading}
            className={`px-6 py-2 rounded-lg text-sm font-semibold transition-colors ${
              !isDirty || isSaving || isLoading
                ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                : "bg-green-600 text-white hover:bg-green-700 cursor-pointer"
            }`}
          >
            {isSaving ? "Menyimpan..." : "Simpan"}
          </button>
        </div>
      </div>
    </div>
  );
}
