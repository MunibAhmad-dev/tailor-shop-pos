import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, User, Phone, ShoppingBag, MoreVertical, Trash2, Plus, X as CloseIcon } from 'lucide-react'
import toast from 'react-hot-toast'
import { useDebounce } from '../hooks/useDebounce'

export default function SearchPage() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [showAddModal, setShowAddModal] = useState(false)
  const [newCust, setNewCust] = useState({ name: '', mobile: '' })
  const navigate = useNavigate()
  const inputRef = useRef()

  useEffect(() => { inputRef.current?.focus() }, [])

  useDebounce(query, 200, async (q) => {
    setLoading(true)
    setSearched(!!q.trim())
    try {
      const r = await window.api.customers.search(q.trim())
      setResults(r)
    } finally {
      setLoading(false)
    }
  })

  // Initial load
  useEffect(() => {
    window.api.customers.search('').then(setResults)
  }, [])
  const handleDeleteCustomer = async (e, id, name) => {
    e.stopPropagation()
    if (!window.confirm(`Delete customer "${name}"? Existing orders will remain but the customer profile will be hidden.`)) return
    await window.api.customers.delete(id)
    toast.success('Customer deleted')
    const r = await window.api.customers.search(query.trim())
    setResults(r)
  }

  const handleAddCustomer = async () => {
    if (!newCust.name || !newCust.mobile) return toast.error('Please fill name and mobile')
    const res = await window.api.customers.create(newCust)
    if (res.existing) toast.error('Customer with this mobile already exists')
    else toast.success('Customer added successfully')
    setShowAddModal(false)
    setNewCust({ name: '', mobile: '' })
    window.api.customers.search(query).then(setResults)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="topbar">
        <span className="topbar-title">Customer Search</span>
        <button className="btn btn-primary btn-sm" style={{ marginLeft: 'auto' }} onClick={() => setShowAddModal(true)}>
          <Plus size={15} /> Add Customer
        </button>
      </div>

      <div className="page-body">
        {/* Big search bar */}
        <div style={{ maxWidth: 600, margin: '0 auto 32px' }}>
          <div className="search-wrap">
            <Search size={18} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
            <input
              ref={inputRef}
              className="search-input"
              style={{ padding: '14px 16px 14px 44px', fontSize: 16, borderRadius: 12 }}
              placeholder="Search by customer ID, name or mobile…"
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8, textAlign: 'center' }}>
            Type to search instantly · Results update as you type
          </div>
        </div>

        {/* Results */}
        {loading && <div className="empty-state"><div className="spinner" /><p>Searching…</p></div>}

        {!loading && searched && results.length === 0 && (
          <div className="empty-state">
            <Search style={{ width: 48, height: 48, opacity: 0.2 }} />
            <p>No customers found for "<strong>{query}</strong>"</p>
            <button className="btn btn-primary" onClick={() => navigate('/new')}>
              Create New Order
            </button>
          </div>
        )}

        {!loading && results.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
            {results.map(c => (
              <div
                key={c.id}
                className="card"
                style={{ cursor: 'pointer', transition: 'all 0.15s', border: '1px solid var(--border)' }}
                onClick={() => navigate(`/customer/${c.id}`)}
                onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand-500)'; e.currentTarget.style.transform = 'translateY(-2px)' }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = '' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ width: 46, height: 46, borderRadius: '50%', background: 'rgba(59,130,246,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <User size={20} color="var(--brand-400)" />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                      <span style={{ fontWeight: 700, fontSize: 15 }}>{c.name}</span>
                      <span className="badge badge-partial" style={{ fontSize: 10, padding: '2px 6px' }}>#C-{c.id}</span>
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Phone size={11} /> {c.mobile}
                    </div>
                  </div>
                  <div 
                    onClick={(e) => handleDeleteCustomer(e, c.id, c.name)}
                    style={{ padding: 8, borderRadius: 6, color: 'var(--text-muted)' }}
                    onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}
                    title="Delete Customer"
                  >
                    <Trash2 size={16} />
                  </div>
                </div>
                <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-muted)' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <ShoppingBag size={12} /> {c.order_count} orders
                  </span>
                  {c.latest_slip && <span>Latest: <strong style={{ color: 'var(--brand-400)' }}>{c.latest_slip}</strong></span>}
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && !searched && results.length === 0 && (
          <div className="empty-state" style={{ marginTop: 40 }}>
            <Search style={{ width: 56, height: 56, opacity: 0.15 }} />
            <p style={{ fontSize: 16 }}>No customers yet</p>
            <p style={{ fontSize: 13 }}>Create an order to add a customer.</p>
          </div>
        )}
      </div>

      {/* Add Customer Modal */}
      {showAddModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: 400 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20 }}>
              <h2 style={{ fontSize: 18, margin: 0 }}>Add New Customer</h2>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowAddModal(false)}><CloseIcon size={18} /></button>
            </div>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input 
                className="form-input" 
                placeholder="Customer name" 
                value={newCust.name} 
                onChange={e => setNewCust(n => ({...n, name: e.target.value}))}
                autoFocus
              />
            </div>
            <div className="form-group" style={{ marginTop: 12 }}>
              <label className="form-label">Mobile Number</label>
              <input 
                className="form-input" 
                placeholder="Mobile number" 
                value={newCust.mobile} 
                onChange={e => setNewCust(n => ({...n, mobile: e.target.value}))}
              />
            </div>
            <div className="flex gap-3" style={{ marginTop: 24 }}>
              <button className="btn btn-secondary w-full" onClick={() => setShowAddModal(false)}>Cancel</button>
              <button className="btn btn-primary w-full" onClick={handleAddCustomer}>Save Customer</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
