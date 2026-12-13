'use client'

import { FormEvent, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import type { Session } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'

const OWNER_EMAIL = 'ziadmegahed074@gmail.com'

export function AdminSetup() {
  const supabase = createClient()
  const searchParams = useSearchParams()
  const [session, setSession] = useState<Session | null>(null)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [emailConfirmed, setEmailConfirmed] = useState(false)
  const processedCode = useRef<string | null>(null)
  const code = searchParams.get('code')

  useEffect(() => {
    let active = true

    async function restoreSession() {
      if (code) {
        if (processedCode.current === code) return
        processedCode.current = code
        setBusy(true)
        const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)
        if (!active) return
        const callbackUrl = new URL(window.location.href)
        callbackUrl.searchParams.delete('code')
        callbackUrl.searchParams.delete('type')
        if (exchangeError) {
          setError('Il link di conferma non è valido o è scaduto. Richiedi una nuova email di conferma.')
          callbackUrl.searchParams.delete('confirmed')
        } else {
          setSession(data.session)
          setEmailConfirmed(true)
          callbackUrl.searchParams.set('confirmed', '1')
        }
        window.history.replaceState(null, '', `${callbackUrl.pathname}${callbackUrl.search}${callbackUrl.hash}`)
        setBusy(false)
        return
      }

      const { data } = await supabase.auth.getSession()
      if (active) setSession(data.session)
    }

    void restoreSession()
    return () => { active = false }
  }, [supabase, code])

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice('')
    setError('')
    if (password.length < 12) { setError('Scegli una password di almeno 12 caratteri.'); return }
    if (password !== confirmPassword) { setError('Le password non coincidono.'); return }

    setBusy(true)
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: OWNER_EMAIL,
      password,
      options: { emailRedirectTo: `${window.location.origin}/admin/setup` },
    })
    setBusy(false)
    if (signUpError || !data.user) {
      setError('Registrazione non completata. Riprova tra qualche minuto o accedi se hai già un account.')
      return
    }
    setNotice('Controlla la posta di ziadmegahed074@gmail.com e conferma il tuo indirizzo. Poi torna qui per attivare l’accesso amministratore.')
    if (data.session) setSession(data.session)
  }

  async function activateAdmin() {
    if (!session) return
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/admin/claim', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: 'no-store',
      })
      if (!response.ok) throw new Error('Claim not allowed')
      await supabase.auth.refreshSession()
      window.location.replace('/admin')
    } catch {
      setError('Non è stato possibile verificare l’account. Conferma prima l’indirizzo email e riprova.')
      setBusy(false)
    }
  }

  const confirmed = emailConfirmed || searchParams.get('confirmed') === '1'

  return <main className="grid min-h-screen place-items-center bg-paper px-4 py-10 text-ink"><section className="w-full max-w-[440px] rounded-2xl border border-line bg-[#fffefa] p-7 shadow-sm sm:p-9"><Link href="/admin" className="text-[13px] text-ink-muted hover:text-brand">← Torna all’accesso</Link><p className="mt-8 text-[11px] uppercase tracking-[.16em] text-ink-muted">Sharmianoo · configurazione iniziale</p><h1 className="mt-2 font-serif text-[30px] font-medium text-ink">Accesso del titolare</h1><p className="mt-3 text-[14px] leading-6 text-ink-muted">Crea l’account del titolare usando l’indirizzo autorizzato. Dovrai confermarlo dalla tua email prima di accedere agli ordini e alle impostazioni.</p>
    {session ? <div className="mt-7"><p className="rounded-lg bg-sage p-4 text-[14px] leading-6 text-brand">{confirmed ? 'Email confermata.' : 'Sessione account rilevata.'} Attiva ora i permessi amministratore per questo account.</p>{error && <p role="alert" className="mt-4 text-[14px] text-danger">{error}</p>}<button onClick={activateAdmin} disabled={busy || session.user.email?.toLowerCase() !== OWNER_EMAIL} className="mt-5 w-full h-12 rounded-lg bg-brand px-4 text-[15px] font-medium text-white hover:bg-brand-strong disabled:opacity-50">{busy ? 'Verifica account…' : 'Attiva accesso amministratore'}</button></div> : <form onSubmit={register} className="mt-7"><label className="flex flex-col gap-1.5 text-[13px] font-medium text-ink-soft">Email autorizzata<input type="email" readOnly value={OWNER_EMAIL} className="h-11 rounded-lg border border-line bg-paper px-3 text-base font-normal text-ink-soft md:text-sm"/></label><label className="mt-4 flex flex-col gap-1.5 text-[13px] font-medium text-ink-soft">Crea password (almeno 12 caratteri)<input required minLength={12} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="h-11 rounded-lg border border-line-strong bg-white px-3 text-base font-normal text-ink outline-none focus:border-brand md:text-sm"/></label><label className="mt-4 flex flex-col gap-1.5 text-[13px] font-medium text-ink-soft">Conferma password<input required minLength={12} type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="h-11 rounded-lg border border-line-strong bg-white px-3 text-base font-normal text-ink outline-none focus:border-brand md:text-sm"/></label>{error && <p role="alert" className="mt-4 text-[14px] text-danger">{error}</p>}{notice && <p role="status" className="mt-4 rounded-lg bg-sage p-3 text-[14px] leading-6 text-brand">{notice}</p>}<button disabled={busy} className="mt-6 w-full h-12 rounded-lg bg-brand px-4 text-[15px] font-medium text-white hover:bg-brand-strong disabled:opacity-50">{busy ? 'Invio…' : 'Crea account e invia conferma'}</button></form>}
  </section></main>
}
