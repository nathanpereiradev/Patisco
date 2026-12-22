import { ImageIcon } from '@phosphor-icons/react/dist/csr/Image'
import { imageContentTypes, MAX_IMAGE_BYTES, type CategorySlug } from '@patisco/shared'
import { useMutation } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState } from 'react'
import { uploadImage } from '../../lib/merchant-api'
import { describeFailure, failureOf } from '../../lib/merchant-errors'
import { ErrorText } from '../field'
import { Photo } from '../photo'
import { buttonClass } from '../ui'

const accepted = Object.values(imageContentTypes) as string[]

/** Motivo de recusar antes de gastar a internet de quem envia. A API confere de novo pelo conteúdo. */
export function checkImage(file: File): string | null {
  if (!accepted.includes(file.type)) return 'Escolha uma foto em JPEG, PNG ou WebP.'
  if (file.size > MAX_IMAGE_BYTES) {
    const size = (file.size / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })
    return `Esta foto tem ${size} MB, e o limite é 3 MB. Escolha uma menor.`
  }
  return file.size === 0 ? 'Este arquivo está vazio. Escolha outra foto.' : null
}

interface ImageUploadProps {
  label: string
  hint?: string
  value: string | null
  category: CategorySlug
  /** Proporção e largura da prévia. */
  className: string
  error?: string | undefined
  onChange: (url: string | null) => void
  /** Enquanto envia, quem chama segura o botão de salvar. */
  onBusy: (busy: boolean) => void
}

export function ImageUpload({ label, hint, value, category, className, error, onChange, onBusy }: ImageUploadProps) {
  const id = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const current = useRef<{ controller: AbortController; preview: string } | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [problem, setProblem] = useState<{ message: string; retry: File | null } | null>(null)
  const upload = useMutation({
    mutationFn: ({ file, signal }: { file: File; signal: AbortSignal }) => uploadImage(file, signal),
  })

  /** Encerra o envio atual e devolve a memória da prévia. */
  const release = () => {
    if (!current.current) return
    current.current.controller.abort()
    URL.revokeObjectURL(current.current.preview)
    current.current = null
  }

  useEffect(
    () => () => {
      release()
    },
    [],
  )

  /** Sem isto, escolher o mesmo arquivo de novo não dispara o `change`. */
  const clearInput = () => {
    if (inputRef.current) inputRef.current.value = ''
  }

  const stop = () => {
    release()
    clearInput()
    setPreview(null)
    onBusy(false)
  }

  const start = async (file: File) => {
    stop()
    const refused = checkImage(file)
    setProblem(refused ? { message: refused, retry: null } : null)
    if (refused) return

    const job = { controller: new AbortController(), preview: URL.createObjectURL(file) }
    current.current = job
    setPreview(job.preview)
    onBusy(true)
    try {
      const url = await upload.mutateAsync({ file, signal: job.controller.signal })
      if (current.current !== job) return
      onChange(url)
      stop()
    } catch (failure) {
      // Cancelado, trocado por outra foto ou tela fechada: não é erro.
      if (current.current !== job) return
      stop()
      const code = failureOf(failure)
      setProblem({
        message:
          code === 'payload_too_large'
            ? 'A foto passa de 3 MB. Escolha uma menor.'
            : code === 'offline' || code === 'unavailable' || code === 'internal_error'
              ? 'A foto não foi enviada. Confira a internet e tente de novo.'
              : describeFailure(failure),
        retry: code === 'unsupported_media_type' || code === 'payload_too_large' ? null : file,
      })
    }
  }

  const message = problem?.message ?? error
  const retry = problem?.retry
  return (
    <div role="group" aria-labelledby={`${id}-nome`}>
      <p id={`${id}-nome`} className="text-label font-medium">
        {label}
      </p>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-3">
        <Photo url={preview ?? value} alt={`Prévia: ${label.toLowerCase()}`} category={category} className={`shrink-0 ${className}`} />
        <div className="min-w-0">
          <input
            ref={inputRef}
            id={id}
            type="file"
            accept={accepted.join(',')}
            className="peer sr-only"
            aria-label={`${value ? 'Trocar' : 'Escolher'} foto: ${label.toLowerCase()}`}
            aria-describedby={`${id}-dica${message ? ` ${id}-erro` : ''}`}
            aria-invalid={message ? true : undefined}
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) void start(file)
            }}
          />
          <div className="flex flex-wrap items-center gap-x-5 peer-focus-visible:[&_label]:outline-2 peer-focus-visible:[&_label]:outline-offset-2 peer-focus-visible:[&_label]:outline-(--focus)">
            {preview ? (
              <>
                <p role="status" className="inline-flex min-h-12 items-center text-label font-medium">
                  Enviando foto…
                </p>
                <button type="button" className={`${buttonClass('text')} text-label!`} onClick={stop}>
                  Cancelar envio
                </button>
              </>
            ) : (
              <>
                <label
                  htmlFor={id}
                  className={buttonClass('secondary')}
                >
                  <ImageIcon size={20} aria-hidden="true" />
                  {value ? 'Trocar foto' : 'Escolher foto'}
                </label>
                {value && (
                  <button
                    type="button"
                    aria-label={`Remover ${label.toLowerCase()}`}
                    className={`${buttonClass('text')} text-label!`}
                    onClick={() => {
                      clearInput()
                      setProblem(null)
                      onChange(null)
                      inputRef.current?.focus()
                    }}
                  >
                    Remover
                  </button>
                )}
              </>
            )}
          </div>
          <p id={`${id}-dica`} className="mt-1.5 text-label text-muted">
            {hint ? `${hint} ` : ''}JPEG, PNG ou WebP de até 3 MB.
          </p>
        </div>
      </div>
      {message && (
        <div role="alert">
          <ErrorText id={`${id}-erro`}>{message}</ErrorText>
          {retry && (
            <button type="button" className={`${buttonClass('text')} text-label!`} onClick={() => void start(retry)}>
              Tentar enviar de novo
            </button>
          )}
        </div>
      )}
    </div>
  )
}
