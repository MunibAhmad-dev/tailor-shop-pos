import { useState, useEffect } from 'react'
import toast from 'react-hot-toast'
import { Save, UploadCloud, DownloadCloud, Database, Moon, Sun, Scissors, Code2, Phone, Shield, FileText, CheckCircle } from 'lucide-react'

export default function Settings({ onShopNameChange }) {
  const [settings, setSettings] = useState({
    shop_name: '',
    shop_address: '',
    shop_phone: '',
    sq_base_price: '',
    coat_base_price: '',
    theme: 'dark'
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    window.api.settings.getAll().then(data => {
      setSettings(s => ({ ...s, ...data }))
      setLoading(false)
    }).catch(() => {
      toast.error('Failed to load settings')
      setLoading(false)
    })
  }, [])

  const handleChange = (k, v) => setSettings(s => ({ ...s, [k]: v }))

  const handleSave = async () => {
    setSaving(true)
    try {
      for (const [k, v] of Object.entries(settings)) {
        await window.api.settings.set(k, v)
      }
      onShopNameChange(settings.shop_name)
      // also apply theme if changed
      document.documentElement.setAttribute('data-theme', settings.theme)
      toast.success('Settings saved')
    } catch {
      toast.error('Failed to save settings')
    } finally {
      setSaving(false)
    }
  }

  const handleExport = async () => {
    try {
      const res = await window.api.database.export()
      if (res.success) {
        toast.success(`Database exported to ${res.path}`)
      } else if (!res.canceled) {
        toast.error('Failed to export database')
      }
    } catch {
      toast.error('Failed to export database')
    }
  }

  const handleImport = async () => {
    try {
      const res = await window.api.database.import()
      if (res.success) {
        toast.success('Database restored successfully! Please restart the app.')
        setTimeout(() => window.location.reload(), 2000)
      } else if (!res.canceled) {
        toast.error('Failed to restore database')
      }
    } catch {
      toast.error('Failed to restore database')
    }
  }

  const handleExportJson = async () => {
    try {
      const res = await window.api.database.exportJson()
      if (res.success) {
        toast.success(`Data exported to JSON: ${res.path}`)
      } else if (!res.canceled) {
        toast.error('Failed to export JSON')
      }
    } catch {
      toast.error('Failed to export JSON')
    }
  }

  const handleImportJson = async () => {
    try {
      const res = await window.api.database.importJson()
      if (res.success) {
        toast.success('Data imported successfully! Merged new records.')
        setTimeout(() => window.location.reload(), 2000)
      } else if (!res.canceled) {
        toast.error(res.error || 'Failed to import JSON')
      }
    } catch {
      toast.error('Failed to import JSON')
    }
  }

  if (loading) return <div className="empty-state"><div className="spinner" /></div>

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="topbar">
        <span className="topbar-title">Settings</span>
      </div>

      <div className="page-body">
        <div style={{ maxWidth: 800 }}>
          
          {/* Shop Information */}
          <div className="card" style={{ marginBottom: 20 }}>
            <div className="section-title" style={{ marginBottom: 16 }}>
              <Scissors size={15} style={{ display: 'inline', marginRight: 6 }} />
              Shop Information
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Shop Name</label>
                <input className="form-input" value={settings.shop_name} onChange={e => handleChange('shop_name', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Phone Number</label>
                <input className="form-input" value={settings.shop_phone} onChange={e => handleChange('shop_phone', e.target.value)} />
              </div>
            </div>
            <div className="form-group" style={{ marginTop: 14 }}>
              <label className="form-label">Address</label>
              <textarea className="form-textarea" style={{ minHeight: 60 }} value={settings.shop_address} onChange={e => handleChange('shop_address', e.target.value)} />
            </div>
          </div>

          {/* Pricing Defaults */}
          <div className="card" style={{ marginBottom: 20 }}>
            <div className="section-title" style={{ marginBottom: 16 }}>Default Base Pricing (Rs.)</div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Shalwar Qameez Base Price</label>
                <input className="form-input" type="number" value={settings.sq_base_price} onChange={e => handleChange('sq_base_price', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Coat / Waistcoat Base Price</label>
                <input className="form-input" type="number" value={settings.coat_base_price} onChange={e => handleChange('coat_base_price', e.target.value)} />
              </div>
            </div>
          </div>

          {/* Appearance */}
          <div className="card" style={{ marginBottom: 20 }}>
            <div className="section-title" style={{ marginBottom: 16 }}>Appearance</div>
            <div className="form-group">
              <label className="form-label">Theme</label>
              <div style={{ display: 'flex', gap: 12 }}>
                <div 
                  className={`type-card ${settings.theme === 'light' ? 'selected' : ''}`} 
                  style={{ padding: '12px 20px', flex: 'none', width: 140 }}
                  onClick={() => handleChange('theme', 'light')}
                >
                  <Sun size={24} style={{ margin: '0 auto 8px' }} />
                  <div style={{ fontSize: 13, fontWeight: 500 }}>Light Mode</div>
                </div>
                <div 
                  className={`type-card ${settings.theme === 'dark' ? 'selected' : ''}`} 
                  style={{ padding: '12px 20px', flex: 'none', width: 140 }}
                  onClick={() => handleChange('theme', 'dark')}
                >
                  <Moon size={24} style={{ margin: '0 auto 8px' }} />
                  <div style={{ fontSize: 13, fontWeight: 500 }}>Dark Mode</div>
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 40 }}>
            <button className="btn btn-primary btn-lg" onClick={handleSave} disabled={saving}>
              {saving ? <div className="spinner" style={{ width: 16, height: 16 }} /> : <Save size={16} />} 
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>

          {/* Database Backup & Restore */}
          <div className="card" style={{ borderColor: 'var(--border-light)' }}>
            <div className="section-title" style={{ marginBottom: 16, color: 'var(--text-primary)' }}>
              <Database size={15} style={{ display: 'inline', marginRight: 6 }} />
              Database Backup & Restore
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 20 }}>
              Backup your entire database (.db) for a full clone, or export to JSON to merge data across devices.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Full SQLite Backup (.db)</div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button className="btn btn-secondary btn-sm" onClick={handleExport}>
                    <DownloadCloud size={14} /> Export .db
                  </button>
                  <button className="btn btn-secondary btn-sm" style={{ color: '#ef4444', borderColor: 'rgba(239,68,68,0.3)' }} onClick={handleImport}>
                    <UploadCloud size={14} /> Restore .db
                  </button>
                </div>
              </div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Merge Data (JSON)</div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button className="btn btn-secondary btn-sm" onClick={handleExportJson}>
                    <DownloadCloud size={14} /> Export JSON
                  </button>
                  <button className="btn btn-secondary btn-sm" style={{ color: '#ef4444', borderColor: 'rgba(239,68,68,0.3)' }} onClick={handleImportJson}>
                    <UploadCloud size={14} /> Import JSON
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* About & License */}
          <div style={{ marginTop: 32, marginBottom: 40 }}>
            {/* Developer Card */}
            <div style={{
              background: 'linear-gradient(135deg, #1e3a5f 0%, #1e1b4b 50%, #0f172a 100%)',
              borderRadius: 20, padding: '32px', marginBottom: 16,
              border: '1px solid rgba(99,102,241,0.3)',
              boxShadow: '0 8px 32px rgba(99,102,241,0.15)',
              position: 'relative', overflow: 'hidden'
            }}>
              {/* Background glow */}
              <div style={{
                position: 'absolute', top: -60, right: -60, width: 200, height: 200,
                borderRadius: '50%', background: 'rgba(99,102,241,0.12)', pointerEvents: 'none'
              }} />
              <div style={{
                position: 'absolute', bottom: -40, left: -40, width: 160, height: 160,
                borderRadius: '50%', background: 'rgba(59,130,246,0.08)', pointerEvents: 'none'
              }} />

              <div style={{ position: 'relative', zIndex: 1 }}>
                {/* Header */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 28 }}>
                  <div style={{
                    width: 56, height: 56, borderRadius: 14,
                    background: 'linear-gradient(135deg, #6366f1, #3b82f6)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    boxShadow: '0 6px 20px rgba(99,102,241,0.4)', flexShrink: 0
                  }}>
                    <Code2 size={26} color="white" />
                  </div>
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: 2, color: '#818cf8', textTransform: 'uppercase', marginBottom: 4 }}>
                      Software Developer
                    </div>
                    <div style={{ fontSize: 22, fontWeight: 700, color: '#fff' }}>Munib Ahmad</div>
                  </div>
                </div>

                {/* Contact info */}
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 28 }}>
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    background: 'rgba(255,255,255,0.07)', borderRadius: 10,
                    padding: '10px 16px', border: '1px solid rgba(255,255,255,0.1)'
                  }}>
                    <Phone size={14} color="#818cf8" />
                    <span style={{ fontSize: 14, color: '#e2e8f0', fontFamily: 'monospace', letterSpacing: 0.5 }}>
                      0329-8748232
                    </span>
                  </div>
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    background: 'rgba(255,255,255,0.07)', borderRadius: 10,
                    padding: '10px 16px', border: '1px solid rgba(255,255,255,0.1)'
                  }}>
                    <Scissors size={14} color="#818cf8" />
                    <span style={{ fontSize: 14, color: '#e2e8f0' }}>Tailor Shop POS v1.0</span>
                  </div>
                </div>

                <div style={{
                  padding: '16px', background: 'rgba(255,255,255,0.04)',
                  borderRadius: 10, border: '1px solid rgba(255,255,255,0.08)',
                  fontSize: 13, color: '#94a3b8', lineHeight: 1.7
                }}>
                  For technical support, bug reports, or feature requests, please contact the developer directly via the phone number above.
                  This software was built specifically for tailor shops to manage orders, customers, measurements, and revenue.
                </div>
              </div>
            </div>

            {/* License Agreement Card */}
            <div style={{
              background: 'var(--bg-card)', borderRadius: 20,
              border: '1px solid var(--border)', overflow: 'hidden'
            }}>
              {/* Header strip */}
              <div style={{
                background: 'linear-gradient(90deg, rgba(59,130,246,0.15), rgba(99,102,241,0.1))',
                borderBottom: '1px solid var(--border)',
                padding: '18px 24px',
                display: 'flex', alignItems: 'center', gap: 10
              }}>
                <Shield size={18} color="#6366f1" />
                <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--text-primary)' }}>
                  License Agreement
                </span>
                <span style={{
                  marginLeft: 'auto', fontSize: 11, fontWeight: 600,
                  background: 'rgba(99,102,241,0.2)', color: '#818cf8',
                  padding: '3px 10px', borderRadius: 20, letterSpacing: 1
                }}>
                  END-USER LICENSE
                </span>
              </div>

              <div style={{ padding: '24px' }}>
                {/* License points */}
                {[
                  {
                    title: 'Single-Device License',
                    desc: 'This software is licensed for use on a single device per activation key. Installing or using this software on multiple devices simultaneously is not permitted without purchasing additional licenses.'
                  },
                  {
                    title: 'No Redistribution',
                    desc: 'You may not copy, share, sell, sublicense, or distribute this software or your activation key to any third party. Unauthorized distribution is a violation of this agreement.'
                  },
                  {
                    title: 'Ownership',
                    desc: 'This software and all its associated intellectual property remain the exclusive property of Munib Ahmad. This license grants you the right to use the software, not ownership of the software itself.'
                  },
                  {
                    title: 'Support & Updates',
                    desc: 'Technical support and software updates may be provided at the sole discretion of the developer. Contact the developer at 0329-8748232 for assistance.'
                  },
                  {
                    title: 'Limitation of Liability',
                    desc: 'The developer is not liable for any data loss, business interruption, or damages arising from the use of this software. Always maintain regular backups of your data using the export feature in Settings.'
                  },
                  {
                    title: 'Acceptance',
                    desc: 'By activating and using this software, you agree to all the terms and conditions outlined in this license agreement.'
                  },
                ].map((item, i) => (
                  <div key={i} style={{
                    display: 'flex', gap: 14, marginBottom: i < 5 ? 18 : 0,
                    paddingBottom: i < 5 ? 18 : 0,
                    borderBottom: i < 5 ? '1px solid var(--border)' : 'none'
                  }}>
                    <div style={{ flexShrink: 0, marginTop: 2 }}>
                      <CheckCircle size={16} color="#22c55e" />
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 4, color: 'var(--text-primary)' }}>
                        {item.title}
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.65 }}>
                        {item.desc}
                      </div>
                    </div>
                  </div>
                ))}

                {/* Footer */}
                <div style={{
                  marginTop: 24, padding: '14px 16px',
                  background: 'rgba(59,130,246,0.06)',
                  borderRadius: 10, border: '1px solid rgba(59,130,246,0.15)',
                  display: 'flex', alignItems: 'center', gap: 10
                }}>
                  <FileText size={14} color="#3b82f6" />
                  <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                    © 2026 Munib Ahmad. All rights reserved. Tailor Shop POS v1.0 — Developed for professional tailor management.
                  </span>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  )
}
