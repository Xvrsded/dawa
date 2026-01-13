# Menjalankan K6 Login Test untuk 10 User Concurrent

Dokumen ini menjelaskan langkah-langkah untuk menjalankan test login concurrent menggunakan k6 dengan 10 test users.

---

## Prasyarat

1. **Database setup**: Pastikan database PostgreSQL sudah berjalan dan terkoneksi.
2. **Generate test data**: Jalankan script untuk generate 10 test users terlebih dahulu.
3. **Next.js server**: Aplikasi Next.js harus berjalan dan menerima request pada `BASE_URL` (default: `http://localhost:3000`).
4. **k6 terinstall**: Pastikan k6 sudah terinstall di sistem Anda.

---

## Langkah 1: Generate Test Data

Sebelum menjalankan test, generate data test users terlebih dahulu:

```powershell
# Dari root directory project
node scripts/generate-test-users.js
```

Script ini akan:

- Membuat 10 users dengan username `outlet01` sampai `outlet10`
- Semua users menggunakan password: `password`
- Membuat 1 outlet (OUT001)
- Membuat outlet_owner dan outlet_keeper records
- Menampilkan summary dan credentials

**Output yang diharapkan:**

```
🚀 Starting test data generation...
✅ Role ditemukan: penjaga outlet (082a2c5c-78f4-4492-a2b8-c51cd58ad601)
🔐 Hashing password...
✅ Password hashed: password
👥 Generating 10 test users...
  ✓ User 1/10: outlet01 (Ahmad Santoso)
  ...
✅ Test data generation completed successfully!
```

**Catatan**: Jika role dengan ID tersebut belum ada, script akan membuatnya otomatis.

---

## Langkah 2: Install k6 (jika belum terinstall)

### Windows (PowerShell)

**Menggunakan winget:**

```powershell
winget install k6.k6
```

**Menggunakan Chocolatey:**

```powershell
choco install k6
```

**Menggunakan Scoop:**

```powershell
scoop bucket add extras
scoop install k6
```

**Menggunakan Docker:**

```powershell
# Tidak perlu install k6, langsung gunakan docker
docker run --rm -i loadimpact/k6:latest version
```

---

## Langkah 3: Menjalankan Login Test

### Opsi 1: Menggunakan Default Settings (Recommended)

Test dengan 10 virtual users selama 30 detik:

```powershell
# Dari root directory
k6 run scripts/k6/login_test.js
```

### Opsi 2: Custom Configuration

**Mengatur BASE_URL:**

```powershell
$env:BASE_URL = 'http://localhost:3000'
k6 run scripts/k6/login_test.js
```

**Mengatur jumlah Virtual Users dan Duration:**

```powershell
k6 run -e VUS=10 -e DURATION='60s' scripts/k6/login_test.js
```

**Mengatur custom stages (ramp-up/down):**

```powershell
$stages = '[{"duration":"10s","target":10},{"duration":"30s","target":10},{"duration":"10s","target":0}]'
k6 run -e STAGES=$stages scripts/k6/login_test.js
```

### Opsi 3: Menggunakan Docker

Jika k6 tidak terinstall secara lokal:

```powershell
# Mount current directory dan jalankan test
docker run --rm -i -v ${PWD}:/scripts -w /scripts loadimpact/k6:latest run -e BASE_URL=http://host.docker.internal:3000 scripts/k6/login_test.js
```

---

## Langkah 4: Memahami Hasil Test

### Metrics yang Ditampilkan

Setelah test selesai, k6 akan menampilkan summary dengan metrics berikut:

1. **HTTP Requests**

   - Total requests yang dikirim
   - Request rate (requests per second)

2. **Login Success/Failure**

   - Jumlah login yang berhasil
   - Jumlah login yang gagal
   - Success rate (persentase)

3. **Response Times**

   - Average, Min, Max
   - p95, p99 (percentiles)

4. **Failed Requests**
   - Rate of failed requests

### Contoh Output

```
Login Test Summary
==================

HTTP Requests:
  Total: 150
  Rate: 5.00/s

Login Success:
  Total: 150

Login Failures:
  Total: 0

Success Rate:
  100.00%

Response Times:
  Avg: 245.50ms
  Min: 120.00ms
  Max: 580.00ms
  p95: 450.00ms
  p99: 520.00ms

Failed Requests:
  Rate: 0.00%
```

### Thresholds

Test script memiliki thresholds yang akan memperingatkan jika:

- 95% requests tidak selesai dalam 2 detik
- Success rate kurang dari 99%
- Failed requests lebih dari 1%

Jika thresholds tidak terpenuhi, test akan dianggap **failed** (exit code non-zero).

---

## Menyimpan Hasil Test

### Export ke JSON

```powershell
k6 run --out json=scripts/k6/login_test_results.json scripts/k6/login_test.js
```

