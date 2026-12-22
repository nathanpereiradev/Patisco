import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { readAuthState } from '../src/lib/auth-state'
import { merchantMark } from '../src/lib/merchant-mark'
import { mockApi, never, page, renderApp } from './helpers'
import { bodyOf, failure, merchantStore, openPanel, order, session } from './merchant-helpers'

const signedOut = () => failure(401, 'unauthorized')
type Call = (url: URL, init?: RequestInit) => unknown

describe('entrada', () => {
  it('entra com cookie e volta para a tela pedida', async () => {
    let inside = false
    const login = vi.fn<Call>(() => {
      inside = true
      return { data: session() }
    })
    const { user } = openPanel('/painel/cardapio?mostrar=ativos', {
      '/api/merchant/auth/me': () => (inside ? { data: session() } : signedOut()),
      '/api/merchant/auth/login': login,
    })
    expect(await screen.findByText('Entre com a conta da loja para abrir o painel.')).toBeVisible()
    await user.type(screen.getByLabelText('E-mail'), ' Nina@lojista.example ')
    await user.type(screen.getByLabelText('Senha'), 'patisco-local-dev')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Cardápio' })).toBeVisible()
    expect(await screen.findByRole('button', { name: 'Ativos' })).toHaveAttribute('aria-pressed', 'true')
    const init = login.mock.calls[0]?.[1]
    expect(init?.credentials).toBe('include')
    expect(bodyOf(init)).toEqual({ email: 'nina@lojista.example', password: 'patisco-local-dev' })
    await waitFor(() => {
      expect(merchantMark.get()).toBe(true)
    })
  })

  it('senha errada fica na tela, e origem recusada tem aviso próprio', async () => {
    const answers = [signedOut(), failure(403, 'forbidden_origin')]
    mockApi({ '/api/merchant/auth/login': () => answers.shift() })
    const { user } = renderApp('/entrar')
    await user.click(await screen.findByRole('button', { name: 'Entrar' }))
    expect(screen.getByLabelText('E-mail')).toHaveFocus()
    await user.type(screen.getByLabelText('E-mail'), 'a@b.example')
    await user.type(screen.getByLabelText('Senha'), 'x')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('não tem permissão')
    })
  })

  it('não volta para fora do painel', () => {
    for (const from of ['https://golpe.example', '//golpe.example', '/painelx', 3, undefined]) {
      expect(readAuthState({ from }).from).toBe('/painel')
    }
    expect(readAuthState({ from: '/painel/loja', reason: 'expired' })).toEqual({ from: '/painel/loja', reason: 'expired' })
    expect(readAuthState(null).reason).toBeUndefined()
  })

  it('o link da vitrine leva à entrada ou ao painel', async () => {
    mockApi()
    renderApp('/')
    expect(await screen.findByRole('link', { name: 'Sou lojista' })).toHaveAttribute('href', '/entrar')
    merchantMark.set('1')
    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Sou lojista' })).toHaveAttribute('href', '/painel')
    })
  })
})

describe('cadastro', () => {
  async function open(register: Call) {
    mockApi({
      '/api/merchant/auth/register': register,
      '/api/merchant/auth/me': () => ({ data: session('pending') }),
      '/api/merchant/products': () => page([]),
    })
    const view = renderApp('/entrar/cadastro')
    await screen.findByRole('heading', { level: 1, name: 'Cadastrar minha loja' })
    return view
  }
  async function fill(user: Awaited<ReturnType<typeof open>>['user']) {
    await user.type(screen.getByLabelText('Nome da loja'), 'Pão & Pata')
    await user.click(screen.getByRole('radio', { name: 'Petiscaria' }))
    await user.type(screen.getByLabelText('Cidade'), 'Santos')
    await user.type(screen.getByLabelText('Bairro'), 'Gonzaga')
    await user.type(screen.getByLabelText('WhatsApp da loja'), '13900000000')
    await user.type(screen.getByLabelText('Seu nome'), 'Nina')
    await user.type(screen.getByLabelText('E-mail'), 'nina@lojista.example')
    await user.type(screen.getByLabelText('Senha'), 'uma frase boa')
  }

  it('mostra o endereço enquanto se digita e abre o painel com o aviso de análise', async () => {
    const register = vi.fn<Call>(() => Response.json({ data: session('pending') }, { status: 201 }))
    const { user, router } = await open(register)
    await fill(user)
    expect(screen.getByLabelText('Endereço da vitrine')).toHaveValue('pao-pata')
    expect(screen.getByText('patisco.com.br/').parentElement).toHaveTextContent('patisco.com.br/pao-pata')
    await user.click(screen.getByRole('button', { name: 'Criar minha loja' }))
    expect(await screen.findByText(/ainda aguarda aprovação/)).toBeVisible()
    expect(router.state.location.pathname).toBe('/painel/cardapio')
    expect(bodyOf(register.mock.calls[0]?.[1])).toEqual({
      name: 'Nina',
      email: 'nina@lojista.example',
      password: 'uma frase boa',
      store: {
        slug: 'pao-pata',
        name: 'Pão & Pata',
        kind: 'petiscaria',
        short_description: '',
        city: 'Santos',
        neighborhood: 'Gonzaga',
        whatsapp: '5513900000000',
      },
    })
  })

  it('recusa endereço reservado e normaliza o que foi digitado', async () => {
    const register = vi.fn<Call>()
    const { user } = await open(register)
    await fill(user)
    const slug = screen.getByLabelText('Endereço da vitrine')
    await user.clear(slug)
    await user.type(slug, 'Painel')
    expect(slug).toHaveAccessibleDescription(/reservado pelo Patisco/)
    await user.click(screen.getByRole('button', { name: 'Criar minha loja' }))
    expect(register).not.toHaveBeenCalled()
    await user.clear(slug)
    await user.type(slug, 'Minha Loja É-')
    await user.tab()
    expect(slug).toHaveValue('minha-loja-e')
  })

  it('marca o e-mail e o endereço que já existem', async () => {
    const answers = [failure(409, 'email_taken'), failure(409, 'slug_taken')]
    const { user } = await open(() => answers.shift())
    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Criar minha loja' }))
    await waitFor(() => {
      expect(screen.getByLabelText('E-mail')).toHaveFocus()
    })
    expect(screen.getByLabelText('E-mail')).toHaveAccessibleDescription(/já tem uma conta/)
    await user.click(screen.getByRole('button', { name: 'Criar minha loja' }))
    await waitFor(() => {
      expect(screen.getByLabelText('Endereço da vitrine')).toHaveAccessibleDescription(/já é de outra loja/)
    })
  })
})

