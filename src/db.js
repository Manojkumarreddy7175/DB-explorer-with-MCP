import initSqlJs from "sql.js";
import { readFileSync, writeFileSync, existsSync } from "fs";
import { fileURLToPath } from "url";
import path from "path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, "../sample.db");

// ── Bootstrap sql.js and create the sample DB ────────────────────────────────
const SQL = await initSqlJs();

let db;
if (existsSync(DB_PATH)) {
  const fileBuffer = readFileSync(DB_PATH);
  db = new SQL.Database(fileBuffer);
} else {
  db = new SQL.Database();
}

// Helper: persist DB to disk after writes
function saveDb() {
  const data = db.export();
  writeFileSync(DB_PATH, Buffer.from(data));
}

// ── Create tables ─────────────────────────────────────────────────────────────
db.run(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    country TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  )
`);

db.run(`
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT,
    price REAL NOT NULL,
    stock INTEGER DEFAULT 0
  )
`);

db.run(`
  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    product_id INTEGER,
    quantity INTEGER NOT NULL,
    total REAL NOT NULL,
    status TEXT DEFAULT 'pending',
    ordered_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
  )
`);

// ── Seed data (only if tables are empty) ─────────────────────────────────────
const userCount = db.exec("SELECT COUNT(*) FROM users")[0].values[0][0];
if (userCount === 0) {
  const users = [
    ["Alice Johnson", "alice@example.com", "USA"],
    ["Bob Smith", "bob@example.com", "UK"],
    ["Carlos Diaz", "carlos@example.com", "Spain"],
    ["Diana Lee", "diana@example.com", "Canada"],
    ["Edward Kim", "edward@example.com", "South Korea"],
    ["Fatima Ali", "fatima@example.com", "UAE"],
    ["George Brown", "george@example.com", "Australia"],
    ["Hannah Green", "hannah@example.com", "India"],
  ];
  users.forEach(([name, email, country]) => {
    db.run("INSERT INTO users (name, email, country) VALUES (?, ?, ?)", [
      name, email, country,
    ]);
  });

  const products = [
    ["Wireless Headphones", "Electronics", 79.99, 120],
    ["Mechanical Keyboard", "Electronics", 129.99, 45],
    ["Running Shoes", "Apparel", 59.99, 200],
    ["Coffee Maker", "Kitchen", 49.99, 80],
    ["Yoga Mat", "Fitness", 29.99, 300],
    ["Smart Watch", "Electronics", 199.99, 60],
    ["Desk Lamp", "Home", 34.99, 150],
    ["Protein Powder", "Health", 39.99, 90],
  ];
  products.forEach(([name, category, price, stock]) => {
    db.run(
      "INSERT INTO products (name, category, price, stock) VALUES (?, ?, ?, ?)",
      [name, category, price, stock]
    );
  });

  const orders = [
    [1, 1, 2, 159.98, "delivered"],
    [2, 3, 1, 59.99, "delivered"],
    [3, 6, 1, 199.99, "shipped"],
    [4, 2, 2, 259.98, "delivered"],
    [5, 4, 3, 89.97, "pending"],
    [1, 5, 1, 29.99, "delivered"],
    [6, 7, 2, 69.98, "shipped"],
    [7, 8, 1, 39.99, "pending"],
    [8, 1, 1, 79.99, "cancelled"],
    [2, 6, 1, 199.99, "delivered"],
    [3, 2, 1, 129.99, "delivered"],
    [4, 4, 2, 99.98, "pending"],
  ];
  orders.forEach(([uid, pid, qty, total, status]) => {
    db.run(
      "INSERT INTO orders (user_id, product_id, quantity, total, status) VALUES (?, ?, ?, ?, ?)",
      [uid, pid, qty, total, status]
    );
  });

  saveDb();
  console.error("✅ sample.db seeded successfully.");
} else {
  console.error("✅ sample.db loaded — already has data.");
}

export { db };