### Export Summary

Summary otomatis tersimpan di `scripts/k6/login_test_summary.json` setelah test selesai.

---

## Test Users Credentials

Berikut adalah credentials yang digunakan untuk test:

| No  | Username | Password |
| --- | -------- | -------- |
| 1   | outlet01 | password |
| 2   | outlet02 | password |
| 3   | outlet03 | password |
| 4   | outlet04 | password |
| 5   | outlet05 | password |
| 6   | outlet06 | password |
| 7   | outlet07 | password |
| 8   | outlet08 | password |
| 9   | outlet09 | password |
| 10  | outlet10 | password |

**Catatan**: Semua users menggunakan password yang sama: `password`

---

## Troubleshooting

### 1. Error: "Cannot connect to database" atau "client password must be a string"

**Penyebab**: Database tidak berjalan, kredensial salah, atau `DB_PASSWORD` tidak terdefinisi.

**Solusi**:

- Pastikan PostgreSQL berjalan
- Cek file `.env.local` untuk konfigurasi database
- Pastikan variabel environment `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` sudah benar
- Jika `DB_PASSWORD` kosong, pastikan tetap didefinisikan di `.env.local` sebagai string kosong: `DB_PASSWORD=""`
- Contoh `.env.local`:
  ```env
  DB_HOST=localhost
  DB_PORT=5432
  DB_NAME=dawa
  DB_USER=postgres
  DB_PASSWORD=your_password_here
  ```

### 2. Error: "Role dengan ID tidak ditemukan"

**Penyebab**: Role dengan ID `082a2c5c-78f4-4492-a2b8-c51cd58ad601` belum ada di database.

**Solusi**: Script akan otomatis membuat role jika tidak ditemukan. Jika masih error, buat manual:

```sql
INSERT INTO role (id, name, level, created_at, updated_at)
VALUES ('082a2c5c-78f4-4492-a2b8-c51cd58ad601', 'penjaga outlet', 3, NOW(), NOW());
```

### 3. Login Test: Semua requests gagal (401)

**Penyebab**:

- Test users belum di-generate
- Password tidak match
- Server tidak berjalan

**Solusi**:

- Pastikan sudah menjalankan `node scripts/generate-test-users.js`
- Pastikan server Next.js berjalan di `BASE_URL`
- Cek apakah endpoint `/api/auth/login` dapat diakses

### 4. Login Test: High failure rate

**Penyebab**:

- Server overload
- Database connection pool exhausted
- Network issues

**Solusi**:

- Kurangi jumlah VUs atau duration
- Cek log server untuk error details
- Pastikan database connection pool cukup besar

### 5. k6 command not found

**Penyebab**: k6 belum terinstall atau tidak ada di PATH.

**Solusi**:

- Install k6 menggunakan salah satu metode di atas
- Atau gunakan Docker untuk menjalankan k6

---

## Contoh Skenario Test

### Test Ringan (Quick Test)

```powershell
k6 run -e VUS=5 -e DURATION='10s' scripts/k6/login_test.js
```

### Test Normal (Recommended)

```powershell
k6 run -e VUS=10 -e DURATION='30s' scripts/k6/login_test.js
```

### Test Beban (Stress Test)

```powershell
k6 run -e VUS=20 -e DURATION='60s' scripts/k6/login_test.js
```

### Test dengan Ramp-up Custom

```powershell
$stages = '[{"duration":"5s","target":1},{"duration":"10s","target":10},{"duration":"20s","target":10},{"duration":"5s","target":0}]'
k6 run -e STAGES=$stages scripts/k6/login_test.js
```

---

## Next Steps

Setelah test selesai, Anda dapat:

1. **Analisa hasil**: Buka `scripts/k6/login_test_summary.json` untuk analisa detail
2. **Optimasi**: Jika ada performance issues, optimasi endpoint `/api/auth/login`
3. **Scale test**: Tingkatkan VUs dan duration untuk stress test
4. **Monitor**: Gunakan monitoring tools untuk melihat resource usage selama test

---

## Catatan Penting

- **Password**: Semua test users menggunakan password `password`. Jangan gunakan di production!
- **Cleanup**: Jika ingin menghapus test data, jalankan query SQL untuk delete users dengan username `outlet01` sampai `outlet10`
- **Concurrent Login**: Test ini mensimulasikan 10 user login secara bersamaan. Pastikan aplikasi dapat handle concurrent requests dengan baik.

---

## Quick Start (TL;DR)

```powershell
# 1. Generate test data
node scripts/generate-test-users.js

# 2. Pastikan server Next.js berjalan
npm run dev

# 3. Jalankan test (di terminal baru)
k6 run scripts/k6/login_test.js
```

---

Jika ada pertanyaan atau issue, silakan cek troubleshooting section di atas atau buka issue di repository.
