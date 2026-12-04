import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { logGmailNotificationFailure, logGmailNotificationSent, sendGmailNotification } from '@/lib/gmail-notifications'
import { allowRequest } from '@/lib/rate-limit'
import { cleanMultiline, cleanText, isEmail } from '@/lib/support-tickets'
import { FIXED_DELIVERY_FEE_EUR, FIXED_DELIVERY_ZONE_ID, FIXED_DELIVERY_ZONE_NAME } from '@/lib/delivery'

export const runtime = 'nodejs'

type OrderItem = {
  productId: string
  productName: string
  quantity: number
  options: string[]
  optionIds: string[]
  unitPrice: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function getOrderReference(value: unknown): string | null {
  if (typeof value === 'string' || typeof value === 'number') {
    const reference = String(value).trim()
    return reference || null
  }
  if (Array.isArray(value)) {
    for (const result of value) {
      const reference = getOrderReference(result)
      if (reference) return reference
    }
    return null
  }
  if (!isRecord(value)) return null

  for (const key of ['order_reference', 'orderReference', 'order_number', 'orderNumber', 'order_id', 'orderId', 'reference', 'id', 'place_store_order']) {
    const reference = getOrderReference(value[key])
    if (reference) return reference
  }
  return null
}

function clientIp(request: NextRequest) {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  return forwarded || request.headers.get('x-real-ip') || 'unknown'
}

function formatPrice(amount: number) {
  return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(amount)
}

export async function POST(request: NextRequest) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  }
  if (!isRecord(body)) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  if (cleanText(body.website, 200)) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })

  const checkoutKey = cleanText(body.checkoutKey, 36)
  const customerName = cleanText(body.customerName, 120)
  const customerEmail = cleanText(body.customerEmail, 160).toLowerCase()
  const phone = cleanText(body.phone, 32)
  const whatsapp = cleanText(body.whatsapp, 32)
  const accommodation = cleanText(body.accommodation, 160)
  const roomNumber = cleanText(body.roomNumber, 40)
  const deliveryAddress = cleanText(body.deliveryAddress, 240)
  const mapLink = cleanText(body.mapLink, 1000)
  const deliveryInstructions = cleanMultiline(body.deliveryInstructions, 1000)
  const items = body.items

  if (
    !/^[0-9a-f-]{36}$/i.test(checkoutKey)
    || customerName.length < 2
    || (customerEmail !== '' && !isEmail(customerEmail))
    || !whatsapp
    || !accommodation
    || !deliveryAddress
    || !Array.isArray(items)
    || items.length === 0
    || items.length > 50
  ) {
    return NextResponse.json({ error: 'Please check the required order details.' }, { status: 400 })
  }

  if (mapLink) {
    let parsedMapLink: URL
    try {
      parsedMapLink = new URL(mapLink)
    } catch {
      return NextResponse.json({ error: 'Please provide a valid delivery map link.' }, { status: 400 })
    }
    if (parsedMapLink.protocol !== 'https:' && parsedMapLink.protocol !== 'http:') {
      return NextResponse.json({ error: 'Please provide a valid delivery map link.' }, { status: 400 })
    }
  }

  const orderItems: OrderItem[] = []
  for (const item of items) {
    if (!isRecord(item) || !Array.isArray(item.options) || !Array.isArray(item.optionIds) || item.options.length > 10 || item.optionIds.length > 10) {
      return NextResponse.json({ error: 'Invalid order items.' }, { status: 400 })
    }
    const productId = cleanText(item.productId, 80)
    const productName = cleanText(item.productName, 160)
    const quantity = item.quantity
    const unitPrice = item.unitPrice
    const options = item.options.map((option) => cleanText(option, 160))
    const optionIds = item.optionIds.map((optionId) => cleanText(optionId, 80))
    if (
      !productId
      || !productName
      || typeof quantity !== 'number'
      || !Number.isInteger(quantity)
      || quantity < 1
      || quantity > 20
      || typeof unitPrice !== 'number'
      || !Number.isFinite(unitPrice)
      || unitPrice < 0
      || options.some((option) => !option)
      || optionIds.some((optionId) => !optionId)
    ) {
      return NextResponse.json({ error: 'Invalid order items.' }, { status: 400 })
    }
    orderItems.push({ productId, productName, quantity, unitPrice, options, optionIds })
  }

  const rpcPhone = phone || whatsapp
  const rpcMapLink = mapLink || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${deliveryAddress}, ${accommodation}, Sharm El Sheikh, Egypt`)}`

  const ip = clientIp(request)
  if (!allowRequest(`order:${ip}`, 20)) {
    return NextResponse.json({ error: 'Too many order attempts. Please try again later.' }, { status: 429 })
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!supabaseUrl || !anonKey) {
    return NextResponse.json({ error: 'Order submission is not configured.' }, { status: 503 })
  }

  const supabase = createSupabaseClient(supabaseUrl, anonKey, { auth: { autoRefreshToken: false, persistSession: false } })
  const { data, error } = await supabase.rpc('place_store_order', {
    p_checkout_key: checkoutKey,
    p_customer_name: customerName,
    p_phone: rpcPhone,
    p_whatsapp: whatsapp,
    p_accommodation: accommodation,
    p_room_number: roomNumber,
    p_delivery_address: deliveryAddress,
    p_map_link: rpcMapLink,
    p_delivery_instructions: deliveryInstructions,
    p_zone_id: FIXED_DELIVERY_ZONE_ID,
    p_items: orderItems.map((item) => ({
      product_id: item.productId,
      quantity: item.quantity,
      option_ids: item.optionIds,
    })),
  })
  if (error || !data) {
    console.error('Could not save store order', {
      code: error?.code ?? 'empty response',
      ...(process.env.NODE_ENV === 'development' && error ? { message: error.message } : {}),
    })
    return NextResponse.json({ error: 'Could not place the order. Please try again.' }, { status: 500 })
  }
  const orderReference = getOrderReference(data)

  const subtotal = orderItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
  const deliveryFee = FIXED_DELIVERY_FEE_EUR
  const orderText = [
    'New Sharmianoo order',
    '',
    `Customer: ${customerName}`,
    customerEmail ? `Email: ${customerEmail}` : '',
    phone ? `Phone: ${phone}` : '',
    `WhatsApp: ${whatsapp}`,
    `Hotel/apartment: ${accommodation}`,
    roomNumber ? `Room: ${roomNumber}` : '',
    `Delivery area: ${FIXED_DELIVERY_ZONE_NAME}`,
    `Delivery address: ${deliveryAddress}`,
    `Map: ${rpcMapLink}`,
    deliveryInstructions ? `Delivery instructions: ${deliveryInstructions}` : '',
    '',
    'Items:',
    ...orderItems.map((item) => {
      const options = item.options.length ? ` (${item.options.join(', ')})` : ''
      return `${item.quantity} x ${item.productName}${options} — ${formatPrice(item.unitPrice * item.quantity)}`
    }),
    '',
    `Subtotal: ${formatPrice(subtotal)}`,
    `Delivery: ${formatPrice(deliveryFee)}`,
    `Total: ${formatPrice(subtotal + deliveryFee)}`,
    'Payment: Cash on delivery',
  ].filter(Boolean).join('\n')

  let notificationSent = true
  try {
    await sendGmailNotification({
      subject: 'New Sharmianoo order',
      text: orderText,
      replyTo: customerEmail || null,
    })
  } catch (error) {
    logGmailNotificationFailure('order', error)
    notificationSent = false
  }

  if (notificationSent) logGmailNotificationSent('order')
  return NextResponse.json({ ok: true, orderReference, notificationSent }, { headers: { 'Cache-Control': 'no-store' } })
}
