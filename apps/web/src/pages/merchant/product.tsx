import { ArrowLeftIcon } from '@phosphor-icons/react/dist/csr/ArrowLeft'
import {
  availabilityTypeSchema,
  categorySlugs,
  dietaryTags,
  speciesSchema,
  type CategorySlug,
  type MerchantProductDetail,
  type MerchantSession,
} from '@patisco/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode, type SubmitEvent } from 'react'
import { Link, useNavigate, useOutletContext, useParams } from 'react-router'
import { Choice } from '../../components/choice'
import { ErrorText, Field } from '../../components/field'
import { ConfirmSheet } from '../../components/merchant/confirm-sheet'
import { ImageUpload } from '../../components/merchant/image-upload'
import { LeaveSheet } from '../../components/merchant/leave-sheet'
import { MoneyField } from '../../components/merchant/money-field'
import { useNotify } from '../../components/merchant/notice-context'
import { OptionGroupsEditor } from '../../components/merchant/option-groups-editor'
import { SaveBar } from '../../components/merchant/save-bar'
import { SwitchField } from '../../components/merchant/switch'
import { Section } from '../../components/section'
import { Bone, ErrorMessage, Loading, Message } from '../../components/states'
import { buttonClass, Chip } from '../../components/ui'
import { availabilityLabels, dietaryLabels, speciesLabels } from '../../lib/format'
import { createProduct, deleteProduct, MerchantError, updateProduct } from '../../lib/merchant-api'
import { describeFailure, failureOf } from '../../lib/merchant-errors'
import { merchantProductQuery, merchantProductsQuery } from '../../lib/merchant-queries'
import { clearProductDraft, findProductDraft, saveProductDraft } from '../../lib/product-draft'
import {
  emptyProductForm,
  isProductChanged,
  productApiErrors,
  toCreateInput,
  toProductForm,
  toUpdateInput,
  validateProduct,
  type ProductForm,
} from '../../lib/product-form'
import { useFormErrors } from '../../lib/use-form-errors'
import { useLeaveGuard } from '../../lib/use-leave-guard'
import { useTitle } from '../../lib/use-title'

const categoryLabels: Record<CategorySlug, string> = {
  'bolos-festas': 'Bolos e festas',
  'petiscos-naturais': 'Petiscos naturais',
  'alimentacao-natural': 'Alimentação natural',
  'racoes-ofertas': 'Rações e ofertas',
}

export function NewProductPage() {
  useTitle('Novo produto')
  return <ProductEditor product={null} />
}

export function EditProductPage() {
  const { id = '' } = useParams()
  const query = useQuery(merchantProductQuery(id))
  useTitle(query.data?.name ?? 'Produto')

  if (query.data) return <ProductEditor key={query.data.id} product={query.data} />
  return (
    <>
      <BackLink />
      {query.isPending ? (
        <Loading label="Carregando produto">
          <Bone className="h-8 w-3/5" />
          <Bone className="mt-8 h-7 w-32" />
          <Bone className="mt-3 h-24 w-full max-w-2xl" />
          <Bone className="mt-4 h-18 w-full max-w-2xl" />
          <Bone className="mt-4 h-40 w-full max-w-2xl" />
        </Loading>
      ) : failureOf(query.error) === 'not_found' ? (
        <Message
          heading="h1"
          title="Este produto não está no seu cardápio"
          actions={
            <Link to="/painel/cardapio" className={buttonClass()}>
              Ver o cardápio
            </Link>
          }
        >
          Ele pode ter sido excluído, ou o link está incompleto.
        </Message>
      ) : (
        <ErrorMessage error={query.error} what="O produto não chegou" onRetry={() => void query.refetch()} />
      )}
    </>
  )
}

function BackLink() {
  return (
    <Link to="/painel/cardapio" className={`${buttonClass('text')} mb-2 min-h-11! text-label!`}>
      <ArrowLeftIcon size={16} aria-hidden="true" />
      Voltar ao cardápio
    </Link>
  )
}

