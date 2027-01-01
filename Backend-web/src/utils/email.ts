// Mailjet's Send API v3.1 — free tier (200/day, 6000/month, no card, no expiry) needs just
// one sender address verified by clicking a link emailed to it.
const MAILJET_SEND_URL = 'https://api.mailjet.com/v3.1/send'

async function sendTransactionalEmail(to: string, recipientName: string, subject: string, htmlContent: string, logLabel: string) {
  // Reserved names that can never receive mail (the test suites use them): not worth the quota or a bounce.
  if (/\.(local|test|invalid)$/i.test(to)) return
  const apiKey = process.env.MAILJET_API_KEY
  const apiSecret = process.env.MAILJET_API_SECRET
  const senderEmail = process.env.MAILJET_SENDER_EMAIL

  if (!apiKey || !apiSecret || !senderEmail) {
    console.warn(`[email] MAILJET_API_KEY/MAILJET_API_SECRET/MAILJET_SENDER_EMAIL not set — would have sent ${logLabel} to ${to}`)
    return
  }

  try {
    const res = await fetch(MAILJET_SEND_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString('base64')}`,
      },
      body: JSON.stringify({
        Messages: [
          {
            From: { Email: senderEmail, Name: 'BVMcomputer' },
            To: [{ Email: to, Name: recipientName }],
            Subject: subject,
            HTMLPart: htmlContent,
          },
        ],
      }),
    })

    // Mailjet can answer 200 with a per-message "error" status inside the body, so both
    // the HTTP status and the message status need checking before calling this a success.
    const body: any = await res.json().catch(() => null)
    const messageStatus = body?.Messages?.[0]?.Status
    // The caller's own action (account creation, reset request) already succeeded by the
    // time this runs — a failed send shouldn't fail the whole request, just get logged.
    if (!res.ok || messageStatus !== 'success') console.error(`[email] failed to send ${logLabel}:`, res.status, JSON.stringify(body))
  } catch (error) {
    console.error(`[email] failed to send ${logLabel}:`, error)
  }
}

// Names are typed by people; in an HTML email they must stay text, not become links or markup.
const html = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

export function sendPasswordSetupEmail(to: string, setupLink: string, recipientName: string, loginEmail: string) {
  return sendTransactionalEmail(
    to,
    recipientName,
    'ตั้งรหัสผ่านบัญชีผู้ดูแลระบบ BVMcomputer',
    `
      <p>สวัสดีคุณ ${html(recipientName)},</p>
      <p>บัญชีผู้ดูแลระบบของคุณถูกสร้างขึ้นแล้ว</p>
      <p>อีเมลสำหรับเข้าสู่ระบบ (ใช้ล็อกอิน ไม่ใช่อีเมลนี้): <b>${html(loginEmail)}</b></p>
      <p>กรุณากดลิงก์ด้านล่างเพื่อตั้งรหัสผ่านของคุณเอง (ลิงก์หมดอายุใน 24 ชั่วโมง):</p>
      <p><a href="${setupLink}">${setupLink}</a></p>
      <p>หากไม่ได้ร้องขอการสร้างบัญชีนี้ สามารถเพิกเฉยต่ออีเมลนี้ได้</p>
    `,
    'password setup email',
  )
}

export function sendCustomerPasswordResetEmail(to: string, resetLink: string, recipientName: string) {
  return sendTransactionalEmail(
    to,
    recipientName,
    'ตั้งรหัสผ่านใหม่ บัญชี BVMcomputer',
    `
      <p>สวัสดีคุณ ${html(recipientName)},</p>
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
  return sendTransactionalEmail(
    to,
    recipientName,
    'เกี่ยวกับบัญชี BVMcomputer ของคุณ',
    `
      <p>สวัสดีคุณ ${html(recipientName)},</p>
      <p>มีการขอตั้งรหัสผ่านใหม่สำหรับอีเมลนี้ แต่บัญชี BVMcomputer ของคุณเข้าสู่ระบบด้วย <b>Google</b> เท่านั้น ไม่มีรหัสผ่านของ BVMcomputer ให้ตั้งใหม่</p>
      <p>กรุณากดปุ่ม "เข้าสู่ระบบด้วย Google" ที่หน้าเว็บของเราเพื่อเข้าใช้งานตามปกติ</p>
      <p>หากลืมรหัสผ่านของบัญชี Google เอง สามารถตั้งรหัสผ่านใหม่ได้ที่ <a href="https://myaccount.google.com/security">myaccount.google.com/security</a></p>
      <p>หากไม่ได้ร้องขอนี้ สามารถเพิกเฉยต่ออีเมลนี้ได้</p>
    `,
    'Google-only account notice email',
  )
}

export function sendCustomerVerificationEmail(to: string, verifyLink: string, recipientName: string) {
  return sendTransactionalEmail(
    to,
    recipientName,
    'ยืนยันอีเมล บัญชี BVMcomputer',
    `
      <p>สวัสดีคุณ ${html(recipientName)},</p>
      <p>กรุณากดลิงก์ด้านล่างเพื่อยืนยันอีเมล แล้วจะใช้โค้ดส่วนลดได้ (ลิงก์หมดอายุใน 24 ชั่วโมง):</p>
      <p><a href="${verifyLink}">${verifyLink}</a></p>
      <p>หากไม่ได้สมัครสมาชิกกับเรา สามารถเพิกเฉยต่ออีเมลนี้ได้</p>
    `,
    'customer email verification',
  )
}
