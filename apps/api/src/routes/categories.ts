import { Hono } from 'hono'
import type { AppEnv } from '../env'
import { listCategories } from '../repositories/categories'

export const categories = new Hono<AppEnv>().get('/', async (c) =>
  c.json({ data: await listCategories(c.env.DB) }),
)
