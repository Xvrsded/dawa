import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";
import { v4 as uuidv4 } from "uuid";

type PermissionUpdate = {
  id: string;
  name?: string;
  description?: string;
  roleIds?: string[];
  roles?: RolePermissionPayload[];
};

type RolePermissionPayload = {
  roleId: string;
  isActive: boolean;
};

type PermissionRow = {
  id: string;
  name: string;
  description: string | null;
  created_at: Date;
  updated_at: Date;
};

type RoleStateMap = Record<string, boolean>;

type RolePermissionState = {
  role_id: string;
  is_active: boolean;
};

type PermissionWithRoles = PermissionRow & {
  role_states: RoleStateMap;
  role_permissions: RolePermissionState[];
};

type Queryable = {
  query: (text: string, params?: any[]) => Promise<{ rows: any[] }>;
};

async function fetchSuperAdminRoleIds(client: Queryable) {
  const result = await client.query(
    `SELECT id FROM role WHERE LOWER(TRIM(name)) = 'super admin'`
  );
  return result.rows.map((row: { id: string }) => row.id);
}

function buildRoleStateMap(
  rows: {
    permission_id: string;
    role_id: string;
    is_active: boolean | null;
  }[]
) {
  return rows.reduce<Record<string, RoleStateMap>>((acc, row) => {
    if (!acc[row.permission_id]) acc[row.permission_id] = {};
    acc[row.permission_id][row.role_id] = row.is_active ?? false;
    return acc;
  }, {});
}

function mapStatesToList(state: RoleStateMap): RolePermissionState[] {
  return Object.entries(state || {}).map(([roleId, isActive]) => ({
    role_id: roleId,
    is_active: !!isActive,
  }));
}

function normalizeAssignments(
  input?: RolePermissionPayload[] | string[],
  fallbackSuperAdminIds: string[] = []
): RolePermissionPayload[] {
  if (!input) {
    return fallbackSuperAdminIds.map((roleId) => ({
      roleId,
      isActive: true,
    }));
  }
  if (Array.isArray(input) && input.length > 0) {
    if (typeof input[0] === "string") {
      return (input as string[]).map((roleId) => ({
        roleId,
        isActive: true,
      }));
    }
    return (input as RolePermissionPayload[]).map((assignment) => ({
      roleId: assignment.roleId,
      isActive: assignment.isActive ?? false,
    }));
  }
  return fallbackSuperAdminIds.map((roleId) => ({
    roleId,
    isActive: true,
  }));
}

