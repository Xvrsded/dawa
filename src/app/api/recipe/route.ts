import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

interface Recipe {
  id: string;
  menu_id: string | null;
  name: string | null;
  total_cost: number | null;
  selling_price: number | null;
  head_cost: number | null;
  modal_plus_head: number | null;
  hpp_percent: number | null;
  created_at: string;
  updated_at: string;
  archived: boolean | null;
  menu_name?: string;
  category_name?: string | null;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const menu_id = searchParams.get('menu_id');
    const include_archived = searchParams.get('include_archived');
    const page = searchParams.get('page'); // Untuk RecipePage
    const limit = searchParams.get('limit'); // Untuk RecipePage
    const search = searchParams.get('search'); // Untuk RecipePage
    const source = searchParams.get('source'); // 'recipe_page' atau 'product_list'
    
    console.log('Fetching recipes from database...', `source: ${source || 'default'}`, menu_id ? `for menu_id: ${menu_id}` : 'all recipes', include_archived ? '(including archived)' : '(active only)');
    
    let queryText = `
      SELECT 
        r.id,
        r.menu_id,
        r.name,
        r.total_cost,
        r.selling_price,
        r.head_cost,
        r.modal_plus_head,
        r.hpp_percent,
        r.created_at,
        r.updated_at,
        r.archived,
        m.name AS menu_name,
        mc.name AS category_name
      FROM recipe r
      LEFT JOIN menu m ON r.menu_id = m.id AND COALESCE(m.archived, FALSE) = FALSE
      LEFT JOIN menu_category mc ON m.menu_category_id = mc.id AND COALESCE(mc.archived, FALSE) = FALSE
      WHERE 1=1
    `;
    
    const queryParams: any[] = [];
    
    // Filter berdasarkan menu_id (ProductListPage untuk soft delete cascade)
    if (menu_id) {
      queryText += ` AND r.menu_id = $${queryParams.length + 1}`;
      queryParams.push(menu_id);
    }
    
    // Filter archived berdasarkan kebutuhan
    if (include_archived === 'true') {
      console.log('Including archived recipes for cloning');
    } else {
      // Default untuk RecipePage dan ProductListPage: hanya active recipes
      queryText += ` AND COALESCE(r.archived, FALSE) = FALSE`;
    }
    
    // Filter tambahan untuk RecipePage
    if (search) {
      queryText += ` AND (r.name ILIKE $${queryParams.length + 1} OR m.name ILIKE $${queryParams.length + 1})`;
      queryParams.push(`%${search}%`);
    }
    
    queryText += ` ORDER BY r.created_at DESC`;
    
    // Pagination untuk RecipePage
    if (limit) {
      const offset = page ? (parseInt(page) - 1) * parseInt(limit) : 0;
      queryText += ` LIMIT $${queryParams.length + 1} OFFSET $${queryParams.length + 2}`;
      queryParams.push(parseInt(limit), offset);
    }
    
    const result = await query(queryText, queryParams);

