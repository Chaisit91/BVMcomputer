// Brevo's transactional email API — no domain verification needed to start
// (just a single verified sender address), can send to any recipient.
const BREVO_SEND_URL = 'https://api.brevo.com/v3/smtp/email'

export async function sendPasswordSetupEmail(to: string, setupLink: string, recipientName: string, loginEmail: string) {
  const apiKey = process.env.BREVO_API_KEY
  const senderEmail = process.env.BREVO_SENDER_EMAIL

  if (!apiKey || !senderEmail) {
    console.warn(`[email] BREVO_API_KEY/BREVO_SENDER_EMAIL not set — would have sent password setup link to ${to}: ${setupLink}`)
    return
  }

  try {
    const res = await fetch(BREVO_SEND_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-key': apiKey },
      body: JSON.stringify({
        sender: { email: senderEmail, name: 'BVMcomputer' },
        to: [{ email: to, name: recipientName }],
        subject: 'ตั้งรหัสผ่านบัญชีผู้ดูแลระบบ BVMcomputer',
        htmlContent: `
          <p>สวัสดีคุณ ${recipientName},</p>
          <p>บัญชีผู้ดูแลระบบของคุณถูกสร้างขึ้นแล้ว</p>
          <p>อีเมลสำหรับเข้าสู่ระบบ (ใช้ล็อกอิน ไม่ใช่อีเมลนี้): <b>${loginEmail}</b></p>
          <p>กรุณากดลิงก์ด้านล่างเพื่อตั้งรหัสผ่านของคุณเอง (ลิงก์หมดอายุใน 24 ชั่วโมง):</p>
          <p><a href="${setupLink}">${setupLink}</a></p>
          <p>หากไม่ได้ร้องขอการสร้างบัญชีนี้ สามารถเพิกเฉยต่ออีเมลนี้ได้</p>
        `,
      }),
    })

    // Account creation already succeeded by the time this runs — a failed
    // send shouldn't fail the whole request, just get logged so someone can
    // resend the link manually.
    if (!res.ok) console.error('[email] failed to send password setup email:', res.status, await res.text())
  } catch (error) {
    console.error('[email] failed to send password setup email:', error)
  }
}
