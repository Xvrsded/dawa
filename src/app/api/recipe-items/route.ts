import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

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
        ri.unit_basic_id,
        u.name AS unit_basic_name,
        u.code AS unit_basic_code,
        ri.item_type,
        ri.is_optional,
        ri.parent_item_id,
        ri.qty_basic,
        ri.cost_basic_per_qty,
        ri.unit_convert,
        uc.name AS unit_convert_name,
        uc.code AS unit_convert_code,
        ri.qty_convert,
        ri.cost_per_qty_convert,
        ri.note,
        ri.created_at,
        ri.updated_at,
        ri.archived
      FROM recipe_item ri
      LEFT JOIN item i ON ri.item_id = i.id
      LEFT JOIN unit u ON ri.unit_basic_id = u.id AND COALESCE(u.archived, FALSE) = FALSE
      LEFT JOIN unit uc ON ri.unit_convert = uc.id AND COALESCE(uc.archived, FALSE) = FALSE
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
    return NextResponse.json(result, {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    });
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
      unit_basic_id,
      item_type,
      is_optional = false,
      parent_item_id = null,
      qty_basic = null,
      cost_basic_per_qty = null,
      unit_convert = null,
      qty_convert = null,
      cost_per_qty_convert = null,
      note = null
    } = await request.json();

    if (!recipe_id || !item_id) {
      return NextResponse.json({ 
        error: 'recipe_id and item_id are required' 
      }, { status: 400 });
    }

    // Validate and handle null values for required fields
    const validatedQtyBasic = qty_basic !== null && qty_basic !== undefined ? qty_basic : 0;
    const validatedCostBasicPerQty = cost_basic_per_qty !== null && cost_basic_per_qty !== undefined ? cost_basic_per_qty : 0;
    const validatedQtyConvert = qty_convert !== null && qty_convert !== undefined ? qty_convert : 0;
    const validatedCostPerQtyConvert = cost_per_qty_convert !== null && cost_per_qty_convert !== undefined ? cost_per_qty_convert : 0;

    console.log('Validated values:', {
      qty_basic: validatedQtyBasic,
      cost_basic_per_qty: validatedCostBasicPerQty,
      qty_convert: validatedQtyConvert,
      cost_per_qty_convert: validatedCostPerQtyConvert
    });

    // unit_basic_id is optional - allow null values

    console.log('Creating recipe item:', {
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
    });

    const result = await query(`
      INSERT INTO recipe_item (
        recipe_id, item_id, unit_basic_id, item_type, is_optional, parent_item_id,
        qty_basic, cost_basic_per_qty, unit_convert, qty_convert, cost_per_qty_convert, note, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW(), NOW())
      RETURNING id, recipe_id, item_id, unit_basic_id, item_type, is_optional, parent_item_id,
                qty_basic, cost_basic_per_qty, unit_convert, qty_convert, cost_per_qty_convert, note, created_at, updated_at
    `, [
      recipe_id, item_id, unit_basic_id, item_type, is_optional, parent_item_id,
      validatedQtyBasic, validatedCostBasicPerQty, unit_convert, validatedQtyConvert, validatedCostPerQtyConvert, note
    ]);
    
    // Fetch the created item with unit names
    const createdItem = await query(`
      SELECT 
        ri.id,
        ri.recipe_id,
        ri.item_id,
        i.name AS item_name,
        ri.unit_basic_id,
        u.name AS unit_basic_name,
        u.code AS unit_basic_code,
        ri.item_type,
        ri.is_optional,
        ri.parent_item_id,
        ri.qty_basic,
        ri.cost_basic_per_qty,
        ri.unit_convert,
        uc.name AS unit_convert_name,
        uc.code AS unit_convert_code,
        ri.qty_convert,
        ri.cost_per_qty_convert,
        ri.note,
        ri.created_at,
        ri.updated_at,
        ri.archived
      FROM recipe_item ri
      LEFT JOIN item i ON ri.item_id = i.id
      LEFT JOIN unit u ON ri.unit_basic_id = u.id AND COALESCE(u.archived, FALSE) = FALSE
      LEFT JOIN unit uc ON ri.unit_convert = uc.id AND COALESCE(uc.archived, FALSE) = FALSE
      WHERE ri.id = $1
    `, [result[0].id]);
    
    console.log('Recipe item created successfully:', createdItem[0]);
    return NextResponse.json(createdItem[0], { status: 201 });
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
      unit_basic_id,
      item_type,
      is_optional = false,
      parent_item_id = null,
      qty_basic = null,
      cost_basic_per_qty = null,
      unit_convert = null,
      qty_convert = null,
      cost_per_qty_convert = null,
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
      !recipe_id && !item_id && !unit_basic_id && !item_type;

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
    if (!recipe_id || !item_id || !unit_basic_id || !item_type) {
      return NextResponse.json({ 
        error: 'recipe_id, item_id, unit_basic_id, and item_type are required for update' 
      }, { status: 400 });
    }

    console.log('Updating recipe item:', {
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
    });

    const result = await query(`
      UPDATE recipe_item 
      SET recipe_id = $1, item_id = $2, unit_basic_id = $3, item_type = $4, is_optional = $5, 
          parent_item_id = $6, qty_basic = $7, cost_basic_per_qty = $8, unit_convert = $9, 
          qty_convert = $10, cost_per_qty_convert = $11, note = $12, updated_at = NOW()
      WHERE id = $13 AND COALESCE(archived, FALSE) = FALSE
      RETURNING id, recipe_id, item_id, unit_basic_id, item_type, is_optional, parent_item_id,
                qty_basic, cost_basic_per_qty, unit_convert, qty_convert, cost_per_qty_convert, note, created_at, updated_at
    `, [
      recipe_id, item_id, unit_basic_id, item_type, is_optional, parent_item_id,
      qty_basic, cost_basic_per_qty, unit_convert, qty_convert, cost_per_qty_convert, note, id
    ]);
    
    // Fetch the updated item with unit names
    const updatedItem = await query(`
      SELECT 
        ri.id,
        ri.recipe_id,
        ri.item_id,
        i.name AS item_name,
        ri.unit_basic_id,
        u.name AS unit_basic_name,
        u.code AS unit_basic_code,
        ri.item_type,
        ri.is_optional,
        ri.parent_item_id,
        ri.qty_basic,
        ri.cost_basic_per_qty,
        ri.unit_convert,
        uc.name AS unit_convert_name,
        uc.code AS unit_convert_code,
        ri.qty_convert,
        ri.cost_per_qty_convert,
        ri.note,
        ri.created_at,
        ri.updated_at,
        ri.archived
      FROM recipe_item ri
      LEFT JOIN item i ON ri.item_id = i.id AND COALESCE(i.archived, FALSE) = FALSE
      LEFT JOIN unit u ON ri.unit_basic_id = u.id AND COALESCE(u.archived, FALSE) = FALSE
      LEFT JOIN unit uc ON ri.unit_convert = uc.id AND COALESCE(uc.archived, FALSE) = FALSE
      WHERE ri.id = $1
    `, [result[0].id]);
    
    if (result.length === 0) {
      return NextResponse.json({ error: 'Recipe item not found or archived' }, { status: 404 });
    }
    
    console.log('Recipe item updated successfully:', updatedItem[0]);
    return NextResponse.json(updatedItem[0]);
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
    
    // Hard delete - actually remove the record from database
    const rows = await query(
      'DELETE FROM recipe_item WHERE id = $1 RETURNING id',
      [id]
    );
    
    if (rows.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ message: 'Deleted', id: rows[0].id });
  } catch (error) {
    console.error('Error deleting recipe item:', error);
    return NextResponse.json({ error: 'Failed to delete recipe item' }, { status: 500 });
  }
}