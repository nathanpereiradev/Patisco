import type { CategorySlug, StoreKind } from '@patisco/shared'
import type { ReactNode } from 'react'

export interface IconProps {
  size?: number | string
  className?: string
}
export type Icon = (props: IconProps) => ReactNode

/** Conjunto autoral do DESIGN.md: grade de 24px, traço de 1,5px, pontas redondas e currentColor. */
function draw(name: string, paths: ReactNode): Icon {
  const Drawn: Icon = ({ size = 24, className }) => (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-icon={name}
    >
      {paths}
    </svg>
  )
  return Drawn
}

/** Bolo baixo de um andar com vela em forma de osso. */
export const CakeIcon = draw(
  'bolo',
  <>
    <path d="M2.75 20.25h18.5" />
    <path d="M4.75 20.25v-6.5a2 2 0 0 1 2-2h10.5a2 2 0 0 1 2 2v6.5" />
    <path d="M4.75 15c1.2 1.6 2.42 1.6 3.63 0 1.2 1.6 2.41 1.6 3.62 0 1.2 1.6 2.42 1.6 3.63 0 1.2 1.6 2.41 1.6 3.62 0" />
    <path d="M10.9 11.75V6.4A1.4 1.4 0 1 1 12 4a1.4 1.4 0 1 1 1.1 2.4v5.35" />
  </>,
)

/** Biscoito redondo com a mordida do logo: é a mesma curva de brand/logo-mark.svg, na metade do tamanho. */
export const TreatIcon = draw(
  'petisco',
  <>
    <path d="M20.49 9.86A3.5 3.5 0 0 0 18.57 15.65 3.75 3.75 0 0 0 14.14 20.49 8.75 8.75 0 1 1 20.49 9.86Z" />
    <path d="M8.25 9.25h.01M13.25 7.75h.01M12 12.5h.01M7.75 14.5h.01" strokeWidth={2} />
  </>,
)

/** Tigela com folha e pedaço de cenoura. */
export const NaturalIcon = draw(
  'natural',
  <>
    <path d="M3 13h18a8 8 0 0 1-5.25 7.25h-7.5A8 8 0 0 1 3 13Z" />
    <path d="M9.5 13C6.4 11.2 5.6 7.6 7.1 3.75c3.3 1.6 4.6 5.3 2.4 9.25Z" />
    <path d="M9.5 13 8 8.25" />
    <path d="m13.25 13 1.3-5.3a1.25 1.25 0 0 1 1.63-.88l1.9.66a1.25 1.25 0 0 1 .72 1.71L17 13" />
    <path d="m17.1 6.9.9-2.65M15.25 10h1.25" />
  </>,
)

/** Saco dobrado no topo com três grãos. */
export const KibbleIcon = draw(
  'racao',
  <>
    <path d="M6 7.25h12l1 12a1.5 1.5 0 0 1-1.5 1.5h-11a1.5 1.5 0 0 1-1.5-1.5Z" />
    <path d="M6 7.25 6.75 3.5h10.5L18 7.25" />
    <circle cx="9.75" cy="13" r="1.25" />
    <circle cx="14.25" cy="13" r="1.25" />
    <circle cx="12" cy="16.75" r="1.25" />
  </>,
)

/** Cabeça de frente com uma orelha caída. */
export const DogIcon = draw(
  'cao',
  <>
    <path d="M7.5 6.75A9 9 0 0 1 12 5.5a9 9 0 0 1 4.5 1.25" />
    <path d="M6.25 12.5v1.25A5.85 5.85 0 0 0 12 19.75a5.85 5.85 0 0 0 5.75-6V11" />
    <path d="M7.5 6.75C5.25 5.5 3.4 6.6 3 9.25c-.35 2.4.4 4.5 1.5 4.5 1.4 0 1.9-3.5 3-7Z" />
    <path d="m16.5 6.75 2.4-3.25c2 1.75 2.35 5.25-1.15 7.5" />
    <path d="M9.75 11.25h.01M14.25 11.25h.01" strokeWidth={2} />
    <path d="M10.9 14.25h2.2L12 15.4ZM12 15.4v1.1" />
  </>,
)

/** Cabeça de frente com orelhas em ponta e bigode. */
export const CatIcon = draw(
  'gato',
  <>
    <path d="M5 3.75 9 6.4a10 10 0 0 1 6 0l4-2.65v9c0 4-3 7-7 7s-7-3-7-7Z" />
    <path d="M9.25 11h.01M14.75 11h.01" strokeWidth={2} />
    <path d="M11.1 13.9h1.8l-.9.95ZM12 14.85v.9" />
    <path d="m1.75 12.75 3.4.6M2.25 16.5l3.6-1M22.25 12.75l-3.4.6M21.75 16.5l-3.6-1" />
  </>,
)

export const categoryIcons: Record<CategorySlug, Icon> = {
  'bolos-festas': CakeIcon,
  'petiscos-naturais': TreatIcon,
  'alimentacao-natural': NaturalIcon,
  'racoes-ofertas': KibbleIcon,
}

/** O que cada tipo de loja faz de principal, para o desenho e a cor dela. */
export const kindCategories: Record<StoreKind, CategorySlug> = {
  confeitaria: 'bolos-festas',
  petiscaria: 'petiscos-naturais',
  alimentacao_natural: 'alimentacao-natural',
  pet_shop: 'racoes-ofertas',
}
