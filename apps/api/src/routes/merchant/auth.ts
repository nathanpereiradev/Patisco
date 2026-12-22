import { loginMerchantInputSchema, registerMerchantInputSchema } from '@patisco/shared'
import { Hono } from 'hono'
import type { Context } from 'hono'
import type { MerchantEnv } from '../../env'
import { errorResponse } from '../../lib/errors'
import { hashPassword, verifyPassword } from '../../lib/password'
import { clearSessionCookie, newSession, readSessionHash, setSessionCookie } from '../../lib/session'
import { validate } from '../../lib/validate'
import { requireMerchant } from '../../middleware/merchant'
import {
  findCredentials,
  findMerchantSession,
  insertMerchant,
  revokeSession,
  startSession,
} from '../../repositories/merchant-auth'

async function sessionResponse(c: Context<MerchantEnv>, userId: string, storeId: string, status: 200 | 201 = 200) {
  const session = await findMerchantSession(c.env.DB, userId, storeId)
  if (!session) throw new Error('Sessão sem usuário ou loja')
  return c.json({ data: session }, status)
}

export const merchantAuth = new Hono<MerchantEnv>()
  .post('/register', validate('json', registerMerchantInputSchema), async (c) => {
    const input = c.req.valid('json')
    const session = await newSession()
    const result = await insertMerchant(c.env.DB, input, await hashPassword(input.password), session)
    if (!result.ok) {
      return result.taken === 'email'
        ? errorResponse(c, 409, 'email_taken', 'Este e-mail já tem uma conta. Entre com ele.', [
            { field: 'email', message: 'E-mail já cadastrado.' },
          ])
        : errorResponse(c, 409, 'slug_taken', 'Este endereço já é de outra loja. Escolha outro.', [
            { field: 'store.slug', message: 'Endereço em uso.' },
          ])
    }
    setSessionCookie(c, session.token)
    return sessionResponse(c, result.userId, result.storeId, 201)
  })
  .post('/login', validate('json', loginMerchantInputSchema), async (c) => {
    const { email, password } = c.req.valid('json')
    const user = await findCredentials(c.env.DB, email)
    // Sem usuário, a conta é feita do mesmo jeito: nem a mensagem nem o tempo contam se o e-mail existe.
    if (!(await verifyPassword(password, user?.password_hash ?? null)) || !user) {
      return errorResponse(c, 401, 'unauthorized', 'E-mail ou senha incorretos.')
    }
    const session = await newSession()
    await startSession(c.env.DB, user.id, session)
    setSessionCookie(c, session.token)
    return sessionResponse(c, user.id, user.store_id)
  })
  .post('/logout', requireMerchant, async (c) => {
    const tokenHash = await readSessionHash(c)
    if (tokenHash) await revokeSession(c.env.DB, tokenHash, new Date())
    clearSessionCookie(c)
    return c.body(null, 204)
  })
  .get('/me', requireMerchant, (c) => sessionResponse(c, c.get('merchantUser').id, c.get('storeId')))
