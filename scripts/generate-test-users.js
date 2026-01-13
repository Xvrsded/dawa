const { v4: uuidv4 } = require("uuid");
const bcrypt = require("bcrypt");
const { Pool } = require("pg");
const path = require("path");
const fs = require("fs");

// Get the root directory of the project (where package.json is located)
const getProjectRoot = () => {
  let currentDir = __dirname;
  while (currentDir !== path.dirname(currentDir)) {
    const packageJsonPath = path.join(currentDir, "package.json");
    if (fs.existsSync(packageJsonPath)) {
      return currentDir;
    }
    currentDir = path.dirname(currentDir);
  }
  return __dirname; // Fallback to script directory
};

const projectRoot = getProjectRoot();
const envLocalPath = path.join(projectRoot, ".env.local");

// Try to load dotenv if available, otherwise read .env.local manually
let envLoaded = false;

try {
  const dotenv = require("dotenv");
  if (fs.existsSync(envLocalPath)) {
    dotenv.config({ path: envLocalPath });
    console.log(`✅ Loaded .env.local from: ${envLocalPath}`);
    envLoaded = true;
  } else {
    console.log(`ℹ️  .env.local not found at: ${envLocalPath}`);
  }
} catch (e) {
  // dotenv not installed, try to read .env.local manually
  if (fs.existsSync(envLocalPath)) {
    console.log(`ℹ️  dotenv not installed, reading .env.local manually...`);
    try {
      const envContent = fs.readFileSync(envLocalPath, "utf8");
      const envLines = envContent.split("\n");
      envLines.forEach((line) => {
        const trimmedLine = line.trim();
        // Skip comments and empty lines
        if (trimmedLine && !trimmedLine.startsWith("#")) {
          const equalIndex = trimmedLine.indexOf("=");
          if (equalIndex > 0) {
            const key = trimmedLine.substring(0, equalIndex).trim();
            let value = trimmedLine.substring(equalIndex + 1).trim();
            // Remove quotes if present
            if (
              (value.startsWith('"') && value.endsWith('"')) ||
              (value.startsWith("'") && value.endsWith("'"))
            ) {
              value = value.slice(1, -1);
            }
            process.env[key] = value;
          }
        }
      });
      console.log(`✅ Loaded .env.local manually from: ${envLocalPath}`);
      envLoaded = true;
    } catch (readError) {
      console.log(`⚠️  Could not read .env.local: ${readError.message}`);
    }
  } else {
    console.log(`ℹ️  .env.local not found at: ${envLocalPath}`);
  }
}

if (!envLoaded) {
  console.log(`ℹ️  Using environment variables from system`);
}

// Get database configuration with proper defaults
// Handle password properly - pg library requires a string, not undefined
const getPassword = () => {
  // Check both possible env var names
  const password = process.env.DB_PASSWORD || process.env.DATABASE_PASSWORD;

  // If password is not set at all, try default "postgres" (common default)
  // User can override by setting DB_PASSWORD="" for no password
  if (password === undefined || password === null) {
    // Try default password "postgres" - common PostgreSQL default
    // If this doesn't work, user should set DB_PASSWORD in .env.local
    return "postgres";
  }

  // Convert to string and check if it's a valid value
  const passwordStr = String(password).trim();

  // If the string is empty, "undefined", or "null", try default
  if (
    passwordStr === "" ||
    passwordStr === "undefined" ||
    passwordStr === "null"
  ) {
    // If explicitly set to empty string, use empty (for no password auth)
    // Otherwise try default
    if (process.env.DB_PASSWORD === "") {
      return "";
    }
    return "postgres";
  }

  return passwordStr;
};

// Build database config - password must always be a string
const dbConfig = {
  host: process.env.DB_HOST || "localhost",
  port: parseInt(process.env.DB_PORT || "5432", 10),
  database: process.env.DB_NAME || "dawa",
  user: process.env.DB_USER || "postgres",
  password: getPassword(), // Always a string, never undefined
};

// Validate database configuration
console.log("🔌 Database Configuration:");
console.log(`   Host: ${dbConfig.host}`);
console.log(`   Port: ${dbConfig.port}`);
console.log(`   Database: ${dbConfig.database}`);
console.log(`   User: ${dbConfig.user}`);
if (dbConfig.password) {
  console.log(
    `   Password: ${dbConfig.password.length > 0 ? "***" : "(empty)"}`
  );
} else {
  console.log(`   Password: (not set)`);
}
console.log(`\n💡 Tip: If connection fails, set DB_PASSWORD in .env.local\n`);

