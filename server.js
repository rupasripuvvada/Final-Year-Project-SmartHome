
/**
 * SmartHome Real MySQL & Email API Bridge
 * 
 * SETUP STEPS:
 * 1. Install MySQL (XAMPP or MySQL Community Server)
 * 2. Run: CREATE DATABASE smarthome_db;
 * 3. Run: npm install express mysql2 cors body-parser nodemailer
 * 4. Configure credentials below
 * 5. Run: node server.js
 */

const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const bodyParser = require('body-parser');
const nodemailer = require('nodemailer');

const app = express();
app.use(cors());
app.use(bodyParser.json({ limit: '10mb' }));

// --- DATABASE CONFIGURATION ---
const dbConfig = {
    host: 'localhost',
    user: 'root',      // Default for XAMPP is 'root'
    password: '',      // Default for XAMPP is empty ''
    database: 'smarthome_db'
};

// --- EMAIL CONFIGURATION (Gmail Example) ---
// Note: You MUST use an "App Password", not your normal password.
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: 'your-email@gmail.com', 
        pass: 'xxxx-xxxx-xxxx-xxxx' 
    }
});

let pool;

async function initDB() {
    console.log('--- Attempting MySQL Connection ---');
    try {
        pool = mysql.createPool({
            ...dbConfig,
            waitForConnections: true,
            connectionLimit: 10
        });
        // Test connection
        const conn = await pool.getConnection();
        console.log('✅ SUCCESS: MySQL Connected to "smarthome_db"');
        conn.release();
    } catch (err) {
        console.error('❌ MYSQL ERROR:', err.message);
        console.log('👉 ACTION REQUIRED: Ensure MySQL is running and "smarthome_db" exists.');
    }
}

// --- EMAIL ENDPOINT ---
app.post('/api/send-email', async (req, res) => {
    const { to, subject, body } = req.body;
    console.log(`📧 Attempting to send email to: ${to}`);
    
    const mailOptions = {
        from: '"SmartHome AI" <no-reply@smarthome.ai>',
        to: to,
        subject: subject,
        text: body,
        html: `<div style="font-family:sans-serif;padding:20px;border-radius:10px;border:1px solid #eee;">
                <h2 style="color:#6366f1;">SmartHome AI Alert</h2>
                <p style="white-space:pre-wrap;">${body}</p>
               </div>`
    };

    try {
        if (transporter.options.auth.pass.includes('xxxx')) {
            throw new Error("Email App Password not configured in server.js");
        }
        await transporter.sendMail(mailOptions);
        console.log(`✅ Email sent to ${to}`);
        res.json({ success: true, status: 'Delivered' });
    } catch (err) {
        console.error('❌ MAIL ERROR:', err.message);
        res.status(500).json({ success: false, error: err.message, status: 'Failed' });
    }
});

// --- DATA SYNC ENDPOINTS ---
const syncTable = async (table, email, items, columnMap, res) => {
    if (!pool) return res.status(503).send("Database not initialized");
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        await connection.execute(`DELETE FROM ${table} WHERE user_email = ?`, [email]);
        for (const item of items) {
            const cols = ['user_email', ...Object.values(columnMap)];
            const placeholders = cols.map(() => '?').join(',');
            const vals = [email, ...Object.keys(columnMap).map(k => {
                const val = item[k];
                return (Array.isArray(val) || (val && typeof val === 'object')) ? JSON.stringify(val) : val;
            })];
            await connection.execute(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${placeholders})`, vals);
        }
        await connection.commit();
        res.json({ success: true });
    } catch (err) {
        await connection.rollback();
        res.status(500).send(err.message);
    } finally {
        connection.release();
    }
};

app.get('/api/inventory', async (req, res) => {
    try {
        const [rows] = await pool.execute('SELECT * FROM inventory WHERE user_email = ?', [req.query.email]);
        res.json(rows);
    } catch (err) { res.status(500).send(err.message); }
});

app.post('/api/inventory', (req, res) => {
    syncTable('inventory', req.body.email, req.body.items, {
        id: 'id', name: 'name', category: 'category', quantity: 'quantity', 
        unit: 'unit', purchaseDate: 'purchase_date', expiryDate: 'expiry_date', minStockLevel: 'min_stock_level'
    }, res);
});

app.get('/api/profile', async (req, res) => {
    try {
        const [rows] = await pool.execute('SELECT * FROM profiles WHERE user_email = ?', [req.query.email]);
        res.json(rows[0] || null);
    } catch (err) { res.status(500).send(err.message); }
});

app.post('/api/profile', async (req, res) => {
    try {
        const { email, profile } = req.body;
        await pool.execute(
            'INSERT INTO profiles (user_email, household_size, diet_preference, allergies, email_alerts) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE household_size=?, diet_preference=?, allergies=?, email_alerts=?',
            [email, profile.size, profile.preference, JSON.stringify(profile.allergies), profile.emailAlerts, profile.size, profile.preference, JSON.stringify(profile.allergies), profile.emailAlerts]
        );
        res.json({ success: true });
    } catch (err) { res.status(500).send(err.message); }
});

// Added missing endpoints for other tabs
app.get('/api/food', async (req, res) => {
    try { const [rows] = await pool.execute('SELECT * FROM food_monitor WHERE user_email = ?', [req.query.email]); res.json(rows); } catch (err) { res.status(500).send(err.message); }
});
app.post('/api/food', (req, res) => {
    syncTable('food_monitor', req.body.email, req.body.foods, { id: 'id', name: 'name', ingredients: 'ingredients', freshnessNotes: 'freshness_notes', expiryDate: 'expiry_date', identifiedAt: 'identified_at' }, res);
});

app.get('/api/vault', async (req, res) => {
    try { const [rows] = await pool.execute('SELECT * FROM asset_vault WHERE user_email = ?', [req.query.email]); res.json(rows); } catch (err) { res.status(500).send(err.message); }
});
app.post('/api/vault', (req, res) => {
    syncTable('asset_vault', req.body.email, req.body.assets, { id: 'id', productName: 'product_name', brand: 'brand', purchaseDate: 'purchase_date', expiryDate: 'expiry_date', modelNumber: 'model_number' }, res);
});

app.get('/api/waste', async (req, res) => {
    try { const [rows] = await pool.execute('SELECT * FROM waste_history WHERE user_email = ?', [req.query.email]); res.json(rows); } catch (err) { res.status(500).send(err.message); }
});
app.post('/api/waste', (req, res) => {
    syncTable('waste_history', req.body.email, req.body.waste, { id: 'id', itemName: 'item_name', category: 'category', quantity: 'quantity', date: 'waste_date' }, res);
});

app.get('/api/mealplan', async (req, res) => {
    try { const [rows] = await pool.execute('SELECT * FROM meal_plans WHERE user_email = ? ORDER BY plan_date', [req.query.email]); res.json(rows); } catch (err) { res.status(500).send(err.message); }
});
app.post('/api/mealplan', (req, res) => {
    syncTable('meal_plans', req.body.email, req.body.plan, { date: 'plan_date', dayName: 'day_name', breakfast: 'breakfast', lunch: 'lunch', dinner: 'dinner' }, res);
});

app.get('/api/health', (req, res) => res.json({ status: 'online', db: !!pool }));

const PORT = 3000;
app.listen(PORT, () => {
    initDB();
    console.log(`🚀 SmartHome Bridge Active: http://localhost:${PORT}`);
    console.log(`👉 Press CTRL+C to stop the server.`);
});
