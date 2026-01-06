/**
 * SmartHome Real MySQL & Email API Bridge
 *
 * SETUP:
 * 1. Start MySQL (XAMPP / WAMP)
 * 2. CREATE DATABASE smarthome_db;
 * 3. npm install express mysql2 cors nodemailer dotenv
 * 4. node server.js
 */

require("dotenv").config();

const express = require("express");
const mysql = require("mysql2/promise");
const cors = require("cors");
const nodemailer = require("nodemailer");

const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" }));

// -------------------- DATABASE CONFIG --------------------
const dbConfig = {
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASS || "",
  database: process.env.DB_NAME || "smarthome_db",
  waitForConnections: true,
  connectionLimit: 10
};

let pool;

// -------------------- INIT DATABASE --------------------
async function initDB() {
  try {
    pool = mysql.createPool(dbConfig);
    const conn = await pool.getConnection();
    console.log("✅ MySQL Connected to smarthome_db");
    conn.release();
  } catch (err) {
    console.error("❌ MySQL Connection Failed:", err.message);
    pool = null;
  }
}

// -------------------- DB GUARD --------------------
app.use((req, res, next) => {
  if (!pool && req.path !== "/api/health") {
    return res.status(503).json({ error: "Database Offline" });
  }
  next();
});

// -------------------- EMAIL CONFIG --------------------
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS
  }
});

// -------------------- HEALTH CHECK --------------------
app.get("/api/health", async (req, res) => {
  try {
    if (!pool) throw new Error("DB not initialized");
    await pool.query("SELECT 1");
    res.json({ status: "online", db: true });
  } catch {
    res.json({ status: "offline", db: false });
  }
});

// -------------------- SEND EMAIL --------------------
// -------------------- SEND EMAIL --------------------
app.post("/api/send-email", async (req, res) => {
  const { to, subject, body } = req.body;

  try {
    if (!process.env.MAIL_PASS) {
      throw new Error("Email credentials not configured");
    }

    await transporter.sendMail({
      from: `"SmartHome AI" <${process.env.MAIL_USER}>`,
      to,
      subject,
      text: body,
      html: `<div style="font-family:sans-serif">
              <h2>SmartHome AI Alert</h2>
              <p>${body.replace(/\n/g, "<br/>")}</p>
             </div>`
    });

    res.json({ success: true, status: "Delivered" });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// -------------------- HELPER: SYNC TABLE --------------------
async function syncTable(table, email, items, columnMap, res) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    await conn.execute(`DELETE FROM ${table} WHERE user_email = ?`, [email]);

    for (const item of items) {
      const columns = ["user_email", ...Object.values(columnMap)];
      const values = [
        email,
        ...Object.keys(columnMap).map(k => {
          const v = item[k];
          return typeof v === "object" ? JSON.stringify(v) : v;
        })
      ];

      const placeholders = columns.map(() => "?").join(",");

      await conn.execute(
        `INSERT INTO ${table} (${columns.join(",")}) VALUES (${placeholders})`,
        values
      );
    }

    await conn.commit();
    res.json({ success: true });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
}

// -------------------- INVENTORY --------------------
app.get("/api/inventory", async (req, res) => {
  const [rows] = await pool.execute(
    "SELECT * FROM inventory WHERE user_email = ?",
    [req.query.email]
  );
  res.json(rows);
});

app.post("/api/inventory", (req, res) =>
  syncTable(
    "inventory",
    req.body.email,
    req.body.items,
    {
      name: "name",
      category: "category",
      quantity: "quantity",
      unit: "unit",
      purchaseDate: "purchase_date",
      expiryDate: "expiry_date",
      minStockLevel: "min_stock_level"
    },
    res
  )
);

// -------------------- PROFILE --------------------
app.get("/api/profile", async (req, res) => {
  const [rows] = await pool.execute(
    "SELECT * FROM profiles WHERE user_email = ?",
    [req.query.email]
  );
  res.json(rows[0] || null);
});

app.post("/api/profile", async (req, res) => {
  const { email, profile } = req.body;

  await pool.execute(
    `INSERT INTO profiles 
     (user_email, household_size, diet_preference, allergies, email_alerts)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
     household_size=?, diet_preference=?, allergies=?, email_alerts=?`,
    [
      email,
      profile.size,
      profile.preference,
      JSON.stringify(profile.allergies),
      profile.emailAlerts,
      profile.size,
      profile.preference,
      JSON.stringify(profile.allergies),
      profile.emailAlerts
    ]
  );

  res.json({ success: true });
});

// -------------------- MEAL PLAN --------------------
app.get("/api/mealplan", async (req, res) => {
  const [rows] = await pool.execute(
    "SELECT * FROM meal_plans WHERE user_email = ? ORDER BY plan_date",
    [req.query.email]
  );
  res.json(rows);
});

app.post("/api/mealplan", (req, res) =>
  syncTable(
    "meal_plans",
    req.body.email,
    req.body.plan,
    {
      date: "plan_date",
      dayName: "day_name",
      breakfast: "breakfast",
      lunch: "lunch",
      dinner: "dinner"
    },
    res
  )
);

// -------------------- AUTO REMOVE USED INGREDIENTS --------------------
app.post("/api/use-ingredients", async (req, res) => {
  const { user_email, ingredients } = req.body;
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    for (const item of ingredients) {
      await conn.execute(
        `UPDATE inventory 
         SET quantity = quantity - ? 
         WHERE name = ? AND user_email = ?`,
        [item.qty, item.name, user_email]
      );
    }

    await conn.execute(
      "DELETE FROM inventory WHERE quantity <= 0 AND user_email = ?",
      [user_email]
    );

    await conn.commit();
    res.json({ success: true });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

// -------------------- START SERVER --------------------
const PORT = 5000;
app.listen(PORT, () => {
  initDB();
  console.log(`🚀 SmartHome Backend running at http://localhost:${PORT}`);
});