    console.log('Successfully fetched', result.length, 'recipes');
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching recipes:', error);
    return NextResponse.json({ error: 'Failed to fetch recipes' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { menu_id, name, total_cost, selling_price, head_cost, modal_plus_head, hpp_percent, category_id } = await request.json();
    console.log('Creating recipe:', name);

    let finalMenuId = menu_id || null;

    // Jika category_id diberikan dan belum ada menu_id, buat menu baru agar bisa ter-join ke kategori
    if (!finalMenuId && category_id) {
      const menuResult = await query(
        'INSERT INTO menu (name, menu_category_id, created_at, updated_at) VALUES ($1, $2, NOW(), NOW()) RETURNING id',
        [name || null, category_id]
      );

      if (menuResult && menuResult[0]?.id) {
        finalMenuId = menuResult[0].id;
      }
    }

    const result = await query(
      'INSERT INTO recipe (menu_id, name, total_cost, selling_price, head_cost, modal_plus_head, hpp_percent, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW()) RETURNING id, menu_id, name, total_cost, selling_price, head_cost, modal_plus_head, hpp_percent, created_at, updated_at',
      [finalMenuId, name || null, total_cost || null, selling_price || null, head_cost || null, modal_plus_head || null, hpp_percent || null]
    );
    
    console.log('Recipe created successfully:', result[0]);
    return NextResponse.json(result[0], { status: 201 });
  } catch (error) {
    console.error('Error creating recipe:', error);
    return NextResponse.json({ 
      error: `Failed to create recipe: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { id, menu_id, name, total_cost, selling_price, head_cost, modal_plus_head, hpp_percent, menu_category_id, archived } = await request.json();
    console.log('Updating recipe:', id);
    console.log('Received hpp_percent:', hpp_percent, 'type:', typeof hpp_percent);

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    }

    // Check if this is a soft delete operation (only id and archived provided)
    if (archived === true && !menu_id && !name && !total_cost && !selling_price && !head_cost && !modal_plus_head && !hpp_percent) {
      console.log('Soft deleting recipe:', id);
      const result = await query(
        'UPDATE recipe SET archived = TRUE, updated_at = NOW() WHERE id = $1 AND COALESCE(archived, FALSE) = FALSE RETURNING id, menu_id, name, archived',
        [id]
      );
      
      if (result.length === 0) {
        return NextResponse.json({ error: 'Recipe not found or already archived' }, { status: 404 });
      }
      
      console.log('Recipe soft deleted successfully:', result[0]);
      return NextResponse.json({ message: 'Archived', recipe: result[0] });
    }

    // Get current recipe with menu data to check relations
    const currentData = await query(`
      SELECT r.menu_id, m.menu_category_id 
      FROM recipe r 
      LEFT JOIN menu m ON r.menu_id = m.id 
      WHERE r.id = $1 AND COALESCE(r.archived, FALSE) = FALSE
    `, [id]);
    
    if (currentData.length === 0) {
      return NextResponse.json({ error: 'Recipe not found' }, { status: 404 });
    }

    const current = currentData[0];
    const currentMenuId = current.menu_id;
    const currentMenuCategoryId = current.menu_category_id;
    
    // Check if any relation changed
    const menuIdChanged = currentMenuId !== menu_id && menu_id;
    const menuCategoryIdChanged = currentMenuCategoryId !== menu_category_id && menu_category_id;
    
    // If menu_id changed, soft delete old recipe and create new one
    // But if only menu_category_id changed, just update directly
    if (menuIdChanged) {
      console.log('Menu ID changed, performing soft delete and creating new recipe');
      console.log('Changes:', { menuIdChanged, menuCategoryIdChanged });
      
      // Soft delete old recipe
      await query(
        'UPDATE recipe SET archived = TRUE, updated_at = NOW() WHERE id = $1',
        [id]
      );
      
      // Create or update menu with new relations if needed
      let finalMenuId = menu_id;
      
      // If menu_category_id changed, we need to create new menu
      if (menuCategoryIdChanged) {
        const menuResult = await query(
          'INSERT INTO menu (name, menu_category_id, created_at, updated_at) VALUES ($1, $2, NOW(), NOW()) RETURNING id',
          [name || 'Updated Recipe', menu_category_id || null]
        );
        
        if (menuResult && menuResult[0]?.id) {
          finalMenuId = menuResult[0].id;
        }
      }
      
      // Create new recipe with new relations
      const result = await query(
        'INSERT INTO recipe (menu_id, name, total_cost, selling_price, head_cost, modal_plus_head, hpp_percent, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW()) RETURNING id, menu_id, name, total_cost, selling_price, head_cost, modal_plus_head, hpp_percent, created_at, updated_at',
        [finalMenuId || null, name || null, total_cost || null, selling_price || null, head_cost || null, modal_plus_head || null, hpp_percent || null]
      );
      
      console.log('New recipe created successfully:', result[0]);
      return NextResponse.json(result[0]);
    } else {
      // Normal update if no menu_id change (including menu_category_id changes)
      const result = await query(
        'UPDATE recipe SET menu_id = $1, name = $2, total_cost = $3, selling_price = $4, head_cost = $5, modal_plus_head = $6, hpp_percent = $7, updated_at = NOW() WHERE id = $8 RETURNING id, menu_id, name, total_cost, selling_price, head_cost, modal_plus_head, hpp_percent, created_at, updated_at',
        [menu_id || null, name || null, total_cost || null, selling_price || null, head_cost || null, modal_plus_head || null, hpp_percent || null, id]
      );
      
      if (result.length === 0) {
        return NextResponse.json({ error: 'Recipe not found' }, { status: 404 });
      }
      
      console.log('Recipe updated successfully:', result[0]);
      console.log('Updated hpp_percent value:', result[0].hpp_percent, 'type:', typeof result[0].hpp_percent);
      return NextResponse.json(result[0]);
    }
  } catch (error) {
    console.error('Error updating recipe:', error);
    return NextResponse.json({ 
      error: `Failed to update recipe: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { id } = await request.json();
    console.log('Soft deleting recipe:', id);

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    }

    // Soft delete all recipe_items that are related to this recipe
    await query('UPDATE recipe_item SET archived = TRUE, updated_at = NOW() WHERE recipe_id = $1', [id]);

    // Soft delete the recipe itself
    const result = await query(
      'UPDATE recipe SET archived = TRUE, updated_at = NOW() WHERE id = $1 RETURNING id, menu_id, name, total_cost, selling_price, head_cost, modal_plus_head, hpp_percent, created_at, updated_at, archived',
      [id]
    );
    
    if (result.length === 0) {
      return NextResponse.json({ error: 'Recipe not found' }, { status: 404 });
    }
    
    console.log('Recipe soft deleted successfully:', result[0]);
    return NextResponse.json({ message: 'Recipe soft deleted successfully', recipe: result[0] });
  } catch (error) {
    console.error('Error soft deleting recipe:', error);
    return NextResponse.json({ 
      error: `Failed to soft delete recipe: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 });
  }
}