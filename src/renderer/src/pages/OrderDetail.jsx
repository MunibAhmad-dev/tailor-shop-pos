import { useState, useEffect, useCallback, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Printer, Trash2, Copy, CheckCircle, CreditCard, Edit2, Save, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { StatusBadge, PaymentBadge, TypeBadge } from '../components/Badges'

// ── Print Slip Component ──────────────────────────────────────────────────────
function PrintSlip({ order, shopName, shopAddress, measurements }) {
  const fields = measurements.filter(m => !m.field_name.startsWith('toggle_'))
  const toggles = measurements.filter(m => m.field_name.startsWith('toggle_') && m.field_value === '1')
    .map(m => m.field_name.replace('toggle_', ''))

  return (
    <div className="print-slip">
      <div className="shop-name">{shopName}</div>
      {order.status === 'cancelled' && <div style={{ textAlign: 'center', color: '#ef4444', fontWeight: 900, fontSize: 24, margin: '5px 0' }}>CANCELLED</div>}
      {order.customer_is_deleted && <div style={{ textAlign: 'center', color: '#f59e0b', fontWeight: 700, fontSize: 14, margin: '5px 0', background: 'rgba(245,158,11,0.1)', padding: 4, borderRadius: 4 }}>CUSTOMER DELETED</div>}
      {shopAddress && <div style={{ textAlign: 'center', fontSize: 11 }}>{shopAddress}</div>}
      <div className="divider" />
      <div className="row"><span>Slip #:</span><strong>{order.slip_no}</strong></div>
      <div className="row"><span>Date:</span><span>{order.date_taken}</span></div>
      <div className="divider" />
      <div className="row"><span>Customer ID:</span><strong>#C-{order.customer_id}</strong></div>
      <div className="row"><span>Name:</span><strong>{order.customer_name}</strong></div>
      <div className="row"><span>Mobile:</span><span>{order.customer_mobile}</span></div>
      <div className="row"><span>Type:</span><span>{order.order_type === 'sq' ? 'Shalwar Qameez' : 'Coat/Waistcoat'}</span></div>
      <div className="row"><span>Quantity:</span><strong>{order.quantity}</strong></div>
      {order.cloth_details && <div className="row"><span>Cloth:</span><span>{order.cloth_details}</span></div>}
      <div className="divider" />
      <div className="row"><span>Total:</span><strong>Rs. {Number(order.total_amount || 0).toLocaleString()}</strong></div>
      <div className="row"><span>Paid:</span><span>Rs. {Number(order.paid_amount || 0).toLocaleString()}</span></div>
      <div className="row"><span>Dues (Baqaya):</span><strong>Rs. {Number((order.total_amount || 0) - (order.paid_amount || 0)).toLocaleString()}</strong></div>
      <div className="divider" />
      <div style={{ textAlign: 'center', fontSize: 11 }}>Thank you for your business!</div>
    </div>
  )
}

// ── Add Payment Modal ──────────────────────────────────────────────────────────
function AddPaymentModal({ order, onClose, onSuccess }) {
  const [amount, setAmount] = useState('')
  const remaining = (order.total_amount || 0) - (order.paid_amount || 0)

  const handleSubmit = async () => {
    const n = Number(amount)
    if (!n || n <= 0) { toast.error('Enter a valid amount'); return }
    if (n > remaining) { toast.error(`Maximum payable is Rs. ${remaining.toLocaleString()}`); return }
    try {
      await window.api.orders.addPayment(order.id, n)
      toast.success(`Payment of Rs. ${n.toLocaleString()} recorded`)
      onSuccess()
    } catch { toast.error('Failed to record payment') }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">Add Payment</span>
          <button className="btn btn-ghost btn-sm" onClick={onClose}><X size={16} /></button>
        </div>
        <div style={{ marginBottom: 16, padding: 14, background: 'var(--bg)', borderRadius: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
            <span style={{ color: 'var(--text-muted)' }}>Total Amount</span>
            <span>Rs. {Number(order.total_amount || 0).toLocaleString()}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
            <span style={{ color: 'var(--text-muted)' }}>Already Paid</span>
            <span style={{ color: '#22c55e' }}>Rs. {Number(order.paid_amount || 0).toLocaleString()}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
            <span>Remaining</span>
            <span style={{ color: '#ef4444' }}>Rs. {remaining.toLocaleString()}</span>
          </div>
        </div>
        <div className="form-group" style={{ marginBottom: 20 }}>
          <label className="form-label">Payment Amount (Rs.)</label>
          <input className="form-input" type="number" min="1" max={remaining} placeholder={`Max: ${remaining.toLocaleString()}`}
            value={amount} onChange={e => setAmount(e.target.value)} autoFocus />
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button className="btn btn-secondary btn-sm" onClick={() => setAmount(remaining)}>Full Amount</button>
            <button className="btn btn-secondary btn-sm" onClick={() => setAmount(Math.floor(remaining / 2))}>Half</button>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={handleSubmit}><CreditCard size={15} /> Record Payment</button>
        </div>
      </div>
    </div>
  )
}

// ── Order Detail Page ─────────────────────────────────────────────────────────
export default function OrderDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [order, setOrder] = useState(null)
  const [measurements, setMeasurements] = useState([])
  const [shopSettings, setShopSettings] = useState({})
  const [loading, setLoading] = useState(true)
  const [showPayModal, setShowPayModal] = useState(false)
  const [showPrintModal, setShowPrintModal] = useState(false)

  const load = useCallback(async () => {
    try {
      const [o, s] = await Promise.all([
        window.api.orders.getById(Number(id)),
        window.api.settings.getAll()
      ])
      setOrder(o)
      setMeasurements(o?.measurements || [])
      setShopSettings(s)
    } catch { toast.error('Failed to load order') }
    finally { setLoading(false) }
  }, [id])

  useEffect(() => { load() }, [load])

  const handlePrintThermal = async () => {
    try {
      const res = await window.api.print.slip()
      if (res.success) toast.success('Sent to printer')
      setShowPrintModal(false)
    } catch { toast.error('Printing failed') }
  }

  const handlePrintPdf = async () => {
    try {
      const res = await window.api.print.pdf()
      if (res.success) toast.success('Saved to PDF successfully')
      else if (!res.canceled) toast.error('Failed to save PDF')
      setShowPrintModal(false)
    } catch { toast.error('PDF export failed') }
  }

  const handleStatusChange = async (status) => {
    await window.api.orders.updateStatus(order.id, status)
    toast.success(`Marked as ${status}`)
    load()
  }

  const handleRevertPayment = async () => {
    if (!window.confirm('Revert all payments for this order?')) return
    try {
      await window.api.orders.revertPayment(order.id)
      toast.success('Payments reverted to unpaid')
      load()
    } catch (e) {
      toast.error('Failed to revert payment')
      console.error(e)
    }
  }

  const handleCancelOrder = async () => {
    if (!window.confirm('Are you sure you want to CANCEL this order?')) return
    await window.api.orders.cancelOrder(order.id)
    toast.success('Order marked as cancelled')
    load()
  }

  const handleDelete = async () => {
    if (!window.confirm('Delete this order? This cannot be undone.')) return
    await window.api.orders.delete(order.id)
    toast.success('Order deleted')
    navigate(-1)
  }

  const handleDuplicate = async () => {
    const res = await window.api.orders.duplicate(order.id)
    if (res.success) { toast.success(`Duplicate order ${res.slipNo} created`); navigate(`/order/${res.orderId}`) }
  }

  if (loading) return <div className="empty-state" style={{ height: '100vh' }}><div className="spinner" /></div>
  if (!order) return <div className="empty-state" style={{ height: '100vh' }}><p>Order not found</p></div>

  const fields = measurements.filter(m => !m.field_name.startsWith('toggle_') && m.field_value)
  const toggles = measurements.filter(m => m.field_name.startsWith('toggle_') && m.field_value === '1')
    .map(m => m.field_name.replace('toggle_', ''))
  const remaining = (order.total_amount || 0) - (order.paid_amount || 0)
  const fmtCurrency = (n) => `Rs. ${Number(n || 0).toLocaleString()}`

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="topbar">
        <button className="btn btn-ghost btn-sm" onClick={() => navigate(-1)}><ArrowLeft size={15} /></button>
        <span className="topbar-title">Order — {order.slip_no}</span>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-secondary btn-sm" onClick={() => setShowPrintModal(true)}><Printer size={14} /> Print</button>
          <button className="btn btn-secondary btn-sm" onClick={handleDuplicate}><Copy size={14} /> Duplicate</button>
          <button className="btn btn-danger btn-sm" onClick={handleDelete}><Trash2 size={14} /></button>
        </div>
      </div>

      {showPayModal && <AddPaymentModal order={order} onClose={() => setShowPayModal(false)} onSuccess={() => { setShowPayModal(false); load() }} />}

      {/* Custom Print Preview Modal */}
      {showPrintModal && (
        <div className="modal-overlay" onClick={() => setShowPrintModal(false)} style={{ zIndex: 9999 }}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ width: 450 }}>
            <div className="modal-header">
              <span className="modal-title">Print Preview</span>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowPrintModal(false)}><X size={16} /></button>
            </div>
            
            <div style={{ background: '#f8fafc', padding: '20px 0', display: 'flex', justifyContent: 'center', maxHeight: '50vh', overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 8, marginBottom: 20 }}>
              <div style={{ transform: 'scale(0.85)', transformOrigin: 'top center' }}>
                <PrintSlip order={order} measurements={measurements} shopName={shopSettings.shop_name} shopAddress={shopSettings.shop_address} />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={handlePrintPdf}>
                Save as PDF
              </button>
              <button className="btn btn-primary" onClick={handlePrintThermal}>
                <Printer size={15} /> Print (Thermal)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hidden print area for Electron print APIs */}
      <div className="print-only">
        <PrintSlip order={order} measurements={measurements} shopName={shopSettings.shop_name} shopAddress={shopSettings.shop_address} />
      </div>

      <div className="page-body">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 20 }}>
          {/* Left column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Order info */}
            <div className="card" style={order.customer_is_deleted ? { borderTop: '4px solid #f59e0b' } : {}}>
              {order.customer_is_deleted && (
                <div style={{ background: '#fffbeb', color: '#b45309', padding: '10px 14px', borderRadius: 8, marginBottom: 16, fontSize: 13, display: 'flex', alignItems: 'center', gap: 8, border: '1px solid #fde68a' }}>
                  <X size={16} /> <strong>Customer Deleted</strong> — This profile is no longer in your active list.
                </div>
              )}
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
                <TypeBadge type={order.order_type} />
                <StatusBadge status={order.status} />
                <PaymentBadge status={order.payment_status} />
              </div>
              <div className="grid-2" style={{ gap: 10 }}>
                {[['Slip #', order.slip_no], ['Customer ID', `#C-${order.customer_id}`], ['Customer', order.customer_name], ['Mobile', order.customer_mobile], ['Date Taken', order.date_taken], ['Delivery Date', order.delivery_date], ['Quantity', order.quantity]].map(([label, val]) => (
                  <div key={label}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 2 }}>{label}</div>
                    <div style={{ fontWeight: 500 }}>{val}</div>
                  </div>
                ))}
              </div>
              {order.cloth_details && <div style={{ marginTop: 14, padding: 12, background: 'var(--bg)', borderRadius: 8, fontSize: 13, color: 'var(--text-secondary)' }}><strong>Cloth Details:</strong> {order.cloth_details}</div>}
              {order.notes && <div style={{ marginTop: order.cloth_details ? 8 : 14, padding: 12, background: 'var(--bg)', borderRadius: 8, fontSize: 13, color: 'var(--text-secondary)' }}><strong>Notes:</strong> {order.notes}</div>}
            </div>

            {/* Measurements */}
            <div className="card">
              <div className="section-title" style={{ marginBottom: 14 }}>Measurements</div>
              {fields.length === 0 ? <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No measurements recorded</p> : (
                <div className="grid-3" style={{ gap: 10 }}>
                  {fields.map(m => (
                    <div key={m.field_name} style={{ padding: '10px 14px', background: 'var(--bg)', borderRadius: 8, border: '1px solid var(--border)' }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'capitalize', marginBottom: 4 }}>{m.field_name.replace(/_/g, ' ')}</div>
                      <div style={{ fontWeight: 700, fontSize: 18 }}>{m.field_value}<span style={{ fontSize: 12, fontWeight: 400, color: 'var(--text-muted)' }}>"</span></div>
                    </div>
                  ))}
                </div>
              )}
              {toggles.length > 0 && (
                <div style={{ marginTop: 16 }}>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Style Options</div>
                  <div className="toggle-group">
                    {toggles.map(t => <span key={t} className="toggle-btn active">{t}</span>)}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right column — Pricing & Status */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Pricing */}
            <div className="card">
              <div className="section-title" style={{ marginBottom: 14 }}>Pricing</div>
              {[['Base Price', fmtCurrency(order.base_price)], ['Extra Charges', fmtCurrency(order.extra_charges)], ['Discount', `- ${fmtCurrency(order.discount)}`]].map(([label, val]) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 13 }}>
                  <span style={{ color: 'var(--text-muted)' }}>{label}</span>
                  <span>{val}</span>
                </div>
              ))}
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 17 }}>
                <span>Total</span>
                <span style={{ color: 'var(--brand-400)' }}>{fmtCurrency(order.total_amount)}</span>
              </div>
            </div>

            {/* Payment */}
            <div className="card">
              <div className="section-title" style={{ marginBottom: 14 }}>Payment</div>
              <div style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 13 }}>
                  <span style={{ color: 'var(--text-muted)' }}>Paid</span>
                  <span style={{ color: '#22c55e', fontWeight: 600 }}>{fmtCurrency(order.paid_amount)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 15 }}>
                  <span>Remaining</span>
                  <span style={{ color: remaining > 0 ? '#ef4444' : '#22c55e' }}>{fmtCurrency(remaining)}</span>
                </div>
              </div>
              {/* Progress bar */}
              <div style={{ height: 6, background: 'var(--bg)', borderRadius: 3, overflow: 'hidden', marginBottom: 14 }}>
                <div style={{ height: '100%', width: `${Math.min(100, ((order.paid_amount || 0) / (order.total_amount || 1)) * 100)}%`, background: '#22c55e', borderRadius: 3, transition: 'width 0.3s' }} />
              </div>
              {remaining > 0 && order.status !== 'cancelled' && (
                <button className="btn btn-primary w-full" onClick={() => setShowPayModal(true)}>
                  <CreditCard size={15} /> Add Payment
                </button>
              )}
              {order.paid_amount > 0 && (
                <button className="btn btn-ghost btn-sm w-full" style={{ marginTop: 8 }} onClick={handleRevertPayment}>
                  Revert to Unpaid
                </button>
              )}
            </div>

            {/* Status Actions */}
            <div className="card">
              <div className="section-title" style={{ marginBottom: 14 }}>Order Status</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {order.status !== 'cancelled' ? (
                  <div className="form-group">
                    <select 
                      className="form-input" 
                      value={order.status} 
                      onChange={(e) => handleStatusChange(e.target.value)}
                      style={{ height: 40, fontWeight: 600 }}
                    >
                      <option value="pending">Pending</option>
                      <option value="ready">Ready</option>
                      <option value="delivered">Delivered</option>
                    </select>
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', padding: 12, color: '#ef4444', fontWeight: 600, background: '#fee2e2', borderRadius: 8 }}>Order Cancelled</div>
                )}
                
                {order.status !== 'cancelled' && (
                  <button className="btn btn-ghost btn-sm w-full" style={{ color: '#ef4444' }} onClick={handleCancelOrder}>
                    <X size={14} /> Cancel Order
                  </button>
                )}
                {!order.customer_is_deleted && (
                  <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/customer/${order.customer_id}`)}>
                    View Customer Profile
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
