import { db } from '../db';
import { messages, InsertMessage, insertMessageSchema, users } from '../db/schema';
import { eq, and, or, desc, sql } from 'drizzle-orm';
import { z } from 'zod';

type CreateMessageInput = z.infer<typeof insertMessageSchema>;

export class MessageRepository {
  async create(data: CreateMessageInput) {
    const [message] = await db
      .insert(messages)
      .values(data as InsertMessage)
      .returning();
    return message;
  }

  async getConversation(userId1: string, userId2: string, productId?: string) {
    let condition = and(
      or(
        and(eq(messages.senderId, userId1), eq(messages.receiverId, userId2)),
        and(eq(messages.senderId, userId2), eq(messages.receiverId, userId1))
      )
    );

    if (productId) {
      condition = and(condition, eq(messages.productId, productId)) as typeof condition;
    }

    return await db
      .select()
      .from(messages)
      .where(condition)
      .orderBy(messages.createdAt);
  }

  async getConversationList(userId: string) {
    // Get all messages involving the user
    const result = await db
      .select({
        message: messages,
        sender: {
          id: users.id,
          name: users.name,
          avatar: users.avatar,
        },
      })
      .from(messages)
      .leftJoin(users, eq(messages.senderId, users.id))
      .where(or(eq(messages.senderId, userId), eq(messages.receiverId, userId)))
      .orderBy(desc(messages.createdAt));

    // Filter to get only the latest message per conversation
    const seenConversations = new Set<string>();
    const filteredResult = result.filter(item => {
      const otherUserId = item.message.senderId === userId ? item.message.receiverId : item.message.senderId;
      if (seenConversations.has(otherUserId)) {
        return false;
      }
      seenConversations.add(otherUserId);
      return true;
    });

    return filteredResult;
  }

  async markAsRead(senderId: string, receiverId: string) {
    await db
      .update(messages)
      .set({ isRead: true })
      .where(and(eq(messages.senderId, senderId), eq(messages.receiverId, receiverId)));
  }

  async countUnread(userId: string) {
    try {
      const result = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(messages)
        .where(and(eq(messages.receiverId, userId), eq(messages.isRead, false)));
      return result[0]?.count ?? 0;
    } catch (error) {
      console.error('Error counting unread messages:', error);
      return 0;
    }
  }
}

export const messageRepository = new MessageRepository();
