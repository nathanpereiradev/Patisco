import {
  isReservedStoreSlug,
  normalizeSearchText,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  registerMerchantInputSchema,
  slugify,
  storeKindSchema,
  type StoreKind,
} from '@patisco/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type SubmitEvent } from 'react'
import { useNavigate } from 'react-router'
import { Choice } from '../../components/choice'
import { ErrorText, Field } from '../../components/field'
import { PasswordField } from '../../components/merchant/password-field'
import { PhoneField } from '../../components/phone-field'
import { Section } from '../../components/section'
import { buttonClass } from '../../components/ui'
import { toFormErrors, type FormErrors } from '../../lib/form-errors'
import { kindLabels } from '../../lib/format'
import { MerchantError, register } from '../../lib/merchant-api'
import { describeFailure } from '../../lib/merchant-errors'
import { startMerchantSession } from '../../lib/merchant-session'
import { storeFieldMessages } from '../../lib/store-form'
import { useFormErrors } from '../../lib/use-form-errors'
import { useTitle } from '../../lib/use-title'

const RESERVED = 'Este endereço é reservado pelo Patisco. Escolha outro.'

const describe = (path: string) => {
  if (path === 'name') return 'Escreva seu nome.'
  if (path === 'email') return 'Escreva um e-mail válido.'
  if (path === 'password') return `A senha precisa de ${PASSWORD_MIN_LENGTH} caracteres ou mais.`
  if (path === 'store.slug') return 'Use pelo menos 3 letras ou números.'
  return storeFieldMessages[path.replace('store.', '')]
}

/** Ajusta enquanto se digita, mas deixa o hífen do fim: a pessoa ainda pode estar no meio da palavra. */
const typeSlug = (text: string) =>
  normalizeSearchText(text.replace(/\s+$/, '-'))
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-/, '')
    .slice(0, 60)

const start = {
  name: '',
  email: '',
  password: '',
  storeName: '',
  /** Nulo enquanto o endereço acompanha o nome da loja. */
  slug: null as string | null,
  kind: null as StoreKind | null,
  short_description: '',
  city: '',
  neighborhood: '',
  whatsapp: '',
}

