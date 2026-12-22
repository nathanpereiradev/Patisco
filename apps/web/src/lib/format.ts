import type {
  AvailabilityType,
  DietaryTag,
  ProductOptionGroup,
  ProductSort,
  Species,
  StoreKind,
  StoreSummary,
} from '@patisco/shared'

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const money = (cents: number) => currency.format(cents / 100)

export const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

export const kindLabels: Record<StoreKind, string> = {
  confeitaria: 'Confeitaria',
  petiscaria: 'Petiscaria',
  alimentacao_natural: 'Alimentação natural',
  pet_shop: 'Pet shop',
}

export const dietaryLabels: Record<DietaryTag, string> = {
  hipoalergenico: 'Hipoalergênico',
  'sem-acucar': 'Sem açúcar',
  'sem-conservantes': 'Sem conservantes',
  'sem-corantes': 'Sem corantes',
  'sem-gluten': 'Sem glúten',
  'sem-graos': 'Sem grãos',
  'sem-lactose': 'Sem lactose',
}

export const speciesLabels: Record<Species, string> = { dog: 'Cães', cat: 'Gatos', both: 'Cães e gatos' }

export const availabilityLabels: Record<AvailabilityType, string> = {
  ready: 'Pronta entrega',
  made_to_order: 'Sob encomenda',
}

export const sortLabels: Record<ProductSort, string> = {
  featured: 'Destaques',
  price_asc: 'Menor preço',
  price_desc: 'Maior preço',
  discount: 'Maior desconto',
  name: 'Nome, de A a Z',
}

type Delivery = Pick<StoreSummary, 'delivery_enabled' | 'pickup_enabled' | 'delivery_fee_cents'>

export function deliveryLabel({ delivery_enabled, delivery_fee_cents }: Delivery) {
  if (!delivery_enabled || delivery_fee_cents === null) return 'Só retirada'
  return delivery_fee_cents === 0 ? 'Entrega grátis' : `Entrega ${money(delivery_fee_cents)}`
}

/** Regra do grupo em palavras: "Escolha 1", "Escolha de 1 a 2", "Até 3". */
export function groupRule({ min_select, max_select }: Pick<ProductOptionGroup, 'min_select' | 'max_select'>) {
  if (min_select === 0) return `Até ${max_select}`
  return min_select === max_select ? `Escolha ${min_select}` : `Escolha de ${min_select} a ${max_select}`
}

export function whatsappLink(phone: string, productName?: string) {
  const text = productName
    ? `Oi! Vi "${productName}" no Patisco e queria saber mais.`
    : 'Oi! Encontrei a loja no Patisco e queria saber mais.'
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
}
