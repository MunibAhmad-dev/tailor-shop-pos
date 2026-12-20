import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, PlusCircle, Phone, User } from 'lucide-react'
import toast from 'react-hot-toast'
import { StatusBadge, PaymentBadge, TypeBadge } from '../components/Badges'

export default function CustomerProfile() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [customer, setCustomer] = useState(null)
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [isEditing, setIsEditing] = useState(false)
  const [isEditingMeas, setIsEditingMeas] = useState(false)
  const [editData, setEditData] = useState({ name: '', mobile: '' })
  const [measurements, setMeasurements] = useState([])
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    try {
      const [c, o] = await Promise.all([
        window.api.customers.getById(Number(id)),
        window.api.orders.getByCustomer(Number(id))
      ])
      setCustomer(c)
      setEditData({ name: c.name, mobile: c.mobile })
      setOrders(o)
      if (o.length > 0) {
        const m = await window.api.measurements.get(o[0].id)
        setMeasurements(m)
      }
    } catch {
      toast.error('Failed to load customer')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => { load() }, [load])

  const totalSpent = orders.reduce((s, o) => s + (o.total_amount || 0), 0)
  const totalPaid  = orders.reduce((s, o) => s + (o.paid_amount || 0), 0)
  const totalDue   = totalSpent - totalPaid
  const fmtCurrency = (n) => `Rs. ${Number(n || 0).toLocaleString()}`

  const handleEditSave = async () => {
    setSaving(true)
    try {
      await window.api.customers.update(Number(id), { name: editData.name, mobile: editData.mobile })
      toast.success('Profile updated')
      setIsEditing(false)
      load()
    } catch (e) {
      toast.error('Failed to update profile')
    } finally {
      setSaving(false)
    }
  }


  const handleMeasSave = async () => {
    setSaving(true)
    try {
      if (orders.length > 0) {
        await window.api.measurements.upsert(orders[0].id, measurements)
        toast.success('Measurements updated successfully')
      }
      setIsEditingMeas(false)
    } catch (e) {
      toast.error('Failed to update measurements')
    } finally {
      setSaving(false)
    }
  }

  const updateMeasurement = (key, val) => {
    setMeasurements(prev => prev.map(m => m.field_name === key ? { ...m, field_value: val } : m))
  }

  const toggleStyle = (key) => {
    setMeasurements(prev => prev.map(m => m.field_name === key ? { ...m, field_value: m.field_value === '1' ? '0' : '1' } : m))
  }

  if (loading) return <div className="empty-state" style={{ height: '100vh' }}><div className="spinner" /></div>
  if (!customer) return <div className="empty-state" style={{ height: '100vh' }}><p>Customer not found</p></div>

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="topbar">
        <button className="btn btn-ghost btn-sm" onClick={() => navigate(-1)}><ArrowLeft size={15} /></button>
        <span className="topbar-title">{customer.name}</span>
        <button className="btn btn-primary btn-sm" onClick={() => navigate(`/new/${id}`)}>
          <PlusCircle size={14} /> New Order
        </button>
      </div>

      <div className="page-body">
        {/* Customer header */}
        <div className="card" style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <div style={{ width: 60, height: 60, borderRadius: '50%', background: 'rgba(59,130,246,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <User size={28} color="var(--brand-400)" />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <h2 style={{ fontSize: 20, fontWeight: 700 }}>{customer.name}</h2>
                <span className="badge badge-partial" style={{ fontSize: 12, padding: '2px 8px' }}>#C-{customer.id}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', fontSize: 13, marginTop: 4 }}>
                <Phone size={12} /> {customer.mobile}
              </div>
              <button className="btn btn-secondary btn-sm" style={{ marginTop: 12 }} onClick={() => setIsEditing(true)}>Edit Profile</button>
            </div>
            <div className="grid-3" style={{ gap: 16, textAlign: 'right' }}>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Total Orders</div>
                <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--brand-400)' }}>{orders.length}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Total Spent</div>
                <div style={{ fontSize: 18, fontWeight: 700 }}>{fmtCurrency(totalSpent)}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Balance Due</div>
                <div style={{ fontSize: 18, fontWeight: 700, color: totalDue > 0 ? '#ef4444' : '#22c55e' }}>{fmtCurrency(totalDue)}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Current Measurements */}
        {orders.length > 0 && (
          <div className="card" style={{ marginBottom: 20 }}>
            <div className="section-header" style={{ marginBottom: 14 }}>
              <span className="section-title">Current Measurements</span>
              <button className="btn btn-secondary btn-sm" onClick={() => setIsEditingMeas(true)}>Edit Measurements</button>
            </div>
            {measurements.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No measurements recorded for this customer.</p>
            ) : (
              <div className="grid-4" style={{ gap: 10 }}>
                {measurements.filter(m => !m.field_name.startsWith('toggle_')).map(m => (
                  <div key={m.field_name} style={{ padding: '8px 12px', background: 'var(--bg)', borderRadius: 8, border: '1px solid var(--border)' }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'capitalize', marginBottom: 2 }}>{m.field_name.replace(/_/g, ' ')}</div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{m.field_value || '—'}<span style={{ fontSize: 11, fontWeight: 400, color: 'var(--text-muted)' }}>"</span></div>
                  </div>
                ))}
              </div>
            )}
            {measurements.some(m => m.field_name.startsWith('toggle_') && m.field_value === '1') && (
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Style Options</div>
                <div className="toggle-group" style={{ flexWrap: 'wrap' }}>
                  {measurements.filter(m => m.field_name.startsWith('toggle_') && m.field_value === '1').map(m => (
                    <span key={m.field_name} className="toggle-btn active" style={{ padding: '4px 8px', fontSize: 11 }}>{m.field_name.replace('toggle_', '')}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Orders list */}
        <div className="section-header">
          <span className="section-title">Order History</span>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{orders.length} orders</span>
        </div>

        {orders.length === 0 ? (
          <div className="empty-state">
            <p>No orders yet</p>
            <button className="btn btn-primary" onClick={() => navigate(`/new/${id}`)}>Create First Order</button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {orders.map(order => (
              <div
                key={order.id}
                className="card"
                style={{ cursor: 'pointer', transition: 'all 0.15s', padding: 16 }}
                onClick={() => navigate(`/order/${order.id}`)}
                onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--brand-500)'}
                onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--brand-400)' }}>{order.slip_no}</span>
                    <TypeBadge type={order.order_type} />
                    <StatusBadge status={order.status} />
                    <PaymentBadge status={order.payment_status} />
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 700 }}>{fmtCurrency(order.total_amount)}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      Paid: {fmtCurrency(order.paid_amount)} · Due: {fmtCurrency(order.total_amount - order.paid_amount)}
                    </div>
                  </div>
                </div>
                <div style={{ marginTop: 8, display: 'flex', gap: 20, fontSize: 12, color: 'var(--text-muted)' }}>
                  <span>Taken: {order.date_taken}</span>
                  <span>Delivery: {order.delivery_date}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Profile Modal */}
      {isEditing && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999 }}>
          <div className="card" style={{ width: 400, boxShadow: 'var(--shadow)' }}>
            <h3 style={{ marginTop: 0, marginBottom: 20 }}>Edit Customer</h3>
            <div className="form-group">
              <label className="form-label">Name</label>
              <input className="form-input" value={editData.name} onChange={e => setEditData(d => ({ ...d, name: e.target.value }))} />
            </div>
            <div className="form-group" style={{ marginTop: 12 }}>
              <label className="form-label">Mobile</label>
              <input className="form-input" value={editData.mobile} onChange={e => setEditData(d => ({ ...d, mobile: e.target.value }))} />
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 24, justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => { setIsEditing(false); setEditData({ name: customer.name, mobile: customer.mobile }) }}>Cancel</button>
              <button className="btn btn-primary" onClick={handleEditSave} disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Measurements Modal */}
      {isEditingMeas && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999 }}>
          <div className="card" style={{ width: 600, maxHeight: '90vh', overflowY: 'auto', boxShadow: 'var(--shadow)' }}>
            <h3 style={{ marginTop: 0, marginBottom: 20 }}>Edit Measurements</h3>
            
            <div className="grid-3" style={{ gap: 12 }}>
              {measurements.filter(m => !m.field_name.startsWith('toggle_')).map(m => (
                <div key={m.field_name} className="form-group">
                  <label className="form-label" style={{ textTransform: 'capitalize' }}>{m.field_name.replace(/_/g, ' ')}</label>
                  <input 
                    className="form-input" 
                    type="number" step="0.25"
                    value={m.field_value} 
                    onChange={e => updateMeasurement(m.field_name, e.target.value)} 
                  />
                </div>
              ))}
            </div>

            <div style={{ marginTop: 20 }}>
              <label className="form-label" style={{ marginBottom: 8 }}>Style Options</label>
              <div className="toggle-group" style={{ flexWrap: 'wrap' }}>
                {measurements.filter(m => m.field_name.startsWith('toggle_')).map(m => (
                  <button 
                    key={m.field_name} 
                    className={`toggle-btn ${m.field_value === '1' ? 'active' : ''}`}
                    onClick={() => toggleStyle(m.field_name)}
                  >
                    {m.field_name.replace('toggle_', '')}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 24, justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => setIsEditingMeas(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleMeasSave} disabled={saving}>
                {saving ? 'Saving...' : 'Save Measurements'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
