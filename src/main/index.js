import { app, shell, BrowserWindow, ipcMain, globalShortcut, dialog } from 'electron'
import { join } from 'path'
import fs from 'fs'
import crypto from 'crypto'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { initDatabase } from './db/database.js'
import {
  searchCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  createOrder,
  updateOrder,
  updateOrderStatus,
  addPayment,
  revertPayment,
  cancelOrder,
  deleteOrder,
  getOrderById,
  getOrdersByCustomer,
  duplicateOrder,
  getMeasurements,
  upsertMeasurements,
  getDashboardStats,
  getAllOrders,
  getSetting,
  setSetting,
  getAllSettings,
  exportDatabase,
  importDatabase,
  exportDatabaseJson,
  importDatabaseJson
} from './db/queries.js'

let mainWindow

// ─── Window Creation ─────────────────────────────────────────────────────────
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    frame: true,
    icon: join(__dirname, '../../resources/icon.png'),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
    mainWindow.maximize()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// ─── Register All IPC Handlers ────────────────────────────────────────────────
function registerIpcHandlers() {
  // Settings
  ipcMain.handle('settings:getAll', () => getAllSettings())
  ipcMain.handle('settings:get', (_, key) => getSetting(key))
  ipcMain.handle('settings:set', (_, key, value) => setSetting(key, value))

  // License Validation
  ipcMain.handle('license:validate', (_, shopName, key) => {
    try {
      const APP_SECRET = 'tailor_pos_secret_2026_xYz!@';
      const normalized = (shopName || '').trim().toLowerCase();
      const hash = crypto.createHmac('sha256', APP_SECRET).update(normalized).digest('hex');
      const shortHash = hash.substring(0, 8).toUpperCase();
      const expectedKey = `TAIL-2026-${shortHash.substring(0,4)}-${shortHash.substring(4,8)}`;
      return key === expectedKey;
    } catch (e) {
      return false;
    }
  })

  // Customers
  ipcMain.handle('db:searchCustomers', (_, query) => searchCustomers(query))
  ipcMain.handle('db:getCustomer', (_, id) => getCustomerById(id))
  ipcMain.handle('db:createCustomer', (_, data) => createCustomer(data))
  ipcMain.handle('db:updateCustomer', (_, id, data) => updateCustomer(id, data))
  ipcMain.handle('db:deleteCustomer', (_, id) => deleteCustomer(id))

  // Orders
  ipcMain.handle('db:createOrder', (_, data) => createOrder(data))
  ipcMain.handle('db:updateOrder', (_, id, data) => updateOrder(id, data))
  ipcMain.handle('db:updateOrderStatus', (_, id, status) => updateOrderStatus(id, status))
  ipcMain.handle('db:addPayment', (_, orderId, amount) => addPayment(orderId, amount))
  ipcMain.handle('db:revertPayment', (_, orderId) => revertPayment(orderId))
  ipcMain.handle('db:cancelOrder', (_, orderId) => cancelOrder(orderId))
  ipcMain.handle('db:deleteOrder', (_, id) => deleteOrder(id))
  ipcMain.handle('db:getOrder', (_, id) => getOrderById(id))
  ipcMain.handle('db:getOrdersByCustomer', (_, customerId) => getOrdersByCustomer(customerId))
  ipcMain.handle('db:duplicateOrder', (_, orderId) => duplicateOrder(orderId))
  ipcMain.handle('db:getAllOrders', (_, filters) => getAllOrders(filters))

  // Measurements
  ipcMain.handle('db:getMeasurements', (_, orderId) => getMeasurements(orderId))
  ipcMain.handle('db:upsertMeasurements', (_, orderId, measurements) =>
    upsertMeasurements(orderId, measurements)
  )

  // Dashboard
  ipcMain.handle('db:getDashboardStats', () => getDashboardStats())

  // Backup / Restore
  ipcMain.handle('db:exportDatabase', () => exportDatabase(mainWindow))
  ipcMain.handle('db:importDatabase', () => importDatabase(mainWindow))
  ipcMain.handle('db:exportJson', () => exportDatabaseJson(mainWindow))
  ipcMain.handle('db:importJson', () => importDatabaseJson(mainWindow))

  // Print slip via Electron (Thermal)
  ipcMain.handle('print:slip', () => {
    mainWindow.webContents.print(
      {
        silent: false,
        printBackground: true,
        deviceName: ''
      },
      (success, reason) => {
        if (!success) console.error('Print failed:', reason)
      }
    )
    return { success: true }
  })

  // Save slip as PDF
  ipcMain.handle('print:pdf', async () => {
    try {
      const data = await mainWindow.webContents.printToPDF({
        printBackground: true,
        landscape: false,
        pageSize: 'A4'
      })
      const result = await dialog.showSaveDialog(mainWindow, {
        title: 'Save Receipt as PDF',
        defaultPath: `Slip-${Date.now()}.pdf`,
        filters: [{ name: 'PDF Files', extensions: ['pdf'] }]
      })
      if (!result.canceled) {
        fs.writeFileSync(result.filePath, data)
        return { success: true, path: result.filePath }
      }
      return { success: false, canceled: true }
    } catch (error) {
      console.error('PDF export failed:', error)
      return { success: false, error: error.message }
    }
  })
}

// ─── App Lifecycle ────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  // Initialize SQLite database
  try {
    initDatabase()
    console.log('✅ Database initialized successfully')
  } catch (err) {
    console.error('❌ Database init failed:', err)
  }

  electronApp.setAppUserModelId('com.tailor-shop.pos')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  registerIpcHandlers()
  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
