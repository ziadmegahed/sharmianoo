'use client'

import { Plus, Trash2 } from 'lucide-react'
import type { ProductOptionGroup, ProductVariant } from '@/lib/product-options'

type Props = {
  groups: ProductOptionGroup[]
  variants: ProductVariant[]
  onGroupsChange: (groups: ProductOptionGroup[]) => void
  onVariantsChange: (variants: ProductVariant[]) => void
}

export function ProductOptionsEditor({ groups, variants, onGroupsChange, onVariantsChange }: Props) {
  function addGroup() {
    onGroupsChange([...groups, {
      id: crypto.randomUUID(),
      product_id: '',
      name_it: '',
      name_en: '',
      required: true,
      sort_order: groups.length,
    }])
  }

  function updateGroup(id: string, patch: Partial<ProductOptionGroup>) {
    onGroupsChange(groups.map((group) => group.id === id ? { ...group, ...patch } : group))
  }

  function removeGroup(id: string) {
    onGroupsChange(groups.filter((group) => group.id !== id))
    onVariantsChange(variants.filter((variant) => variant.option_group_id !== id))
  }

  function addVariant(group: ProductOptionGroup) {
    const groupVariants = variants.filter((variant) => variant.option_group_id === group.id)
    onVariantsChange([...variants, {
      id: crypto.randomUUID(),
      product_id: '',
      option_group_id: group.id,
      name_it: '',
      name_en: '',
      price_delta_eur: 0,
      stock: 0,
      active: true,
      sort_order: groupVariants.length,
    }])
  }

  function updateVariant(id: string, patch: Partial<ProductVariant>) {
    onVariantsChange(variants.map((variant) => variant.id === id ? { ...variant, ...patch } : variant))
  }

  function removeVariant(id: string) {
    onVariantsChange(variants.filter((variant) => variant.id !== id))
  }

  return <section className="border-t border-line pt-4 sm:col-span-2">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h3 className="text-[15px] font-semibold text-ink">Opzioni del prodotto</h3>
        <p className="mt-1 text-[13px] leading-5 text-ink-muted">Aggiungi gruppi e valori. Il prezzo indicato per ogni valore è una variazione rispetto al prezzo base.</p>
      </div>
      <button type="button" onClick={addGroup} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-brand px-3 text-[13px] font-medium text-brand hover:bg-sage"><Plus size={14}/> Aggiungi gruppo</button>
    </div>
    <label className="mt-3 flex items-center gap-2 text-[13px] text-ink-soft"><input type="checkbox" checked={groups.length > 0} onChange={(event) => {
      if (event.target.checked && groups.length === 0) addGroup()
      if (!event.target.checked && groups.length > 0 && window.confirm('Disattivare le opzioni e rimuovere tutti i relativi valori?')) {
        onGroupsChange([])
        onVariantsChange([])
      }
    }} className="size-4 accent-brand"/>Abilita opzioni per questo prodotto</label>

    {groups.length === 0 ? <p className="mt-4 rounded-lg bg-paper px-4 py-3 text-[13px] text-ink-muted">Nessuna opzione. Il prodotto userà prezzo e scorte base.</p> : <div className="mt-4 grid gap-4">
      {groups.map((group) => <fieldset key={group.id} className="min-w-0 rounded-xl border border-line bg-white p-4">
        <legend className="px-1 text-[12px] font-semibold text-brand">Gruppo opzioni</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <AdminOptionField label="Nome gruppo (italiano)" value={group.name_it} onChange={(value) => updateGroup(group.id, { name_it: value })} placeholder="Es. Gusto"/>
          <AdminOptionField label="Nome gruppo (inglese)" value={group.name_en} onChange={(value) => updateGroup(group.id, { name_en: value })} placeholder="E.g. Flavor"/>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-[13px] text-ink-soft"><input type="checkbox" checked={group.required} onChange={(event) => updateGroup(group.id, { required: event.target.checked })} className="size-4 accent-brand"/> Selezione obbligatoria</label>
          <button type="button" onClick={() => removeGroup(group.id)} className="flex items-center gap-1 text-[13px] text-danger underline underline-offset-2"><Trash2 size={13}/> Elimina gruppo</button>
        </div>
        <div className="mt-4 grid gap-3">
          {variants.filter((variant) => variant.option_group_id === group.id).map((variant) => <div key={variant.id} className="grid items-end gap-2 border-t border-line pt-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_120px_100px_auto]">
            <AdminOptionField label="Valore (italiano)" value={variant.name_it} onChange={(value) => updateVariant(variant.id, { name_it: value })} placeholder="Es. Arancia"/>
            <AdminOptionField label="Valore (inglese)" value={variant.name_en} onChange={(value) => updateVariant(variant.id, { name_en: value })} placeholder="E.g. Orange"/>
            <AdminOptionField label="Variazione prezzo (€)" type="number" step="0.01" value={String(variant.price_delta_eur)} onChange={(value) => updateVariant(variant.id, { price_delta_eur: Number(value) || 0 })}/>
            <AdminOptionField label="Scorte" type="number" min="0" step="1" value={String(variant.stock)} onChange={(value) => updateVariant(variant.id, { stock: Math.max(0, Number(value) || 0) })}/>
            <button type="button" aria-label={`Elimina ${variant.name_it || 'opzione'}`} onClick={() => removeVariant(variant.id)} className="flex h-10 items-center justify-center rounded-lg px-2 text-danger hover:bg-[#fbeee9]"><Trash2 size={15}/></button>
            <label className="flex items-center gap-2 text-[13px] text-ink-soft sm:col-span-5"><input type="checkbox" checked={variant.active} onChange={(event) => updateVariant(variant.id, { active: event.target.checked })} className="size-4 accent-brand"/> Disponibile nel negozio</label>
          </div>)}
        </div>
        <button type="button" onClick={() => addVariant(group)} className="mt-3 flex items-center gap-1.5 text-[13px] font-medium text-brand underline underline-offset-2"><Plus size={13}/> Aggiungi valore</button>
      </fieldset>)}
    </div>}
  </section>
}

function AdminOptionField({ label, value, onChange, type = 'text', placeholder, min, step }: { label: string; value: string; onChange: (value: string) => void; type?: string; placeholder?: string; min?: string; step?: string }) {
  return <label className="flex min-w-0 flex-col gap-1.5 text-[12px] font-medium text-ink-soft">{label}<input type={type} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} min={min} step={step} className="h-10 min-w-0 rounded-lg border border-line-strong bg-white px-2.5 text-base font-normal text-ink outline-none focus:border-brand md:text-sm"/></label>
}
