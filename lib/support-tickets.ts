export const REQUEST_TYPES = ['order_problem', 'new_product', 'product_issue', 'delivery_issue', 'payment', 'other'] as const

export type RequestType = (typeof REQUEST_TYPES)[number]

export const REQUEST_TYPE_LABELS: Record<RequestType, string> = {
  order_problem: 'Problema con un ordine',
  new_product: 'Richiesta di un nuovo prodotto',
  product_issue: 'Problema con un prodotto',
  delivery_issue: 'Problema con la consegna',
  payment: 'Pagamento',
  other: 'Altro',
}

export const TICKET_STATUSES = ['new', 'in_progress', 'resolved', 'closed'] as const

export type TicketStatus = (typeof TICKET_STATUSES)[number]

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  new: 'Nuova',
  in_progress: 'In corso',
  resolved: 'Risolta',
  closed: 'Chiusa',
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isRequestType(value: string): value is RequestType {
  return (REQUEST_TYPES as readonly string[]).includes(value)
}

export function cleanText(value: unknown, max: number) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
}

export function cleanMultiline(value: unknown, max: number) {
  return String(value ?? '').replace(/\r\n/g, '\n').trim().slice(0, max)
}

export function isEmail(value: string) {
  return EMAIL_PATTERN.test(value)
}

export function phoneDigits(value: string) {
  return value.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '')
}

export function isPhone(value: string) {
  const digits = value.replace(/\D/g, '')
  return digits.length >= 8 && digits.length <= 15
}

export function ticketReference(now = new Date()) {
  const year = now.getUTCFullYear()
  const month = String(now.getUTCMonth() + 1).padStart(2, '0')
  const day = String(now.getUTCDate()).padStart(2, '0')
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(4))
  const code = Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('')
  return `SH-${year}${month}${day}-${code}`
}

export function whatsAppHandoffText(ticket: { reference: string; requestType: RequestType; fullName: string; email: string; whatsapp: string; subject: string; message: string }) {
  return [
    'Nuova richiesta Sharmianoo',
    `Riferimento: ${ticket.reference}`,
    `Tipo: ${REQUEST_TYPE_LABELS[ticket.requestType]}`,
    `Nome: ${ticket.fullName}`,
    ticket.whatsapp ? `WhatsApp: ${ticket.whatsapp}` : '',
    ticket.email ? `Email: ${ticket.email}` : '',
    `Oggetto: ${ticket.subject}`,
    '',
    ticket.message,
  ].filter((line) => line !== '').join('\n')
}
