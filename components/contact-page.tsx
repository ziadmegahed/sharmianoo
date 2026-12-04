'use client'

import Image from 'next/image'
import Link from 'next/link'
import { FormEvent, useEffect, useState } from 'react'
import { supportEmail, supportMailto, supportWhatsAppLabel, supportWhatsAppUrl } from '@/lib/support-contact'
import { REQUEST_TYPES, REQUEST_TYPE_LABELS, type RequestType } from '@/lib/support-tickets'
import { isWebsiteLanguage, WEBSITE_LANGUAGE_STORAGE_KEY, type WebsiteLanguage } from '@/lib/website-language'

type FieldErrors = Record<string, string>
type TicketValidationCopy = {
  fullName: string
  email: string
  whatsapp: string
  requestType: string
  subject: string
  message: string
}
type SuggestionValidationCopy = {
  productName: string
  fullName: string
  contact: string
}

type ContactCopy = {
  website: string
  delivery: string
  navigation: string
  home: string
  shop: string
  categories: string
  contact: string
  assistance: string
  title: string
  description: string
  ticketTitle: string
  ticketDescription: string
  directTitle: string
  directDescription: string
  suggestionTitle: string
  suggestionDescription: string
  invalidFields: string
  sendFailure: string
  connectionFailure: string
  ticket: {
    fullName: string
    email: string
    whatsapp: string
    requestType: string
    chooseRequestType: string
    orderNumber: string
    subject: string
    message: string
    submit: string
    submitting: string
    validation: TicketValidationCopy
  }
  suggestion: {
    productName: string
    brand: string
    description: string
    preferredSize: string
    fullName: string
    contact: string
    submit: string
    submitting: string
    validation: SuggestionValidationCopy
  }
  success: {
    saved: string
    prepared: string
    reference: string
    handoff: string
    emailFailure: string
    openWhatsApp: string
    newRequest: string
  }
}

const inputClass = 'h-11 border border-[#d9d9cf] bg-white px-3 text-sm text-[#30342d] outline-none focus:border-[#55715e]'

