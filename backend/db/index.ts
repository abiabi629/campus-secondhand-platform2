import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { config } from 'dotenv';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';

// Ensure environment variables are loaded
config({
  path: '.env',
  debug: process.env.NODE_ENV === 'development'
});

// Type definition for mock database
interface MockDatabase {
  insert: (table: any) => {
    values: (data: any) => {
      returning: () => Promise<any[]>;
    };
  };
  select: (columns?: any) => {
    from: (table: any) => {
      leftJoin: (joinTable: any, onCondition: any) => any;
      where: (condition: any) => any;
      orderBy: (field: any, direction?: 'asc' | 'desc') => any;
      limit: (limit: number) => any;
      offset: (offset: number) => any;
      groupBy: (field: any) => any;
      execute: () => Promise<any[]>;
    };
  };
  update: (table: any) => {
    set: (data: any) => {
      where: (condition: any) => {
        returning: () => Promise<any[]>;
        execute: () => Promise<any[]>;
      };
    };
  };
  delete: (table: any) => {
    where: (condition: any) => {
      returning: () => Promise<any[]>;
    };
  };
}

// Type definition for database
let db: PostgresJsDatabase<any> | MockDatabase;

// Always use mock database for development to avoid connection issues
console.warn('Using mock database for development');
db = createMockDatabase();

