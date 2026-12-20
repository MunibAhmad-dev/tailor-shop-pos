import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { PlusCircle, Search, RefreshCw, TrendingUp, Clock, CheckCircle, Scissors } from 'lucide-react'
import toast from 'react-hot-toast'
import { StatusBadge, PaymentBadge, TypeBadge } from '../components/Badges'
import { useDebounce } from '../hooks/useDebounce'
import { format } from 'date-fns'

export default function Dashboard() {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [statusFilter, setStatusFilter] = useState('all')
  const navigate = useNavigate()

  const loadStats = useCallback(async () => {
    try {
      setLoading(true)
      const data = await window.api.dashboard.getStats()
      setStats(data)
    } catch (e) {
      toast.error('Failed to load dashboard')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadStats() }, [loadStats])

  // Live search with debounce
  useDebounce(searchQuery, 200, async (q) => {
    if (!q.trim()) { setSearchResults([]); return }
    setSearching(true)
    try {
      const results = await window.api.customers.search(q)
      setSearchResults(results)
    } finally {
      setSearching(false)
    }
  })

  const handleStatusChange = async (orderId, status) => {
    try {
      await window.api.orders.updateStatus(orderId, status)
      toast.success(`Order marked as ${status}`)
      loadStats()
    } catch (e) {
      toast.error('Failed to update status')
    }
  }

  const filteredOrders = stats?.recentOrders?.filter(o =>
    statusFilter === 'all' ? true : o.status === statusFilter
  ) || []

  const fmtCurrency = (n) => `Rs. ${Number(n || 0).toLocaleString()}`

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Topbar */}
      <div className="topbar">
        <span className="topbar-title">Dashboard</span>
        <div className="search-wrap" style={{ width: 320 }}>
          <Search size={14} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
          <input
            className="search-input"
            placeholder="Search customer by name or mobile… (Ctrl+F)"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            onFocus={() => {}}
          />
          {/* Dropdown results */}
          {searchQuery && (
            <div style={{
              position: 'absolute', top: '110%', left: 0, right: 0,
              background: 'var(--bg-card)', border: '1px solid var(--border)',
              borderRadius: 10, zIndex: 200, boxShadow: 'var(--shadow)',
              maxHeight: 320, overflowY: 'auto'
            }}>
              {searching && <div style={{ padding: '12px 16px', color: 'var(--text-muted)', fontSize: 13 }}>Searching…</div>}
              {!searching && searchResults.length === 0 && <div style={{ padding: '12px 16px', color: 'var(--text-muted)', fontSize: 13 }}>No results found</div>}
              {searchResults.map(c => (
                <div key={c.id}
                  onClick={() => { navigate(`/customer/${c.id}`); setSearchQuery('') }}
                  style={{ padding: '10px 16px', cursor: 'pointer', borderBottom: '1px solid var(--border)', transition: 'background 0.1s' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
                  onMouseLeave={e => e.currentTarget.style.background = ''}
                >
                  <div style={{ fontWeight: 600, fontSize: 13.5 }}>{c.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{c.mobile} · {c.order_count} orders · Latest: {c.latest_slip || '—'}</div>
                </div>
              ))}
            </div>
          )}
        </div>
        <button className="btn btn-primary" onClick={() => navigate('/new')}>
          <PlusCircle size={15} /> New Order
        </button>
        <button className="btn btn-ghost btn-sm" onClick={loadStats} title="Refresh">
          <RefreshCw size={14} />
        </button>
      </div>

      <div className="page-body">
        {loading ? (
          <div className="empty-state"><div className="spinner" /><p>Loading…</p></div>
        ) : (
          <>
            {/* Stats Cards */}
            <div className="grid-3" style={{ marginBottom: 24 }}>
              <div className="stat-card">
                <div className="stat-label">Today's Orders</div>
                <div className="stat-value" style={{ color: 'var(--brand-400)' }}>{stats?.todayOrders ?? 0}</div>
                <div className="stat-sub">{stats?.sqCount ?? 0} SQ · {stats?.coatCount ?? 0} Coat</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Pending</div>
                <div className="stat-value" style={{ color: '#ef4444' }}>{stats?.pendingOrders ?? 0}</div>
                <div className="stat-sub">Awaiting completion</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Ready for Pickup</div>
                <div className="stat-value" style={{ color: '#f59e0b' }}>{stats?.readyOrders ?? 0}</div>
                <div className="stat-sub">Notify customers</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Unpaid Amount</div>
                <div className="stat-value" style={{ color: '#ef4444' }}>{fmtCurrency(stats?.unpaidAmount)}</div>
                <div className="stat-sub">Pending payments from customers</div>
              </div>
              <div className="stat-card" style={{ background: 'linear-gradient(145deg, rgba(34, 197, 94, 0.05) 0%, rgba(34, 197, 94, 0) 100%)', borderColor: 'rgba(34, 197, 94, 0.2)' }}>
                <div className="stat-label">Weekly Revenue</div>
                <div className="stat-value" style={{ color: '#22c55e' }}>{fmtCurrency(stats?.revenueWeek)}</div>
                <div className="stat-sub">Cash received in last 7 days</div>
              </div>
              <div className="stat-card" style={{ background: 'linear-gradient(145deg, rgba(59, 130, 246, 0.05) 0%, rgba(59, 130, 246, 0) 100%)', borderColor: 'rgba(59, 130, 246, 0.2)' }}>
                <div className="stat-label">Monthly Revenue</div>
                <div className="stat-value" style={{ color: 'var(--brand-400)' }}>{fmtCurrency(stats?.revenueMonth)}</div>
                <div className="stat-sub">Cash received in last 30 days</div>
              </div>
            </div>

            {/* Filters + Recent Orders */}
            <div className="card" style={{ padding: 0 }}>
              <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span className="section-title">Recent Orders</span>
                <div className="toggle-group">
                  {['all','pending','ready','delivered'].map(s => (
                    <button key={s} className={`toggle-btn${statusFilter === s ? ' active' : ''}`} onClick={() => setStatusFilter(s)}>
                      {s.charAt(0).toUpperCase() + s.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="empty-state">
                  <Scissors /><p>No orders found</p>
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Slip #</th>
                        <th>Customer</th>
                        <th>Type</th>
                        <th>Delivery</th>
                        <th>Amount</th>
                        <th>Payment</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredOrders.map(order => (
                        <tr key={order.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/order/${order.id}`)}>
                          <td style={{ fontWeight: 600, color: 'var(--brand-400)' }}>{order.slip_no}</td>
                          <td>
                            <div style={{ fontWeight: 500 }}>{order.customer_name}</div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{order.customer_mobile}</div>
                          </td>
                          <td><TypeBadge type={order.order_type} /></td>
                          <td style={{ fontSize: 13, color: order.delivery_date < new Date().toISOString().split('T')[0] && order.status !== 'delivered' ? '#ef4444' : 'var(--text-secondary)' }}>
                            {order.delivery_date}
                          </td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{fmtCurrency(order.total_amount)}</div>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Paid: {fmtCurrency(order.paid_amount)}</div>
                          </td>
                          <td onClick={e => e.stopPropagation()}><PaymentBadge status={order.payment_status} /></td>
                          <td onClick={e => e.stopPropagation()}>
                            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                              <StatusBadge status={order.status} />
                              {order.status === 'pending' && (
                                <button className="btn btn-sm btn-secondary" onClick={() => handleStatusChange(order.id, 'ready')}>
                                  <CheckCircle size={12} /> Ready
                                </button>
                              )}
                              {order.status === 'ready' && (
                                <button className="btn btn-sm btn-primary" onClick={() => handleStatusChange(order.id, 'delivered')}>
                                  Deliver
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