const copy: Record<WebsiteLanguage, ContactCopy> = {
  it: {
    website: 'Sito web',
    delivery: 'Consegna a Sharm El Sheikh',
    navigation: 'Navigazione principale',
    home: 'Home',
    shop: 'Shop',
    categories: 'Categorie',
    contact: 'Contatti',
    assistance: 'Assistenza',
    title: 'Come possiamo aiutarti?',
    description: 'Hai un problema con il tuo ordine, vuoi suggerire un nuovo prodotto o hai bisogno di informazioni? Siamo qui per aiutarti.',
    ticketTitle: 'Invia una richiesta',
    ticketDescription: 'Ti risponderemo usando i recapiti che inserisci. Dopo l’invio si apre WhatsApp, così il messaggio parte dal tuo numero.',
    directTitle: 'Contattaci direttamente',
    directDescription: 'Scegli il canale che preferisci.',
    suggestionTitle: 'Suggerisci un prodotto',
    suggestionDescription: 'Se non trovi un prodotto nel negozio, dicci cosa cerchi.',
    invalidFields: 'Controlla i campi evidenziati.',
    sendFailure: 'Non è stato possibile inviare la richiesta. Riprova tra poco.',
    connectionFailure: 'Non è stato possibile inviare la richiesta. Controlla la connessione e riprova.',
    ticket: {
      fullName: 'Nome completo',
      email: 'Indirizzo email',
      whatsapp: 'Numero WhatsApp',
      requestType: 'Tipo di richiesta',
      chooseRequestType: 'Seleziona',
      orderNumber: 'Numero ordine (facoltativo)',
      subject: 'Oggetto',
      message: 'Descrizione del problema',
      submit: 'Invia richiesta',
      submitting: 'Invio in corso…',
      validation: {
        fullName: 'Inserisci il nome completo.',
        email: 'Inserisci un indirizzo email valido.',
        whatsapp: 'Inserisci un numero WhatsApp valido.',
        requestType: 'Seleziona il tipo di richiesta.',
        subject: 'Inserisci un oggetto.',
        message: 'Descrivi la richiesta in almeno 10 caratteri.',
      },
    },
    suggestion: {
      productName: 'Nome del prodotto',
      brand: 'Marca (facoltativo)',
      description: 'Descrizione (facoltativo)',
      preferredSize: 'Formato o gusto preferito (facoltativo)',
      fullName: 'Il tuo nome',
      contact: 'WhatsApp o email',
      submit: 'Invia suggerimento',
      submitting: 'Invio in corso…',
      validation: {
        productName: 'Inserisci il nome del prodotto.',
        fullName: 'Inserisci il tuo nome.',
        contact: 'Inserisci un numero WhatsApp o un’email valida.',
      },
    },
    success: {
      saved: 'Richiesta registrata.',
      prepared: 'Richiesta preparata.',
      reference: 'Il tuo numero di riferimento è',
      handoff: 'Si è aperta una conversazione WhatsApp con il testo della richiesta. Invia il messaggio dal tuo numero per recapitarcelo.',
      emailFailure: 'La richiesta è stata registrata, ma non è stato possibile inviare la notifica email.',
      openWhatsApp: 'Apri WhatsApp',
      newRequest: 'Nuova richiesta',
    },
  },
  en: {
    website: 'Website',
    delivery: 'Delivery across Sharm El Sheikh',
    navigation: 'Main navigation',
    home: 'Home',
    shop: 'Shop',
    categories: 'Categories',
    contact: 'Contact',
    assistance: 'Support',
    title: 'How can we help?',
    description: 'Having a problem with your order, want to suggest a product, or need information? We’re here to help.',
    ticketTitle: 'Send us a message',
    ticketDescription: 'We’ll reply using the contact details you provide. After submitting, WhatsApp will open so you can send the message from your number.',
    directTitle: 'Contact us directly',
    directDescription: 'Choose your preferred contact method.',
    suggestionTitle: 'Suggest a product',
    suggestionDescription: 'Can’t find a product in the shop? Tell us what you’re looking for.',
    invalidFields: 'Please check the highlighted fields.',
    sendFailure: 'We couldn’t send your request. Please try again shortly.',
    connectionFailure: 'We couldn’t send your request. Check your connection and try again.',
    ticket: {
      fullName: 'Full name',
      email: 'Email address',
      whatsapp: 'WhatsApp number',
      requestType: 'Request type',
      chooseRequestType: 'Select a request type',
      orderNumber: 'Order number (optional)',
      subject: 'Subject',
      message: 'Describe the issue',
      submit: 'Send request',
      submitting: 'Sending…',
      validation: {
        fullName: 'Enter your full name.',
        email: 'Enter a valid email address.',
        whatsapp: 'Enter a valid WhatsApp number.',
        requestType: 'Select a request type.',
        subject: 'Enter a subject.',
        message: 'Describe your request in at least 10 characters.',
      },
    },
    suggestion: {
      productName: 'Product name',
      brand: 'Brand (optional)',
      description: 'Description (optional)',
      preferredSize: 'Preferred size or flavor (optional)',
      fullName: 'Your name',
      contact: 'WhatsApp or email',
      submit: 'Send suggestion',
      submitting: 'Sending…',
      validation: {
        productName: 'Enter the product name.',
        fullName: 'Enter your name.',
        contact: 'Enter a valid WhatsApp number or email address.',
      },
    },
    success: {
      saved: 'Request received.',
      prepared: 'Request prepared.',
      reference: 'Your reference number is',
      handoff: 'A WhatsApp conversation opened with your request. Send the message from your number so we can receive it.',
      emailFailure: 'Your request was saved, but we couldn’t send the email notification.',
      openWhatsApp: 'Open WhatsApp',
      newRequest: 'New request',
    },
  },
}

const requestTypeLabels: Record<WebsiteLanguage, Record<RequestType, string>> = {
  it: REQUEST_TYPE_LABELS,
  en: {
    order_problem: 'Order issue',
    new_product: 'Request a new product',
    product_issue: 'Product issue',
    delivery_issue: 'Delivery issue',
    payment: 'Payment',
    other: 'Other',
  },
}

