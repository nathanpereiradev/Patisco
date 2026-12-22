import { ArrowSquareOutIcon } from '@phosphor-icons/react/dist/csr/ArrowSquareOut'
import { CopyIcon } from '@phosphor-icons/react/dist/csr/Copy'
import { DownloadSimpleIcon } from '@phosphor-icons/react/dist/csr/DownloadSimple'
import type { StoreStatus } from '@patisco/shared'
import { useMemo } from 'react'
import { qrCodeSvg, qrFileName, storeUrl, svgDataUrl } from '../../lib/qr-code'
import { useCopy } from '../../lib/use-copy'
import { buttonClass } from '../ui'

/** Link e QR Code da vitrine, para a bio, o balcão e a barraquinha. */
export function ShareStore({ slug, status }: { slug: string; status: StoreStatus }) {
  const url = storeUrl(slug)
  const qrCode = useMemo(() => svgDataUrl(qrCodeSvg(url)), [url])
  const { state, copy } = useCopy(url)
  const isPublic = status === 'approved'

  return (
    <section aria-labelledby="divulgue" className="rounded-lg border border-line bg-surface p-4 md:p-5">
      <h2 id="divulgue" className="font-display text-headline font-bold">
        Divulgue sua vitrine
      </h2>
      <p className="mt-1 text-label text-muted">
        {isPublic
          ? 'O link vai na bio do Instagram. O QR Code, impresso, vai no balcão ou na barraquinha.'
          : 'O endereço já é seu, mas só abre para o público quando a loja estiver aprovada e ativa. Espere para imprimir e divulgar.'}
      </p>
      <p className="mt-4 rounded-sm bg-surface-2 px-3 py-2 text-body font-medium [overflow-wrap:anywhere] select-all">{url}</p>
      <div className="mt-3 grid gap-2">
        <button type="button" className={`${buttonClass('secondary')} w-full`} onClick={copy}>
          <CopyIcon size={20} aria-hidden="true" />
          {state === 'copied' ? 'Link copiado' : 'Copiar link'}
        </button>
        {isPublic ? (
          <a href={`/${slug}`} target="_blank" rel="noopener noreferrer" className={`${buttonClass('secondary')} w-full`}>
            <ArrowSquareOutIcon size={20} aria-hidden="true" />
            Abrir vitrine
          </a>
        ) : (
          <button type="button" disabled className={`${buttonClass()} w-full`}>
            Abrir vitrine
          </button>
        )}
      </div>
      <p role="status" className="text-label">
        {state === 'copied' && <span className="sr-only">Link copiado.</span>}
        {state === 'failed' && (
          <span className="mt-2 block font-medium">Não deu para copiar. Toque no endereço acima e copie por lá.</span>
        )}
      </p>
      <img
        src={qrCode}
        alt={`QR Code que abre ${url}`}
        width={200}
        height={200}
        className="mx-auto mt-5 size-50 rounded-sm border border-line"
      />
      <a href={qrCode} download={qrFileName(slug)} className={`${buttonClass('secondary')} mt-4 w-full`}>
        <DownloadSimpleIcon size={20} aria-hidden="true" />
        Baixar QR Code (SVG)
      </a>
    </section>
  )
}
