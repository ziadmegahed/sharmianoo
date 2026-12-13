'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Menu, Search, ShoppingBag, X } from 'lucide-react'
import { supportEmail, supportWhatsAppLabel, supportWhatsAppUrl } from '@/lib/support-contact'
import { FIXED_DELIVERY_FEE_EUR } from '@/lib/delivery'
import type { WebsiteLanguage } from '@/lib/website-language'

export const DELIVERY_AREAS = ['Naama Bay', 'Hadaba', 'Old Market', 'Nabq Bay', 'Soho Square', 'Sharks Bay']

const formatPrice = (amount: number) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(amount)

const chromeCopy = {
  it: {
    delivery: 'Consegna a Sharm El Sheikh',
    home: 'Home', shop: 'Shop', categories: 'Categorie', contact: 'Contatti',
    menu: 'Menu', closeMenu: 'Chiudi menu', language: 'Lingua', search: 'Cerca un prodotto…', bag: 'Carrello',
    tagline: 'Prodotti buoni, a Sharm El Sheikh.',
    areasTitle: 'Zone di consegna', areasNote: 'Consegna in hotel, appartamento o a casa',
    serviceTitle: 'Servizio', feeLine: `Consegna ${formatPrice(FIXED_DELIVERY_FEE_EUR)} a ordine`, cashLine: 'Pagamento in contanti alla consegna',
    helpTitle: 'Assistenza', contactPage: 'Pagina Contatti', admin: 'Area riservata',
  },
  en: {
    delivery: 'Delivery across Sharm El Sheikh',
    home: 'Home', shop: 'Shop', categories: 'Categories', contact: 'Contact',
    menu: 'Menu', closeMenu: 'Close menu', language: 'Language', search: 'Search products…', bag: 'Basket',
    tagline: 'Good groceries, in Sharm El Sheikh.',
    areasTitle: 'Delivery areas', areasNote: 'Delivered to your hotel, apartment or home',
    serviceTitle: 'Service', feeLine: `${formatPrice(FIXED_DELIVERY_FEE_EUR)} delivery per order`, cashLine: 'Cash on delivery',
    helpTitle: 'Help', contactPage: 'Contact page', admin: 'Staff area',
  },
} satisfies Record<WebsiteLanguage, Record<string, string>>

type HeaderProps = {
  language: WebsiteLanguage
  onLanguageChange: (language: WebsiteLanguage) => void
  active?: 'home' | 'contact'
  search?: { value: string; onChange: (value: string) => void; onSubmit: () => void; placeholder?: string }
  cart?: { count: number; total: number; onOpen: () => void; label?: string }
}

export function LanguageToggle({ language, onChange, label }: { language: WebsiteLanguage; onChange: (language: WebsiteLanguage) => void; label: string }) {
  return <div role="group" aria-label={label} className="flex h-9 items-center rounded-full border border-line bg-white p-0.5 text-[12px] font-medium">
    {(['it', 'en'] as const).map((code) => <button key={code} type="button" aria-pressed={language === code} onClick={() => onChange(code)} className={`h-full min-w-9 rounded-full px-2.5 uppercase transition-colors ${language === code ? 'bg-brand text-white' : 'text-ink-muted hover:text-ink'}`}>{code}</button>)}
  </div>
}

