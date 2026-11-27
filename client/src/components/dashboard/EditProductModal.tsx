import { useState } from 'react'
import { authFetch } from './api-client'
import { CustomSelect } from './CustomSelect'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCircle, faTag, faTimes } from '@fortawesome/free-solid-svg-icons'
import type { Category, InventoryProduct } from './types'

type EditProductModalProps = {
  product: InventoryProduct | null
  categories: Category[]
  isOpen: boolean
  onClose: () => void
  onProductPatch?: (productId: string, patch: Partial<InventoryProduct>) => void
  onProductUpdated: () => void
  onShowToast?: (msg: string, type?: 'success' | 'error') => void
}

export function EditProductModal({
  product,
  categories,
  isOpen,
  onClose,
  onProductPatch,
  onProductUpdated,
  onShowToast,
}: EditProductModalProps) {
  const [name, setName] = useState('')
  const [price, setPrice] = useState('0')
  const [stock, setStock] = useState('0')
  const [stockStatus, setStockStatus] = useState<'STOCK' | 'STOCK_OUT' | 'RESTOCK'>('STOCK')
  const [categoryId, setCategoryId] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)
  const [prevProduct, setPrevProduct] = useState<InventoryProduct | null>(null)

  const statusOptions = [
    { label: 'In Stock (Normal)', value: 'STOCK', icon: <FontAwesomeIcon icon={faCircle} style={{ fontSize: '0.5rem' }} /> },
    { label: 'Restock (Low Stock)', value: 'RESTOCK', icon: <FontAwesomeIcon icon={faCircle} style={{ fontSize: '0.5rem', opacity: 0.55 }} /> },
    { label: 'Stock Out (Zero)', value: 'STOCK_OUT', icon: <FontAwesomeIcon icon={faCircle} style={{ fontSize: '0.5rem', opacity: 0.25 }} /> },
  ]

  const categoryOptions = [
    { label: 'Uncategorized', value: '' },
    ...categories.map((cat) => ({ label: cat.name, value: cat.id, icon: <FontAwesomeIcon icon={faTag} /> })),
  ]

  if (product !== prevProduct) {
    setPrevProduct(product)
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
  }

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
        const body = await response.json().catch(() => ({}))
        const resolvedCatName = categories.find((c) => c.id === categoryId)?.name || null
        if (onProductPatch) {
          onProductPatch(product.id, {
            name: name.trim(),
            price: String(Number(price).toFixed(2)),
            stock: typeof body.stock === 'number' ? body.stock : Number(stock),
            minimumStock: typeof body.minimumStock === 'number' ? body.minimumStock : product.minimumStock,
            categoryId: categoryId || null,
            categoryName: resolvedCatName,
            description: description.trim() || null,
          })
        }
        if (onShowToast) onShowToast(`"${name}" updated.`, 'success')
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
      <div className="panel auth-modal-card" style={{ maxWidth: '500px' }}>
        <button
          type="button"
          className="modal-close-btn"
          onClick={onClose}
          aria-label="Close modal"
        >
          <FontAwesomeIcon icon={faTimes} />
        </button>

        <div style={{ marginBottom: '20px' }}>
          <p className="panel__eyebrow">Catalog Editor</p>
          <h2 style={{ fontSize: '1.35rem' }}>Edit Product</h2>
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
            <div>
              <span className="field-label">Stock Status</span>
              <CustomSelect
                options={statusOptions}
                value={stockStatus}
                onChange={(val) => setStockStatus(val as 'STOCK' | 'STOCK_OUT' | 'RESTOCK')}
              />
            </div>
            <div>
              <span className="field-label">Category</span>
              <CustomSelect
                options={categoryOptions}
                value={categoryId}
                onChange={setCategoryId}
                placeholder="Choose category…"
              />
            </div>
          </div>

          <label>
            <span>Description</span>
            <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Product details…" />
          </label>

          <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
            <button type="button" className="button-secondary" onClick={onClose} style={{ flex: 1 }}>
              Cancel
            </button>
            <button type="submit" className="button-primary" disabled={loading} style={{ flex: 2 }}>
              {loading ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
