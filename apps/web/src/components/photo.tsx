import type { CategorySlug, Species } from '@patisco/shared'
import { useState } from 'react'
import { CatIcon, categoryIcons, DogIcon } from '../icons'
import { resolveMediaUrl } from '../lib/media'

const tones: Record<CategorySlug, string> = {
  'bolos-festas': 'bg-honey text-on-honey',
  'petiscos-naturais': 'bg-brand text-on-honey',
  'alimentacao-natural': 'bg-natural-soft text-natural',
  'racoes-ofertas': 'bg-surface-2 text-ink',
}

interface PhotoProps {
  url: string | null
  /** Descrição da foto. Vazia quando o nome já está escrito ao lado. */
  alt?: string
  category: CategorySlug
  /** Proporção, tamanho e raio. O espaço existe antes de a foto chegar. */
  className: string
  /** Desenho grande, sangrando para fora do bloco: capas e detalhe. */
  bleed?: boolean
  priority?: boolean
  /** Marca no canto do bloco para quem é, quando é só para um deles. */
  species?: Species
}

/** Foto da loja ou, sem ela, um bloco de cor da categoria com o desenho do Patisco. */
export function Photo({ url, alt = '', category, className, bleed = false, priority = false, species }: PhotoProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const Icon = categoryIcons[category]

  if (url && url !== failedUrl) {
    return (
      <img
        src={resolveMediaUrl(url)}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        onError={() => {
          setFailedUrl(url)
        }}
        className={`bg-surface-2 object-cover ${className}`}
      />
    )
  }
  return (
    <div
      data-testid="placeholder"
      data-category={category}
      className={`relative flex items-center justify-center overflow-hidden ${tones[category]} ${className}`}
    >
      {bleed ? (
        <Icon size="100%" className="absolute w-auto top-[12%] right-[4%] h-[118%]" />
      ) : (
        <Icon size="58%" />
      )}
      {species === 'dog' && <DogIcon size={28} className="absolute bottom-3 left-3" />}
      {species === 'cat' && <CatIcon size={28} className="absolute bottom-3 left-3" />}
    </div>
  )
}
