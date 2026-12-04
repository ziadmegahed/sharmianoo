import { NextRequest, NextResponse } from 'next/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { allowRequest } from '@/lib/rate-limit'
import { logGmailNotificationFailure, logGmailNotificationSent, sendGmailNotification } from '@/lib/gmail-notifications'
import { supportWhatsAppUrl } from '@/lib/support-contact'
import { cleanMultiline, cleanText, isEmail, isPhone, isRequestType, phoneDigits, REQUEST_TYPE_LABELS, ticketReference, whatsAppHandoffText, type RequestType } from '@/lib/support-tickets'

export const runtime = 'nodejs'

type TicketRow = {
  reference: string
  request_type: RequestType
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
}

function clientIp(request: NextRequest) {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  return forwarded || request.headers.get('x-real-ip') || 'unknown'
}

function tooFast(startedAt: unknown) {
  const started = Number(startedAt)
  if (!Number.isFinite(started)) return true
  const elapsed = Date.now() - started
  if (elapsed > 1000 * 60 * 60 * 12 || elapsed < -60_000) return true
  return elapsed >= 0 && elapsed < 800
}

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Richiesta non valida.' }, { status: 400 })
  }

  if (cleanText(body.website, 200)) {
    return NextResponse.json({ error: 'Richiesta non valida.' }, { status: 400 })
  }
  if (tooFast(body.formStartedAt)) {
    return NextResponse.json({ error: 'Attendi un momento e riprova.' }, { status: 400 })
  }

  const ip = clientIp(request)
  const kind = body.kind === 'suggestion' ? 'suggestion' : body.kind === 'ticket' ? 'ticket' : ''
  if (!kind) return NextResponse.json({ error: 'Richiesta non valida.' }, { status: 400 })

  const fields: Record<string, string> = {}
  let row: TicketRow

  if (kind === 'ticket') {
    const fullName = cleanText(body.fullName, 120)
    const email = cleanText(body.email, 160).toLowerCase()
    const whatsapp = phoneDigits(cleanText(body.whatsapp, 32))
    const requestType = cleanText(body.requestType, 40)
    const orderNumber = cleanText(body.orderNumber, 40)
    const subject = cleanText(body.subject, 160)
    const message = cleanMultiline(body.message, 4000)
    if (fullName.length < 2) fields.fullName = 'Inserisci il nome completo.'
    if (!isEmail(email)) fields.email = 'Inserisci un indirizzo email valido.'
    if (!isPhone(whatsapp)) fields.whatsapp = 'Inserisci un numero WhatsApp valido.'
    if (!isRequestType(requestType)) fields.requestType = 'Seleziona il tipo di richiesta.'
    if (subject.length < 3) fields.subject = 'Inserisci un oggetto.'
    if (message.length < 10) fields.message = 'Descrivi la richiesta in almeno 10 caratteri.'
    if (!isRequestType(requestType) || Object.keys(fields).length) return NextResponse.json({ error: 'Controlla i campi evidenziati.', fields }, { status: 400 })
    row = {
      reference: '',
      request_type: requestType,
      full_name: fullName,
      email,
      whatsapp,
      order_number: orderNumber || null,
      subject,
      message,
      product_name: null,
      brand: null,
      product_description: null,
      preferred_size: null,
    }
  } else {
    const productName = cleanText(body.productName, 160)
    const brand = cleanText(body.brand, 120)
    const productDescription = cleanMultiline(body.productDescription, 2000)
    const preferredSize = cleanText(body.preferredSize, 120)
    const fullName = cleanText(body.fullName, 120)
    const contact = cleanText(body.contact, 160)
    const contactIsEmail = contact.includes('@')
    const email = contactIsEmail ? contact.toLowerCase() : ''
    const whatsapp = contactIsEmail ? '' : phoneDigits(contact)
    if (productName.length < 2) fields.productName = 'Inserisci il nome del prodotto.'
    if (fullName.length < 2) fields.fullName = 'Inserisci il tuo nome.'
    if (contactIsEmail ? !isEmail(email) : !isPhone(whatsapp)) fields.contact = 'Inserisci un numero WhatsApp o un’email valida.'
    if (Object.keys(fields).length) return NextResponse.json({ error: 'Controlla i campi evidenziati.', fields }, { status: 400 })
    const details = [
      `Prodotto: ${productName}`,
      brand ? `Marca: ${brand}` : '',
      preferredSize ? 'Formato o gusto: ' + preferredSize : '',
      productDescription ? `Descrizione: ${productDescription}` : '',
    ].filter(Boolean).join('\n')
    row = {
      reference: '',
      request_type: 'new_product',
      full_name: fullName,
      email: email || null,
      whatsapp: whatsapp || null,
      order_number: null,
      subject: `Richiesta prodotto: ${productName}`.slice(0, 160),
      message: details,
      product_name: productName,
      brand: brand || null,
      product_description: productDescription || null,
      preferred_size: preferredSize || null,
    }
  }

  const limitKey = `${ip}:${(row.email || row.whatsapp || 'anon').toLowerCase()}`
  if (!allowRequest(`support:${limitKey}`)) {
    return NextResponse.json({ error: 'Troppe richieste. Riprova tra qualche minuto.' }, { status: 429 })
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) {
    const reference = ticketReference()
    const handoff = whatsAppHandoffText({
      reference,
      requestType: row.request_type,
      fullName: row.full_name,
      email: row.email ?? '',
      whatsapp: row.whatsapp ?? '',
      subject: row.subject,
      message: row.message,
    })
    return NextResponse.json({
      reference,
      whatsappUrl: supportWhatsAppUrl(handoff),
      saved: false,
    }, { headers: { 'Cache-Control': 'no-store' } })
  }

  const admin = createSupabaseClient(supabaseUrl, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } })
  let reference = ''
  let saved = false
  for (let attempt = 0; attempt < 3 && !saved; attempt += 1) {
    reference = ticketReference()
    const { error } = await admin.from('support_tickets').insert({ ...row, reference })
    if (!error) {
      saved = true
      break
    }
    if (error.code !== '23505') {
      return NextResponse.json({ error: 'Non è stato possibile inviare la richiesta. Riprova tra poco.' }, { status: 500 })
    }
  }
  if (!saved || !reference) {
    return NextResponse.json({ error: 'Non è stato possibile inviare la richiesta. Riprova tra poco.' }, { status: 500 })
  }

  const handoff = whatsAppHandoffText({
    reference,
    requestType: row.request_type,
    fullName: row.full_name,
    email: row.email ?? '',
    whatsapp: row.whatsapp ?? '',
    subject: row.subject,
    message: row.message,
  })

  const ticketText = [
    'New Sharmianoo support request',
    `Reference: ${reference}`,
    `Type: ${REQUEST_TYPE_LABELS[row.request_type]}`,
    `Name: ${row.full_name}`,
    row.email ? `Email: ${row.email}` : '',
    row.whatsapp ? `WhatsApp: ${row.whatsapp}` : '',
    row.order_number ? `Order number: ${row.order_number}` : '',
    `Subject: ${row.subject}`,
    '',
    row.message,
    row.product_name ? `Product: ${row.product_name}` : '',
    row.brand ? `Brand: ${row.brand}` : '',
    row.product_description ? `Product description: ${row.product_description}` : '',
    row.preferred_size ? `Preferred size: ${row.preferred_size}` : '',
  ].filter(Boolean).join('\n')
  let notificationSent = true
  try {
    await sendGmailNotification({
      subject: `Support request ${reference}: ${row.subject}`,
      text: ticketText,
      replyTo: row.email,
    })
    logGmailNotificationSent('support ticket')
  } catch (error) {
    logGmailNotificationFailure('support ticket', error)
    notificationSent = false
  }

  return NextResponse.json({ reference, whatsappUrl: supportWhatsAppUrl(handoff), notificationSent }, { headers: { 'Cache-Control': 'no-store' } })
}
