import { ArrowClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowClockwise'
import { WifiSlashIcon } from '@phosphor-icons/react/dist/csr/WifiSlash'
import type { ReactNode } from 'react'
import { TreatIcon } from '../icons'
import { ApiError } from '../lib/api'
import { buttonClass } from './ui'

interface MessageProps {
  title: string
  children?: ReactNode
  icon?: ReactNode
  actions?: ReactNode
  heading?: 'h1' | 'h2'
}

/** Vazio, erro e 404: diz o que houve e oferece uma saída. O petisco mordido é a assinatura. */
export function Message({ title, children, icon, actions, heading: Heading = 'h2' }: MessageProps) {
  return (
    <div className="flex max-w-md flex-col items-start py-8">
      <span className="text-brand">{icon ?? <TreatIcon size={72} />}</span>
      <Heading className="mt-4 font-display text-headline font-bold">{title}</Heading>
      {children && <p className="mt-2 text-body text-muted">{children}</p>}
      {actions && <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">{actions}</div>}
    </div>
  )
}

interface ErrorMessageProps {
  error: unknown
  onRetry: () => void
  /** Quem não respondeu, para telas que não são a vitrine. */
  what?: string
}

export function ErrorMessage({ error, onRetry, what }: ErrorMessageProps) {
  const offline = error instanceof ApiError && error.kind === 'offline'
  return (
    <div role="alert">
      <Message
        title={offline ? 'Você está sem internet' : 'Não deu para carregar'}
        icon={offline ? <WifiSlashIcon size={56} aria-hidden="true" /> : undefined}
        actions={
          <button type="button" className={buttonClass('secondary')} onClick={onRetry}>
            <ArrowClockwiseIcon size={20} aria-hidden="true" />
            Tentar novamente
          </button>
        }
      >
        {offline
          ? what
            ? 'O painel só abre com conexão. Confira o Wi-Fi ou os dados móveis.'
            : 'Preços e ofertas mudam, então só mostramos com conexão. Confira o Wi-Fi ou os dados móveis.'
          : `${what ?? 'As lojas não responderam'} agora. Espere um instante e tente de novo.`}
      </Message>
    </div>
  )
}

/** Bloco parado, do tamanho do que vai chegar. */
export function Bone({ className }: { className: string }) {
  return <div className={`rounded-sm bg-surface-2 ${className}`} />
}

export function Loading({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true">{children}</div>
    </div>
  )
}
