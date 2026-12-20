import { getDb } from './database.js'
import { app, dialog } from 'electron'
import { join } from 'path'
import fs from 'fs'

// ════════════════════════════════════════════════════════════════════════════
//  SETTINGS
// ════════════════════════════════════════════════════════════════════════════

export function getSetting(key) {
  const db = getDb()
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key)
  return row ? row.value : null
}

export function setSetting(key, value) {
  const db = getDb()
  db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, String(value))
  return { success: true }
}

export function getAllSettings() {
  const db = getDb()
  const rows = db.prepare('SELECT key, value FROM settings').all()
  return Object.fromEntries(rows.map((r) => [r.key, r.value]))
}

// ════════════════════════════════════════════════════════════════════════════
//  SLIP NUMBER
// ════════════════════════════════════════════════════════════════════════════

export function getNextSlipNo() {
  const db = getDb()
  const current = parseInt(getSetting('last_slip_no') || '0', 10)
  const next = current + 1
  db.prepare('UPDATE settings SET value = ? WHERE key = ?').run(String(next), 'last_slip_no')
  return `SL-${String(next).padStart(4, '0')}`
}

// ════════════════════════════════════════════════════════════════════════════
//  CUSTOMERS
// ════════════════════════════════════════════════════════════════════════════

export function searchCustomers(query) {
  const db = getDb()
  const cleanId = query.replace(/\D/g, '') || '-1' // strip out #C- to just search ID number
  return db
    .prepare(
      `SELECT c.*,
        (SELECT COUNT(*) FROM orders o WHERE o.customer_id = c.id) as order_count,
        (SELECT o.slip_no FROM orders o WHERE o.customer_id = c.id ORDER BY o.created_at DESC LIMIT 1) as latest_slip,
        (SELECT o.status FROM orders o WHERE o.customer_id = c.id ORDER BY o.created_at DESC LIMIT 1) as latest_status
       FROM customers c
       WHERE (c.name LIKE ? OR c.mobile LIKE ? OR c.id = ?) AND c.is_deleted = 0
       ORDER BY c.created_at DESC
       LIMIT 50`
    )
    .all(`%${query}%`, `%${query}%`, cleanId)
}

export function getCustomerById(id) {
  const db = getDb()
  return db.prepare('SELECT * FROM customers WHERE id = ?').get(id)
}

export function createCustomer(data) {
  const db = getDb()
  // Check if customer with same mobile exists
  const existing = db.prepare('SELECT * FROM customers WHERE mobile = ?').get(data.mobile)
  if (existing) return { success: true, customerId: existing.id, existing: true }

  const result = db
    .prepare('INSERT INTO customers (name, mobile) VALUES (?, ?)')
    .run(data.name, data.mobile)
  return { success: true, customerId: result.lastInsertRowid, existing: false }
}

export function updateCustomer(id, data) {
  const db = getDb()
  db.prepare('UPDATE customers SET name = ?, mobile = ? WHERE id = ?').run(data.name, data.mobile, id)
  return { success: true }
}

export function deleteCustomer(id) {
  console.log('🗑️ Deleting customer:', id)
  const db = getDb()
  db.prepare('UPDATE customers SET is_deleted = 1 WHERE id = ?').run(id)
  return { success: true }
}

// ════════════════════════════════════════════════════════════════════════════
//  ORDERS
// ════════════════════════════════════════════════════════════════════════════

