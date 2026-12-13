'use client'

import { FormEvent, useCallback, useEffect, useState } from 'react'
import type { AuthChangeEvent, Session } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { AdminTickets } from '@/components/admin-tickets'
import { ProductOptionsEditor } from '@/components/product-options-editor'
import type { ProductOptionGroup, ProductVariant } from '@/lib/product-options'
import { ArrowLeft, LogOut, Pencil, Plus, RefreshCw, Search, Trash2, Upload, X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { FIXED_DELIVERY_FEE_EUR } from '@/lib/delivery'

type Product = { id: string; name_it: string; name_en: string; category: string; price_eur: number; unit: string; image_url: string; stock: number; active: boolean; has_options?: boolean }
type Order = { id: string; customer_name: string; phone: string | null; whatsapp: string; accommodation: string; room_number: string | null; delivery_address: string; map_link: string | null; delivery_instructions: string | null; subtotal_eur: number; delivery_fee_eur: number; total_eur: number; status: string; created_at: string; order_items: { product_name: string; unit: string; quantity: number; selected_options: { group_it: string; value_it: string; price_delta_eur: number }[] }[]; delivery_zones: { name: string } | null }
const categories = ['Frutta e Verdura', 'Latte e Formaggi', 'Acqua e Bevande', 'Cura della Persona e Igiene', 'Snack e Dolci', 'Pasta e Prodotti Italiani', 'Colazione', 'Carne e Pollo', 'Surgelati', 'Prodotti per la Casa']
const money = (amount: number) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(amount)

export function AdminConsole() {
  const supabase = createClient()
  const [session, setSession] = useState<Session | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [tab, setTab] = useState<'orders' | 'products' | 'delivery' | 'tickets'>('orders')
  const [products, setProducts] = useState<Product[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [editing, setEditing] = useState<Product | null>(null)
  const [optionGroups, setOptionGroups] = useState<ProductOptionGroup[]>([])
  const [optionVariants, setOptionVariants] = useState<ProductVariant[]>([])
  const [busy, setBusy] = useState(false)
  const [orderFilter, setOrderFilter] = useState('')
  const [productQuery, setProductQuery] = useState('')
  const [productCategory, setProductCategory] = useState('')
  const [imagePreview, setImagePreview] = useState('')

  useEffect(() => {
    supabase.auth.getSession().then(({ data }: { data: { session: Session | null } }) => {
      setSession(data.session)
      setIsAdmin(data.session?.user.app_metadata?.role === 'admin')
      setAuthChecked(true)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, nextSession: Session | null) => {
      setSession(nextSession)
      setIsAdmin(nextSession?.user.app_metadata?.role === 'admin')
    })
    return () => listener.subscription.unsubscribe()
  }, [supabase])

  const loadDashboard = useCallback(async () => {
    const [productResult, orderResult, groupResult] = await Promise.all([
      supabase.from('products').select('id,name_it,name_en,category,price_eur,unit,image_url,stock,active').order('name_it'),
      supabase.from('orders').select('id,customer_name,phone,whatsapp,accommodation,room_number,delivery_address,map_link,delivery_instructions,subtotal_eur,delivery_fee_eur,total_eur,status,created_at,order_items(product_name,unit,quantity,selected_options),delivery_zones(name)').order('created_at', { ascending: false }).limit(100),
      supabase.from('product_option_groups').select('id,product_id,name_it,name_en,required,sort_order').order('sort_order'),
    ])
    if (productResult.error || orderResult.error || groupResult.error) setError('Impossibile caricare i dati. Verifica i permessi di amministratore.')
    const optionGroupsData = (groupResult.data ?? []) as ProductOptionGroup[]
    const productRows = (productResult.data ?? []) as Omit<Product, 'has_options'>[]
    const optionedProductIds = new Set(optionGroupsData.map((group) => group.product_id))
    setProducts(productRows.map((product) => ({ ...product, has_options: optionedProductIds.has(product.id) })))
    if (orderResult.data) setOrders(orderResult.data as unknown as Order[])
  }, [supabase])

  useEffect(() => { if (isAdmin) void loadDashboard() }, [isAdmin, loadDashboard])

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true); setError('')
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (signInError) setError('Accesso non riuscito. Controlla email e password.')
  }

  async function signOut() { await supabase.auth.signOut(); setSession(null); setIsAdmin(false) }

  async function openProductEditor(product: Product) {
    setError('')
    if (!product.id) {
      setOptionGroups([])
      setOptionVariants([])
      setEditing(product)
      return
    }
    setBusy(true)
    const [groupResult, variantResult] = await Promise.all([
      supabase.from('product_option_groups').select('id,product_id,name_it,name_en,required,sort_order').eq('product_id', product.id).order('sort_order'),
      supabase.from('product_variants').select('id,product_id,option_group_id,name_it,name_en,price_delta_eur,active,sort_order').eq('product_id', product.id).order('sort_order'),
    ])
    setBusy(false)
    if (groupResult.error || variantResult.error) {
      setError('Impossibile caricare le opzioni del prodotto. Verifica i permessi di amministratore.')
      return
    }
    setOptionGroups((groupResult.data ?? []) as ProductOptionGroup[])
    setOptionVariants((variantResult.data ?? []) as ProductVariant[])
    setEditing(product)
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editing) return
    setBusy(true); setError('')
    const form = new FormData(event.currentTarget)
    const file = form.get('image') as File
    let image_url = String(form.get('image_url') || '')
    if (file && file.size > 0) {
      if (file.size > 5 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setError('Carica un’immagine JPG, PNG o WebP inferiore a 5 MB.'); setBusy(false); return }
      const path = `${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '-')}`
      const { error: uploadError } = await supabase.storage.from('store-products').upload(path, file, { contentType: file.type, upsert: false })
      if (uploadError) { setError('Impossibile caricare l’immagine. Verifica il ruolo amministratore.'); setBusy(false); return }
      image_url = supabase.storage.from('store-products').getPublicUrl(path).data.publicUrl
    }
    const payload = { name_it: String(form.get('name_it')), name_en: String(form.get('name_en') || ''), category: String(form.get('category')), price_eur: Number(form.get('price_eur')), unit: String(form.get('unit')), stock: Number(form.get('stock')), image_url, active: form.get('active') === 'on' }
    const hasInvalidGroup = optionGroups.some((group) => !group.name_it.trim() || (group.required && !optionVariants.some((variant) => variant.option_group_id === group.id && variant.active && variant.name_it.trim())))
    const hasInvalidVariant = optionVariants.some((variant) => !variant.name_it.trim() || !Number.isInteger(variant.stock) || variant.stock < 0 || !Number.isFinite(variant.price_delta_eur))
    if (hasInvalidGroup || hasInvalidVariant) { setError('Completa i nomi dei gruppi e dei valori; ogni gruppo obbligatorio deve avere almeno un valore disponibile.'); setBusy(false); return }

    const productResult = editing.id
      ? await supabase.from('products').update(payload).eq('id', editing.id).select('id').single()
      : await supabase.from('products').insert(payload).select('id').single()
    if (productResult.error || !productResult.data?.id) { setBusy(false); setError('Salvataggio non riuscito. Controlla i campi e i permessi.'); return }

    const productId = productResult.data.id as string
    const { error: optionSaveError } = await supabase.rpc('save_product_options', {
      p_product_id: productId,
      p_groups: optionGroups.map(({ id, name_it, name_en, required, sort_order }) => ({ id, name_it, name_en, required, sort_order })),
      p_variants: optionVariants.map(({ id, option_group_id, name_it, name_en, price_delta_eur, stock, active, sort_order }) => ({ id, option_group_id, name_it, name_en, price_delta_eur, stock, active, sort_order })),
    })
    setBusy(false)
    if (optionSaveError) { setEditing({ ...editing, id: productId }); setError('Prodotto salvato, ma le opzioni non sono state aggiornate. Controlla i valori e riprova.'); return }
    setEditing(null); await loadDashboard()
  }

  async function deleteProduct(product: Product) {
    if (!window.confirm(`Eliminare definitivamente ${product.name_it}?`)) return
    setBusy(true)
    setError('')
    const { error: deleteError } = await supabase.from('products').delete().eq('id', product.id)
    setBusy(false)
    if (deleteError) { setError('Eliminazione non riuscita. Verifica i permessi di amministratore.'); return }
    setProducts((current) => current.filter((item) => item.id !== product.id))
  }

  async function updateOrder(id: string, status: string) {
    const { error: updateError } = await supabase.from('orders').update({ status }).eq('id', id)
    if (updateError) setError('Aggiornamento ordine non riuscito.'); else setOrders((current) => current.map((order) => order.id === id ? { ...order, status } : order))
  }

  const orderStatuses = [['ricevuto', 'Ricevuto'], ['in preparazione', 'In preparazione'], ['in consegna', 'In consegna'], ['consegnato', 'Consegnato'], ['annullato', 'Annullato']] as const
  const visibleOrders = orderFilter ? orders.filter((order) => order.status === orderFilter) : orders
  const productNeedle = productQuery.trim().toLowerCase()
  const visibleProducts = products.filter((product) => (!productCategory || product.category === productCategory) && (!productNeedle || `${product.name_it} ${product.name_en} ${product.unit}`.toLowerCase().includes(productNeedle)))
  const openEditor = (product: Product) => { setImagePreview(''); void openProductEditor(product) }
  const closeEditor = () => { setImagePreview(''); setEditing(null) }

  if (!authChecked) return <main className="grid min-h-screen place-items-center bg-paper text-sm text-ink-muted">Caricamento…</main>
  if (!session) return <main className="grid min-h-screen place-items-center bg-paper px-4 py-10 text-ink"><form onSubmit={signIn} className="w-full max-w-[400px] rounded-2xl border border-line bg-[#fffefa] p-7 shadow-sm sm:p-9">
    <Link href="/" className="text-[13px] text-ink-muted hover:text-brand">← Torna al negozio</Link>
    <div className="mt-7 flex items-center gap-3"><Image src="/SHARMIANOO.png" alt="" width={44} height={44} className="size-11 object-contain rounded-full" /><p className="text-[11px] uppercase tracking-[.16em] text-ink-muted">Sharmianoo · Sharm El Sheikh</p></div>
    <h1 className="mt-5 font-serif text-[30px] font-medium text-ink">Area riservata</h1>
    <p className="mt-1.5 text-[14px] leading-6 text-ink-muted">Accedi con il tuo account amministratore.</p>
    <label className={`mt-7 ${adminLabel}`}>Email<input required type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={adminInput} /></label>
    <label className={`mt-4 ${adminLabel}`}>Password<input required type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={adminInput} /></label>
    {error && <p role="alert" className="mt-4 rounded-lg bg-[#fbeee9] px-3 py-2.5 text-[14px] text-danger">{error}</p>}
    <button disabled={busy} className={`mt-6 w-full ${adminPrimary}`}>{busy ? 'Accesso…' : 'Accedi'}</button>
    <p className="mt-5 text-center text-[13px] text-ink-muted">Primo accesso? <Link href="/admin/setup" className="font-medium text-brand underline underline-offset-2">Configura account titolare</Link></p>
  </form></main>
  if (!isAdmin) return <main className="grid min-h-screen place-items-center bg-paper px-4"><div className="max-w-md rounded-2xl border border-line bg-[#fffefa] p-8 text-center"><h1 className="font-serif text-[26px] font-medium text-ink">Accesso non autorizzato</h1><p className="mt-3 text-[14px] leading-6 text-ink-muted">Questo account non dispone dei permessi di amministratore.</p><button onClick={signOut} className={`mt-6 ${adminSecondary}`}>Esci</button></div></main>

  const tabs = [['orders', 'Ordini', orders.length], ['products', 'Prodotti', products.length], ['delivery', 'Consegne', null], ['tickets', 'Support Tickets', null]] as const

  return <main className="min-h-screen bg-paper text-ink">
    <header className="sticky top-0 z-30 border-b border-line bg-[#fffefa]">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-4 px-4 sm:px-5 md:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <Image src="/SHARMIANOO.png" alt="" width={40} height={40} className="size-10 shrink-0 object-contain rounded-full" />
          <div className="min-w-0 leading-tight"><h1 className="truncate font-serif text-[20px] font-medium text-ink">Gestione negozio</h1><p className="truncate text-[12px] text-ink-muted">{session.user.email}</p></div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link href="/" className={`${adminSecondary} hidden sm:inline-flex`}><ArrowLeft size={15} /> Negozio</Link>
          <button onClick={signOut} className={adminSecondary}><LogOut size={15} /> Esci</button>
        </div>
      </div>
      <nav aria-label="Sezioni amministrazione" className="mx-auto max-w-[1240px] px-4 sm:px-5 md:px-8">
        <div className="no-scrollbar -mb-px flex gap-1 overflow-x-auto">
          {tabs.map(([value, label, count]) => <button key={value} onClick={() => { setTab(value); setError('') }} aria-current={tab === value ? 'page' : undefined} className={`flex h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-[14px] transition-colors ${tab === value ? 'border-brand font-medium text-brand' : 'border-transparent text-ink-muted hover:text-ink'}`}>{label}{count !== null && <span className={`rounded-full px-1.5 py-0.5 text-[11px] ${tab === value ? 'bg-sage text-brand' : 'bg-paper text-ink-muted'}`}>{count}</span>}</button>)}
        </div>
      </nav>
    </header>

    <div className="mx-auto max-w-[1240px] px-4 py-6 sm:px-5 md:px-8 md:py-8">
      {error && <p role="alert" className="mb-5 rounded-lg bg-[#fbeee9] px-4 py-3 text-[14px] text-danger">{error}</p>}

      {tab === 'orders' && <section>
        <SectionHead title="Ordini ricevuti" subtitle="Ultimi 100 ordini"><button onClick={() => void loadDashboard()} className={adminSecondary}><RefreshCw size={15} /> Aggiorna</button></SectionHead>
        <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto">
          <FilterPill active={orderFilter === ''} onClick={() => setOrderFilter('')}>Tutti <span className="opacity-70">{orders.length}</span></FilterPill>
          {orderStatuses.map(([value, label]) => <FilterPill key={value} active={orderFilter === value} onClick={() => setOrderFilter(orderFilter === value ? '' : value)}>{label} <span className="opacity-70">{orders.filter((order) => order.status === value).length}</span></FilterPill>)}
        </div>
        {visibleOrders.length ? <div className="grid gap-4">{visibleOrders.map((order) => <article key={order.id} className="rounded-xl border border-line bg-[#fffefa]">
          <div className="flex flex-col gap-3 border-b border-line px-4 py-4 sm:flex-row sm:items-center sm:justify-between md:px-5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2"><h3 className="text-[16px] font-semibold">{order.customer_name}</h3><StatusBadge status={order.status} /></div>
              <p className="mt-1 text-[12px] text-ink-muted">#{order.id.slice(0, 8)} · {new Date(order.created_at).toLocaleString('it-IT')}</p>
            </div>
            <label className="flex items-center gap-2 text-[13px] text-ink-muted"><span className="sr-only sm:not-sr-only">Stato</span><select aria-label={`Stato ordine ${order.id.slice(0, 8)}`} value={order.status} onChange={(e) => void updateOrder(order.id, e.target.value)} className="h-10 rounded-lg border border-line-strong bg-white px-3 text-[14px] text-ink outline-none focus:border-brand">{orderStatuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          </div>
          <div className="grid gap-5 px-4 py-4 text-[14px] md:grid-cols-[1fr_1fr_1.3fr] md:px-5">
            <div><p className={adminCaption}>Contatti</p><p className="mt-1.5"><a className="text-brand underline-offset-2 hover:underline" href={`https://wa.me/${order.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noreferrer">WhatsApp {order.whatsapp}</a></p>{order.phone && <p className="mt-1"><a className="text-ink-soft hover:text-brand" href={`tel:${order.phone}`}>{order.phone}</a></p>}</div>
            <div><p className={adminCaption}>Consegna</p><p className="mt-1.5 text-ink">{order.accommodation}{order.room_number ? ` · camera ${order.room_number}` : ''}</p><p className="mt-1 text-ink-soft">{order.delivery_address}</p><p className="mt-1 text-[13px] text-ink-muted">{order.delivery_zones?.name}{order.map_link ? <> · <a href={order.map_link} target="_blank" rel="noreferrer" className="text-brand underline underline-offset-2">Mappa</a></> : null}</p></div>
            <div><p className={adminCaption}>Articoli</p><ul className="mt-1.5 grid gap-1 text-ink-soft">{order.order_items?.map((item, index) => <li key={index}><span className="font-medium text-ink">{item.quantity} ×</span> {item.product_name} <span className="text-ink-muted">({item.unit})</span>{item.selected_options?.length ? <span className="block text-[12px] text-brand">{item.selected_options.map((option) => `${option.group_it}: ${option.value_it}`).join(', ')}</span> : null}</li>)}</ul></div>
          </div>
          {order.delivery_instructions && <p className="mx-4 mb-4 rounded-lg bg-paper px-3 py-2 text-[13px] text-ink-soft md:mx-5"><span className="font-medium text-ink">Note:</span> {order.delivery_instructions}</p>}
          <div className="flex items-center justify-between gap-3 rounded-b-xl border-t border-line bg-paper px-4 py-3 text-[13px] text-ink-muted md:px-5"><span>{money(order.subtotal_eur)} + {money(order.delivery_fee_eur)} consegna · contanti</span><span className="text-[16px] font-semibold text-ink">{money(order.total_eur)}</span></div>
        </article>)}</div> : <EmptyState>{orders.length ? 'Nessun ordine con questo stato.' : 'Nessun ordine ancora.'}</EmptyState>}
      </section>}

      {tab === 'products' && <section>
        <SectionHead title="Catalogo prodotti" subtitle="Modifica prezzi, disponibilità e immagini."><button onClick={() => openEditor({ id: '', name_it: '', name_en: '', category: categories[0], price_eur: 0, unit: '', image_url: '', stock: 0, active: true })} className={adminPrimary}><Plus size={16} /> Nuovo prodotto</button></SectionHead>
        <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_240px]">
          <label className="relative"><span className="sr-only">Cerca prodotto</span><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" /><input type="search" value={productQuery} onChange={(e) => setProductQuery(e.target.value)} placeholder="Cerca per nome o unità" className={`${adminInput} w-full pl-9`} /></label>
          <label><span className="sr-only">Categoria</span><select value={productCategory} onChange={(e) => setProductCategory(e.target.value)} className={`${adminInput} w-full`}><option value="">Tutte le categorie</option>{categories.map((name) => <option key={name}>{name}</option>)}</select></label>
        </div>
        {visibleProducts.length ? <>
          <div className="hidden overflow-hidden rounded-xl border border-line bg-[#fffefa] md:block"><table className="w-full text-left text-[14px]"><thead className="border-b border-line bg-paper text-[12px] text-ink-muted"><tr><th className="px-4 py-3 font-medium">Prodotto</th><th className="px-4 py-3 font-medium">Categoria</th><th className="px-4 py-3 font-medium">Prezzo</th><th className="px-4 py-3 font-medium">Scorte</th><th className="px-4 py-3 font-medium">Visibile</th><th className="px-4 py-3"><span className="sr-only">Azioni</span></th></tr></thead><tbody>{visibleProducts.map((product) => <tr key={product.id} className="border-b border-line last:border-0 hover:bg-paper/60">
            <td className="px-4 py-3"><div className="flex items-center gap-3"><Thumb src={product.image_url} /><div className="min-w-0"><p className="font-medium text-ink">{product.name_it}</p><p className="text-[12px] text-ink-muted">{product.unit}</p></div></div></td>
            <td className="px-4 py-3 text-[13px] text-ink-muted">{product.category}</td>
            <td className="px-4 py-3 tabular-nums">{money(product.price_eur)}</td>
            <td className="px-4 py-3"><StockLabel product={product} /></td>
            <td className="px-4 py-3"><VisibleBadge active={product.active} /></td>
            <td className="px-4 py-3"><div className="flex justify-end gap-1"><button onClick={() => openEditor(product)} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium text-brand hover:bg-sage"><Pencil size={14} /> Modifica</button><button onClick={() => void deleteProduct(product)} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] text-danger hover:bg-[#fbeee9]"><Trash2 size={14} /> Elimina</button></div></td>
          </tr>)}</tbody></table></div>
          <ul className="grid gap-3 md:hidden">{visibleProducts.map((product) => <li key={product.id} className="rounded-xl border border-line bg-[#fffefa] p-3">
            <div className="flex gap-3"><Thumb src={product.image_url} size="lg" /><div className="min-w-0 flex-1"><p className="font-medium leading-5 text-ink">{product.name_it}</p><p className="mt-0.5 text-[12px] text-ink-muted">{product.unit} · {product.category}</p><div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]"><span className="font-semibold tabular-nums">{money(product.price_eur)}</span><StockLabel product={product} /><VisibleBadge active={product.active} /></div></div></div>
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3"><button onClick={() => openEditor(product)} className={adminSecondary}><Pencil size={14} /> Modifica</button><button onClick={() => void deleteProduct(product)} className={`${adminSecondary} text-danger`}><Trash2 size={14} /> Elimina</button></div>
          </li>)}</ul>
        </> : <EmptyState>{products.length ? 'Nessun prodotto corrisponde ai filtri.' : 'Nessun prodotto ancora.'}</EmptyState>}
      </section>}

      {tab === 'tickets' && <AdminTickets supabase={supabase} />}

      {tab === 'delivery' && <section>
        <SectionHead title="Tariffa di consegna" subtitle="La stessa tariffa si applica a tutti gli ordini." />
        <div className="flex max-w-[560px] items-center justify-between rounded-xl border border-line bg-[#fffefa] px-5 py-4"><div><p className="text-[15px] font-medium">Consegna in Sharm El Sheikh</p><p className="mt-0.5 text-[13px] text-ink-muted">Tariffa fissa per ordine</p></div><span className="text-[18px] font-semibold text-ink">{money(FIXED_DELIVERY_FEE_EUR)}</span></div>
      </section>}
    </div>

    {editing && <div className="fixed inset-0 z-50 overflow-y-auto bg-ink/40 sm:px-4 sm:py-8"><section role="dialog" aria-modal="true" aria-labelledby="product-heading" className="mx-auto min-h-full w-full max-w-[640px] bg-[#fffefa] shadow-xl sm:min-h-0 sm:rounded-2xl">
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-[#fffefa] px-5 py-4 sm:rounded-t-2xl sm:px-6"><h2 id="product-heading" className="font-serif text-[22px] font-medium text-ink">{editing.id ? 'Modifica prodotto' : 'Nuovo prodotto'}</h2><button onClick={closeEditor} aria-label="Chiudi" className="-mr-2 flex size-10 items-center justify-center rounded-lg text-ink-muted hover:bg-paper hover:text-ink"><X size={19} /></button></div>
      <form onSubmit={saveProduct} className="grid gap-4 px-5 py-5 sm:grid-cols-2 sm:px-6">
        <AdminField label="Nome italiano" name="name_it" required defaultValue={editing.name_it} />
        <AdminField label="Nome inglese" name="name_en" defaultValue={editing.name_en} />
        <label className={adminLabel}>Categoria<select name="category" defaultValue={editing.category} className={adminInput}>{categories.map((name) => <option key={name}>{name}</option>)}</select></label>
        <AdminField label="Unità / confezione" name="unit" required defaultValue={editing.unit} />
        <AdminField label="Prezzo (€)" name="price_eur" type="number" min="0" step="0.01" required defaultValue={String(editing.price_eur)} />
        <AdminField label="Scorte base (senza opzioni)" name="stock" type="number" min="0" step="1" required defaultValue={String(editing.stock)} />
        <div className="grid gap-4 border-t border-line pt-4 sm:col-span-2 sm:grid-cols-[112px_1fr]">
          <div className="relative size-28 overflow-hidden rounded-xl bg-paper">{imagePreview || editing.image_url ? <img src={imagePreview || editing.image_url} alt="Anteprima immagine" className="size-full object-cover" /> : <span className="grid size-full place-items-center text-[12px] text-ink-muted">Nessuna immagine</span>}</div>
          <div className="grid gap-3">
            <label className={adminLabel}>Immagine prodotto (JPG, PNG o WebP · max 5 MB)<input name="image" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { const file = event.target.files?.[0]; setImagePreview(file ? URL.createObjectURL(file) : '') }} className="rounded-lg border border-line-strong bg-white px-3 py-2 text-[13px] font-normal file:mr-3 file:rounded-md file:border-0 file:bg-sage file:px-3 file:py-1.5 file:text-[13px] file:font-medium file:text-brand" /></label>
            <AdminField label="Oppure URL immagine" name="image_url" defaultValue={editing.image_url} />
          </div>
        </div>
        <ProductOptionsEditor groups={optionGroups} variants={optionVariants} onGroupsChange={setOptionGroups} onVariantsChange={setOptionVariants} />
        <label className="flex items-center gap-2.5 rounded-lg bg-paper px-3 py-3 text-[14px] text-ink sm:col-span-2"><input name="active" type="checkbox" defaultChecked={editing.active} className="size-4 accent-brand" />Prodotto visibile nel negozio</label>
        {error && <p role="alert" className="rounded-lg bg-[#fbeee9] px-3 py-2.5 text-[14px] text-danger sm:col-span-2">{error}</p>}
        <div className="sticky bottom-0 -mx-5 flex justify-end gap-2 border-t border-line bg-[#fffefa] px-5 py-4 sm:col-span-2 sm:-mx-6 sm:rounded-b-2xl sm:px-6"><button type="button" onClick={closeEditor} className={adminSecondary}>Annulla</button><button disabled={busy} className={adminPrimary}><Upload size={15} />{busy ? 'Salvataggio…' : 'Salva prodotto'}</button></div>
      </form>
    </section></div>}
  </main>
}

const adminLabel = 'flex flex-col gap-1.5 text-[13px] font-medium text-ink-soft'
const adminInput = 'h-11 rounded-lg border border-line-strong bg-white px-3 text-base font-normal text-ink outline-none transition-colors focus:border-brand md:h-10 md:text-sm'
const adminPrimary = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-brand px-4 text-[14px] font-medium text-white transition-colors hover:bg-brand-strong disabled:opacity-50'
const adminSecondary = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-line-strong bg-white px-3.5 text-[14px] font-medium text-ink transition-colors hover:border-brand hover:text-brand'
const adminCaption = 'text-[11px] font-semibold uppercase tracking-[.1em] text-ink-muted'

const statusStyles: Record<string, string> = {
  ricevuto: 'bg-[#fdf1dc] text-warn',
  'in preparazione': 'bg-[#efeadb] text-[#6b5a2e]',
  'in consegna': 'bg-[#e6edf6] text-[#2c4f7c]',
  consegnato: 'bg-sage text-brand',
  annullato: 'bg-[#f6e9e6] text-danger',
}

function StatusBadge({ status }: { status: string }) {
  return <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-medium capitalize ${statusStyles[status] ?? 'bg-paper text-ink-muted'}`}>{status}</span>
}

function FilterPill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-pressed={active} onClick={onClick} className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] transition-colors ${active ? 'border-brand bg-brand text-white' : 'border-line-strong bg-white text-ink-soft hover:border-brand'}`}>{children}</button>
}

function SectionHead({ title, subtitle, children }: { title: string; subtitle: string; children?: React.ReactNode }) {
  return <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-serif text-[26px] font-medium text-ink">{title}</h2><p className="mt-0.5 text-[13px] text-ink-muted">{subtitle}</p></div>{children}</div>
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-line-strong bg-[#fffefa] px-5 py-14 text-center text-[14px] text-ink-muted">{children}</p>
}

function Thumb({ src, size = 'md' }: { src: string; size?: 'md' | 'lg' }) {
  return <span className={`relative block shrink-0 overflow-hidden rounded-lg bg-paper ${size === 'lg' ? 'size-16' : 'size-11'}`}>{src && <img src={src} alt="" loading="lazy" className="size-full object-cover" />}</span>
}

function StockLabel({ product }: { product: Product }) {
  if (product.has_options) return <span className="text-[13px] text-ink-muted">Per opzione</span>
  if (product.stock <= 0) return <span className="text-[13px] font-medium text-danger">Esaurito</span>
  return <span className={`text-[13px] tabular-nums ${product.stock <= 5 ? 'font-medium text-warn' : 'text-ink'}`}>{product.stock} {product.stock <= 5 ? '· in esaurimento' : ''}</span>
}

function VisibleBadge({ active }: { active: boolean }) {
  return <span className={`rounded-full px-2 py-0.5 text-[12px] font-medium ${active ? 'bg-sage text-brand' : 'bg-paper text-ink-muted'}`}>{active ? 'Sì' : 'No'}</span>
}

function AdminField({ label, name, required = false, type = 'text', defaultValue = '', min, max, step, className = '' }: { label: string; name: string; required?: boolean; type?: string; defaultValue?: string; min?: string; max?: string; step?: string; className?: string }) {
  return <label className={`${adminLabel} ${className}`}>{label}<input name={name} type={type} required={required} defaultValue={defaultValue} min={min} max={max} step={step} className={adminInput} /></label>
}
