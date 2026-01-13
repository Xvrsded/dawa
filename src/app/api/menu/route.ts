import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET() {
  try {
    const result = await query(`
      SELECT 
        m.id,
        m.name,
        m.description,
        m.image,
        m.unit_id,
        m.menu_category_id,
        mc.name as category_name,
        m.created_at,
        m.updated_at,
        m.archived
      FROM menu m
      LEFT JOIN menu_category mc ON m.menu_category_id = mc.id
      WHERE m.archived = FALSE
      ORDER BY m.created_at DESC
    `);
    
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching menus:', error);
    return NextResponse.json({ error: 'Failed to fetch menus' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { unit_id, menu_category_id, name, description, image } = await request.json();
    
    if (!name) {
      return NextResponse.json({ error: 'Menu name is required' }, { status: 400 });
    }
    
    const result = await query(`
      INSERT INTO menu (unit_id, menu_category_id, name, description, image, archived)
      VALUES ($1, $2, $3, $4, $5, FALSE)
      RETURNING *
    `, [unit_id || null, menu_category_id || null, name, description || null, image || null]);
    
    console.log('Menu created successfully:', result[0]);
    return NextResponse.json(result[0]);
  } catch (error) {
    console.error('Error creating menu:', error);
    return NextResponse.json({ error: 'Failed to create menu' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { id, archived } = await request.json();
    
    if (!id) {
      return NextResponse.json({ error: 'Menu ID is required' }, { status: 400 });
    }
    
    const result = await query(`
      UPDATE menu 
      SET archived = $1, updated_at = NOW()
      WHERE id = $2
      RETURNING *
    `, [archived, id]);
    
    if (result.length === 0) {
      return NextResponse.json({ error: 'Menu not found' }, { status: 404 });
    }
    
    return NextResponse.json(result[0]);
  } catch (error) {
    console.error('Error updating menu:', error);
    return NextResponse.json({ error: 'Failed to update menu' }, { status: 500 });
  }
}
