'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { REQUEST_TYPES, REQUEST_TYPE_LABELS, TICKET_STATUSES, TICKET_STATUS_LABELS, type RequestType, type TicketStatus } from '@/lib/support-tickets'

type Ticket = {
  id: string
  reference: string
  request_type: RequestType
  status: TicketStatus
  full_name: string
  email: string | null
  whatsapp: string | null
  order_number: string | null
  subject: string
  message: string
  product_name: string | null
  brand: string | null
  product_description: string | null
  preferred_size: string | null
  admin_notes: string | null
  created_at: string
}

export function AdminTickets({ supabase }: { supabase: SupabaseClient }) {
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [savingId, setSavingId] = useState<string | null>(null)

  const loadTickets = useCallback(async () => {
    setLoading(true)
    setError('')
    const { data, error: loadError } = await supabase.from('support_tickets').select('id,reference,request_type,status,full_name,email,whatsapp,order_number,subject,message,product_name,brand,product_description,preferred_size,admin_notes,created_at').order('created_at', { ascending: false }).limit(200)
    setLoading(false)
    if (loadError) {
      setError('Impossibile caricare i ticket. Verifica i permessi di amministratore e che la tabella support_tickets esista.')
      return
    }
    const rows = (data ?? []) as Ticket[]
    setTickets(rows)
    setNotes(Object.fromEntries(rows.map((ticket) => [ticket.id, ticket.admin_notes ?? ''])))
  }, [supabase])

  useEffect(() => { void loadTickets() }, [loadTickets])

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return tickets.filter((ticket) => {
      if (typeFilter && ticket.request_type !== typeFilter) return false
      if (statusFilter && ticket.status !== statusFilter) return false
      if (!needle) return true
      return [ticket.reference, ticket.full_name, ticket.email ?? ''].some((value) => value.toLowerCase().includes(needle))
    })
  }, [tickets, query, typeFilter, statusFilter])

  async function updateStatus(ticket: Ticket, status: TicketStatus) {
    setError('')
    const { error: updateError } = await supabase.from('support_tickets').update({ status }).eq('id', ticket.id)
    if (updateError) {
      setError('Aggiornamento stato non riuscito.')
      return
    }
    setTickets((current) => current.map((item) => item.id === ticket.id ? { ...item, status } : item))
  }

  async function saveNotes(ticket: Ticket) {
    setSavingId(ticket.id)
    setError('')
    const admin_notes = notes[ticket.id] ?? ''
    const { error: updateError } = await supabase.from('support_tickets').update({ admin_notes }).eq('id', ticket.id)
    setSavingId(null)
    if (updateError) {
      setError('Salvataggio note non riuscito.')
      return
    }
    setTickets((current) => current.map((item) => item.id === ticket.id ? { ...item, admin_notes } : item))
  }

  return <section>
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h2 className="font-serif text-[26px] font-medium text-ink">Support Tickets</h2>
        <p className="mt-0.5 text-[13px] text-ink-muted">Ultime 200 richieste di assistenza</p>
      </div>
      <button onClick={() => void loadTickets()} className="inline-flex h-10 items-center rounded-lg border border-line-strong bg-white px-3.5 text-[14px] font-medium text-ink hover:border-brand hover:text-brand">Aggiorna</button>
    </div>
    <div className="mb-4 grid gap-3 sm:grid-cols-3">
      <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-soft">Cerca
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Riferimento, nome o email" className="h-10 rounded-lg border border-line-strong bg-white px-3 text-base font-normal text-ink outline-none focus:border-brand md:text-sm" />
      </label>
      <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-soft">Tipo
        <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} className="h-10 rounded-lg border border-line-strong bg-white px-3 text-base font-normal text-ink outline-none focus:border-brand md:text-sm">
          <option value="">Tutti</option>
          {REQUEST_TYPES.map((type) => <option key={type} value={type}>{REQUEST_TYPE_LABELS[type]}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-soft">Stato
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-10 rounded-lg border border-line-strong bg-white px-3 text-base font-normal text-ink outline-none focus:border-brand md:text-sm">
          <option value="">Tutti</option>
          {TICKET_STATUSES.map((status) => <option key={status} value={status}>{TICKET_STATUS_LABELS[status]}</option>)}
        </select>
      </label>
    </div>
    {error && <p role="alert" className="mb-4 rounded-lg bg-[#fbeee9] px-4 py-3 text-[14px] text-danger">{error}</p>}
    {loading ? <p className="text-[14px] text-ink-muted">Caricamento…</p> : visible.length ? <div className="grid gap-3">{visible.map((ticket) => <article key={ticket.id} className="rounded-xl border border-line bg-[#fffefa] p-4 md:p-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <button type="button" onClick={() => setOpenId(openId === ticket.id ? null : ticket.id)} className="text-left">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-medium">{ticket.reference}</h3>
            <span className="text-[12px] text-ink-muted">{new Date(ticket.created_at).toLocaleString('it-IT')}</span>
          </div>
          <p className="mt-1 text-sm">{ticket.full_name} · {ticket.subject}</p>
          <p className="mt-1 text-[13px] text-ink-muted">{REQUEST_TYPE_LABELS[ticket.request_type]} · {ticket.email || '—'} · WhatsApp {ticket.whatsapp || '—'}</p>
        </button>
        <select aria-label={`Stato ${ticket.reference}`} value={ticket.status} onChange={(event) => void updateStatus(ticket, event.target.value as TicketStatus)} className="h-10 rounded-lg border border-line-strong bg-white px-3 text-[14px] text-ink outline-none focus:border-brand">
          {TICKET_STATUSES.map((status) => <option key={status} value={status}>{TICKET_STATUS_LABELS[status]}</option>)}
        </select>
      </div>
      {openId === ticket.id && <div className="mt-4 border-t border-line pt-4 text-[14px]">
        <p className="whitespace-pre-wrap text-ink">{ticket.message}</p>
        {ticket.order_number && <p className="mt-3 text-xs text-ink-muted">Ordine: {ticket.order_number}</p>}
        {ticket.product_name && <p className="mt-2 text-xs text-ink-muted">Prodotto: {ticket.product_name}{ticket.brand ? ` · ${ticket.brand}` : ''}{ticket.preferred_size ? ` · ${ticket.preferred_size}` : ''}</p>}
        <label className="mt-4 flex flex-col gap-1.5 text-[13px] font-medium text-ink-soft">Note interne
          <textarea value={notes[ticket.id] ?? ''} onChange={(event) => setNotes((current) => ({ ...current, [ticket.id]: event.target.value }))} rows={3} className="rounded-lg border border-line-strong bg-white px-3 py-2.5 text-base font-normal text-ink outline-none focus:border-brand md:text-sm" />
        </label>
        <button disabled={savingId === ticket.id} onClick={() => void saveNotes(ticket)} className="mt-3 inline-flex h-10 items-center rounded-lg bg-brand px-4 text-[14px] font-medium text-white hover:bg-brand-strong disabled:opacity-50">{savingId === ticket.id ? 'Salvataggio…' : 'Salva note'}</button>
      </div>}
    </article>)}</div> : <p className="rounded-xl border border-dashed border-line-strong bg-[#fffefa] px-5 py-14 text-center text-[14px] text-ink-muted">Nessun ticket corrisponde alla ricerca.</p>}
  </section>
}
