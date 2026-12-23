import { ValidationError } from './errors'

// PromptPay QR payload (Thai QR Payment, EMVCo merchant-presented format).
// Any Thai banking app reads it: the shop's PromptPay account and the exact
// amount come pre-filled, so the customer only confirms. Money goes straight
// to the shop's own account — nothing here touches a payment gateway.

const PROMPTPAY_AID = 'A000000677010111'

function field(id: string, value: string): string {
  return id + value.length.toString().padStart(2, '0') + value
}

// CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF), as the EMVCo spec requires.
function crc16(data: string): string {
  let crc = 0xffff
  for (let i = 0; i < data.length; i++) {
    crc ^= data.charCodeAt(i) << 8
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

// A phone number (10 digits, 0xxxxxxxxx), a citizen/tax ID (13 digits) or an
// e-wallet ID (15 digits) — the three kinds of PromptPay account.
function accountField(promptpayId: string): string {
  const digits = promptpayId.replace(/\D/g, '')
  if (digits.length === 10 && digits.startsWith('0')) {
    return field('01', ('0066' + digits.slice(1)).padStart(13, '0'))
  }
  if (digits.length === 13) return field('02', digits)
  if (digits.length === 15) return field('03', digits)
  throw new ValidationError('PROMPTPAY_ID must be a 10-digit phone number, a 13-digit ID or a 15-digit e-wallet ID')
}

export function promptpayPayload(promptpayId: string, amount: number): string {
  const body =
    field('00', '01') +
    field('01', '12') + // 12 = one-time QR: carries this order's amount
    field('29', field('00', PROMPTPAY_AID) + accountField(promptpayId)) +
    field('53', '764') + // THB
    field('54', amount.toFixed(2)) +
    field('58', 'TH') +
    '6304'
  return body + crc16(body)
}

/** The shop's PromptPay account from the environment, or null when it isn't set up yet. */
export function shopPromptpay(): { id: string; name: string } | null {
  const id = process.env.PROMPTPAY_ID?.trim()
  if (!id) return null
  return { id, name: process.env.PROMPTPAY_NAME?.trim() || 'BVM Computer' }
}

/** The account number as the customer sees it in their banking app: only the last digits. */
export function maskPromptpayId(id: string): string {
  const digits = id.replace(/\D/g, '')
  return 'x'.repeat(Math.max(0, digits.length - 4)) + digits.slice(-4)
}
