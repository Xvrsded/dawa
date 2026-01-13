import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const recipe_id = searchParams.get('recipe_id');
    const include_archived = searchParams.get('include_archived');
    const page = searchParams.get('page'); // Untuk RecipePage
    const limit = searchParams.get('limit'); // Untuk RecipePage
    const search = searchParams.get('search'); // Untuk RecipePage
    const item_type = searchParams.get('item_type'); // Untuk RecipePage
    const is_optional = searchParams.get('is_optional'); // Untuk RecipePage
    const source = searchParams.get('source'); // 'recipe_page' atau 'product_list'
    
    console.log('Fetching recipe items from database...', `source: ${source || 'default'}`, recipe_id ? `for recipe_id: ${recipe_id}` : 'all');
    
    let queryText = `
      SELECT 
        ri.id,
        ri.recipe_id,
        ri.item_id,
        i.name AS item_name,
        ri.unit_id,
        u.name AS unit_name,
        ri.item_type,
        ri.is_optional,
        ri.parent_item_id,
        ri.qty,
        ri.qty_per_kg,
        ri.unit_cost_per_kg,
        ri.cost_per_qty,
        ri.note,
        ri.created_at,
        ri.updated_at,
        ri.archived
      FROM recipe_item ri
      LEFT JOIN item i ON ri.item_id = i.id AND COALESCE(i.archived, FALSE) = FALSE
      LEFT JOIN unit u ON ri.unit_id = u.id AND COALESCE(u.archived, FALSE) = FALSE
      WHERE 1=1
    `;
    
    const queryParams: any[] = [];
    
    // Filter berdasarkan recipe_id (ProductListPage untuk soft delete cascade)
    if (recipe_id) {
      queryText += ` AND ri.recipe_id = $${queryParams.length + 1}`;
      queryParams.push(recipe_id);
      
      // Jika dari ProductListPage untuk cloning, include archived
      if (include_archived === 'true') {
        console.log('Including archived items for cloning');
      } else {
        // Default untuk RecipePage: hanya active items
        queryText += ` AND COALESCE(ri.archived, FALSE) = FALSE`;
      }
    } else {
      // Jika tidak ada recipe_id, default hanya active items (RecipePage)
      queryText += ` AND COALESCE(ri.archived, FALSE) = FALSE`;
    }
    
    // Filter tambahan untuk RecipePage
    if (item_type) {
      queryText += ` AND ri.item_type = $${queryParams.length + 1}`;
      queryParams.push(item_type);
    }
    
    if (is_optional !== null) {
      queryText += ` AND ri.is_optional = $${queryParams.length + 1}`;
      queryParams.push(is_optional === 'true');
    }
    
    if (search) {
      queryText += ` AND (i.name ILIKE $${queryParams.length + 1} OR ri.note ILIKE $${queryParams.length + 1})`;
      queryParams.push(`%${search}%`);
    }
    
    queryText += ` ORDER BY ri.created_at ASC`;
    
    // Pagination untuk RecipePage
    if (limit) {
      const offset = page ? (parseInt(page) - 1) * parseInt(limit) : 0;
      queryText += ` LIMIT $${queryParams.length + 1} OFFSET $${queryParams.length + 2}`;
      queryParams.push(parseInt(limit), offset);
    }
    
    const result = await query(queryText, queryParams);

    console.log('Successfully fetched', result.length, 'recipe items');
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching recipe items:', error);
    return NextResponse.json({ error: `Failed to fetch recipe items: ${error instanceof Error ? error.message : 'Unknown error'}` }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const {
      recipe_id,
      item_id,
      unit_id,
      item_type,
      is_optional = false,
      parent_item_id = null,
      qty = null,
      qty_per_kg = null,
      unit_cost_per_kg = null,
      cost_per_qty = null,
      note = null
    } = await request.json();

    if (!recipe_id || !item_id) {
      return NextResponse.json({ 
        error: 'recipe_id and item_id are required' 
      }, { status: 400 });
    }

    // unit_id is optional - allow null values

    console.log('Creating recipe item:', {
      recipe_id,
      item_id,
      unit_id,
      item_type,
      is_optional,
      parent_item_id,
      qty,
      qty_per_kg,
      unit_cost_per_kg,
      cost_per_qty,
      note
    });

    const result = await query(`
      INSERT INTO recipe_item (
        recipe_id, item_id, unit_id, item_type, is_optional, parent_item_id,
        qty, qty_per_kg, unit_cost_per_kg, cost_per_qty, note, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), NOW())
      RETURNING id, recipe_id, item_id, unit_id, item_type, is_optional, parent_item_id,
                qty, qty_per_kg, unit_cost_per_kg, cost_per_qty, note, created_at, updated_at
    `, [
      recipe_id, item_id, unit_id, item_type, is_optional, parent_item_id,
      qty, qty_per_kg, unit_cost_per_kg, cost_per_qty, note
    ]);
    
    console.log('Recipe item created successfully:', result[0]);
    return NextResponse.json(result[0], { status: 201 });
  } catch (error) {
    console.error('Error creating recipe item:', error);
    return NextResponse.json({ 
      error: `Failed to create recipe item: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const {
      id,
      recipe_id,
      item_id,
      unit_id,
      item_type,
      is_optional = false,
      parent_item_id = null,
      qty = null,
      qty_per_kg = null,
      unit_cost_per_kg = null,
      cost_per_qty = null,
      note = null,
      archived = false
    } = await request.json();

    if (!id) {
      return NextResponse.json({ 
        error: 'id is required for update' 
      }, { status: 400 });
    }

    // Check if this is a soft delete operation (only id and archived provided)
    const isSoftDelete = archived === true && 
      !recipe_id && !item_id && !unit_id && !item_type;

    if (isSoftDelete) {
      console.log('Soft deleting recipe item:', id);
      const result = await query(
        'UPDATE recipe_item SET archived = TRUE, updated_at = NOW() WHERE id = $1 AND COALESCE(archived, FALSE) = FALSE RETURNING id',
        [id]
      );
      
      if (result.length === 0) {
        return NextResponse.json({ error: 'Recipe item not found or already archived' }, { status: 404 });
      }
      
      console.log('Recipe item soft deleted successfully:', id);
      return NextResponse.json({ message: 'Archived', id: result[0].id });
    }

    // Regular update - require all fields
    if (!recipe_id || !item_id || !unit_id || !item_type) {
      return NextResponse.json({ 
        error: 'recipe_id, item_id, unit_id, and item_type are required for update' 
      }, { status: 400 });
    }

    console.log('Updating recipe item:', {
      id,
      recipe_id,
      item_id,
      unit_id,
      item_type,
      is_optional,
      parent_item_id,
      qty,
      qty_per_kg,
      unit_cost_per_kg,
      cost_per_qty,
      note
    });

    const result = await query(`
      UPDATE recipe_item 
      SET recipe_id = $1, item_id = $2, unit_id = $3, item_type = $4, is_optional = $5, 
          parent_item_id = $6, qty = $7, qty_per_kg = $8, unit_cost_per_kg = $9, 
          cost_per_qty = $10, note = $11, updated_at = NOW()
      WHERE id = $12 AND COALESCE(archived, FALSE) = FALSE
      RETURNING id, recipe_id, item_id, unit_id, item_type, is_optional, parent_item_id,
                qty, qty_per_kg, unit_cost_per_kg, cost_per_qty, note, created_at, updated_at
    `, [
      recipe_id, item_id, unit_id, item_type, is_optional, parent_item_id,
      qty, qty_per_kg, unit_cost_per_kg, cost_per_qty, note, id
    ]);
    
    if (result.length === 0) {
      return NextResponse.json({ error: 'Recipe item not found or archived' }, { status: 404 });
    }
    
    console.log('Recipe item updated successfully:', result[0]);
    return NextResponse.json(result[0]);
  } catch (error) {
    console.error('Error updating recipe item:', error);
    return NextResponse.json({ 
      error: `Failed to update recipe item: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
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
