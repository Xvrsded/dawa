This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Auth: JWT Login + RBAC

This project includes a minimal JWT authentication and role-based access control implementation.

Tables expected:

```sql
CREATE TABLE "user" (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    role_id UUID NULL REFERENCES role(id),
    username VARCHAR(100) NOT NULL,
    full_name VARCHAR(150),
    email VARCHAR(150),
    phone VARCHAR(50),
    password TEXT NOT NULL,
    created_at TIMESTAMP,
    updated_at  TIMESTAMP
);

CREATE TABLE role (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    created_at TIMESTAMP,
    updated_at TIMESTAMP
);
```

Supported roles: `penjaga outlet`, `management`, `warehouse`, `teknisi`, `super admin`.

### Environment

Add a secret in `.env.local`:

```bash
JWT_SECRET=your-strong-random-secret
```

### Endpoints

- POST `/api/auth/login` — body `{ username, password }`
  - Issues an httpOnly cookie `auth_token` with a 24h validity.
  - Returns `{ user }` (no password).
- GET `/api/auth/me` — reads cookie and returns `{ user }` or 401.

### RBAC helper (server-side)

Use `requireRoles(req, ["management"], getJwtSecret())` inside route handlers to restrict access:

```ts
import { NextRequest, NextResponse } from "next/server";
import { getJwtSecret, requireRoles } from "@/src/lib/auth";

export async function GET(req: NextRequest) {
  const guard = requireRoles(
    req,
    ["management", "super admin"],
    getJwtSecret()
  );
  if (guard) return guard; // 401/403
  return NextResponse.json({ ok: true });
}
```

### Passwords

Passwords are hashed with bcrypt (12 salt rounds). For any legacy plaintext rows, the verifier temporarily falls back to direct compare, but you should migrate all passwords to bcrypt immediately.

Helper to hash a new password server-side:

```ts
import { hashPasswordBcrypt } from "@/src/lib/auth";

const hashed = await hashPasswordBcrypt("yourPassword");
```
# le-kring-dawa-v-beta-1.0