export function RegisterPage() {
  useTitle('Cadastrar minha loja')
  const client = useQueryClient()
  const navigate = useNavigate()
  const [form, setForm] = useState(start)
  const { formRef, errors, show, clear } = useFormErrors()
  const slug = form.slug ?? slugify(form.storeName)

  const change = (patch: Partial<typeof start>, field: string) => {
    setForm((current) => ({ ...current, ...patch }))
    clear([field])
  }

  const create = useMutation({
    mutationFn: register,
    onSuccess: async (session) => {
      startMerchantSession(client, session)
      await navigate('/painel/cardapio', { replace: true })
    },
    onError: (error) => {
      if (!(error instanceof MerchantError)) return
      if (error.code === 'email_taken') show({ email: 'Este e-mail já tem uma conta. Entre com ele ou use outro.' })
      else if (error.code === 'slug_taken') {
        show({ 'store.slug': 'Este endereço já é de outra loja. Tente juntar o bairro ou a cidade.' })
      } else if (error.details.length > 0) show(toFormErrors(error.details, describe))
    },
  })

  const submit = (event: SubmitEvent) => {
    event.preventDefault()
    if (create.isPending) return
    const parsed = registerMerchantInputSchema.safeParse({
      name: form.name,
      email: form.email,
      password: form.password,
      store: {
        slug: slugify(slug),
        name: form.storeName,
        kind: form.kind,
        short_description: form.short_description,
        city: form.city,
        neighborhood: form.neighborhood,
        whatsapp: form.whatsapp,
      },
    })
    if (parsed.success) {
      create.mutate(parsed.data)
      return
    }
    const found: FormErrors = toFormErrors(parsed.error.issues, describe)
    show(found)
  }

  const slugError = isReservedStoreSlug(slugify(slug)) ? RESERVED : errors['store.slug']

  return (
    <>
      <h1 className="font-display text-headline font-bold md:text-display">Cadastrar minha loja</h1>
      <p className="mt-2 text-body text-muted">
        A loja começa fechada e em análise. Enquanto isso, você já monta o cardápio.
      </p>
      <form ref={formRef} noValidate onSubmit={submit} className="mt-8 space-y-10">
        <Section title="Sua loja">
          <Field
            label="Nome da loja"
            name="store.name"
            autoComplete="organization"
            maxLength={80}
            value={form.storeName}
            error={errors['store.name']}
            onValue={(storeName) => {
              change({ storeName }, 'store.name')
              if (form.slug === null) clear(['store.slug'])
            }}
          />
          <div>
            <Field
              label="Endereço da vitrine"
              name="store.slug"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={60}
              value={slug}
              error={slugError}
              hint="Vai na bio e no QR Code. Depois de criado, não dá para mudar por aqui."
              onValue={(text) => {
                change({ slug: typeSlug(text) }, 'store.slug')
              }}
              onBlur={() => {
                // Apagou tudo: o endereço volta a acompanhar o nome.
                if (form.slug !== null) change({ slug: slugify(form.slug) || null }, 'store.slug')
              }}
            />
            <p className="mt-2 rounded-sm bg-surface-2 px-3 py-2 text-label [overflow-wrap:anywhere]" aria-live="polite">
              <span className="text-muted">patisco.com.br/</span>
              <span className="font-semibold">{slug || 'sua-loja'}</span>
            </p>
          </div>
          <fieldset className="min-w-0">
            <legend className="text-label font-medium">O que a loja mais vende</legend>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {storeKindSchema.options.map((kind) => (
                <Choice
                  key={kind}
                  name="store.kind"
                  label={kindLabels[kind]}
                  checked={form.kind === kind}
                  onChoose={() => {
                    change({ kind }, 'store.kind')
                  }}
                />
              ))}
            </div>
            {errors['store.kind'] && (
              <div data-error tabIndex={-1}>
                <ErrorText>{errors['store.kind']}</ErrorText>
              </div>
            )}
          </fieldset>
          <Field
            multiline
            label="Descrição curta"
            optional
            counter
            name="store.short_description"
            placeholder="O que você faz e como faz"
            maxLength={200}
            value={form.short_description}
            error={errors['store.short_description']}
            onValue={(short_description) => {
              change({ short_description }, 'store.short_description')
            }}
          />
          <div className="grid gap-4 md:grid-cols-2">
            <Field
              label="Cidade"
              name="store.city"
              autoComplete="address-level2"
              maxLength={80}
              value={form.city}
              error={errors['store.city']}
              onValue={(city) => {
                change({ city }, 'store.city')
              }}
            />
            <Field
              label="Bairro"
              name="store.neighborhood"
              autoComplete="address-level3"
              maxLength={80}
              value={form.neighborhood}
              error={errors['store.neighborhood']}
              onValue={(neighborhood) => {
                change({ neighborhood }, 'store.neighborhood')
              }}
            />
          </div>
          <PhoneField
            label="WhatsApp da loja"
            name="store.whatsapp"
            hint="É por ele que o cliente envia o pedido."
            value={form.whatsapp}
            error={errors['store.whatsapp']}
            onValue={(whatsapp) => {
              change({ whatsapp }, 'store.whatsapp')
            }}
          />
        </Section>
        <Section title="Sua conta">
          <Field
            label="Seu nome"
            name="name"
            autoComplete="name"
            maxLength={80}
            value={form.name}
            error={errors.name}
            onValue={(name) => {
              change({ name }, 'name')
            }}
          />
          <Field
            label="E-mail"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="username"
            maxLength={254}
            value={form.email}
            error={errors.email}
            onValue={(email) => {
              change({ email }, 'email')
            }}
          />
          <PasswordField
            name="password"
            autoComplete="new-password"
            maxLength={PASSWORD_MAX_LENGTH}
            hint={`${PASSWORD_MIN_LENGTH} caracteres ou mais. Uma frase curta funciona bem.`}
            value={form.password}
            error={errors.password}
            onValue={(password) => {
              change({ password }, 'password')
            }}
          />
        </Section>
        <div>
          {create.isError && (
            <p role="alert" className="mb-3 text-label font-medium text-danger">
              {describeFailure(create.error)}
            </p>
          )}
          <button type="submit" disabled={create.isPending} className={`${buttonClass()} w-full`}>
            {create.isPending ? 'Criando a loja…' : 'Criar minha loja'}
          </button>
        </div>
      </form>
    </>
  )
}
