import type { Category } from '@patisco/shared'

export async function listCategories(db: D1Database): Promise<Category[]> {
  const { results } = await db
    .prepare('SELECT id, slug, name, sort_order FROM categories ORDER BY sort_order, id')
    .all<Category>()
  return results
}
