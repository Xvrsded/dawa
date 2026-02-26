import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import path from 'path';
import { promises as fs } from 'fs';
import sharp from 'sharp';

export const runtime = 'nodejs';

interface Item {
  id: string;
  unit_id: string | null;
  menu_category_id: string;
  name: string;
  description: string | null;
  image: string | null;
  created_at: string;
  updated_at: string;
}

export async function GET() {
  try {
    console.log('Fetching menu items from database...');

    // Cek apakah tabel menu ada terlebih dahulu
    try {
      const tableCheck = await query(`
        SELECT column_name, data_type 
        FROM information_schema.columns 
        WHERE table_name = 'menu'
        ORDER BY ordinal_position
      `);
      console.log('Menu table structure:', tableCheck);
    } catch (tableError) {
      console.error('Error checking menu table structure:', tableError);
    }

    // Fetch data dari tabel menu dengan JOIN ke menu_category dan unit
    const menuItems = await query(`
      SELECT 
        m.id,
        m.name,
        m.description,
        m.image,
        m.unit_id,
        m.menu_category_id,
        m.created_at,
        m.updated_at,
        mc.name as category_name,
        u.name as unit_name
      FROM menu m
      LEFT JOIN menu_category mc ON m.menu_category_id = mc.id
      LEFT JOIN unit u ON m.unit_id = u.id
      ORDER BY m.created_at DESC
    `);

    console.log('Successfully fetched', menuItems.length, 'menu items');
    console.log('Menu sample:', menuItems[0]);

    return NextResponse.json(menuItems);
  } catch (error) {
    console.error('Error fetching menu items:', error);
    return NextResponse.json({ error: `Failed to fetch menu items: ${error instanceof Error ? error.message : 'Unknown error'}` }, { status: 500 });
  }
}

