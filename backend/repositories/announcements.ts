import { db } from '../db';
import { announcements, InsertAnnouncement, insertAnnouncementSchema } from '../db/schema';
import { eq, desc } from 'drizzle-orm';
import { z } from 'zod';

type CreateAnnouncementInput = z.infer<typeof insertAnnouncementSchema>;

export class AnnouncementRepository {
  async create(data: CreateAnnouncementInput) {
    const [announcement] = await db
      .insert(announcements)
      .values(data as InsertAnnouncement)
      .returning();
    return announcement;
  }

  async findActive() {
    return await db
      .select()
      .from(announcements)
      .where(eq(announcements.isActive, true));
  }

  async findAll() {
    return await db
      .select()
      .from(announcements);
  }

  async update(id: string, data: Partial<InsertAnnouncement>) {
    const [announcement] = await db
      .update(announcements)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(announcements.id, id))
      .returning();
    return announcement;
  }

  async delete(id: string) {
    const result = await db.delete(announcements).where(eq(announcements.id, id)).returning();
    return result.length > 0;
  }
}

export const announcementRepository = new AnnouncementRepository();
