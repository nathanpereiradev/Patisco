import { CheckIcon } from '@phosphor-icons/react/dist/csr/Check'
import { PlusIcon } from '@phosphor-icons/react/dist/csr/Plus'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import type { CartStore } from '../lib/cart'
import { useProductLink } from '../lib/product-link'
import { productQuery } from '../lib/queries'
import { useCartActions } from './cart-context'

const CONFIRM_MS = 1400

interface QuickAddProps {
  productId: string
  name: string
  seller: CartStore
}

/** Uma unidade direto na sacola. A listagem não diz se há opções, então o toque confere o produto antes. */
export function QuickAdd({ productId, name, seller }: QuickAddProps) {
  const client = useQueryClient()
  const navigate = useNavigate()
  const productLink = useProductLink()
  const { add, notify } = useCartActions()
  const [added, setAdded] = useState(0)
  const busy = useRef(false)

  useEffect(() => {
    if (added === 0) return
    const timer = setTimeout(() => {
      setAdded(0)
    }, CONFIRM_MS)
    return () => {
      clearTimeout(timer)
    }
  }, [added])

  const quickAdd = async () => {
    if (busy.current) return
    busy.current = true
    try {
      const product = await client.fetchQuery(productQuery(productId))
      if (product.option_groups.some((group) => group.required)) {
        const { to, ...options } = productLink(productId)
        await navigate(to, options)
        return
      }
      const problem = add(
        { slug: seller.slug, name: seller.name },
        {
          product_id: product.id,
          product_name: product.name,
          quantity: 1,
          options: [],
          pet_name: '',
          pet_age: '',
          notes: '',
        },
        () => {
          setAdded((count) => count + 1)
        },
      )
      if (problem) notify(problem)
    } catch {
      notify(`Não deu para adicionar ${name}. Tente de novo.`)
    } finally {
      busy.current = false
    }
  }

  return (
    <button
      type="button"
      aria-label={`Adicionar ${name} à sacola`}
      onClick={() => void quickAdd()}
      className="pressable swap pointer-events-auto absolute right-1.5 bottom-1.5 inline-grid size-11 place-items-center rounded-full border border-line-strong bg-surface text-ink hover:bg-surface-2"
    >
      <span data-hidden={added > 0}>
        <PlusIcon size={20} weight="bold" aria-hidden="true" />
      </span>
      <span data-hidden={added === 0}>
        <CheckIcon size={20} weight="bold" aria-hidden="true" />
      </span>
    </button>
  )
}
