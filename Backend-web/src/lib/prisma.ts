import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../../generated/prisma'

// Opening a connection to the database takes about half a second, and by default idle ones close after 10 s,
// so nearly every click paid for a new one. Keep them open instead.
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL, max: 15, idleTimeoutMillis: 10 * 60_000, keepAlive: true })
export const prisma = new PrismaClient({ adapter })
