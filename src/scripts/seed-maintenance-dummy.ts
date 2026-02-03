
import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import dotenv from 'dotenv';

// Load .env.local manually
const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
    console.log('Loaded .env.local');
} else {
    console.warn('.env.local not found');
}

const pool = new Pool({
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT || '5432'),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

async function query(text: string, params?: any[]) {
    const client = await pool.connect();
    try {
        const res = await client.query(text, params);
        return res.rows;
    } finally {
        client.release();
    }
}

async function seedMaintenanceData() {
    console.log('Starting seed process...');

    try {
        // 1. Get a valid outlet
        const outlets = await query(`SELECT id, name FROM outlet WHERE archived = FALSE LIMIT 5`);

        if (outlets.length === 0) {
            console.error('No outlets found! Cannot seed maintenance data.');
            await pool.end();
            return;
        }

        const outlet = outlets[0];
        console.log(`Using outlet: ${outlet.name} (${outlet.id})`);

        // 2. Dummy Data
        const dummyJobs = [
            {
                title: "KELISTRIKAN",
                description: "MCB sering turun saat AC dinyalakan",
                priority: "TINGGI",
                status: "OPEN",
                outlet_id: outlet.id
            },
            {
                title: "PLUMBING",
                description: "Kran wastafel bocor menetes terus",
                priority: "SEDANG",
                status: "OPEN",
                outlet_id: outlets[1]?.id || outlet.id
            },
            {
                title: "INTERNET",
                description: "Koneksi wifi putus nyambung di area kasir",
                priority: "TINGGI",
                status: "ASSIGNED",
                outlet_id: outlets[2]?.id || outlet.id
            },
            {
                title: "SIPIL",
                description: "Keramik lantai pecah di depan pintu masuk",
                priority: "RENDAH",
                status: "OPEN",
                outlet_id: outlet.id
            },
            {
                title: "AC",
                description: "AC tidak dingin dan berisik",
                priority: "TINGGI",
                status: "IN_PROGRESS",
                outlet_id: outlets[1]?.id || outlet.id
            }
        ];

        // 3. Insert Data
        for (const job of dummyJobs) {
            await query(`
        INSERT INTO maintenance_job (
          id, outlet_id, title, description, priority, status, created_at, updated_at
        ) VALUES (
          uuid_generate_v4(), $1, $2, $3, $4, $5, NOW(), NOW()
        )
      `, [job.outlet_id, job.title, job.description, job.priority, job.status]);

            console.log(`Inserted job: [${job.title}] ${job.description}`);
        }

        console.log('Seeding completed successfully!');

    } catch (error) {
        console.error('Seeding failed:', error);
    } finally {
        await pool.end();
    }
}

seedMaintenanceData();