const englishServerMessages: Record<string, string> = {
  'Richiesta non valida.': 'Invalid request.',
  'Attendi un momento e riprova.': 'Please wait a moment and try again.',
  'Controlla i campi evidenziati.': 'Please check the highlighted fields.',
  'Non è stato possibile inviare la richiesta. Riprova tra poco.': 'We couldn’t send your request. Please try again shortly.',
  'Troppe richieste. Riprova tra qualche minuto.': 'Too many requests. Please try again in a few minutes.',
  'Inserisci il nome completo.': 'Enter your full name.',
  'Inserisci un indirizzo email valido.': 'Enter a valid email address.',
  'Inserisci un numero WhatsApp valido.': 'Enter a valid WhatsApp number.',
  'Seleziona il tipo di richiesta.': 'Select a request type.',
  'Inserisci un oggetto.': 'Enter a subject.',
  'Descrivi la richiesta in almeno 10 caratteri.': 'Describe your request in at least 10 characters.',
  'Inserisci il nome del prodotto.': 'Enter the product name.',
  'Inserisci il tuo nome.': 'Enter your name.',
  'Inserisci un numero WhatsApp o un’email valida.': 'Enter a valid WhatsApp number or email address.',
}

function localizeServerMessage(message: unknown, language: WebsiteLanguage, fallback: string) {
  if (typeof message !== 'string') return fallback
  return language === 'en' ? englishServerMessages[message] ?? message : message
}

function localizeServerFields(value: unknown, language: WebsiteLanguage): FieldErrors {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {}
  const fields: FieldErrors = {}
  for (const [key, message] of Object.entries(value)) {
    if (typeof message === 'string') fields[key] = localizeServerMessage(message, language, message)
  }
  return fields
}

