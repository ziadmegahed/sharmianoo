'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Check, MapPin, Minus, Plus, Search, ShoppingBag, Trash2, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { supportEmail, supportWhatsAppLabel, supportWhatsAppUrl } from '@/lib/support-contact'
import type { ProductOptionGroup, ProductVariant } from '@/lib/product-options'
import { isWebsiteLanguage, WEBSITE_LANGUAGE_STORAGE_KEY, type WebsiteLanguage } from '@/lib/website-language'
import { FIXED_DELIVERY_FEE_EUR } from '@/lib/delivery'

type Product = { id: string; name_it: string; name_en: string; category: string; price_eur: number; unit: string; image_url: string; stock: number; active: boolean; has_options: boolean }
type CartLine = { product: Product; quantity: number; options: ProductVariant[] }
type Copy = { home: string; shop: string; categories: string; contact: string; heroTitle: string; heroText: string; cta: string; delivery: string; search: string; all: string; add: string; bag: string; subtotal: string; deliveryFee: string; total: string; checkout: string; empty: string; shopMore: string; cod: string; order: string; required: string; confirmationTitle: string; confirmationMessage: string; orderReference: string; referenceUnavailable: string; continueShopping: string; failure: string; rateLimited: string; emailFailure: string; stock: string; about: string; curated: string; remove: string; close: string }
type OrderConfirmation = { reference: string | null; notificationSent: boolean }

