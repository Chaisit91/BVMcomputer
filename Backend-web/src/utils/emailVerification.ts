import jwt from 'jsonwebtoken'
import { sendCustomerVerificationEmail } from './email'

// Its own key, so a link from an email can never be used as a sign-in token.
const key = () => `${process.env.JWT_SECRET ?? ''}:verify-email`

/** The link names the address too: after the address changes, an old link proves nothing. */
export const signVerification = (id: string, email: string) => jwt.sign({ id, email }, key(), { expiresIn: '1d' })

export function readVerification(token: string): { id: string; email: string } | null {
  try {
    return jwt.verify(token, key()) as { id: string; email: string }
  } catch {
    return null
  }
}

export function sendVerification(customer: { id: string; email: string; fullName: string }) {
  const storefrontUrl = process.env.STOREFRONT_URL || 'http://localhost:5174'
  return sendCustomerVerificationEmail(customer.email, `${storefrontUrl}/verify-email?token=${signVerification(customer.id, customer.email)}`, customer.fullName)
}
