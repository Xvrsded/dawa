#!/usr/bin/env node
// Running Script (Ini berjalan setiap Hari supaya Rutin Membuat FOlder dan Pembersihan File): node scripts\file-management\fileManagementSystem.js
// Di gunakan Untuk mengatur Script Penyimpanan FIle yg di kirm di semua Fitur Post

import { Pool } from 'pg';
import dotenv from 'dotenv';
import path from 'path';
import { promises as fs } from 'fs';

// Load environment variables (same as setup-database.js)
dotenv.config({ path: '.env.local' });

const getPassword = () => {
  const password = process.env.DB_PASSWORD || process.env.DATABASE_PASSWORD;
  if (password === undefined || password === null) {
    return 'postgres';
  }
  return String(password);
};

const dbConfig = {
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'dawa',
  password: getPassword(),
  port: parseInt(process.env.DB_PORT || '5432', 10),
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
};

async function ensureTodayFolders() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');

  const monthKey = `${yyyy}-${mm}`; // contoh: 2025-12
  const dayKey = `${yyyy}-${mm}-${dd}`; // contoh: 2025-12-18

  const baseAbsenceDir = path.join(process.cwd(), 'public', 'uploads', 'absence');
  const baseComplaintDir = path.join(process.cwd(), 'public', 'uploads', 'complaint');
  const baseKasMasukDir = path.join(process.cwd(), 'public', 'uploads', 'kas', 'kas masuk');
  const baseKasKeluarDir = path.join(process.cwd(), 'public', 'uploads', 'kas', 'kas keluar');

  const targets = [
    { label: 'absence', dir: baseAbsenceDir },
    { label: 'complaint', dir: baseComplaintDir },
    { label: 'kas-masuk', dir: baseKasMasukDir },
    { label: 'kas-keluar', dir: baseKasKeluarDir },
  ];

  for (const target of targets) {
    const monthDir = path.join(target.dir, monthKey);
    const dayDir = path.join(monthDir, dayKey);
    await fs.mkdir(dayDir, { recursive: true });
    console.log(`📁 Ensured today folder exists for ${target.label}: ${dayDir}`);
  }
}

async function cleanEmptyAbsenceFolders() {
  const absenceBase = path.join(process.cwd(), 'public', 'uploads', 'absence');
  const complaintBase = path.join(process.cwd(), 'public', 'uploads', 'complaint');
  const kasMasukBase = path.join(process.cwd(), 'public', 'uploads', 'kas', 'kas masuk');
  const kasKeluarBase = path.join(process.cwd(), 'public', 'uploads', 'kas', 'kas keluar');

  const bases = [
    { label: 'absence', dir: absenceBase },
    { label: 'complaint', dir: complaintBase },
    { label: 'kas masuk', dir: kasMasukBase },
    { label: 'kas keluar', dir: kasKeluarBase },
  ];

  const now = new Date();
  const threshold = new Date(now.getTime());
  // ambang: folder hari/bulan yang lebih tua dari 2 bulan boleh dibersihkan jika kosong
  threshold.setMonth(threshold.getMonth() - 2);

  for (const base of bases) {
    let monthEntries;
    try {
      monthEntries = await fs.readdir(base.dir, { withFileTypes: true });
    } catch (err) {
      if (err && err.code === 'ENOENT') {
        continue; // base folder belum ada, tidak apa-apa
      }
      console.warn(`⚠️ Gagal membaca folder utama ${base.label}:`, err.message || err);
      continue;
    }

    for (const monthDirent of monthEntries) {
      if (!monthDirent.isDirectory()) continue;
      const monthName = monthDirent.name; // diharapkan format YYYY-MM
      const monthDir = path.join(base.dir, monthName);

      let monthDate = null;
      const monthMatch = monthName.match(/^(\d{4})-(\d{2})$/);
      if (monthMatch) {
        const y = Number(monthMatch[1]);
        const m = Number(monthMatch[2]) - 1;
        monthDate = new Date(y, m, 1);
      }

      let dayEntries;
      try {
        dayEntries = await fs.readdir(monthDir, { withFileTypes: true });
      } catch (err) {
        console.warn('⚠️ Gagal membaca folder bulan:', monthDir, err.message || err);
        continue;
      }

      for (const dayDirent of dayEntries) {
        if (!dayDirent.isDirectory()) continue;
        const dayName = dayDirent.name; // diharapkan format YYYY-MM-DD
        const dayDir = path.join(monthDir, dayName);

        let dayDate = null;
        const dayMatch = dayName.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (dayMatch) {
          const y = Number(dayMatch[1]);
          const m = Number(dayMatch[2]) - 1;
          const d = Number(dayMatch[3]);
          dayDate = new Date(y, m, d);
        }

        try {
          // Jika ini base complaint, cek dulu folder Outlet-Complaint di dalamnya
          if (base.label === 'complaint') {
            const innerEntries = await fs.readdir(dayDir, { withFileTypes: true });
            for (const inner of innerEntries) {
              if (!inner.isDirectory()) continue;
              const innerDir = path.join(dayDir, inner.name);
              try {
                const innerFiles = await fs.readdir(innerDir);
                if (innerFiles.length === 0 && dayDate && dayDate < threshold) {
                  await fs.rmdir(innerDir);
                  console.log(`🧺 Removed old empty complaint folder: ${innerDir}`);
                }
              } catch (err) {
                console.warn('⚠️ Gagal memeriksa/menghapus folder complaint:', innerDir, err.message || err);
              }
            }
          }

          const files = await fs.readdir(dayDir);
          // Hanya hapus folder hari yang kosong DAN lebih tua dari 2 bulan
          if (files.length === 0 && dayDate && dayDate < threshold) {
            await fs.rmdir(dayDir);
            console.log(`🧺 Removed old empty day folder: ${dayDir}`);
          }
        } catch (err) {
          console.warn('⚠️ Gagal memeriksa/menghapus folder hari:', dayDir, err.message || err);
        }
      }

      // Setelah mencoba menghapus folder hari, cek apakah folder bulan kosong dan lebih tua dari 2 bulan
      try {
        const remaining = await fs.readdir(monthDir);
        if (remaining.length === 0 && monthDate && monthDate < threshold) {
          await fs.rmdir(monthDir);
          console.log(`🧺 Removed old empty month folder: ${monthDir}`);
        }
      } catch (err) {
        console.warn('⚠️ Gagal memeriksa/menghapus folder bulan:', monthDir, err.message || err);
      }
    }
  }
}

