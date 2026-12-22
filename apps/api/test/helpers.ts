import { env } from 'cloudflare:workers'
import type { z } from 'zod'
import { expect } from 'vitest'
import { app } from '../src/app'

/** Divide pelo `;` no fim da linha, como estão escritas as instruções do seed. */
export async function applySeed() {
  const statements = env.TEST_SEED.split(/;\s*$/m).filter((sql) => sql.trim() !== '')
  await env.DB.batch(statements.map((sql) => env.DB.prepare(sql)))
}

export const request = (path: string, init?: RequestInit, bindings: Partial<typeof env> = {}) =>
  app.request(path, init, { ...env, ...bindings })

/** Pede a rota e confere o corpo contra o contrato compartilhado. */
export async function get<T extends z.ZodType>(path: string, schema: T, status = 200): Promise<z.output<T>> {
  const response = await request(path)
  expect(response.status).toBe(status)
  return schema.parse(await response.json())
}
