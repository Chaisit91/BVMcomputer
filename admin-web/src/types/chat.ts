export type ChatSender = 'customer' | 'admin'

export interface ChatMessageAttachment {
  id: string
  url: string
  fileName: string
  contentType: string
  fileSizeBytes: number
}

/** One line of a PC spec the customer shared inline, straight from their build/upgrade picks. */
export interface ChatSharedSpecItem {
  field: string
  label: string
  value: string
  productId?: string
  sku?: string
}

export interface ChatMessage {
  id: string
  sender: ChatSender
  content: string
  createdAt: string
  // Who actually sent an admin-side message — shown here in the back office
  // for accountability; a customer-facing surface would show the company's
  // name instead, never this.
  senderAdminName: string | null
  attachments: ChatMessageAttachment[]
  // Set instead of a normal text message when the customer shared a spec
  // (from จัดสเปคคอม / อัปเกรดคอม) directly in the chat.
  spec?: ChatSharedSpecItem[]
}

export interface ChatConversation {
  id: string
  customerId: string
  customerName: string
  customerCode: string
  lastMessageAt: string
  lastMessagePreview: string
  unreadCount: number
}

export interface ChatUnreadSummary {
  total: number
  soleConversationId: string | null
}
