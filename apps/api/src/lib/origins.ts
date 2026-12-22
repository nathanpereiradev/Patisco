import type { Bindings } from '../env'

export const isAllowedOrigin = (origin: string | undefined, { ALLOWED_ORIGINS }: Bindings): origin is string =>
  origin !== undefined &&
  ALLOWED_ORIGINS.split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '' && item !== '*' && item !== 'null')
    .includes(origin)
