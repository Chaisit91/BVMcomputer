import { prisma } from '../../lib/prisma'
import { ChatConversation, ChatMessage } from './chat.model'
import type { ChatSender } from '../../../generated/prisma'

const adminSelect = { select: { id: true, firstName: true, lastName: true } }
const customerSelect = { select: { id: true, fullName: true, customerCode: true } }
const attachmentsInclude = { orderBy: { createdAt: 'asc' as const } }

export interface IncomingAttachment {
  url: string
  fileName: string
  contentType: string
  fileSizeBytes: number
}

export const chatRepository = {
  findConversations: () =>
    ChatConversation.findMany({
      include: {
        customer: customerSelect,
        // Only the attachment count, not the files themselves — the list
        // view just needs to know whether to show "📎 ไฟล์แนบ" as the preview.
        messages: { orderBy: { createdAt: 'desc' }, take: 1, include: { _count: { select: { attachments: true } } } },
      },
      orderBy: { lastMessageAt: 'desc' },
    }),
  findById: (id: string) =>
    ChatConversation.findUnique({
      where: { id },
      include: { customer: customerSelect },
    }),
  // senderAdmin is included so the back office can always tell which admin
  // actually sent a given reply, even though a customer-facing surface would
  // show the company's name instead.
  findMessages: (conversationId: string) =>
    ChatMessage.findMany({
      where: { conversationId },
      include: { senderAdmin: adminSelect, attachments: attachmentsInclude },
      orderBy: { createdAt: 'asc' },
    }),
  // Customer-facing history read — scoped to conversations that customer
  // actually owns (never trusts the :id in the URL alone), optionally only
  // what arrived after a message they've already seen (for polling).
  findMessagesForCustomer: async (customerId: string, conversationId: string, afterId?: string) => {
    const conversation = await ChatConversation.findFirst({ where: { id: conversationId, customerId } })
    if (!conversation) return null
    let afterCreatedAt: Date | undefined
    if (afterId) {
      const afterMessage = await ChatMessage.findUnique({ where: { id: afterId }, select: { createdAt: true } })
      afterCreatedAt = afterMessage?.createdAt
    }
    return ChatMessage.findMany({
      where: { conversationId, ...(afterCreatedAt ? { createdAt: { gt: afterCreatedAt } } : {}) },
      include: { senderAdmin: adminSelect, attachments: attachmentsInclude },
      orderBy: { createdAt: 'asc' },
    })
  },
  // Logged-in customer always has (at most) one conversation — find it, or
  // start one on their very first message. Replaces the old guest-only
  // "create or resume by conversationId" flow now that chat requires login.
  ensureConversationForCustomer: async (customerId: string) => {
    const existing = await ChatConversation.findUnique({ where: { customerId } })
    return existing ?? ChatConversation.create({ data: { customerId } })
  },
  // Customer messages bump unreadCount; an admin reply always resets it back
  // to 0 (the thread is caught up as of the admin's own reply). Any admin can
  // reply to any conversation — there's no ownership/claim to check.
  appendMessage: (
    conversationId: string,
    sender: ChatSender,
    content: string,
    senderAdminId?: string,
    attachments: IncomingAttachment[] = [],
    spec?: unknown,
  ) =>
    // Transactional client (tx) is its own scoped delegate, separate from the
    // module-level ChatConversation/ChatMessage accessors above.
    prisma.$transaction(async (tx) => {
      const message = await tx.chatMessage.create({
        data: {
          conversationId,
          sender,
          content,
          senderAdminId,
          spec: spec as any,
          attachments: { create: attachments },
        },
        include: { senderAdmin: adminSelect, attachments: attachmentsInclude },
      })

      await tx.chatConversation.update({
        where: { id: conversationId },
        data: {
          lastMessageAt: message.createdAt,
          unreadCount: sender === 'customer' ? { increment: 1 } : 0,
        },
      })
      return message
    }),
  markRead: (conversationId: string) =>
    ChatConversation.update({ where: { id: conversationId }, data: { unreadCount: 0 } }),
  // A personal "what you did today" count for the dashboard — not an
  // assignment/ownership check, just how many replies this admin happened to
  // send (any admin can reply to any conversation, see appendMessage above).
  countRepliesToday: (adminId: string) => {
    const startOfToday = new Date(new Date().setHours(0, 0, 0, 0))
    return ChatMessage.count({ where: { senderAdminId: adminId, sender: 'admin', createdAt: { gte: startOfToday } } })
  },
  // For the Topbar bell: total unread across every conversation, plus the id
  // of the one conversation to jump straight to when it's the only one open.
  unreadSummary: async () => {
    const unread = await ChatConversation.findMany({
      where: { unreadCount: { gt: 0 } },
      select: { id: true, unreadCount: true },
    })
    return {
      total: unread.reduce((sum, c) => sum + c.unreadCount, 0),
      soleConversationId: unread.length === 1 ? unread[0].id : null,
    }
  },
  // "Online" = the same cheap signal authMiddleware already stamps on every
  // admin request (lastActiveAt) — true if anyone who can actually reply to
  // chat (sales_staff or super_admin) has been active in the last 5 minutes.
  isSupportOnline: async () => {
    const recentlyActive = await prisma.adminAccount.count({
      where: {
        role: { in: ['sales_staff', 'super_admin'] },
        status: 'active',
        lastActiveAt: { gte: new Date(Date.now() - 5 * 60_000) },
      },
    })
    return recentlyActive > 0
  },
  // Real median-ish reply time: time from each of the last 20 admin replies
  // back to the customer message it answered, averaged. Undefined (not 0)
  // when there's no history yet — the frontend then just omits the estimate.
  averageReplyTimeMinutes: async () => {
    const recentReplies = await ChatMessage.findMany({
      where: { sender: 'admin' },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { conversationId: true, createdAt: true },
    })
    if (recentReplies.length === 0) return undefined

    const diffsMinutes = await Promise.all(
      recentReplies.map(async (reply) => {
        const precedingCustomerMessage = await ChatMessage.findFirst({
          where: { conversationId: reply.conversationId, sender: 'customer', createdAt: { lt: reply.createdAt } },
          orderBy: { createdAt: 'desc' },
          select: { createdAt: true },
        })
        if (!precedingCustomerMessage) return null
        return (reply.createdAt.getTime() - precedingCustomerMessage.createdAt.getTime()) / 60_000
      }),
    )
    const valid = diffsMinutes.filter((d): d is number => d !== null)
    if (valid.length === 0) return undefined
    return Math.round(valid.reduce((sum, d) => sum + d, 0) / valid.length)
  },
}
