import { Link } from 'react-router'
import { Message } from '../components/states'
import { buttonClass } from '../components/ui'
import { useTitle } from '../lib/use-title'

/** Loja inexistente, em análise ou pausada: a API responde o mesmo para as três. */
export function NotFoundMessage() {
  return (
    <Message
      heading="h1"
      title="Não achamos essa loja"
      actions={
        <>
          <Link to="/" className={buttonClass()}>
            Ver as lojas
          </Link>
          <Link to="/buscar" className={buttonClass('text')}>
            Buscar pelo nome
          </Link>
        </>
      }
    >
      O endereço pode ter mudado, ou a loja está fora do ar por enquanto. Confira o link de onde você veio.
    </Message>
  )
}

export function NotFoundPage() {
  useTitle('Página não encontrada')
  return <NotFoundMessage />
}

/** Falha inesperada do app: oferece recarregar em vez de uma tela em branco. */
export function CrashPage() {
  useTitle('Algo deu errado')
  return (
    <main className="mx-auto max-w-[1120px] px-4 pt-4 md:px-6">
      <Message
        heading="h1"
        title="O Patisco tropeçou"
        actions={
          <button
            type="button"
            className={buttonClass()}
            onClick={() => {
              window.location.reload()
            }}
          >
            Recarregar a página
          </button>
        }
      >
        Algo quebrou do nosso lado. Recarregar costuma resolver.
      </Message>
    </main>
  )
}