function ProductEditor({ product }: { product: MerchantProductDetail | null }) {
  const { user } = useOutletContext<MerchantSession>()
  const client = useQueryClient()
  const navigate = useNavigate()
  const notify = useNotify()
  const target = product?.id ?? 'novo'
  const [before] = useState(() => (product ? toProductForm(product) : emptyProductForm))
  const [recovered] = useState(() => findProductDraft(user.id, target))
  const [form, setForm] = useState(recovered ?? before)
  const [hasOffer, setHasOffer] = useState(form.original_price_cents !== null)
  const [uploading, setUploading] = useState(false)
  const { formRef, errors, show, clear } = useFormErrors()
  const dirty = isProductChanged(before, form)
  const { blocker, release } = useLeaveGuard(dirty || uploading)

  const change = (patch: Partial<ProductForm>) => {
    const next = { ...form, ...patch }
    setForm(next)
    saveProductDraft({ userId: user.id, target, form: next })
    clear(Object.keys(patch))
  }

  const finish = async (message: string) => {
    clearProductDraft()
    release()
    notify(message)
    void client.invalidateQueries({ queryKey: merchantProductsQuery.queryKey })
    await navigate('/painel/cardapio')
  }

  const save = useMutation({
    mutationFn: () => (product ? updateProduct(product.id, toUpdateInput(before, form)) : createProduct(toCreateInput(form))),
    onSuccess: (saved) => finish(product ? `${saved.name} foi salvo.` : `${saved.name} entrou no cardápio.`),
    onError: (error) => {
      if (error instanceof MerchantError && error.details.length > 0) show(productApiErrors(error.details))
    },
  })

  const submit = (event: SubmitEvent) => {
    event.preventDefault()
    if (save.isPending || uploading) return
    const found = validateProduct(form)
    if (hasOffer && form.original_price_cents === null) {
      found.original_price_cents = 'Escreva o preço de antes ou desligue a oferta.'
    }
    if (Object.keys(found).length > 0) {
      save.reset()
      show(found)
      return
    }
    save.mutate()
  }

  const errorCount = Object.keys(errors).length
  return (
    <>
      <BackLink />
      <h1 className="font-display text-headline font-bold [overflow-wrap:anywhere] md:text-display">
        {product ? product.name : 'Novo produto'}
      </h1>
      {recovered && (
        <p role="status" className="mt-3 rounded-md bg-surface-2 p-3.5 text-label font-medium">
          Recuperamos o que você estava editando. Confira e salve.
        </p>
      )}
      <form ref={formRef} noValidate onSubmit={submit} className="mt-6 max-w-2xl">
        <div className="space-y-10">
          <Section title="O produto">
            <ImageUpload
              label="Foto do produto"
              hint="Luz natural e fundo simples funcionam bem."
              value={form.image_url}
              category={form.category ?? 'petiscos-naturais'}
              className="aspect-4/3 w-40 rounded-md"
              error={errors.image_url}
              onChange={(image_url) => {
                change({ image_url })
              }}
              onBusy={setUploading}
            />
            <Field
              label="Nome"
              name="name"
              autoComplete="off"
              maxLength={100}
              value={form.name}
              error={errors.name}
              onValue={(name) => {
                change({ name })
              }}
            />
            <Choices label="Categoria" error={errors.category}>
              <div className="grid grid-cols-2 gap-2">
                {categorySlugs.map((category) => (
                  <Choice
                    key={category}
                    name="category"
                    label={categoryLabels[category]}
                    checked={form.category === category}
                    onChoose={() => {
                      change({ category })
                    }}
                  />
                ))}
              </div>
            </Choices>
            <Field
              multiline
              label="Descrição"
              optional
              counter
              name="description"
              rows={4}
              placeholder="Ingredientes, tamanho, como conservar"
              maxLength={600}
              value={form.description}
              error={errors.description}
              onValue={(description) => {
                change({ description })
              }}
            />
          </Section>

          <Section title="Preço">
            <MoneyField
              label={hasOffer ? 'Preço da oferta' : 'Preço'}
              name="price_cents"
              cents={form.price_cents}
              error={errors.price_cents}
              {...(form.option_groups.length > 0 && { hint: 'Preço de partida. Os acréscimos das opções somam a ele.' })}
              onCents={(price_cents) => {
                change({ price_cents })
              }}
            />
            <SwitchField
              name="has_offer"
              label="Em oferta"
              checked={hasOffer}
              onChange={(on) => {
                setHasOffer(on)
                change({ original_price_cents: on ? before.original_price_cents : null })
              }}
            >
              Mostra o preço de antes riscado e o desconto.
            </SwitchField>
            {hasOffer && (
              <MoneyField
                label="Preço de antes"
                name="original_price_cents"
                cents={form.original_price_cents}
                error={errors.original_price_cents}
                onCents={(original_price_cents) => {
                  change({ original_price_cents })
                }}
              />
            )}
          </Section>

          <Section title="Para quem e quando">
            <Choices label="Feito para">
              <div className="grid gap-2 md:grid-cols-3">
                {speciesSchema.options.map((species) => (
                  <Choice
                    key={species}
                    name="species"
                    label={speciesLabels[species]}
                    checked={form.species === species}
                    onChoose={() => {
                      change({ species })
                    }}
                  />
                ))}
              </div>
            </Choices>
            <Choices label="Disponibilidade">
              <div className="grid grid-cols-2 gap-2">
                {availabilityTypeSchema.options.map((type) => (
                  <Choice
                    key={type}
                    name="availability_type"
                    label={availabilityLabels[type]}
                    checked={form.availability_type === type}
                    onChoose={() => {
                      change({ availability_type: type })
                      clear(['lead_time_hours'])
                    }}
                  />
                ))}
              </div>
            </Choices>
            {form.availability_type === 'made_to_order' && (
              <Field
                label="Prazo da encomenda, em horas"
                name="lead_time_hours"
                inputMode="numeric"
                autoComplete="off"
                placeholder="48"
                maxLength={3}
                hint={leadTimeHint(form.lead_time_hours)}
                value={form.lead_time_hours}
                error={errors.lead_time_hours}
                onValue={(text) => {
                  change({ lead_time_hours: text.replace(/\D/g, '') })
                }}
              />
            )}
            <Choices label="Selos alimentares (opcional)">
              <div className="flex flex-wrap gap-2">
                {dietaryTags.map((tag) => {
                  const selected = form.dietary_tags.includes(tag)
                  return (
                    <Chip
                      key={tag}
                      selected={selected}
                      onClick={() => {
                        change({
                          dietary_tags: dietaryTags.filter((item) =>
                            item === tag ? !selected : form.dietary_tags.includes(item),
                          ),
                        })
                      }}
                    >
                      {dietaryLabels[tag]}
                    </Chip>
                  )
                })}
              </div>
              <p className="mt-2 text-label text-muted">Marque só o que a receita garante: o cliente filtra por eles.</p>
            </Choices>
          </Section>

          <Section title="Personalização">
            <SwitchField
              name="is_customizable"
              label="Personalizável com o pet"
              checked={form.is_customizable}
              onChange={(is_customizable) => {
                change({ is_customizable })
              }}
            >
              {form.availability_type === 'made_to_order'
                ? 'Mostra o produto como personalizável. Sob encomenda, o montador já pede nome, idade do pet e observação.'
                : 'O montador passa a pedir nome do pet, idade e observação, como para escrever no bolo.'}
            </SwitchField>
            <div>
              <h3 className="text-title font-semibold">Grupos de opções</h3>
              <p className="mt-1 mb-4 text-label text-muted">
                Tamanho, sabor, adicionais. O cliente vê na ordem em que estiverem aqui.
              </p>
              <OptionGroupsEditor
                groups={form.option_groups}
                errors={errors}
                onChange={(option_groups) => {
                  change({ option_groups })
                }}
              />
            </div>
          </Section>

          <Section title="Na vitrine">
            <SwitchField
              name="is_active"
              label="Produto ativo"
              checked={form.is_active}
              onChange={(is_active) => {
                change({ is_active })
              }}
            >
              Desligado, ele some da vitrine e continua no seu cardápio.
            </SwitchField>
            {product && <DeleteProduct product={product} onDone={finish} />}
          </Section>
        </div>
        <SaveBar
          label={product ? 'Salvar alterações' : 'Adicionar ao cardápio'}
          saving={save.isPending}
          block={uploading ? 'Esperando a foto terminar de subir.' : product && !dirty ? 'Nada mudou ainda.' : null}
          problem={
            save.isError
              ? describeFailure(save.error)
              : errorCount > 0
                ? 'Falta acertar o que está marcado acima.'
                : null
          }
        />
      </form>
      <LeaveSheet blocker={blocker} onDiscard={clearProductDraft} />
    </>
  )
}

