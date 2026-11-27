import { useState } from 'react'
import { authFetch } from './api-client'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faTag, faWarning } from '@fortawesome/free-solid-svg-icons'
import type { Category } from './types'

type AddCategoryPanelProps = {
  categories: Category[]
  onCategoryInserted: (category: Category) => void
  onSelectCategory?: (categoryName: string) => void
}

export function AddCategoryPanel({ categories, onCategoryInserted, onSelectCategory }: AddCategoryPanelProps) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) return

    setLoading(true)
    setMessage(null)

    try {
      const response = await authFetch('/api/inventory/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmedName, description: description.trim() || undefined }),
      })
      const data = await response.json().catch(() => ({}))

      if (response.ok && data.id) {
        onCategoryInserted({
          id: data.id,
          name: data.name || trimmedName,
          slug: data.slug,
          description: description.trim() || null,
        })
        setMessage({ text: `Category "${trimmedName}" created.`, isError: false })
        setName('')
        setDescription('')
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
    }
  }

  return (
    <section className="panel" aria-labelledby="add-category-title">
      <div className="panel__title-row">
        <div>
          <p className="panel__eyebrow">Taxonomy</p>
          <h2 id="add-category-title">Categories</h2>
        </div>
        <span className="panel__meta-count">{categories.length} total</span>
      </div>

      <form className="stock-form" onSubmit={(e) => void handleSubmit(e)}>
        <label>
          <span>Category Name</span>
          <input
            type="text"
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Gift Boxes, Ribbons…"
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
            placeholder="Short category note…"
          />
        </label>

        <div className="stock-form__actions">
          <button className="button-secondary" type="submit" disabled={loading} style={{ width: '100%' }}>
            {loading ? 'Creating…' : 'Create Category'}
          </button>
        </div>

        {message && (
          <span
            role="status"
            className={`inline-feedback ${message.isError ? 'inline-feedback--error' : ''}`}
          >
            {message.isError && <FontAwesomeIcon icon={faWarning} style={{ marginRight: '6px' }} />}
            {message.text}
          </span>
        )}
      </form>

      <div style={{ marginTop: '18px', paddingTop: '16px', borderTop: '1px solid var(--border)' }}>
        <span className="field-label">Filter by Category</span>
        <div className="tag-list">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className="tag tag--action"
              onClick={() => handleCategoryClick(cat.name)}
              title={`Filter products in ${cat.name}`}
            >
              <FontAwesomeIcon icon={faTag} style={{ fontSize: '0.72rem', opacity: 0.7 }} />
              <span>{cat.name}</span>
            </button>
          ))}
          {categories.length === 0 && (
            <small style={{ color: 'var(--fg-muted)', fontSize: '0.82rem' }}>No categories created yet.</small>
          )}
        </div>
      </div>
    </section>
  )
}
