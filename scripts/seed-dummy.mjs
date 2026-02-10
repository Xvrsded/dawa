
import { Pool } from 'pg';
import dotenv from 'dotenv';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env.local
const envPath = path.resolve(__dirname, '../.env.local');
dotenv.config({ path: envPath });

console.log('Loading environment from:', envPath);
console.log('DB Connection:', {
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    db: process.env.DB_NAME
});

const dbConfig = {
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'dawa',
  password: process.env.DB_PASSWORD || '',
  port: parseInt(process.env.DB_PORT || '5432'),
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
};

async function seed() {
    const pool = new Pool(dbConfig);
    const client = await pool.connect();

    try {
        console.log('Connected to DB. Ensuring tables exist...');
        
        // Ensure tables exist
        await client.query(`
            CREATE TABLE IF NOT EXISTS outlet (
                id UUID PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW()
            );

            CREATE TABLE IF NOT EXISTS payment_method (
                id UUID PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                code VARCHAR(50),
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW()
            );

            CREATE TABLE IF NOT EXISTS customer (
                id UUID PRIMARY KEY,
                full_name VARCHAR(255) NOT NULL,
                wa_number VARCHAR(50),
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW()
            );

            CREATE TABLE IF NOT EXISTS menu (
                id UUID PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                archived BOOLEAN DEFAULT FALSE,
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW()
            );

            CREATE TABLE IF NOT EXISTS recipe (
                id UUID PRIMARY KEY,
                menu_id UUID,
                selling_price DECIMAL(15, 2) DEFAULT 0,
                total_cost DECIMAL(15, 2) DEFAULT 0,
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW()
            );

            CREATE TABLE IF NOT EXISTS transaction (
                id UUID PRIMARY KEY,
                order_number VARCHAR(100) UNIQUE NOT NULL,
                total_amount DECIMAL(15, 2) DEFAULT 0,
                total_cost DECIMAL(15, 2) DEFAULT 0,
                paid_amount DECIMAL(15, 2) DEFAULT 0,
                change_amount DECIMAL(15, 2) DEFAULT 0,
                payment_method_id UUID,
                status VARCHAR(50) DEFAULT 'pending',
                outlet_id UUID,
                customer_id UUID,
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW()
            );

            CREATE TABLE IF NOT EXISTS transaction_item (
                id UUID PRIMARY KEY,
                transaction_id UUID REFERENCES transaction(id) ON DELETE CASCADE,
                menu_id UUID,
                qty INT NOT NULL,
                unit_price DECIMAL(15, 2) NOT NULL,
                unit_cost DECIMAL(15, 2) DEFAULT 0,
                line_total DECIMAL(15, 2) NOT NULL,
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW()
            );
        `);
        console.log('Tables ensured.');

        await client.query('BEGIN');


        // 1. Fetch Existing Outlets
        console.log('Step 1: Fetching Existing Outlets');
        const outletParams = [];
        let outletIds = [];
        
        const resOutlets = await client.query('SELECT id, name FROM outlet WHERE archived = FALSE');
        if (resOutlets.rows.length > 0) {
            outletIds = resOutlets.rows.map(r => r.id);
            console.log(`Found ${outletIds.length} existing outlets.`);
            // Log a few names for confirmation
            console.log('Sample outlets:', resOutlets.rows.slice(0, 3).map(r => r.name).join(', '));
        } else {
            console.log('No existing outlets found. Please create outlets in the application first.');
            // Fallback: Create one dummy outlet if absolutely none exist, to prevent script failure
             const dummyOutletId = uuidv4();
             await client.query(
                `INSERT INTO outlet (id, name, created_at, updated_at, archived) VALUES ($1, $2, NOW(), NOW(), FALSE)`,
                [dummyOutletId, 'Dummy Outlet Backup']
             );
             outletIds.push(dummyOutletId);
             console.log('Created 1 dummy outlet as fallback.');
        }

        // 2. Setup Payment Methods (Ensure standard methods exist)
        console.log('Step 2: Payment Methods');
        const paymentMethodsData = [
            { name: 'Cash', code: 'CASH' },
            { name: 'QRIS', code: 'QRIS' },
            { name: 'GoFood', code: 'GOFOOD' },
            { name: 'GrabFood', code: 'GRABFOOD' },
            { name: 'ShopeeFood', code: 'SHOPEEFOOD' },
            { name: 'Transfer Bank', code: 'TRANSFER' },
        ];
        const paymentMethodIds = {};
        console.log('Seeding Payment Methods:', paymentMethodsData.map(p => p.name));
        
        // Dummy category ID
        let dummyCategoryId = '';
        
        // Check for existing category
        const catRes = await client.query('SELECT id FROM payment_method_category LIMIT 1');
        if (catRes.rows.length > 0) {
            dummyCategoryId = catRes.rows[0].id;
        } else {
            console.log('Creating dummy payment category...');
            dummyCategoryId = uuidv4();
            await client.query(
                'INSERT INTO payment_method_category (id, name, created_at, updated_at) VALUES ($1, $2, NOW(), NOW())',
                [dummyCategoryId, 'General']
            );
        }

        for (const pm of paymentMethodsData) {
            console.log('Checking PM:', pm.code);
            const res = await client.query('SELECT id FROM payment_method WHERE code = $1 OR name = $2', [pm.code, pm.name]);
            let id = '';

            if (res.rows.length > 0) {
                id = res.rows[0].id;
                // Update existing
                await client.query('UPDATE payment_method SET name = $1, code = $3, updated_at = NOW() WHERE id = $2', [pm.name, id, pm.code]);
            } else {
                console.log('Creating PM:', pm.code);
                id = uuidv4();
                // We utilize dummyCategoryId for category_id as it is NOT NULL but table doesn't exist yet
                await client.query(
                    'INSERT INTO payment_method (id, name, code, category_id, is_active, archived, created_at, updated_at) VALUES ($1, $2, $3, $4, TRUE, FALSE, NOW(), NOW())',
                    [id, pm.name, pm.code, dummyCategoryId]
                );
            }
            paymentMethodIds[pm.code] = id;
        }

        // 3. Fetch Products (Menu joined with Recipe for price)
        console.log('Step 3: Fetching Products...');
        const productsRes = await client.query(`
            SELECT 
                m.id as menu_id, 
                m.name, 
                COALESCE(r.selling_price, 0) as price,
                COALESCE(r.total_cost, 0) as cost
            FROM menu m
            LEFT JOIN recipe r ON m.id = r.menu_id
            WHERE m.archived = FALSE
        `);
        
        let products = productsRes.rows.filter(p => parseFloat(p.price) > 0);
        console.log(`Found ${products.length} products with valid price.`);

        if (products.length === 0) {
            console.warn("No products found! Skipping transaction generation.");
        } else {
            // 4. Delete dummy transactions
            console.log('Deleting existing transactions...');
            await client.query('DELETE FROM transaction_item');
            await client.query('DELETE FROM transaction');
            
            // 5. Setup Customers
            const customers = [
                { name: 'Budi Santoso', wa: '081234567890' },
                { name: 'Siti Aminah', wa: '081234567891' },
                { name: 'Ahmad Rizki', wa: '081234567892' },
                { name: 'Dewi Lestari', wa: '081234567893' },
                { name: 'Umum', wa: '' }, 
            ];
            const customerIds = [];
            for (const c of customers) {
                const res = await client.query('SELECT id FROM customer WHERE wa_number = $1', [c.wa]);
                if (res.rows.length > 0) {
                    customerIds.push(res.rows[0].id);
                } else {
                    const id = uuidv4();
                    await client.query('INSERT INTO customer (id, full_name, wa_number, created_at) VALUES ($1, $2, $3, NOW())', [id, c.name, c.wa]);
                    customerIds.push(id);
                }
            }

            // 6. Generate Transactions
            console.log('Step 6: Transactions');
            console.log('Generating logical transactions for past 7 days...');
            const today = new Date();
            let totalTxCreated = 0;

            for (let i = 0; i < 7; i++) {
                const date = new Date(today);
                date.setDate(date.getDate() - i);
                
                // Random transactions per day per outlet
                for (const outletId of outletIds) {
                    const numTx = Math.floor(Math.random() * 5) + 1; // 1-5 transactions per day per outlet
                    
                    for (let j = 0; j < numTx; j++) {
                        const hour = Math.floor(Math.random() * 13) + 8; // 08:00 - 20:59
                        const minute = Math.floor(Math.random() * 60);
                        const txDate = new Date(date);
                        txDate.setHours(hour, minute, 0, 0);

                        const txId = uuidv4();
                        const customerId = customerIds[Math.floor(Math.random() * customerIds.length)];
                        
                        const pmCodes = Object.keys(paymentMethodIds);
                        const pmCode = pmCodes[Math.floor(Math.random() * pmCodes.length)];
                        const pmId = paymentMethodIds[pmCode];
                        
                        const numItems = Math.floor(Math.random() * 4) + 1;
                        const txItems = [];
                        let totalAmount = 0;
                        let totalCost = 0;
                        
                        for (let k = 0; k < numItems; k++) {
                            const product = products[Math.floor(Math.random() * products.length)];
                            const qty = Math.floor(Math.random() * 3) + 1;
                            const price = parseFloat(product.price);
                            const cost = parseFloat(product.cost);
                            const lineTotal = qty * price;
                            const lineCost = qty * cost;
                            
                            txItems.push({
                                id: uuidv4(),
                                menu_id: product.menu_id,
                                qty,
                                unit_price: price,
                                unit_cost: cost,
                                line_total: lineTotal,
                                line_cost: lineCost
                            });
                            
                            totalAmount += lineTotal;
                            totalCost += lineCost;
                        }

                        // Determine random status (80% success, 10% failed, 10% cancelled)
                        const randStatus = Math.random();
                        let status = 'success';
                        if (randStatus > 0.9) status = 'cancelled';
                        else if (randStatus > 0.8) status = 'failed';

                        // Insert Transaction
                        await client.query(
                            `INSERT INTO transaction (
                                id, order_number, total_amount, total_cost, 
                                paid_amount, change_amount, payment_method_id, 
                                status, created_at, updated_at, 
                                outlet_id, customer_id, archived
                            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9, $10, $11, $12)`,
                            [
                                txId,
                                `ORD-${Math.floor(txDate.getTime()/1000)}-${Math.floor(Math.random()*1000)}`,
                                totalAmount,
                                totalCost,
                                totalAmount,
                                0,
                                pmId,
                                status,
                                txDate,
                                outletId,
                                customerId,
                                false
                            ]
                        );
                        
                        // Insert Items
                        for (const item of txItems) {
                            await client.query(
                                `INSERT INTO transaction_item (
                                    id, transaction_id, menu_id, qty, unit_price, unit_cost, line_total, created_at, updated_at
                                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)`,
                                [
                                    item.id,
                                    txId,
                                    item.menu_id,
                                    item.qty,
                                    item.unit_price,
                                    item.unit_cost,
                                    item.line_total,
                                    txDate
                                ]
                            );
                        }
                        
                        totalTxCreated++;
                    }
                }
            }
            console.log(`Seeding complete! Created ${totalTxCreated} transactions.`);

            // 7. Generate Pending Transactions
            console.log('Generating 5 Pending transactions for today...');
            for (let i = 0; i < 5; i++) {
                const txDate = new Date(); // Now
                const txId = uuidv4();
                const outletId = outletIds[0]; // Use first outlet
                const customerId = customerIds[0]; // Use first customer
                
                // Use a random payment method
                const pmCodes = Object.keys(paymentMethodIds);
                const pmCode = pmCodes[Math.floor(Math.random() * pmCodes.length)];
                const pmId = paymentMethodIds[pmCode];

                // Items
                const numItems = Math.floor(Math.random() * 3) + 1;
                let currentTotalAmount = 0;
                let currentTotalCost = 0;
                const pendingItems = [];

                for (let k = 0; k < numItems; k++) {
                    if (products.length === 0) break;
                    
                    const product = products[Math.floor(Math.random() * products.length)];
                    const qty = Math.floor(Math.random() * 2) + 1;
                    const price = parseFloat(product.price || 15000);
                    const cost = parseFloat(product.cost || 10000);
                    const lineTotal = price * qty;
                    const lineCost = cost * qty;

                    currentTotalAmount += lineTotal;
                    currentTotalCost += lineCost;

                    pendingItems.push({
                         id: uuidv4(),
                         menu_id: product.menu_id,
                         qty,
                         unit_price: price,
                         unit_cost: cost,
                         line_total: lineTotal
                    });
                }

                // Insert Transaction
                await client.query(
                    `INSERT INTO transaction (
                        id, order_number, total_amount, total_cost, 
                        paid_amount, change_amount, payment_method_id, 
                        status, created_at, updated_at, 
                        outlet_id, customer_id, archived
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9, $10, $11, $12)`,
                    [
                        txId,
                        `ORD-DRAFT-${i}-${Date.now()}`,
                        currentTotalAmount,
                        currentTotalCost,
                        0, // Paid 0
                        0, // Change 0
                        pmId, // Payment Method
                        'draft', // Status
                        txDate,
                        outletId,
                        customerId,
                        false
                    ]
                );
                
                // Insert items
                for (const item of pendingItems) {
                    await client.query(
                        `INSERT INTO transaction_item (
                            id, transaction_id, menu_id, qty, unit_price, unit_cost, line_total, created_at, updated_at
                        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)`,
                        [
                            item.id,
                            txId,
                            item.menu_id,
                            item.qty,
                            item.unit_price,
                            item.unit_cost,
                            item.line_total,
                            txDate
                        ]
                    );
                }
            }
            console.log('Pending transactions created.');
        }

        await client.query('COMMIT');
        console.log('Committed to DB.');

    } catch (e) {
        await client.query('ROLLBACK');
        console.error('Seeding failed:', e);
    } finally {
        client.release();
        await pool.end();
    }
}

seed();
