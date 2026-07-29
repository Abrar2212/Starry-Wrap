import { useEffect, useState } from 'react'
import { authFetch } from './api-client'
import type { Category, InventoryProduct } from './types'

type EditProductModalProps = {
  product: InventoryProduct | null
  categories: Category[]
  isOpen: boolean
  onClose: () => void
  onProductUpdated: () => void
  onShowToast?: (msg: string, type?: 'success' | 'error') => void
}

export function EditProductModal({ product, categories, isOpen, onClose, onProductUpdated, onShowToast }: EditProductModalProps) {
  const [name, setName] = useState('')
  const [price, setPrice] = useState('0')
  const [stock, setStock] = useState('0')
  const [stockStatus, setStockStatus] = useState<'STOCK' | 'STOCK_OUT' | 'RESTOCK'>('STOCK')
  const [categoryId, setCategoryId] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (product) {
      setName(product.name)
      setPrice(String(product.price))
      setStock(String(product.stock))
      setDescription(product.description || '')
      setCategoryId(product.categoryId || '')
      if (product.stock <= 0) {
        setStockStatus('STOCK_OUT')
      } else if (product.stock <= product.minimumStock) {
        setStockStatus('RESTOCK')
      } else {
        setStockStatus('STOCK')
      }
    }
  }, [product])

  if (!isOpen || !product) return null

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!product) return

    setLoading(true)
    try {
      const response = await authFetch(`/api/inventory/products/${product.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          price: Number(price),
          stock: Number(stock),
          stockStatus,
          categoryId: categoryId || null,
          description: description.trim() || undefined,
        }),
      })

      if (response.ok) {
        if (onShowToast) onShowToast(`Product "${name}" updated successfully!`, 'success')
        onProductUpdated()
        onClose()
      } else {
        const body = await response.json().catch(() => ({}))
        if (onShowToast) onShowToast(body.message || 'Failed to update product', 'error')
      }
    } catch {
      if (onShowToast) onShowToast('Network error while updating product', 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="auth-modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="panel auth-modal-card" style={{ maxWidth: '520px' }}>
        <button
          type="button"
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '16px',
            right: '16px',
            background: 'rgba(129, 117, 110, 0.1)',
            border: 0,
            borderRadius: '999px',
            width: '34px',
            height: '34px',
            display: 'grid',
            placeItems: 'center',
            fontSize: '1rem',
            cursor: 'pointer',
            color: '#7b5455',
          }}
          aria-label="Close modal"
        >
          ✕
        </button>

        <div style={{ textAlign: 'center', marginBottom: '16px' }}>
          <span style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.15em', color: '#7b5455', fontWeight: 700 }}>
            Inventory Management
          </span>
          <h2 style={{ fontSize: '1.45rem', margin: '4px 0 0', color: '#26170c' }}>
            Edit Product
          </h2>
        </div>

        <form className="stock-form" onSubmit={handleSubmit}>
          <label>
            <span>Product Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
          </label>

          <div className="stock-form__grid">
            <label>
              <span>Selling Price (৳)</span>
              <input type="number" step="0.01" min="0" value={price} onChange={(e) => setPrice(e.target.value)} required />
            </label>
            <label>
              <span>Stock Quantity</span>
              <input type="number" min="0" value={stock} onChange={(e) => setStock(e.target.value)} required />
            </label>
          </div>

          <div className="stock-form__grid">
            <label>
              <span>Stock Status</span>
              <select value={stockStatus} onChange={(e) => setStockStatus(e.target.value as any)}>
                <option value="STOCK">In Stock (Normal)</option>
                <option value="RESTOCK">Restock (Low Stock Alert)</option>
                <option value="STOCK_OUT">Stock Out (Zero Quantity)</option>
              </select>
            </label>
            <label>
              <span>Category</span>
              <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                <option value="">Uncategorized</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label>
            <span>Description</span>
            <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Product details..." />
          </label>

          <div style={{ display: 'flex', gap: '10px', marginTop: '12px' }}>
            <button type="button" className="button-secondary" onClick={onClose} style={{ flex: 1 }}>
              Cancel
            </button>
            <button type="submit" className="button-primary" disabled={loading} style={{ flex: 2 }}>
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
