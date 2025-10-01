import pg from 'pg';
const { Pool } = pg;
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from "@shared/schema";

// Function to get database URL or fallback
function getDatabaseUrl() {
  // Check for DATABASE_URL environment variable
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }
  
  // Check for individual PG* environment variables and construct the URL
  if (process.env.PGHOST && process.env.PGUSER && process.env.PGPASSWORD && process.env.PGDATABASE) {
    const url = `postgres://${process.env.PGUSER}:${process.env.PGPASSWORD}@${process.env.PGHOST}:${process.env.PGPORT || '5432'}/${process.env.PGDATABASE}`;
    console.log('Constructed database URL from PG* environment variables');
    return url;
  }
  
  // Return a mock URL that will cause the connection to fail gracefully
  console.log('No database configuration found, will fall back to InMemoryStorage');
  return 'postgres://user:password@localhost:5432/fallback_db';
}

// Configure pool with SSL and proper timeouts
const databaseUrl = getDatabaseUrl();
console.log('Initializing database with URL:', databaseUrl.replace(/:[^:@]+@/, ':****@')); // Mask password in logs

export const pool = new Pool({
  connectionString: databaseUrl,
  ssl: databaseUrl.includes('neon.tech') ? {
    rejectUnauthorized: false // Required for Neon's SSL
  } : false,
  max: 5, // Increased for better availability
  connectionTimeoutMillis: 30000, // Wait 30 seconds for connection
  idleTimeoutMillis: 60000, // 60 seconds idle timeout
  maxUses: 7500, // Close connections after 7500 queries
  allowExitOnIdle: false, // Don't allow exit on idle for long-running processes
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000,
  // Additional options for better connection stability
  query_timeout: 30000, // 30 second query timeout
  statement_timeout: 30000, // 30 second statement timeout
  application_name: 'ai-travel-search'
});

// Add connection error handler
pool.on('error', (err) => {
  console.error('Unexpected database error:', err);
  // Don't exit process, attempt recovery
});

export const db = drizzle(pool, { schema });

// Enhanced connection status check with retry logic
export const getDatabaseStatus = async () => {
  let retries = 5; // Increased retries
  let lastError = null;

  while (retries > 0) {
    let client;
    try {
      // Use timeout for connection attempt
      const connectPromise = pool.connect();
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Connection timeout')), 15000)
      );
      
      client = await Promise.race([connectPromise, timeoutPromise]) as any;
      const result = await client.query('SELECT 1 as test');
      console.log('Database connection successful');
      return { 
        isConnected: true, 
        error: null,
        details: `Connected successfully: ${result.rowCount} row(s)` 
      };
    } catch (error: any) {
      console.error(`Database connection attempt failed (${retries - 1} retries left):`, error.message);
      lastError = error;
      retries--;
      if (retries > 0) {
        // Exponential backoff: wait longer between retries
        const waitTime = Math.min(1000 * (6 - retries), 5000);
        await new Promise(resolve => setTimeout(resolve, waitTime));
      }
    } finally {
      if (client && typeof client.release === 'function') {
        try {
          client.release();
        } catch (releaseError) {
          console.error('Error releasing client:', releaseError);
        }
      }
    }
  }

  console.error('All database connection attempts failed:', lastError?.message);
  return { 
    isConnected: false, 
    error: lastError?.message,
    details: lastError?.stack 
  };
};

// Initialize database connection with error handling
pool.on('error', (err) => {
  console.error('Unexpected error on idle client', err);
  // Log error but don't exit
  console.error('Database connection error, attempting to recover');
});

// Add connect event handler
pool.on('connect', () => {
  console.log('New database connection established');
});

// Add acquire event handler
pool.on('acquire', () => {
  console.log('Client acquired from pool');
});

// Add remove event handler
pool.on('remove', () => {
  console.log('Client removed from pool');
});