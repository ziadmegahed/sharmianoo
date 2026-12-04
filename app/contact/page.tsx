import type { Metadata } from 'next'
import { ContactPage } from '@/components/contact-page'

export const metadata: Metadata = {
  title: 'Contatti e assistenza | Sharmianoo',
  description: 'Scrivi a Sharmianoo per un ordine, un prodotto o una consegna a Sharm El Sheikh.',
}

export default function Page() {
  return <ContactPage />
}
