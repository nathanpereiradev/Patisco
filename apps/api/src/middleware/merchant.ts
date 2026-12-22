import { createMiddleware } from 'hono/factory'
import type { AppEnv, MerchantEnv } from '../env'
import { errorResponse } from '../lib/errors'
import { isAllowedOrigin } from '../lib/origins'
import { clearSessionCookie, readSessionHash } from '../lib/session'
import { findSession } from '../repositories/merchant-auth'

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS']

/**
 * CSRF: toda rota do painel que altera estado exige `Origin` da lista, inclusive login e cadastro.
 * O `csrf` do Hono só confere formulários; aqui o JSON também precisa passar.
 */
export const requireOrigin = createMiddleware<AppEnv>(async (c, next) => {
  if (!SAFE_METHODS.includes(c.req.method) && !isAllowedOrigin(c.req.header('Origin'), c.env)) {
    return errorResponse(c, 403, 'forbidden_origin', 'Origem não permitida.')
  }
  return next()
})

export const requireMerchant = createMiddleware<MerchantEnv>(async (c, next) => {
  const tokenHash = await readSessionHash(c)
  const session = tokenHash ? await findSession(c.env.DB, tokenHash, new Date()) : null
  if (!session) {
    clearSessionCookie(c)
    return errorResponse(c, 401, 'unauthorized', 'Entre na sua conta para continuar.')
  }
  c.set('merchantUser', session.user)
  c.set('storeId', session.storeId)
  return next()
})
