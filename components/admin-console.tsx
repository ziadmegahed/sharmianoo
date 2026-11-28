'use client'

import { FormEvent, useCallback, useEffect, useState } from 'react'
import type { AuthChangeEvent, Session } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { ProductOptionsEditor } from '@/components/product-options-editor'
import type { ProductOptionGroup, ProductVariant } from '@/lib/product-options'
import { ArrowLeft, LogOut, Plus, Save, Upload, X } from 'lucide-react'
import Link from 'next/link'

type Product = { id: string; name_it: string; name_en: string; category: string; price_eur: number; unit: string; image_url: string; stock: number; active: boolean; has_options?: boolean }
type Zone = { id: string; name: string; fee_eur: number; active: boolean }
type Order = { id: string; customer_name: string; phone: string; whatsapp: string; accommodation: string; room_number: string | null; delivery_address: string; map_link: string; delivery_instructions: string | null; subtotal_eur: number; delivery_fee_eur: number; total_eur: number; status: string; created_at: string; order_items: { product_name: string; unit: string; quantity: number; selected_options: { group_it: string; value_it: string; price_delta_eur: number }[] }[]; delivery_zones: { name: string } | null }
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
  const [tab, setTab] = useState<'orders' | 'products' | 'delivery'>('orders')
  const [products, setProducts] = useState<Product[]>([])
  const [zones, setZones] = useState<Zone[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [editing, setEditing] = useState<Product | null>(null)
  const [optionGroups, setOptionGroups] = useState<ProductOptionGroup[]>([])
  const [optionVariants, setOptionVariants] = useState<ProductVariant[]>([])
  const [busy, setBusy] = useState(false)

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
    const [productResult, zoneResult, orderResult, groupResult] = await Promise.all([
      supabase.from('products').select('id,name_it,name_en,category,price_eur,unit,image_url,stock,active').order('name_it'),
      supabase.from('delivery_zones').select('id,name,fee_eur,active').order('name'),
      supabase.from('orders').select('id,customer_name,phone,whatsapp,accommodation,room_number,delivery_address,map_link,delivery_instructions,subtotal_eur,delivery_fee_eur,total_eur,status,created_at,order_items(product_name,unit,quantity,selected_options),delivery_zones(name)').order('created_at', { ascending: false }).limit(100),
      supabase.from('product_option_groups').select('id,product_id,name_it,name_en,required,sort_order').order('sort_order'),
    ])
    if (productResult.error || zoneResult.error || orderResult.error || groupResult.error) setError('Impossibile caricare i dati. Verifica i permessi di amministratore.')
    const optionGroupsData = (groupResult.data ?? []) as ProductOptionGroup[]
    const productRows = (productResult.data ?? []) as Omit<Product, 'has_options'>[]
    const optionedProductIds = new Set(optionGroupsData.map((group) => group.product_id))
    setProducts(productRows.map((product) => ({ ...product, has_options: optionedProductIds.has(product.id) })))
    if (zoneResult.data) setZones(zoneResult.data as Zone[])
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
      supabase.from('product_variants').select('id,product_id,option_group_id,name_it,name_en,price_delta_eur,stock,active,sort_order').eq('product_id', product.id).order('sort_order'),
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

  async function updateZone(zone: Zone, fee: number) {
    const { error: updateError } = await supabase.from('delivery_zones').update({ fee_eur: fee }).eq('id', zone.id)
    if (updateError) setError('Aggiornamento tariffa non riuscito.')
  }

  if (!authChecked) return <main className="grid min-h-screen place-items-center bg-[#f8f7f2] text-sm text-[#77796f]">Caricamento…</main>
  if (!session) return <main className="grid min-h-screen place-items-center bg-[#f8f7f2] px-5 text-[#242820]"><form onSubmit={signIn} className="w-full max-w-[400px] border border-[#e5e3d9] bg-[#fffefa] p-7 sm:p-9"><Link href="/" className="text-xs text-[#55715e]">← Torna al negozio</Link><p className="mt-8 text-[10px] uppercase tracking-[.17em] text-[#738071]">Mercato Verde · Sharm El Sheikh</p><h1 className="mt-2 font-serif text-3xl text-[#253e30]">Area riservata</h1><p className="mt-2 text-sm leading-6 text-[#77796f]">Accedi con il tuo account amministratore.</p><label className="mt-7 flex flex-col gap-2 text-xs text-[#5e6258]">Email<input required type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className="h-11 border border-[#d9d9cf] bg-white px-3 text-sm outline-none focus:border-[#55715e]"/></label><label className="mt-4 flex flex-col gap-2 text-xs text-[#5e6258]">Password<input required type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-11 border border-[#d9d9cf] bg-white px-3 text-sm outline-none focus:border-[#55715e]"/></label>{error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}<button disabled={busy} className="mt-6 w-full bg-[#214635] px-4 py-3 text-sm font-medium text-white disabled:opacity-50">{busy ? 'Accesso…' : 'Accedi'}</button><p className="mt-5 text-center text-xs text-[#77796f]">Primo accesso? <Link href="/admin/setup" className="text-[#214635] underline underline-offset-2">Configura account titolare</Link></p></form></main>
  if (!isAdmin) return <main className="grid min-h-screen place-items-center bg-[#f8f7f2] px-5"><div className="max-w-md border border-[#e5e3d9] bg-[#fffefa] p-8 text-center"><h1 className="font-serif text-2xl text-[#253e30]">Accesso non autorizzato</h1><p className="mt-3 text-sm leading-6 text-[#77796f]">Questo account non dispone dei permessi di amministratore.</p><button onClick={signOut} className="mt-5 text-sm text-[#214635] underline">Esci</button></div></main>

  return <main className="min-h-screen bg-[#f8f7f2] text-[#242820]"><header className="border-b border-[#e5e3d9] bg-[#fffefa]"><div className="mx-auto flex h-[72px] max-w-[1240px] items-center justify-between px-5 md:px-8"><div><Link href="/" className="text-xs text-[#738071]"><ArrowLeft className="mr-1 inline" size={13}/> Negozio</Link><h1 className="font-serif text-xl text-[#253e30]">Gestione negozio</h1></div><button onClick={signOut} className="flex items-center gap-2 text-xs text-[#686b62] hover:text-[#214635]"><LogOut size={15}/> Esci</button></div></header>
    <div className="mx-auto max-w-[1240px] px-5 py-7 md:px-8"><div className="flex gap-2 border-b border-[#deddd4]">{([['orders','Ordini'],['products','Prodotti'],['delivery','Consegne']] as const).map(([value,label]) => <button key={value} onClick={() => { setTab(value); setError('') }} className={`border-b-2 px-4 py-3 text-sm ${tab === value ? 'border-[#214635] text-[#214635]' : 'border-transparent text-[#77796f]'}`}>{label}</button>)}</div>{error && <p role="alert" className="mt-4 bg-[#fff4ef] px-4 py-3 text-sm text-[#943c2c]">{error}</p>}
    {tab === 'orders' && <section className="mt-6"><div className="mb-4 flex items-end justify-between"><div><h2 className="font-serif text-2xl text-[#253e30]">Ordini ricevuti</h2><p className="mt-1 text-xs text-[#77796f]">Ultimi 100 ordini</p></div><button onClick={() => void loadDashboard()} className="border border-[#d9d9cf] px-3 py-2 text-xs hover:border-[#78907e]">Aggiorna</button></div>{orders.length ? <div className="grid gap-3">{orders.map((order) => <article key={order.id} className="border border-[#e5e3d9] bg-[#fffefa] p-4 md:p-5"><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start"><div><div className="flex flex-wrap items-center gap-2"><h3 className="font-medium">{order.customer_name}</h3><span className="text-xs text-[#8a8b82]">#{order.id.slice(0,8)} · {new Date(order.created_at).toLocaleString('it-IT')}</span></div><p className="mt-1 text-xs text-[#6d7067]">{order.accommodation}{order.room_number ? ` · camera ${order.room_number}` : ''} · {order.delivery_zones?.name}</p><p className="mt-1 text-xs text-[#6d7067]">{order.phone} · WhatsApp {order.whatsapp}</p><p className="mt-1 text-xs text-[#6d7067]">{order.delivery_address} · <a href={order.map_link} target="_blank" rel="noreferrer" className="underline">Mappa</a></p></div><select aria-label={`Stato ordine ${order.id.slice(0,8)}`} value={order.status} onChange={(e) => void updateOrder(order.id,e.target.value)} className="border border-[#d9d9cf] bg-white px-3 py-2 text-xs"><option value="ricevuto">Ricevuto</option><option value="in preparazione">In preparazione</option><option value="in consegna">In consegna</option><option value="consegnato">Consegnato</option><option value="annullato">Annullato</option></select></div><div className="mt-4 flex flex-col gap-1 border-t border-[#eeece4] pt-3 sm:flex-row sm:items-end sm:justify-between"><ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#686b62]">{order.order_items?.map((item,index) => <li key={index}>{item.quantity} × {item.product_name} ({item.unit}){item.selected_options?.length ? <span className="ml-1 text-[#425b47]">· {item.selected_options.map((option) => `${option.group_it}: ${option.value_it}`).join(', ')}</span> : null}</li>)}</ul><div className="shrink-0 text-right text-xs text-[#77796f]">{money(order.subtotal_eur)} + {money(order.delivery_fee_eur)}<p className="mt-1 text-sm font-semibold text-[#253e30]">{money(order.total_eur)} · contanti</p></div></div>{order.delivery_instructions && <p className="mt-3 text-xs text-[#77796f]">Note: {order.delivery_instructions}</p>}</article>)}</div> : <p className="border border-[#e5e3d9] bg-[#fffefa] px-5 py-12 text-center text-sm text-[#77796f]">Nessun ordine ancora.</p>}</section>}
    {tab === 'products' && <section className="mt-6"><div className="mb-4 flex items-end justify-between"><div><h2 className="font-serif text-2xl text-[#253e30]">Catalogo prodotti</h2><p className="mt-1 text-xs text-[#77796f]">Modifica prezzi, disponibilità e immagini.</p></div><button onClick={() => void openProductEditor({ id:'', name_it:'', name_en:'', category:categories[0], price_eur:0, unit:'', image_url:'', stock:0, active:true })} className="flex items-center gap-2 bg-[#214635] px-4 py-2.5 text-xs text-white hover:bg-[#173727]"><Plus size={14}/> Nuovo prodotto</button></div><div className="overflow-x-auto border border-[#e5e3d9] bg-[#fffefa]"><table className="w-full min-w-[700px] text-left text-sm"><thead className="border-b border-[#e5e3d9] text-[11px] uppercase tracking-wide text-[#77796f]"><tr><th className="px-4 py-3">Prodotto</th><th className="px-4 py-3">Categoria</th><th className="px-4 py-3">Prezzo</th><th className="px-4 py-3">Scorte</th><th className="px-4 py-3">Visibile</th><th className="px-4 py-3"></th></tr></thead><tbody>{products.map((product) => <tr key={product.id} className="border-b border-[#eeece4] last:border-0"><td className="px-4 py-3 font-medium">{product.name_it}<span className="ml-2 text-xs text-[#898a82]">{product.unit}</span></td><td className="px-4 py-3 text-xs text-[#77796f]">{product.category}</td><td className="px-4 py-3">{money(product.price_eur)}</td><td className="px-4 py-3">{product.has_options ? 'Per opzione' : product.stock}</td><td className="px-4 py-3">{product.active ? 'Sì' : 'No'}</td><td className="px-4 py-3"><div className="flex gap-3"><button onClick={() => void openProductEditor(product)} className="text-xs text-[#214635] underline underline-offset-2">Modifica</button><button onClick={() => void deleteProduct(product)} className="text-xs text-[#8c4035] underline underline-offset-2">Elimina</button></div></td></tr>)}</tbody></table></div></section>}
    {tab === 'delivery' && <section className="mt-6"><h2 className="font-serif text-2xl text-[#253e30]">Tariffe di consegna</h2><p className="mt-1 text-xs text-[#77796f]">Le tariffe sono calcolate per zona e mostrate in euro.</p><div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{zones.map((zone) => <form key={zone.id} onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); void updateZone(zone, Number(form.get('fee'))) }} className="flex items-center justify-between border border-[#e5e3d9] bg-[#fffefa] p-4"><span className="text-sm">{zone.name}</span><div className="flex items-center gap-2"><label className="sr-only" htmlFor={`fee-${zone.id}`}>Tariffa per {zone.name} in euro</label><input id={`fee-${zone.id}`} name="fee" type="number" min="0" step="0.01" defaultValue={zone.fee_eur} className="w-20 border border-[#d9d9cf] px-2 py-2 text-right text-sm"/><span className="text-xs text-[#77796f]">€</span><button aria-label={`Salva tariffa ${zone.name}`} className="bg-[#214635] p-2 text-white"><Save size={14}/></button></div></form>)}</div></section>}
    </div>
    {editing && <div className="fixed inset-0 z-50 overflow-y-auto bg-black/40 px-3 py-6 sm:grid sm:place-items-center"><section role="dialog" aria-modal="true" aria-labelledby="product-heading" className="mx-auto w-full max-w-[540px] bg-[#fffefa] shadow-xl"><div className="flex items-center justify-between border-b border-[#e8e6dd] px-6 py-4"><h2 id="product-heading" className="font-serif text-xl text-[#253e30]">{editing.id ? 'Modifica prodotto' : 'Nuovo prodotto'}</h2><button onClick={() => setEditing(null)} aria-label="Chiudi"><X size={18}/></button></div><form onSubmit={saveProduct} className="grid gap-4 px-6 py-5 sm:grid-cols-2"><AdminField label="Nome italiano" name="name_it" required defaultValue={editing.name_it}/><AdminField label="Nome inglese" name="name_en" defaultValue={editing.name_en}/><label className="flex flex-col gap-1.5 text-xs text-[#5e6258]">Categoria<select name="category" defaultValue={editing.category} className="h-10 border border-[#d9d9cf] bg-white px-3 text-sm">{categories.map((name) => <option key={name}>{name}</option>)}</select></label><AdminField label="Unità / confezione" name="unit" required defaultValue={editing.unit}/><AdminField label="Prezzo (€)" name="price_eur" type="number" min="0" step="0.01" required defaultValue={String(editing.price_eur)}/><AdminField label="Scorte base (senza opzioni)" name="stock" type="number" min="0" step="1" required defaultValue={String(editing.stock)}/><ProductOptionsEditor groups={optionGroups} variants={optionVariants} onGroupsChange={setOptionGroups} onVariantsChange={setOptionVariants}/><label className="flex flex-col gap-1.5 text-xs text-[#5e6258] sm:col-span-2">Immagine prodotto (JPG, PNG o WebP · max 5 MB)<input name="image" type="file" accept="image/jpeg,image/png,image/webp" className="border border-[#d9d9cf] bg-white px-3 py-2 text-xs"/></label><AdminField label="Oppure URL immagine" name="image_url" defaultValue={editing.image_url} className="sm:col-span-2"/><label className="flex items-center gap-2 text-xs text-[#5e6258] sm:col-span-2"><input name="active" type="checkbox" defaultChecked={editing.active} className="accent-[#214635]"/>Prodotto visibile nel negozio</label><div className="flex justify-end gap-2 border-t border-[#e8e6dd] pt-4 sm:col-span-2"><button type="button" onClick={() => setEditing(null)} className="border border-[#d9d9cf] px-4 py-2 text-xs">Annulla</button><button disabled={busy} className="flex items-center gap-2 bg-[#214635] px-4 py-2 text-xs text-white disabled:opacity-50"><Upload size={14}/>{busy ? 'Salvataggio…' : 'Salva prodotto'}</button></div></form></section></div>}
  </main>
}

function AdminField({ label, name, required = false, type = 'text', defaultValue = '', min, max, step, className = '' }: { label:string; name:string; required?:boolean; type?:string; defaultValue?:string; min?:string; max?:string; step?:string; className?:string }) {
  return <label className={`flex flex-col gap-1.5 text-xs text-[#5e6258] ${className}`}>{label}<input name={name} type={type} required={required} defaultValue={defaultValue} min={min} max={max} step={step} className="h-10 border border-[#d9d9cf] bg-white px-3 text-sm text-[#30342d] outline-none focus:border-[#55715e]"/></label>
}
