import Database from 'better-sqlite3'
import { app } from 'electron'
import { join } from 'path'

// ─── DB Path ────────────────────────────────────────────────────────────────
const dbPath = join(app.getPath('userData'), 'tailor-shop.db')
let db

// ─── Initialize DB ──────────────────────────────────────────────────────────
export function initDatabase() {
  db = new Database(dbPath)
  db.pragma('journal_mode = WAL') // faster writes
  db.pragma('foreign_keys = ON')
  createTables()
  try { db.exec('ALTER TABLE orders ADD COLUMN quantity INTEGER NOT NULL DEFAULT 1;') } catch (e) {}
  try { db.exec('ALTER TABLE orders ADD COLUMN cloth_details TEXT DEFAULT "";') } catch (e) {}
  try { db.exec('ALTER TABLE customers ADD COLUMN is_deleted INTEGER DEFAULT 0;') } catch (e) {}
  
  // Migration to fix the 'status' CHECK constraint
  const tableInfo = db.prepare("PRAGMA table_info(orders)").all();
  const hasNotes = tableInfo.some(c => c.name === 'notes'); // Check for older versions
  
  // We check the actual schema to see if it contains the old CHECK constraint
  const schema = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='orders'").get();
  if (schema && schema.sql.includes("CHECK (status IN")) {
    console.log('🔄 Migrating orders table to support new statuses...');
    db.transaction(() => {
      // 1. Create a temporary table with the new schema (no CHECK constraint)
      db.exec(`
        CREATE TABLE orders_new (
          id              INTEGER PRIMARY KEY AUTOINCREMENT,
          customer_id     INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
          order_type      TEXT NOT NULL,
          slip_no         TEXT NOT NULL UNIQUE,
          date_taken      TEXT NOT NULL,
          delivery_date   TEXT NOT NULL,
          status          TEXT NOT NULL,
          base_price      REAL NOT NULL DEFAULT 0,
          extra_charges   REAL NOT NULL DEFAULT 0,
          discount        REAL NOT NULL DEFAULT 0,
          paid_amount     REAL NOT NULL DEFAULT 0,
          payment_status  TEXT NOT NULL,
          notes           TEXT,
          quantity        INTEGER NOT NULL DEFAULT 1,
          cloth_details   TEXT DEFAULT "",
          created_at      TEXT NOT NULL DEFAULT (datetime('now','localtime'))
        );
      `);
      // 2. Copy data
      db.exec(`
        INSERT INTO orders_new (id, customer_id, order_type, slip_no, date_taken, delivery_date, status, base_price, extra_charges, discount, paid_amount, payment_status, notes, quantity, cloth_details, created_at)
        SELECT id, customer_id, order_type, slip_no, date_taken, delivery_date, status, base_price, extra_charges, discount, paid_amount, payment_status, notes, quantity, cloth_details, created_at FROM orders;
      `);
      // 3. Swap tables
      db.exec("DROP TABLE orders;");
      db.exec("ALTER TABLE orders_new RENAME TO orders;");
      db.exec("CREATE INDEX idx_orders_customer ON orders(customer_id);");
      db.exec("CREATE INDEX idx_orders_slip ON orders(slip_no);");
    })();
    console.log('✅ Migration complete!');
  }

  seedDefaultSettings()
  return db
}

export function getDb() {
  if (!db) {
    throw new Error('Database not initialized. Please ensure Visual Studio C++ Build Tools are installed, then run "npm run rebuild".')
  }
  return db
}

// ─── Schema ─────────────────────────────────────────────────────────────────
function createTables() {
  db.exec(`
    -- Customers
    CREATE TABLE IF NOT EXISTS customers (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      name        TEXT NOT NULL,
      mobile      TEXT NOT NULL,
      is_deleted  INTEGER DEFAULT 0,
      created_at  TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );
    CREATE INDEX IF NOT EXISTS idx_customers_mobile ON customers(mobile);
    CREATE INDEX IF NOT EXISTS idx_customers_name   ON customers(name);

    -- Orders
    CREATE TABLE IF NOT EXISTS orders (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id     INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      order_type      TEXT NOT NULL CHECK(order_type IN ('sq','coat')),
      slip_no         TEXT NOT NULL UNIQUE,
      date_taken      TEXT NOT NULL,
      delivery_date   TEXT NOT NULL,
      status          TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','ready','delivered','cancelled')),
      -- Pricing
      base_price      REAL NOT NULL DEFAULT 0,
      extra_charges   REAL NOT NULL DEFAULT 0,
      discount        REAL NOT NULL DEFAULT 0,
      total_amount    REAL GENERATED ALWAYS AS (base_price + extra_charges - discount) STORED,
      -- Payment / Credit tracking
      paid_amount     REAL NOT NULL DEFAULT 0,
      payment_status  TEXT NOT NULL DEFAULT 'unpaid' CHECK(payment_status IN ('unpaid','partial','paid')),
      notes           TEXT DEFAULT '',
      quantity        INTEGER NOT NULL DEFAULT 1,
      cloth_details   TEXT DEFAULT '',
      created_at      TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );
    CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);
    CREATE INDEX IF NOT EXISTS idx_orders_status   ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_orders_date     ON orders(date_taken);

    -- Measurements (key-value, flexible)
    CREATE TABLE IF NOT EXISTS measurements (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id    INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      field_name  TEXT NOT NULL,
      field_value TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS idx_meas_order ON measurements(order_id);

    -- App settings
    CREATE TABLE IF NOT EXISTS settings (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL DEFAULT ''
    );
  `)
}

// ─── Default Settings ────────────────────────────────────────────────────────
function seedDefaultSettings() {
  const insert = db.prepare(
    `INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)`
  )
  insert.run('shop_name', 'My Tailor Shop')
  insert.run('shop_address', 'Main Bazaar, City')
  insert.run('shop_phone', '')
  insert.run('last_slip_no', '0')
  insert.run('sq_base_price', '2500')
  insert.run('coat_base_price', '5000')
  insert.run('theme', 'dark')
}

export { dbPath }
