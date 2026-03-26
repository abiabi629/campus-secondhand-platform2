import { pgTable, text, timestamp, integer, boolean, decimal, index } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { createInsertSchema, createSelectSchema } from 'drizzle-zod';
import { z } from 'zod';

// ============================================
// Users Table
// ============================================
export const users = pgTable('Users', {
  id: text('id')
    .primaryKey()
    .default(sql`gen_random_uuid()`)
    .notNull(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  password: text('password').notNull(),
  avatar: text('avatar'),
  phone: text('phone'),
  studentId: text('student_id'),
  role: text('role').notNull().default('user'), // 'user' | 'admin'
  isVerified: boolean('is_verified').notNull().default(false),
  verificationStatus: text('verification_status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
  creditScore: integer('credit_score').notNull().default(50),
  isBanned: boolean('is_banned').notNull().default(false),
  lastLoginAt: timestamp('last_login_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// User schemas with enhanced validation
export const insertUserSchema = createInsertSchema(users, {
  name: z.string().min(1, 'Name is required').max(100, 'Name must be less than 100 characters'),
  email: z.string().email('Please enter a valid email address').toLowerCase(),
  password: z.string()
    .min(6, 'Password must be at least 6 characters'),
  phone: z.string().optional().refine((val) => !val || /^\d{11}$/.test(val), 'Phone number must be 11 digits'),
  studentId: z.string().optional().refine((val) => !val || /^\d{8,12}$/.test(val), 'Student ID must be 8-12 digits'),
  role: z.enum(['user', 'admin']).optional(),
});

export const updateUserSchema = insertUserSchema.partial();

export const loginUserSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export const signupUserSchema = insertUserSchema
  .extend({
    confirmPassword: z.string()
      .min(6, 'Confirm password must be at least 6 characters'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

// Select schema for safe response
export const selectUserSchema = createSelectSchema(users).omit({ password: true });

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type LoginUserInput = z.infer<typeof loginUserSchema>;
export type SignupUserInput = z.infer<typeof signupUserSchema>;
export type UserResponse = z.infer<typeof selectUserSchema>;

// ============================================
// Products Table
// ============================================
export const products = pgTable('Products', {
  id: text('id')
    .primaryKey()
    .default(sql`gen_random_uuid()`)
    .notNull(),
  sellerId: text('seller_id').notNull().references(() => users.id),
  title: text('title').notNull(),
  description: text('description').notNull(),
  price: decimal('price', { precision: 10, scale: 2 }).notNull(),
  originalPrice: decimal('original_price', { precision: 10, scale: 2 }),
  category: text('category').notNull(), // 'books' | 'electronics' | 'daily' | 'sports' | 'beauty' | 'other'
  condition: text('condition').notNull(), // 'new' | 'like-new' | 'used' | 'damaged'
  tradeMethod: text('trade_method').notNull().default('face'), // 'face' | 'delivery'
  tradeLocation: text('trade_location'),
  images: text('images').notNull().default('[]'), // JSON array of image URLs
  status: text('status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected' | 'sold' | 'removed'
  rejectReason: text('reject_reason'),
  viewCount: integer('view_count').notNull().default(0),
  isFeatured: boolean('is_featured').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Product schemas with enhanced validation
export const insertProductSchema = createInsertSchema(products, {
  title: z.string().min(1, 'Title is required').max(100, 'Title must be less than 100 characters'),
  description: z.string().min(1, 'Description is required').max(1000, 'Description must be less than 1000 characters'),
  price: z.coerce.string().refine((val) => {
    const num = parseFloat(val);
    return !isNaN(num) && num > 0;
  }, 'Price must be a positive number'),
  originalPrice: z.coerce.string().optional().refine((val) => {
    if (!val) return true;
    const num = parseFloat(val);
    return !isNaN(num) && num > 0;
  }, 'Original price must be a positive number'),
  category: z.enum(['books', 'electronics', 'daily', 'sports', 'beauty', 'other']),
  condition: z.enum(['new', 'like-new', 'used', 'damaged']),
  tradeMethod: z.enum(['face', 'delivery']).optional(),
  tradeLocation: z.string().optional().refine((val) => !val || val.length <= 200, 'Trade location must be less than 200 characters'),
  images: z.string().optional(),
});

export const updateProductSchema = insertProductSchema.partial();

// Select schema for safe response
export const selectProductSchema = createSelectSchema(products);

export type Product = typeof products.$inferSelect;
export type InsertProduct = typeof products.$inferInsert;
export type ProductResponse = z.infer<typeof selectProductSchema>;

// ============================================
// Messages Table
// ============================================
export const messages = pgTable('Messages', {
  id: text('id')
    .primaryKey()
    .default(sql`gen_random_uuid()`)
    .notNull(),
  senderId: text('sender_id').notNull().references(() => users.id),
  receiverId: text('receiver_id').notNull().references(() => users.id),
  productId: text('product_id').references(() => products.id),
  content: text('content').notNull(),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  idxMessagesSenderId: index('idx_messages_sender_id').on(table.senderId),
  idxMessagesReceiverId: index('idx_messages_receiver_id').on(table.receiverId),
  idxMessagesSenderReceiver: index('idx_messages_sender_receiver').on(table.senderId, table.receiverId),
  idxMessagesReceiverRead: index('idx_messages_receiver_read').on(table.receiverId, table.isRead),
  idxMessagesCreatedAt: index('idx_messages_created_at').on(table.createdAt),
}));

// Message schemas with enhanced validation
export const insertMessageSchema = createInsertSchema(messages, {
  content: z.string().min(1, 'Message content is required').max(1000, 'Message content must be less than 1000 characters'),
  senderId: z.string().uuid('Invalid sender ID'),
  receiverId: z.string().uuid('Invalid receiver ID'),
  productId: z.string().optional().refine((val) => !val || /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(val), 'Invalid product ID'),
});

// Select schema for safe response
export const selectMessageSchema = createSelectSchema(messages);

export type Message = typeof messages.$inferSelect;
export type InsertMessage = typeof messages.$inferInsert;
export type MessageResponse = z.infer<typeof selectMessageSchema>;

// ============================================
// Reports Table
// ============================================
export const reports = pgTable('Reports', {
  id: text('id')
    .primaryKey()
    .default(sql`gen_random_uuid()`)
    .notNull(),
  reporterId: text('reporter_id').notNull().references(() => users.id),
  productId: text('product_id').references(() => products.id),
  reportedUserId: text('reported_user_id').references(() => users.id),
  reason: text('reason').notNull(), // 'fake' | 'fraud' | 'prohibited' | 'other'
  description: text('description'),
  status: text('status').notNull().default('pending'), // 'pending' | 'resolved' | 'dismissed'
  adminNote: text('admin_note'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Report schemas with enhanced validation
export const insertReportSchema = createInsertSchema(reports, {
  reason: z.enum(['fake', 'fraud', 'prohibited', 'other']),
  description: z.string().optional().refine((val) => !val || val.length <= 500, 'Description must be less than 500 characters'),
  reporterId: z.string().uuid('Invalid reporter ID'),
  productId: z.string().optional().refine((val) => !val || /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(val), 'Invalid product ID'),
  reportedUserId: z.string().optional().refine((val) => !val || /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(val), 'Invalid reported user ID'),
});

// Select schema for safe response
export const selectReportSchema = createSelectSchema(reports);

export type Report = typeof reports.$inferSelect;
export type InsertReport = typeof reports.$inferInsert;
export type ReportResponse = z.infer<typeof selectReportSchema>;

// ============================================
// Announcements Table
// ============================================
export const announcements = pgTable('Announcements', {
  id: text('id')
    .primaryKey()
    .default(sql`gen_random_uuid()`)
    .notNull(),
  authorId: text('author_id').notNull().references(() => users.id),
  title: text('title').notNull(),
  content: text('content').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Announcement schemas with enhanced validation
export const insertAnnouncementSchema = createInsertSchema(announcements, {
  title: z.string().min(1, 'Title is required').max(100, 'Title must be less than 100 characters'),
  content: z.string().min(1, 'Content is required').max(2000, 'Content must be less than 2000 characters'),
  authorId: z.string().uuid('Invalid author ID'),
});

// Select schema for safe response
export const selectAnnouncementSchema = createSelectSchema(announcements);

export type Announcement = typeof announcements.$inferSelect;
export type InsertAnnouncement = typeof announcements.$inferInsert;
export type AnnouncementResponse = z.infer<typeof selectAnnouncementSchema>;

// ============================================
// Favorites Table
// ============================================
export const favorites = pgTable('Favorites', {
  id: text('id')
    .primaryKey()
    .default(sql`gen_random_uuid()`)
    .notNull(),
  userId: text('user_id').notNull().references(() => users.id),
  productId: text('product_id').notNull().references(() => products.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Favorite schemas with enhanced validation
export const insertFavoriteSchema = createInsertSchema(favorites, {
  userId: z.string().uuid('Invalid user ID'),
  productId: z.string().uuid('Invalid product ID'),
});

// Select schema for safe response
export const selectFavoriteSchema = createSelectSchema(favorites);

export type Favorite = typeof favorites.$inferSelect;
export type InsertFavorite = typeof favorites.$inferInsert;
export type FavoriteResponse = z.infer<typeof selectFavoriteSchema>;

// ============================================
// Uploads Table
// ============================================
export const uploads = pgTable('Uploads', {
  id: text('id')
    .primaryKey()
    .default(sql`gen_random_uuid()`)
    .notNull(),
  fileName: text('file_name').notNull(),
  fileSize: integer('file_size').notNull(),
  fileType: text('file_type').notNull(),
  s3Key: text('s3_key').notNull(),
  s3Url: text('s3_url').notNull(),
  uploadId: text('upload_id'),
  status: text('status').notNull().default('pending'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Upload schemas with enhanced validation
export const insertUploadSchema = createInsertSchema(uploads, {
  fileName: z.string().min(1, 'File name is required').max(255, 'File name must be less than 255 characters'),
  fileSize: z.number().int().positive('File size must be positive').max(104857600, 'File size must be less than 100MB'), // 100MB limit
  fileType: z.string().min(1, 'File type is required').refine((type) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    return allowedTypes.includes(type);
  }, 'Only image files (JPEG, PNG, GIF, WebP) are allowed'),
  s3Key: z.string().min(1, 'S3 key is required'),
  s3Url: z.string().url('Invalid S3 URL'),
  uploadId: z.string().optional(),
  status: z.enum(['pending', 'uploading', 'completed', 'failed']).optional(),
});

export const updateUploadSchema = insertUploadSchema.partial();

// Select schema for safe response
export const selectUploadSchema = createSelectSchema(uploads);

export type Upload = typeof uploads.$inferSelect;
export type InsertUpload = typeof uploads.$inferInsert;
export type UploadResponse = z.infer<typeof selectUploadSchema>;
