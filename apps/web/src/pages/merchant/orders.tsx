import { ArrowClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowClockwise'
import { orderStatusSchema, type MerchantOrder, type MerchantSession, type OrderStatus } from '@patisco/shared'
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router'
import { ConfirmSheet } from '../../components/merchant/confirm-sheet'
import { useNotify } from '../../components/merchant/notice-context'
import { OrderTicket, statusLabels } from '../../components/merchant/order-ticket'
import { Bone, ErrorMessage, Loading, Message } from '../../components/states'
import { buttonClass, Chip } from '../../components/ui'
import { plural } from '../../lib/format'
import { updateOrderStatus } from '../../lib/merchant-api'
import { describeFailure } from '../../lib/merchant-errors'
import { ordersKey, ordersQuery } from '../../lib/merchant-queries'
import { useNow } from '../../lib/use-now'
import { useTitle } from '../../lib/use-title'

const filters: { status: OrderStatus | undefined; label: string }[] = [
  { status: undefined, label: 'Todos' },
  { status: 'new', label: 'Novos' },
  { status: 'confirmed', label: 'Confirmados' },
  { status: 'preparing', label: 'Em preparo' },
  { status: 'ready', label: 'Prontos' },
  { status: 'completed', label: 'Concluídos' },
  { status: 'cancelled', label: 'Cancelados' },
]

export function OrdersPage() {
  useTitle('Pedidos')
  const { store } = useOutletContext<MerchantSession>()
  const client = useQueryClient()
  const notify = useNotify()
  const now = useNow()
  const [params, setParams] = useSearchParams()
  const status = orderStatusSchema.safeParse(params.get('status')).data
  const query = useInfiniteQuery(ordersQuery(status))
  const [cancelling, setCancelling] = useState<MerchantOrder | null>(null)
  const [asking, setAsking] = useState(false)

  const move = useMutation({
    mutationFn: ({ order, to }: { order: MerchantOrder; to: OrderStatus }) => updateOrderStatus(order.id, to),
    onSuccess: (order) => {
      notify(`${order.public_code}: agora está como ${statusLabels[order.status].toLowerCase()}.`)
    },
    onError: (error) => {
      notify(describeFailure(error))
    },
    // Com erro também: em conflito, a lista mostra o que mudou em outro lugar.
    onSettled: () => {
      setAsking(false)
      return client.invalidateQueries({ queryKey: ordersKey })
    },
  })

  const pages = query.data?.pages ?? []
  // Pedido novo empurra a paginação: o mesmo pedido pode vir em duas páginas.
  const orders = [...new Map(pages.flatMap((page) => page.data).map((order) => [order.id, order])).values()]
  const total = pages[0]?.meta.total ?? 0

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-headline font-bold md:text-display">Pedidos</h1>
        <button
          type="button"
          aria-disabled={query.isFetching}
          className={`${buttonClass('secondary')} min-h-11! text-label!`}
          onClick={() => {
            if (!query.isFetching) void query.refetch()
          }}
        >
          <ArrowClockwiseIcon size={20} aria-hidden="true" />
          Atualizar
        </button>
      </div>
      <div role="group" aria-label="Filtrar por status" className="scroll-row mt-4">
        {filters.map((filter) => (
          <Chip
            key={filter.label}
            selected={filter.status === status}
            onClick={() => {
              setParams(filter.status ? { status: filter.status } : {}, { replace: true, preventScrollReset: true })
            }}
          >
            {filter.label}
          </Chip>
        ))}
      </div>

      {query.isPending ? (
        <Loading label="Carregando pedidos">
          <Bone className="mt-5 h-5 w-24" />
          <Bone className="mt-3 h-110 w-full rounded-lg" />
          <Bone className="mt-4 h-110 w-full rounded-lg" />
        </Loading>
      ) : !query.data ? (
        <ErrorMessage error={query.error} what="Os pedidos não chegaram" onRetry={() => void query.refetch()} />
      ) : (
        <>
          <p role="status" className="tabular mt-5 mb-3 text-label text-muted">
            {plural(total, 'pedido', 'pedidos')}
          </p>
          {query.isError && !query.isFetchNextPageError && (
            <p role="alert" className="mb-3 rounded-md border border-danger p-3 text-label font-medium text-danger">
              A lista pode estar desatualizada. {describeFailure(query.error)}
            </p>
          )}
          {orders.length === 0 ? (
            <EmptyOrders status={status} />
          ) : (
            <ul className="space-y-4">
              {orders.map((order) => (
                <li key={order.id}>
                  <OrderTicket
                    order={order}
                    storeName={store.name}
                    now={now}
                    busy={move.isPending && move.variables.order.id === order.id}
                    onStatus={(to) => {
                      if (move.isPending) return
                      if (to === 'cancelled') {
                        setCancelling(order)
                        setAsking(true)
                      } else move.mutate({ order, to })
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
          {query.hasNextPage && (
            <button
              type="button"
              aria-disabled={query.isFetchingNextPage}
              className={`${buttonClass('secondary')} mt-6 min-w-52`}
              onClick={() => {
                if (!query.isFetchingNextPage) void query.fetchNextPage()
              }}
            >
              {query.isFetchingNextPage ? 'Carregando…' : query.isFetchNextPageError ? 'Tentar de novo' : 'Ver mais'}
            </button>
          )}
        </>
      )}

      <ConfirmSheet
        open={asking}
        title="Cancelar este pedido?"
        confirmLabel={move.isPending ? 'Cancelando…' : 'Cancelar pedido'}
        cancelLabel="Manter pedido"
        busy={move.isPending}
        onConfirm={() => {
          if (cancelling) move.mutate({ order: cancelling, to: 'cancelled' })
        }}
        onClose={() => {
          setAsking(false)
        }}
      >
        {cancelling && (
          <>
            <p>
              <strong className="font-semibold">{cancelling.public_code}</strong>, de {cancelling.customer_name}.
            </p>
            <p>Não dá para desfazer. O cliente não recebe aviso automático, então fale com ele pelo WhatsApp.</p>
          </>
        )}
      </ConfirmSheet>
    </>
  )
}

function EmptyOrders({ status }: { status: OrderStatus | undefined }) {
  if (status) {
    return (
      <Message
        title="Nada nesta etapa"
        actions={
          <Link to="/painel" className={buttonClass('secondary')}>
            Ver todos os pedidos
          </Link>
        }
      >
        Nenhum pedido está como {statusLabels[status].toLowerCase()} agora.
      </Message>
    )
  }
  return (
    <Message
      title="Nenhum pedido ainda"
      actions={
        <Link to="/painel/loja" className={buttonClass('secondary')}>
          Pegar link e QR Code
        </Link>
      }
    >
      Os pedidos feitos na sua vitrine aparecem aqui. Divulgue o endereço da loja para receber o primeiro.
    </Message>
  )
}
