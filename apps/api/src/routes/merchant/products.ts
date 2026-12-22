import {
  createProductInputSchema,
  listMerchantProductsQuerySchema,
  productParamsSchema,
  resolveProductUpdate,
  updateProductInputSchema,
  type MerchantOptionGroup,
  type ParsedOptionGroup,
  type RuleIssue,
} from '@patisco/shared'
import { Hono, type Context } from 'hono'
import type { MerchantEnv } from '../../env'
import { errorResponse } from '../../lib/errors'
import { paginationMeta } from '../../lib/pagination'
import { validate } from '../../lib/validate'
import {
  deleteProduct,
  findMerchantProduct,
  insertProduct,
  listMerchantProducts,
  updateProduct,
} from '../../repositories/merchant-products'
import { findInvalidImages } from '../../services/media'

const notFound = (c: Context<MerchantEnv>) => errorResponse(c, 404, 'not_found', 'Produto não encontrado.')
const invalidData = (c: Context<MerchantEnv>, issues: RuleIssue[]) =>
  errorResponse(c, 400, 'validation_error', 'Confira os dados enviados.', issues)
const invalidImage = (c: Context<MerchantEnv>, issues: RuleIssue[]) =>
  errorResponse(c, 422, 'invalid_image', 'Confira a foto do produto.', issues)

/** `id` enviado precisa já existir neste produto, e a opção, no mesmo grupo. */
function unknownOptionIds(input: ParsedOptionGroup[], current: MerchantOptionGroup[]): RuleIssue[] {
  const message = 'Não existe neste produto. Envie sem id para criar.'
  return input.flatMap((group, groupIndex) => {
    const known = current.find((item) => item.id === group.id)
    const issues = group.options.flatMap((option, index) =>
      option.id === undefined || known?.options.some((item) => item.id === option.id)
        ? []
        : [{ field: `option_groups.${groupIndex}.options.${index}.id`, message }],
    )
    return group.id === undefined || known
      ? issues
      : [{ field: `option_groups.${groupIndex}.id`, message }, ...issues]
  })
}

export const merchantProducts = new Hono<MerchantEnv>()
  .get('/', validate('query', listMerchantProductsQuerySchema), async (c) => {
    const query = c.req.valid('query')
    const { items, total } = await listMerchantProducts(c.env.DB, c.get('storeId'), query)
    return c.json({ data: items, meta: paginationMeta(query.page, query.limit, total) })
  })
  .post('/', validate('json', createProductInputSchema), async (c) => {
    const storeId = c.get('storeId')
    const input = c.req.valid('json')
    const resolved = resolveProductUpdate(input, {})
    if (!resolved.ok) return invalidData(c, resolved.issues)
    const unknown = unknownOptionIds(input.option_groups, [])
    if (unknown.length > 0) return invalidData(c, unknown)
    const images = await findInvalidImages(c.env.MEDIA_BUCKET, storeId, { image_url: input.image_url })
    if (images.length > 0) return invalidImage(c, images)

    const id = await insertProduct(c.env.DB, storeId, resolved.value)
    return c.json({ data: await findMerchantProduct(c.env.DB, storeId, id) }, 201)
  })
  .get('/:id', validate('param', productParamsSchema), async (c) => {
    const product = await findMerchantProduct(c.env.DB, c.get('storeId'), c.req.valid('param').id)
    return product ? c.json({ data: product }) : notFound(c)
  })
  .patch('/:id', validate('param', productParamsSchema), validate('json', updateProductInputSchema), async (c) => {
    const storeId = c.get('storeId')
    const { id } = c.req.valid('param')
    const { option_groups: optionGroups, ...patch } = c.req.valid('json')
    const product = await findMerchantProduct(c.env.DB, storeId, id)
    if (!product) return notFound(c)

    const current = { ...product, category: product.category.slug }
    const resolved = resolveProductUpdate({ ...current, ...patch }, patch)
    if (!resolved.ok) return invalidData(c, resolved.issues)
    const unknown = unknownOptionIds(optionGroups ?? [], product.option_groups)
    if (unknown.length > 0) return invalidData(c, unknown)
    const images = await findInvalidImages(c.env.MEDIA_BUCKET, storeId, { image_url: patch.image_url })
    if (images.length > 0) return invalidImage(c, images)

    await updateProduct(c.env.DB, storeId, id, resolved.value, optionGroups)
    const updated = await findMerchantProduct(c.env.DB, storeId, id)
    return updated ? c.json({ data: updated }) : notFound(c)
  })
  .delete('/:id', validate('param', productParamsSchema), async (c) => {
    const result = await deleteProduct(c.env.DB, c.get('storeId'), c.req.valid('param').id)
    if (result === 'not_found') return notFound(c)
    if (result === 'in_use') {
      return errorResponse(
        c,
        409,
        'product_in_use',
        'Este produto já está em pedidos e não pode ser excluído. Desative-o para tirá-lo do cardápio.',
      )
    }
    return c.body(null, 204)
  })
