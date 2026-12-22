import { WhatsappLogoIcon } from '@phosphor-icons/react/dist/csr/WhatsappLogo'
import { whatsappLink } from '../lib/format'
import { buttonClass } from './ui'

export function WhatsappButton({ phone }: { phone: string }) {
  return (
    <a
      href={whatsappLink(phone)}
      target="_blank"
      rel="noreferrer"
      className={`${buttonClass()} w-full`}
    >
      <WhatsappLogoIcon size={24} aria-hidden="true" />
      Falar com a loja no WhatsApp
    </a>
  )
}
