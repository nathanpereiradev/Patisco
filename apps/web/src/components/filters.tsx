import { SlidersHorizontalIcon } from '@phosphor-icons/react/dist/csr/SlidersHorizontal'
import { dietaryTags, type AvailabilityType, type CategorySlug, type ProductSort } from '@patisco/shared'
import { useState, type ReactNode } from 'react'
import { CatIcon, categoryIcons, DogIcon } from '../icons'
import { countSheetFilters, type Filters } from '../lib/filters'
import { availabilityLabels, dietaryLabels, plural, sortLabels } from '../lib/format'
import { Sheet } from './sheet'
import { buttonClass, Chip } from './ui'

interface FilterProps {
  filters: Filters
  onChange: (patch: Partial<Filters>) => void
}

// Fixas no app para aparecerem na hora; os nomes são os mesmos da API.
const categories: { slug: CategorySlug; name: string }[] = [
  { slug: 'bolos-festas', name: 'Bolos e festas' },
  { slug: 'petiscos-naturais', name: 'Petiscos naturais' },
  { slug: 'alimentacao-natural', name: 'Alimentação natural' },
  { slug: 'racoes-ofertas', name: 'Rações e ofertas' },
]

export function CategoryChips({ filters, onChange }: FilterProps) {
  return (
    <div role="group" aria-label="Categorias" className="scroll-row">
      {categories.map(({ slug, name }) => (
        <Chip
          key={slug}
          icon={categoryIcons[slug]}
          selected={filters.category === slug}
          onClick={() => {
            onChange({ category: filters.category === slug ? undefined : slug })
          }}
        >
          {name}
        </Chip>
      ))}
    </div>
  )
}

interface FilterBarProps extends FilterProps {
  defaultSort: ProductSort
  /** Total de produtos com os filtros atuais, quando já se sabe. */
  total?: number | undefined
}

export function FilterBar({ filters, onChange, defaultSort, total }: FilterBarProps) {
  const [open, setOpen] = useState(false)
  const active = countSheetFilters(filters)
  const toggleSpecies = (species: 'dog' | 'cat') => {
    onChange({ species: filters.species === species ? undefined : species })
  }

  return (
    <>
      <div role="group" aria-label="Filtros" className="scroll-row">
        <Chip
          icon={DogIcon}
          selected={filters.species === 'dog'}
          onClick={() => {
            toggleSpecies('dog')
          }}
        >
          Cão
        </Chip>
        <Chip
          icon={CatIcon}
          selected={filters.species === 'cat'}
          onClick={() => {
            toggleSpecies('cat')
          }}
        >
          Gato
        </Chip>
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => {
            setOpen(true)
          }}
          className="pressable inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-line-strong bg-surface px-3.5 text-label font-medium whitespace-nowrap text-ink hover:bg-surface-2"
        >
          <SlidersHorizontalIcon size={20} aria-hidden="true" />
          Filtros e ordem
          {active > 0 && (
            <span className="tabular inline-flex size-5 items-center justify-center rounded-full bg-ink text-caption text-bg">
              {active}
              <span className="sr-only"> em uso</span>
            </span>
          )}
        </button>
      </div>

      <Sheet
        open={open}
        onClose={() => {
          setOpen(false)
        }}
        title="Filtros e ordem"
        footer={
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              className={`${buttonClass('text')} disabled:text-muted disabled:no-underline`}
              disabled={active === 0}
              onClick={() => {
                onChange({ availability: undefined, dietary: [], sort: undefined })
              }}
            >
              {active === 0 ? 'Nada marcado' : 'Limpar'}
            </button>
            <button
              type="button"
              className={`${buttonClass()} tabular min-w-44`}
              onClick={() => {
                setOpen(false)
              }}
            >
              {total === undefined ? 'Ver produtos' : `Ver ${plural(total, 'produto', 'produtos')}`}
            </button>
          </div>
        }
      >
        <FilterGroup legend="Quando fica pronto">
          {(Object.keys(availabilityLabels) as AvailabilityType[]).map((type) => (
            <Chip
              key={type}
              selected={filters.availability === type}
              onClick={() => {
                onChange({ availability: filters.availability === type ? undefined : type })
              }}
            >
              {availabilityLabels[type]}
            </Chip>
          ))}
        </FilterGroup>
        <FilterGroup legend="Restrição alimentar" hint="O produto precisa atender a todas as marcadas.">
          {dietaryTags.map((tag) => {
            const selected = filters.dietary.includes(tag)
            return (
              <Chip
                key={tag}
                selected={selected}
                onClick={() => {
                  onChange({
                    dietary: selected ? filters.dietary.filter((item) => item !== tag) : [...filters.dietary, tag],
                  })
                }}
              >
                {dietaryLabels[tag]}
              </Chip>
            )
          })}
        </FilterGroup>
        <FilterGroup legend="Ordenar por">
          {(Object.keys(sortLabels) as ProductSort[]).map((sort) => (
            <Chip
              key={sort}
              selected={(filters.sort ?? defaultSort) === sort}
              onClick={() => {
                onChange({ sort: sort === defaultSort ? undefined : sort })
              }}
            >
              {sortLabels[sort]}
            </Chip>
          ))}
        </FilterGroup>
      </Sheet>
    </>
  )
}

function FilterGroup({ legend, hint, children }: { legend: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="mt-6 first:mt-2">
      <legend className="text-title font-semibold">{legend}</legend>
      {hint && <p className="mt-1 text-label text-muted">{hint}</p>}
      <div className="mt-3 flex flex-wrap gap-2">{children}</div>
    </fieldset>
  )
}
