import type { StoreSummary } from '@patisco/shared'
import { Link } from 'react-router'
import { kindCategories } from '../icons'
import { deliveryLabel, kindLabels } from '../lib/format'
import { Photo } from './photo'
import { Bone } from './states'

export function OpenStatus({ open }: { open: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span
        aria-hidden="true"
        className={`size-2 rounded-full border border-current ${open ? 'bg-current' : ''}`}
      />
      {open ? 'Aberta' : 'Fechada agora'}
    </span>
  )
}

export const storeListClass = 'grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4'
const cardClass = 'flex min-h-32 items-center gap-4 rounded-lg border border-line bg-surface p-3'

export function StoreCard({ store }: { store: StoreSummary }) {
  return (
    <li>
      <Link to={`/${store.slug}`} className={`${cardClass} pressable h-full hover:bg-surface-2`}>
        <Photo
          url={store.logo_url}
          category={kindCategories[store.kind]}
          className="size-20 shrink-0 rounded-md"
        />
        <div className="min-w-0 flex-1">
          <h3 className="text-title font-semibold">{store.name}</h3>
          <p className="text-label text-muted">
            {kindLabels[store.kind]}, {store.neighborhood}
          </p>
          <p className="tabular mt-2 flex flex-wrap gap-x-3 text-label font-medium">
            <OpenStatus open={store.is_open} />
            <span className="whitespace-nowrap">{deliveryLabel(store)}</span>
            {store.order_lead_time_hours !== null && (
              <span className="whitespace-nowrap">Encomenda {store.order_lead_time_hours} h</span>
            )}
          </p>
        </div>
      </Link>
    </li>
  )
}

export function StoreCardBones({ count }: { count: number }) {
  return (
    <div className={storeListClass}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={cardClass}>
          <Bone className="size-20 shrink-0 rounded-md" />
          <div className="flex-1 space-y-2">
            <Bone className="h-5 w-4/5" />
            <Bone className="h-4 w-3/5" />
            <Bone className="h-4 w-11/12" />
          </div>
        </div>
      ))}
    </div>
  )
}
