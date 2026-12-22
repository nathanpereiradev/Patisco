import { storeKindSchema, type MerchantStore } from '@patisco/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type SubmitEvent } from 'react'
import { Choice } from '../../components/choice'
import { Field } from '../../components/field'
import { ImageUpload } from '../../components/merchant/image-upload'
import { LeaveSheet } from '../../components/merchant/leave-sheet'
import { MoneyField } from '../../components/merchant/money-field'
import { useNotify } from '../../components/merchant/notice-context'
import { OpenToggle } from '../../components/merchant/open-toggle'
import { SaveBar } from '../../components/merchant/save-bar'
import { ShareStore } from '../../components/merchant/share-store'
import { SwitchField } from '../../components/merchant/switch'
import { PhoneField } from '../../components/phone-field'
import { Section } from '../../components/section'
import { Bone, ErrorMessage, Loading } from '../../components/states'
import { kindCategories } from '../../icons'
import { kindLabels } from '../../lib/format'
import { MerchantError, updateStore } from '../../lib/merchant-api'
import { describeFailure } from '../../lib/merchant-errors'
import { merchantStoreQuery, storeSaved } from '../../lib/merchant-queries'
import { storeApiErrors, toStoreForm, toStoreUpdate, validateStore, type StoreForm } from '../../lib/store-form'
import { useFormErrors } from '../../lib/use-form-errors'
import { useLeaveGuard } from '../../lib/use-leave-guard'
import { useTitle } from '../../lib/use-title'

const columns = 'mt-6 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_300px]'

export function StoreSettingsPage() {
  useTitle('Minha loja')
  const query = useQuery(merchantStoreQuery)
  return (
    <>
      <h1 className="font-display text-headline font-bold md:text-display">Minha loja</h1>
      {query.data ? (
        <div className={columns}>
          <div className="lg:order-last lg:sticky lg:top-6">
            <ShareStore slug={query.data.slug} status={query.data.status} />
          </div>
          <StoreEditor key={query.data.id} store={query.data} />
        </div>
      ) : query.isPending ? (
        <Loading label="Carregando a loja">
          <div className={columns}>
            <Bone className="h-150 w-full rounded-lg lg:order-last" />
            <Bone className="h-150 w-full" />
          </div>
        </Loading>
      ) : (
        <ErrorMessage error={query.error} what="Os dados da loja não chegaram" onRetry={() => void query.refetch()} />
      )}
    </>
  )
}

