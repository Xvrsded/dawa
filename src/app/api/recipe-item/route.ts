import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const recipeId = searchParams.get('recipe_id');

    if (!recipeId) {
      const rows = await query(`
        SELECT 
          ri.id,
          ri.recipe_id,
          ri.item_id,
          i.name AS item_name,
          ri.unit_basic_id,
          u.name AS unit_basic_name,
          ri.item_type,
          ri.is_optional,
          ri.parent_item_id,
          ri.qty_basic,
          ri.cost_basic_per_qty,
          ri.unit_convert,
          ri.qty_convert,
          ri.cost_per_qty_convert,
          ri.note,
          ri.created_at,
          ri.updated_at
        FROM recipe_item ri
        LEFT JOIN item i ON ri.item_id = i.id
        LEFT JOIN unit u ON ri.unit_basic_id = u.id
        WHERE COALESCE(ri.archived, FALSE) = FALSE
        ORDER BY ri.created_at DESC
      `);
      return NextResponse.json(rows, {
        headers: {
          'Cache-Control': 'no-store, max-age=0',
        },
      });
    }

    const rows = await query(
      `SELECT 
        ri.id,
        ri.recipe_id,
        ri.item_id,
        i.name AS item_name,
        ri.unit_basic_id,
        u.name AS unit_basic_name,
        ri.item_type,
        ri.is_optional,
        ri.parent_item_id,
        ri.qty_basic,
        ri.cost_basic_per_qty,
        ri.unit_convert,
        ri.qty_convert,
        ri.cost_per_qty_convert,
        ri.note,
        ri.created_at,
        ri.updated_at
      FROM recipe_item ri
      LEFT JOIN item i ON ri.item_id = i.id
      LEFT JOIN unit u ON ri.unit_basic_id = u.id
      WHERE ri.recipe_id = $1 AND COALESCE(ri.archived, FALSE) = FALSE
      ORDER BY ri.created_at DESC`,
      [recipeId]
    );
    return NextResponse.json(rows, {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  } catch (error) {
    console.error('Error fetching recipe items:', error);
    return NextResponse.json({ error: 'Failed to fetch recipe items' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { 
      recipe_id, 
      item_id, 
      unit_basic_id, 
      item_type = 'RAW_MATERIAL',
      is_optional = false,
      parent_item_id,
      qty_basic, 
      cost_basic_per_qty, 
      unit_convert,
      qty_convert,
      cost_per_qty_convert, 
      note 
    } = await request.json();
    
    if (!recipe_id || !item_id || !unit_basic_id) {
      return NextResponse.json({ error: 'recipe_id, item_id, unit_basic_id are required' }, { status: 400 });
    }
    
    const rows = await query(
      `INSERT INTO recipe_item (recipe_id, item_id, unit_basic_id, item_type, is_optional, parent_item_id, qty_basic, cost_basic_per_qty, unit_convert, qty_convert, cost_per_qty_convert, note, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12, NOW(), NOW())
       RETURNING id, recipe_id, item_id, unit_basic_id, item_type, is_optional, parent_item_id, qty_basic, cost_basic_per_qty, unit_convert, qty_convert, cost_per_qty_convert, note, created_at, updated_at`,
      [
        recipe_id, 
        item_id, 
        unit_basic_id, 
        item_type, 
        is_optional, 
        parent_item_id || null, 
        qty_basic ?? null, 
        cost_basic_per_qty ?? null, 
        unit_convert ?? null,
        qty_convert ?? null,
        cost_per_qty_convert ?? null, 
        note ?? null
      ]
    );
    return NextResponse.json(rows[0], { status: 201 });
  } catch (error) {
    console.error('Error creating recipe item:', error);
    return NextResponse.json({ error: 'Failed to create recipe item' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { 
      id, 
      recipe_id, 
      item_id, 
      unit_basic_id, 
      item_type, 
      is_optional, 
      parent_item_id, 
      qty_basic, 
      cost_basic_per_qty, 
      unit_convert,
      qty_convert,
      cost_per_qty_convert, 
      note 
    } = await request.json();
    
    if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 });
    
    // Get current item to check if structural fields changed
    const currentItem = await query(
      'SELECT recipe_id, item_id, unit_basic_id, item_type, parent_item_id FROM recipe_item WHERE id = $1 AND COALESCE(archived, FALSE) = FALSE',
      [id]
    );
    
    if (currentItem.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    
    const current = currentItem[0];
    
    // Check if structural fields that require soft delete changed
    const structuralFieldsChanged = 
      (recipe_id !== undefined && recipe_id !== current.recipe_id) ||
      (item_id !== undefined && item_id !== current.item_id) ||
      (unit_basic_id !== undefined && unit_basic_id !== current.unit_basic_id) ||
      (item_type !== undefined && item_type !== current.item_type) ||
      (parent_item_id !== undefined && parent_item_id !== current.parent_item_id);
    
    if (structuralFieldsChanged) {
      // Soft delete the old record
      await query('UPDATE recipe_item SET archived = TRUE, updated_at = NOW() WHERE id = $1', [id]);
      
      // Create new record with updated values
      const newRecord = await query(
        `INSERT INTO recipe_item (recipe_id, item_id, unit_basic_id, item_type, is_optional, parent_item_id, qty_basic, cost_basic_per_qty, unit_convert, qty_convert, cost_per_qty_convert, note, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12, NOW(), NOW())
         RETURNING id, recipe_id, item_id, unit_basic_id, item_type, is_optional, parent_item_id, qty_basic, cost_basic_per_qty, unit_convert, qty_convert, cost_per_qty_convert, note, created_at, updated_at`,
        [
          recipe_id ?? current.recipe_id, 
          item_id ?? current.item_id, 
          unit_basic_id ?? current.unit_basic_id, 
          item_type ?? current.item_type, 
          is_optional ?? false, 
          parent_item_id ?? current.parent_item_id, 
          qty_basic ?? null, 
          cost_basic_per_qty ?? null, 
          unit_convert ?? null,
          qty_convert ?? null,
          cost_per_qty_convert ?? null, 
          note ?? null
        ]
      );
      return NextResponse.json(newRecord[0]);
    } else {
      // Only update non-structural fields
      const rows = await query(
        `UPDATE recipe_item
         SET is_optional=$1, qty_basic=$2, cost_basic_per_qty=$3, unit_convert=$4, qty_convert=$5, cost_per_qty_convert=$6, note=$7, updated_at=NOW()
         WHERE id=$8
         RETURNING id, recipe_id, item_id, unit_basic_id, item_type, is_optional, parent_item_id, 
                  qty_basic, cost_basic_per_qty, unit_convert, qty_convert, cost_per_qty_convert, note, created_at, updated_at`,
        [
          is_optional ?? false, 
          qty_basic ?? null, 
          cost_basic_per_qty ?? null, 
          unit_convert ?? null,
          qty_convert ?? null,
          cost_per_qty_convert ?? null, 
          note ?? null, 
          id
        ]
      );
      return NextResponse.json(rows[0]);
    }
  } catch (error) {
    console.error('Error updating recipe item:', error);
    return NextResponse.json({ error: 'Failed to update recipe item' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { id } = await request.json();
    if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 });
    
    // Soft delete instead of hard delete
    const rows = await query(
      'UPDATE recipe_item SET archived = TRUE, updated_at = NOW() WHERE id = $1 AND COALESCE(archived, FALSE) = FALSE RETURNING id',
      [id]
    );
    
    if (rows.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ message: 'Archived', id: rows[0].id });
  } catch (error) {
    console.error('Error archiving recipe item:', error);
    return NextResponse.json({ error: 'Failed to archive recipe item' }, { status: 500 });
  }
}