async function cleanOldAttendancePhotos() {
  const pool = new Pool(dbConfig);

  console.log('🔌 Connecting to PostgreSQL database for file cleanup...');

  const client = await pool.connect();

  try {
    // Pastikan struktur folder untuk hari ini sudah siap (bulan/tanggal dinamis)
    await ensureTodayFolders();

    console.log('✅ Connected. Searching for outlet_attendance rows older than 2 months with photos...');

    const { rows } = await client.query(
      `SELECT id, check_in_photo, check_out_photo
       FROM outlet_attendance
       WHERE created_at < NOW() - INTERVAL '2 months'
         AND (check_in_photo IS NOT NULL OR check_out_photo IS NOT NULL)`
    );

    if (rows.length === 0) {
      console.log('ℹ️ No old attendance photos to clean.');
    }

    const ids = [];
    const pathsToDelete = [];

    for (const row of rows) {
      ids.push(row.id);

      if (row.check_in_photo && typeof row.check_in_photo === 'string') {
        pathsToDelete.push(row.check_in_photo);
      }
      if (row.check_out_photo && typeof row.check_out_photo === 'string') {
        pathsToDelete.push(row.check_out_photo);
      }
    }

    console.log(`📄 Found ${rows.length} attendance rows, total ${pathsToDelete.length} photo paths to process.`);

    // Delete physical files under public/uploads/absence and related paths
    for (const p of pathsToDelete) {
      if (typeof p !== 'string') continue;
      if (!p.startsWith('/uploads/absence/')) continue;

      const rel = p.replace(/^\//, '');
      const fullPath = path.join(process.cwd(), 'public', rel);

      try {
        await fs.unlink(fullPath);
        console.log(`🗑️ Deleted file: ${fullPath}`);
      } catch (err) {
        if (err && err.code === 'ENOENT') {
          console.log(`⚠️ File already missing (ENOENT), skipping: ${fullPath}`);
        } else {
          console.warn(`⚠️ Failed to delete file ${fullPath}:`, err.message || err);
        }
      }
    }

    if (ids.length > 0) {
      console.log('🧹 Nulling check_in_photo and check_out_photo columns for affected rows...');

      await client.query(
        `UPDATE outlet_attendance
         SET check_in_photo = NULL,
             check_out_photo = NULL,
             updated_at = NOW()
         WHERE id = ANY($1::uuid[])`,
        [ids]
      );

      console.log(`✅ Cleaned photo columns for ${ids.length} attendance rows.`);
    } else {
      console.log('ℹ️ No attendance row IDs collected; skipping attendance update.');
    }

    // Tambahan: bersihkan file lampiran kas (cash_ledger.file_attachment) yang lebih lama dari 2 bulan
    console.log('✅ Searching for cash_ledger attachments older than 2 months...');

    const cashRes = await client.query(
      `SELECT id, file_attachment
       FROM cash_ledger
       WHERE created_at < NOW() - INTERVAL '2 months'
         AND file_attachment IS NOT NULL`
    );

    const cashIds = [];
    const cashPathsToDelete = [];

    for (const row of cashRes.rows) {
      cashIds.push(row.id);
      if (row.file_attachment && typeof row.file_attachment === 'string') {
        cashPathsToDelete.push(row.file_attachment);
      }
    }

    console.log(
      `📄 Found ${cashRes.rows.length} cash_ledger rows, total ${cashPathsToDelete.length} attachment paths to process.`
    );

    for (const p of cashPathsToDelete) {
      if (typeof p !== 'string') continue;
      if (!p.startsWith('/uploads/kas/')) continue;

      const rel = p.replace(/^\//, '');
      const fullPath = path.join(process.cwd(), 'public', rel);

      try {
        await fs.unlink(fullPath);
        console.log(`🗑️ Deleted cash attachment file: ${fullPath}`);
      } catch (err) {
        if (err && err.code === 'ENOENT') {
          console.log(`⚠️ Cash attachment file already missing (ENOENT), skipping: ${fullPath}`);
        } else {
          console.warn(
            `⚠️ Failed to delete cash attachment file ${fullPath}:`,
            err.message || err
          );
        }
      }
    }

    if (cashIds.length > 0) {
      console.log('🧹 Nulling file_attachment column for affected cash_ledger rows...');

      await client.query(
        `UPDATE cash_ledger
         SET file_attachment = NULL,
             updated_at = NOW()
         WHERE id = ANY($1::uuid[])`,
        [cashIds]
      );

      console.log(`✅ Cleaned file_attachment for ${cashIds.length} cash_ledger rows.`);
    } else {
      console.log('ℹ️ No cash_ledger rows to clean.');
    }

    console.log('✅ Searching for warehouse_sale_complaint_item attachments older than 2 months...');

    const complaintRes = await client.query(
      `SELECT id, attachment_url
       FROM warehouse_sale_complaint_item
       WHERE created_at < NOW() - INTERVAL '2 months'
         AND attachment_url IS NOT NULL`
    );

    const complaintIds = [];
    const complaintPathsToDelete = [];

    for (const row of complaintRes.rows) {
      complaintIds.push(row.id);
      if (row.attachment_url && typeof row.attachment_url === 'string') {
        complaintPathsToDelete.push(row.attachment_url);
      }
    }

    console.log(
      `📄 Found ${complaintRes.rows.length} warehouse_sale_complaint_item rows, total ${complaintPathsToDelete.length} attachment paths to process.`
    );

    for (const p of complaintPathsToDelete) {
      if (typeof p !== 'string') continue;
      if (!p.startsWith('/uploads/complaint/')) continue;

      const rel = p.replace(/^\//, '');
      const fullPath = path.join(process.cwd(), 'public', rel);

      try {
        await fs.unlink(fullPath);
        console.log(`🗑️ Deleted complaint attachment file: ${fullPath}`);
      } catch (err) {
        if (err && err.code === 'ENOENT') {
          console.log(`⚠️ Complaint attachment file already missing (ENOENT), skipping: ${fullPath}`);
        } else {
          console.warn(
            `⚠️ Failed to delete complaint attachment file ${fullPath}:`,
            err.message || err
          );
        }
      }
    }

    if (complaintIds.length > 0) {
      console.log('🧹 Nulling attachment_url column for affected warehouse_sale_complaint_item rows...');

      await client.query(
        `UPDATE warehouse_sale_complaint_item
         SET attachment_url = NULL,
             updated_at = NOW()
         WHERE id = ANY($1::uuid[])`,
        [complaintIds]
      );

      console.log(`✅ Cleaned attachment_url for ${complaintIds.length} warehouse_sale_complaint_item rows.`);
    } else {
      console.log('ℹ️ No warehouse_sale_complaint_item rows to clean.');
    }

    // Setelah update DB dan penghapusan file, coba bersihkan folder kosong
    await cleanEmptyAbsenceFolders();
  } catch (error) {
    console.error('❌ Error while cleaning old attendance photos:', error);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
    console.log('🔌 Database connection closed.');
  }
}

// Run the cleanup when this script is executed directly
cleanOldAttendancePhotos().catch((err) => {
  console.error('❌ Unexpected error in cleanup script:', err);
  process.exitCode = 1;
});