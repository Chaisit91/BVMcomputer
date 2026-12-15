// Brevo's transactional email API — no domain verification needed to start
// (just a single verified sender address), can send to any recipient.
const BREVO_SEND_URL = 'https://api.brevo.com/v3/smtp/email'

async function sendBrevoEmail(to: string, recipientName: string, subject: string, htmlContent: string, logLabel: string) {
  const apiKey = process.env.BREVO_API_KEY
  const senderEmail = process.env.BREVO_SENDER_EMAIL

  if (!apiKey || !senderEmail) {
    console.warn(`[email] BREVO_API_KEY/BREVO_SENDER_EMAIL not set — would have sent ${logLabel} to ${to}`)
    return
  }

  try {
    const res = await fetch(BREVO_SEND_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-key': apiKey },
      body: JSON.stringify({
        sender: { email: senderEmail, name: 'BVMcomputer' },
        to: [{ email: to, name: recipientName }],
        subject,
        htmlContent,
      }),
    })

    // The caller's own action (account creation, reset request) already succeeded by the
    // time this runs — a failed send shouldn't fail the whole request, just get logged.
    if (!res.ok) console.error(`[email] failed to send ${logLabel}:`, res.status, await res.text())
  } catch (error) {
    console.error(`[email] failed to send ${logLabel}:`, error)
  }
}

export function sendPasswordSetupEmail(to: string, setupLink: string, recipientName: string, loginEmail: string) {
  return sendBrevoEmail(
    to,
    recipientName,
    'ตั้งรหัสผ่านบัญชีผู้ดูแลระบบ BVMcomputer',
    `
      <p>สวัสดีคุณ ${recipientName},</p>
      <p>บัญชีผู้ดูแลระบบของคุณถูกสร้างขึ้นแล้ว</p>
      <p>อีเมลสำหรับเข้าสู่ระบบ (ใช้ล็อกอิน ไม่ใช่อีเมลนี้): <b>${loginEmail}</b></p>
      <p>กรุณากดลิงก์ด้านล่างเพื่อตั้งรหัสผ่านของคุณเอง (ลิงก์หมดอายุใน 24 ชั่วโมง):</p>
      <p><a href="${setupLink}">${setupLink}</a></p>
      <p>หากไม่ได้ร้องขอการสร้างบัญชีนี้ สามารถเพิกเฉยต่ออีเมลนี้ได้</p>
    `,
    'password setup email',
  )
}

export function sendCustomerPasswordResetEmail(to: string, resetLink: string, recipientName: string) {
  return sendBrevoEmail(
    to,
    recipientName,
    'ตั้งรหัสผ่านใหม่ บัญชี BVMcomputer',
    `
      <p>สวัสดีคุณ ${recipientName},</p>
      <p>กรุณากดลิงก์ด้านล่างเพื่อตั้งรหัสผ่านใหม่ (ลิงก์หมดอายุใน 24 ชั่วโมง):</p>
      <p><a href="${resetLink}">${resetLink}</a></p>
      <p>หากไม่ได้ร้องขอการเปลี่ยนรหัสผ่านนี้ สามารถเพิกเฉยต่ออีเมลนี้ได้ รหัสผ่านเดิมจะยังใช้งานได้ตามปกติ</p>
    `,
    'customer password reset email',
  )
}

// Sent instead of a reset link when the account has no local password at all (it only ever
// signed in with Google) — there is nothing of ours to "reset", so this points them at the
// right place instead of handing out a link that would silently bolt on a password login.
export function sendGoogleOnlyAccountNoticeEmail(to: string, recipientName: string) {
  return sendBrevoEmail(
    to,
    recipientName,
    'เกี่ยวกับบัญชี BVMcomputer ของคุณ',
    `
      <p>สวัสดีคุณ ${recipientName},</p>
      <p>มีการขอตั้งรหัสผ่านใหม่สำหรับอีเมลนี้ แต่บัญชี BVMcomputer ของคุณเข้าสู่ระบบด้วย <b>Google</b> เท่านั้น ไม่มีรหัสผ่านของ BVMcomputer ให้ตั้งใหม่</p>
      <p>กรุณากดปุ่ม "เข้าสู่ระบบด้วย Google" ที่หน้าเว็บของเราเพื่อเข้าใช้งานตามปกติ</p>
      <p>หากลืมรหัสผ่านของบัญชี Google เอง สามารถตั้งรหัสผ่านใหม่ได้ที่ <a href="https://myaccount.google.com/security">myaccount.google.com/security</a></p>
      <p>หากไม่ได้ร้องขอนี้ สามารถเพิกเฉยต่ออีเมลนี้ได้</p>
    `,
    'Google-only account notice email',
  )
}
