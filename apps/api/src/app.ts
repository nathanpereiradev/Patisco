import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { HTTPException } from 'hono/http-exception'
import { secureHeaders } from 'hono/secure-headers'
import type { AppEnv } from './env'
import { errorResponse, logError } from './lib/errors'
import { categories } from './routes/categories'
import { health } from './routes/health'
import { orders } from './routes/orders'
import { products } from './routes/products'
import { stores } from './routes/stores'

export const app = new Hono<AppEnv>()

app.use('*', secureHeaders())
app.use(
  '/api/*',
  cors({
    origin: (origin, c) => {
      const allowed = (c.env as AppEnv['Bindings']).ALLOWED_ORIGINS.split(',').map((item) => item.trim())
      return allowed.includes(origin) ? origin : null
    },
    allowMethods: ['GET', 'HEAD', 'POST', 'OPTIONS'],
    maxAge: 600,
  }),
)
// Preço, oferta e loja aberta mudam: nenhuma resposta pode ser reaproveitada como atual.
app.use('/api/*', async (c, next) => {
  await next()
  c.header('Cache-Control', 'no-store')
})

app.route('/api/health', health)
app.route('/api/categories', categories)
app.route('/api/stores', stores)
app.route('/api/products', products)
app.route('/api/orders', orders)

app.notFound((c) => errorResponse(c, 404, 'not_found', 'Rota não encontrada.'))
app.onError((error, c) => {
  // JSON malformado: erro de quem enviou, não da API.
  if (error instanceof HTTPException && error.status === 400) {
    return errorResponse(c, 400, 'validation_error', 'Confira os dados enviados.')
  }
  logError(error, c)
  return errorResponse(c, 500, 'internal_error', 'Não foi possível concluir. Tente de novo em instantes.')
})
