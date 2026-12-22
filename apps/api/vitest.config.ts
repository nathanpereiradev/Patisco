import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

export default defineConfig(async () => ({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        bindings: {
          ALLOWED_ORIGINS: 'http://localhost:5173',
          TEST_MIGRATIONS: await readD1Migrations(path.join(import.meta.dirname, 'migrations')),
          TEST_SEED: await readFile(path.join(import.meta.dirname, 'seeds/local.sql'), 'utf8'),
        },
      },
    }),
  ],
  test: { setupFiles: ['./test/setup.ts'] },
}))
