import { NextResponse } from "next/server";
import { getPool } from "@/lib/database";

interface User {
  id: string;
  role_id: string | null;
  username: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  password: string;
  created_at: string;
  updated_at: string;
  role_name?: string;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    const pool = getPool();

    if (id) {
      // Get single user by ID (for password viewing)
      const result = await pool.query(
        `
        SELECT 
          u.id,
          u.role_id,
          u.username,
          u.full_name,
          u.email,
          u.phone,
          u.password,
          u.is_active,
          u.created_at,
          u.updated_at,
          r.name as role_name
        FROM "user" u
        LEFT JOIN role r ON u.role_id = r.id
        WHERE u.id = $1
        LIMIT 1
      `,
        [id]
      );

      if (result.rowCount === 0) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
      }

      return NextResponse.json({ success: true, data: result.rows[0] });
    }

    // Get all users
    console.log("Fetching users from database...");
    const result = await pool.query(`
      SELECT 
        u.id,
        u.role_id,
        u.username,
        u.full_name,
        u.email,
        u.phone,
        u.password,
        u.is_active,
        u.created_at,
        u.updated_at,
        r.name as role_name
      FROM "user" u
      LEFT JOIN role r ON u.role_id = r.id
      ORDER BY u.created_at DESC
    `);
    console.log("Successfully fetched", result.rowCount, "users");
    return NextResponse.json(result.rows);
  } catch (error) {
    console.error("Error fetching users:", error);
    return NextResponse.json(
      { error: "Failed to fetch users" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const { role_id, username, full_name, email, phone, password } =
      await request.json();
    console.log("Creating user:", username);

    if (!username || !username.trim()) {
      return NextResponse.json(
        { error: "Username is required" },
        { status: 400 }
      );
    }

    if (!password || !password.trim()) {
      return NextResponse.json(
        { error: "Password is required" },
        { status: 400 }
      );
    }

    const pool = getPool();
    const result = await pool.query(
      'INSERT INTO "user" (role_id, username, full_name, email, phone, password, is_active, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, TRUE, NOW(), NOW()) RETURNING id, role_id, username, full_name, email, phone, password, is_active, created_at, updated_at',
      [
        role_id || null,
        username.trim(),
        full_name || null,
        email || null,
        phone || null,
        password.trim(),
      ]
    );

    console.log("User created successfully:", result.rows[0]);
    return NextResponse.json(result.rows[0], { status: 201 });
  } catch (error) {
    console.error("Error creating user:", error);
    return NextResponse.json(
      {
        error: `Failed to create user: ${
          error instanceof Error ? error.message : "Unknown error"
        }`,
      },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const { id, role_id, username, full_name, email, phone, password } =
      await request.json();
    console.log("Updating user:", id);

    if (!id || !username || !username.trim()) {
      return NextResponse.json(
        { error: "ID and Username are required" },
        { status: 400 }
      );
    }

    const pool = getPool();
    const result = await pool.query(
      'UPDATE "user" SET role_id = COALESCE($1, role_id), username = $2, full_name = $3, email = $4, phone = $5, password = COALESCE($6, password), updated_at = NOW() WHERE id = $7 RETURNING id, role_id, username, full_name, email, phone, password, is_active, created_at, updated_at',
      [
        role_id || null,
        username.trim(),
        full_name || null,
        email || null,
        phone || null,
        password || null,
        id,
      ]
    );

    if (result.rowCount === 0) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    console.log("User updated successfully:", result.rows[0]);
    return NextResponse.json(result.rows[0]);
  } catch (error) {
    console.error("Error updating user:", error);
    return NextResponse.json(
      {
        error: `Failed to update user: ${
          error instanceof Error ? error.message : "Unknown error"
        }`,
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { id } = await request.json();
    console.log("Deleting user:", id);

    if (!id) {
      return NextResponse.json({ error: "ID is required" }, { status: 400 });
    }

    const pool = getPool();
    const result = await pool.query(
      'DELETE FROM "user" WHERE id = $1 RETURNING id',
      [id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    console.log("User deleted successfully:", result.rows[0]);
    return NextResponse.json({
      message: "User deleted successfully",
      id: result.rows[0].id,
    });
  } catch (error) {
    console.error("Error deleting user:", error);
    return NextResponse.json(
      {
        error: `Failed to delete user: ${
          error instanceof Error ? error.message : "Unknown error"
        }`,
      },
      { status: 500 }
    );
  }
}
