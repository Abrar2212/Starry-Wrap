import { useState } from 'react'
import { authFetch } from './api-client'
import type { Category } from './types'

type Props = {
  categories: Category[]
  onProductAdded: (id: string) => void
  onSelectCategory?: (categoryName: string) => void
  onShowToast?: (msg: string, type?: 'success' | 'error') => void
}

export function CategoryPanels({ categories, onProductAdded, onShowToast }: Props) {
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formElement = event.currentTarget
    setLoading(true)
    setErrorMessage(null)
    const form = new FormData(formElement)
    try {
      const response = await authFetch('/api/inventory/products', { method: 'POST', body: form })
      const body = await response.json()
      if (response.ok) {
        formElement?.reset()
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
            <label>
              <span>Stock Status</span>
              <select name="stockStatus" defaultValue="STOCK">
                <option value="STOCK">Stock (In Stock)</option>
                <option value="STOCK_OUT">Stock Out</option>
                <option value="RESTOCK">Restock (Low Stock Alert)</option>
              </select>
            </label>
            <label>
              <span>Category</span>
              <select name="categoryId" defaultValue="">
                <option value="">Uncategorized</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label>
            <span>Description</span>
            <textarea name="description" rows={3} placeholder="Colour, material, collection..." />
          </label>

          <label>
            <span>Product photos (up to 5)</span>
            <input name="images" type="file" accept="image/*" multiple />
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
              ⚠️ {errorMessage}
            </span>
          )}
        </form>
      </article>

      <article className="panel panel--alert">
        <div className="panel__alert-content">
          <h2>Restock alerts</h2>
          <p>Products at or below their restock level are marked on the live inventory dashboard.</p>
          <div className="alert-meter" aria-hidden="true">
            <div className="alert-meter__fill" />
          </div>
        </div>
      </article>
    </section>
  )
}
