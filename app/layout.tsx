import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { DM_Sans, Newsreader } from 'next/font/google'
import './globals.css'

const body = DM_Sans({ subsets: ['latin'], variable: '--font-body', display: 'swap' })
const display = Newsreader({ subsets: ['latin'], variable: '--font-display', display: 'swap', weight: ['400', '500', '600'] })

export const metadata: Metadata = {
  title: 'Sharmianoo | Spesa online a Sharm El Sheikh',
  description: 'Prodotti italiani e di qualità consegnati al tuo hotel, appartamento o a casa a Sharm El Sheikh.',
  icons: { icon: '/icon-light-32x32.png?v=2', apple: '/SHARMIANOO.png' },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#fffefa',
  width: 'device-width',
  initialScale: 1,
  userScalable: true,
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="it" className={`${body.variable} ${display.variable}`}><body className="antialiased">{children}{process.env.NODE_ENV === 'production' && <Analytics />}</body></html>
}
