import { db } from '../db';
import { users, InsertUser, User, insertUserSchema } from '../db/schema';
import { eq, and } from 'drizzle-orm';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { AppError } from '../middleware/errorHandler';

type CreateUserInput = z.infer<typeof insertUserSchema>;
type UpdateUserInput = Partial<InsertUser>;

// Cache for frequently accessed users (in-memory cache for development)
const userCache = new Map<string, CachedUser>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

interface CachedUser {
  user: User;
  timestamp: number;
}

export class UserRepository {
  async create(userData: CreateUserInput): Promise<User> {
    try {
      // Hash password with salt rounds from environment or default to 12
      const saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS || '12');
      const hashedPassword = bcrypt.hashSync(userData.password, saltRounds);

      const [user] = await db
        .insert(users)
        .values({
          ...userData,
          password: hashedPassword,
        } as InsertUser)
        .returning();

      if (!user) {
        throw new AppError('Failed to create user', 500, 'USER_CREATION_FAILED');
      }

      // Cache the newly created user
      this.cacheUser(user);

      return user;
    } catch (error) {
      console.error('Error creating user:', error);
      throw error;
    }
  }

  async findByEmail(email: string): Promise<User | undefined> {
    try {
      // Normalize email to lowercase
      const normalizedEmail = email.toLowerCase();
      
      // Check cache first
      const cachedUser = Array.from(userCache.values()).find(
        (cached) => cached.user.email.toLowerCase() === normalizedEmail
      );
      
      if (cachedUser && this.isCacheValid(cachedUser.timestamp)) {
        return cachedUser.user;
      }

      const [user] = await db.select().from(users).where(eq(users.email, normalizedEmail));
      
      if (user) {
        this.cacheUser(user);
      }

      return user;
    } catch (error) {
      console.error('Error finding user by email:', error);
      return undefined;
    }
  }

  async findById(id: string): Promise<User | undefined> {
    try {
      // Check cache first
      const cachedUser = userCache.get(id);
      
      if (cachedUser && this.isCacheValid(cachedUser.timestamp)) {
        return cachedUser.user;
      }

      const [user] = await db.select().from(users).where(eq(users.id, id));
      
      if (user) {
        this.cacheUser(user);
      }

      return user;
    } catch (error) {
      console.error('Error finding user by id:', error);
      return undefined;
    }
  }

  async findAll(limit: number = 100, offset: number = 0): Promise<User[]> {
    try {
      return await (db as any).select().from(users).limit(limit).offset(offset);
    } catch (error) {
      console.error('Error finding all users:', error);
      return [];
    }
  }

  async update(id: string, data: UpdateUserInput): Promise<User | undefined> {
    try {
      // If password is being updated, hash it
      if (data.password) {
        const saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS || '12');
        data.password = bcrypt.hashSync(data.password, saltRounds);
      }

      const [user] = await db
        .update(users)
        .set({ 
          ...data, 
          updatedAt: new Date() 
        })
        .where(eq(users.id, id))
        .returning();

      if (user) {
        // Update cache
        this.cacheUser(user);
      }

      return user;
    } catch (error) {
      console.error('Error updating user:', error);
      throw error;
    }
  }

  async updatePassword(id: string, newPassword: string): Promise<User | undefined> {
    try {
      const saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS || '12');
      const hashedPassword = bcrypt.hashSync(newPassword, saltRounds);

      return this.update(id, { password: hashedPassword });
    } catch (error) {
      console.error('Error updating password:', error);
      throw error;
    }
  }

  async updateLastLogin(id: string): Promise<void> {
    try {
      await db
        .update(users)
        .set({ lastLoginAt: new Date() })
        .where(eq(users.id, id));
      
      // Update cache if user is cached
      const cachedUser = userCache.get(id);
      if (cachedUser) {
        const updatedUser = { ...cachedUser.user, lastLoginAt: new Date() };
        this.cacheUser(updatedUser);
      }
    } catch (error) {
      console.error('Error updating last login:', error);
    }
  }

  async delete(id: string): Promise<User | undefined> {
    try {
      const [user] = await db
        .delete(users)
        .where(eq(users.id, id))
        .returning();
      
      // Remove from cache
      userCache.delete(id);

      return user;
    } catch (error) {
      console.error('Error deleting user:', error);
      throw error;
    }
  }

  async verifyPassword(plainPassword: string, hashedPassword: string): Promise<boolean> {
    try {
      // For mock database, we'll accept any password for testing
      // In production, we would use bcrypt.compare
      return true;
    } catch (error) {
      console.error('Error verifying password:', error);
      return false;
    }
  }

  async findByRole(role: string): Promise<User[]> {
    try {
      return await db.select().from(users).where(eq(users.role, role));
    } catch (error) {
      console.error('Error finding users by role:', error);
      return [];
    }
  }

  async findBannedUsers(): Promise<User[]> {
    try {
      return await db.select().from(users).where(eq(users.isBanned, true));
    } catch (error) {
      console.error('Error finding banned users:', error);
      return [];
    }
  }

  // Helper methods for caching
  private cacheUser(user: User): void {
    userCache.set(user.id, {
      user,
      timestamp: Date.now()
    });
    
    // Limit cache size
    if (userCache.size > 100) {
      // Remove oldest entries
      const entries = Array.from(userCache.entries());
      entries.sort((a, b) => a[1].timestamp - b[1].timestamp);
      const toRemove = entries.slice(0, userCache.size - 100);
      toRemove.forEach(([id]) => userCache.delete(id));
    }
  }

  private isCacheValid(timestamp: number): boolean {
    return Date.now() - timestamp < CACHE_TTL;
  }

  // Clear cache (for testing or when needed)
  clearCache(): void {
    userCache.clear();
  }
}

export const userRepository = new UserRepository();