async function saveImageFile(imageFile: File): Promise<string | null> {
  const bytes = await imageFile.arrayBuffer();
  const buffer = Buffer.from(bytes);

  let workBuffer: Buffer = buffer;
  try {
    workBuffer = await sharp(buffer)
      .rotate()
      .resize({ width: 1280, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch { }

  const ext = '.webp';
  const baseName = path.basename(imageFile.name, path.extname(imageFile.name));
  const safeBase = baseName.replace(/[^a-zA-Z0-9-_]/g, '') || 'menu-image';
  const fileName = `${safeBase}-${Date.now()}${ext}`.toLowerCase();

  const publicDir = path.join(process.cwd(), 'public', 'uploads', 'menu');

  try {
    await fs.mkdir(publicDir, { recursive: true });
    const fullPath = path.join(publicDir, fileName);
    await fs.writeFile(fullPath, workBuffer);

    // Path publik yang bisa dipakai di <img src="..." />
    return `/uploads/menu/${fileName}`;
  } catch (err: any) {
    // Di environment serverless / production tertentu (mis. Vercel), filesystem bisa read-only (EROFS).
    // Dalam kasus ini kita tidak ingin gagal total saat membuat produk, jadi kita skip penyimpanan
    // file lokal dan kembalikan null agar produk tetap bisa dibuat tanpa gambar baru.
    if (err && (err.code === 'EROFS' || err.code === 'EACCES')) {
      console.warn('saveImageFile: filesystem is read-only, skipping image write.', {
        code: err.code,
        message: err.message,
      });
      return null;
    }

    // Untuk error lain, tetap lempar supaya bisa dilihat di log
    throw err;
  }
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const unit_id = formData.get('unit_id') as string | null;
    const menu_category_id = formData.get('menu_category_id') as string | null;
    const name = (formData.get('name') as string | null) || '';
    const description = (formData.get('description') as string | null) || null;
    const existingImagePath = (formData.get('image') as string | null) || null;
    const imageFile = formData.get('image_file') as File | null;

    console.log('Creating menu item with data (multipart):', {
      unit_id,
      menu_category_id,
      name,
      description,
      existingImagePath,
      hasImageFile: !!imageFile,
    });

    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    }

    if (!menu_category_id) {
      return NextResponse.json({ error: 'Menu category ID is required' }, { status: 400 });
    }

    const finalName = name.trim();

    // Cegah duplikat NAMA MENU
    const dupNameCheck = await query(
      `SELECT 1
       FROM menu
       WHERE LOWER(TRIM(name)) = LOWER($1)
         AND COALESCE(archived, FALSE) = FALSE
       LIMIT 1`,
      [finalName]
    );
    if (dupNameCheck.length > 0) {
      return NextResponse.json({ error: 'Nama menu sudah digunakan. Harap gunakan nama lain agar tidak terjadi kebingungan.' }, { status: 400 });
    }

    let imagePath: string | null = existingImagePath;

    // Simpan file gambar ke folder lokal jika dikirim
    if (imageFile && typeof imageFile !== 'string') {
      imagePath = await saveImageFile(imageFile);
    }

    console.log('Attempting to insert into menu table...');
    const result = await query(
      'INSERT INTO menu (unit_id, menu_category_id, name, description, image, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, NOW(), NOW()) RETURNING id, unit_id, menu_category_id, name, description, image, created_at, updated_at',
      [unit_id || null, menu_category_id, finalName, description || null, imagePath]
    );

    console.log('Menu item created successfully:', result[0]);
    return NextResponse.json(result[0], { status: 201 });
  } catch (error) {
    console.error('Error creating menu item:', error);
    console.error('Error details:', {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined
    });
    return NextResponse.json({
      error: `Failed to create menu item: ${error instanceof Error ? error.message : 'Unknown error'}`
    }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const formData = await request.formData();
    const id = (formData.get('id') as string | null) || '';
    const unit_id = formData.get('unit_id') as string | null;
    const menu_category_id = formData.get('menu_category_id') as string | null;
    const name = (formData.get('name') as string | null) || '';
    const description = (formData.get('description') as string | null) || null;
    const existingImagePath = (formData.get('image') as string | null) || null;
    const imageFile = formData.get('image_file') as File | null;

    console.log('Updating menu item (multipart):', {
      id,
      unit_id,
      menu_category_id,
      name,
      description,
      existingImagePath,
      hasImageFile: !!imageFile,
    });

    if (!id || !name || !name.trim()) {
      return NextResponse.json({ error: 'ID and Name are required' }, { status: 400 });
    }

    const finalName = name.trim();

    // Cegah duplikat NAMA MENU saat update
    const dupNameCheck = await query(
      `SELECT 1
       FROM menu
       WHERE LOWER(TRIM(name)) = LOWER($1)
         AND id != $2
         AND COALESCE(archived, FALSE) = FALSE
       LIMIT 1`,
      [finalName, id]
    );
    if (dupNameCheck.length > 0) {
      return NextResponse.json({ error: 'Nama menu sudah digunakan. Harap gunakan nama lain agar tidak terjadi kebingungan.' }, { status: 400 });
    }

    let imagePath: string | null = existingImagePath;

    // Jika ada file baru, simpan ke folder lokal dan override path lama
    if (imageFile && typeof imageFile !== 'string') {
      imagePath = await saveImageFile(imageFile);
    }

    const result = await query(
      'UPDATE menu SET unit_id = $1, menu_category_id = $2, name = $3, description = $4, image = $5, updated_at = NOW() WHERE id = $6 RETURNING id, unit_id, menu_category_id, name, description, image, created_at, updated_at',
      [unit_id || null, menu_category_id, finalName, description || null, imagePath, id]
    );

    if (result.length === 0) {
      return NextResponse.json({ error: 'Menu item not found' }, { status: 404 });
    }

    console.log('Menu item updated successfully:', result[0]);
    return NextResponse.json(result[0]);
  } catch (error) {
    console.error('Error updating menu item:', error);
    return NextResponse.json({
      error: `Failed to update menu item: ${error instanceof Error ? error.message : 'Unknown error'}`
    }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { id } = await request.json();
    console.log('Deleting menu item:', id);

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    }

    // Cek apakah menu pernah dipakai di transaksi
    const txUsageResult = await query(
      'SELECT COUNT(*) AS usage_count FROM transaction_item WHERE menu_id = $1',
      [id]
    );

    const usageCount = Number(txUsageResult?.[0]?.usage_count ?? 0);

    // Di kedua kasus (punya transaksi atau tidak), kita TIDAK akan menghapus row menu
    // untuk menghindari pelanggaran foreign key. Kita hanya melakukan soft delete
    // dengan meng-set archived = TRUE.

    // Jika belum pernah dipakai di transaksi, optional: bersihkan recipe & recipe_item
    if (usageCount === 0) {
      await query(
        'DELETE FROM recipe_item WHERE recipe_id IN (SELECT id FROM recipe WHERE menu_id = $1)',
        [id]
      );

      await query(
        'DELETE FROM recipe WHERE menu_id = $1',
        [id]
      );
    }

    const result = await query(
      'UPDATE menu SET archived = TRUE, updated_at = NOW() WHERE id = $1 RETURNING id',
      [id]
    );

    if (result.length === 0) {
      return NextResponse.json({ error: 'Menu item not found' }, { status: 404 });
    }

    console.log('Menu item soft-deleted (archived). Has transaction history?:', usageCount > 0, result[0]);

    return NextResponse.json({
      message:
        usageCount > 0
          ? 'Produk sudah pernah dipakai di transaksi sehingga tidak bisa dihapus permanen. Produk berhasil diarsip dan tidak akan muncul di daftar produk.'
          : 'Produk berhasil dihapus (soft delete) dan tidak akan muncul di daftar produk.',
      id: result[0].id,
      hasTransactionHistory: usageCount > 0,
    });
  } catch (error) {
    console.error('Error deleting menu item:', error);
    return NextResponse.json({
      error: `Failed to delete menu item: ${error instanceof Error ? error.message : 'Unknown error'}`
    }, { status: 500 });
  }
}