export function ContactPage() {
  const [language, setLanguage] = useState<WebsiteLanguage>('it')
  const t = copy[language]

  useEffect(() => {
    const storedLanguage = window.localStorage.getItem(WEBSITE_LANGUAGE_STORAGE_KEY)
    if (isWebsiteLanguage(storedLanguage)) setLanguage(storedLanguage)
  }, [])

  return <main lang={language} className="min-h-screen bg-[#fffefa] text-[#20241f]">
    <div className="bg-[#214635] px-4 py-2 text-center text-xs tracking-wide text-white">{t.delivery}</div>
    <header className="border-b border-[#e8e6dd] bg-[#fffefa]">
      <div className="mx-auto flex h-[76px] max-w-[1240px] items-center justify-between px-5 lg:px-8">
        <Link href="/" aria-label="Sharmianoo home" className="flex items-center gap-3">
          <Image src="/SHARMIANOO.png" alt="" width={64} height={64} priority className="size-14 shrink-0 object-contain"/>
          <span><span className="block font-serif text-[21px] font-semibold leading-none tracking-[-.04em]">Sharmianoo</span><span className="mt-1 block text-[9px] uppercase tracking-[.22em] text-[#77796f]">Sharm El Sheikh</span></span>
        </Link>
        <nav className="hidden items-center gap-8 text-[13px] text-[#44483f] md:flex" aria-label={t.navigation}>
          <Link className="hover:text-[#214635]" href="/">{t.home}</Link>
          <Link className="hover:text-[#214635]" href="/#shop">{t.shop}</Link>
          <Link className="hover:text-[#214635]" href="/#categories">{t.categories}</Link>
          <Link className="text-[#214635]" href="/contact">{t.contact}</Link>
        </nav>
      </div>
      <nav className="flex items-center justify-center gap-7 border-t border-[#eeeae0] py-3 text-[12px] text-[#565a50] md:hidden" aria-label={t.navigation}>
        <Link href="/">{t.home}</Link>
        <Link href="/#shop">{t.shop}</Link>
        <Link href="/#categories">{t.categories}</Link>
        <Link className="text-[#214635]" href="/contact">{t.contact}</Link>
      </nav>
    </header>

    <div className="mx-auto max-w-[760px] px-5 py-12 md:px-8 md:py-16">
      <p className="text-[11px] font-medium uppercase tracking-[.15em] text-[#55715e]">{t.assistance}</p>
      <h1 className="mt-3 font-serif text-4xl text-[#253e30] md:text-5xl">{t.title}</h1>
      <p className="mt-4 max-w-[560px] text-sm leading-7 text-[#5e6258]">{t.description}</p>

      <section className="mt-12 border border-[#e5e3d9] bg-[#fffefa] p-5 sm:p-7">
        <h2 className="font-serif text-2xl text-[#253e30]">{t.ticketTitle}</h2>
        <p className="mt-2 text-sm leading-6 text-[#77796f]">{t.ticketDescription}</p>
        <TicketForm language={language} />
      </section>

      <section className="mt-8 border border-[#e5e3d9] p-5 sm:p-7">
        <h2 className="font-serif text-2xl text-[#253e30]">{t.directTitle}</h2>
        <p className="mt-2 text-sm leading-6 text-[#77796f]">{t.directDescription}</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <a href={supportWhatsAppUrl()} target="_blank" rel="noreferrer" className="flex flex-col border border-[#d9d9cf] bg-[#f8f7f2] px-4 py-4 text-sm hover:border-[#78907e]">
            <span className="text-xs uppercase tracking-[.12em] text-[#738071]">WhatsApp</span>
            <span className="mt-2 font-medium text-[#214635]">{supportWhatsAppLabel()}</span>
          </a>
          <a href={supportMailto(language === 'it' ? 'Assistenza Sharmianoo' : 'Sharmianoo Support')} className="flex flex-col border border-[#d9d9cf] bg-[#f8f7f2] px-4 py-4 text-sm hover:border-[#78907e]">
            <span className="text-xs uppercase tracking-[.12em] text-[#738071]">Email</span>
            <span className="mt-2 font-medium text-[#214635]">{supportEmail()}</span>
          </a>
        </div>
      </section>

      <section className="mt-8 border border-[#e5e3d9] p-5 sm:p-7">
        <h2 className="font-serif text-2xl text-[#253e30]">{t.suggestionTitle}</h2>
        <p className="mt-2 text-sm leading-6 text-[#77796f]">{t.suggestionDescription}</p>
        <SuggestionForm language={language} />
      </section>
    </div>
  </main>
}