async function upsertRoleAssignments(
  client: any,
  permissionId: string,
  assignments: RolePermissionPayload[],
  superAdminRoleIds: string[] = []
) {
  const superAdminSet = new Set(superAdminRoleIds);
  const sanitized = assignments.map((assignment) => ({
    roleId: assignment.roleId,
    isActive: superAdminSet.has(assignment.roleId)
      ? true
      : !!assignment.isActive,
  }));

  const seen = new Set<string>();
  for (const assignment of sanitized) {
    if (!assignment.roleId) continue;
    const key = `${assignment.roleId}-${permissionId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    await client.query(
      `
      INSERT INTO role_permission (role_id, permission_id, is_active)
      VALUES ($1, $2, $3)
      ON CONFLICT (role_id, permission_id)
      DO UPDATE SET is_active = EXCLUDED.is_active
    `,
      [assignment.roleId, permissionId, assignment.isActive]
    );
  }
}

const buildErrorResponse = (message: string, status = 400) =>
  NextResponse.json({ success: false, message }, { status });

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const pool = getPool();
    const superAdminRoleIds = await fetchSuperAdminRoleIds(pool);

    if (id) {
      const permissionResult = await pool.query(
        `SELECT id, name, description, created_at, updated_at FROM permission WHERE id = $1 LIMIT 1`,
        [id]
      );

      if (permissionResult.rowCount === 0) {
        return buildErrorResponse("Permission tidak ditemukan", 404);
      }

      const roleResult = await pool.query(
        `SELECT role_id, COALESCE(is_active, TRUE) as is_active FROM role_permission WHERE permission_id = $1`,
        [id]
      );

      const roleStates: RoleStateMap = roleResult.rows.reduce(
        (acc: RoleStateMap, row: { role_id: string; is_active: boolean }) => {
          acc[row.role_id] = row.is_active ?? false;
          return acc;
        },
        {}
      );
      superAdminRoleIds.forEach((roleId) => {
        roleStates[roleId] = true;
      });

      const rolePermissions = mapStatesToList(roleStates);

      return NextResponse.json({
        success: true,
        data: {
          ...permissionResult.rows[0],
          role_states: roleStates,
          role_permissions: rolePermissions,
        },
      });
    }

    const permissionsResult = await pool.query(
      `SELECT id, name, description, created_at, updated_at FROM permission ORDER BY description ASC NULLS LAST`
    );
    const rolePermissionResult = await pool.query(
      `SELECT permission_id, role_id, COALESCE(is_active, TRUE) as is_active FROM role_permission`
    );
    const roleMap = buildRoleStateMap(rolePermissionResult.rows);

    const data: PermissionWithRoles[] = permissionsResult.rows.map(
      (permission: PermissionRow) => {
        const states = { ...(roleMap[permission.id] ?? {}) };
        superAdminRoleIds.forEach((roleId) => {
          states[roleId] = true;
        });
        return {
          ...permission,
          role_states: states,
          role_permissions: mapStatesToList(states),
        };
      }
    );

    return NextResponse.json({
      success: true,
      total: permissionsResult.rowCount,
      data,
    });
  } catch (error: any) {
    console.error("GET Permissions Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal mengambil data permissions",
        error: error.message,
      },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const {
      name,
      description,
      roleIds,
    }: { name?: string; description?: string; roleIds?: string[] } =
      await req.json();

    if (!name) return buildErrorResponse("name wajib diisi");

    const pool = getPool();
    const client = await pool.connect();
    const superAdminRoleIds = await fetchSuperAdminRoleIds(client);

    try {
      await client.query("BEGIN");
      const newId = uuidv4();

      await client.query(
        `
        INSERT INTO permission (id, name, description, created_at, updated_at)
        VALUES ($1, $2, $3, NOW(), NOW())
      `,
        [newId, name.trim(), description ?? null]
      );

      const assignments = normalizeAssignments(roleIds, superAdminRoleIds);
      await upsertRoleAssignments(
        client,
        newId,
        assignments,
        superAdminRoleIds
      );

      if (!assignments.length && superAdminRoleIds.length > 0) {
        await upsertRoleAssignments(
          client,
          newId,
          superAdminRoleIds.map((roleId) => ({ roleId, isActive: true })),
          superAdminRoleIds
        );
      }

      const roleStates: RoleStateMap = {};
      assignments.forEach((assignment) => {
        roleStates[assignment.roleId] = assignment.isActive;
      });
      superAdminRoleIds.forEach((roleId) => {
        roleStates[roleId] = true;
      });

      await client.query("COMMIT");

      return NextResponse.json({
        success: true,
        message: "Permission berhasil dibuat",
        data: {
          id: newId,
          name,
          description,
          role_states: roleStates,
          role_permissions: mapStatesToList(roleStates),
        },
      });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } catch (error: any) {
    console.error("POST Permissions Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal membuat permission",
        error: error.message,
      },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const { permissions, password }: { permissions?: PermissionUpdate[], password?: string } = body;

    if (!password) return buildErrorResponse("Password verifikasi wajib diisi");

    if (
      !permissions ||
      !Array.isArray(permissions) ||
      permissions.length === 0
    ) {
      return buildErrorResponse("Payload permissions tidak boleh kosong");
    }

    const pool = getPool();
    const client = await pool.connect();
    
    try {
      let bcrypt = await import("bcrypt");
      const superAdminRoleIds = await fetchSuperAdminRoleIds(client);
      let isValidPass = false;
      
      if (superAdminRoleIds.length > 0) {
        const superAdmins = await client.query(`SELECT password FROM "user" WHERE role_id = ANY($1)`, [superAdminRoleIds]);
        for (const admin of superAdmins.rows) {
          if (await bcrypt.compare(password, admin.password)) {
            isValidPass = true;
            break;
          }
        }
      }
      if (!isValidPass) {
        client.release();
        return NextResponse.json({ success: false, message: "Password Super Admin salah!" }, { status: 401 });
      }

      await client.query("BEGIN");

      const normalizedPermissions = permissions as PermissionUpdate[];
      const affectedPermissionIds = new Set<string>();

      for (const permissionItem of normalizedPermissions) {
        const permission: PermissionUpdate = permissionItem;

        if (!permission.id) {
          throw new Error("id permission wajib diisi pada setiap item");
        }

        if (permission.name || permission.description) {
          await client.query(
            `
            UPDATE permission
            SET name = COALESCE($2, name),
                description = COALESCE($3, description),
                updated_at = NOW()
            WHERE id = $1
          `,
            [
              permission.id,
              permission.name?.trim(),
              permission.description ?? null,
            ]
          );
        }

        const assignments =
          permission.roles ??
          (permission.roleIds
            ? permission.roleIds.map((roleId) => ({
                roleId,
                isActive: true,
              }))
            : undefined);

        if (assignments && assignments.length > 0) {
          await upsertRoleAssignments(
            client,
            permission.id,
            assignments,
            superAdminRoleIds
          );
          affectedPermissionIds.add(permission.id);
        } else if (superAdminRoleIds.length > 0) {
          await upsertRoleAssignments(
            client,
            permission.id,
            superAdminRoleIds.map((roleId) => ({ roleId, isActive: true })),
            superAdminRoleIds
          );
          affectedPermissionIds.add(permission.id);
        }
      }

      await client.query("COMMIT");
      let updatedPermissions: PermissionWithRoles[] = [];
      if (affectedPermissionIds.size > 0) {
        const permissionIds = Array.from(affectedPermissionIds);
        const permissionRows = await client.query(
          `
          SELECT id, name, description, created_at, updated_at
          FROM permission
          WHERE id = ANY($1::uuid[])
        `,
          [permissionIds]
        );
        const roleRows = await client.query(
          `
          SELECT permission_id, role_id, COALESCE(is_active, TRUE) as is_active
          FROM role_permission
          WHERE permission_id = ANY($1::uuid[])
        `,
          [permissionIds]
        );
        const stateMap = buildRoleStateMap(roleRows.rows);
        updatedPermissions = permissionRows.rows.map((row: PermissionRow) => {
          const states = { ...(stateMap[row.id] ?? {}) };
          superAdminRoleIds.forEach((roleId) => {
            states[roleId] = true;
          });
          return {
            ...row,
            role_states: states,
            role_permissions: mapStatesToList(states),
          };
        });
      }

      return NextResponse.json({
        success: true,
        message: "Permissions berhasil diperbarui",
        data: updatedPermissions,
      });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } catch (error: any) {
    console.error("PUT Permissions Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal memperbarui permissions",
        error: error.message,
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) return buildErrorResponse("id wajib diisi untuk delete");

    const pool = getPool();

    const check = await pool.query(`SELECT 1 FROM permission WHERE id = $1`, [
      id,
    ]);
    if (check.rowCount === 0)
      return buildErrorResponse("Permission tidak ditemukan", 404);

    await pool.query(`DELETE FROM permission WHERE id = $1`, [id]);

    return NextResponse.json({
      success: true,
      message: "Permission berhasil dihapus",
    });
  } catch (error: any) {
    console.error("DELETE Permissions Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Gagal menghapus permission",
        error: error.message,
      },
      { status: 500 }
    );
  }
}
