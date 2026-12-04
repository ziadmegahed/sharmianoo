/**
 * Public support contacts for WhatsApp and email links.
 * Override without code changes:
 * - NEXT_PUBLIC_SUPPORT_WHATSAPP: digits only, country code included (example: 201142232324)
 * - NEXT_PUBLIC_SUPPORT_EMAIL: support inbox
 * Defaults match the contacts already published on the storefront.
 */

const FALLBACK_WHATSAPP = '201142232324'
const FALLBACK_EMAIL = 'sharmianoo@gmail.com'

function digits(value: string | undefined) {
  return (value ?? '').replace(/\D/g, '')
}

export function supportWhatsAppDigits() {
  return digits(process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP) || FALLBACK_WHATSAPP
}

export function supportEmail() {
  const email = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() ?? ''
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return email
  return FALLBACK_EMAIL
}

export function supportWhatsAppLabel() {
  return `+${supportWhatsAppDigits()}`
}

export function supportWhatsAppUrl(text?: string) {
  const base = `https://wa.me/${supportWhatsAppDigits()}`
  if (!text) return base
  return `${base}?text=${encodeURIComponent(text)}`
}

export function supportMailto(subject?: string, body?: string) {
  const params = new URLSearchParams()
  if (subject) params.set('subject', subject)
  if (body) params.set('body', body)
  const query = params.toString()
  return query ? `mailto:${supportEmail()}?${query}` : `mailto:${supportEmail()}`
}