describe('sessão do painel', () => {
  it('não mostra nada privado antes de conferir', async () => {
    const { to } = openPanel('/painel', { '/api/merchant/auth/me': never })
    // O mesmo esqueleto serve ao arquivo do painel e à sessão: espera a consulta começar.
    await waitFor(() => {
      expect(to('/api/merchant/auth/me')).toHaveLength(1)
    })
    expect(screen.getByText('Abrindo o painel')).toBeInTheDocument()
    expect(screen.queryByText(order.public_code)).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Painel' })).not.toBeInTheDocument()
  })

  it('sessão que termina durante o uso leva à entrada com aviso', async () => {
    let alive = true
    const { user, router } = openPanel('/painel', {
      '/api/merchant/auth/me': () => (alive ? { data: session() } : signedOut()),
      '/api/merchant/orders': () => (alive ? page([order]) : signedOut()),
      '/api/merchant/orders/pedido-1/status': signedOut,
    })
    await screen.findByText(order.public_code)
    alive = false
    await user.click(screen.getByRole('button', { name: 'Confirmar pedido' }))
    expect(await screen.findByText(/Sua sessão terminou/)).toBeVisible()
    expect(router.state.location.pathname).toBe('/entrar')
    expect(screen.queryByText(order.public_code)).not.toBeInTheDocument()
    expect(merchantMark.get()).toBe(false)
  })

  it('sai de verdade e não deixa voltar', async () => {
    let inside = true
    const { user, router } = openPanel('/painel', {
      '/api/merchant/auth/me': () => (inside ? { data: session() } : signedOut()),
      '/api/merchant/auth/logout': () => {
        inside = false
        return new Response(null, { status: 204 })
      },
    })
    await user.click(await screen.findByRole('button', { name: 'Sair' }))
    expect(await screen.findByText('Você saiu do painel neste aparelho.')).toBeVisible()
    await router.navigate('/painel')
    expect(await screen.findByText('Entre com a conta da loja para abrir o painel.')).toBeVisible()
  })

  it('se a saída falhar, avisa em vez de fingir que saiu', async () => {
    const { user, router } = openPanel('/painel', { '/api/merchant/auth/logout': () => failure(500, 'internal_error') })
    await user.click(await screen.findByRole('button', { name: 'Sair' }))
    expect(await screen.findByText(/Você continua dentro do painel/)).toBeVisible()
    expect(router.state.location.pathname).toBe('/painel')
  })

  it.each([
    ['pending', /aguarda aprovação para aparecer na vitrine pública/],
    ['paused', /está pausada e não aparece/],
  ] as const)('avisa a loja %s e não oferece a vitrine', async (status, text) => {
    openPanel('/painel', { '/api/merchant/auth/me': () => ({ data: session(status) }) })
    expect(await screen.findByText(text)).toBeVisible()
    expect(screen.queryByRole('link', { name: 'Ver vitrine' })).not.toBeInTheDocument()
  })

  it('abre e fecha a loja na hora', async () => {
    const patch = vi.fn<Call>((_url, init) => ({ data: { ...merchantStore, ...bodyOf(init) } }))
    const { user } = openPanel('/painel', { '/api/merchant/store': patch })
    await user.click(await screen.findByRole('switch', { name: 'Loja aberta' }))
    expect(await screen.findByRole('switch', { name: 'Loja fechada' })).not.toBeChecked()
    expect(bodyOf(patch.mock.calls[0]?.[1])).toEqual({ is_open: false })
    expect(within(screen.getByRole('navigation', { name: 'Painel' })).getAllByRole('link')).toHaveLength(3)
  })
})