function leadTimeHint(text: string): string {
  const hours = Number(text)
  if (hours >= 24 && hours % 24 === 0) {
    const days = hours / 24
    return `Equivale a ${days} ${days === 1 ? 'dia' : 'dias'}. O cliente só escolhe datas depois desse prazo.`
  }
  return 'O cliente só escolhe datas depois desse prazo. 48 horas são 2 dias.'
}

function Choices({ label, error, children }: { label: string; error?: string | undefined; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-label font-medium">{label}</legend>
      {children}
      {error && (
        <div data-error tabIndex={-1}>
          <ErrorText>{error}</ErrorText>
        </div>
      )}
    </fieldset>
  )
}

/** Produto com pedido não pode sumir do histórico: o mesmo diálogo passa a oferecer a desativação. */
function DeleteProduct({
  product,
  onDone,
}: {
  product: MerchantProductDetail
  onDone: (message: string) => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const remove = useMutation({
    mutationFn: () => deleteProduct(product.id),
    onSuccess: () => onDone(`${product.name} foi excluído.`),
  })
  const deactivate = useMutation({
    mutationFn: () => updateProduct(product.id, { is_active: false }),
    onSuccess: () => onDone(`${product.name} saiu da vitrine e continua no cardápio como inativo.`),
  })
  const inUse = remove.isError && failureOf(remove.error) === 'product_in_use'
  const busy = remove.isPending || deactivate.isPending
  const problem = deactivate.isError
    ? describeFailure(deactivate.error)
    : remove.isError && !inUse
      ? describeFailure(remove.error)
      : null

  return (
    <>
      <button
        type="button"
        className="pressable inline-flex min-h-12 items-center text-label font-medium text-danger underline decoration-1 underline-offset-4"
        onClick={() => {
          remove.reset()
          deactivate.reset()
          setOpen(true)
        }}
      >
        Excluir produto
      </button>
      <ConfirmSheet
        open={open}
        title={inUse ? 'Este produto já tem pedidos' : 'Excluir este produto?'}
        confirmLabel={
          inUse
            ? deactivate.isPending
              ? 'Desativando…'
              : 'Desativar produto'
            : remove.isPending
              ? 'Excluindo…'
              : 'Excluir produto'
        }
        cancelLabel={inUse ? 'Deixar como está' : 'Manter produto'}
        busy={busy || (inUse && !product.is_active)}
        problem={problem}
        onConfirm={() => {
          if (inUse) deactivate.mutate()
          else remove.mutate()
        }}
        onClose={() => {
          setOpen(false)
        }}
      >
        {inUse ? (
          <div role="alert" className="space-y-3">
            <p>
              <strong className="font-semibold">{product.name}</strong> está em pedidos registrados, e excluir apagaria
              parte do seu histórico.
            </p>
            <p>
              {product.is_active
                ? 'Desative: ele some da vitrine e os pedidos continuam completos. Alterações não salvas nesta tela serão descartadas.'
                : 'Ele já está inativo, então não aparece na vitrine.'}
            </p>
          </div>
        ) : (
          <p>
            <strong className="font-semibold">{product.name}</strong> sai do cardápio de vez, com as opções dele. Não dá
            para desfazer.
          </p>
        )}
      </ConfirmSheet>
    </>
  )
}
