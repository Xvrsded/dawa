import { Pool } from 'pg';

// Database configuration
const getPassword = (): string => {
  const password = process.env.DB_PASSWORD || process.env.DATABASE_PASSWORD;
  if (password === undefined || password === null) {
    return 'postgres'; // Default password
  }
  return String(password); // Ensure it's a string
};

const dbConfig = {
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'dawa',
  password: getPassword(),
  port: parseInt(process.env.DB_PORT || '5432'),
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
};

// Create connection pool
let pool: Pool | null = null;

export function getPool(): Pool {
  if (!pool) {
    // Log configuration for debugging (without password)
    console.log('Creating database pool with config:', {
      host: dbConfig.host,
      port: dbConfig.port,
      database: dbConfig.database,
      user: dbConfig.user,
      hasPassword: !!dbConfig.password,
      passwordLength: dbConfig.password ? dbConfig.password.length : 0
    });
    
    pool = new Pool(dbConfig);
    
    // Handle pool errors
    pool.on('error', (err) => {
      console.error('Unexpected error on idle client', err);
      pool = null; // Reset pool on error
    });
  }
  
  return pool;
}

// Test database connection
export async function testConnection(): Promise<{
  success: boolean;
  message: string;
  details?: any;
}> {
  try {
    const pool = getPool();
    const client = await pool.connect();
    
    // Test basic query
    const result = await client.query('SELECT NOW() as current_time, version() as db_version');
    
    client.release();
    
    return {
      success: true,
      message: 'Database connection successful',
      details: {
        currentTime: result.rows[0].current_time,
        version: result.rows[0].db_version,
        config: {
          host: dbConfig.host,
          port: dbConfig.port,
          database: dbConfig.database,
          user: dbConfig.user
        }
      }
    };
  } catch (error: any) {
    console.error('Database connection error:', error);
    
    let errorMessage = error.message;
    let helpfulTip = '';
    
    // Provide more helpful error messages
    if (error.message.includes('SASL: SCRAM-SERVER-FIRST-MESSAGE: client password must be a string')) {
      errorMessage = 'PostgreSQL authentication failed - password configuration issue';
      helpfulTip = 'The password is not properly configured. Please set DB_PASSWORD environment variable or create .env.local file with DB_PASSWORD=your_password';
    } else if (error.message.includes('ECONNREFUSED')) {
      errorMessage = 'Cannot connect to PostgreSQL server';
      helpfulTip = 'Make sure PostgreSQL is running on localhost:5432';
    } else if (error.message.includes('database "dawa" does not exist')) {
      errorMessage = 'Database "dawa" does not exist';
      helpfulTip = 'Create the database: CREATE DATABASE dawa;';
    } else if (error.message.includes('password authentication failed')) {
      errorMessage = 'Invalid username or password';
      helpfulTip = 'Check your PostgreSQL username and password in .env.local';
    }
    
    return {
      success: false,
      message: `Database connection failed: ${errorMessage}`,
      details: {
        error: errorMessage,
        originalError: error.message,
        code: error.code,
        helpfulTip: helpfulTip,
        config: {
          host: dbConfig.host,
          port: dbConfig.port,
          database: dbConfig.database,
          user: dbConfig.user,
          hasPassword: !!dbConfig.password
        }
      }
    };
  }
}

// Close all connections
export async function closeConnections(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

// Get database info for display
export function getDatabaseInfo() {
  return {
    host: dbConfig.host,
    port: dbConfig.port,
    database: dbConfig.database,
    user: dbConfig.user,
    ssl: dbConfig.ssl
  };
}
