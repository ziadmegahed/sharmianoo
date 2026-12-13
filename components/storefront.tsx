'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, ArrowRight, Check, MapPin, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { SiteFooter, SiteHeader } from '@/components/site-chrome'
import type { ProductOptionGroup, ProductVariant } from '@/lib/product-options'
import { isWebsiteLanguage, WEBSITE_LANGUAGE_STORAGE_KEY, type WebsiteLanguage } from '@/lib/website-language'
import { FIXED_DELIVERY_FEE_EUR } from '@/lib/delivery'
import { CHECKOUT_ERROR_MESSAGES, CHECKOUT_FIELD_LABELS, CHECKOUT_FIELDS, CHECKOUT_LIMITS, CHECKOUT_ORDER_ERROR_MESSAGES, isCheckoutErrorCode, isCheckoutField, isCheckoutOrderErrorCode, validateCheckout, validateCheckoutField, type CheckoutField, type CheckoutFieldErrors, type CheckoutOrderErrorCode } from '@/lib/checkout-validation'

type Product = { id: string; name_it: string; name_en: string; category: string; price_eur: number; unit: string; image_url: string; stock: number; active: boolean; has_options: boolean }
type CartLine = { product: Product; quantity: number; options: ProductVariant[] }
type Copy = { home: string; shop: string; categories: string; contact: string; heroTitle: string; heroText: string; cta: string; delivery: string; search: string; all: string; add: string; bag: string; subtotal: string; deliveryFee: string; total: string; checkout: string; empty: string; shopMore: string; cod: string; order: string; required: string; confirmationTitle: string; confirmationMessage: string; orderReference: string; referenceUnavailable: string; continueShopping: string; failure: string; rateLimited: string; emailFailure: string; stock: string; about: string; curated: string; remove: string; close: string; browseCategories: string; productsLabel: string; productLabel: string; loading: string; noResults: string; showAll: string; resultsFor: string; clearSearch: string; soldOut: string; onlyLeft: string; inBag: string; from: string; choose: string; heroCaption: string; homeDelivery: string; feeFact: string; viewBag: string; yourDetails: string; deliveryDetails: string; orderSummary: string; backToBag: string; needHelp: string }
type OrderConfirmation = { reference: string | null; notificationSent: boolean }