function TicketForm({ language }: { language: WebsiteLanguage }) {
  const t = copy[language]
  const [startedAt] = useState(() => Date.now())
  const [website, setWebsite] = useState('')
  const [requestType, setRequestType] = useState<RequestType | ''>('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [fields, setFields] = useState<FieldErrors>({})
  const [success, setSuccess] = useState<{ reference: string; whatsappUrl: string; saved: boolean; notificationSent: boolean } | null>(null)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const payload = {
      kind: 'ticket',
      fullName: String(form.get('fullName') || ''),
      email: String(form.get('email') || ''),
      whatsapp: String(form.get('whatsapp') || ''),
      requestType,
      orderNumber: String(form.get('orderNumber') || ''),
      subject: String(form.get('subject') || ''),
      message: String(form.get('message') || ''),
      website,
      formStartedAt: startedAt,
    }
    const nextFields: FieldErrors = {}
    if (payload.fullName.trim().length < 2) nextFields.fullName = t.ticket.validation.fullName
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email.trim())) nextFields.email = t.ticket.validation.email
    if (payload.whatsapp.replace(/\D/g, '').length < 8) nextFields.whatsapp = t.ticket.validation.whatsapp
    if (!requestType) nextFields.requestType = t.ticket.validation.requestType
    if (payload.subject.trim().length < 3) nextFields.subject = t.ticket.validation.subject
    if (payload.message.trim().length < 10) nextFields.message = t.ticket.validation.message
    setFields(nextFields)
    if (Object.keys(nextFields).length) {
      setError(t.invalidFields)
      return
    }
    setSubmitting(true)
    setError('')
    try {
      const response = await fetch('/api/support/tickets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        setFields(localizeServerFields(data.fields, language))
        setError(localizeServerMessage(data.error, language, t.sendFailure))
        setSubmitting(false)
        return
      }
      setSuccess({ reference: data.reference, whatsappUrl: data.whatsappUrl, saved: data.saved !== false, notificationSent: data.notificationSent === true })
      window.open(data.whatsappUrl, '_blank', 'noopener,noreferrer')
    } catch {
      setError(t.connectionFailure)
    }
    setSubmitting(false)
  }

  if (success) return <SuccessNotice language={language} reference={success.reference} whatsappUrl={success.whatsappUrl} saved={success.saved} notificationSent={success.notificationSent} onReset={() => setSuccess(null)} />

  return <form onSubmit={onSubmit} noValidate className="mt-6 grid gap-4">
    <Honeypot label={t.website} value={website} onChange={setWebsite} />
    <Field label={t.ticket.fullName} name="fullName" autoComplete="name" required error={fields.fullName} />
    <Field label={t.ticket.email} name="email" type="email" autoComplete="email" required error={fields.email} />
    <Field label={t.ticket.whatsapp} name="whatsapp" type="tel" autoComplete="tel" required error={fields.whatsapp} />
    <label className="flex flex-col gap-1.5 text-xs text-[#5e6258]">{t.ticket.requestType}
      <select value={requestType} onChange={(event) => setRequestType(event.target.value as RequestType | '')} required className={inputClass}>
        <option value="">{t.ticket.chooseRequestType}</option>
        {REQUEST_TYPES.map((type) => <option key={type} value={type}>{requestTypeLabels[language][type]}</option>)}
      </select>
      {fields.requestType && <span className="text-red-700">{fields.requestType}</span>}
    </label>
    <Field label={t.ticket.orderNumber} name="orderNumber" error={fields.orderNumber} />
    <Field label={t.ticket.subject} name="subject" required error={fields.subject} />
    <label className="flex flex-col gap-1.5 text-xs text-[#5e6258]">{t.ticket.message}
      <textarea name="message" required rows={5} className="border border-[#d9d9cf] bg-white px-3 py-2 text-sm text-[#30342d] outline-none focus:border-[#55715e]" />
      {fields.message && <span className="text-red-700">{fields.message}</span>}
    </label>
    {error && <p role="alert" className="bg-[#fff4ef] px-4 py-3 text-sm text-[#943c2c]">{error}</p>}
    <button disabled={submitting} className="bg-[#214635] px-4 py-3 text-sm font-medium text-white hover:bg-[#173727] disabled:opacity-50">{submitting ? t.ticket.submitting : t.ticket.submit}</button>
  </form>
}

