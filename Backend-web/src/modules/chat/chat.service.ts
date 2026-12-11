import { chatRepository, type IncomingAttachment } from './chat.repository'

export const chatService = {
  listConversations: () => chatRepository.findConversations(),
  getConversation: (conversationId: string) => chatRepository.findById(conversationId),
  getMessages: (conversationId: string) => chatRepository.findMessages(conversationId),
  reply: (conversationId: string, adminId: string, content: string, attachments: IncomingAttachment[] = []) =>
    chatRepository.appendMessage(conversationId, 'admin', content, adminId, attachments),
  markRead: (conversationId: string) => chatRepository.markRead(conversationId),
  unreadSummary: () => chatRepository.unreadSummary(),
  countMyRepliesToday: (adminId: string) => chatRepository.countRepliesToday(adminId),
  // Logged-in customer side (frontendweb's support-chat widget) below.
  ensureConversation: (customerId: string) => chatRepository.ensureConversationForCustomer(customerId),
  getMessagesForCustomer: (customerId: string, conversationId: string, afterId?: string) =>
    chatRepository.findMessagesForCustomer(customerId, conversationId, afterId),
  // First message from a given customer opens their one running thread.
  receiveFromCustomer: async (customerId: string, content: string, attachments: IncomingAttachment[] = [], spec?: unknown) => {
    const conversation = await chatRepository.ensureConversationForCustomer(customerId)
    return chatRepository.appendMessage(conversation.id, 'customer', content, undefined, attachments, spec)
  },
  getSupportStatus: async () => {
    const [online, replyTimeMinutes] = await Promise.all([
      chatRepository.isSupportOnline(),
      chatRepository.averageReplyTimeMinutes(),
    ])
    return { availability: online ? ('online' as const) : ('offline' as const), replyTimeMinutes }
  },
}
