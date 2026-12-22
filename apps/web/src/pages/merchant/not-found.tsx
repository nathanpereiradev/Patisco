import { Link } from 'react-router'
import { Message } from '../../components/states'
import { buttonClass } from '../../components/ui'
import { useTitle } from '../../lib/use-title'

export function PanelNotFoundPage() {
  useTitle('Página não encontrada')
  return (
    <Message
      heading="h1"
      title="Esta tela não existe no painel"
      actions={
        <Link to="/painel" className={buttonClass()}>
          Ver os pedidos
        </Link>
      }
    >
      Confira o endereço ou siga pelos pedidos da loja.
    </Message>
  )
}