// Database connection
const pool = new Pool(dbConfig);

// Role ID untuk "penjaga outlet"
const ROLE_ID = "082a2c5c-78f4-4492-a2b8-c51cd58ad601";

// Base password prefix untuk test users, nanti akan menjadi password01, password02, dst.
const TEST_PASSWORD_PREFIX = "password";

// Helper function untuk generate random data
function randomName() {
  const firstNames = [
    "Ahmad",
    "Budi",
    "Cahya",
    "Dedi",
    "Eko",
    "Fajar",
    "Gunawan",
    "Hadi",
    "Indra",
    "Joko",
  ];
  const lastNames = [
    "Santoso",
    "Wijaya",
    "Prasetyo",
    "Sutrisno",
    "Kurniawan",
    "Rahman",
    "Hidayat",
    "Nugroho",
    "Setiawan",
    "Maulana",
  ];
  return `${firstNames[Math.floor(Math.random() * firstNames.length)]} ${
    lastNames[Math.floor(Math.random() * lastNames.length)]
  }`;
}

function randomEmail(username) {
  const domains = ["gmail.com", "yahoo.com", "outlook.com", "hotmail.com"];
  return `${username}@${domains[Math.floor(Math.random() * domains.length)]}`;
}

function randomPhone() {
  return `+628${Math.floor(10000000 + Math.random() * 90000000)}`;
}

