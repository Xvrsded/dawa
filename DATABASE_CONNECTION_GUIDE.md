# Panduan Koneksi Database

## 🎯 Cara Menghubungkan Database

Data sekarang sudah siap tersimpan ke database yang sebenarnya! Ikuti langkah berikut:

### 1. Buat File `.env.local`

Buat file `.env.local` di root project (sama level dengan `package.json`):

```env
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=password_anda
DB_NAME=nama_database_anda
```

### 2. Sesuaikan dengan Database Anda

Ganti nilai-nilai berikut sesuai dengan database Anda:
- **DB_HOST**: Host database (biasanya `localhost`)
- **DB_PORT**: Port database (PostgreSQL default: `5432`)
- **DB_USER**: Username database
- **DB_PASSWORD**: Password database
- **DB_NAME**: Nama database

### 3. Restart Development Server

Setelah membuat file `.env.local`, restart server:

```bash
# Stop server (Ctrl+C)
# Kemudian jalankan lagi:
npm run dev
```

### 4. Verifikasi Koneksi

Server akan otomatis mencoba koneksi ke database saat start. Check console untuk melihat apakah koneksi berhasil.

## 📋 Struktur Tabel

Pastikan tabel `menu_category` sudah ada di database dengan struktur berikut:

```sql
CREATE TABLE menu_category (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(150) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

## ✅ Fitur CRUD yang Sudah Aktif

1. **GET** - Ambil semua kategori
2. **POST** - Tambah kategori baru
3. **PUT** - Update kategori
4. **DELETE** - Hapus kategori

Semua operasi sekarang menggunakan database yang sebenarnya!

## 🔍 Troubleshooting

### Error: Connection refused
- Pastikan database server berjalan
- Check DB_HOST dan DB_PORT

### Error: Authentication failed
- Periksa DB_USER dan DB_PASSWORD
- Pastikan user memiliki permission akses ke database

### Error: Table doesn't exist
- Pastikan tabel `menu_category` sudah dibuat
- Gunakan SQL di atas untuk membuat tabel

## 📝 Catatan

- File `.env.local` sudah otomatis di-ignore oleh git (aman untuk credentials)
- Jangan commit file `.env.local` ke repository!
