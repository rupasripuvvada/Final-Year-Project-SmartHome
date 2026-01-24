/**
 * SmartHome Real MySQL & Email API Bridge
 */

require("dotenv").config();

const express = require("express");
const mysql = require("mysql2/promise");
const cors = require("cors");
const nodemailer = require("nodemailer");

const app = express();

// -------------------- MIDDLEWARE --------------------
app.use(cors({ origin: "http://localhost:3000" }));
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

let pool = null;

// -------------------- INIT DATABASE --------------------
async function initDB() {
  try {
    pool = mysql.createPool(dbConfig);
    const conn = await pool.getConnection();
    console.log("✅ MySQL Connected to", dbConfig.database);
    conn.release();
  } catch (err) {
    console.log(err);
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
app.post("/api/send-email", async (req, res) => {
  const { to, subject, body } = req.body;

  try {
    if (!to || !subject || !body) {
      return res.status(400).json({
        success: false,
        status: "Missing email fields"
      });
    }

    if (!process.env.MAIL_USER || !process.env.MAIL_PASS) {
      throw new Error("Email credentials not configured");
    }

    await transporter.sendMail({
      from: `"SmartHome AI" <${process.env.MAIL_USER}>`,
      to,
      subject,
      html: `
        <div style="font-family: Arial, sans-serif">
          <h2>SmartHome AI Alert</h2>
          <p>${body.replace(/\n/g, "<br/>")}</p>
        </div>
      `
    });

    console.log("📧 Email sent to:", to);

    res.json({ success: true, status: "Delivered" });
  } catch (err) {
    console.error("❌ Email Error:", err.message);
    res.status(500).json({ success: false, status: err.message });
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
      profile.emailAlerts ? 1 : 0,
      profile.size,
      profile.preference,
      JSON.stringify(profile.allergies),
      profile.emailAlerts ? 1 : 0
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


app.post('/api/food', async (req, res) => {
  syncTable(
    'food_monitor',
    req.body.email,
    req.body.foods,
    {
      id: 'id',
      name: 'name',
      ingredients: 'ingredients',
      freshnessNotes: 'freshness_notes',
      expiryDate: 'expiry_date',
      identifiedAt: 'identified_at'
    },
    res
  );

  // 🔔 SEND EMAIL
  if (req.body.foods?.length) {
    const items = req.body.foods
      .map(f => `${f.name} (expires on ${f.expiryDate})`)
      .join('\n');

    await transporter.sendMail({
      to: req.body.email,
      subject: 'SmartHome Food Expiry Alert',
      text: `The following food items need attention:\n\n${items}`
    });
  }
});

app.post('/api/vault', async (req, res) => {
  syncTable(
    'asset_vault',
    req.body.email,
    req.body.assets,
    {
      id: 'id',
      productName: 'product_name',
      brand: 'brand',
      purchaseDate: 'purchase_date',
      expiryDate: 'expiry_date',
      modelNumber: 'model_number'
    },
    res
  );

  // 🔔 SEND WARRANTY EMAIL
  if (req.body.assets?.length) {
    const items = req.body.assets
      .map(a => `${a.productName} (${a.brand}) expires on ${a.expiryDate}`)
      .join('\n');

    await transporter.sendMail({
      to: req.body.email,
      subject: 'SmartHome Warranty Reminder',
      text: `Warranty items nearing expiry:\n\n${items}`
    });
  }
});

// -------------------- START SERVER --------------------
const PORT = 5000;
app.listen(PORT, () => {
  initDB();
  console.log(`🚀 SmartHome Backend running at http://localhost:${PORT}`);
});
