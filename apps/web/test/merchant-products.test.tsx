import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { page } from './helpers'
import { bodyOf, failure, merchantCake, openPanel, photoUrl, png, session } from './merchant-helpers'

type Call = (url: URL, init?: RequestInit) => unknown
const productPath = '/api/merchant/products/bolo-1'
const uploadPath = '/api/merchant/uploads/image'

const createObjectURL = vi.fn(() => 'blob:previa')
const revokeObjectURL = vi.fn()
beforeEach(() => {
  createObjectURL.mockClear()
  revokeObjectURL.mockClear()
  Object.assign(URL, { createObjectURL, revokeObjectURL })
})
afterEach(() => {
  Object.assign(URL, { createObjectURL: undefined, revokeObjectURL: undefined })
})

/** Edição com PATCH e DELETE no mesmo caminho do GET. */
function openEditor(write: Call, overrides = {}) {
  return openPanel('/painel/cardapio/bolo-1', {
    [productPath]: (url: URL, init?: RequestInit) =>
      init?.method && init.method !== 'GET' ? write(url, init) : { data: merchantCake },
    ...overrides,
  })
}
const saved = () => ({ data: merchantCake })

describe('cardápio', () => {
  const kibble = {
    ...merchantCake,
    id: 'racao-1',
    name: 'Ração adulta',
    is_active: false,
    is_customizable: false,
    original_price_cents: 9900,
    discount_percent: 10,
  }

  it('busca, filtra e desativa', async () => {
    const patch = vi.fn<Call>(() => ({ data: { ...merchantCake, is_active: false } }))
    const { user } = openPanel('/painel/cardapio', {
      '/api/merchant/products': () => page([merchantCake, kibble]),
      [productPath]: patch,
    })
    expect(await screen.findByText('Encomenda 48 h, Personalizável')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Ofertas' }))
    expect(screen.queryByText(merchantCake.name)).not.toBeInTheDocument()
    expect(screen.getByText('10% menos')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Todos' }))
    await user.type(screen.getByRole('searchbox'), 'maca cenoura')
    expect(screen.getAllByRole('listitem').some((item) => item.textContent.includes('Ração'))).toBe(false)
    await user.click(screen.getByRole('switch', { name: `Ativo: ${merchantCake.name}` }))
    expect(await screen.findByText(/saiu da vitrine/)).toBeVisible()
    expect(bodyOf(patch.mock.calls[0]?.[1])).toEqual({ is_active: false })
  })

  it('carrega o cardápio inteiro para a busca', async () => {
    const { to } = openPanel('/painel/cardapio', {
      '/api/merchant/products': (url) => page([url.searchParams.get('page') === '2' ? kibble : merchantCake], 40),
    })
    expect(await screen.findByText('Ração adulta')).toBeVisible()
    expect(to('/api/merchant/products').map((url) => url.searchParams.get('limit'))).toEqual(['50', '50'])
  })
})

describe('formulário de produto', () => {
  it('cria produto personalizável, em oferta e com grupo de opções', async () => {
    const create = vi.fn<Call>((_url, init) =>
      init?.method === 'POST' ? Response.json({ data: merchantCake }, { status: 201 }) : page([merchantCake]),
    )
    const { user, router } = openPanel('/painel/cardapio/novo', { '/api/merchant/products': create })
    await user.type(await screen.findByLabelText('Nome'), 'Bolo de festa')
    await user.click(screen.getByRole('radio', { name: 'Bolos e festas' }))
    await user.type(screen.getByLabelText('Preço (R$)'), '8900')
    expect(screen.getByLabelText('Preço (R$)')).toHaveValue('89,00')
    await user.click(screen.getByRole('switch', { name: 'Em oferta' }))
    await user.type(screen.getByLabelText('Preço de antes (R$)'), '8000')
    await user.click(screen.getByRole('radio', { name: 'Sob encomenda' }))
    await user.click(screen.getByRole('button', { name: 'Sem açúcar' }))
    await user.click(screen.getByRole('switch', { name: 'Personalizável com o pet' }))
    await user.click(screen.getByRole('button', { name: 'Adicionar grupo' }))
    await user.type(screen.getByLabelText('Nome do grupo'), 'Tamanho')
    await user.type(screen.getByLabelText('Opção 1'), 'Pequeno')
    await user.click(screen.getByRole('button', { name: 'Adicionar ao cardápio' }))

    // Faltou o prazo, e o preço de antes é menor.
    expect(create.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false)
    await user.type(screen.getByLabelText('Prazo da encomenda, em horas'), '48')
    await user.click(screen.getByRole('button', { name: 'Adicionar ao cardápio' }))
    expect(screen.getByLabelText('Preço de antes (R$)')).toHaveAccessibleDescription(/maior que o preço atual/)
    await user.clear(screen.getByLabelText('Preço de antes (R$)'))
    await user.type(screen.getByLabelText('Preço de antes (R$)'), '10000')
    await user.click(screen.getByRole('button', { name: 'Adicionar ao cardápio' }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/painel/cardapio')
    })
    const post = create.mock.calls.find(([, init]) => init?.method === 'POST')
    expect(bodyOf(post?.[1])).toEqual({
      name: 'Bolo de festa',
      category: 'bolos-festas',
      description: '',
      price_cents: 8900,
      original_price_cents: 10000,
      species: 'both',
      availability_type: 'made_to_order',
      lead_time_hours: 48,
      is_customizable: true,
      is_active: true,
      image_url: null,
      dietary_tags: ['sem-acucar'],
      option_groups: [
        {
          name: 'Tamanho',
          min_select: 1,
          max_select: 1,
          options: [{ name: 'Pequeno', price_delta_cents: 0, is_active: true }],
        },
      ],
    })
  })

  it('ao editar opções, mantém os ids e envia só o que mudou', async () => {
    const patch = vi.fn<Call>(saved)
    const { user } = openEditor(patch)
    const size = within(await screen.findByRole('group', { name: 'Tamanho' }))
    await user.click(size.getByRole('button', { name: 'Descer Pequeno' }))
    await user.click(size.getByRole('button', { name: 'Adicionar opção' }))
    await user.type(size.getByLabelText('Opção 3'), 'Grande')
    await user.click(screen.getByRole('button', { name: 'Descer Tamanho' }))
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => {
      expect(patch).toHaveBeenCalled()
    })
    expect(bodyOf(patch.mock.calls[0]?.[1])).toEqual({
      option_groups: [
        {
          id: 'extras',
          name: 'Adicionais',
          min_select: 0,
          max_select: 3,
          options: [{ id: 'vela', name: 'Vela', price_delta_cents: 500, is_active: true }],
        },
        {
          id: 'tamanho',
          name: 'Tamanho',
          min_select: 1,
          max_select: 1,
          options: [
            { id: 'm', name: 'Médio', price_delta_cents: 3500, is_active: true },
            { id: 'p', name: 'Pequeno', price_delta_cents: 0, is_active: true },
            { name: 'Grande', price_delta_cents: 0, is_active: true },
          ],
        },
      ],
    })
  })

  it('exige opções disponíveis para o mínimo do grupo', async () => {
    const patch = vi.fn<Call>(saved)
    const { user } = openEditor(patch)
    const size = within(await screen.findByRole('group', { name: 'Tamanho' }))
    for (const option of size.getAllByRole('switch', { name: 'Disponível' })) await user.click(option)
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    expect(await size.findByText('O grupo precisa de opções ativas suficientes para o mínimo.')).toHaveFocus()
    expect(patch).not.toHaveBeenCalled()
  })

  it('com pedidos, troca a exclusão por desativar no mesmo diálogo', async () => {
    const write = vi.fn<Call>((_url, init) =>
      init?.method === 'DELETE' ? failure(409, 'product_in_use') : { data: { ...merchantCake, is_active: false } },
    )
    const { user, router } = openEditor(write)
    await user.click(await screen.findByRole('button', { name: 'Excluir produto' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Excluir produto' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Este produto já tem pedidos' }))
    await user.click(dialog.getByRole('button', { name: 'Desativar produto' }))
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/painel/cardapio')
    })
    expect(bodyOf(write.mock.calls[1]?.[1])).toEqual({ is_active: false })
  })

  it('exclui o produto sem pedidos', async () => {
    const write = vi.fn<Call>(() => new Response(null, { status: 204 }))
    const { user } = openEditor(write)
    await user.click(await screen.findByRole('button', { name: 'Excluir produto' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Excluir produto' }))
    expect(await screen.findByText(`${merchantCake.name} foi excluído.`)).toBeVisible()
    expect(write.mock.calls[0]?.[1]?.method).toBe('DELETE')
  })

  it('pergunta antes de sair com alteração', async () => {
    const { user, router } = openEditor(saved)
    await user.type(await screen.findByLabelText('Nome'), ' novo')
    await user.click(screen.getByRole('link', { name: 'Voltar ao cardápio' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Continuar editando' }))
    expect(router.state.location.pathname).toBe('/painel/cardapio/bolo-1')
    await user.click(screen.getByRole('link', { name: 'Voltar ao cardápio' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Descartar alterações' }))
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/painel/cardapio')
    })
  })

  it('sessão que termina ao salvar não perde o que foi digitado', async () => {
    let alive = true
    const { user, router } = openEditor(
      () => {
        alive = false
        return failure(401, 'unauthorized')
      },
      {
        '/api/merchant/auth/me': () => (alive ? { data: session() } : failure(401, 'unauthorized')),
        '/api/merchant/auth/login': () => {
          alive = true
          return { data: session() }
        },
      },
    )
    await user.type(await screen.findByLabelText('Nome'), ' especial')
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    await user.type(await screen.findByLabelText('E-mail'), 'nina@lojista.example')
    await user.type(screen.getByLabelText('Senha'), 'patisco-local-dev')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByText(/Recuperamos o que você estava editando/)).toBeVisible()
    expect(router.state.location.pathname).toBe('/painel/cardapio/bolo-1')
    expect(screen.getByLabelText('Nome')).toHaveValue(`${merchantCake.name} especial`)
  })
})

describe('foto do produto', () => {
  const input = () => screen.getByLabelText<HTMLInputElement>(/foto: foto do produto/)

  it('envia, mostra, salva o caminho interno e devolve a prévia', async () => {
    const patch = vi.fn<Call>(saved)
    let finish: (value: unknown) => void = () => undefined
    const upload = vi.fn<Call>(() => new Promise((resolve) => (finish = resolve)))
    const { user } = openEditor(patch, { [uploadPath]: upload })
    await screen.findByLabelText('Nome')
    await user.upload(input(), png())
    expect(await screen.findByRole('img', { name: /Prévia/ })).toHaveAttribute('src', 'blob:previa')
    expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeDisabled()
    expect((upload.mock.calls[0]?.[1]?.body as FormData).get('file')).toBeInstanceOf(File)
    finish(Response.json({ data: { key: photoUrl.slice(11), url: photoUrl } }, { status: 201 }))
    await waitFor(() => {
      expect(screen.getByRole('img', { name: /Prévia/ })).toHaveAttribute('src', photoUrl)
    })
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:previa')
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))
    await waitFor(() => {
      expect(bodyOf(patch.mock.calls[0]?.[1])).toEqual({ image_url: photoUrl })
    })
  })

  it('recusa tipo e tamanho antes de gastar internet', async () => {
    const upload = vi.fn<Call>()
    openEditor(saved, { [uploadPath]: upload })
    await screen.findByLabelText('Nome')
    fireEvent.change(input(), { target: { files: [png('foto.heic', 'image/heic')] } })
    expect(await screen.findByRole('alert')).toHaveTextContent('JPEG, PNG ou WebP')
    fireEvent.change(input(), { target: { files: [png('grande.png', 'image/png', 4 * 1024 * 1024)] } })
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Esta foto tem 4 MB, e o limite é 3 MB.')
    })
    expect(upload).not.toHaveBeenCalled()
    expect(createObjectURL).not.toHaveBeenCalled()
  })

  it('na falha, limpa o campo, devolve a prévia e tenta de novo', async () => {
    const answers = [failure(500, 'internal_error'), Response.json({ data: { key: photoUrl.slice(11), url: photoUrl } })]
    const { user } = openEditor(saved, { [uploadPath]: () => answers.shift() })
    await screen.findByLabelText('Nome')
    await user.upload(input(), png())
    const retry = await screen.findByRole('button', { name: 'Tentar enviar de novo' })
    expect(input().value).toBe('')
    expect(revokeObjectURL).toHaveBeenCalledTimes(1)
    await user.click(retry)
    await waitFor(() => {
      expect(screen.getByRole('img', { name: /Prévia/ })).toHaveAttribute('src', photoUrl)
    })
    expect(revokeObjectURL).toHaveBeenCalledTimes(2)

    await user.click(screen.getByRole('button', { name: 'Remover foto do produto' }))
    expect(screen.queryByRole('img', { name: /Prévia/ })).not.toBeInTheDocument()
    expect(input().value).toBe('')
  })

  it('cancela o envio e devolve a prévia ao fechar a tela', async () => {
    let signal: AbortSignal | null | undefined
    const { user, unmount } = openEditor(saved, {
      [uploadPath]: (_url: URL, init?: RequestInit) => {
        signal = init?.signal
        return new Promise(() => undefined)
      },
    })
    await screen.findByLabelText('Nome')
    await user.upload(input(), png())
    await screen.findByText('Enviando foto…')
    unmount()
    expect(signal?.aborted).toBe(true)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:previa')
  })
})
