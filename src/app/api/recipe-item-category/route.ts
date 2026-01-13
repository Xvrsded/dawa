import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET() {
  try {
    const result = await query(`
      SELECT 
        ric.id,
        ric.item_category_id,
        ric.allow_for_recipe,
        ric.created_at,
        ric.updated_at,
        ic.name as category_name
      FROM recipe_item_category ric
      LEFT JOIN item_category ic ON ric.item_category_id = ic.id
      WHERE COALESCE(ric.archived, FALSE) = FALSE
        AND COALESCE(ic.archived, FALSE) = FALSE
      ORDER BY ic.name ASC
    `);

    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching recipe item categories:', error);
    return NextResponse.json(
      { error: 'Failed to fetch recipe item categories' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const { settings } = await request.json();

    if (!Array.isArray(settings)) {
      return NextResponse.json(
        { error: 'Settings must be an array' },
        { status: 400 }
      );
    }

    const results = [];

    for (const setting of settings) {
      const { item_category_id, allow_for_recipe } = setting;

      if (!item_category_id) {
        continue; // Skip invalid entries
      }

      // Check if record exists
      const existing = await query(
        'SELECT id FROM recipe_item_category WHERE item_category_id = $1 AND COALESCE(archived, FALSE) = FALSE',
        [item_category_id]
      );

      if (existing.length > 0) {
        // Update existing record
        const result = await query(
          'UPDATE recipe_item_category SET allow_for_recipe = $1, updated_at = NOW() WHERE item_category_id = $2 AND COALESCE(archived, FALSE) = FALSE RETURNING id, item_category_id, allow_for_recipe, updated_at',
          [allow_for_recipe, item_category_id]
        );
        if (result.length > 0) {
          results.push(result[0]);
        }
      } else {
        // Create new record
        const result = await query(
          'INSERT INTO recipe_item_category (item_category_id, allow_for_recipe, created_at, updated_at) VALUES ($1, $2, NOW(), NOW()) RETURNING id, item_category_id, allow_for_recipe, created_at, updated_at',
          [item_category_id, allow_for_recipe]
        );
        if (result.length > 0) {
          results.push(result[0]);
        }
      }
    }

    return NextResponse.json({
      message: 'Recipe item category settings updated successfully',
      updated: results
    });
  } catch (error) {
    console.error('Error updating recipe item categories:', error);
    return NextResponse.json(
      { error: 'Failed to update recipe item categories' },
      { status: 500 }
    );
  }
}
