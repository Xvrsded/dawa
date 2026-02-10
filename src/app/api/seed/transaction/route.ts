
import { NextResponse } from 'next/server';
import { getPool } from '@/lib/database';
import { v4 as uuidv4 } from 'uuid';

export const dynamic = 'force-dynamic';

export async function GET() {
    const pool = getPool();
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        // 1. Setup Outlets
        const outletNames = ['Rawasari', 'Cempaka 1', 'Cempaka 2'];
        const outletIds: string[] = [];

        for (const name of outletNames) {
            // Check if exists
            const res = await client.query('SELECT id FROM outlet WHERE name = $1', [name]);
            let id = '';

            if (res.rows.length > 0) {
                id = res.rows[0].id;
            } else {
                id = uuidv4();
                await client.query(
                    'INSERT INTO outlet (id, name, created_at, updated_at) VALUES ($1, $2, NOW(), NOW())',
                    [id, name]
                );
            }
            outletIds.push(id);
        }

        // 2. Setup Payment Methods
        // Cash, QRIS, GoFood, GrabFood, Tidak Diketahui
        const paymentMethodsData = [
            { name: 'Cash', code: 'CASH' },
            { name: 'QRIS', code: 'QRIS' },
            { name: 'GoFood', code: 'GOFOOD' },
            { name: 'GrabFood', code: 'GRABFOOD' },
            { name: 'Tidak Diketahui', code: 'UNKNOWN' },
        ];
        const paymentMethodIds: { [code: string]: string } = {};

        // Fetch or create dummy category
        let dummyCategoryId = '';
        const catRes = await client.query('SELECT id FROM payment_method_category LIMIT 1');
        if (catRes.rows.length > 0) {
            dummyCategoryId = catRes.rows[0].id;
        } else {
            dummyCategoryId = uuidv4();
            await client.query(
                'INSERT INTO payment_method_category (id, name, created_at, updated_at) VALUES ($1, $2, NOW(), NOW())',
                [dummyCategoryId, 'General']
            );
        }

        for (const pm of paymentMethodsData) {
            const res = await client.query('SELECT id FROM payment_method WHERE code = $1 OR name = $2', [pm.code, pm.name]);
            let id = '';

            if (res.rows.length > 0) {
                id = res.rows[0].id;
                // Update name if needed to match exact request, but mostly code is key
                await client.query('UPDATE payment_method SET name = $1, updated_at = NOW() WHERE id = $2', [pm.name, id]);
            } else {
                id = uuidv4();
                await client.query(
                    'INSERT INTO payment_method (id, name, code, category_id, is_active, archived, created_at, updated_at) VALUES ($1, $2, $3, $4, TRUE, FALSE, NOW(), NOW())',
                    [id, pm.name, pm.code, dummyCategoryId]
                );
            }
            paymentMethodIds[pm.code] = id;
        }

        // 3. Fetch Products (Menu + Price)
        // We need menu_id, selling_price (unit_price), and maybe unit_cost
        // Joining menu and recipe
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

        let products = productsRes.rows.filter((p: any) => p.price > 0);

        if (products.length === 0) {
            // Fallback: create some dummy products if none exist
            // But user said "ambil data ... dari halaman Katalog Produk", implying there IS data. 
            // If empty, we can't do much transaction generation that makes sense.
            // Let's assume there is at least something. 
            // If really nothing, we might insert dummy menus, but let's hope not.
            console.warn("No products found with price. Seeding might fail to generate valid items.");
        }

        // 4. Delete Existing Transactions (Dummy ones)
        // WARNING: This deletes ALL transactions. User asked to "ubah data dummy".
        // Assuming this is a dev environment or user wants a reset.
        await client.query('DELETE FROM transaction_item');
        await client.query('DELETE FROM transaction');

        // Also clear customers created by transactions if needed? 
        // Maybe not, customers might be real.
        // Use a few dummy customers.
        const customers = [
            { name: 'Budi Santoso', wa: '081234567890' },
            { name: 'Siti Aminah', wa: '081234567891' },
            { name: 'Ahmad Rizki', wa: '081234567892' },
            { name: 'Dewi Lestari', wa: '081234567893' },
            { name: 'Umum', wa: '' }, // Walk-in
        ];

        const customerIds: string[] = [];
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

        // 5. Generate Transactions
        // Period: Last 30 days
        const totalDays = 30;
        const now = new Date();

        let totalTxCreated = 0;

        for (let i = 0; i < totalDays; i++) {
            const date = new Date(now);
            date.setDate(date.getDate() - i);

            // Vary transactions per day per outlet
            for (const outletId of outletIds) {
                // Random 5 to 15 transactions per outlet per day
                const dailyTxCount = Math.floor(Math.random() * 10) + 5;

                for (let j = 0; j < dailyTxCount; j++) {
                    // Random time between 08:00 and 21:00
                    const hour = Math.floor(Math.random() * 13) + 8;
                    const minute = Math.floor(Math.random() * 60);
                    const txDate = new Date(date);
                    txDate.setHours(hour, minute, 0, 0);

                    const txId = uuidv4();

                    // Random Customer
                    const customerId = customerIds[Math.floor(Math.random() * customerIds.length)];

                    // Random Payment Method
                    const pmCodes = Object.keys(paymentMethodIds);
                    const pmCode = pmCodes[Math.floor(Math.random() * pmCodes.length)];
                    const pmId = paymentMethodIds[pmCode];

                    // Random Items (1 to 4 kinds)
                    const numItems = Math.floor(Math.random() * 4) + 1;
                    const txItems: any[] = [];
                    let totalAmount = 0;
                    let totalCost = 0;

                    for (let k = 0; k < numItems; k++) {
                        if (products.length === 0) break;
                        const product = products[Math.floor(Math.random() * products.length)];
                        const qty = Math.floor(Math.random() * 3) + 1;
                        const lineTotal = qty * parseFloat(product.price);
                        const lineCost = qty * parseFloat(product.cost);

                        txItems.push({
                            id: uuidv4(),
                            menu_id: product.menu_id,
                            qty,
                            unit_price: parseFloat(product.price),
                            unit_cost: parseFloat(product.cost),
                            line_total: lineTotal,
                            line_cost: lineCost
                        });

                        totalAmount += lineTotal;
                        totalCost += lineCost;
                    }

                    if (txItems.length === 0) continue;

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
                            `ORD-${new Date(txDate).getTime()}-${Math.floor(Math.random() * 1000)}`,
                            totalAmount,
                            totalCost,
                            totalAmount, // Assuming exact payment for simplicity
                            0,
                            pmId,
                            'success',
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

        // 6. Generate Pending Transactions (for testing Self Order / Pesanan Masuk)
        const pendingCount = 5;

        for (let i = 0; i < pendingCount; i++) {
            const txDate = new Date(); // Now
            const txId = uuidv4();
            const outletId = outletIds[0]; // Use first outlet
            const customerId = customerIds[0]; // Use first customer

            // Use a random payment method
            const pmCodes = Object.keys(paymentMethodIds);
            const pmCode = pmCodes[Math.floor(Math.random() * pmCodes.length)];
            const pmId = paymentMethodIds[pmCode];

            // Items
            if (products.length > 0) {
                const product = products[0]; // Simple item
                const qty = 1;
                const price = parseFloat(product.price);
                const cost = parseFloat(product.cost);
                const totalAmount = price * qty;
                const totalCost = cost * qty;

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
                        totalAmount,
                        totalCost,
                        0, // Paid 0
                        0, // Change 0
                        pmId,
                        'draft', // Use draft for pending/self-order
                        txDate,
                        outletId,
                        customerId,
                        false
                    ]
                );

                // Insert Item
                await client.query(
                    `INSERT INTO transaction_item (
                        id, transaction_id, menu_id, qty, unit_price, unit_cost, line_total, created_at, updated_at
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)`,
                    [
                        uuidv4(),
                        txId,
                        product.menu_id,
                        qty,
                        price,
                        cost,
                        totalAmount,
                        txDate
                    ]
                );
            }
        }

        await client.query('COMMIT');

        return NextResponse.json({
            success: true,
            message: `Successfully seeded ${totalTxCreated} transactions`,
            outlets: outletNames,
            paymentMethods: Object.keys(paymentMethodIds),
            productsFound: products.length
        });

    } catch (error: any) {
        await client.query('ROLLBACK');
        console.error('Seeding error:', error);
        return NextResponse.json({
            success: false,
            error: error.message
        }, { status: 500 });
    } finally {
        client.release();
    }
}
