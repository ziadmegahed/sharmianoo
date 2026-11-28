import { Suspense } from 'react'
import { AdminSetup } from '@/components/admin-setup'

export const metadata = { title: 'Configurazione titolare | Mercato Verde' }

export default function AdminSetupPage() {
  return <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#f8f7f2] text-sm text-[#77796f]">Caricamento…</main>}><AdminSetup /></Suspense>
}
