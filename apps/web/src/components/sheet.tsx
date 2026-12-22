import { XIcon } from '@phosphor-icons/react/dist/csr/X'
import { useEffect, useId, useRef, type PointerEvent, type ReactNode, type RefObject } from 'react'
import { iconButtonClass } from './ui'

interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
  /** Altura fixa, para conteúdo que chega depois não mexer no sheet. */
  tall?: boolean
  /** No desktop, gaveta presa à direita em vez de diálogo no centro. */
  side?: boolean
}

const DISMISS_VELOCITY = 0.5 // px por ms
const DISMISS_RATIO = 0.3

/** Sheet no celular, diálogo no desktop. Foco preso, Esc e volta do foco são do `<dialog>`. */
export function Sheet({ open, onClose, title, children, footer, tall = false, side = false }: SheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const pressedBackdrop = useRef(false)
  const titleId = useId()
  const drag = useDragToClose(dialogRef)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || dialog.open === open) return
    if (open) dialog.showModal()
    else dialog.close()
  }, [open])

  // Roda do mouse fora do conteúdo não rola a página de trás. O React registra `wheel` como passivo.
  useEffect(() => {
    const dialog = dialogRef.current
    const holdPage = (event: WheelEvent) => {
      if (!(event.target as Element).closest('[data-sheet-scroll]')) event.preventDefault()
    }
    dialog?.addEventListener('wheel', holdPage, { passive: false })
    return () => dialog?.removeEventListener('wheel', holdPage)
  }, [])

  const isBackdrop = (target: EventTarget) => target === dialogRef.current

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className={`sheet ${tall ? 'sheet-tall' : ''} ${side ? 'sheet-side' : ''}`}
      onClose={() => {
        if (open) onClose()
      }}
      onTransitionEnd={(event) => {
        if (event.target === event.currentTarget) delete event.currentTarget.dataset.settling
      }}
      onPointerDown={(event) => {
        pressedBackdrop.current = isBackdrop(event.target)
      }}
      onClick={(event) => {
        // Só fecha se o toque começou e terminou fora: arrastar uma seleção de texto não conta.
        if (pressedBackdrop.current && isBackdrop(event.target)) dialogRef.current?.close()
      }}
    >
      <div className="sheet-body">
        <div className="shrink-0 touch-none select-none md:touch-auto" {...drag}>
          <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line-strong md:hidden" aria-hidden="true" />
          <div className="flex items-center justify-between gap-3 py-2 pr-2 pl-4 md:pt-4 md:pr-4 md:pl-6">
            <h2 id={titleId} className="min-w-0 truncate text-title font-semibold">
              {title}
            </h2>
            <button
              type="button"
              className={iconButtonClass}
              aria-label="Fechar"
              onClick={() => dialogRef.current?.close()}
            >
              <XIcon size={24} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div
          data-sheet-scroll
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6 md:px-6"
        >
          {children}
        </div>
        {footer && (
          <div className="shrink-0 border-t border-line px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] md:px-6 md:pb-4">
            {footer}
          </div>
        )}
      </div>
    </dialog>
  )
}

interface DragState {
  pointerId: number
  startY: number
  /** Posição do sheet quando o dedo tocou: a mola pode ser interrompida no meio. */
  origin: number
  active: boolean
  lastY: number
  lastTime: number
  velocity: number
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Arraste pelo topo do sheet. Mexe direto no `transform`, sem renderizar o React a cada quadro. */
function useDragToClose(dialogRef: RefObject<HTMLDialogElement | null>) {
  const state = useRef<DragState | null>(null)

  const finish = (event: PointerEvent, cancelled: boolean) => {
    const drag = state.current
    const dialog = dialogRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    state.current = null
    if (!drag.active || !dialog) return

    const distance = drag.origin + drag.lastY - drag.startY
    // Dedo parado antes de soltar não é um arremesso.
    const velocity = event.timeStamp - drag.lastTime > 80 ? 0 : drag.velocity
    const flung = velocity > DISMISS_VELOCITY && distance > 0
    const passed = distance > dialog.offsetHeight * DISMISS_RATIO && velocity > -DISMISS_VELOCITY

    dialog.style.transition = ''
    dialog.style.transform = ''
    if (!cancelled && (flung || passed)) {
      delete dialog.dataset.settling
      dialog.close()
    } else if (!reducedMotion()) dialog.dataset.settling = ''
  }

  return {
    onPointerDown(event: PointerEvent) {
      if (state.current || !event.isPrimary || event.button !== 0) return
      if (!window.matchMedia('(width < 48rem)').matches || !dialogRef.current) return
      if ((event.target as Element).closest('button')) return
      // Captura já no toque: um arremesso rápido sai do topo do sheet antes do primeiro movimento.
      event.currentTarget.setPointerCapture(event.pointerId)
      const { transform } = getComputedStyle(dialogRef.current)
      state.current = {
        pointerId: event.pointerId,
        startY: event.clientY,
        origin: transform === 'none' ? 0 : new DOMMatrix(transform).m42,
        active: false,
        lastY: event.clientY,
        lastTime: event.timeStamp,
        velocity: 0,
      }
    },
    onPointerMove(event: PointerEvent) {
      const drag = state.current
      const dialog = dialogRef.current
      if (!drag || !dialog || drag.pointerId !== event.pointerId) return
      if (!drag.active) {
        // Abaixo disso ainda é um toque, não um arraste.
        if (Math.abs(event.clientY - drag.startY) < 5) return
        drag.active = true
        delete dialog.dataset.settling
        dialog.style.transition = 'none'
      }
      const elapsed = event.timeStamp - drag.lastTime
      if (elapsed > 0) drag.velocity = (event.clientY - drag.lastY) / elapsed
      drag.lastY = event.clientY
      drag.lastTime = event.timeStamp

      const offset = drag.origin + event.clientY - drag.startY
      // Para cima, resiste cada vez mais em vez de parar seco.
      const y = offset >= 0 ? offset : -Math.min(48, Math.sqrt(-offset) * 3)
      dialog.style.transform = `translateY(${y}px)`
    },
    onPointerUp: (event: PointerEvent) => {
      finish(event, false)
    },
    onPointerCancel: (event: PointerEvent) => {
      finish(event, true)
    },
  }
}
