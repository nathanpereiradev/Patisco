import { WhatsappLogoIcon } from '@phosphor-icons/react/dist/csr/WhatsappLogo'
import { whatsappLink } from '../lib/format'
import { buttonClass } from './ui'

export function WhatsappButton({ phone, productName }: { phone: string; productName?: string }) {
  return (
    <a
      href={whatsappLink(phone, productName)}
      target="_blank"
      rel="noreferrer"
      className={`${buttonClass()} w-full`}
    >
      <WhatsappLogoIcon size={24} aria-hidden="true" />
      Falar com a loja no WhatsApp
    </a>
  )
}
