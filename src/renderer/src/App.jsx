import { HashRouter, Routes, Route, NavLink, useNavigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { useEffect, useState, useCallback } from 'react'
import {
  LayoutDashboard, PlusCircle, ShoppingBag, Settings, Users,
  Scissors, Moon, Sun
} from 'lucide-react'
import Dashboard from './pages/Dashboard'
import NewOrder from './pages/NewOrder'
import Customers from './pages/Customers'
import Orders from './pages/Orders'
import CustomerProfile from './pages/CustomerProfile'
import OrderDetail from './pages/OrderDetail'
import SettingsPage from './pages/Settings'
import Activation from './pages/Activation'

// ── Sidebar ──────────────────────────────────────────────────────────────────
function Sidebar({ shopName, theme, onToggleTheme }) {
  const nav = [
    { to: '/',          icon: LayoutDashboard, label: 'Dashboard', shortcut: '' },
    { to: '/new',       icon: PlusCircle,      label: 'New Order', shortcut: 'Ctrl+N' },
    { to: '/customers', icon: Users,           label: 'Customers', shortcut: 'Ctrl+F' },
    { to: '/orders',    icon: ShoppingBag,     label: 'Orders',    shortcut: 'Ctrl+O' },
    { to: '/settings',  icon: Settings,        label: 'Settings',  shortcut: '' },
  ]
  return (
    <div className="sidebar">
      <div className="sidebar-logo">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Scissors size={20} color="#3b82f6" />
          <div>
            <h1>{shopName || 'Tailor Shop'}</h1>
            <p>POS System</p>
          </div>
        </div>
      </div>

      <nav className="sidebar-nav">
        {nav.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
          >
            <Icon size={16} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <button className="nav-item w-full" onClick={onToggleTheme} title="Toggle theme">
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
        </button>
      </div>
    </div>
  )
}

// ── App Shell ─────────────────────────────────────────────────────────────────
function AppShell() {
  const [shopName, setShopName] = useState('Tailor Shop')
  const [theme, setTheme] = useState('dark')
  const navigate = useNavigate()

  // Load settings on mount
  useEffect(() => {
    window.api.settings.getAll().then((s) => {
      if (s.shop_name) setShopName(s.shop_name)
      const t = s.theme || 'dark'
      setTheme(t)
      document.documentElement.setAttribute('data-theme', t)
    }).catch(() => {})
  }, [])

  const toggleTheme = useCallback(async () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    document.documentElement.setAttribute('data-theme', next)
    await window.api.settings.set('theme', next)
  }, [theme])

  // Global keyboard shortcuts
  useEffect(() => {
    const handler = (e) => {
      if (e.ctrlKey && e.key === 'n') { e.preventDefault(); navigate('/new') }
      if (e.ctrlKey && e.key === 'f') { e.preventDefault(); navigate('/customers') }
      if (e.ctrlKey && e.key === 'o') { e.preventDefault(); navigate('/orders') }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [navigate])

  return (
    <div className="app-layout">
      <Sidebar shopName={shopName} theme={theme} onToggleTheme={toggleTheme} />
      <main className="main-content">
        <Routes>
          <Route path="/"                  element={<Dashboard />} />
          <Route path="/new"               element={<NewOrder />} />
          <Route path="/new/:customerId"   element={<NewOrder />} />
          <Route path="/customers"         element={<Customers />} />
          <Route path="/orders"            element={<Orders />} />
          <Route path="/customer/:id"      element={<CustomerProfile />} />
          <Route path="/order/:id"         element={<OrderDetail />} />
          <Route path="/settings"          element={<SettingsPage onShopNameChange={setShopName} />} />
        </Routes>
      </main>
    </div>
  )
}

export default function App() {
  const [activated, setActivated] = useState(null) // null = loading

  useEffect(() => {
    window.api.settings.get('is_activated').then(val => {
      setActivated(val === 'true')
    }).catch(() => setActivated(false))
  }, [])

  if (activated === null) {
    // Loading - show blank screen briefly
    return <div style={{ height: '100vh', background: 'var(--bg)' }} />
  }

  if (!activated) {
    return (
      <HashRouter>
        <Toaster position="top-right" toastOptions={{
          style: { background: 'var(--bg-card)', color: 'var(--text-primary)', border: '1px solid var(--border)', borderRadius: '10px', fontSize: '13.5px' },
          success: { iconTheme: { primary: '#22c55e', secondary: 'white' } },
          error:   { iconTheme: { primary: '#ef4444', secondary: 'white' } },
        }} />
        <Activation onActivated={() => setActivated(true)} />
      </HashRouter>
    )
  }

  return (
    <HashRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border)',
            borderRadius: '10px',
            fontSize: '13.5px',
          },
          success: { iconTheme: { primary: '#22c55e', secondary: 'white' } },
          error:   { iconTheme: { primary: '#ef4444', secondary: 'white' } },
        }}
      />
      <AppShell />
    </HashRouter>
  )
}
