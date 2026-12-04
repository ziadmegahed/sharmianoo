import nodemailer from 'nodemailer'
import { isEmail } from '@/lib/support-tickets'

type GmailNotification = {
  subject: string
  text: string
  replyTo?: string | null
}

export class GmailNotificationError extends Error {
  constructor() {
    super('Gmail SMTP credentials are missing or invalid')
    this.name = 'GmailNotificationError'
  }
}

function getGmailConfig() {
  const accountEmail = process.env.GMAIL_ACCOUNT_EMAIL?.trim() ?? ''
  const appPassword = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, '') ?? ''
  if (!isEmail(accountEmail) || !appPassword) throw new GmailNotificationError()
  return { accountEmail, appPassword }
}

export async function sendGmailNotification(notification: GmailNotification) {
  const { accountEmail, appPassword } = getGmailConfig()
  const replyTo = notification.replyTo?.trim()
  if (replyTo && !isEmail(replyTo)) throw new GmailNotificationError()

  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user: accountEmail, pass: appPassword },
  })

  await transporter.sendMail({
    from: { name: 'Sharmianoo', address: accountEmail },
    to: accountEmail,
    replyTo: replyTo || undefined,
    subject: notification.subject,
    text: notification.text,
  })
}

export function logGmailNotificationFailure(kind: 'order' | 'support ticket', error: unknown) {
  const details: { code?: string; responseCode?: number; command?: string } = {}
  if (typeof error === 'object' && error !== null) {
    if ('code' in error && typeof error.code === 'string') details.code = error.code
    if ('responseCode' in error && typeof error.responseCode === 'number') details.responseCode = error.responseCode
    if ('command' in error && typeof error.command === 'string') details.command = error.command
  }
  console.error(`Gmail ${kind} notification failed`, details)
}

export function logGmailNotificationSent(kind: 'order' | 'support ticket') {
  console.info(`Gmail ${kind} notification sent`)
}
