import { useState } from 'react'
import toast from 'react-hot-toast'
import { KeyRound, Scissors, ShieldCheck } from 'lucide-react'

export default function Activation({ onActivated }) {
  const [shopName, setShopName] = useState('')
  const [key, setKey] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleActivate = async () => {
    setError('')
    if (!shopName.trim()) { setError('Please enter your shop name.'); return }
    if (!key.trim()) { setError('Please enter the activation key.'); return }

    setLoading(true)
    try {
      const valid = await window.api.license.validate(shopName.trim(), key.trim().toUpperCase())
      if (valid) {
        // Save both the activated flag and the shop name
        await window.api.settings.set('is_activated', 'true')
        await window.api.settings.set('shop_name', shopName.trim())
        toast.success('Activation successful! Welcome 🎉')
        onActivated()
      } else {
        setError('Invalid activation key. Please check your shop name and key, then try again.')
      }
    } catch (e) {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') handleActivate()
  }

  return (
    <div style={{
      height: '100vh', width: '100vw',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg)',
      flexDirection: 'column',
      gap: 0,
    }}>
      {/* Background decoration */}
      <div style={{
        position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 0
      }}>
        <div style={{
          position: 'absolute', width: 600, height: 600,
          borderRadius: '50%', background: 'radial-gradient(circle, rgba(59,130,246,0.08) 0%, transparent 70%)',
          top: '50%', left: '50%', transform: 'translate(-50%,-50%)'
        }} />
      </div>

      <div style={{
        position: 'relative', zIndex: 1,
        background: 'var(--bg-card)', border: '1px solid var(--border)',
        borderRadius: 20, padding: '48px 44px', width: '100%', maxWidth: 440,
        boxShadow: '0 24px 64px rgba(0,0,0,0.4)',
        display: 'flex', flexDirection: 'column', gap: 0,
      }}>
        {/* Logo */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 32 }}>
          <div style={{
            width: 64, height: 64, borderRadius: 16,
            background: 'linear-gradient(135deg, #3b82f6, #6366f1)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            marginBottom: 16, boxShadow: '0 8px 24px rgba(59,130,246,0.4)'
          }}>
            <Scissors size={30} color="white" />
          </div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: 'var(--text-primary)' }}>
            Tailor Shop POS
          </h1>
          <p style={{ margin: '6px 0 0', fontSize: 13.5, color: 'var(--text-muted)', textAlign: 'center' }}>
            Enter your activation details to get started
          </p>
        </div>

        {/* Form */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="form-group">
            <label className="form-label">Shop Name</label>
            <input
              className="form-input"
              placeholder="e.g. Manzoor Tailors"
              value={shopName}
              onChange={e => setShopName(e.target.value)}
              onKeyDown={handleKeyDown}
              autoFocus
            />
            <span style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4, display: 'block' }}>
              Must match exactly as provided during purchase
            </span>
          </div>

          <div className="form-group">
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <KeyRound size={13} /> Activation Key
            </label>
            <input
              className="form-input"
              placeholder="TAIL-2026-XXXX-XXXX"
              value={key}
              onChange={e => setKey(e.target.value.toUpperCase())}
              onKeyDown={handleKeyDown}
              style={{ fontFamily: 'monospace', letterSpacing: 1, fontSize: 15 }}
            />
          </div>

          {error && (
            <div style={{
              background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)',
              borderRadius: 8, padding: '10px 14px', fontSize: 13, color: '#f87171'
            }}>
              {error}
            </div>
          )}

          <button
            className="btn btn-primary"
            onClick={handleActivate}
            disabled={loading}
            style={{ width: '100%', padding: '12px', fontSize: 15, marginTop: 4 }}
          >
            {loading ? (
              <><div className="spinner" style={{ width: 16, height: 16 }} /> Verifying…</>
            ) : (
              <><ShieldCheck size={16} /> Activate Application</>
            )}
          </button>
        </div>

        <p style={{ fontSize: 11.5, color: 'var(--text-muted)', textAlign: 'center', marginTop: 24, marginBottom: 0 }}>
          If you don&apos;t have an activation key, contact your software provider.
        </p>
      </div>
    </div>
  )
}
