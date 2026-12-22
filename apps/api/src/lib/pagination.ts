import type { PaginationMeta } from '@patisco/shared'

export function paginationMeta(page: number, limit: number, total: number): PaginationMeta {
  return { page, limit, total, total_pages: Math.ceil(total / limit) }
}
