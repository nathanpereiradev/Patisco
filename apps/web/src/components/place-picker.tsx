import { MapPinIcon } from '@phosphor-icons/react/dist/csr/MapPin'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { groupPlaces, placeName, setPlace, usePlace, type Place } from '../lib/place'
import { storesQuery } from '../lib/queries'
import { Sheet } from './sheet'
import { Bone, ErrorMessage, Loading } from './states'

/** Filtro opcional: sem escolher nada, todo preço continua à vista. */
export function PlacePicker() {
  const [open, setOpen] = useState(false)
  const place = usePlace()
  const query = useQuery({ ...storesQuery(), enabled: open })

  const choose = (next: Place | null) => {
    setPlace(next)
    setOpen(false)
  }
  const isCurrent = (city?: string, neighborhood?: string) =>
    place?.city === city && place?.neighborhood === neighborhood

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true)
        }}
        className="pressable inline-flex h-11 min-w-0 items-center gap-1.5 rounded-md px-2 text-label font-medium hover:bg-surface-2"
      >
        <MapPinIcon size={20} aria-hidden="true" className="shrink-0" />
        <span className="sr-only">Mostrando: </span>
        <span className="truncate">{placeName(place)}</span>
      </button>
      <Sheet
        open={open}
        onClose={() => {
          setOpen(false)
        }}
        title="De onde você quer comprar?"
        tall
      >
        <PlaceOption label="Todos os bairros" current={isCurrent()} onChoose={() => { choose(null) }} />
        {query.isPending ? (
          <Loading label="Carregando bairros">
            <div className="space-y-2 pt-4">
              {[0, 1, 2, 3].map((index) => (
                <Bone key={index} className="h-10 w-full" />
              ))}
            </div>
          </Loading>
        ) : query.isError ? (
          <ErrorMessage error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          groupPlaces(query.data.data).map(({ city, neighborhoods }) => (
            <section key={city} className="mt-6" aria-label={city}>
              <h3 className="font-display text-headline font-bold">{city}</h3>
              <div className="mt-2">
                <PlaceOption
                  label="Cidade toda"
                  current={isCurrent(city)}
                  onChoose={() => {
                    choose({ city })
                  }}
                />
                {neighborhoods.map((neighborhood) => (
                  <PlaceOption
                    key={neighborhood}
                    label={neighborhood}
                    current={isCurrent(city, neighborhood)}
                    onChoose={() => {
                      choose({ city, neighborhood })
                    }}
                  />
                ))}
              </div>
            </section>
          ))
        )}
      </Sheet>
    </>
  )
}

function PlaceOption({ label, current, onChoose }: { label: string; current: boolean; onChoose: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={current}
      onClick={onChoose}
      className="flex min-h-12 w-full items-center justify-between gap-3 border-b border-line text-left text-body hover:text-action"
    >
      {label}
      {current && <span className="text-label font-medium text-muted">Escolhido</span>}
    </button>
  )
}
