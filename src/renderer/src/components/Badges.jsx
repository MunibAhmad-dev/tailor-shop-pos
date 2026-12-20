// Order status badge
export function StatusBadge({ status }) {
  const map = { pending: 'Pending', ready: 'Ready', delivered: 'Delivered', cancelled: 'Cancelled' }
  return <span className={`badge badge-${status}`}>{map[status] || status}</span>
}

// Payment status badge
export function PaymentBadge({ status }) {
  const map = { unpaid: '🔴 Unpaid', partial: '🟡 Partial', paid: '🟢 Paid' }
  return <span className={`badge badge-${status}`}>{map[status] || status}</span>
}

// Order type badge
export function TypeBadge({ type }) {
  return (
    <span className={`badge badge-${type}`}>
      {type === 'sq' ? 'Shalwar Qameez' : 'Coat/Waistcoat'}
    </span>
  )
}
