import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../../generated/prisma'

// Opening a connection to the database takes about half a second, and by default idle ones close after 10 s,
// so nearly every click paid for a new one. Keep them open instead.
// The driver sends everything in the clear unless told otherwise. A database on this machine needs no TLS; for
// any other one it is switched on (encrypted; add sslmode=verify-full to DATABASE_URL to check the certificate too).
const url = process.env.DATABASE_URL ?? ''
const ssl = /@(localhost|127\.0\.0\.1)[:/]/.test(url) || url.includes('sslmode=') ? undefined : { rejectUnauthorized: false }

const adapter = new PrismaPg({ connectionString: url, ssl, max: 15, idleTimeoutMillis: 10 * 60_000, keepAlive: true })
export const prisma = new PrismaClient({ adapter })