function StoreEditor({ store }: { store: MerchantStore }) {
  const client = useQueryClient()
  const notify = useNotify()
  const [before, setBefore] = useState(() => toStoreForm(store))
  const [form, setForm] = useState(before)
  const [uploads, setUploads] = useState({ logo: false, cover: false })
  const { formRef, errors, show, clear } = useFormErrors()
  const uploading = uploads.logo || uploads.cover
  const update = toStoreUpdate(before, form)
  const dirty = Object.keys(update).length > 0
  const { blocker } = useLeaveGuard(dirty || uploading)

  const change = (patch: Partial<StoreForm>) => {
    setForm((current) => ({ ...current, ...patch }))
    clear(Object.keys(patch))
  }

  const save = useMutation({
    mutationFn: () => updateStore(update),
    onSuccess: (saved) => {
      const next = toStoreForm(saved)
      setBefore(next)
      setForm(next)
      storeSaved(client, saved)
      notify('Dados da loja salvos.')
    },
    onError: (error) => {
      if (error instanceof MerchantError && error.details.length > 0) show(storeApiErrors(error.details))
    },
  })

  const submit = (event: SubmitEvent) => {
    event.preventDefault()
    if (save.isPending || uploading || !dirty) return
    const found = validateStore(form)
    if (Object.keys(found).length > 0) {
      save.reset()
      show(found)
      return
    }
    save.mutate()
  }

  const category = kindCategories[form.kind]
  return (
    <form ref={formRef} noValidate onSubmit={submit} className="min-w-0">
      {/* Enquanto salva, o que se digitasse seria trocado pela resposta. */}
      <fieldset disabled={save.isPending} className="min-w-0 space-y-10">
        <Section title="Funcionamento">
          <div className="rounded-md bg-surface-2 p-3.5">
            <OpenToggle open={store.is_open} />
            <p className="text-label text-muted">
              Vale na hora, sem salvar. Fechada, a loja continua na vitrine, mas não recebe pedidos.
            </p>
          </div>
        </Section>

        <Section title="Apresentação">
          <ImageUpload
            label="Logo"
            hint="Quadrado, para a lista de lojas."
            value={form.logo_url}
            category={category}
            className="size-24 rounded-md"
            error={errors.logo_url}
            onChange={(logo_url) => {
              change({ logo_url })
            }}
            onBusy={(logo) => {
              setUploads((current) => ({ ...current, logo }))
            }}
          />
          <ImageUpload
            label="Capa"
            hint="Foto deitada, para o topo da vitrine."
            value={form.cover_url}
            category={category}
            className="aspect-2/1 w-full max-w-72 rounded-md"
            error={errors.cover_url}
            onChange={(cover_url) => {
              change({ cover_url })
            }}
            onBusy={(cover) => {
              setUploads((current) => ({ ...current, cover }))
            }}
          />
          <Field
            label="Nome da loja"
            name="name"
            autoComplete="organization"
            maxLength={80}
            value={form.name}
            error={errors.name}
            onValue={(name) => {
              change({ name })
            }}
          />
          <fieldset className="min-w-0">
            <legend className="mb-1.5 text-label font-medium">Tipo da loja</legend>
            <div className="grid grid-cols-2 gap-2">
              {storeKindSchema.options.map((kind) => (
                <Choice
                  key={kind}
                  name="kind"
                  label={kindLabels[kind]}
                  checked={form.kind === kind}
                  onChoose={() => {
                    change({ kind })
                  }}
                />
              ))}
            </div>
          </fieldset>
          <Field
            multiline
            label="Descrição curta"
            optional
            counter
            name="short_description"
            maxLength={200}
            value={form.short_description}
            error={errors.short_description}
            onValue={(short_description) => {
              change({ short_description })
            }}
          />
        </Section>

        <Section title="Onde e contato">
          <div className="grid gap-4 md:grid-cols-2">
            <Field
              label="Cidade"
              name="city"
              autoComplete="address-level2"
              maxLength={80}
              value={form.city}
              error={errors.city}
              onValue={(city) => {
                change({ city })
              }}
            />
            <Field
              label="Bairro"
              name="neighborhood"
              autoComplete="address-level3"
              maxLength={80}
              value={form.neighborhood}
              error={errors.neighborhood}
              onValue={(neighborhood) => {
                change({ neighborhood })
              }}
            />
          </div>
          <PhoneField
            label="WhatsApp da loja"
            name="whatsapp"
            hint="Os próximos pedidos chegam neste número."
            value={form.whatsapp}
            error={errors.whatsapp}
            onValue={(whatsapp) => {
              change({ whatsapp })
            }}
          />
        </Section>

        <Section title="Entrega e pedidos">
          <SwitchField
            name="delivery_enabled"
            label="Entrega"
            checked={form.delivery_enabled}
            onChange={(delivery_enabled) => {
              change({ delivery_enabled })
              clear(['pickup_enabled', 'delivery_fee_cents'])
            }}
          />
          {form.delivery_enabled && (
            <MoneyField
              label="Taxa de entrega"
              name="delivery_fee_cents"
              hint="Use 0,00 para entrega grátis."
              cents={form.delivery_fee_cents}
              error={errors.delivery_fee_cents}
              onCents={(delivery_fee_cents) => {
                change({ delivery_fee_cents })
              }}
            />
          )}
          <SwitchField
            name="pickup_enabled"
            label="Retirada na loja"
            checked={form.pickup_enabled}
            error={errors.pickup_enabled}
            onChange={(pickup_enabled) => {
              change({ pickup_enabled })
            }}
          />
          <div className="grid items-start gap-4 md:grid-cols-2">
            <MoneyField
              label="Pedido mínimo"
              name="min_order_cents"
              hint="Em branco, não há mínimo."
              cents={form.min_order_cents}
              error={errors.min_order_cents}
              onCents={(min_order_cents) => {
                change({ min_order_cents })
              }}
            />
            <Field
              label="Prazo de encomenda, em horas"
              name="order_lead_time_hours"
              inputMode="numeric"
              autoComplete="off"
              maxLength={3}
              hint="O que a loja anuncia. Cada produto tem o próprio prazo."
              value={form.order_lead_time_hours}
              error={errors.order_lead_time_hours}
              onValue={(text) => {
                change({ order_lead_time_hours: text.replace(/\D/g, '') })
              }}
            />
          </div>
          <Field
            multiline
            label="Regra de encomenda"
            optional
            counter
            name="order_policy"
            placeholder="Sinal, alteração e cancelamento"
            maxLength={300}
            value={form.order_policy}
            error={errors.order_policy}
            onValue={(order_policy) => {
              change({ order_policy })
            }}
          />
        </Section>
      </fieldset>
      <SaveBar
        aboveNav
        label="Salvar loja"
        saving={save.isPending}
        block={uploading ? 'Esperando a foto terminar de subir.' : dirty ? null : 'Nada mudou ainda.'}
        problem={
          save.isError
            ? describeFailure(save.error)
            : Object.keys(errors).length > 0
              ? 'Falta acertar o que está marcado acima.'
              : null
        }
      />
      <LeaveSheet blocker={blocker} />
    </form>
  )
}
