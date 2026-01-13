#!/usr/bin/env node

/**
 * PostgreSQL Setup Helper Script
 * This script helps you set up PostgreSQL for Le kasira POS system
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

console.log('🔧 PostgreSQL Setup Helper for Le kasira POS');
console.log('==============================================\n');

// Check if PostgreSQL is installed
function checkPostgreSQL() {
  try {
    const version = execSync('psql --version', { encoding: 'utf8' });
    console.log('✅ PostgreSQL is installed:', version.trim());
    return true;
  } catch (error) {
    console.log('❌ PostgreSQL is not installed or not in PATH');
    console.log('📥 Please install PostgreSQL from: https://www.postgresql.org/download/');
    return false;
  }
}

// Check if PostgreSQL service is running
function checkPostgreSQLService() {
  try {
    // Try to connect to PostgreSQL
    execSync('psql -U postgres -c "SELECT version();"', { 
      encoding: 'utf8',
      stdio: 'pipe'
    });
    console.log('✅ PostgreSQL service is running');
    return true;
  } catch (error) {
    console.log('❌ PostgreSQL service is not running or not accessible');
    console.log('🔧 Please start PostgreSQL service:');
    console.log('   Windows: Start PostgreSQL service from Services.msc');
    console.log('   Linux/Mac: sudo systemctl start postgresql');
    return false;
  }
}

// Create database
function createDatabase() {
  try {
    console.log('📋 Creating database "dawa"...');
    execSync('psql -U postgres -c "CREATE DATABASE dawa;"', { 
      encoding: 'utf8',
      stdio: 'pipe'
    });
    console.log('✅ Database "dawa" created successfully');
    return true;
  } catch (error: any) {
    if (error.message.includes('already exists')) {
      console.log('✅ Database "dawa" already exists');
      return true;
    } else {
      console.log('❌ Failed to create database:', error.message);
      return false;
    }
  }
}

// Test connection
function testConnection() {
  try {
    console.log('🔌 Testing database connection...');
    const result = execSync('psql -U postgres -d dawa -c "SELECT NOW() as current_time;"', { 
      encoding: 'utf8',
      stdio: 'pipe'
    });
    console.log('✅ Database connection successful');
    console.log('📅 Server time:', result.trim());
    return true;
  } catch (error) {
    console.log('❌ Database connection failed:', error);
    return false;
  }
}

// Main setup process
async function setupPostgreSQL() {
  console.log('Step 1: Checking PostgreSQL installation...');
  if (!checkPostgreSQL()) {
    console.log('\n❌ Setup failed: PostgreSQL is not installed');
    return;
  }

  console.log('\nStep 2: Checking PostgreSQL service...');
  if (!checkPostgreSQLService()) {
    console.log('\n❌ Setup failed: PostgreSQL service is not running');
    return;
  }

  console.log('\nStep 3: Creating database...');
  if (!createDatabase()) {
    console.log('\n❌ Setup failed: Could not create database');
    return;
  }

  console.log('\nStep 4: Testing connection...');
  if (!testConnection()) {
    console.log('\n❌ Setup failed: Could not connect to database');
    return;
  }

  console.log('\n🎉 PostgreSQL setup completed successfully!');
  console.log('\n📝 Next steps:');
  console.log('1. Make sure your .env.local file has the correct password');
  console.log('2. Run: npm run dev');
  console.log('3. Open http://localhost:3000/login');
  console.log('4. Check the database connection status on the login page');
}

// Run setup
setupPostgreSQL().catch(console.error);