export function createOrder(data) {
  const db = getDb()
  const slipNo = getNextSlipNo()

  const result = db
    .prepare(
      `INSERT INTO orders
        (customer_id, order_type, slip_no, date_taken, delivery_date, status,
         base_price, extra_charges, discount, paid_amount, payment_status, notes, quantity, cloth_details)
       VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      data.customerId,
      data.orderType,
      slipNo,
      data.dateTaken,
      data.deliveryDate,
      data.basePrice || 0,
      data.extraCharges || 0,
      data.discount || 0,
      data.paidAmount || 0,
      data.paymentStatus || 'unpaid',
      data.notes || '',
      data.quantity || 1,
      data.clothDetails || ''
    )

  const orderId = result.lastInsertRowid

  // Save measurements in bulk
  if (data.measurements && data.measurements.length > 0) {
    const insertMeas = db.prepare(
      'INSERT INTO measurements (order_id, field_name, field_value) VALUES (?, ?, ?)'
    )
    const insertMany = db.transaction((items) => {
      for (const m of items) insertMeas.run(orderId, m.field_name, m.field_value)
    })
    insertMany(data.measurements)
  }

  return { success: true, orderId, slipNo }
}

export function updateOrder(id, data) {
  const db = getDb()
  db.prepare(
    `UPDATE orders SET
      delivery_date = ?, status = ?,
      base_price = ?, extra_charges = ?, discount = ?,
      paid_amount = ?, payment_status = ?, notes = ?,
      quantity = ?, cloth_details = ?
     WHERE id = ?`
  ).run(
    data.deliveryDate,
    data.status,
    data.basePrice || 0,
    data.extraCharges || 0,
    data.discount || 0,
    data.paidAmount || 0,
    data.paymentStatus || 'unpaid',
    data.notes || '',
    data.quantity || 1,
    data.clothDetails || '',
    id
  )
  return { success: true }
}

export function updateOrderStatus(id, status) {
  const db = getDb()
  db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id)
  return { success: true }
}

export function addPayment(orderId, amount) {
  const db = getDb()
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId)
  if (!order) return { success: false, error: 'Order not found' }

  const newPaid = Math.min(order.paid_amount + amount, order.total_amount)
  const remaining = order.total_amount - newPaid
  const paymentStatus = remaining <= 0 ? 'paid' : newPaid > 0 ? 'partial' : 'unpaid'

  db.prepare('UPDATE orders SET paid_amount = ?, payment_status = ? WHERE id = ?').run(
    newPaid,
    paymentStatus,
    orderId
  )
  return { success: true, newPaid, remaining, paymentStatus }
}

export function revertPayment(orderId) {
  console.log('🔄 Reverting payment for order:', orderId)
  const db = getDb()
  db.prepare("UPDATE orders SET paid_amount = 0, payment_status = 'unpaid' WHERE id = ?").run(orderId)
  return { success: true }
}

export function cancelOrder(orderId) {
  const db = getDb()
  db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?").run(orderId)
  return { success: true }
}

export function deleteOrder(id) {
  const db = getDb()
  db.prepare('DELETE FROM orders WHERE id = ?').run(id)
  return { success: true }
}

export function getOrderById(id) {
  const db = getDb()
  const order = db
    .prepare(
      `SELECT o.*, c.name as customer_name, c.mobile as customer_mobile, c.is_deleted as customer_is_deleted
       FROM orders o JOIN customers c ON o.customer_id = c.id
       WHERE o.id = ?`
    )
    .get(id)
  if (!order) return null

  order.measurements = getMeasurements(id)
  return order
}

export function getOrdersByCustomer(customerId) {
  const db = getDb()
  return db
    .prepare(
      `SELECT o.*, c.name as customer_name, c.mobile as customer_mobile
       FROM orders o JOIN customers c ON o.customer_id = c.id
       WHERE o.customer_id = ?
       ORDER BY o.created_at DESC`
    )
    .all(customerId)
}

export function duplicateOrder(orderId) {
  const db = getDb()
  const original = getOrderById(orderId)
  if (!original) return { success: false, error: 'Order not found' }

  // Create new order with same measurements
  return createOrder({
    customerId: original.customer_id,
    orderType: original.order_type,
    dateTaken: new Date().toISOString().split('T')[0],
    deliveryDate: original.delivery_date,
    basePrice: original.base_price,
    extraCharges: original.extra_charges,
    discount: original.discount,
    paidAmount: 0,
    paymentStatus: 'unpaid',
    notes: original.notes,
    quantity: original.quantity,
    clothDetails: original.cloth_details,
    measurements: original.measurements
  })
}

// ════════════════════════════════════════════════════════════════════════════
//  MEASUREMENTS
// ════════════════════════════════════════════════════════════════════════════

export function getMeasurements(orderId) {
  const db = getDb()
  return db.prepare('SELECT * FROM measurements WHERE order_id = ?').all(orderId)
}

export function upsertMeasurements(orderId, measurements) {
  const db = getDb()
  const del = db.prepare('DELETE FROM measurements WHERE order_id = ?')
  const ins = db.prepare(
    'INSERT INTO measurements (order_id, field_name, field_value) VALUES (?, ?, ?)'
  )
  const run = db.transaction((items) => {
    del.run(orderId)
    for (const m of items) ins.run(orderId, m.field_name, m.field_value)
  })
  run(measurements)
  return { success: true }
}

// ════════════════════════════════════════════════════════════════════════════
//  DASHBOARD STATS
// ════════════════════════════════════════════════════════════════════════════

export function getDashboardStats() {
  const db = getDb()

  const today = new Date().toISOString().split('T')[0]

  const todayOrders = db
    .prepare(`SELECT COUNT(*) as count FROM orders WHERE date_taken = ?`)
    .get(today)

  const pendingOrders = db
    .prepare(`SELECT COUNT(*) as count FROM orders WHERE status = 'pending'`)
    .get()

  const readyOrders = db
    .prepare(`SELECT COUNT(*) as count FROM orders WHERE status = 'ready'`)
    .get()

  const sqCount = db
    .prepare(`SELECT COUNT(*) as count FROM orders WHERE order_type = 'sq' AND date_taken = ?`)
    .get(today)

  const coatCount = db
    .prepare(`SELECT COUNT(*) as count FROM orders WHERE order_type = 'coat' AND date_taken = ?`)
    .get(today)

  const unpaidAmount = db
    .prepare(
      `SELECT COALESCE(SUM(total_amount - paid_amount), 0) as amount FROM orders WHERE payment_status != 'paid'`
    )
    .get()

  const todayRevenue = db
    .prepare(`SELECT COALESCE(SUM(paid_amount), 0) as amount FROM orders WHERE date_taken = ?`)
    .get(today)

  const revenueWeek = db
    .prepare(`SELECT COALESCE(SUM(paid_amount), 0) as amount FROM orders WHERE created_at >= date('now', 'localtime', '-7 days')`)
    .get()

  const revenueMonth = db
    .prepare(`SELECT COALESCE(SUM(paid_amount), 0) as amount FROM orders WHERE created_at >= date('now', 'localtime', '-30 days')`)
    .get()

  // Recent orders (last 20)
  const recentOrders = db
    .prepare(
      `SELECT o.*, c.name as customer_name, c.mobile as customer_mobile
       FROM orders o JOIN customers c ON o.customer_id = c.id
       ORDER BY o.created_at DESC LIMIT 20`
    )
    .all()

  return {
    todayOrders: todayOrders.count,
    pendingOrders: pendingOrders.count,
    readyOrders: readyOrders.count,
    sqCount: sqCount.count,
    coatCount: coatCount.count,
    unpaidAmount: unpaidAmount.amount,
    todayRevenue: todayRevenue.amount,
    revenueWeek: revenueWeek.amount,
    revenueMonth: revenueMonth.amount,
    recentOrders
  }
}

export function getAllOrders(filters = {}) {
  const db = getDb()
  let query = `SELECT o.*, c.name as customer_name, c.mobile as customer_mobile, c.is_deleted as customer_is_deleted
               FROM orders o JOIN customers c ON o.customer_id = c.id
               WHERE 1=1`
  const params = []

  if (filters.status) {
    query += ' AND o.status = ?'
    params.push(filters.status)
  }
  if (filters.paymentStatus) {
    query += ' AND o.payment_status = ?'
    params.push(filters.paymentStatus)
  }
  if (filters.date) {
    query += ' AND o.date_taken = ?'
    params.push(filters.date)
  }

  query += ' ORDER BY o.created_at DESC LIMIT 100'
  return db.prepare(query).all(...params)
}

// ════════════════════════════════════════════════════════════════════════════
//  BACKUP / RESTORE
// ════════════════════════════════════════════════════════════════════════════

export async function exportDatabase(win) {
  const { dbPath } = await import('./database.js')
  const result = await dialog.showSaveDialog(win, {
    title: 'Export Database Backup',
    defaultPath: `tailor-shop-backup-${new Date().toISOString().split('T')[0]}.db`,
    filters: [{ name: 'SQLite Database', extensions: ['db'] }]
  })
  if (result.canceled) return { success: false, canceled: true }
  fs.copyFileSync(dbPath, result.filePath)
  return { success: true, path: result.filePath }
}

export async function importDatabase(win) {
  const { dbPath, initDatabase } = await import('./database.js')
  const result = await dialog.showOpenDialog(win, {
    title: 'Restore Database Backup',
    filters: [{ name: 'SQLite Database', extensions: ['db'] }],
    properties: ['openFile']
  })
  if (result.canceled) return { success: false, canceled: true }
  const src = result.filePaths[0]
  fs.copyFileSync(src, dbPath)
  // Re-initialize DB from new file
  initDatabase()
  return { success: true }
}

export async function exportDatabaseJson(win) {
  const result = await dialog.showSaveDialog(win, {
    title: 'Export Database JSON',
    defaultPath: `tailor-shop-data-${new Date().toISOString().split('T')[0]}.json`,
    filters: [{ name: 'JSON File', extensions: ['json'] }]
  })
  if (result.canceled) return { success: false, canceled: true }
  
  const db = getDb()
  const data = {
    settings: db.prepare('SELECT * FROM settings').all(),
    customers: db.prepare('SELECT * FROM customers').all(),
    orders: db.prepare('SELECT * FROM orders').all(),
    measurements: db.prepare('SELECT * FROM measurements').all()
  }
  
  fs.writeFileSync(result.filePath, JSON.stringify(data, null, 2), 'utf-8')
  return { success: true, path: result.filePath }
}

export async function importDatabaseJson(win) {
  const result = await dialog.showOpenDialog(win, {
    title: 'Import Database JSON',
    filters: [{ name: 'JSON File', extensions: ['json'] }],
    properties: ['openFile']
  })
  if (result.canceled) return { success: false, canceled: true }
  
  let data
  try {
    const raw = fs.readFileSync(result.filePaths[0], 'utf-8')
    data = JSON.parse(raw)
  } catch (e) {
    return { success: false, error: 'Invalid JSON file.' }
  }

  const db = getDb()
  
  try {
    const runMerge = db.transaction(() => {
      // 1. Settings (replace missing ones)
      if (data.settings) {
        const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)')
        for (const s of data.settings) insertSetting.run(s.key, s.value)
      }

      // We need maps to keep track of new IDs generated to maintain foreign keys
      const customerIdMap = {} // old -> new
      const orderIdMap = {}    // old -> new
      
      // 2. Customers (match by mobile)
      if (data.customers) {
        const findCust = db.prepare('SELECT id FROM customers WHERE mobile = ?')
        const insertCust = db.prepare('INSERT INTO customers (name, mobile, created_at) VALUES (?, ?, ?)')
        
        for (const c of data.customers) {
          const existing = findCust.get(c.mobile)
          if (existing) {
            customerIdMap[c.id] = existing.id
          } else {
            const res = insertCust.run(c.name, c.mobile, c.created_at)
            customerIdMap[c.id] = res.lastInsertRowid
          }
        }
      }

      // 3. Orders (match by slip_no)
      if (data.orders) {
        const findOrder = db.prepare('SELECT id FROM orders WHERE slip_no = ?')
        const insertOrder = db.prepare(`
          INSERT INTO orders (customer_id, order_type, slip_no, date_taken, delivery_date, status, 
          base_price, extra_charges, discount, paid_amount, payment_status, notes, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        
        for (const o of data.orders) {
          const existing = findOrder.get(o.slip_no)
          if (existing) {
            orderIdMap[o.id] = existing.id
          } else {
            // Must map the customer ID to the new one!
            const newCustId = customerIdMap[o.customer_id]
            if (newCustId) {
              const res = insertOrder.run(
                newCustId, o.order_type, o.slip_no, o.date_taken, o.delivery_date, o.status,
                o.base_price, o.extra_charges, o.discount, o.paid_amount, o.payment_status, o.notes, o.created_at
              )
              orderIdMap[o.id] = res.lastInsertRowid
            }
          }
        }
      }

      // 4. Measurements
      if (data.measurements) {
        // Find existing measurements to avoid duplicates
        const findMeas = db.prepare('SELECT id FROM measurements WHERE order_id = ? AND field_name = ?')
        const insertMeas = db.prepare('INSERT INTO measurements (order_id, field_name, field_value) VALUES (?, ?, ?)')
        
        for (const m of data.measurements) {
          const newOrderId = orderIdMap[m.order_id]
          if (newOrderId) {
            const existing = findMeas.get(newOrderId, m.field_name)
            if (!existing) {
              insertMeas.run(newOrderId, m.field_name, m.field_value)
            }
          }
        }
      }
    })
    
    runMerge()
    return { success: true }
  } catch (e) {
    return { success: false, error: e.message }
  }
}