const copy: Record<'it' | 'en', Copy> = {
  it: { home: 'Home', shop: 'Shop', categories: 'Categorie', contact: 'Contatti', heroTitle: 'La tua spesa, senza pensieri.', heroText: 'Prodotti di qualità consegnati direttamente al tuo hotel, appartamento o a casa a Sharm El Sheikh.', cta: 'Acquista ora', delivery: 'Consegna a Sharm El Sheikh', search: 'Cerca un prodotto…', all: 'Tutti i prodotti', add: 'Aggiungi', bag: 'Il tuo carrello', subtotal: 'Subtotale', deliveryFee: 'Consegna', total: 'Totale', checkout: 'Procedi all’ordine', empty: 'Il carrello è vuoto.', shopMore: 'Scopri i prodotti', cod: 'Pagamento in contanti alla consegna', order: 'Conferma ordine', required: 'Compila tutti i campi obbligatori.', confirmationTitle: 'Ordine ricevuto!', confirmationMessage: 'Il tuo ordine è stato ricevuto e stiamo preparando i tuoi prodotti. Grazie per aver scelto Sharmianoo!', orderReference: 'Numero ordine', referenceUnavailable: 'Non disponibile', continueShopping: 'Continua gli acquisti', failure: 'Non è stato possibile inviare l’ordine. Controlla i dati e riprova.', rateLimited: 'Non è stato possibile elaborare l’ordine. Riprova tra poco.', emailFailure: 'Ordine salvato, ma non è stato possibile inviare la notifica email.', stock: 'Disponibilità', about: 'Una spesa semplice, come a casa.', curated: 'Una selezione quotidiana di prodotti buoni, essenziali e familiari.', remove: 'Rimuovi', close: 'Chiudi' },
  en: { home: 'Home', shop: 'Shop', categories: 'Categories', contact: 'Contact', heroTitle: 'Your groceries, taken care of.', heroText: 'Quality groceries delivered straight to your hotel, apartment or home in Sharm El Sheikh.', cta: 'Shop now', delivery: 'Delivery across Sharm El Sheikh', search: 'Search products…', all: 'All products', add: 'Add', bag: 'Your basket', subtotal: 'Subtotal', deliveryFee: 'Delivery', total: 'Total', checkout: 'Continue to checkout', empty: 'Your basket is empty.', shopMore: 'Browse the shop', cod: 'Cash on delivery', order: 'Place order', required: 'Please complete all required fields.', confirmationTitle: 'Order Received!', confirmationMessage: "Your order has been received and we're currently preparing your items. Thank you for choosing Sharmianoo!", orderReference: 'Order reference', referenceUnavailable: 'Unavailable', continueShopping: 'Continue Shopping', failure: 'We could not place the order. Please check your details and try again.', rateLimited: 'Your order could not be processed just now. Please try again shortly.', emailFailure: 'Your order was saved, but we could not send the email notification.', stock: 'In stock', about: 'A little taste of home.', curated: 'A thoughtful selection of everyday favourites and good Italian essentials.', remove: 'Remove', close: 'Close' },
}
const categories = ['Frutta e Verdura', 'Latte e Formaggi', 'Acqua e Bevande', 'Cura della Persona e Igiene', 'Snack e Dolci', 'Colazione', 'Carne e Pollo']
const hiddenShopCategories = new Set(['Pasta e Prodotti Italiani', 'Surgelati', 'Prodotti per la Casa'])
const formatPrice = (amount: number) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(amount)
const formatPriceDelta = (amount: number) => amount === 0 ? '' : ` (${amount > 0 ? '+' : '−'}${formatPrice(Math.abs(amount))})`
const lineUnitPrice = (line: CartLine) => line.product.price_eur + line.options.reduce((sum, option) => sum + option.price_delta_eur, 0)

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function Storefront() {
  const [language, setLanguage] = useState<WebsiteLanguage>('it')
  const [products, setProducts] = useState<Product[]>([])
  const [optionGroups, setOptionGroups] = useState<ProductOptionGroup[]>([])
  const [optionVariants, setOptionVariants] = useState<ProductVariant[]>([])
  const [selectedOptionIds, setSelectedOptionIds] = useState<Record<string, string>>({})
  const [category, setCategory] = useState('')
  const [query, setQuery] = useState('')
  const [cart, setCart] = useState<CartLine[]>([])
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [requestedQuantity, setRequestedQuantity] = useState(1)
  const [cartOpen, setCartOpen] = useState(false)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null)
  const submittingRef = useRef(false)
  const checkoutKeyRef = useRef<string | null>(null)
  const t = copy[language]

  useEffect(() => {
    const storedLanguage = window.localStorage.getItem(WEBSITE_LANGUAGE_STORAGE_KEY)
    if (isWebsiteLanguage(storedLanguage)) setLanguage(storedLanguage)
  }, [])

  useEffect(() => {
    const supabase = createClient()
    Promise.all([
      supabase.from('products').select('id,name_it,name_en,category,price_eur,unit,image_url,stock,active').eq('active', true).order('category').order('name_it'),
      supabase.from('product_option_groups').select('id,product_id,name_it,name_en,required,sort_order').order('sort_order'),
      supabase.from('product_variants').select('id,product_id,option_group_id,name_it,name_en,price_delta_eur,stock,active,sort_order').eq('active', true).order('sort_order'),
    ]).then(([productResult, groupResult, variantResult]) => {
      const groups = (groupResult.data ?? []) as ProductOptionGroup[]
      const productRows = (productResult.data ?? []) as Omit<Product, 'has_options'>[]
      setOptionGroups(groups)
      setOptionVariants((variantResult.data ?? []) as ProductVariant[])
      const productIdsWithOptions = new Set(groups.map((group) => group.product_id))
      setProducts(productRows.map((product) => ({ ...product, has_options: productIdsWithOptions.has(product.id) })))
      setLoading(false)
    })
  }, [])

  const visibleProducts = useMemo(() => products.filter((product) => {
    const text = `${product.name_it} ${product.name_en} ${product.category}`.toLocaleLowerCase()
    return !hiddenShopCategories.has(product.category) && (!category || product.category === category) && text.includes(query.toLocaleLowerCase())
  }), [products, category, query])
  const itemCount = cart.reduce((sum, line) => sum + line.quantity, 0)
  const subtotal = cart.reduce((sum, line) => sum + lineUnitPrice(line) * line.quantity, 0)
  const deliveryFee = FIXED_DELIVERY_FEE_EUR
  const total = subtotal + deliveryFee
  const selectedProductGroups = selectedProduct ? optionGroups.filter((group) => group.product_id === selectedProduct.id) : []
  const selectedOptionVariants = selectedProductGroups
    .map((group) => optionVariants.find((variant) => variant.id === selectedOptionIds[group.id]))
    .filter((variant): variant is ProductVariant => Boolean(variant))
  const requiredSelectionsReady = selectedProductGroups.every((group) => !group.required || selectedOptionVariants.some((variant) => variant.option_group_id === group.id))
  const selectedUnitPrice = (selectedProduct?.price_eur ?? 0) + selectedOptionVariants.reduce((sum, variant) => sum + variant.price_delta_eur, 0)
  const currentSelectedQuantity = selectedProduct ? cart.filter((line) => line.product.id === selectedProduct.id).reduce((sum, line) => sum + line.quantity, 0) : 0
  const selectedInventoryRemaining = selectedProduct ? selectedOptionVariants.length
    ? Math.min(...selectedOptionVariants.map((variant) => variant.stock - cart.filter((line) => line.product.id === selectedProduct.id && line.options.some((option) => option.id === variant.id)).reduce((sum, line) => sum + line.quantity, 0)))
    : selectedProduct.stock - cart.filter((line) => line.product.id === selectedProduct.id && line.options.length === 0).reduce((sum, line) => sum + line.quantity, 0)
    : 0
  const maxAddableQuantity = selectedProduct ? Math.max(0, Math.min(20 - currentSelectedQuantity, selectedInventoryRemaining)) : 0

  const addToCart = (product: Product, quantity: number, options: ProductVariant[]) => setCart((current) => {
    const currentProductQuantity = current.filter((line) => line.product.id === product.id).reduce((sum, line) => sum + line.quantity, 0)
    const optionIds = options.map((option) => option.id).sort()
    const inventoryRemaining = options.length
      ? Math.min(...options.map((option) => option.stock - current.filter((line) => line.product.id === product.id && line.options.some((existing) => existing.id === option.id)).reduce((sum, line) => sum + line.quantity, 0)))
      : product.stock - current.filter((line) => line.product.id === product.id && line.options.length === 0).reduce((sum, line) => sum + line.quantity, 0)
    if (currentProductQuantity + quantity > 20 || quantity > inventoryRemaining) return current
    const existing = current.find((line) => line.product.id === product.id && line.options.map((option) => option.id).sort().join('|') === optionIds.join('|'))
    if (existing) return current.map((line) => line.product.id === product.id && line.options.map((option) => option.id).sort().join('|') === optionIds.join('|') ? { ...line, quantity: line.quantity + quantity } : line)
    return [...current, { product, quantity, options }]
  })

  const changeQuantity = (targetLine: CartLine, delta: number) => setCart((current) => {
    const targetKey = targetLine.options.map((option) => option.id).sort().join('|')
    const target = current.find((line) => line.product.id === targetLine.product.id && line.options.map((option) => option.id).sort().join('|') === targetKey)
    if (!target) return current
    const productTotal = current.filter((line) => line.product.id === target.product.id).reduce((sum, line) => sum + line.quantity, 0)
    const otherProductQuantity = productTotal - target.quantity
    const inventoryRemaining = target.options.length
      ? Math.min(...target.options.map((option) => option.stock - current.filter((line) => line.product.id === target.product.id && line.options.some((existing) => existing.id === option.id)).reduce((sum, line) => sum + line.quantity, 0) + target.quantity))
      : target.product.stock - current.filter((line) => line.product.id === target.product.id && line.options.length === 0).reduce((sum, line) => sum + line.quantity, 0) + target.quantity
    const nextQuantity = delta > 0 ? Math.min(target.quantity + delta, 20 - otherProductQuantity, inventoryRemaining) : target.quantity + delta
    if (nextQuantity <= 0) return current.filter((line) => !(line.product.id === target.product.id && line.options.map((option) => option.id).sort().join('|') === targetKey))
    return current.map((line) => line.product.id === target.product.id && line.options.map((option) => option.id).sort().join('|') === targetKey ? { ...line, quantity: nextQuantity } : line)
  })

  const optionSummary = (options: ProductVariant[]) => options.map((option) => {
    const group = optionGroups.find((item) => item.id === option.option_group_id)
    const groupName = language === 'it' ? group?.name_it : group?.name_en || group?.name_it
    const valueName = language === 'it' ? option.name_it : option.name_en || option.name_it
    return groupName ? `${groupName}: ${valueName}` : valueName
  }).join(' · ')
  const canIncreaseCartLine = (target: CartLine) => {
    const productQuantity = cart.filter((line) => line.product.id === target.product.id).reduce((sum, line) => sum + line.quantity, 0)
    if (productQuantity >= 20) return false
    if (target.options.length) return target.options.every((option) => cart.filter((line) => line.product.id === target.product.id && line.options.some((selected) => selected.id === option.id)).reduce((sum, line) => sum + line.quantity, 0) < option.stock)
    return cart.filter((line) => line.product.id === target.product.id && line.options.length === 0).reduce((sum, line) => sum + line.quantity, 0) < target.product.stock
  }

  async function submitOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!cart.length || submittingRef.current || confirmation) return
    submittingRef.current = true
    setSubmitting(true)
    setMessage('')
    const form = new FormData(event.currentTarget)
    checkoutKeyRef.current ??= crypto.randomUUID()
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          checkoutKey: checkoutKeyRef.current,
          customerName: form.get('customer_name'),
          customerEmail: form.get('customer_email'),
          phone: form.get('phone'),
          whatsapp: form.get('whatsapp'),
          accommodation: form.get('accommodation'),
          roomNumber: form.get('room_number'),
          deliveryAddress: form.get('delivery_address'),
          mapLink: form.get('map_link'),
          deliveryInstructions: form.get('delivery_instructions'),
          items: cart.map((line) => ({
            productId: line.product.id,
            productName: language === 'it' ? line.product.name_it : line.product.name_en || line.product.name_it,
            quantity: line.quantity,
            options: line.options.map((option) => optionSummary([option])),
            optionIds: line.options.map((option) => option.id),
            unitPrice: lineUnitPrice(line),
          })),
        }),
      })
      const responseBody: unknown = await response.json()
      const result = isRecord(responseBody) ? responseBody : {}
      if (!response.ok) {
        setMessage(response.status === 429 ? t.rateLimited : t.failure)
        return
      }
      const reference = typeof result.orderReference === 'string' ? result.orderReference : null
      checkoutKeyRef.current = null
      setCart([])
      setCheckoutOpen(false)
      setCartOpen(false)
      setConfirmation({ reference, notificationSent: result.notificationSent !== false })
    } catch {
      setMessage(t.failure)
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  return <main className="min-h-screen bg-[#fffefa] text-[#20241f]">
    <div className="bg-[#214635] px-4 py-2 text-center text-xs tracking-wide text-white">{t.delivery} <span className="mx-2 text-white/50">·</span> Naama Bay, Hadaba, Old Market, Nabq Bay, Soho Square, Sharks Bay</div>
    <header className="border-b border-[#e8e6dd] bg-[#fffefa]">
      <div className="mx-auto flex h-[76px] max-w-[1240px] items-center justify-between px-5 lg:px-8">
        <Link href="/" aria-label="Sharmianoo home" className="flex items-center gap-3">
          <Image src="/SHARMIANOO.png" alt="" width={64} height={64} priority className="size-14 shrink-0 object-contain"/>
          <span><span className="block font-serif text-[21px] font-semibold leading-none tracking-[-.04em]">Sharmianoo</span><span className="mt-1 block text-[9px] uppercase tracking-[.22em] text-[#77796f]">Sharm El Sheikh</span></span>
        </Link>
        <nav className="hidden items-center gap-8 text-[13px] text-[#44483f] md:flex" aria-label="Main navigation">
          <a className="hover:text-[#214635]" href="#home">{t.home}</a><a className="hover:text-[#214635]" href="#shop">{t.shop}</a><a className="hover:text-[#214635]" href="#categories">{t.categories}</a><Link className="hover:text-[#214635]" href="/contact">{t.contact}</Link>
        </nav>
        <div className="flex items-center gap-3">
          <label className="sr-only" htmlFor="language">Language</label>
          <select id="language" aria-label="Language" value={language} onChange={(event) => {
            const nextLanguage = event.target.value
            if (!isWebsiteLanguage(nextLanguage)) return
            setLanguage(nextLanguage)
            window.localStorage.setItem(WEBSITE_LANGUAGE_STORAGE_KEY, nextLanguage)
          }} className="cursor-pointer border-0 bg-transparent py-2 text-xs font-medium text-[#42463e] outline-none"><option value="it">IT</option><option value="en">EN</option></select>
          <button onClick={() => setCartOpen(true)} aria-label={`${t.bag}, ${itemCount} items`} className="relative flex items-center gap-2 border-l border-[#e8e6dd] pl-4 text-[13px] hover:text-[#214635]"><ShoppingBag size={19} strokeWidth={1.6}/><span className="hidden sm:inline">{t.bag}</span>{itemCount > 0 && <span className="ml-[-5px] flex size-[18px] items-center justify-center rounded-full bg-[#214635] text-[10px] text-white">{itemCount}</span>}</button>
        </div>
      </div>
      <nav className="flex items-center justify-center gap-7 border-t border-[#eeeae0] py-3 text-[12px] text-[#565a50] md:hidden" aria-label="Mobile navigation"><a href="#home">{t.home}</a><a href="#shop">{t.shop}</a><a href="#categories">{t.categories}</a><Link href="/contact">{t.contact}</Link></nav>
    </header>

    <section id="home" className="mx-auto grid max-w-[1240px] items-center gap-8 px-5 pb-12 pt-10 md:grid-cols-[.88fr_1.12fr] md:gap-12 md:px-8 md:py-14">
      <div className="order-2 max-w-[500px] md:order-1">
        <div className="mb-5 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[.15em] text-[#55715e]"><MapPin size={14}/> Sharm El Sheikh, Egypt</div>
        <h1 className="max-w-[490px] font-serif text-[clamp(2.6rem,5vw,4.35rem)] leading-[1.06] tracking-[-.055em] text-[#253e30]">{t.heroTitle}</h1>
        <p className="mt-5 max-w-[420px] text-[15px] leading-7 text-[#686b62]">{t.heroText}</p>
        <p className="mt-3 max-w-[420px] text-xs leading-5 text-[#77796f]">
          {language === 'it' ? (
            <>Cerchi un prodotto che non trovi o hai un problema con il tuo ordine? Visita la <Link href="/contact" className="text-[#55715e] underline decoration-[#c4cec4] underline-offset-2 hover:text-[#214635] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55715e]">pagina Contatti</Link> e inviaci un messaggio. Saremo felici di aiutarti!</>
          ) : (
            <>Need a product you can't find or have a problem with your order? Visit our <Link href="/contact" className="text-[#55715e] underline decoration-[#c4cec4] underline-offset-2 hover:text-[#214635] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55715e]">Contact page</Link> and send us a message. We're happy to help!</>
          )}
        </p>
        <a href="#shop" className="mt-7 inline-flex items-center gap-5 bg-[#214635] px-6 py-3.5 text-[13px] font-medium text-white transition-colors hover:bg-[#173727]">{t.cta}<ArrowRight size={16}/></a>
        <div className="mt-8 flex items-center gap-3 text-xs text-[#77796f]"><span className="flex size-7 items-center justify-center rounded-full border border-[#d8dfd6] text-[#55715e]"><Check size={14}/></span>Consegna a domicilio e in hotel</div>
      </div>
      <div className="relative order-1 h-[270px] overflow-hidden bg-[#ece9dd] md:order-2 md:h-[420px]">
        <Image src="/images/mercato-hero.png" alt="Frutta e ingredienti freschi su un banco di cucina" fill priority sizes="(max-width: 768px) 100vw, 58vw" className="object-cover" />
        <div className="absolute bottom-4 left-4 bg-[#fffefa]/95 px-4 py-3 text-xs text-[#42463e]">Una selezione fresca, ogni giorno</div>
      </div>
    </section>

    <section id="shop" className="border-t border-[#e8e6dd] bg-[#f8f7f2] py-12 md:py-16">
      <div className="mx-auto max-w-[1240px] px-5 md:px-8">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div><p className="text-[11px] font-medium uppercase tracking-[.18em] text-[#69806d]">Sharmianoo</p><h2 className="mt-2 font-serif text-[32px] tracking-[-.04em] text-[#253e30] md:text-[38px]">{t.about}</h2><p className="mt-2 text-sm text-[#77796f]">{t.curated}</p></div>
          <label className="flex w-full items-center gap-3 border-b border-[#c9c9bd] bg-transparent py-2 md:max-w-[265px]"><Search size={17} className="text-[#7b7d73]"/><span className="sr-only">{t.search}</span><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.search} className="w-full bg-transparent text-sm outline-none placeholder:text-[#898a82]" /></label>
        </div>
        <div id="categories" className="mt-7 flex gap-2 overflow-x-auto pb-3" aria-label={t.categories}>
          <button onClick={() => setCategory('')} className={`shrink-0 border px-4 py-2 text-xs transition-colors ${category === '' ? 'border-[#214635] bg-[#214635] text-white' : 'border-[#d9d9cf] bg-white text-[#5a5d54] hover:border-[#78907e]'}`}>{t.all}</button>
          {categories.map((item) => {
            const label = language === 'it' ? item : ({ 'Frutta e Verdura': 'Fruit & vegetables', 'Latte e Formaggi': 'Milk & cheese', 'Acqua e Bevande': 'Water & drinks', 'Cura della Persona e Igiene': 'Personal Care & Hygiene', 'Snack e Dolci': 'Snacks & sweets', 'Pasta e Prodotti Italiani': 'Pasta & Italian', 'Colazione': 'Breakfast', 'Carne e Pollo': 'Meat & chicken', 'Surgelati': 'Frozen', 'Prodotti per la Casa': 'Household' } as Record<string, string>)[item]
            return <button key={item} onClick={() => setCategory(category === item ? '' : item)} aria-pressed={category === item} className={`flex shrink-0 items-center gap-2 border px-4 py-2 text-xs transition-colors ${category === item ? 'border-[#214635] bg-[#214635] text-white' : 'border-[#d9d9cf] bg-white text-[#5a5d54] hover:border-[#78907e]'}`}>
              {item === 'Cura della Persona e Igiene' && <span className="relative size-6 shrink-0 overflow-hidden"><Image src="/images/hygiene/category-care.png" alt="" fill sizes="24px" className="object-cover"/></span>}
              {label}
            </button>
          })}
        </div>
        {loading ? <div className="py-16 text-center text-sm text-[#77796f]">Caricamento prodotti…</div> : visibleProducts.length ? <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 lg:gap-x-6">
          {visibleProducts.map((product) => <article key={product.id} className="group min-w-0">
            <div className="relative aspect-[.95] overflow-hidden bg-[#eeece4]"><Image src={product.image_url || '/images/mercato-hero.png'} alt={language === 'it' ? product.name_it : product.name_en || product.name_it} fill sizes="(max-width: 640px) 45vw, 24vw" unoptimized className="object-cover transition-transform duration-300 group-hover:scale-[1.025]"/><span className="absolute left-2 top-2 bg-[#fffefa]/95 px-2 py-1 text-[10px] text-[#62655b]">{product.category}</span></div>
            <div className="flex min-h-[92px] flex-col justify-between pt-3"><div><h3 className="text-[14px] font-medium leading-5 text-[#30342d]">{language === 'it' ? product.name_it : product.name_en || product.name_it}</h3><p className="mt-1 text-xs text-[#82847a]">{product.unit}</p></div><div className="mt-3 flex items-center justify-between gap-2"><span className="text-[15px] font-semibold text-[#253e30]">{product.has_options && <span className="mr-1 text-[10px] font-normal text-[#77796f]">{language === 'it' ? 'Da' : 'From'}</span>}{formatPrice(product.price_eur)}</span><button disabled={product.has_options ? cart.filter((line) => line.product.id === product.id).reduce((sum, line) => sum + line.quantity, 0) >= 20 : cart.filter((line) => line.product.id === product.id).reduce((sum, line) => sum + line.quantity, 0) >= product.stock} onClick={() => { setSelectedProduct(product); setSelectedOptionIds({}); setRequestedQuantity(1) }} aria-label={`${t.add} ${product.name_it}`} className="inline-flex items-center gap-1.5 border border-[#214635] px-2.5 py-2 text-[11px] font-medium text-[#214635] transition-colors hover:bg-[#214635] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"><Plus size={13}/>{t.add}</button></div></div>
          </article>)}
        </div> : <p className="py-16 text-center text-sm text-[#77796f]">Nessun prodotto trovato.</p>}
      </div>
    </section>

    <footer id="contact" className="border-t border-[#e8e6dd] bg-[#fffefa]">
      <div className="mx-auto flex max-w-[1240px] flex-col gap-6 px-5 py-8 sm:flex-row sm:items-center sm:justify-between md:px-8"><div><p className="font-serif text-lg text-[#253e30]">Sharmianoo</p><p className="mt-1 text-xs text-[#7c7e75]">Prodotti buoni, a Sharm El Sheikh.</p></div><div className="text-xs leading-6 text-[#77796f]">Naama Bay · Hadaba · Old Market · Nabq Bay · Soho Square · Sharks Bay<br/>Consegna in hotel, appartamento o a casa</div><div className="flex flex-col text-xs leading-6 text-[#77796f]"><a className="hover:text-[#214635]" href={supportWhatsAppUrl()} target="_blank" rel="noreferrer">WhatsApp: {supportWhatsAppLabel()}</a><a className="hover:text-[#214635]" href={`mailto:${supportEmail()}`}>Email: {supportEmail()}</a></div><Link className="text-xs text-[#77796f] hover:text-[#214635]" href="/admin">Area riservata</Link></div>
    </footer>

    {message && <div role="status" className="fixed bottom-5 left-1/2 z-40 -translate-x-1/2 bg-[#214635] px-5 py-3 text-center text-sm text-white shadow-lg">{message}<button onClick={() => setMessage('')} className="ml-4 underline">OK</button></div>}

    {confirmation && <div className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-[#17241b]/55 px-4 py-6 backdrop-blur-sm"><section role="dialog" aria-modal="true" aria-labelledby="order-confirmation-heading" aria-describedby="order-confirmation-message" className="w-full max-w-[480px] border border-[#e5e3d9] bg-[#fffefa] px-6 py-8 text-center shadow-2xl sm:px-10 sm:py-10"><div className="mx-auto flex size-16 items-center justify-center rounded-full bg-[#e8f0e8] text-[#214635]"><Check size={30} strokeWidth={2.2}/></div><h2 id="order-confirmation-heading" className="mt-5 font-serif text-3xl tracking-[-.03em] text-[#253e30]">{t.confirmationTitle}</h2><p id="order-confirmation-message" className="mx-auto mt-3 max-w-[370px] text-sm leading-6 text-[#686b62]">{t.confirmationMessage}</p><div className="mt-6 border-y border-[#e5e3d9] bg-[#f8f7f2] px-4 py-4"><p className="text-[11px] font-medium uppercase tracking-[.14em] text-[#77796f]">{t.orderReference}</p><p className="mt-2 break-all font-mono text-lg font-semibold tracking-wide text-[#253e30]">{confirmation.reference ?? t.referenceUnavailable}</p></div>{!confirmation.notificationSent && <p role="status" className="mt-4 text-xs leading-5 text-[#8a5a17]">{t.emailFailure}</p>}<button onClick={() => { setConfirmation(null); document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }} className="mt-7 inline-flex min-h-12 w-full items-center justify-center gap-2 bg-[#214635] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#173727] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55715e]">{t.continueShopping}<ArrowRight size={16}/></button></section></div>}

    {selectedProduct && <div className="fixed inset-0 z-[55] grid place-items-center bg-black/40 px-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedProduct(null) }} onKeyDown={(event) => { if (event.key === 'Escape') setSelectedProduct(null) }}><section role="dialog" aria-modal="true" aria-labelledby="quantity-heading" className="w-full max-w-[390px] bg-[#fffefa] p-5 shadow-xl sm:p-6"><div className="flex items-start justify-between gap-4"><div><p className="text-[10px] uppercase tracking-[.16em] text-[#6f806f]">{language === 'it' ? 'Quantità' : 'Quantity'}</p><h2 id="quantity-heading" className="mt-1 font-serif text-xl text-[#253e30]">{language === 'it' ? selectedProduct.name_it : selectedProduct.name_en || selectedProduct.name_it}</h2><p className="mt-1 text-xs text-[#77796f]">{selectedProduct.unit}</p></div><button aria-label={t.close} onClick={() => setSelectedProduct(null)}><X size={18}/></button></div><p className="mt-6 text-sm text-[#55594f]">{language === 'it' ? 'Quante unità vuoi aggiungere?' : 'How many would you like to add?'}</p>{selectedProductGroups.map((group) => <label key={group.id} className="mt-4 flex flex-col gap-1.5 text-xs text-[#5e6258]">{language === 'it' ? group.name_it : group.name_en || group.name_it}<select required={group.required} value={selectedOptionIds[group.id] ?? ''} onChange={(event) => setSelectedOptionIds((current) => ({ ...current, [group.id]: event.target.value }))} className="h-11 border border-[#d9d9cf] bg-white px-3 text-sm text-[#30342d]"><option value="">{group.required ? (language === 'it' ? 'Scegli un’opzione' : 'Choose an option') : (language === 'it' ? 'Nessuna preferenza' : 'No preference')}</option>{optionVariants.filter((variant) => variant.option_group_id === group.id).map((variant) => { const used = cart.filter((line) => line.product.id === selectedProduct.id && line.options.some((option) => option.id === variant.id)).reduce((sum, line) => sum + line.quantity, 0); const remaining = Math.max(0, variant.stock - used); return <option key={variant.id} value={variant.id} disabled={remaining === 0}>{language === 'it' ? variant.name_it : variant.name_en || variant.name_it}{formatPriceDelta(variant.price_delta_eur)} · {remaining} {language === 'it' ? 'disponibili' : 'available'}</option> })}</select></label>)}<div className="mt-4 flex items-center justify-between border-y border-[#e8e6dd] py-4"><span className="text-sm text-[#77796f]">{language === 'it' ? 'Quantità' : 'Quantity'}</span><div className="flex items-center border border-[#deddd4]"><button type="button" aria-label={language === 'it' ? 'Diminuisci quantità' : 'Decrease quantity'} disabled={requestedQuantity <= 1} onClick={() => setRequestedQuantity((quantity) => Math.max(1, quantity - 1))} className="p-2 disabled:opacity-40"><Minus size={15}/></button><span aria-live="polite" className="w-9 text-center text-sm font-medium">{requestedQuantity}</span><button type="button" aria-label={language === 'it' ? 'Aumenta quantità' : 'Increase quantity'} disabled={requestedQuantity >= maxAddableQuantity} onClick={() => setRequestedQuantity((quantity) => Math.min(maxAddableQuantity, quantity + 1))} className="p-2 disabled:opacity-40"><Plus size={15}/></button></div></div><p className="mt-3 text-xs text-[#77796f]">{language === 'it' ? `${maxAddableQuantity} disponibili` : `${maxAddableQuantity} available`} · {formatPrice(selectedUnitPrice)} / {selectedProduct.unit}</p><button type="button" disabled={maxAddableQuantity === 0 || !requiredSelectionsReady} onClick={() => { addToCart(selectedProduct, requestedQuantity, selectedOptionVariants); setSelectedProduct(null) }} className="mt-5 flex w-full items-center justify-between bg-[#214635] px-4 py-3.5 text-sm font-medium text-white hover:bg-[#173727] disabled:opacity-50"><span>{language === 'it' ? 'Aggiungi al carrello' : 'Add to basket'}</span><span>{formatPrice(selectedUnitPrice * requestedQuantity)}</span></button></section></div>}

    {cartOpen && <div className="fixed inset-0 z-50 flex justify-end bg-black/35" onMouseDown={(e) => { if (e.target === e.currentTarget) setCartOpen(false) }}><aside aria-label={t.bag} className="flex h-full w-full max-w-[440px] flex-col bg-[#fffefa] shadow-xl"><div className="flex items-center justify-between border-b border-[#e8e6dd] px-6 py-5"><h2 className="font-serif text-2xl text-[#253e30]">{t.bag}</h2><button onClick={() => setCartOpen(false)} aria-label={t.close}><X size={20}/></button></div>
      <div className="flex-1 overflow-y-auto px-6">{cart.length ? cart.map(({ product, quantity, options }) => <div key={`${product.id}-${options.map((option) => option.id).sort().join('-') || 'base'}`} className="flex gap-4 border-b border-[#eceae2] py-5"><div className="relative size-[76px] shrink-0 bg-[#eeece4]"><Image src={product.image_url || '/images/mercato-hero.png'} alt="" fill sizes="76px" unoptimized className="object-cover"/></div><div className="flex min-w-0 flex-1 flex-col justify-between"><div className="flex justify-between gap-3"><div><p className="text-sm font-medium">{language === 'it' ? product.name_it : product.name_en || product.name_it}</p>{options.length > 0 && <p className="mt-1 text-xs text-[#425b47]">{optionSummary(options)}</p>}<p className="mt-1 text-xs text-[#77796f]">{product.unit}</p></div><span className="text-sm font-medium">{formatPrice((product.price_eur + options.reduce((sum, option) => sum + option.price_delta_eur, 0)) * quantity)}</span></div><div className="flex items-center justify-between"><div className="flex items-center border border-[#deddd4]"><button onClick={() => changeQuantity({ product, quantity, options }, -1)} className="p-1.5" aria-label="Decrease quantity"><Minus size={13}/></button><span className="w-7 text-center text-xs">{quantity}</span><button onClick={() => changeQuantity({ product, quantity, options }, 1)} className="p-1.5" aria-label="Increase quantity" disabled={!canIncreaseCartLine({ product, quantity, options })}><Plus size={13}/></button></div><button onClick={() => setCart((lines) => lines.filter((line) => !(line.product.id === product.id && line.options.map((option) => option.id).sort().join('|') === options.map((option) => option.id).sort().join('|'))))} className="inline-flex items-center gap-1 text-xs text-[#88897f] hover:text-[#a33]"> <Trash2 size={13}/>{t.remove}</button></div></div></div>) : <div className="flex h-full flex-col items-center justify-center text-center"><ShoppingBag size={26} className="text-[#a0a397]"/><p className="mt-4 text-sm text-[#77796f]">{t.empty}</p><a href="#shop" onClick={() => setCartOpen(false)} className="mt-4 text-sm text-[#214635] underline underline-offset-4">{t.shopMore}</a></div>}</div>
      {cart.length > 0 && <div className="border-t border-[#e8e6dd] px-6 py-5"><div className="flex justify-between text-sm"><span>{t.subtotal}</span><span>{formatPrice(subtotal)}</span></div><div className="mt-2 flex justify-between text-xs text-[#77796f]"><span>{t.deliveryFee}</span><span>{formatPrice(deliveryFee)}</span></div><div className="mt-3 flex justify-between border-t border-[#e8e6dd] pt-3 text-sm font-semibold text-[#253e30]"><span>{t.total}</span><span>{formatPrice(total)}</span></div><button onClick={() => { setCartOpen(false); setCheckoutOpen(true) }} className="mt-5 flex w-full items-center justify-between bg-[#214635] px-5 py-4 text-sm font-medium text-white hover:bg-[#173727]">{t.checkout}<ArrowRight size={16}/></button></div>}</aside></div>}

    {checkoutOpen && <div className="fixed inset-0 z-[60] overflow-y-auto bg-black/40 px-3 py-6 sm:grid sm:place-items-center" onMouseDown={(e) => { if (e.target === e.currentTarget) setCheckoutOpen(false) }}><section role="dialog" aria-modal="true" aria-labelledby="checkout-heading" className="mx-auto w-full max-w-[650px] bg-[#fffefa] shadow-xl"><div className="flex items-center justify-between border-b border-[#e8e6dd] px-5 py-4 sm:px-7"><div><p className="text-[10px] uppercase tracking-[.16em] text-[#6f806f]">Sharmianoo</p><h2 id="checkout-heading" className="mt-1 font-serif text-2xl text-[#253e30]">{t.checkout}</h2></div><button aria-label={t.close} onClick={() => setCheckoutOpen(false)}><X size={19}/></button></div>
      <form onSubmit={submitOrder} className="px-5 py-5 sm:px-7"><div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
      <Field label={language === 'it' ? 'Nome e cognome' : 'Full name'} name="customer_name" required/><Field label={language === 'it' ? 'Email (facoltativa)' : 'Email (optional)'} name="customer_email" type="email"/><Field label={language === 'it' ? 'Telefono (facoltativo)' : 'Phone number (optional)'} name="phone" type="tel"/><Field label={language === 'it' ? 'Numero WhatsApp' : 'WhatsApp number'} name="whatsapp" required type="tel"/><Field label={language === 'it' ? 'Hotel o appartamento' : 'Hotel or apartment'} name="accommodation" required/><Field label={language === 'it' ? 'Numero camera (facoltativo)' : 'Room number (optional)'} name="room_number"/>
      <Field label={language === 'it' ? 'Indirizzo di consegna' : 'Delivery address'} name="delivery_address" required className="sm:col-span-2"/><Field label={language === 'it' ? 'Link posizione Google Maps (facoltativo)' : 'Google Maps location link (optional)'} name="map_link" type="url" className="sm:col-span-2"/><label className="flex flex-col gap-1.5 text-xs text-[#5e6258] sm:col-span-2">{language === 'it' ? 'Istruzioni per la consegna (facoltativo)' : 'Delivery instructions (optional)'}<textarea name="delivery_instructions" rows={2} className="resize-y border border-[#d9d9cf] bg-white px-3 py-2 text-sm text-[#30342d] outline-none focus:border-[#55715e]"/></label>
      </div><div className="mt-5 border-y border-[#e8e6dd] py-3"><div className="mb-3 grid gap-2">{cart.map((line) => <div key={`${line.product.id}-${line.options.map((option) => option.id).sort().join('-') || 'base'}`} className="flex justify-between gap-3 text-xs"><span>{line.quantity} × {language === 'it' ? line.product.name_it : line.product.name_en || line.product.name_it}{line.options.length > 0 && <span className="block mt-1 text-[#55715e]">{optionSummary(line.options)}</span>}</span><span>{formatPrice(lineUnitPrice(line) * line.quantity)}</span></div>)}</div><div className="flex justify-between text-xs text-[#77796f]"><span>{t.subtotal}</span><span>{formatPrice(subtotal)}</span></div><div className="flex justify-between py-1 text-xs text-[#77796f]"><span>{t.deliveryFee}</span><span>{formatPrice(deliveryFee)}</span></div><div className="mt-2 flex justify-between text-sm font-semibold text-[#253e30]"><span>{t.total}</span><span>{formatPrice(total)}</span></div><p className="mt-2 text-xs text-[#214635]">{t.cod}</p></div><button disabled={submitting} type="submit" className="mt-4 flex w-full items-center justify-between bg-[#214635] px-5 py-4 text-sm font-medium text-white hover:bg-[#173727] disabled:opacity-50"><span>{submitting ? (language === 'it' ? 'Invio in corso…' : 'Submitting…') : t.order}</span><span>{formatPrice(total)}</span></button><p className="mt-3 text-center text-[11px] text-[#898a82]">{t.cod}. {t.required}</p>{message && <p role="alert" className="mt-3 text-sm text-red-700">{message}</p>}</form></section></div>}
  </main>
}

function Field({ label, name, required = false, type = 'text', className = '' }: { label: string; name: string; required?: boolean; type?: string; className?: string }) {
  return <label className={`flex flex-col gap-1.5 text-xs text-[#5e6258] ${className}`}>{label}<input name={name} type={type} required={required} maxLength={type === 'url' ? 1000 : 160} className="h-[42px] border border-[#d9d9cf] bg-white px-3 text-sm text-[#30342d] outline-none focus:border-[#55715e]"/></label>
}