const copy: Record<'it' | 'en', Copy> = {
  it: { home: 'Home', shop: 'Shop', categories: 'Categorie', contact: 'Contatti', heroTitle: 'La tua spesa, senza pensieri.', heroText: 'Prodotti di qualità consegnati direttamente al tuo hotel, appartamento o a casa a Sharm El Sheikh.', cta: 'Acquista ora', delivery: 'Consegna a Sharm El Sheikh', search: 'Cerca un prodotto…', all: 'Tutti i prodotti', add: 'Aggiungi', bag: 'Il tuo carrello', subtotal: 'Subtotale', deliveryFee: 'Consegna', total: 'Totale', checkout: 'Procedi all’ordine', empty: 'Il carrello è vuoto.', shopMore: 'Scopri i prodotti', cod: 'Pagamento in contanti alla consegna', order: 'Conferma ordine', required: 'Compila tutti i campi obbligatori.', confirmationTitle: 'Ordine ricevuto!', confirmationMessage: 'Il tuo ordine è stato ricevuto e stiamo preparando i tuoi prodotti. Grazie per aver scelto Sharmianoo!', orderReference: 'Numero ordine', referenceUnavailable: 'Non disponibile', continueShopping: 'Continua gli acquisti', failure: 'Non è stato possibile inviare l’ordine. Controlla i dati e riprova.', rateLimited: 'Non è stato possibile elaborare l’ordine. Riprova tra poco.', emailFailure: 'Ordine salvato, ma non è stato possibile inviare la notifica email.', stock: 'Disponibilità', about: 'Una spesa semplice, come a casa.', curated: 'Una selezione quotidiana di prodotti buoni, essenziali e familiari.', remove: 'Rimuovi', close: 'Chiudi', browseCategories: 'Sfoglia per categoria', productsLabel: 'prodotti', productLabel: 'prodotto', loading: 'Caricamento prodotti…', noResults: 'Nessun prodotto trovato.', showAll: 'Mostra tutti i prodotti', resultsFor: 'Risultati per', clearSearch: 'Cancella ricerca', soldOut: 'Esaurito', onlyLeft: 'Solo {n} disponibili', inBag: '{n} nel carrello', from: 'Da', choose: 'Scegli', heroCaption: 'Una selezione fresca, ogni giorno', homeDelivery: 'Consegna a domicilio e in hotel', feeFact: 'Consegna {fee} in tutta Sharm El Sheikh', viewBag: 'Vedi carrello', yourDetails: 'I tuoi dati', deliveryDetails: 'Dove consegniamo', orderSummary: 'Riepilogo ordine', backToBag: 'Torna al carrello', needHelp: 'Hai bisogno di aiuto?' },
  en: { home: 'Home', shop: 'Shop', categories: 'Categories', contact: 'Contact', heroTitle: 'Your groceries, taken care of.', heroText: 'Quality groceries delivered straight to your hotel, apartment or home in Sharm El Sheikh.', cta: 'Shop now', delivery: 'Delivery across Sharm El Sheikh', search: 'Search products…', all: 'All products', add: 'Add', bag: 'Your basket', subtotal: 'Subtotal', deliveryFee: 'Delivery', total: 'Total', checkout: 'Continue to checkout', empty: 'Your basket is empty.', shopMore: 'Browse the shop', cod: 'Cash on delivery', order: 'Place order', required: 'Please complete all required fields.', confirmationTitle: 'Order Received!', confirmationMessage: "Your order has been received and we're currently preparing your items. Thank you for choosing Sharmianoo!", orderReference: 'Order reference', referenceUnavailable: 'Unavailable', continueShopping: 'Continue Shopping', failure: 'We could not place the order. Please check your details and try again.', rateLimited: 'Your order could not be processed just now. Please try again shortly.', emailFailure: 'Your order was saved, but we could not send the email notification.', stock: 'In stock', about: 'A little taste of home.', curated: 'A thoughtful selection of everyday favourites and good Italian essentials.', remove: 'Remove', close: 'Close', browseCategories: 'Shop by category', productsLabel: 'products', productLabel: 'product', loading: 'Loading products…', noResults: 'No products found.', showAll: 'Show all products', resultsFor: 'Results for', clearSearch: 'Clear search', soldOut: 'Sold out', onlyLeft: 'Only {n} left', inBag: '{n} in basket', from: 'From', choose: 'Choose', heroCaption: 'Fresh picks, every day', homeDelivery: 'Delivered to your home or hotel', feeFact: '{fee} delivery anywhere in Sharm El Sheikh', viewBag: 'View basket', yourDetails: 'Your details', deliveryDetails: 'Where we deliver', orderSummary: 'Order summary', backToBag: 'Back to basket', needHelp: 'Need help?' },
}
const categories = ['Frutta e Verdura', 'Latte e Formaggi', 'Acqua e Bevande', 'Cura della Persona e Igiene', 'Snack e Dolci', 'Colazione', 'Carne e Pollo']
const hiddenShopCategories = new Set(['Pasta e Prodotti Italiani', 'Surgelati', 'Prodotti per la Casa'])
const categoryLabelsEn: Record<string, string> = { 'Frutta e Verdura': 'Fruit & vegetables', 'Latte e Formaggi': 'Milk & cheese', 'Acqua e Bevande': 'Water & drinks', 'Cura della Persona e Igiene': 'Personal care & hygiene', 'Snack e Dolci': 'Snacks & sweets', 'Pasta e Prodotti Italiani': 'Pasta & Italian', 'Colazione': 'Breakfast', 'Carne e Pollo': 'Meat & chicken', 'Surgelati': 'Frozen', 'Prodotti per la Casa': 'Household' }
const categoryCoverImages: Record<string, string> = { 'Cura della Persona e Igiene': '/images/hygiene/category-care.png' }
const LOW_STOCK_THRESHOLD = 5
const CHECKOUT_INPUT_NAMES: Record<CheckoutField, string> = { customerName: 'customer_name', customerEmail: 'customer_email', phone: 'phone', whatsapp: 'whatsapp', accommodation: 'accommodation', roomNumber: 'room_number', deliveryAddress: 'delivery_address', deliveryInstructions: 'delivery_instructions' }
const readCheckoutValues = (form: HTMLFormElement) => {
  const data = new FormData(form)
  return Object.fromEntries(CHECKOUT_FIELDS.map((field) => [field, String(data.get(CHECKOUT_INPUT_NAMES[field]) ?? '')])) as Record<CheckoutField, string>
}
const parseFieldErrors = (value: unknown): CheckoutFieldErrors => {
  if (!isRecord(value)) return {}
  return Object.fromEntries(Object.entries(value).filter(([field, code]) => isCheckoutField(field) && isCheckoutErrorCode(code))) as CheckoutFieldErrors
}
const formatPrice = (amount: number) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(amount)
const formatPriceDelta = (amount: number) => amount === 0 ? '' : ` (${amount > 0 ? '+' : '−'}${formatPrice(Math.abs(amount))})`
const lineUnitPrice = (line: CartLine) => line.product.price_eur + line.options.reduce((sum, option) => sum + option.price_delta_eur, 0)
const lineKey = (line: Pick<CartLine, 'product' | 'options'>) => `${line.product.id}-${line.options.map((option) => option.id).sort().join('|') || 'base'}`
const fill = (template: string, values: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''))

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
  const [fieldErrors, setFieldErrors] = useState<CheckoutFieldErrors>({})
  const [touchedFields, setTouchedFields] = useState<Partial<Record<CheckoutField, boolean>>>({})
  const [orderError, setOrderError] = useState<CheckoutOrderErrorCode | null>(null)
  const checkoutFormRef = useRef<HTMLFormElement>(null)
  const checkoutDraftRef = useRef<Partial<Record<CheckoutField, string>>>({})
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
    const clientErrors = validateCheckout(readCheckoutValues(event.currentTarget))
    if (Object.keys(clientErrors).length) { showCheckoutErrors(clientErrors); return }
    setFieldErrors({})
    setOrderError(null)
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
        const code: CheckoutOrderErrorCode = isCheckoutOrderErrorCode(result.code) ? result.code : response.status === 429 ? 'rate_limited' : 'order_failed'
        const serverFieldErrors = parseFieldErrors(result.fields)
        if (code === 'invalid_fields' && Object.keys(serverFieldErrors).length) showCheckoutErrors(serverFieldErrors)
        else setOrderError(code)
        return
      }
      const reference = typeof result.orderReference === 'string' ? result.orderReference : null
      checkoutKeyRef.current = null
      setCart([])
      setCheckoutOpen(false)
      setCartOpen(false)
      setConfirmation({ reference, notificationSent: result.notificationSent !== false })
      setTouchedFields({})
    } catch {
      setOrderError('order_failed')
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  function focusCheckoutField(field: CheckoutField) {
    const element = checkoutFormRef.current?.elements.namedItem(CHECKOUT_INPUT_NAMES[field])
    if (!(element instanceof HTMLElement)) return
    element.scrollIntoView({ block: 'center', behavior: 'smooth' })
    element.focus({ preventScroll: true })
  }

  function showCheckoutErrors(errors: CheckoutFieldErrors) {
    setFieldErrors(errors)
    setTouchedFields((current) => ({ ...current, ...Object.fromEntries(Object.keys(errors).map((field) => [field, true])) }))
    setOrderError('invalid_fields')
    const first = CHECKOUT_FIELDS.find((field) => errors[field])
    if (first) requestAnimationFrame(() => focusCheckoutField(first))
  }

  // Live validation: shown after the customer leaves a field (or immediately for invalid phone characters),
  // then re-checked on every keystroke so the message disappears as soon as the input is fixed.
  function updateFieldError(field: CheckoutField, value: string, reveal: boolean) {
    checkoutDraftRef.current[field] = value
    const error = validateCheckoutField(field, value)
    const showNow = reveal || touchedFields[field] || Boolean(fieldErrors[field]) || error === 'whatsapp_chars' || error === 'phone_chars'
    if (reveal) setTouchedFields((current) => ({ ...current, [field]: true }))
    if (!showNow) return
    const next = { ...fieldErrors }
    if (error) next[field] = error
    else delete next[field]
    setFieldErrors(next)
    if (orderError === 'invalid_fields' && Object.keys(next).length === 0) setOrderError(null)
  }

  const checkoutInput = (field: CheckoutField) => ({
    error: fieldErrors[field] ? CHECKOUT_ERROR_MESSAGES[language][fieldErrors[field]] : undefined,
    defaultValue: checkoutDraftRef.current[field] ?? '',
    onValueInput: (value: string) => updateFieldError(field, value, false),
    onValueBlur: (value: string) => updateFieldError(field, value, true),
  })
  const invalidFields = CHECKOUT_FIELDS.filter((field) => fieldErrors[field])
  const fixFieldsLabel = (count: number) => language === 'it' ? (count === 1 ? 'Correggi 1 campo per continuare:' : `Correggi ${count} campi per continuare:`) : (count === 1 ? 'Please fix 1 field to continue:' : `Please fix ${count} fields to continue:`)

  const productName = (product: Product) => language === 'it' ? product.name_it : product.name_en || product.name_it
  const categoryLabel = (item: string) => language === 'it' ? item : categoryLabelsEn[item] ?? item
  const quantityInCart = (productId: string) => cart.filter((line) => line.product.id === productId).reduce((sum, line) => sum + line.quantity, 0)
  const categoryCount = (item: string) => products.filter((product) => product.category === item).length
  const categoryCover = (item: string) => categoryCoverImages[item] ?? products.find((product) => product.category === item && product.image_url)?.image_url ?? ''
  const shopCategories = categories.filter((item) => loading || categoryCount(item) > 0)
  const changeLanguage = (nextLanguage: WebsiteLanguage) => {
    if (!isWebsiteLanguage(nextLanguage)) return
    setLanguage(nextLanguage)
    window.localStorage.setItem(WEBSITE_LANGUAGE_STORAGE_KEY, nextLanguage)
  }
  const openProduct = (product: Product) => { setSelectedProduct(product); setSelectedOptionIds({}); setRequestedQuantity(1) }
  const scrollToShop = () => document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  const removeLine = (target: CartLine) => setCart((lines) => lines.filter((line) => lineKey(line) !== lineKey(target)))
  const countLabel = (count: number) => `${count} ${count === 1 ? t.productLabel : t.productsLabel}`
  const overlayOpen = Boolean(selectedProduct) || cartOpen || checkoutOpen || Boolean(confirmation)

  useEffect(() => {
    if (!overlayOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previous }
  }, [overlayOpen])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (selectedProduct) setSelectedProduct(null)
      else if (checkoutOpen && !submitting) setCheckoutOpen(false)
      else if (cartOpen) setCartOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedProduct, checkoutOpen, cartOpen, submitting])

  const showMobileBagBar = itemCount > 0 && !overlayOpen

  return <main lang={language} className={`min-h-screen bg-[#fffefa] text-ink ${itemCount > 0 ? 'pb-20 md:pb-0' : ''}`}>
    <SiteHeader
      language={language}
      onLanguageChange={changeLanguage}
      search={{ value: query, onChange: setQuery, onSubmit: scrollToShop, placeholder: t.search }}
      cart={{ count: itemCount, total: subtotal, onOpen: () => setCartOpen(true), label: t.bag }}
    />

    {/* Hero */}
    <section id="home" className="mx-auto max-w-[1240px] scroll-mt-40 px-4 pt-4 sm:px-5 md:scroll-mt-24 md:px-8 md:pt-8">
      <div className="grid overflow-hidden rounded-2xl bg-paper md:grid-cols-[1fr_1.05fr]">
        <div className="order-2 flex flex-col justify-center px-5 py-8 sm:px-8 md:order-1 md:px-12 md:py-14 lg:px-14">
          <p className="flex items-center gap-2 text-[12px] font-medium uppercase tracking-[.14em] text-brand"><MapPin size={14} /> Sharm El Sheikh, Egypt</p>
          <h1 className="mt-4 max-w-[480px] font-serif text-[clamp(2.1rem,4.2vw,3.4rem)] font-medium leading-[1.08] tracking-[-.02em] text-ink">{t.heroTitle}</h1>
          <p className="mt-4 max-w-[440px] text-[16px] leading-7 text-ink-soft">{t.heroText}</p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a href="#shop" className="inline-flex h-12 items-center gap-2.5 rounded-lg bg-brand px-6 text-[15px] font-medium text-white transition-colors hover:bg-brand-strong">{t.cta}<ArrowRight size={17} /></a>
            <a href="#categories" className="inline-flex h-12 items-center rounded-lg border border-line-strong bg-white px-5 text-[15px] font-medium text-ink transition-colors hover:border-brand hover:text-brand">{t.categories}</a>
          </div>
          <ul className="mt-8 grid gap-2.5 border-t border-line pt-6 text-[14px] text-ink-soft">
            {[t.homeDelivery, fill(t.feeFact, { fee: formatPrice(FIXED_DELIVERY_FEE_EUR) }), t.cod].map((item) => <li key={item} className="flex items-center gap-2.5"><Check size={16} className="shrink-0 text-brand" />{item}</li>)}
          </ul>
          <p className="mt-6 max-w-[440px] text-[13px] leading-5 text-ink-muted">
            {language === 'it' ? (
              <>Cerchi un prodotto che non trovi o hai un problema con il tuo ordine? Visita la <Link href="/contact" className="font-medium text-brand underline decoration-sage-strong underline-offset-2 hover:decoration-brand">pagina Contatti</Link> e inviaci un messaggio. Saremo felici di aiutarti!</>
            ) : (
              <>Need a product you can&apos;t find or have a problem with your order? Visit our <Link href="/contact" className="font-medium text-brand underline decoration-sage-strong underline-offset-2 hover:decoration-brand">Contact page</Link> and send us a message. We&apos;re happy to help!</>
            )}
          </p>
        </div>
        <div className="relative order-1 aspect-[16/10] md:order-2 md:aspect-auto md:min-h-[480px]">
          <Image src="/images/mercato-hero.png" alt="Frutta e ingredienti freschi su un banco di cucina" fill priority sizes="(max-width: 768px) 100vw, 52vw" className="object-cover" />
          <span className="absolute bottom-4 left-4 rounded-md bg-[#fffefa] px-3 py-2 text-[12px] text-ink-soft">{t.heroCaption}</span>
        </div>
      </div>
    </section>

    {/* Categories */}
    <section id="categories" aria-labelledby="categories-heading" className="mx-auto max-w-[1240px] scroll-mt-40 px-4 pt-12 sm:px-5 md:scroll-mt-24 md:px-8 md:pt-16">
      <div className="flex items-end justify-between gap-4">
        <h2 id="categories-heading" className="font-serif text-[26px] font-medium tracking-[-.01em] text-ink md:text-[30px]">{t.browseCategories}</h2>
        <button type="button" onClick={() => { setCategory(''); scrollToShop() }} className="hidden shrink-0 items-center gap-1.5 text-[14px] font-medium text-brand hover:underline sm:inline-flex">{t.all}<ArrowRight size={15} /></button>
      </div>
      <div className="no-scrollbar -mx-4 mt-6 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-4 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-[repeat(auto-fit,minmax(140px,1fr))]">
        {shopCategories.map((item) => {
          const cover = categoryCover(item)
          const selected = category === item
          return <button key={item} type="button" onClick={() => { setCategory(item); scrollToShop() }} aria-pressed={selected} className="group w-[128px] shrink-0 snap-start text-left sm:w-auto">
            <span className={`relative block aspect-square overflow-hidden rounded-xl bg-sage ring-offset-2 ring-offset-[#fffefa] ${selected ? 'ring-2 ring-brand' : ''}`}>
              <ProductPhoto key={cover} src={cover} label={categoryLabel(item)} sizes="(max-width: 640px) 128px, (max-width: 1024px) 24vw, 180px" className="object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
            </span>
            <span className="mt-2.5 block text-[14px] font-medium leading-5 text-ink group-hover:text-brand">{categoryLabel(item)}</span>
            {!loading && <span className="mt-0.5 block text-[12px] text-ink-muted">{countLabel(categoryCount(item))}</span>}
          </button>
        })}
      </div>
    </section>

    {/* Shop */}
    <section id="shop" aria-labelledby="shop-heading" className="mx-auto max-w-[1240px] scroll-mt-40 px-4 py-12 sm:px-5 md:scroll-mt-24 md:px-8 md:py-16">
      <div className="flex flex-col justify-between gap-2 md:flex-row md:items-end">
        <div>
          <h2 id="shop-heading" className="font-serif text-[26px] font-medium tracking-[-.01em] text-ink md:text-[30px]">{t.about}</h2>
          <p className="mt-1.5 text-[15px] text-ink-muted">{t.curated}</p>
        </div>
        {!loading && <p className="text-[13px] text-ink-muted" aria-live="polite">{countLabel(visibleProducts.length)}</p>}
      </div>

      <div className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto border-b border-line px-4 pb-4 sm:mx-0 sm:flex-wrap sm:px-0" aria-label={t.categories} role="group">
        <button type="button" onClick={() => setCategory('')} aria-pressed={category === ''} className={`h-9 shrink-0 rounded-full border px-4 text-[13px] transition-colors ${category === '' ? 'border-brand bg-brand text-white' : 'border-line-strong bg-white text-ink-soft hover:border-brand hover:text-brand'}`}>{t.all}</button>
        {shopCategories.map((item) => <button key={item} type="button" onClick={() => setCategory(category === item ? '' : item)} aria-pressed={category === item} className={`h-9 shrink-0 rounded-full border px-4 text-[13px] transition-colors ${category === item ? 'border-brand bg-brand text-white' : 'border-line-strong bg-white text-ink-soft hover:border-brand hover:text-brand'}`}>{categoryLabel(item)}</button>)}
      </div>

      {query.trim() && <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-ink-soft"><span>{t.resultsFor} <strong className="font-medium text-ink">“{query.trim()}”</strong></span><button type="button" onClick={() => setQuery('')} className="text-[13px] font-medium text-brand underline underline-offset-2">{t.clearSearch}</button></div>}

      {loading ? <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 xl:grid-cols-5" aria-label={t.loading} aria-busy="true">
        {Array.from({ length: 10 }, (_, index) => <div key={index} className="animate-pulse"><div className="aspect-square rounded-xl bg-paper" /><div className="mt-3 h-4 w-3/4 rounded bg-paper" /><div className="mt-2 h-3 w-1/3 rounded bg-paper" /><div className="mt-4 h-10 rounded-lg bg-paper" /></div>)}
        <span className="sr-only">{t.loading}</span>
      </div> : visibleProducts.length ? <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 xl:grid-cols-5">
        {visibleProducts.map((product) => {
          const inCart = quantityInCart(product.id)
          const disabled = product.has_options ? inCart >= 20 : inCart >= product.stock
          const soldOut = !product.has_options && product.stock <= 0
          const lowStock = !product.has_options && product.stock > 0 && product.stock <= LOW_STOCK_THRESHOLD
          const name = productName(product)
          return <article key={product.id} className="group flex min-w-0 flex-col">
            <button type="button" tabIndex={-1} aria-hidden="true" disabled={disabled} onClick={() => openProduct(product)} className="relative block aspect-square overflow-hidden rounded-xl bg-paper disabled:cursor-default">
              <ProductPhoto key={product.image_url} src={product.image_url} label={name} sizes="(max-width: 640px) 48vw, (max-width: 1024px) 31vw, (max-width: 1280px) 23vw, 220px" className={`object-cover transition-transform duration-300 group-hover:scale-[1.03] ${soldOut ? 'opacity-60 grayscale' : ''}`} />
              {soldOut && <span className="absolute left-2 top-2 rounded-md bg-[#fffefa] px-2 py-1 text-[11px] font-medium text-ink">{t.soldOut}</span>}
              {inCart > 0 && <span className="absolute bottom-2 left-2 rounded-md bg-brand px-2 py-1 text-[11px] font-medium text-white">{fill(t.inBag, { n: inCart })}</span>}
            </button>
            <div className="flex flex-1 flex-col pt-3">
              <h3 className="line-clamp-2 text-[15px] font-medium leading-5 text-ink">{name}</h3>
              {product.unit && <p className="mt-1 text-[13px] text-ink-muted">{product.unit}</p>}
              {lowStock && <p className="mt-1 text-[12px] font-medium text-warn">{fill(t.onlyLeft, { n: product.stock })}</p>}
              <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                <span className="text-[16px] font-semibold text-ink">{product.has_options && <span className="mr-1 text-[12px] font-normal text-ink-muted">{t.from}</span>}{formatPrice(product.price_eur)}</span>
                <button type="button" disabled={disabled} onClick={() => openProduct(product)} aria-label={`${product.has_options ? t.choose : t.add} ${name}`} className="inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-lg border border-brand px-2.5 text-[13px] font-medium text-brand transition-colors hover:bg-brand hover:text-white disabled:cursor-not-allowed disabled:border-line-strong disabled:text-ink-muted disabled:hover:bg-transparent sm:px-3.5"><Plus size={16} /><span className="hidden sm:inline">{product.has_options ? t.choose : t.add}</span></button>
              </div>
            </div>
          </article>
        })}
      </div> : <div className="mt-6 rounded-xl bg-paper px-6 py-16 text-center">
        <p className="text-[15px] text-ink-soft">{t.noResults}</p>
        {(query || category) && <button type="button" onClick={() => { setQuery(''); setCategory('') }} className="mt-4 inline-flex h-11 items-center rounded-lg border border-brand px-5 text-[14px] font-medium text-brand hover:bg-brand hover:text-white">{t.showAll}</button>}
      </div>}
    </section>

    <SiteFooter language={language} />

    {/* Mobile basket bar */}
    {showMobileBagBar && <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-[#fffefa] p-3 md:hidden">
      <button type="button" onClick={() => setCartOpen(true)} className="flex h-12 w-full items-center justify-between rounded-lg bg-brand px-4 text-[15px] font-medium text-white">
        <span className="flex items-center gap-2.5"><ShoppingBag size={18} />{t.viewBag}<span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[11px] font-semibold text-brand">{itemCount}</span></span>
        <span>{formatPrice(subtotal)}</span>
      </button>
    </div>}

    {message && !checkoutOpen && <div role="status" className="fixed bottom-24 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-[440px] -translate-x-1/2 items-center justify-between gap-4 rounded-lg bg-ink px-5 py-3 text-sm text-white shadow-lg md:bottom-6">{message}<button onClick={() => setMessage('')} className="shrink-0 font-medium underline">OK</button></div>}

    {/* Order confirmation */}
    {confirmation && <div className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-ink/50 px-4 py-6"><section role="dialog" aria-modal="true" aria-labelledby="order-confirmation-heading" aria-describedby="order-confirmation-message" className="w-full max-w-[460px] rounded-2xl bg-[#fffefa] px-6 py-8 text-center shadow-xl sm:px-10 sm:py-10">
      <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-sage text-brand"><Check size={28} strokeWidth={2.2} /></div>
      <h2 id="order-confirmation-heading" className="mt-5 font-serif text-[28px] font-medium tracking-[-.01em] text-ink">{t.confirmationTitle}</h2>
      <p id="order-confirmation-message" className="mx-auto mt-3 max-w-[360px] text-[15px] leading-6 text-ink-soft">{t.confirmationMessage}</p>
      <div className="mt-6 rounded-xl bg-paper px-4 py-4"><p className="text-[11px] font-medium uppercase tracking-[.14em] text-ink-muted">{t.orderReference}</p><p className="mt-1.5 break-all font-mono text-lg font-semibold tracking-wide text-ink">{confirmation.reference ?? t.referenceUnavailable}</p></div>
      <p className="mt-4 text-[13px] text-ink-muted">{t.cod}</p>
      {!confirmation.notificationSent && <p role="status" className="mt-3 text-[13px] leading-5 text-warn">{t.emailFailure}</p>}
      <button onClick={() => { setConfirmation(null); scrollToShop() }} className="mt-7 inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand px-5 text-[15px] font-medium text-white transition-colors hover:bg-brand-strong">{t.continueShopping}<ArrowRight size={16} /></button>
    </section></div>}

    {/* Add to basket */}
    {selectedProduct && <div className="fixed inset-0 z-[55] flex items-end justify-center bg-ink/40 sm:items-center sm:px-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedProduct(null) }}><section role="dialog" aria-modal="true" aria-labelledby="quantity-heading" className="max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl bg-[#fffefa] p-5 shadow-xl sm:max-w-[420px] sm:rounded-2xl sm:p-6">
      <div className="flex items-start gap-4">
        <div className="relative size-20 shrink-0 overflow-hidden rounded-lg bg-paper"><ProductPhoto key={selectedProduct.image_url} src={selectedProduct.image_url} label={productName(selectedProduct)} sizes="80px" className="object-cover" small /></div>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] text-ink-muted">{categoryLabel(selectedProduct.category)}</p>
          <h2 id="quantity-heading" className="mt-0.5 text-[18px] font-semibold leading-6 text-ink">{productName(selectedProduct)}</h2>
          <p className="mt-0.5 text-[13px] text-ink-muted">{selectedProduct.unit}</p>
        </div>
        <button aria-label={t.close} onClick={() => setSelectedProduct(null)} className="-mr-2 -mt-2 flex size-10 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-paper hover:text-ink"><X size={19} /></button>
      </div>
      {selectedProductGroups.map((group) => <label key={group.id} className="mt-5 flex flex-col gap-1.5 text-[13px] font-medium text-ink-soft">{language === 'it' ? group.name_it : group.name_en || group.name_it}<select required={group.required} value={selectedOptionIds[group.id] ?? ''} onChange={(event) => setSelectedOptionIds((current) => ({ ...current, [group.id]: event.target.value }))} className="h-12 rounded-lg border border-line-strong bg-white px-3 text-base font-normal text-ink outline-none focus:border-brand md:text-sm"><option value="">{group.required ? (language === 'it' ? 'Scegli un’opzione' : 'Choose an option') : (language === 'it' ? 'Nessuna preferenza' : 'No preference')}</option>{optionVariants.filter((variant) => variant.option_group_id === group.id).map((variant) => { const used = cart.filter((line) => line.product.id === selectedProduct.id && line.options.some((option) => option.id === variant.id)).reduce((sum, line) => sum + line.quantity, 0); const remaining = Math.max(0, variant.stock - used); return <option key={variant.id} value={variant.id} disabled={remaining === 0}>{language === 'it' ? variant.name_it : variant.name_en || variant.name_it}{formatPriceDelta(variant.price_delta_eur)} · {remaining} {language === 'it' ? 'disponibili' : 'available'}</option> })}</select></label>)}
      <div className="mt-5 flex items-center justify-between rounded-xl bg-paper px-4 py-3">
        <div><p className="text-[14px] font-medium text-ink">{language === 'it' ? 'Quantità' : 'Quantity'}</p><p className="mt-0.5 text-[12px] text-ink-muted">{language === 'it' ? `${maxAddableQuantity} disponibili` : `${maxAddableQuantity} available`} · {formatPrice(selectedUnitPrice)} / {selectedProduct.unit}</p></div>
        <Stepper value={requestedQuantity} decreaseLabel={language === 'it' ? 'Diminuisci quantità' : 'Decrease quantity'} increaseLabel={language === 'it' ? 'Aumenta quantità' : 'Increase quantity'} canDecrease={requestedQuantity > 1} canIncrease={requestedQuantity < maxAddableQuantity} onDecrease={() => setRequestedQuantity((quantity) => Math.max(1, quantity - 1))} onIncrease={() => setRequestedQuantity((quantity) => Math.min(maxAddableQuantity, quantity + 1))} />
      </div>
      <button type="button" disabled={maxAddableQuantity === 0 || !requiredSelectionsReady} onClick={() => { addToCart(selectedProduct, requestedQuantity, selectedOptionVariants); setSelectedProduct(null) }} className="mt-5 flex h-12 w-full items-center justify-between rounded-lg bg-brand px-5 text-[15px] font-medium text-white transition-colors hover:bg-brand-strong disabled:opacity-50"><span>{language === 'it' ? 'Aggiungi al carrello' : 'Add to basket'}</span><span>{formatPrice(selectedUnitPrice * requestedQuantity)}</span></button>
    </section></div>}

    {/* Basket drawer */}
    {cartOpen && <div className="fixed inset-0 z-50 flex justify-end bg-ink/35" onMouseDown={(e) => { if (e.target === e.currentTarget) setCartOpen(false) }}><aside role="dialog" aria-modal="true" aria-labelledby="bag-heading" className="flex h-full w-full max-w-[440px] flex-col bg-[#fffefa] shadow-xl">
      <div className="flex items-center justify-between border-b border-line px-5 py-4 sm:px-6"><div><h2 id="bag-heading" className="font-serif text-[24px] font-medium text-ink">{t.bag}</h2>{itemCount > 0 && <p className="text-[13px] text-ink-muted">{countLabel(itemCount)}</p>}</div><button onClick={() => setCartOpen(false)} aria-label={t.close} className="-mr-2 flex size-10 items-center justify-center rounded-lg text-ink-muted hover:bg-paper hover:text-ink"><X size={20} /></button></div>
      <div className="flex-1 overflow-y-auto px-5 sm:px-6">{cart.length ? <ul className="divide-y divide-line">{cart.map((line) => {
        const { product, quantity, options } = line
        return <li key={lineKey(line)} className="flex gap-4 py-5">
          <div className="relative size-[72px] shrink-0 overflow-hidden rounded-lg bg-paper"><ProductPhoto key={product.image_url} src={product.image_url} label={productName(product)} sizes="72px" className="object-cover" small /></div>
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
            <div className="flex justify-between gap-3"><div className="min-w-0"><p className="text-[15px] font-medium leading-5 text-ink">{productName(product)}</p>{options.length > 0 && <p className="mt-1 text-[12px] text-brand">{optionSummary(options)}</p>}<p className="mt-1 text-[12px] text-ink-muted">{product.unit} · {formatPrice(lineUnitPrice(line))}</p></div><span className="shrink-0 text-[15px] font-semibold text-ink">{formatPrice(lineUnitPrice(line) * quantity)}</span></div>
            <div className="flex items-center justify-between">
              <Stepper size="sm" value={quantity} decreaseLabel={language === 'it' ? 'Diminuisci quantità' : 'Decrease quantity'} increaseLabel={language === 'it' ? 'Aumenta quantità' : 'Increase quantity'} canDecrease canIncrease={canIncreaseCartLine(line)} onDecrease={() => changeQuantity(line, -1)} onIncrease={() => changeQuantity(line, 1)} />
              <button onClick={() => removeLine(line)} className="inline-flex h-9 items-center gap-1.5 rounded-md px-2 text-[13px] text-ink-muted hover:text-danger"><Trash2 size={14} />{t.remove}</button>
            </div>
          </div>
        </li>
      })}</ul> : <div className="flex h-full flex-col items-center justify-center py-16 text-center"><div className="flex size-14 items-center justify-center rounded-full bg-paper"><ShoppingBag size={24} className="text-ink-muted" /></div><p className="mt-4 text-[15px] text-ink-soft">{t.empty}</p><a href="#shop" onClick={() => setCartOpen(false)} className="mt-5 inline-flex h-11 items-center rounded-lg border border-brand px-5 text-[14px] font-medium text-brand hover:bg-brand hover:text-white">{t.shopMore}</a></div>}</div>
      {cart.length > 0 && <div className="border-t border-line bg-paper px-5 py-5 sm:px-6">
        <Totals t={t} subtotal={subtotal} deliveryFee={deliveryFee} total={total} />
        <button onClick={() => { setCartOpen(false); setCheckoutOpen(true) }} className="mt-5 flex h-12 w-full items-center justify-between rounded-lg bg-brand px-5 text-[15px] font-medium text-white transition-colors hover:bg-brand-strong">{t.checkout}<ArrowRight size={17} /></button>
        <p className="mt-3 text-center text-[12px] text-ink-muted">{t.cod}</p>
      </div>}
    </aside></div>}

    {/* Checkout */}
    {checkoutOpen && <div className="fixed inset-0 z-[60] overflow-y-auto bg-ink/40 sm:px-4 sm:py-8" onMouseDown={(e) => { if (e.target === e.currentTarget && !submitting) setCheckoutOpen(false) }}><section role="dialog" aria-modal="true" aria-labelledby="checkout-heading" className="mx-auto min-h-full w-full max-w-[920px] bg-[#fffefa] shadow-xl sm:min-h-0 sm:rounded-2xl">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-[#fffefa] px-5 py-4 sm:static sm:rounded-t-2xl sm:px-8">
        <div className="min-w-0"><button type="button" onClick={() => { setCheckoutOpen(false); setCartOpen(true) }} className="text-[13px] text-ink-muted hover:text-brand">← {t.backToBag}</button><h2 id="checkout-heading" className="mt-0.5 font-serif text-[24px] font-medium text-ink">{t.checkout}</h2></div>
        <button aria-label={t.close} onClick={() => setCheckoutOpen(false)} className="-mr-2 flex size-10 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-paper hover:text-ink"><X size={20} /></button>
      </div>
      <form ref={checkoutFormRef} onSubmit={submitOrder} noValidate className="grid md:grid-cols-[1fr_340px]">
        <div className="px-5 py-6 sm:px-8">
          <fieldset><legend className="text-[15px] font-semibold text-ink">{t.yourDetails}</legend>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label={language === 'it' ? 'Nome e cognome' : 'Full name'} name="customer_name" required autoComplete="name" maxLength={CHECKOUT_LIMITS.nameMax} className="sm:col-span-2" {...checkoutInput('customerName')} />
              <Field label={language === 'it' ? 'Numero WhatsApp' : 'WhatsApp number'} name="whatsapp" required type="tel" inputMode="tel" autoComplete="tel" maxLength={CHECKOUT_LIMITS.phoneMax} hint={language === 'it' ? 'Es. +20 101 234 5678 o +39 333 123 4567' : 'E.g. +20 101 234 5678 or +39 333 123 4567'} {...checkoutInput('whatsapp')} />
              <Field label={language === 'it' ? 'Telefono (facoltativo)' : 'Phone number (optional)'} name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={CHECKOUT_LIMITS.phoneMax} {...checkoutInput('phone')} />
              <Field label={language === 'it' ? 'Email (facoltativa)' : 'Email (optional)'} name="customer_email" type="email" inputMode="email" autoComplete="email" maxLength={CHECKOUT_LIMITS.emailMax} className="sm:col-span-2" {...checkoutInput('customerEmail')} />
            </div>
          </fieldset>
          <fieldset className="mt-8"><legend className="text-[15px] font-semibold text-ink">{t.deliveryDetails}</legend>
            <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_160px]">
              <Field label={language === 'it' ? 'Hotel o appartamento' : 'Hotel or apartment'} name="accommodation" required autoComplete="organization" maxLength={CHECKOUT_LIMITS.accommodationMax} {...checkoutInput('accommodation')} />
              <Field label={language === 'it' ? 'Numero camera (facoltativo)' : 'Room number (optional)'} name="room_number" maxLength={CHECKOUT_LIMITS.roomMax} {...checkoutInput('roomNumber')} />
              <Field label={language === 'it' ? 'Indirizzo di consegna' : 'Delivery address'} name="delivery_address" required autoComplete="street-address" maxLength={CHECKOUT_LIMITS.addressMax} className="sm:col-span-2" hint={language === 'it' ? 'Via o zona, ed eventualmente un punto di riferimento (es. Naama Bay, vicino a Soho Square).' : 'Street or area, plus a landmark if helpful (e.g. Naama Bay, near Soho Square).'} {...checkoutInput('deliveryAddress')} />
              <Field multiline label={language === 'it' ? 'Istruzioni per la consegna (facoltativo)' : 'Delivery instructions (optional)'} name="delivery_instructions" maxLength={CHECKOUT_LIMITS.instructionsMax} className="sm:col-span-2" {...checkoutInput('deliveryInstructions')} />
            </div>
          </fieldset>
        </div>
        <aside className="border-t border-line bg-paper px-5 py-6 sm:px-8 md:rounded-br-2xl md:border-l md:border-t-0">
          <h3 className="text-[15px] font-semibold text-ink">{t.orderSummary}</h3>
          <ul className="mt-4 grid gap-3">{cart.map((line) => <li key={lineKey(line)} className="flex justify-between gap-3 text-[14px]"><span className="min-w-0 text-ink-soft"><span className="font-medium text-ink">{line.quantity} ×</span> {productName(line.product)}{line.options.length > 0 && <span className="mt-0.5 block text-[12px] text-brand">{optionSummary(line.options)}</span>}</span><span className="shrink-0 text-ink">{formatPrice(lineUnitPrice(line) * line.quantity)}</span></li>)}</ul>
          <div className="mt-5 border-t border-line pt-4"><Totals t={t} subtotal={subtotal} deliveryFee={deliveryFee} total={total} /></div>
          <p className="mt-4 flex items-center gap-2 rounded-lg bg-sage px-3 py-2.5 text-[13px] font-medium text-brand"><Check size={15} className="shrink-0" />{t.cod}</p>
          {orderError && (orderError !== 'invalid_fields' || invalidFields.length > 0) && <div role="alert" className="mt-4 rounded-lg border border-danger/25 bg-[#fbeee9] px-3.5 py-3 text-[13px] leading-5 text-danger">
            <p className="flex items-start gap-2 font-medium"><AlertCircle size={15} className="mt-0.5 shrink-0" />{orderError === 'invalid_fields' ? fixFieldsLabel(invalidFields.length) : CHECKOUT_ORDER_ERROR_MESSAGES[language][orderError]}</p>
            {orderError === 'invalid_fields' && <ul className="mt-2 space-y-1.5 pl-[23px]">{invalidFields.map((field) => <li key={field}><button type="button" onClick={() => focusCheckoutField(field)} className="text-left font-medium underline underline-offset-2">{CHECKOUT_FIELD_LABELS[language][field]}</button>: {CHECKOUT_ERROR_MESSAGES[language][fieldErrors[field]!]}</li>)}</ul>}
          </div>}
          <button disabled={submitting || !cart.length} type="submit" className="mt-4 flex h-12 w-full items-center justify-between rounded-lg bg-brand px-5 text-[15px] font-medium text-white transition-colors hover:bg-brand-strong disabled:opacity-50"><span>{submitting ? (language === 'it' ? 'Invio in corso…' : 'Submitting…') : t.order}</span><span>{formatPrice(total)}</span></button>
          <p className="mt-3 text-center text-[12px] text-ink-muted">{t.required}</p>
        </aside>
      </form>
    </section></div>}
  </main>
}

function ProductPhoto({ src, label, sizes, className, small = false }: { src: string; label: string; sizes: string; className: string; small?: boolean }) {
  const [failed, setFailed] = useState(false)
  if (!src || failed) return <span aria-hidden="true" className={`absolute inset-0 grid place-items-center bg-sage font-serif text-brand/60 ${small ? 'text-2xl' : 'text-5xl'}`}>{label.trim().charAt(0).toUpperCase()}</span>
  return <Image src={src} alt="" fill sizes={sizes} unoptimized className={className} onError={() => setFailed(true)} />
}

function Totals({ t, subtotal, deliveryFee, total }: { t: Copy; subtotal: number; deliveryFee: number; total: number }) {
  return <dl className="grid gap-2 text-[14px]">
    <div className="flex justify-between text-ink-soft"><dt>{t.subtotal}</dt><dd>{formatPrice(subtotal)}</dd></div>
    <div className="flex justify-between text-ink-soft"><dt>{t.deliveryFee} · Sharm El Sheikh</dt><dd>{formatPrice(deliveryFee)}</dd></div>
    <div className="mt-1 flex justify-between border-t border-line pt-3 text-[16px] font-semibold text-ink"><dt>{t.total}</dt><dd>{formatPrice(total)}</dd></div>
  </dl>
}

function Stepper({ value, onDecrease, onIncrease, canDecrease, canIncrease, decreaseLabel, increaseLabel, size = 'md' }: { value: number; onDecrease: () => void; onIncrease: () => void; canDecrease: boolean; canIncrease: boolean; decreaseLabel: string; increaseLabel: string; size?: 'sm' | 'md' }) {
  const button = size === 'sm' ? 'size-9' : 'size-11'
  return <div className="flex items-center rounded-lg border border-line-strong bg-white">
    <button type="button" aria-label={decreaseLabel} disabled={!canDecrease} onClick={onDecrease} className={`${button} flex items-center justify-center rounded-l-lg text-ink hover:bg-paper disabled:opacity-35`}><Minus size={15} /></button>
    <span aria-live="polite" className="w-8 text-center text-[15px] font-medium tabular-nums">{value}</span>
    <button type="button" aria-label={increaseLabel} disabled={!canIncrease} onClick={onIncrease} className={`${button} flex items-center justify-center rounded-r-lg text-ink hover:bg-paper disabled:opacity-35`}><Plus size={15} /></button>
  </div>
}

function Field({ label, name, required = false, type = 'text', className = '', autoComplete, inputMode, maxLength, hint, error, defaultValue, multiline = false, onValueInput, onValueBlur }: { label: string; name: string; required?: boolean; type?: string; className?: string; autoComplete?: string; inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode']; maxLength?: number; hint?: string; error?: string; defaultValue?: string; multiline?: boolean; onValueInput?: (value: string) => void; onValueBlur?: (value: string) => void }) {
  const id = `checkout-${name}`
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  const control = `w-full rounded-lg border bg-white px-3 text-base font-normal text-ink outline-none transition-colors md:text-sm ${error ? 'border-danger ring-2 ring-danger/10 focus:border-danger' : 'border-line-strong focus:border-brand'}`
  const shared = { id, name, required, defaultValue, maxLength, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy }
  return <div className={`flex flex-col gap-1.5 ${className}`}>
    <label htmlFor={id} className="text-[13px] font-medium text-ink-soft">{label}</label>
    {multiline
      ? <textarea {...shared} rows={3} onInput={(event) => onValueInput?.(event.currentTarget.value)} onBlur={(event) => onValueBlur?.(event.currentTarget.value)} className={`${control} resize-y py-2.5`} />
      : <input {...shared} type={type} inputMode={inputMode} autoComplete={autoComplete} onInput={(event) => onValueInput?.(event.currentTarget.value)} onBlur={(event) => onValueBlur?.(event.currentTarget.value)} className={`${control} h-12 md:h-11`} />}
    {error ? <p id={`${id}-error`} className="flex items-start gap-1.5 text-[13px] leading-5 text-danger"><AlertCircle size={14} className="mt-[3px] shrink-0" />{error}</p> : hint ? <p id={`${id}-hint`} className="text-[12px] leading-5 text-ink-muted">{hint}</p> : null}
  </div>
}
