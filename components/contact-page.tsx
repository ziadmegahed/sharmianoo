'use client'

import { SiteFooter, SiteHeader } from '@/components/site-chrome'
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

const inputClass = 'h-12 rounded-lg border border-line-strong bg-white px-3 text-base font-normal text-ink outline-none transition-colors focus:border-brand aria-[invalid=true]:border-danger md:h-11 md:text-sm'
const textareaClass = 'rounded-lg border border-line-strong bg-white px-3 py-2.5 text-base font-normal text-ink outline-none transition-colors focus:border-brand md:text-sm'
const labelClass = 'flex flex-col gap-1.5 text-[13px] font-medium text-ink-soft'
const errorClass = 'text-[12px] font-normal text-danger'
const primaryButtonClass = 'h-12 rounded-lg bg-brand px-5 text-[15px] font-medium text-white transition-colors hover:bg-brand-strong disabled:opacity-50'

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

  const changeLanguage = (nextLanguage: WebsiteLanguage) => {
    setLanguage(nextLanguage)
    window.localStorage.setItem(WEBSITE_LANGUAGE_STORAGE_KEY, nextLanguage)
  }

  return <main lang={language} className="min-h-screen bg-[#fffefa] text-ink">
    <SiteHeader language={language} onLanguageChange={changeLanguage} active="contact" />

    <div className="mx-auto max-w-[1080px] px-4 py-10 sm:px-5 md:px-8 md:py-16">
      <div className="max-w-[620px]">
        <p className="text-[12px] font-medium uppercase tracking-[.14em] text-brand">{t.assistance}</p>
        <h1 className="mt-3 font-serif text-[34px] font-medium leading-tight tracking-[-.01em] text-ink md:text-[42px]">{t.title}</h1>
        <p className="mt-4 text-[16px] leading-7 text-ink-soft">{t.description}</p>
      </div>

      <div className="mt-10 grid items-start gap-6 lg:grid-cols-[1fr_340px]">
        <section className="rounded-2xl border border-line bg-white p-5 sm:p-8">
          <h2 className="font-serif text-[24px] font-medium text-ink">{t.ticketTitle}</h2>
          <p className="mt-2 text-[14px] leading-6 text-ink-muted">{t.ticketDescription}</p>
          <TicketForm language={language} />
        </section>

        <div className="grid gap-6">
          <section className="rounded-2xl bg-paper p-5 sm:p-7">
            <h2 className="font-serif text-[22px] font-medium text-ink">{t.directTitle}</h2>
            <p className="mt-2 text-[14px] leading-6 text-ink-muted">{t.directDescription}</p>
            <div className="mt-5 grid gap-3">
              <a href={supportWhatsAppUrl()} target="_blank" rel="noreferrer" className="flex flex-col rounded-xl border border-line bg-white px-4 py-3.5 transition-colors hover:border-brand">
                <span className="text-[11px] font-medium uppercase tracking-[.12em] text-ink-muted">WhatsApp</span>
                <span className="mt-1 text-[15px] font-medium text-brand">{supportWhatsAppLabel()}</span>
              </a>
              <a href={supportMailto(language === 'it' ? 'Assistenza Sharmianoo' : 'Sharmianoo Support')} className="flex flex-col rounded-xl border border-line bg-white px-4 py-3.5 transition-colors hover:border-brand">
                <span className="text-[11px] font-medium uppercase tracking-[.12em] text-ink-muted">Email</span>
                <span className="mt-1 break-all text-[15px] font-medium text-brand">{supportEmail()}</span>
              </a>
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-white p-5 sm:p-7">
            <h2 className="font-serif text-[22px] font-medium text-ink">{t.suggestionTitle}</h2>
            <p className="mt-2 text-[14px] leading-6 text-ink-muted">{t.suggestionDescription}</p>
            <SuggestionForm language={language} />
          </section>
        </div>
      </div>
    </div>

    <SiteFooter language={language} />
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
    <label className={labelClass}>{t.ticket.requestType}
      <select value={requestType} onChange={(event) => setRequestType(event.target.value as RequestType | '')} required className={inputClass}>
        <option value="">{t.ticket.chooseRequestType}</option>
        {REQUEST_TYPES.map((type) => <option key={type} value={type}>{requestTypeLabels[language][type]}</option>)}
      </select>
      {fields.requestType && <span className={errorClass}>{fields.requestType}</span>}
    </label>
    <Field label={t.ticket.orderNumber} name="orderNumber" error={fields.orderNumber} />
    <Field label={t.ticket.subject} name="subject" required error={fields.subject} />
    <label className={labelClass}>{t.ticket.message}
      <textarea name="message" required rows={5} className={textareaClass} />
      {fields.message && <span className={errorClass}>{fields.message}</span>}
    </label>
    {error && <p role="alert" className="rounded-lg bg-[#fbeee9] px-4 py-3 text-[14px] text-danger">{error}</p>}
    <button disabled={submitting} className={primaryButtonClass}>{submitting ? t.ticket.submitting : t.ticket.submit}</button>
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
    <label className={labelClass}>{t.suggestion.description}
      <textarea name="productDescription" rows={3} className={textareaClass} />
    </label>
    <Field label={t.suggestion.preferredSize} name="preferredSize" />
    <Field label={t.suggestion.fullName} name="fullName" autoComplete="name" required error={fields.fullName} />
    <Field label={t.suggestion.contact} name="contact" autoComplete="tel" required error={fields.contact} />
    {error && <p role="alert" className="rounded-lg bg-[#fbeee9] px-4 py-3 text-[14px] text-danger">{error}</p>}
    <button disabled={submitting} className={primaryButtonClass}>{submitting ? t.suggestion.submitting : t.suggestion.submit}</button>
  </form>
}

function SuccessNotice({ language, reference, whatsappUrl, saved, notificationSent, onReset }: { language: WebsiteLanguage; reference: string; whatsappUrl: string; saved: boolean; notificationSent: boolean; onReset: () => void }) {
  const t = copy[language].success
  return <div className="mt-6 rounded-xl bg-sage px-4 py-5" role="status">
    <p className="text-[15px] text-ink">{saved ? t.saved : t.prepared} {t.reference} <strong>{reference}</strong>.</p>
    <p className="mt-2 text-[14px] leading-6 text-ink-soft">{t.handoff}</p>
    {saved && !notificationSent && <p className="mt-3 text-[14px] text-danger">{t.emailFailure}</p>}
    <div className="mt-4 flex flex-wrap gap-3">
      <a href={whatsappUrl} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center rounded-lg bg-brand px-4 text-[14px] font-medium text-white hover:bg-brand-strong">{t.openWhatsApp}</a>
      <button type="button" onClick={onReset} className="inline-flex h-11 items-center rounded-lg border border-line-strong bg-white px-4 text-[14px] font-medium text-ink hover:border-brand">{t.newRequest}</button>
    </div>
  </div>
}

function Field({ label, name, type = 'text', required = false, autoComplete, error }: { label: string; name: string; type?: string; required?: boolean; autoComplete?: string; error?: string }) {
  return <label className={labelClass}>{label}
    <input name={name} type={type} required={required} autoComplete={autoComplete} aria-invalid={Boolean(error)} className={inputClass} />
    {error && <span className={errorClass}>{error}</span>}
  </label>
}

function Honeypot({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <div className="absolute left-[-9999px] h-px w-px overflow-hidden" aria-hidden="true">
    <label>{label}<input tabIndex={-1} autoComplete="off" value={value} onChange={(event) => onChange(event.target.value)} /></label>
  </div>
}
