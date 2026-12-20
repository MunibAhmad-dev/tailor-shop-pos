import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

/**
 * Tailor Shop API — exposed to renderer via window.api
 * All calls go through IPC to the main process (never direct DB access in renderer)
 */
const api = {
  // ── Settings ───────────────────────────────────────────────────────────────
  settings: {
    getAll: () => ipcRenderer.invoke('settings:getAll'),
    get: (key) => ipcRenderer.invoke('settings:get', key),
    set: (key, value) => ipcRenderer.invoke('settings:set', key, value)
  },

  // ── Customers ──────────────────────────────────────────────────────────────
  customers: {
    search: (query) => ipcRenderer.invoke('db:searchCustomers', query),
    getById: (id) => ipcRenderer.invoke('db:getCustomer', id),
    create: (data) => ipcRenderer.invoke('db:createCustomer', data),
    update: (id, data) => ipcRenderer.invoke('db:updateCustomer', id, data),
    delete: (id) => ipcRenderer.invoke('db:deleteCustomer', id)
  },

  // ── Orders ─────────────────────────────────────────────────────────────────
  orders: {
    create: (data) => ipcRenderer.invoke('db:createOrder', data),
    update: (id, data) => ipcRenderer.invoke('db:updateOrder', id, data),
    updateStatus: (id, status) => ipcRenderer.invoke('db:updateOrderStatus', id, status),
    addPayment: (orderId, amount) => ipcRenderer.invoke('db:addPayment', orderId, amount),
    revertPayment: (orderId) => ipcRenderer.invoke('db:revertPayment', orderId),
    cancelOrder: (orderId) => ipcRenderer.invoke('db:cancelOrder', orderId),
    delete: (id) => ipcRenderer.invoke('db:deleteOrder', id),
    getById: (id) => ipcRenderer.invoke('db:getOrder', id),
    getByCustomer: (customerId) => ipcRenderer.invoke('db:getOrdersByCustomer', customerId),
    duplicate: (orderId) => ipcRenderer.invoke('db:duplicateOrder', orderId),
    getAll: (filters) => ipcRenderer.invoke('db:getAllOrders', filters)
  },

  // ── Measurements ───────────────────────────────────────────────────────────
  measurements: {
    get: (orderId) => ipcRenderer.invoke('db:getMeasurements', orderId),
    upsert: (orderId, measurements) =>
      ipcRenderer.invoke('db:upsertMeasurements', orderId, measurements)
  },

  // ── Dashboard ──────────────────────────────────────────────────────────────
  dashboard: {
    getStats: () => ipcRenderer.invoke('db:getDashboardStats')
  },

  // ── Database Backup ────────────────────────────────────────────────────────
  database: {
    export: () => ipcRenderer.invoke('db:exportDatabase'),
    import: () => ipcRenderer.invoke('db:importDatabase'),
    exportJson: () => ipcRenderer.invoke('db:exportJson'),
    importJson: () => ipcRenderer.invoke('db:importJson')
  },

  // ── Print ──────────────────────────────────────────────────────────────────
  print: {
    slip: () => ipcRenderer.invoke('print:slip')
  },

  // ── License ────────────────────────────────────────────────────────────────
  license: {
    validate: (shopName, key) => ipcRenderer.invoke('license:validate', shopName, key)
  }
}

// Expose to renderer
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error('contextBridge error:', error)
  }
} else {
  window.electron = electronAPI
  window.api = api
}