export function SiteHeader({ language, onLanguageChange, active = 'home', search, cart }: HeaderProps) {
  const t = chromeCopy[language]
  const [menuOpen, setMenuOpen] = useState(false)
  const onHome = active === 'home'
  const links = [
    { href: onHome ? '#home' : '/', label: t.home, current: false },
    { href: onHome ? '#shop' : '/#shop', label: t.shop, current: false },
    { href: onHome ? '#categories' : '/#categories', label: t.categories, current: false },
    { href: '/contact', label: t.contact, current: active === 'contact' },
  ]

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenuOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  const searchField = (id: string) => search && <form role="search" onSubmit={(event) => { event.preventDefault(); search.onSubmit() }} className="relative w-full">
    <label htmlFor={id} className="sr-only">{search.placeholder ?? t.search}</label>
    <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted" />
    <input id={id} type="search" enterKeyHint="search" value={search.value} onChange={(event) => search.onChange(event.target.value)} placeholder={search.placeholder ?? t.search} className="h-11 w-full rounded-lg border border-line bg-paper pl-10 pr-3 text-[15px] text-ink outline-none transition-colors placeholder:text-ink-muted focus:border-brand focus:bg-white md:text-sm" />
  </form>

  return <>
    <div className="bg-brand px-4 py-2 text-center text-[12px] text-white/90">
      <span className="font-medium text-white">{t.delivery}</span><span className="hidden sm:inline"><span className="mx-2 text-white/40">·</span>{DELIVERY_AREAS.join(', ')}</span>
    </div>
    <header className="sticky top-0 z-40 border-b border-line bg-[#fffefa]">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-3 px-4 sm:px-5 md:h-[72px] md:gap-6 lg:px-8">
        <Link href="/" aria-label="Sharmianoo home" className="flex shrink-0 items-center gap-2.5">
          <Image src="/SHARMIANOO.png" alt="" width={56} height={56} priority className="size-10 shrink-0 object-contain rounded-full md:size-12" />
          <span className="leading-none"><span className="block font-serif text-[20px] font-semibold tracking-[-.02em] text-ink md:text-[22px]">Sharmianoo</span><span className="mt-1 hidden text-[10px] uppercase tracking-[.2em] text-ink-muted sm:block">Sharm El Sheikh</span></span>
        </Link>
        <nav aria-label="Main navigation" className="hidden items-center gap-6 text-[14px] text-ink-soft lg:flex">
          {links.map((link) => link.href.startsWith('#') ? <a key={link.label} href={link.href} className="transition-colors hover:text-brand">{link.label}</a> : <Link key={link.label} href={link.href} aria-current={link.current ? 'page' : undefined} className={`transition-colors hover:text-brand ${link.current ? 'font-medium text-brand' : ''}`}>{link.label}</Link>)}
        </nav>
        <div className="ml-auto hidden w-full max-w-[380px] md:block">{searchField('site-search-desktop')}</div>
        <div className="ml-auto flex shrink-0 items-center gap-2 md:ml-0">
          <div className="hidden sm:block"><LanguageToggle language={language} onChange={onLanguageChange} label={t.language} /></div>
          {cart && <button type="button" onClick={cart.onOpen} aria-label={`${cart.label ?? t.bag}, ${cart.count}`} className="relative flex h-11 items-center gap-2 rounded-lg bg-brand px-3.5 text-[14px] font-medium text-white transition-colors hover:bg-brand-strong">
            <ShoppingBag size={18} strokeWidth={1.8} />
            <span className="hidden sm:inline">{cart.count > 0 ? formatPrice(cart.total) : (cart.label ?? t.bag)}</span>
            {cart.count > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[11px] font-semibold text-brand">{cart.count}</span>}
          </button>}
          <button type="button" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen} aria-controls="mobile-menu" aria-label={menuOpen ? t.closeMenu : t.menu} className="flex size-11 items-center justify-center rounded-lg border border-line text-ink lg:hidden">{menuOpen ? <X size={19} /> : <Menu size={19} />}</button>
        </div>
      </div>
      {search && <div className="px-4 pb-3 sm:px-5 md:hidden">{searchField('site-search-mobile')}</div>}
      {menuOpen && <nav id="mobile-menu" aria-label="Mobile navigation" className="border-t border-line bg-[#fffefa] px-4 pb-4 pt-2 sm:px-5 lg:hidden">
        <ul className="divide-y divide-line">
          {links.map((link) => <li key={link.label}>{link.href.startsWith('#')
            ? <a href={link.href} onClick={() => setMenuOpen(false)} className="flex h-12 items-center text-[15px] text-ink">{link.label}</a>
            : <Link href={link.href} onClick={() => setMenuOpen(false)} aria-current={link.current ? 'page' : undefined} className={`flex h-12 items-center text-[15px] ${link.current ? 'font-medium text-brand' : 'text-ink'}`}>{link.label}</Link>}</li>)}
        </ul>
        <div className="mt-3 flex items-center justify-between sm:hidden"><span className="text-[13px] text-ink-muted">{t.language}</span><LanguageToggle language={language} onChange={onLanguageChange} label={t.language} /></div>
      </nav>}
    </header>
  </>
}

export function SiteFooter({ language }: { language: WebsiteLanguage }) {
  const t = chromeCopy[language]
  return <footer className="border-t border-line bg-paper">
    <div className="mx-auto grid max-w-[1240px] gap-8 px-5 py-12 sm:grid-cols-2 md:px-8 lg:grid-cols-[1.3fr_1fr_1fr_1fr]">
      <div>
        <div className="flex items-center gap-2.5"><Image src="/SHARMIANOO.png" alt="" width={40} height={40} className="size-10 object-contain rounded-full" /><p className="font-serif text-xl font-semibold text-ink">Sharmianoo</p></div>
        <p className="mt-3 max-w-[260px] text-[14px] leading-6 text-ink-muted">{t.tagline}</p>
      </div>
      <div>
        <h2 className="text-[12px] font-semibold uppercase tracking-[.12em] text-ink">{t.areasTitle}</h2>
        <p className="mt-3 text-[14px] leading-6 text-ink-muted">{DELIVERY_AREAS.join(' · ')}</p>
        <p className="mt-2 text-[13px] leading-5 text-ink-muted">{t.areasNote}</p>
      </div>
      <div>
        <h2 className="text-[12px] font-semibold uppercase tracking-[.12em] text-ink">{t.serviceTitle}</h2>
        <ul className="mt-3 space-y-2 text-[14px] text-ink-muted"><li>{t.feeLine}</li><li>{t.cashLine}</li></ul>
      </div>
      <div>
        <h2 className="text-[12px] font-semibold uppercase tracking-[.12em] text-ink">{t.helpTitle}</h2>
        <ul className="mt-3 space-y-2 text-[14px] text-ink-muted">
          <li><a className="hover:text-brand" href={supportWhatsAppUrl()} target="_blank" rel="noreferrer">WhatsApp: {supportWhatsAppLabel()}</a></li>
          <li><a className="break-all hover:text-brand" href={`mailto:${supportEmail()}`}>{supportEmail()}</a></li>
          <li><Link className="hover:text-brand" href="/contact">{t.contactPage}</Link></li>
        </ul>
      </div>
    </div>
    <div className="border-t border-line">
      <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-4 px-5 py-5 text-[12px] text-ink-muted md:px-8">
        <span>© {new Date().getFullYear()} Sharmianoo · Sharm El Sheikh</span>
        <Link className="hover:text-brand" href="/admin">{t.admin}</Link>
      </div>
    </div>
  </footer>
}
