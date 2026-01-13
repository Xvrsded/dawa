# 🔧 Setup Database - Panduan Lengkap

## ⚠️ ERROR Yang Terjadi

Error "Failed to create menu category" terjadi karena database belum terhubung dengan benar.

## 📋 Langkah-Langkah Setup

### 1. Buat File `.env.local`

**PENTING:** Buat file `.env.local` di root project (folder yang sama dengan `package.json`)

Isi dengan konfigurasi database Anda:

```env
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=password_anda
DB_NAME=nama_database_anda
```

**Cara membuat:**
1. Di Windows Explorer, navigasi ke folder project
2. Buat file baru bernama `.env.local` (dengan titik di depan)
3. Copy isi di atas dan edit sesuai database Anda

**Atau via Command Line:**
```bash
# Di root project
echo DB_HOST=localhost > .env.local
echo DB_PORT=5432 >> .env.local
echo DB_USER=postgres >> .env.local
echo DB_PASSWORD=your_password >> .env.local
echo DB_NAME=your_database >> .env.local
```

### 2. Pastikan Database Server Running

Pastikan PostgreSQL (atau database server Anda) sudah berjalan.

### 3. Buat Tabel `menu_category`

Jalankan SQL ini di database management tool Anda:

```sql
CREATE TABLE IF NOT EXISTS menu_category (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(150) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

**Atau via psql:**
```bash
psql -U postgres -d nama_database_anda
```
Kemudian copy-paste SQL di atas.

### 4. Restart Server

Setelah membuat `.env.local`, restart development server:

```bash
# Stop server dulu (Ctrl+C di terminal)
npm run dev
```

### 5. Check Console

Lihat console di terminal untuk pesan:
- ✅ `Database connected: ...` = berhasil
- ❌ `Database credentials are missing!` = file .env.local belum dibuat
- ❌ `Connection error` = masalah koneksi database

## 🎯 Quick Check

1. ✅ File `.env.local` sudah dibuat?
2. ✅ Database server sudah running?
3. ✅ Tabel `menu_category` sudah ada?
4. ✅ Credentials di `.env.local` sudah benar?
5. ✅ Server sudah di-restart?

## 📊 Contoh Konfigurasi

Jika menggunakan PostgreSQL lokal dengan XAMPP WAMP atau PostgreSQL standar:

```env
# PostgreSQL Standar
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=postgres
DB_NAME=dawa

# Atau untuk WAMP/Local
DB_HOST=127.0.0.1
DB_PORT=5432
DB_USER=root
DB_PASSWORD=
DB_NAME=dawa
```

## 🔍 Test Connection

Setelah setup, test apakah database terhubung:

1. Buat kategori baru di dashboard
2. Check console terminal - harusnya muncul log sukses
3. Check di database - data harusnya sudah masuk

## ⚙️ Troubleshooting

### Error: "Failed to create menu category"
**Solusi:** Pastikan:
- File `.env.local` sudah dibuat
- Kredensial database benar
- Database server running
- Tabel `menu_category` sudah dibuat

### Error: "Connection refused"
**Solusi:** 
- Pastikan database server running
- Check DB_HOST dan DB_PORT

### Error: "Authentication failed"
**Solusi:**
- Periksa DB_USER dan DB_PASSWORD
- Pastikan user punya permission akses

### Data tidak muncul
**Solusi:**
- Refresh halaman
- Check apakah ada error di console browser (F12)
- Check apakah ada error di terminal

## 📞 Need Help?

Jika masih error, kirim screenshot:
- Error message di console browser (F12)
- Error message di terminal
- Isi file `.env.local` (HIDUPKAN password dengan `***`)

