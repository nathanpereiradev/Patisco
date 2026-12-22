import {
  createProductInputSchema,
  MAX_LEAD_TIME_HOURS,
  resolveProductUpdate,
  type AvailabilityType,
  type CategorySlug,
  type CreateProductInput,
  type DietaryTag,
  type MerchantProductDetail,
  type RuleIssue,
  type Species,
  type UpdateProductInput,
} from '@patisco/shared'
import { changedFields, toFormErrors, type FormErrors } from './form-errors'

export interface OptionForm {
  /** Só para o React e o foco: não vai para a API. */
  key: string
  /** Existe quando a opção já está salva. Precisa voltar igual, ou a sacola de quem a escolheu quebra. */
  id?: string
  name: string
  price_delta_cents: number | null
  is_active: boolean
}

export interface GroupForm {
  key: string
  id?: string
  name: string
  min_select: string
  max_select: string
  options: OptionForm[]
}

export interface ProductForm {
  name: string
  category: CategorySlug | null
  description: string
  price_cents: number | null
  original_price_cents: number | null
  species: Species
  availability_type: AvailabilityType
  lead_time_hours: string
  is_customizable: boolean
  is_active: boolean
  image_url: string | null
  dietary_tags: DietaryTag[]
  option_groups: GroupForm[]
}

let lastKey = 0
const newKey = () => `novo-${(lastKey += 1)}`

export const newOption = (): OptionForm => ({ key: newKey(), name: '', price_delta_cents: null, is_active: true })
export const newGroup = (): GroupForm => ({
  key: newKey(),
  name: '',
  min_select: '1',
  max_select: '1',
  options: [newOption()],
})

export const emptyProductForm: ProductForm = {
  name: '',
  category: null,
  description: '',
  price_cents: null,
  original_price_cents: null,
  species: 'both',
  availability_type: 'ready',
  lead_time_hours: '',
  is_customizable: false,
  is_active: true,
  image_url: null,
  dietary_tags: [],
  option_groups: [],
}

export const toProductForm = (product: MerchantProductDetail): ProductForm => ({
  name: product.name,
  category: product.category.slug,
  description: product.description,
  price_cents: product.price_cents,
  original_price_cents: product.original_price_cents,
  species: product.species,
  availability_type: product.availability_type,
  lead_time_hours: product.lead_time_hours === null ? '' : String(product.lead_time_hours),
  is_customizable: product.is_customizable,
  is_active: product.is_active,
  image_url: product.image_url,
  dietary_tags: product.dietary_tags,
  option_groups: product.option_groups.map((group) => ({
    key: group.id,
    id: group.id,
    name: group.name,
    min_select: String(group.min_select),
    max_select: String(group.max_select),
    options: group.options.map((option) => ({
      key: option.id,
      id: option.id,
      name: option.name,
      price_delta_cents: option.price_delta_cents,
      is_active: option.is_active,
    })),
  })),
})

/** Campo em branco vira nulo, que o esquema recusa: nunca um zero que ninguém digitou. */
const wholeNumber = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : null)

const toPayload = (form: ProductForm) => ({
  name: form.name,
  category: form.category,
  description: form.description,
  price_cents: form.price_cents,
  original_price_cents: form.original_price_cents,
  species: form.species,
  availability_type: form.availability_type,
  lead_time_hours: form.availability_type === 'ready' ? null : wholeNumber(form.lead_time_hours),
  is_customizable: form.is_customizable,
  is_active: form.is_active,
  image_url: form.image_url,
  dietary_tags: form.dietary_tags,
  option_groups: form.option_groups.map((group) => ({
    ...(group.id !== undefined && { id: group.id }),
    name: group.name,
    min_select: wholeNumber(group.min_select),
    max_select: wholeNumber(group.max_select),
    options: group.options.map((option) => ({
      ...(option.id !== undefined && { id: option.id }),
      name: option.name,
      // Acréscimo em branco é opção sem custo a mais.
      price_delta_cents: option.price_delta_cents ?? 0,
      is_active: option.is_active,
    })),
  })),
})

const fieldMessages: [RegExp, string][] = [
  [/^name$/, 'Escreva o nome do produto.'],
  [/^category$/, 'Escolha a categoria.'],
  [/^description$/, 'Encurte a descrição.'],
  [/^price_cents$/, 'Escreva um preço de R$ 0,01 a R$ 100.000,00.'],
  [/^original_price_cents$/, 'Escreva um preço de até R$ 100.000,00.'],
  [/^lead_time_hours$/, `Escreva o prazo em horas, de 1 a ${MAX_LEAD_TIME_HOURS}.`],
  [/^image_url$/, 'Envie a foto de novo.'],
  [/^option_groups\.\d+\.name$/, 'Dê um nome ao grupo.'],
  [/^option_groups\.\d+\.min_select$/, 'Escreva um número de 0 a 30.'],
  [/^option_groups\.\d+\.max_select$/, 'Escreva um número de 1 a 30.'],
  [/^option_groups\.\d+\.options$/, 'O grupo precisa de pelo menos uma opção.'],
  [/^option_groups\.\d+\.options\.\d+\.name$/, 'Dê um nome à opção.'],
  [/^option_groups\.\d+\.options\.\d+\.price_delta_cents$/, 'Escreva um valor de até R$ 100.000,00.'],
]
const describe = (path: string) => fieldMessages.find(([pattern]) => pattern.test(path))?.[1]

export const productApiErrors = (details: readonly RuleIssue[]) => toFormErrors(details, describe)

/** As mesmas regras da API, antes de enviar. */
export function validateProduct(form: ProductForm): FormErrors {
  const parsed = createProductInputSchema.safeParse(toPayload(form))
  if (!parsed.success) {
    const errors = toFormErrors(parsed.error.issues, describe)
    // O esquema para no primeiro nível de erro; a regra da oferta não depende dos outros campos.
    if (!errors.price_cents && !errors.original_price_cents && isOfferBroken(form)) {
      errors.original_price_cents = OFFER_MESSAGE
    }
    return errors
  }
  const resolved = resolveProductUpdate(parsed.data, {})
  return resolved.ok ? {} : toFormErrors(resolved.issues, describe)
}

const OFFER_MESSAGE = 'O preço anterior precisa ser maior que o preço atual.'
const isOfferBroken = ({ price_cents, original_price_cents }: ProductForm) =>
  price_cents !== null && original_price_cents !== null && original_price_cents <= price_cents

/** Só depois de `validateProduct` não achar erro. */
export const toCreateInput = (form: ProductForm) => toPayload(form) as CreateProductInput

/** Só o que mudou. Com mudança nos grupos, vai a lista inteira, que é o que a API substitui. */
export const toUpdateInput = (before: ProductForm, after: ProductForm) =>
  changedFields(toPayload(before), toPayload(after)) as UpdateProductInput

export const isProductChanged = (before: ProductForm, after: ProductForm) =>
  Object.keys(toUpdateInput(before, after)).length > 0

export function moveItem<T>(items: T[], from: number, to: number): T[] {
  const next = [...items]
  const [item] = next.splice(from, 1)
  if (item === undefined || to < 0 || to > next.length) return items
  next.splice(to, 0, item)
  return next
}
