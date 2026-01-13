# Menjalankan K6 untuk Menguji Concurrency pada API Transaksi

Dokumen ini menjelaskan langkah-langkah detail untuk menjalankan skrip k6 yang sudah disediakan di `scripts/k6/transaction_lock_test.js` pada proyek ini. Instruksi ditujukan untuk Windows PowerShell (user default).

---

## Prasyarat

1. Node/Next server (aplikasi) harus berjalan dan menerima request pada `BASE_URL` yang akan Anda gunakan (mis. `http://localhost:3000`).
2. Anda harus memiliki token autentikasi (JWT) jika API membutuhkan Authorization header (biasanya `Authorization: Bearer <JWT>`). Jika belum punya JWT, gunakan cara login yang biasa di environment Anda untuk mendapatkan token.
3. k6 terinstall pada mesin Anda. Di bawah ini ada beberapa cara install untuk Windows.

---

## Menginstall k6 di Windows (PowerShell)

Pilih salah satu cara berikut sesuai preferensi:

- Menggunakan winget (Windows 10/11 modern):

```powershell
winget install k6.k6
```

- Menggunakan Chocolatey (jika sudah terinstall choco):

```powershell
choco install k6
```

- Menggunakan Scoop (jika scoop sudah terpasang):

```powershell
scoop bucket add extras
scoop install k6
```

- Menggunakan Docker (jika tidak ingin menginstall k6 secara langsung):

```powershell
# contoh menjalankan skrip ter-mount
docker run --rm -i -v ${PWD}:/scripts -w /scripts/loadimpact/k6 loadimpact/k6:latest run /scripts/scripts/k6/transaction_lock_test.js
```

Catatan: jalankan PowerShell sebagai Administrator bila diperlukan untuk instalasi.

---

## Lokasi skrip yang disediakan

File skrip k6 yang sudah tersedia di repo:

```
/scripts/k6/transaction_lock_test.js
```

Skrip ini mengirim banyak POST simultan ke endpoint `/api/transaction` pada `BASE_URL`.

---

## Cara menjalankan skrip k6 (PowerShell)

Sebelum menjalankan, pastikan server Next.js Anda aktif. Selanjutnya di PowerShell:

1) Buka PowerShell di root repo (atau di folder `scripts/k6/`).

2) Set environment variables (BASE_URL, JWT optional). Contoh di PowerShell:

```powershell
# Set base URL server (contoh lokal)
$env:BASE_URL = 'http://localhost:3000'

# Jika API butuh Bearer JWT, set token ini (opsional)
$env:JWT = 'eyJhbGciOi...isi-token-anda...'

# (Opsional) override jumlah virtual users dan durasi
$env:VUS = '50'
$env:DURATION = '20s'
```

3) Jalankan k6:

```powershell
# dari root repo
k6 run .\scripts\k6\transaction_lock_test.js

# contoh dengan override VUS & DURATION langsung pada perintah
k6 run -e VUS=100 -e DURATION='30s' .\scripts\k6\transaction_lock_test.js
```

Jika menggunakan Docker (tidak mengatur `k6` lokal):

```powershell
# pastikan container dapat mengakses host network (jika server di localhost), atau gunakan host.docker.internal
docker run --rm -v ${PWD}:/scripts -w /scripts loadimpact/k6 run -e BASE_URL=http://host.docker.internal:3000 -e JWT=$env:JWT scripts/k6/transaction_lock_test.js
```

---

## Menyimpan hasil / export summary

Anda dapat mengekspor hasil ringkasan ke file JSON:

```powershell
k6 run --summary-export=.\scripts\k6\summary.json .\scripts\k6\transaction_lock_test.js

# atau menyimpan full output metrics ke file json
k6 run --out json=.\scripts\k6\results.json .\scripts\k6\transaction_lock_test.js
```

Setelah selesai, buka `scripts/k6/summary.json` atau `results.json` untuk analisa lebih lanjut.