async function generateTestUsers() {
  // Test database connection first
  let client;
  try {
    console.log("🔌 Testing database connection...");
    client = await pool.connect();
    await client.query("SELECT 1");
    console.log("✅ Database connection successful!\n");
  } catch (error) {
    console.error("❌ Database connection failed!");
    console.error("   Error:", error.message);
    console.error("\n💡 Tips:");
    console.error("   - Pastikan PostgreSQL berjalan");
    console.error("   - Cek file .env.local untuk konfigurasi database");
    console.error(
      "   - Pastikan variabel DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD sudah benar"
    );
    if (client) client.release();
    throw error;
  }

  try {
    await client.query("BEGIN");

    console.log("🚀 Starting test data generation...\n");

    // Check if role exists
    const roleCheck = await client.query(
      "SELECT id, name FROM role WHERE id = $1",
      [ROLE_ID]
    );

    if (roleCheck.rows.length === 0) {
      console.log(
        `⚠️  Role dengan ID ${ROLE_ID} tidak ditemukan. Membuat role "penjaga outlet"...`
      );
      await client.query(
        `INSERT INTO role (id, name, level, created_at, updated_at) 
         VALUES ($1, $2, $3, NOW(), NOW()) 
         ON CONFLICT (id) DO NOTHING`,
        [ROLE_ID, "penjaga outlet", 3]
      );
    } else {
      console.log(
        `✅ Role ditemukan: ${roleCheck.rows[0].name} (${ROLE_ID})\n`
      );
    }

    // Generate users
    const TOTAL_USERS = 10;
    const userIds = [];
    console.log(`👥 Generating ${TOTAL_USERS} test users...`);
    for (let i = 1; i <= TOTAL_USERS; i++) {
      const indexStr = i.toString().padStart(2, "0");
      const username = `outlet${indexStr}`;
      const plainPassword = `${TEST_PASSWORD_PREFIX}${indexStr}`; // contoh: password01
      const hashedPassword = await bcrypt.hash(plainPassword, 12);
      const fullName = randomName();
      const email = randomEmail(username);
      const phone = randomPhone();

      // Check if user already exists
      const existingUser = await client.query(
        'SELECT id FROM "user" WHERE username = $1',
        [username]
      );

      let userId;
      if (existingUser.rows.length > 0) {
        // User exists, update it
        userId = existingUser.rows[0].id;
        await client.query(
          `UPDATE "user" 
           SET role_id = $1,
               full_name = $2,
               email = $3,
               phone = $4,
               password = $5,
               is_active = $6,
               updated_at = NOW()
           WHERE id = $7`,
          [ROLE_ID, fullName, email, phone, hashedPassword, true, userId]
        );
        console.log(`  ↻ User ${i}/${TOTAL_USERS}: ${username} (${fullName}) - Updated`);
      } else {
        // User doesn't exist, insert new
        userId = uuidv4();
        await client.query(
          `INSERT INTO "user" 
           (id, role_id, username, full_name, email, phone, password, is_active, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())`,
          [
            userId,
            ROLE_ID,
            username,
            fullName,
            email,
            phone,
            hashedPassword,
            true,
          ]
        );
        console.log(`  ✓ User ${i}/${TOTAL_USERS}: ${username} (${fullName}) - Created`);
      }

      userIds.push({ id: userId, username, fullName });
    }

    console.log("\n🏪 Generating outlet data...");

    // Generate 1 outlet (atau bisa lebih, tapi untuk test cukup 1)
    const outletId = uuidv4();
    await client.query(
      `INSERT INTO outlet 
       (id, code, name, address, phone, latitude, longitude, gps_tolerance_meters, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
       ON CONFLICT (id) DO NOTHING`,
      [
        outletId,
        "OUT001",
        "Outlet Test 1",
        "Jl. Test No. 123, Jakarta",
        randomPhone(),
        -6.2088, // Jakarta latitude
        106.8456, // Jakarta longitude
        50,
      ]
    );
    console.log(`  ✓ Outlet: OUT001 (${outletId})`);

    // Generate outlet_owner
    const ownerId = uuidv4();
    await client.query(
      `INSERT INTO outlet_owner 
       (id, outlet_id, owner_name, wa_number, created_at, updated_at)
       VALUES ($1, $2, $3, $4, NOW(), NOW())
       ON CONFLICT (id) DO NOTHING`,
      [ownerId, outletId, randomName(), randomPhone()]
    );
    console.log(`  ✓ Outlet Owner created`);

    // Generate outlet_keeper untuk setiap user
    console.log("\n👤 Generating outlet_keeper records...");
    for (let i = 0; i < userIds.length; i++) {
      // Check if keeper already exists for this user and outlet
      const existingKeeper = await client.query(
        "SELECT id FROM outlet_keeper WHERE user_id = $1 AND outlet_id = $2",
        [userIds[i].id, outletId]
      );

      if (existingKeeper.rows.length > 0) {
        // Keeper exists, update it
        const keeperId = existingKeeper.rows[0].id;
        await client.query(
          `UPDATE outlet_keeper 
           SET full_name = $1,
               wa_number = $2,
               updated_at = NOW()
           WHERE id = $3`,
          [userIds[i].fullName, randomPhone(), keeperId]
        );
        console.log(
          `  ↻ Keeper ${i + 1}/${TOTAL_USERS}: ${
            userIds[i].username
          } → Outlet OUT001 (Updated)`
        );
      } else {
        // Keeper doesn't exist, insert new
        const keeperId = uuidv4();
        await client.query(
          `INSERT INTO outlet_keeper 
           (id, outlet_id, user_id, full_name, wa_number, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, NOW(), NOW())`,
          [
            keeperId,
            outletId,
            userIds[i].id,
            userIds[i].fullName,
            randomPhone(),
          ]
        );
        console.log(
          `  ✓ Keeper ${i + 1}/${TOTAL_USERS}: ${
            userIds[i].username
          } → Outlet OUT001 (Created)`
        );
      }
    }

    await client.query("COMMIT");

    console.log("\n✅ Test data generation completed successfully!\n");
    console.log("📋 Summary:");
    console.log(`   - ${TOTAL_USERS} Users created (outlet01 - outlet${
      TOTAL_USERS.toString().padStart(2, "0")
    })`);
    console.log(
      `   - Password pattern: ${TEST_PASSWORD_PREFIX}01 .. ${TEST_PASSWORD_PREFIX}10`
    );
    console.log(`   - 1 Outlet created (OUT001)`);
    console.log(`   - 1 Outlet Owner created`);
    console.log(`   - 10 Outlet Keepers created\n`);

    console.log("📝 Test Users Credentials:");
    for (let i = 1; i <= TOTAL_USERS; i++) {
      const indexStr = i.toString().padStart(2, "0");
      console.log(
        `   ${i}. outlet${indexStr} / ${TEST_PASSWORD_PREFIX}${indexStr}`
      );
    }
    console.log("\n");
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      // Ignore rollback errors
    }
    console.error("❌ Error generating test data:", error.message);
    throw error;
  } finally {
    if (client) client.release();
  }
}

// Run the script
generateTestUsers()
  .then(() => {
    console.log("✨ Done!");
    process.exit(0);
  })
  .catch((error) => {
    console.error("💥 Fatal error:", error);
    process.exit(1);
  });
