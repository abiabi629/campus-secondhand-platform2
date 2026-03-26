const { db } = require('./dist/backend/db');
const { messages, users } = require('./dist/backend/db/schema');
const { eq, or, desc } = require('drizzle-orm');

// Test function to verify getConversationList functionality
async function testGetConversationList() {
  console.log('Testing getConversationList functionality...');
  
  // Create test users
  const user1 = await db.insert(users).values({
    id: 'user1',
    name: 'User 1',
    email: 'user1@example.com',
    password: 'password123',
    role: 'user',
    isVerified: true,
    verificationStatus: 'approved',
    creditScore: 50,
    isBanned: false
  }).returning();
  
  const user2 = await db.insert(users).values({
    id: 'user2',
    name: 'User 2',
    email: 'user2@example.com',
    password: 'password123',
    role: 'user',
    isVerified: true,
    verificationStatus: 'approved',
    creditScore: 50,
    isBanned: false
  }).returning();
  
  const user3 = await db.insert(users).values({
    id: 'user3',
    name: 'User 3',
    email: 'user3@example.com',
    password: 'password123',
    role: 'user',
    isVerified: true,
    verificationStatus: 'approved',
    creditScore: 50,
    isBanned: false
  }).returning();
  
  console.log('Created test users:', user1, user2, user3);
  
  // Create test messages
  const message1 = await db.insert(messages).values({
    id: 'msg1',
    senderId: 'user1',
    receiverId: 'user2',
    content: 'Hello from User 1 to User 2',
    isRead: false
  }).returning();
  
  const message2 = await db.insert(messages).values({
    id: 'msg2',
    senderId: 'user2',
    receiverId: 'user1',
    content: 'Hello back from User 2 to User 1',
    isRead: false
  }).returning();
  
  const message3 = await db.insert(messages).values({
    id: 'msg3',
    senderId: 'user1',
    receiverId: 'user3',
    content: 'Hello from User 1 to User 3',
    isRead: false
  }).returning();
  
  console.log('Created test messages:', message1, message2, message3);
  
  // Test getConversationList for user1
  console.log('\nTesting getConversationList for user1...');
  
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
    .where(or(eq(messages.senderId, 'user1'), eq(messages.receiverId, 'user1')))
    .orderBy(desc(messages.createdAt));
  
  console.log('Raw result:', result);
  
  // Filter to get only the latest message per conversation
  const seenConversations = new Set();
  const filteredResult = result.filter(item => {
    const otherUserId = item.message.senderId === 'user1' ? item.message.receiverId : item.message.senderId;
    if (seenConversations.has(otherUserId)) {
      return false;
    }
    seenConversations.add(otherUserId);
    return true;
  });
  
  console.log('Filtered result:', filteredResult);
  
  console.log('\nTest completed!');
}

// Run the test
testGetConversationList().catch(console.error);
