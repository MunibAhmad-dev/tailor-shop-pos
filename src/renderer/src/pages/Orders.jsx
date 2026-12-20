import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, ShoppingBag, Eye } from 'lucide-react'

export default function Orders() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    loadOrders(filter)
  }, [filter])

  const loadOrders = async (status) => {
    setLoading(true)
    try {
      const filters = status ? { status } : {}
      const data = await window.api.orders.getAll(filters)
      setOrders(data)
    } finally {
      setLoading(false)
    }
  }

  const getStatusBadge = (status) => {
    const map = {
      pending: <span className="badge badge-unpaid">🔴 Pending</span>,
      ready: <span className="badge badge-partial">🟡 Ready</span>,
      delivered: <span className="badge badge-paid">🟢 Delivered</span>,
      cancelled: <span className="badge" style={{ background: '#94a3b8', color: 'white' }}>⚪ Cancelled</span>
    }
    return map[status] || <span className="badge">{status}</span>
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="topbar">
        <span className="topbar-title">All Orders</span>
      </div>

      <div className="page-body">
        {/* Filters */}
        <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
          <button className={`btn ${filter === '' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setFilter('')}>All</button>
          <button className={`btn ${filter === 'pending' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setFilter('pending')}>Pending</button>
          <button className={`btn ${filter === 'ready' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setFilter('ready')}>Ready</button>
          <button className={`btn ${filter === 'delivered' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setFilter('delivered')}>Delivered</button>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: '0 12px', width: 250 }}>
            <Search size={14} style={{ color: 'var(--text-muted)' }} />
            <input 
              placeholder="Search slip, name, mobile..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ border: 'none', background: 'transparent', padding: '8px 10px', outline: 'none', width: '100%', fontSize: 13 }}
            />
          </div>
        </div>

        {loading ? (
          <div className="empty-state"><div className="spinner" /><p>Loading orders…</p></div>
        ) : orders.length === 0 ? (
          <div className="empty-state">
            <ShoppingBag style={{ width: 48, height: 48, opacity: 0.2 }} />
            <p>No orders found.</p>
          </div>
        ) : (
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Slip No</th>
                  <th>Customer</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Total</th>
                  <th>Date</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {orders.filter(o => !searchQuery || 
                  o.slip_no.toLowerCase().includes(searchQuery.toLowerCase()) || 
                  o.customer_name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                  o.customer_mobile.includes(searchQuery)
                ).map(o => (
                  <tr 
                    key={o.id} 
                    onClick={() => navigate(`/order/${o.id}`)} 
                    style={{ 
                      cursor: 'pointer',
                      background: (o.status === 'cancelled' || o.customer_is_deleted) ? 'rgba(0,0,0,0.03)' : 'transparent',
                      opacity: (o.status === 'cancelled' || o.customer_is_deleted) ? 0.7 : 1
                    }}
                  >
                    <td><strong style={{ color: (o.status === 'cancelled' || o.customer_is_deleted) ? 'inherit' : 'var(--brand-400)' }}>{o.slip_no}</strong></td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{o.customer_name} {o.customer_is_deleted && <span style={{ color: '#f59e0b', fontSize: 10 }}>(Deleted)</span>}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{o.customer_mobile}</div>
                    </td>
                    <td>{o.order_type === 'sq' ? 'Shalwar Qameez' : 'Coat'}</td>
                    <td>{getStatusBadge(o.status)}</td>
                    <td>Rs. {o.total_amount?.toLocaleString() || 0}</td>
                    <td>{o.date_taken}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button className="btn btn-ghost btn-sm"><Eye size={14} /> View</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
