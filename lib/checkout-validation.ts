// Shared checkout validation: used by the checkout form (live + on submit)
// and by POST /api/orders, so client and server always apply the same rules.
import { isEmail } from '@/lib/support-tickets'
import type { WebsiteLanguage } from '@/lib/website-language'

export const CHECKOUT_FIELDS = ['customerName', 'whatsapp', 'phone', 'customerEmail', 'accommodation', 'roomNumber', 'deliveryAddress', 'deliveryInstructions'] as const
export type CheckoutField = (typeof CHECKOUT_FIELDS)[number]

export const CHECKOUT_LIMITS = {
  nameMin: 2,
  nameMax: 120,
  emailMax: 160,
  phoneMax: 32,
  phoneDigitsMin: 8,
  phoneDigitsMax: 15, // E.164 maximum
  accommodationMin: 2,
  accommodationMax: 160,
  roomMax: 40,
  addressMin: 8,
  addressMax: 240,
  instructionsMax: 1000,
} as const

export const CHECKOUT_ERROR_CODES = [
  'name_required', 'name_short', 'name_long', 'name_invalid',
  'email_invalid', 'email_long',
  'whatsapp_required', 'whatsapp_chars', 'whatsapp_length',
  'phone_chars', 'phone_length',
  'accommodation_required', 'accommodation_short', 'accommodation_long',
  'room_invalid', 'room_long',
  'address_required', 'address_short', 'address_long',
  'instructions_long',
] as const
export type CheckoutErrorCode = (typeof CHECKOUT_ERROR_CODES)[number]
export type CheckoutFieldErrors = Partial<Record<CheckoutField, CheckoutErrorCode>>

export function isCheckoutField(value: unknown): value is CheckoutField {
  return typeof value === 'string' && (CHECKOUT_FIELDS as readonly string[]).includes(value)
}

export function isCheckoutErrorCode(value: unknown): value is CheckoutErrorCode {
  return typeof value === 'string' && (CHECKOUT_ERROR_CODES as readonly string[]).includes(value)
}

const single = (value: unknown) => String(value ?? '').replace(/\s+/g, ' ').trim()
const multi = (value: unknown) => String(value ?? '').replace(/\r\n/g, '\n').trim()

const NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M}'’ .-]*$/u
const PHONE_CHARS = /^\+?[\d\s().-]+$/
const ROOM_PATTERN = /^[\p{L}\p{N}\s/#.-]+$/u

/** Accepts local (e.g. 010 1234 5678) and international numbers (+20…, +39…, 0039…). */
function phoneError(value: string, kind: 'whatsapp' | 'phone', required: boolean): CheckoutErrorCode | null {
  if (!value) return required ? 'whatsapp_required' : null
  if (!PHONE_CHARS.test(value)) return kind === 'whatsapp' ? 'whatsapp_chars' : 'phone_chars'
  let digits = value.replace(/\D/g, '')
  if (!value.startsWith('+') && digits.startsWith('00')) digits = digits.slice(2)
  if (value.length > CHECKOUT_LIMITS.phoneMax || digits.length < CHECKOUT_LIMITS.phoneDigitsMin || digits.length > CHECKOUT_LIMITS.phoneDigitsMax) return kind === 'whatsapp' ? 'whatsapp_length' : 'phone_length'
  return null
}

export function validateCheckoutField(field: CheckoutField, raw: unknown): CheckoutErrorCode | null {
  const L = CHECKOUT_LIMITS
  switch (field) {
    case 'customerName': {
      const value = single(raw)
      if (!value) return 'name_required'
      if (value.length < L.nameMin) return 'name_short'
      if (value.length > L.nameMax) return 'name_long'
      if (!NAME_PATTERN.test(value)) return 'name_invalid'
      return null
    }
    case 'customerEmail': {
      const value = single(raw)
      if (!value) return null
      if (value.length > L.emailMax) return 'email_long'
      return isEmail(value) ? null : 'email_invalid'
    }
    case 'whatsapp':
      return phoneError(single(raw), 'whatsapp', true)
    case 'phone':
      return phoneError(single(raw), 'phone', false)
    case 'accommodation': {
      const value = single(raw)
      if (!value) return 'accommodation_required'
      if (value.length < L.accommodationMin) return 'accommodation_short'
      if (value.length > L.accommodationMax) return 'accommodation_long'
      return null
    }
    case 'roomNumber': {
      // Optional: the checkout has no accommodation type that makes it mandatory.
      const value = single(raw)
      if (!value) return null
      if (value.length > L.roomMax) return 'room_long'
      return ROOM_PATTERN.test(value) ? null : 'room_invalid'
    }
    case 'deliveryAddress': {
      const value = single(raw)
      if (!value) return 'address_required'
      if (value.length > L.addressMax) return 'address_long'
      if (value.length < L.addressMin || !/\p{L}/u.test(value)) return 'address_short'
      return null
    }
    case 'deliveryInstructions':
      return multi(raw).length > L.instructionsMax ? 'instructions_long' : null
  }
}

export function validateCheckout(values: Partial<Record<CheckoutField, unknown>>): CheckoutFieldErrors {
  const errors: CheckoutFieldErrors = {}
  for (const field of CHECKOUT_FIELDS) {
    const error = validateCheckoutField(field, values[field])
    if (error) errors[field] = error
  }
  return errors
}

/** Order-level problems the API can report (not tied to one input). */
export const CHECKOUT_ORDER_ERROR_CODES = ['invalid_fields', 'invalid_items', 'empty_cart', 'out_of_stock', 'invalid_request', 'rate_limited', 'not_configured', 'order_failed'] as const
export type CheckoutOrderErrorCode = (typeof CHECKOUT_ORDER_ERROR_CODES)[number]

export function isCheckoutOrderErrorCode(value: unknown): value is CheckoutOrderErrorCode {
  return typeof value === 'string' && (CHECKOUT_ORDER_ERROR_CODES as readonly string[]).includes(value)
}

const L = CHECKOUT_LIMITS

export const CHECKOUT_FIELD_LABELS: Record<WebsiteLanguage, Record<CheckoutField, string>> = {
  it: { customerName: 'Nome e cognome', whatsapp: 'Numero WhatsApp', phone: 'Telefono', customerEmail: 'Email', accommodation: 'Hotel o appartamento', roomNumber: 'Numero camera', deliveryAddress: 'Indirizzo di consegna', deliveryInstructions: 'Istruzioni per la consegna' },
  en: { customerName: 'Full name', whatsapp: 'WhatsApp number', phone: 'Phone number', customerEmail: 'Email', accommodation: 'Hotel or apartment', roomNumber: 'Room number', deliveryAddress: 'Delivery address', deliveryInstructions: 'Delivery instructions' },
}

export const CHECKOUT_ERROR_MESSAGES: Record<WebsiteLanguage, Record<CheckoutErrorCode, string>> = {
  it: {
    name_required: 'Inserisci il tuo nome e cognome.',
    name_short: `Inserisci nome e cognome (almeno ${L.nameMin} caratteri).`,
    name_long: `Il nome è troppo lungo (massimo ${L.nameMax} caratteri).`,
    name_invalid: 'Il nome può contenere solo lettere, spazi, apostrofi e trattini.',
    email_invalid: 'Inserisci un indirizzo email valido, ad es. nome@esempio.com, oppure lascia il campo vuoto.',
    email_long: `L’email è troppo lunga (massimo ${L.emailMax} caratteri).`,
    whatsapp_required: 'Inserisci il tuo numero WhatsApp: lo useremo per confermare l’ordine.',
    whatsapp_chars: 'Il numero WhatsApp può contenere solo cifre, con prefisso internazionale facoltativo (es. +20 o +39).',
    whatsapp_length: `Inserisci un numero WhatsApp valido (da ${L.phoneDigitsMin} a ${L.phoneDigitsMax} cifre, es. +20 101 234 5678).`,
    phone_chars: 'Il numero di telefono può contenere solo cifre, con prefisso internazionale facoltativo.',
    phone_length: `Inserisci un numero di telefono valido (da ${L.phoneDigitsMin} a ${L.phoneDigitsMax} cifre), oppure lascia il campo vuoto.`,
    accommodation_required: 'Inserisci il nome dell’hotel o dell’alloggio.',
    accommodation_short: `Il nome dell’hotel o dell’alloggio deve avere almeno ${L.accommodationMin} caratteri.`,
    accommodation_long: `Il nome dell’hotel o dell’alloggio è troppo lungo (massimo ${L.accommodationMax} caratteri).`,
    room_invalid: 'Il numero camera può contenere solo lettere, cifre, spazi e i simboli / # - .',
    room_long: `Il numero camera è troppo lungo (massimo ${L.roomMax} caratteri).`,
    address_required: 'Inserisci l’indirizzo di consegna.',
    address_short: 'Indica un indirizzo di consegna più dettagliato (via, zona o un punto di riferimento vicino).',
    address_long: `L’indirizzo è troppo lungo (massimo ${L.addressMax} caratteri).`,
    instructions_long: `Le istruzioni sono troppo lunghe (massimo ${L.instructionsMax} caratteri).`,
  },
  en: {
    name_required: 'Please enter your full name.',
    name_short: `Please enter your full name (at least ${L.nameMin} characters).`,
    name_long: `Your name is too long (maximum ${L.nameMax} characters).`,
    name_invalid: 'Your name can only contain letters, spaces, apostrophes and hyphens.',
    email_invalid: 'Please enter a valid email address, e.g. name@example.com, or leave it empty.',
    email_long: `Your email is too long (maximum ${L.emailMax} characters).`,
    whatsapp_required: 'Please enter a valid WhatsApp number — we use it to confirm your order.',
    whatsapp_chars: 'WhatsApp number must contain digits only, with an optional international country code (e.g. +20 or +39).',
    whatsapp_length: `Please enter a valid WhatsApp number (${L.phoneDigitsMin}–${L.phoneDigitsMax} digits, e.g. +20 101 234 5678).`,
    phone_chars: 'Phone number must contain digits only, with an optional international country code.',
    phone_length: `Please enter a valid phone number (${L.phoneDigitsMin}–${L.phoneDigitsMax} digits), or leave it empty.`,
    accommodation_required: 'Please enter your hotel or accommodation name.',
    accommodation_short: `Hotel or accommodation name must be at least ${L.accommodationMin} characters.`,
    accommodation_long: `Hotel or accommodation name is too long (maximum ${L.accommodationMax} characters).`,
    room_invalid: 'Room number can only contain letters, digits, spaces and / # - .',
    room_long: `Room number is too long (maximum ${L.roomMax} characters).`,
    address_required: 'Please enter your delivery address.',
    address_short: 'Please provide a more detailed delivery address (street, area or a nearby landmark).',
    address_long: `Your address is too long (maximum ${L.addressMax} characters).`,
    instructions_long: `Delivery instructions are too long (maximum ${L.instructionsMax} characters).`,
  },
}

export const CHECKOUT_ORDER_ERROR_MESSAGES: Record<WebsiteLanguage, Record<CheckoutOrderErrorCode, string>> = {
  it: {
    invalid_fields: 'Alcuni dati non sono corretti. Controlla i campi evidenziati.',
    invalid_items: 'C’è un problema con i prodotti nel carrello. Rimuovili e aggiungili di nuovo, poi riprova.',
    empty_cart: 'Il carrello è vuoto. Aggiungi almeno un prodotto prima di confermare.',
    out_of_stock: 'Alcuni prodotti non sono più disponibili nella quantità richiesta. Aggiorna il carrello e riprova.',
    invalid_request: 'La sessione di checkout non è valida. Ricarica la pagina e riprova: il carrello va ricompilato.',
    rate_limited: 'Non è stato possibile elaborare l’ordine. Riprova tra poco.',
    not_configured: 'Gli ordini online non sono disponibili al momento. Contattaci su WhatsApp.',
    order_failed: 'Non è stato possibile inviare l’ordine. I tuoi dati sono stati mantenuti: riprova tra poco o contattaci su WhatsApp.',
  },
  en: {
    invalid_fields: 'Some details are not correct. Please check the highlighted fields.',
    invalid_items: 'There is a problem with the items in your basket. Please remove and re-add them, then try again.',
    empty_cart: 'Your basket is empty. Add at least one product before placing your order.',
    out_of_stock: 'Some items are no longer available in the requested quantity. Please update your basket and try again.',
    invalid_request: 'Your checkout session is not valid. Please reload the page and try again.',
    rate_limited: 'Your order could not be processed just now. Please try again shortly.',
    not_configured: 'Online ordering is unavailable right now. Please contact us on WhatsApp.',
    order_failed: 'We could not place your order. Your details have been kept — please try again shortly or contact us on WhatsApp.',
  },
}

/**
 * Best-effort mapping of a database (RPC) error message to a field or order-level code.
 * The RPC's own text is never shown to customers.
 */
export function classifyOrderDatabaseError(message: string): { code: 'out_of_stock' | 'invalid_items' | 'invalid_fields' | 'order_failed'; fields?: CheckoutFieldErrors } {
  const text = message.toLowerCase()
  if (/stock|scorte|disponib|availab|insufficient|esaurit|sold out|quantity|quantit/.test(text)) return { code: 'out_of_stock' }
  if (/product|prodott|variant|option|opzion|item/.test(text)) return { code: 'invalid_items' }
  if (/whatsapp/.test(text)) return { code: 'invalid_fields', fields: { whatsapp: 'whatsapp_length' } }
  if (/phone|telefon/.test(text)) return { code: 'invalid_fields', fields: { phone: 'phone_length' } }
  if (/address|indirizzo/.test(text)) return { code: 'invalid_fields', fields: { deliveryAddress: 'address_short' } }
  if (/accommodation|hotel|alloggio/.test(text)) return { code: 'invalid_fields', fields: { accommodation: 'accommodation_short' } }
  if (/room|camera/.test(text)) return { code: 'invalid_fields', fields: { roomNumber: 'room_invalid' } }
  if (/name|nome/.test(text)) return { code: 'invalid_fields', fields: { customerName: 'name_short' } }
  return { code: 'order_failed' }
}
