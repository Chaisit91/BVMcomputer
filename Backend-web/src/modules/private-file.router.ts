import { Router } from 'express'
import { PRIVATE_BUCKET, storage, validLink } from '../utils/privateFiles'

export const privateFileRouter = Router()

// No sign-in: an <img> can't send one. The link itself is the permission, and it runs out.
privateFileRouter.get('/:token/*key', async (req, res) => {
  const key = ([] as string[]).concat((req.params as { key: string | string[] }).key).join('/')
  if (!validLink(String(req.params.token), key)) {
    res.status(403).json({ message: 'ลิงก์หมดอายุหรือไม่ถูกต้อง กรุณาโหลดหน้าใหม่' })
    return
  }
  const { data, error } = await storage().from(PRIVATE_BUCKET).download(key)
  if (error || !data) {
    res.status(404).json({ message: 'ไม่พบไฟล์' })
    return
  }
  res.set({
    'Content-Type': data.type || 'application/octet-stream',
    'Cache-Control': 'private, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
    // The shop and the admin panel are on other ports, so they must be allowed to show it.
    'Cross-Origin-Resource-Policy': 'cross-origin',
  })
  res.send(Buffer.from(await data.arrayBuffer()))
})
