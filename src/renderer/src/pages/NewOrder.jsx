import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ArrowLeft, Save, User, Ruler, CreditCard, Calculator, Search } from 'lucide-react'

// ── Measurement field definitions ─────────────────────────────────────────────
const SQ_FIELDS = [
  { key: 'length', label: 'Length' },
  { key: 'sleeve', label: 'Sleeve' },
  { key: 'shoulder', label: 'Shoulder' },
  { key: 'collar', label: 'Collar' },
  { key: 'chest', label: 'Chest' },
  { key: 'waist', label: 'Waist' },
  { key: 'wide', label: 'Wide' },
  { key: 'bottom_length', label: 'Bottom Length' },
  { key: 'pancha', label: 'Pancha' },
]

const SQ_TOGGLES = [
  'Chak Dar (چاک دار)', 'Pati pao kam aik inch (پٹی پاؤ کم ایک انچ)', 'Gol Daman (گول دامن)',
  'Collar (کالر)', 'Bain (بین)', 'Shalwar Pocket (شلوار پاکٹ)',
  'Stitching 6 (سلائی 6)', 'Straight Hem (سیدھا گھیرا)', 'Kaf baghair dat (کف بغیر ڈاٹ)',
  'Kaf Dat (کف ڈاٹ)'
]

const COAT_FIELDS = [
  { key: 'length', label: 'Length' },
  { key: 'chest', label: 'Chest' },
  { key: 'waist', label: 'Waist' },
  { key: 'hip', label: 'Hip' },
  { key: 'arm', label: 'Arm' },
  { key: 'shoulder', label: 'Shoulder' },
  { key: 'lain', label: 'Lain' },
  { key: 'cross_bag', label: 'Cross Bag' },
]

const COAT_TOGGLES = [
  'Single Press (سنگل پریس)', 'Double Press (ڈبل پریس)', 'Double Chak (ڈبل چاک)',
  'Bain (بین)', 'Wai (وی)', 'Zair Wo Shape (زیر و شیپ)'
]