function SuggestionForm({ language }: { language: WebsiteLanguage }) {
  const t = copy[language]
  const [startedAt] = useState(() => Date.now())
  const [website, setWebsite] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [fields, setFields] = useState<FieldErrors>({})
  const [success, setSuccess] = useState<{ reference: string; whatsappUrl: string; saved: boolean; notificationSent: boolean } | null>(null)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const payload = {
      kind: 'suggestion',
      productName: String(form.get('productName') || ''),
      brand: String(form.get('brand') || ''),
      productDescription: String(form.get('productDescription') || ''),
      preferredSize: String(form.get('preferredSize') || ''),
      fullName: String(form.get('fullName') || ''),
      contact: String(form.get('contact') || ''),
      website,
      formStartedAt: startedAt,
    }
    const nextFields: FieldErrors = {}
    if (payload.productName.trim().length < 2) nextFields.productName = t.suggestion.validation.productName
    if (payload.fullName.trim().length < 2) nextFields.fullName = t.suggestion.validation.fullName
    const contact = payload.contact.trim()
    const validContact = contact.includes('@') ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) : contact.replace(/\D/g, '').length >= 8
    if (!validContact) nextFields.contact = t.suggestion.validation.contact
    setFields(nextFields)
    if (Object.keys(nextFields).length) {
      setError(t.invalidFields)
      return
    }
    setSubmitting(true)
    setError('')
    try {
      const response = await fetch('/api/support/tickets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        setFields(localizeServerFields(data.fields, language))
        setError(localizeServerMessage(data.error, language, t.sendFailure))
        setSubmitting(false)
        return
      }
      setSuccess({ reference: data.reference, whatsappUrl: data.whatsappUrl, saved: data.saved !== false, notificationSent: data.notificationSent === true })
      window.open(data.whatsappUrl, '_blank', 'noopener,noreferrer')
    } catch {
      setError(t.connectionFailure)
    }
    setSubmitting(false)
  }

  if (success) return <SuccessNotice language={language} reference={success.reference} whatsappUrl={success.whatsappUrl} saved={success.saved} notificationSent={success.notificationSent} onReset={() => setSuccess(null)} />

  return <form onSubmit={onSubmit} noValidate className="mt-6 grid gap-4">
    <Honeypot label={t.website} value={website} onChange={setWebsite} />
    <Field label={t.suggestion.productName} name="productName" required error={fields.productName} />
    <Field label={t.suggestion.brand} name="brand" />
    <label className="flex flex-col gap-1.5 text-xs text-[#5e6258]">{t.suggestion.description}
      <textarea name="productDescription" rows={3} className="border border-[#d9d9cf] bg-white px-3 py-2 text-sm outline-none focus:border-[#55715e]" />
    </label>
    <Field label={t.suggestion.preferredSize} name="preferredSize" />
    <Field label={t.suggestion.fullName} name="fullName" autoComplete="name" required error={fields.fullName} />
    <Field label={t.suggestion.contact} name="contact" autoComplete="tel" required error={fields.contact} />
    {error && <p role="alert" className="bg-[#fff4ef] px-4 py-3 text-sm text-[#943c2c]">{error}</p>}
    <button disabled={submitting} className="bg-[#214635] px-4 py-3 text-sm font-medium text-white hover:bg-[#173727] disabled:opacity-50">{submitting ? t.suggestion.submitting : t.suggestion.submit}</button>
  </form>
}

function SuccessNotice({ language, reference, whatsappUrl, saved, notificationSent, onReset }: { language: WebsiteLanguage; reference: string; whatsappUrl: string; saved: boolean; notificationSent: boolean; onReset: () => void }) {
  const t = copy[language].success
  return <div className="mt-6 border border-[#d7e3d8] bg-[#f4f8f4] px-4 py-5" role="status">
    <p className="text-sm text-[#253e30]">{saved ? t.saved : t.prepared} {t.reference} <strong>{reference}</strong>.</p>
    <p className="mt-2 text-sm leading-6 text-[#5e6258]">{t.handoff}</p>
    {saved && !notificationSent && <p className="mt-3 text-sm text-red-700">{t.emailFailure}</p>}
    <div className="mt-4 flex flex-wrap gap-3">
      <a href={whatsappUrl} target="_blank" rel="noreferrer" className="bg-[#214635] px-4 py-2.5 text-sm text-white">{t.openWhatsApp}</a>
      <button type="button" onClick={onReset} className="border border-[#d9d9cf] px-4 py-2.5 text-sm">{t.newRequest}</button>
    </div>
  </div>
}

function Field({ label, name, type = 'text', required = false, autoComplete, error }: { label: string; name: string; type?: string; required?: boolean; autoComplete?: string; error?: string }) {
  return <label className="flex flex-col gap-1.5 text-xs text-[#5e6258]">{label}
    <input name={name} type={type} required={required} autoComplete={autoComplete} aria-invalid={Boolean(error)} className={inputClass} />
    {error && <span className="text-red-700">{error}</span>}
  </label>
}

function Honeypot({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <div className="absolute left-[-9999px] h-px w-px overflow-hidden" aria-hidden="true">
    <label>{label}<input tabIndex={-1} autoComplete="off" value={value} onChange={(event) => onChange(event.target.value)} /></label>
  </div>
}