// Mock database implementation for development
function createMockDatabase(): MockDatabase {
  const mockData = {
    users: [] as any[],
    products: [] as any[],
    messages: [] as any[],
    reports: [] as any[],
    announcements: [] as any[],
    favorites: [] as any[],
    uploads: [] as any[]
  };

  return {
    insert: (table: any) => {
      return {
        values: (data: any) => {
          return {
            returning: async () => {
              const id = Math.random().toString(36).slice(2, 11);
              const newItem = { id, ...data, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
              // Determine table name based on data structure
              let tableName = 'products';
              
              // Check if data has senderId and receiverId (messages table)
              if (data.senderId && data.receiverId) {
                tableName = 'messages';
              }
              // Check if data has email and password (users table)
              else if (data.email && data.password) {
                tableName = 'users';
              }
              // Check if data has title and description (products table)
              else if (data.title && data.description) {
                tableName = 'products';
              }
              
              console.log('Creating item in table:', tableName);
              console.log('New item:', newItem);
              // Add to mock data
              if (mockData[tableName as keyof typeof mockData]) {
                mockData[tableName as keyof typeof mockData].push(newItem);
                console.log('Item added to mock data. Current count:', mockData[tableName as keyof typeof mockData].length);
              } else {
                console.warn('Table not found in mock data:', tableName);
              }
              return [newItem];
            }
          };
        }
      };
    },
    select: (columns?: any) => {
      return {
        from: (table: any) => {
          let currentTable = table;
          let joinData: any[] = [];
          let whereCondition: any = null;
          let orderByField: any = null;
          let orderByDirection: 'asc' | 'desc' = 'asc';
          let limitValue: number | null = null;
          let offsetValue: number | null = null;
          let groupByField: any = null;

          const executeQuery = async () => {
            console.log('Executing query...');
            console.log('Current table:', currentTable);
            
            // Convert table name to lowercase for case-insensitive comparison
            let tableName = Object.keys(mockData).find(key => key === (currentTable._tableName || '').toLowerCase());
            console.log('Determined table name:', tableName);
            
            // If no table name found, try to determine based on join data or other factors
            if (!tableName) {
              // Check if we're joining with users table (likely messages table)
              if (joinData.length > 0) {
                console.log('No table name found, checking join data:', joinData);
                tableName = 'messages';
              } else {
                return [];
              }
            }

            console.log('Using table:', tableName);
            console.log('Items in table before filtering:', mockData[tableName as keyof typeof mockData].length);
            let items = [...mockData[tableName as keyof typeof mockData]];

            // Apply where condition
            if (whereCondition) {
              console.log('Applying where condition:', whereCondition);
              items = items.filter((item: any) => {
                // Handle or condition
                if (whereCondition && typeof whereCondition === 'object' && whereCondition.or) {
                  const conditions = whereCondition.or;
                  if (Array.isArray(conditions)) {
                    console.log('Processing OR conditions:', conditions);
                    return conditions.some((condition: any) => {
                      // Check for senderId condition
                      if (condition.senderId && typeof condition.senderId === 'object' && condition.senderId.equals) {
                        console.log('Checking senderId condition:', item.senderId, '===', condition.senderId.equals);
                        return item.senderId === condition.senderId.equals;
                      }
                      // Check for receiverId condition
                      if (condition.receiverId && typeof condition.receiverId === 'object' && condition.receiverId.equals) {
                        console.log('Checking receiverId condition:', item.receiverId, '===', condition.receiverId.equals);
                        return item.receiverId === condition.receiverId.equals;
                      }
                      return true;
                    });
                  }
                }
                // Handle and condition
                else if (whereCondition && typeof whereCondition === 'object' && whereCondition.and) {
                  const conditions = whereCondition.and;
                  if (Array.isArray(conditions)) {
                    return conditions.every((condition: any) => {
                      // Check for receiverId condition
                      if (condition.receiverId && typeof condition.receiverId === 'object' && condition.receiverId.equals) {
                        return item.receiverId === condition.receiverId.equals;
                      }
                      // Check for isRead condition
                      if (condition.isRead !== undefined) {
                        return item.isRead === condition.isRead;
                      }
                      // Check for email condition
                      if (condition.email && typeof condition.email === 'object' && condition.email.equals) {
                        return item.email.toLowerCase() === condition.email.equals.toLowerCase();
                      }
                      // Check for id condition
                      if (condition.id && typeof condition.id === 'object' && condition.id.equals) {
                        return item.id === condition.id.equals;
                      }
                      // Check for sellerId condition
                      if (condition.sellerId && typeof condition.sellerId === 'object' && condition.sellerId.equals) {
                        return item.sellerId === condition.sellerId.equals;
                      }
                      return true;
                    });
                  }
                }
                // Handle single conditions
                else if (whereCondition && typeof whereCondition === 'object') {
                  // Check for email condition
                  const emailCondition = (whereCondition as any).email;
                  if (emailCondition && typeof emailCondition === 'object' && emailCondition.equals) {
                    return item.email.toLowerCase() === emailCondition.equals.toLowerCase();
                  }
                  // Check for id condition
                  const idCondition = (whereCondition as any).id;
                  if (idCondition && typeof idCondition === 'object' && idCondition.equals) {
                    return item.id === idCondition.equals;
                  }
                  // Check for receiverId condition
                  const receiverIdCondition = (whereCondition as any).receiverId;
                  if (receiverIdCondition && typeof receiverIdCondition === 'object' && receiverIdCondition.equals) {
                    return item.receiverId === receiverIdCondition.equals;
                  }
                  // Check for isRead condition
                  const isReadCondition = (whereCondition as any).isRead;
                  if (isReadCondition !== undefined) {
                    return item.isRead === isReadCondition;
                  }
                  // Check for sellerId condition
                  const sellerIdCondition = (whereCondition as any).sellerId;
                  if (sellerIdCondition && typeof sellerIdCondition === 'object' && sellerIdCondition.equals) {
                    return item.sellerId === sellerIdCondition.equals;
                  }
                }
                return true;
              });
              console.log('Items after filtering:', items.length);
            }

            // Apply joins
            if (joinData.length > 0) {
              console.log('Applying joins:', joinData.length);
              items = items.map((item: any) => {
                const result: any = { ...item };
                joinData.forEach((join) => {
                  // Get join table name
                  let joinTableName = 'users';
                  
                  // Check if join table has a name property
                  if (join.table.name && typeof join.table.name === 'string') {
                    joinTableName = join.table.name.toLowerCase();
                  }
                  // Check if join table has a _tableName property
                  else if (join.table._tableName && typeof join.table._tableName === 'string') {
                    joinTableName = join.table._tableName.toLowerCase();
                  }
                  // Check if join table has a Symbol(drizzle:Name) property
                  else if (join.table[Symbol.for('drizzle:Name')]) {
                    joinTableName = join.table[Symbol.for('drizzle:Name')].toLowerCase();
                  }
                  
                  console.log('Joining with table:', joinTableName);
                  
                  if (mockData[joinTableName as keyof typeof mockData]) {
                    const joinItems = mockData[joinTableName as keyof typeof mockData];
                    console.log('Join items count:', joinItems.length);
                    // Simple join logic for mock data
                    const joinedItem = joinItems.find((joinItem: any) => {
                      // For messages table, join on senderId
                      if (tableName === 'messages' && joinTableName === 'users') {
                        console.log('Checking join condition:', joinItem.id, '===', item.senderId);
                        return joinItem.id === item.senderId;
                      }
                      // For other tables, join on common id fields
                      return joinItem.id === item[joinTableName + 'Id'] || 
                             joinItem.id === item.sellerId ||
                             joinItem.id === item.userId;
                    });
                    if (joinedItem) {
                      console.log('Found joined item:', joinedItem.id);
                      // For messages table, use 'sender' as the key
                      if (tableName === 'messages' && joinTableName === 'users') {
                        result.sender = joinedItem;
                      } else {
                        result[joinTableName] = joinedItem;
                      }
                    } else {
                      console.log('No joined item found');
                    }
                  } else {
                    console.log('Join table not found:', joinTableName);
                  }
                });
                return result;
              });
              console.log('Items after joining:', items.length);
            }

            // Apply order by
            if (orderByField) {
              console.log('Applying order by:', orderByField);
              items.sort((a: any, b: any) => {
                const aValue = a[orderByField._columnName] || 0;
                const bValue = b[orderByField._columnName] || 0;
                if (orderByDirection === 'asc') {
                  return aValue > bValue ? 1 : -1;
                } else {
                  return aValue < bValue ? 1 : -1;
                }
              });
            }

            // Apply offset and limit
            if (offsetValue) {
              console.log('Applying offset:', offsetValue);
              items = items.slice(offsetValue);
            }
            if (limitValue) {
              console.log('Applying limit:', limitValue);
              items = items.slice(0, limitValue);
            }

            // Apply group by (simple implementation)
            if (groupByField) {
              console.log('Applying group by:', groupByField);
              const grouped: any = {};
              items.forEach((item: any) => {
                const key = item[groupByField._columnName];
                if (!grouped[key]) {
                  grouped[key] = [];
                }
                grouped[key].push(item);
              });
              items = Object.entries(grouped).map(([key, value]) => ({
                status: key,
                count: Array.isArray(value) ? value.length : 0
              }));
            }

            // If columns are specified, format the result
            if (columns) {
              console.log('Applying column formatting:', columns);
              // Check if this is a count query
              if (Object.keys(columns).length === 1 && columns.count) {
                // Return count result
                console.log('Returning count result:', items.length);
                return [{ count: items.length }];
              }
              
              items = items.map((item: any) => {
                const result: any = {};
                Object.entries(columns).forEach(([key, value]) => {
                  if (typeof value === 'object' && value !== null) {
                    // Check if this is the messages table
                    if (key === 'message') {
                      // Use the entire item as the message object
                      result[key] = item;
                    }
                    // Check if this is the sender object
                    else if (key === 'sender') {
                      // Use the sender property from the item
                      result[key] = item.sender || {};
                    }
                    // Other nested objects
                    else {
                      result[key] = {};
                      Object.entries(value).forEach(([nestedKey, nestedValue]) => {
                        const columnName = (nestedValue as any)._columnName;
                        // Check if the item has the column directly
                        if (item[columnName] !== undefined) {
                          result[key][nestedKey] = item[columnName];
                        } 
                        // Check if the item has a nested object with the column
                        else if (item[key] && item[key][columnName] !== undefined) {
                          result[key][nestedKey] = item[key][columnName];
                        }
                      });
                    }
                  } else {
                    // Simple field
                    const columnName = (value as any)._columnName;
                    result[key] = item[columnName];
                  }
                });
                return result;
              });
            }

            console.log('Final result count:', items.length);
            console.log('Final result:', items);

            return items;
          };

          const self: any = {
            leftJoin: (joinTable: any, onCondition: any) => {
              joinData.push({ table: joinTable, condition: onCondition });
              return self;
            },
            where: (condition: any) => {
              whereCondition = condition;
              return self;
            },
            orderBy: (field: any, direction?: 'asc' | 'desc') => {
              orderByField = field;
              orderByDirection = direction || 'asc';
              return self;
            },
            limit: (limit: number) => {
              limitValue = limit;
              return self;
            },
            offset: (offset: number) => {
              offsetValue = offset;
              return self;
            },
            groupBy: (field: any) => {
              groupByField = field;
              return self;
            },
            execute: executeQuery,
            then: (resolve: any, reject: any) => {
              return executeQuery().then(resolve, reject);
            }
          };
          return self;
        }
      };
    },
    update: (table: any) => {
    return {
      set: (data: any) => {
        return {
          where: (condition: any) => {
            return {
              returning: async () => {
                const tableName = Object.keys(mockData).find(key => key === table._tableName);
                if (tableName) {
                  const items = mockData[tableName as keyof typeof mockData];
                  // Try to extract id from condition if possible
                  let updatedItems = items;
                  if (condition && typeof condition === 'object') {
                    const idCondition = (condition as any).id;
                    if (idCondition && typeof idCondition === 'object' && idCondition.equals) {
                      updatedItems = items.map((item: any) => 
                        item.id === idCondition.equals 
                          ? { ...item, ...data, updatedAt: new Date().toISOString() }
                          : item
                      );
                    } else {
                      // If no specific condition, update all items (for development purposes)
                      updatedItems = items.map((item: any) => ({
                        ...item,
                        ...data,
                        updatedAt: new Date().toISOString()
                      }));
                    }
                  }
                  mockData[tableName as keyof typeof mockData] = updatedItems;
                  return updatedItems;
                }
                return [];
              },
              execute: async () => {
                const tableName = Object.keys(mockData).find(key => key === table._tableName);
                if (tableName) {
                  const items = mockData[tableName as keyof typeof mockData];
                  // Try to extract id from condition if possible
                  let updatedItems = items;
                  if (condition && typeof condition === 'object') {
                    const idCondition = (condition as any).id;
                    if (idCondition && typeof idCondition === 'object' && idCondition.equals) {
                      updatedItems = items.map((item: any) => 
                        item.id === idCondition.equals 
                          ? { ...item, ...data, updatedAt: new Date().toISOString() }
                          : item
                      );
                    } else {
                      // If no specific condition, update all items (for development purposes)
                      updatedItems = items.map((item: any) => ({
                        ...item,
                        ...data,
                        updatedAt: new Date().toISOString()
                      }));
                    }
                  }
                  mockData[tableName as keyof typeof mockData] = updatedItems;
                  return updatedItems;
                }
                return [];
              }
            };
          }
        };
      }
    };
  },
    delete: (table: any) => {
      return {
        where: (condition: any) => {
          return {
            returning: async () => {
              const tableName = Object.keys(mockData).find(key => key === table._tableName);
              if (tableName) {
                const items = mockData[tableName as keyof typeof mockData];
                // Try to extract id from condition if possible
                let deletedItems: any[] = [];
                if (condition && typeof condition === 'object') {
                  const idCondition = (condition as any).id;
                  if (idCondition && typeof idCondition === 'object' && idCondition.equals) {
                    deletedItems = items.filter((item: any) => item.id === idCondition.equals);
                    mockData[tableName as keyof typeof mockData] = items.filter((item: any) => item.id !== idCondition.equals);
                  } else {
                    // If no specific condition, delete all items (for development purposes)
                    deletedItems = items;
                    mockData[tableName as keyof typeof mockData] = [];
                  }
                } else {
                  // If no condition, delete all items (for development purposes)
                  deletedItems = items;
                  mockData[tableName as keyof typeof mockData] = [];
                }
                return deletedItems;
              }
              return [];
            }
          };
        }
      };
    }
  };
}

export { db };
export type { MockDatabase };