export default function NewOrder() {
  const { customerId: presetCustomerId } = useParams()
  const navigate = useNavigate()


  const [saving, setSaving] = useState(false)

  // Step 0
  const [orderType, setOrderType] = useState('')

  // Step 1 — Customer
  const [customerSearch, setCustomerSearch] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [selectedCustomer, setSelectedCustomer] = useState(null)
  const [newCustomer, setNewCustomer] = useState({ name: '', mobile: '' })
  const [dateTaken, setDateTaken] = useState(new Date().toISOString().split('T')[0])
  const [deliveryDate, setDeliveryDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() + 7)
    return d.toISOString().split('T')[0]
  })
  const [quantity, setQuantity] = useState(1)
  const [clothDetails, setClothDetails] = useState('')
  const [notes, setNotes] = useState('')

  // Step 2 — Measurements
  const [measurements, setMeasurements] = useState({})
  const [toggles, setToggles] = useState({})

  // Step 3 — Pricing
  const [defaultPrice, setDefaultPrice] = useState(0)
  const [basePrice, setBasePrice] = useState(0)
  const [extraCharges, setExtraCharges] = useState(0)
  const [discount, setDiscount] = useState(0)
  const [paidAmount, setPaidAmount] = useState(0)

  const totalAmount = Number(basePrice) + Number(extraCharges) - Number(discount)
  const remaining = totalAmount - Number(paidAmount)
  const paymentStatus = remaining <= 0 ? 'paid' : paidAmount > 0 ? 'partial' : 'unpaid'

  // Load defaults
  useEffect(() => {
    window.api.settings.getAll().then(s => {
      const price = orderType === 'sq' ? Number(s.sq_base_price || 2500) : Number(s.coat_base_price || 5000)
      setDefaultPrice(price * quantity)
      setBasePrice(price * quantity)
    }).catch(() => { })
  }, [orderType, quantity])

  const loadPastMeasurements = async (customerId) => {
    const orders = await window.api.orders.getByCustomer(customerId)
    if (orders && orders.length > 0) {
      const latestOrder = orders[0]
      // Auto-select order type
      setOrderType(latestOrder.order_type)
      // Fetch measurements
      const mData = await window.api.measurements.get(latestOrder.id)
      const measMap = {}
      const tglMap = {}
      mData.forEach(m => {
        if (m.field_name.startsWith('toggle_')) {
          tglMap[m.field_name.replace('toggle_', '')] = (m.field_value === '1')
        } else {
          measMap[m.field_name] = m.field_value
        }
      })
      setMeasurements(measMap)
      setToggles(tglMap)
      toast.success('Loaded previous measurements', { icon: '📏' })
      return true
    }
    toast.error('No previous measurements found')
    return false
  }

  // Pre-load customer if coming from profile
  useEffect(() => {
    if (presetCustomerId) {
      window.api.customers.getById(Number(presetCustomerId)).then(async c => {
        if (c) {
          setSelectedCustomer(c)
          setNewCustomer({ name: c.name, mobile: c.mobile })
          await loadPastMeasurements(c.id)
        }
      })
    }
  }, [presetCustomerId])

  // Customer search
  useEffect(() => {
    const t = setTimeout(async () => {
      if (customerSearch.trim().length < 1) { setSearchResults([]); return }
      const r = await window.api.customers.search(customerSearch)
      setSearchResults(r)
    }, 200)
    return () => clearTimeout(t)
  }, [customerSearch])

  const setMeas = (key, val) => setMeasurements(m => ({ ...m, [key]: val }))
  const toggleStyle = (label) => setToggles(t => ({ ...t, [label]: !t[label] }))

  const fields = orderType === 'sq' ? SQ_FIELDS : COAT_FIELDS
  const styleToggles = orderType === 'sq' ? SQ_TOGGLES : COAT_TOGGLES

  // Validation
  const canSave = () => {
    return orderType && (selectedCustomer || (newCustomer.name?.trim() && newCustomer.mobile?.trim())) && deliveryDate
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      // Create or find customer
      let customerId
      if (selectedCustomer) {
        customerId = selectedCustomer.id
      } else {
        const res = await window.api.customers.create(newCustomer)
        customerId = res.customerId
      }

      // Build measurements array (fields + toggles)
      const measArr = [
        ...fields.map(f => ({ field_name: f.key, field_value: measurements[f.key] || '' })),
        ...styleToggles.map(t => ({ field_name: `toggle_${t}`, field_value: toggles[t] ? '1' : '0' }))
      ]

      const result = await window.api.orders.create({
        customerId,
        orderType,
        dateTaken,
        deliveryDate,
        basePrice: Number(basePrice),
        extraCharges: Number(extraCharges),
        discount: Number(discount),
        paidAmount: Number(paidAmount),
        paymentStatus,
        notes,
        quantity: Number(quantity) || 1,
        clothDetails,
        measurements: measArr
      })

      toast.success(`Order ${result.slipNo} created!`)
      navigate(`/order/${result.orderId}`)
    } catch (e) {
      toast.error('Failed to save order: ' + e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Topbar */}
      <div className="topbar">
        <button className="btn btn-ghost btn-sm" onClick={() => navigate(-1)}><ArrowLeft size={15} /></button>
        <span className="topbar-title">New Order</span>
      </div>

      <div className="page-body">

        {/* ── Order Type ── */}
        <div>
          <div className="section-title" style={{ marginBottom: 20 }}>What type of order?</div>
          <div className="flex gap-4">
            <div className={`type-card${orderType === 'sq' ? ' selected' : ''}`} onClick={() => setOrderType('sq')}>
              <div style={{ fontSize: 36 }}>👘</div>
              <h3>Shalwar Qameez</h3>
              <p>9 measurements + style options</p>
            </div>
            <div className={`type-card${orderType === 'coat' ? ' selected' : ''}`} onClick={() => setOrderType('coat')}>
              <div style={{ fontSize: 36 }}>🧥</div>
              <h3>Coat / Waistcoat</h3>
              <p>8 measurements + style options</p>
            </div>
          </div>
        </div>

        {/* ── Customer Info ── */}
        {orderType && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginTop: 30 }}>
            <div className="card">
              <div className="section-title" style={{ marginBottom: 16 }}><User size={15} style={{ display: 'inline', marginRight: 6 }} />Customer</div>
              {selectedCustomer ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: 'rgba(59,130,246,0.1)', borderRadius: 8, border: '1px solid var(--brand-600)' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{selectedCustomer.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{selectedCustomer.mobile}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => loadPastMeasurements(selectedCustomer.id)}>
                      <Ruler size={13} style={{ marginRight: 4 }} /> Use Past Measurements
                    </button>
                    <button className="btn btn-ghost btn-sm" onClick={() => { setSelectedCustomer(null); setCustomerSearch('') }}>Change</button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="search-wrap" style={{ marginBottom: 12 }}>
                    <Search size={14} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
                    <input className="search-input" placeholder="Search existing customer by name or mobile…" value={customerSearch} onChange={e => setCustomerSearch(e.target.value)} />
                  </div>
                  {searchResults.length > 0 && (
                    <div style={{ border: '1px solid var(--border)', borderRadius: 8, marginBottom: 12, overflow: 'hidden' }}>
                      {searchResults.map(c => (
                        <div key={c.id} onClick={() => { setSelectedCustomer(c); setNewCustomer({ name: c.name, mobile: c.mobile }); setCustomerSearch('') }}
                          style={{ padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid var(--border)' }}
                          onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-hover)'}
                          onMouseLeave={e => e.currentTarget.style.background = ''}>
                          <strong>{c.name}</strong> · <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>{c.mobile}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 10 }}>— or enter new customer —</div>
                  <div className="grid-2">
                    <div className="form-group">
                      <label className="form-label">Customer Name *</label>
                      <input className="form-input" placeholder="Full name" value={newCustomer.name} onChange={e => setNewCustomer(n => ({ ...n, name: e.target.value }))} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Mobile Number *</label>
                      <input className="form-input" placeholder="03xx-xxxxxxx" value={newCustomer.mobile} onChange={e => setNewCustomer(n => ({ ...n, mobile: e.target.value }))} />
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="card">
              <div className="section-title" style={{ marginBottom: 16 }}>Dates</div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Date Taken *</label>
                  <input className="form-input" type="date" value={dateTaken} onChange={e => setDateTaken(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Delivery Date *</label>
                  <input className="form-input" type="date" value={deliveryDate} onChange={e => setDeliveryDate(e.target.value)} />
                </div>
              </div>
              <div className="grid-2" style={{ marginTop: 14 }}>
                <div className="form-group">
                  <label className="form-label">Quantity</label>
                  <input className="form-input" type="number" min="1" value={quantity} onChange={e => setQuantity(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Cloth Details</label>
                  <input className="form-input" placeholder="e.g. Navy Blue, Cotton..." value={clothDetails} onChange={e => setClothDetails(e.target.value)} />
                </div>
              </div>
              <div className="form-group" style={{ marginTop: 14 }}>
                <label className="form-label">Notes (optional)</label>
                <textarea className="form-textarea" placeholder="Any special instructions…" value={notes} onChange={e => setNotes(e.target.value)} />
              </div>
            </div>

            {/* ── Measurements ── */}
            <div className="card">
              <div className="section-title" style={{ marginBottom: 16 }}><Ruler size={15} style={{ display: 'inline', marginRight: 6 }} />Measurements (inches)</div>
              <div className="grid-3">
                {fields.map(f => (
                  <div key={f.key} className="form-group">
                    <label className="form-label">{f.label}</label>
                    <input className="form-input" type="number" step="0.25" placeholder="0" value={measurements[f.key] || ''} onChange={e => setMeas(f.key, e.target.value)} />
                  </div>
                ))}
              </div>
            </div>

            <div className="card">
              <div className="section-title" style={{ marginBottom: 14 }}>Style Options</div>
              <div className="toggle-group">
                {styleToggles.map(t => (
                  <button key={t} className={`toggle-btn${toggles[t] ? ' active' : ''}`} onClick={() => toggleStyle(t)}>{t}</button>
                ))}
              </div>
            </div>

            {/* ── Pricing & Payment ── */}
            <div className="card">
              <div className="section-title" style={{ marginBottom: 16 }}><CreditCard size={15} style={{ display: 'inline', marginRight: 6 }} />Pricing</div>
              <div className="grid-3">
                <div className="form-group">
                  <label className="form-label">Base Price (Rs.)</label>
                  <input className="form-input" type="number" value={basePrice} onChange={e => setBasePrice(e.target.value)} />
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Default: Rs. {defaultPrice}</span>
                </div>
                <div className="form-group">
                  <label className="form-label">Extra Charges (Rs.)</label>
                  <input className="form-input" type="number" min="0" value={extraCharges} onChange={e => setExtraCharges(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Discount (Rs.)</label>
                  <input className="form-input" type="number" min="0" value={discount} onChange={e => setDiscount(e.target.value)} />
                </div>
              </div>

              {/* Total Summary */}
              <div style={{ marginTop: 20, padding: 16, background: 'var(--bg)', borderRadius: 10, border: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 13 }}>
                  <span style={{ color: 'var(--text-muted)' }}>Base Price</span>
                  <span>Rs. {Number(basePrice).toLocaleString()}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 13 }}>
                  <span style={{ color: 'var(--text-muted)' }}>Extra Charges</span>
                  <span>+ Rs. {Number(extraCharges).toLocaleString()}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10, fontSize: 13 }}>
                  <span style={{ color: 'var(--text-muted)' }}>Discount</span>
                  <span style={{ color: '#22c55e' }}>- Rs. {Number(discount).toLocaleString()}</span>
                </div>
                <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 16 }}>
                  <span>Total</span>
                  <span style={{ color: 'var(--brand-400)' }}>Rs. {totalAmount.toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="section-title" style={{ marginBottom: 16 }}>Payment (Udhaar / Credit)</div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Amount Paid Now (Rs.)</label>
                  <input className="form-input" type="number" min="0" max={totalAmount} value={paidAmount} onChange={e => setPaidAmount(Math.min(e.target.value, totalAmount))} />
                </div>
                <div className="form-group">
                  <label className="form-label">Remaining (Rs.)</label>
                  <input className="form-input" value={remaining > 0 ? remaining.toLocaleString() : 0} readOnly style={{ background: 'var(--bg)', color: remaining > 0 ? '#ef4444' : '#22c55e', fontWeight: 600 }} />
                </div>
              </div>
              <div style={{ marginTop: 12 }}>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Payment Status: </span>
                <span className={`badge badge-${paymentStatus}`} style={{ marginLeft: 8 }}>
                  {paymentStatus === 'unpaid' ? '🔴 Unpaid' : paymentStatus === 'partial' ? '🟡 Partial' : '🟢 Paid'}
                </span>
              </div>
            </div>
          {/* Action Button */}
          <div className="flex gap-3" style={{ marginTop: 8, justifyContent: 'flex-end', paddingBottom: 20 }}>
            <button className="btn btn-primary btn-lg" onClick={handleSave} disabled={saving || !canSave()}>
              {saving ? <><div className="spinner" style={{ width: 16, height: 16 }} /> Saving…</> : <><Save size={16} /> Save Order</>}
            </button>
          </div>
        </div>
        )}
      </div>
    </div>
  )
}
