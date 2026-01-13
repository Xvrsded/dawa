# Quick Start: Login Test dengan K6

## 🚀 Langkah Cepat

### 1. Generate Test Data

```powershell
node scripts/generate-test-users.js
```

### 2. Pastikan Server Berjalan

```powershell
npm run dev
```

### 3. Jalankan Test (di terminal baru)

```powershell
k6 run scripts/k6/login_test.js     atau      k6 run -e VUS=50 -e DURATION='60s' scripts/k6/login_test.js
```

## 📋 Test Users

10 users dengan credentials:

- Username: `outlet01` sampai `outlet10`
- Password: `password` (semua sama)

## ⚙️ Custom Configuration

```powershell
# Custom BASE_URL
$env:BASE_URL = 'http://localhost:3000'
k6 run scripts/k6/login_test.js

# Custom VUs dan Duration
k6 run -e VUS=10 -e DURATION='60s' scripts/k6/login_test.js
```

## 📊 Hasil Test

Test akan menampilkan:

- Total HTTP requests
- Login success/failure count
- Success rate
- Response times (avg, min, max, p95, p99)
- Failed requests rate

## 🔧 Troubleshooting

### Error: "password authentication failed for user postgres"

**Penyebab**: Password database PostgreSQL di `.env.local` tidak sesuai.

**Solusi**:

1. Pastikan file `.env.local` ada di root project (sama level dengan `package.json`)
2. Cek password PostgreSQL Anda:
   - Buka pgAdmin atau psql
   - Coba login dengan user `postgres` dan password yang Anda gunakan
3. Update `.env.local` dengan password yang benar:
   ```env
   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=dawa
   DB_USER=postgres
   DB_PASSWORD=your_actual_postgres_password_here
   ```
4. Jalankan script lagi: `node scripts/generate-test-users.js`

### Error: "Cannot connect to database"

- Pastikan PostgreSQL berjalan
- Cek `.env.local` untuk konfigurasi DB
- Pastikan database `dawa` sudah dibuat

### Error: k6 command not found

- Install k6: `winget install k6.k6` (Windows)
- Atau gunakan Docker

### Login test gagal semua

- Pastikan sudah generate test data
- Pastikan server Next.js berjalan
- Cek endpoint `/api/auth/login` dapat diakses

---

Untuk dokumentasi lengkap, lihat [RUN_LOGIN_TEST.md](./RUN_LOGIN_TEST.md)
