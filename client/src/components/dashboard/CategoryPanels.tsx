import { useState } from 'react'
import { authFetch } from './api-client'
import { CustomSelect } from './CustomSelect'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCircle, faTag, faWarning } from '@fortawesome/free-solid-svg-icons'
import type { Category, InventoryProduct } from './types'

type Props = {
  products: InventoryProduct[]
  categories: Category[]
  onProductAdded: (id: string) => void
  onSelectCategory?: (categoryName: string) => void
  onShowToast?: (msg: string, type?: 'success' | 'error') => void
}

export function CategoryPanels({ products, categories, onProductAdded, onShowToast }: Props) {
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [stockStatus, setStockStatus] = useState('STOCK')
  const [categoryId, setCategoryId] = useState('')

  const statusOptions = [
    { label: 'Stock (In Stock)', value: 'STOCK', icon: <FontAwesomeIcon icon={faCircle} style={{ color: '#10b981' }} /> },
    { label: 'Restock (Low Stock Alert)', value: 'RESTOCK', icon: <FontAwesomeIcon icon={faCircle} style={{ color: '#f59e0b' }} /> },
    { label: 'Stock Out', value: 'STOCK_OUT', icon: <FontAwesomeIcon icon={faCircle} style={{ color: '#ef4444' }} /> },
  ]

  const categoryOptions = [
    { label: 'Uncategorized', value: '' },
    ...categories.map((cat) => ({ label: cat.name, value: cat.id, icon: <FontAwesomeIcon icon={faTag} /> })),
  ]

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formElement = event.currentTarget
    setLoading(true)
    setErrorMessage(null)
    const form = new FormData(formElement)
    form.set('stockStatus', stockStatus)
    form.set('categoryId', categoryId)

    try {
      const response = await authFetch('/api/inventory/products', { method: 'POST', body: form })
      const body = await response.json()
      if (response.ok) {
        formElement?.reset()
        setStockStatus('STOCK')
        setCategoryId('')
        onProductAdded(body.id)
        if (onShowToast) onShowToast('Product added successfully!', 'success')
        const el = document.getElementById('inventory')
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      } else {
        const msg = body.message || 'Unable to add product.'
        setErrorMessage(msg)
        if (onShowToast) onShowToast(msg, 'error')
      }
    } catch (err: any) {
      console.error('Add product error:', err)
      const msg = err?.message || 'Network error while adding product.'
      setErrorMessage(msg)
      if (onShowToast) onShowToast(msg, 'error')
    } finally {
      setLoading(false)
    }
  }

  const lowStockProducts = products.filter(p => p.stock <= p.minimumStock)
  const stockOutProducts = lowStockProducts.filter(p => p.stock <= 0)
  const restockProducts = lowStockProducts.filter(p => p.stock > 0)
  
  const totalProducts = products.length
  const healthyProducts = totalProducts - lowStockProducts.length
  const fillPercentage = totalProducts === 0 ? 0 : (healthyProducts / totalProducts) * 100

  return (
    <section className="category-column" aria-label="Add inventory item">
      <article className="panel panel--meta" id="categories">
        <h2>Add inventory item</h2>
        <form className="stock-form" onSubmit={submit}>
          <label>
            <span>Item name</span>
            <input name="name" minLength={2} placeholder="e.g. Moon Cat Keyring" required />
          </label>

          <div className="stock-form__grid">
            <label>
              <span>Selling price</span>
              <input name="price" type="number" min="0" step="0.01" defaultValue="0" required />
            </label>
            <label>
              <span>Stock quantity</span>
              <input name="stock" type="number" min="0" defaultValue="0" required />
            </label>
          </div>

          <div className="stock-form__grid">
            <div>
              <span style={{ fontSize: '0.86rem', color: '#4f453f', fontWeight: 500, display: 'block', marginBottom: '8px' }}>
                Stock Status
              </span>
              <CustomSelect
                options={statusOptions}
                value={stockStatus}
                onChange={setStockStatus}
                name="stockStatus"
              />
            </div>
            <div>
              <span style={{ fontSize: '0.86rem', color: '#4f453f', fontWeight: 500, display: 'block', marginBottom: '8px' }}>
                Category
              </span>
              <CustomSelect
                options={categoryOptions}
                value={categoryId}
                onChange={setCategoryId}
                placeholder="Choose category..."
                name="categoryId"
              />
            </div>
          </div>

          <label>
            <span>Description</span>
            <textarea name="description" rows={3} placeholder="Colour, material, collection..." />
          </label>

          <label>
            <span>Product photos (up to 10, any format)</span>
            <input name="images" type="file" accept="image/*,.heic,.heif,.avif,.webp,.png,.jpg,.jpeg,.gif,.svg,.bmp,.tiff" multiple />
          </label>

          <button className="button-primary" type="submit" disabled={loading} style={{ width: '100%', padding: '14px', marginTop: '6px' }}>
            {loading ? 'Adding...' : 'Add product'}
          </button>

          {errorMessage && (
            <span
              role="status"
              className="negative"
              style={{ display: 'block', textAlign: 'center', marginTop: '10px', fontWeight: 600, fontSize: '0.85rem' }}
            >
              <FontAwesomeIcon icon={faWarning} style={{ marginRight: '4px' }} /> {errorMessage}
            </span>
          )}
        </form>
      </article>

      <article className="panel panel--alert">
        <div className="panel__alert-content">
          <h2>Restock alerts</h2>
          {totalProducts === 0 ? (
            <p>No products in inventory yet.</p>
          ) : lowStockProducts.length === 0 ? (
            <p>All products are currently well-stocked. Great job!</p>
          ) : (
            <div style={{ marginBottom: '14px' }}>
              <p style={{ marginBottom: '12px', fontSize: '0.9rem' }}>
                You have <strong>{lowStockProducts.length}</strong> product{lowStockProducts.length === 1 ? '' : 's'} that need attention:
              </p>
              <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 16px 0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {stockOutProducts.slice(0, 3).map(p => (
                  <li key={p.id} style={{ fontSize: '0.85rem', display: 'flex', justifyContent: 'space-between', padding: '6px 8px', background: '#fff1f2', borderRadius: '6px', border: '1px solid #ffe4e6' }}>
                    <span style={{ color: '#9f1239', fontWeight: 600 }}><FontAwesomeIcon icon={faCircle} style={{ color: '#ef4444', marginRight: '6px' }} /> {p.name}</span>
                    <span style={{ color: '#9f1239', fontWeight: 600 }}>Stock out</span>
                  </li>
                ))}
                {restockProducts.slice(0, 3 - Math.min(3, stockOutProducts.length)).map(p => (
                  <li key={p.id} style={{ fontSize: '0.85rem', display: 'flex', justifyContent: 'space-between', padding: '6px 8px', background: '#fff7ed', borderRadius: '6px', border: '1px solid #ffedd5' }}>
                    <span style={{ color: '#9a3412', fontWeight: 600 }}><FontAwesomeIcon icon={faCircle} style={{ color: '#f59e0b', marginRight: '6px' }} /> {p.name}</span>
                    <span style={{ color: '#9a3412', fontWeight: 600 }}>{p.stock} left</span>
                  </li>
                ))}
                {lowStockProducts.length > 3 && (
                  <li style={{ fontSize: '0.8rem', color: '#81756e', fontStyle: 'italic', textAlign: 'center', marginTop: '4px' }}>
                    + {lowStockProducts.length - 3} more...
                  </li>
                )}
              </ul>
            </div>
          )}
          
          <div className="alert-meter" aria-hidden="true" style={{ marginTop: 'auto' }}>
            <div 
              className="alert-meter__fill" 
              style={{ 
                width: `${fillPercentage}%`, 
                background: fillPercentage < 30 ? '#ef4444' : fillPercentage < 70 ? '#f59e0b' : '#10b981',
                transition: 'width 0.5s ease-out, background-color 0.5s ease'
              }} 
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#81756e', marginTop: '6px', fontWeight: 600 }}>
            <span>Healthy Stock: {healthyProducts}</span>
            <span>Total: {totalProducts}</span>
          </div>
        </div>
      </article>
    </section>
  )
}
