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

  return <main className="grid min-h-screen place-items-center bg-[#f8f7f2] px-5 text-[#242820]"><section className="w-full max-w-[440px] border border-[#e5e3d9] bg-[#fffefa] p-7 sm:p-9"><Link href="/admin" className="text-xs text-[#55715e]">← Torna all’accesso</Link><p className="mt-8 text-[10px] uppercase tracking-[.17em] text-[#738071]">Mercato Verde · configurazione iniziale</p><h1 className="mt-2 font-serif text-3xl text-[#253e30]">Accesso del titolare</h1><p className="mt-3 text-sm leading-6 text-[#77796f]">Crea l’account del titolare usando l’indirizzo autorizzato. Dovrai confermarlo dalla tua email prima di accedere agli ordini e alle impostazioni.</p>
    {session ? <div className="mt-7"><p className="border border-[#d8dfd6] bg-[#f6f8f3] p-4 text-sm leading-6 text-[#425b47]">{confirmed ? 'Email confermata.' : 'Sessione account rilevata.'} Attiva ora i permessi amministratore per questo account.</p>{error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}<button onClick={activateAdmin} disabled={busy || session.user.email?.toLowerCase() !== OWNER_EMAIL} className="mt-5 w-full bg-[#214635] px-4 py-3 text-sm font-medium text-white disabled:opacity-50">{busy ? 'Verifica account…' : 'Attiva accesso amministratore'}</button></div> : <form onSubmit={register} className="mt-7"><label className="flex flex-col gap-2 text-xs text-[#5e6258]">Email autorizzata<input type="email" readOnly value={OWNER_EMAIL} className="h-11 border border-[#d9d9cf] bg-[#f8f7f2] px-3 text-sm text-[#55594f]"/></label><label className="mt-4 flex flex-col gap-2 text-xs text-[#5e6258]">Crea password (almeno 12 caratteri)<input required minLength={12} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="h-11 border border-[#d9d9cf] bg-white px-3 text-sm outline-none focus:border-[#55715e]"/></label><label className="mt-4 flex flex-col gap-2 text-xs text-[#5e6258]">Conferma password<input required minLength={12} type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="h-11 border border-[#d9d9cf] bg-white px-3 text-sm outline-none focus:border-[#55715e]"/></label>{error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}{notice && <p role="status" className="mt-4 border border-[#d8dfd6] bg-[#f6f8f3] p-3 text-sm leading-6 text-[#425b47]">{notice}</p>}<button disabled={busy} className="mt-6 w-full bg-[#214635] px-4 py-3 text-sm font-medium text-white disabled:opacity-50">{busy ? 'Invio…' : 'Crea account e invia conferma'}</button></form>}
  </section></main>
}