---

## Contoh skenario & parameter yang disarankan

- Test ringan (pengujian awal):
  - `VUS=10`, `DURATION=15s`
- Test beban (stress test):
  - `VUS=50` atau `VUS=100`, `DURATION=30s`

Contoh perintah (PowerShell):

```powershell
$env:BASE_URL='http://localhost:3000'; $env:JWT='eyJ...'; k6 run -e VUS=50 -e DURATION='30s' .\scripts\k6\transaction_lock_test.js
```

---

## Cara membaca hasil di console

k6 akan menampilkan ringkasan metrik di console ketika skrip selesai (atau per interval jika live). Beberapa metrik penting:

- checks ................... : jumlah check yang lulus/gagal
- http_reqs ................ : total HTTP requests
- http_req_duration ........ : distribusi latensi (p50, p95, p99)
- data_received, data_sent  : trafik network
- vus_active, vus_max       : VUs aktif & maksimum

Untuk skrip ini, perhatikan juga status code responses:
- 200/201: transaksi berhasil
- 423: transaksi ditolak karena lock (diharapkan saat banyak simultan pada outlet yang sama)
- 401: unauthorized (cek JWT)

Jika banyak response 423, artinya lock bekerja (requests bersaing untuk akses DB). Jika Anda menginginkan behavior lain (mis. queue) implementasi server perlu diubah.

---

## Troubleshooting umum

- Mendapat 401: Periksa apakah `JWT` yang Anda set valid. Anda dapat menghapus header Authorization di skrip k6 sementara untuk tes, atau ambil token yang benar.
- Tidak ada koneksi / timeout: Pastikan `BASE_URL` benar dan server Next.js berjalan. Jika server berjalan di port non-standar, sesuaikan `BASE_URL`.
- Hasil selalu 423 untuk semua request: Bisa berarti lock tidak dilepas (mis. server crash atau bug). Periksa log server. Lock yang dibuat di repo ini adalah in-memory dan dilepas pada block `finally`, tapi jika proses crash lock akan hilang bersamaan (karena in-memory). Jika Anda ingin lock cross-instance, gunakan Redis atau DB advisory locks.
- Jika menggunakan Docker untuk k6 dan server di `localhost`, gunakan `host.docker.internal` sebagai BASE_URL pada Windows.

---

## Contoh hasil analisa singkat

Jika Anda menjalankan:

```powershell
$env:BASE_URL='http://localhost:3000'; $env:JWT='...'; k6 run -e VUS=50 -e DURATION='20s' .\scripts\k6\transaction_lock_test.js
```

Perhatikan ringkasan akhir. Contoh interpretasi:

- `http_reqs` tinggi & `http_req_duration` rendah: server berhasil melayani banyak request.
- Proporsi `423` cukup tinggi: lock mencegah concurrent writes — ini normal untuk satu-outlet lock. Jika proporsi 423 terlalu tinggi dan ingin mengurangi kegagalan, pertimbangkan queueing atau per-immediate retry pada client dengan backoff.

---

## Mengubah skrip k6

Skrip: `scripts/k6/transaction_lock_test.js` mudah dimodifikasi: ganti payload transaksi, metode HTTP, header, atau tambahkan stages complexity di `options` untuk skenario ramp-up.

---

## Next steps rekomendasi

- Jika Anda menguji pada environment multi-instance (lebih dari 1 Node process), pertimbangkan implementasi distributed lock (Redis/Redlock atau Postgres advisory lock).
- Tambahkan sentinel pada server untuk menuliskan log saat lock diambil dan dilepas agar memudahkan observability selama pengujian k6.

---

Jika Anda mau, saya bisa: membantu menambahkan contoh perintah `k6` yang mengekspor hasil ke file dan skrip kecil untuk menganalisis `results.json`, atau bantu konfigurasi Redis lock untuk environment Anda. Beri tahu preferensi Anda.