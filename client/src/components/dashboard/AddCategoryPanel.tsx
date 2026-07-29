import { useState } from 'react'
import { authFetch } from './api-client'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faTag, faWarning } from '@fortawesome/free-solid-svg-icons'
import type { Category } from './types'

type AddCategoryPanelProps = {
  categories: Category[]
  onCategoryAdded: (categoryName: string) => void
  onSelectCategory?: (categoryName: string) => void
}

export function AddCategoryPanel({ categories, onCategoryAdded, onSelectCategory }: AddCategoryPanelProps) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!name.trim()) return

    setLoading(true)
    setMessage(null)

    try {
      const response = await authFetch('/api/inventory/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), description: description.trim() || undefined }),
      })
      const data = await response.json()

      if (response.ok) {
        const addedName = name.trim()
        setMessage({ text: `Category "${addedName}" created successfully!`, isError: false })
        setName('')
        setDescription('')
        onCategoryAdded(addedName)

        const el = document.getElementById('inventory')
        if (el) el.scrollIntoView({ behavior: 'smooth' })
      } else {
        setMessage({ text: data.message || 'Failed to create category', isError: true })
      }
    } catch {
      setMessage({ text: 'Network error. Please try again.', isError: true })
    } finally {
      setLoading(false)
    }
  }

  const handleCategoryClick = (catName: string) => {
    if (onSelectCategory) {
      onSelectCategory(catName)
      const el = document.getElementById('inventory')
      if (el) el.scrollIntoView({ behavior: 'smooth' })
    }
  }

  return (
    <section className="panel panel--meta" id="add-category" aria-labelledby="add-category-title">
      <div className="panel__title-row">
        <h2 id="add-category-title">Add Category</h2>
        <span>{categories.length} categories</span>
      </div>

      <form className="stock-form" onSubmit={handleSubmit}>
        <div className="stock-form__grid">
          <label>
            <span>Category Name</span>
            <input
              type="text"
              name="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Plush Charms, Keyrings..."
              minLength={2}
              required
            />
          </label>
          <label>
            <span>Description (Optional)</span>
            <input
              type="text"
              name="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Decorative items, gift collections..."
            />
          </label>
        </div>

        <div className="stock-form__actions">
          <button className="button-primary" type="submit" disabled={loading}>
            {loading ? 'Adding...' : 'Add Category'}
          </button>
        </div>

        {message && (
          <span
            role="status"
            className={message.isError ? 'negative' : 'positive'}
            style={{ display: 'block', textAlign: 'center', marginTop: '10px', fontWeight: 600, fontSize: '0.85rem' }}
          >
            {message.isError && <FontAwesomeIcon icon={faWarning} style={{ marginRight: '6px' }} />}
            {message.text}
          </span>
        )}
      </form>

      <div style={{ marginTop: '12px' }}>
        <span style={{ fontSize: '0.86rem', color: '#4f453f', display: 'block', marginBottom: '8px' }}>
          Categories (click to view &amp; filter products):
        </span>
        <div className="tag-list">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className="tag tag--action"
              onClick={() => handleCategoryClick(cat.name)}
              title={`View products in ${cat.name}`}
              style={{ cursor: 'pointer', border: '1px solid rgba(129, 117, 110, 0.25)' }}
            >
              <FontAwesomeIcon icon={faTag} style={{ marginRight: '6px', opacity: 0.7 }} /> {cat.name}
            </button>
          ))}
          {categories.length === 0 && <small style={{ color: '#81756e' }}>No categories created yet.</small>}
        </div>
      </div>
    </section>
  )
}
