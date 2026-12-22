import { Hono, type Context } from 'hono'
import { cors } from 'hono/cors'
import { HTTPException } from 'hono/http-exception'
import { secureHeaders } from 'hono/secure-headers'
import type { AppEnv } from './env'
import { errorResponse, logError } from './lib/errors'
import { isAllowedOrigin } from './lib/origins'
import { categories } from './routes/categories'
import { health } from './routes/health'
import { media } from './routes/media'
import { merchant } from './routes/merchant'
import { orders } from './routes/orders'
import { products } from './routes/products'
import { stores } from './routes/stores'

export const app = new Hono<AppEnv>()

const defaultHeaders = secureHeaders()
/** A foto é exibida pelo site, que pode estar em outro subdomínio; aberta sozinha, não executa nada. */
const mediaHeaders = secureHeaders({
  crossOriginResourcePolicy: 'cross-origin',
  contentSecurityPolicy: { defaultSrc: ["'none'"], sandbox: [] },
})
app.use('*', (c, next) => (c.req.path.startsWith('/api/media/') ? mediaHeaders : defaultHeaders)(c, next))

const allowOrigin = (origin: string, c: Context<AppEnv>) => (isAllowedOrigin(origin, c.env) ? origin : null)
const publicCors = cors({
  origin: allowOrigin,
  allowMethods: ['GET', 'HEAD', 'POST', 'OPTIONS'],
  maxAge: 600,
})
/** Só o painel usa cookie. */
const merchantCors = cors({
  origin: allowOrigin,
  allowMethods: ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  credentials: true,
  maxAge: 600,
})
app.use('/api/*', (c, next) => (c.req.path.startsWith('/api/merchant/') ? merchantCors : publicCors)(c, next))
// Preço, oferta e loja aberta mudam: nada pode ser reaproveitado como atual. Só a foto define o próprio cache.
app.use('/api/*', async (c, next) => {
  await next()
  if (!c.res.headers.has('Cache-Control')) c.header('Cache-Control', 'no-store')
})

app.route('/api/health', health)
app.route('/api/categories', categories)
app.route('/api/stores', stores)
app.route('/api/products', products)
app.route('/api/orders', orders)
app.route('/api/media', media)
app.route('/api/merchant', merchant)

app.notFound((c) => errorResponse(c, 404, 'not_found', 'Rota não encontrada.'))
app.onError((error, c) => {
  // JSON malformado: erro de quem enviou, não da API.
  if (error instanceof HTTPException && error.status === 400) {
    return errorResponse(c, 400, 'validation_error', 'Confira os dados enviados.')
  }
  logError(error, c)
  return errorResponse(c, 500, 'internal_error', 'Não foi possível concluir. Tente de novo em instantes.')
})
