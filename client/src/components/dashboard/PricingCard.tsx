import { useState } from 'react'
import { authFetch } from './api-client'
import type { InventoryProduct } from './types'

type PricingCardProps = {
  product: InventoryProduct | null
  products: InventoryProduct[]
  onSelectProduct: (id: string) => void
  onInventoryUpdated: () => void
}

export function PricingCard({ product, products, onSelectProduct, onInventoryUpdated }: PricingCardProps) {
  const [quantity, setQuantity] = useState(1)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null)

  if (!product) {
    return (
      <section className="panel panel--pricing" aria-labelledby="pricing-title">
        <div className="panel__title-row">
          <h2 id="pricing-title">Item Management</h2>
        </div>
        <p className="panel__description">No product selected.</p>
      </section>
    )
  }

  const priceNum = Number(product.price) || 0
  const stockVal = priceNum * product.stock

  async function handleStockChange(type: 'IN' | 'OUT') {
    if (!product || quantity <= 0) return
    setLoading(true)
    setMessage(null)

    try {
      const response = await authFetch(`/api/inventory/products/${product.id}/stock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, quantity, note: `Quick ${type} adjustment` }),
      })
      const data = await response.json()

      if (response.ok) {
        setMessage({ text: `Stock updated to ${data.stock} units!`, isError: false })
        onInventoryUpdated()
      } else {
        setMessage({ text: data.message || 'Failed to update stock', isError: true })
      }
    } catch {
      setMessage({ text: 'Error updating stock', isError: true })
    } finally {
      setLoading(false)
    }
  }

  async function handleDeleteProduct() {
    if (!product) return
    if (!window.confirm(`Are you sure you want to delete "${product.name}"?`)) return

    setLoading(true)
    try {
      const response = await authFetch(`/api/inventory/products/${product.id}`, { method: 'DELETE' })
      if (response.ok || response.status === 204) {
        setMessage({ text: 'Product deleted!', isError: false })
        onInventoryUpdated()
      } else {
        const data = await response.json().catch(() => ({}))
        setMessage({ text: data.message || 'Failed to delete product', isError: true })
      }
    } catch {
      setMessage({ text: 'Error deleting product', isError: true })
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="panel panel--pricing" aria-labelledby="pricing-title">
      <div className="panel__title-row" style={{ marginBottom: '12px' }}>
        <h2 id="pricing-title" style={{ fontSize: '1.35rem' }}>Quick Actions</h2>
        <span className="product-image__badge" style={{ position: 'static', padding: '4px 10px', fontSize: '0.75rem' }}>
          {product.stock <= product.minimumStock ? 'Restock needed' : 'Stock OK'}
        </span>
      </div>

      <div style={{ marginBottom: '14px' }}>
        <label style={{ fontSize: '0.8rem', color: '#4f453f', display: 'block', marginBottom: '4px' }}>
          Select Active Product:
        </label>
        <select
          value={product.id}
          onChange={(e) => onSelectProduct(e.target.value)}
          style={{
            width: '100%',
            padding: '8px 12px',
            borderRadius: '12px',
            border: '1px solid rgba(129, 117, 110, 0.25)',
            background: '#fff8f5',
            fontWeight: 600,
          }}
        >
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.stock} in stock)
            </option>
          ))}
        </select>
      </div>

      <div className="pricing-summary" style={{ marginBottom: '14px', background: '#fff8f5', padding: '12px', borderRadius: '14px', border: '1px solid rgba(129, 117, 110, 0.15)' }}>
        <div>
          <span>Retail Price:</span>
          <strong>৳{priceNum.toFixed(2)}</strong>
        </div>
        <div>
          <span>Stock Value:</span>
          <strong className="positive">৳{stockVal.toFixed(2)}</strong>
        </div>
      </div>

      <div style={{ marginBottom: '14px' }}>
        <span style={{ fontSize: '0.82rem', color: '#4f453f', display: 'block', marginBottom: '6px', fontWeight: 600 }}>
          Quick Stock Adjustment:
        </span>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <input
            type="number"
            min={1}
            value={quantity}
            onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
            style={{
              width: '70px',
              padding: '8px 10px',
              borderRadius: '10px',
              border: '1px solid rgba(129, 117, 110, 0.25)',
              background: '#fff8f5',
              textAlign: 'center',
              fontWeight: 600,
            }}
          />
          <button
            type="button"
            className="button-primary"
            disabled={loading}
            onClick={() => handleStockChange('IN')}
            style={{ flex: 1, padding: '8px 10px', fontSize: '0.85rem' }}
          >
            + Add
          </button>
          <button
            type="button"
            className="button-secondary"
            disabled={loading || product.stock <= 0}
            onClick={() => handleStockChange('OUT')}
            style={{ flex: 1, padding: '8px 10px', fontSize: '0.85rem' }}
          >
            - Deduct
          </button>
        </div>
      </div>

      {message && (
        <span
          role="status"
          className={message.isError ? 'negative' : 'positive'}
          style={{ fontSize: '0.82rem', fontWeight: 600, display: 'block', marginBottom: '10px' }}
        >
          {message.text}
        </span>
      )}

      <div style={{ paddingTop: '10px', borderTop: '1px solid rgba(129, 117, 110, 0.15)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <button
          type="button"
          disabled={loading}
          onClick={handleDeleteProduct}
          style={{
            background: 'transparent',
            border: '0',
            color: '#ba1a1a',
            fontSize: '0.82rem',
            cursor: 'pointer',
            fontWeight: 600,
            padding: '4px 0',
          }}
        >
          🗑️ Delete Product
        </button>
        <span style={{ fontSize: '0.75rem', color: '#81756e' }}>ID: {product.id.slice(0, 8)}</span>
      </div>
    </section>
  )
}
