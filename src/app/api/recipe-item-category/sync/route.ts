import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const { category_ids } = await request.json();

    if (!Array.isArray(category_ids)) {
      return NextResponse.json(
        { error: 'Category IDs must be an array' },
        { status: 400 }
      );
    }

    const results = [];

    for (const categoryId of category_ids) {
      if (!categoryId) continue;

      // Check if recipe item category setting already exists
      const existing = await query(
        'SELECT id FROM recipe_item_category WHERE item_category_id = $1 AND COALESCE(archived, FALSE) = FALSE',
        [categoryId]
      );

      if (existing.length === 0) {
        // Create new setting with default value FALSE
        const result = await query(
          'INSERT INTO recipe_item_category (item_category_id, allow_for_recipe, created_at, updated_at) VALUES ($1, FALSE, NOW(), NOW()) RETURNING id, item_category_id, allow_for_recipe, created_at, updated_at',
          [categoryId]
        );
        
        if (result.length > 0) {
          results.push(result[0]);
        }
      }
    }

    return NextResponse.json({
      message: 'Recipe item categories synced successfully',
      created: results,
      total_processed: category_ids.length,
      new_settings_created: results.length
    });
  } catch (error) {
    console.error('Error syncing recipe item categories:', error);
    return NextResponse.json(
      { error: 'Failed to sync recipe item categories' },
      { status: 500 }
    );
  }
}
