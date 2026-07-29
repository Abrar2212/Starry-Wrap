import { useEffect, useMemo, useState } from 'react'
import { authFetch } from './api-client'
import { EditProductModal } from './EditProductModal'
import type { Category, InventoryProduct } from './types'

type Props = {
  products: InventoryProduct[]
  categories: Category[]
  onSelect: (id: string) => void
  selectedCategory?: string
  onCategoryChange?: (category: string) => void
  onInventoryUpdated?: () => void
  onShowToast?: (msg: string, type?: 'success' | 'error') => void
}

export function AllProductsTable({
  products,
  categories,
  onSelect,
  selectedCategory = '',
  onCategoryChange,
  onInventoryUpdated,
  onShowToast,
}: Props) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState(selectedCategory)
  const [editingProduct, setEditingProduct] = useState<InventoryProduct | null>(null)
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  useEffect(() => {
    setCategory(selectedCategory)
  }, [selectedCategory])

  const handleCategoryChange = (newCat: string) => {
    setCategory(newCat)
    if (onCategoryChange) onCategoryChange(newCat)
  }

  const visibleProducts = useMemo(
    () =>
      products.filter(
        (product) =>
          product.name.toLowerCase().includes(query.toLowerCase()) && (!category || product.categoryName === category)
      ),
    [products, query, category]
  )

  const handleQuickStatusChange = async (product: InventoryProduct, newStatus: 'STOCK' | 'STOCK_OUT' | 'RESTOCK') => {
    setUpdatingId(product.id)
    try {
      const response = await authFetch(`/api/inventory/products/${product.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stockStatus: newStatus }),
      })
      if (response.ok) {
        const label = newStatus === 'STOCK' ? 'In stock' : newStatus === 'RESTOCK' ? 'Restock needed' : 'Stock out'
        if (onShowToast) onShowToast(`Status for "${product.name}" changed to ${label}!`, 'success')
        if (onInventoryUpdated) onInventoryUpdated()
      } else {
        const body = await response.json().catch(() => ({}))
        if (onShowToast) onShowToast(body.message || 'Failed to update status', 'error')
      }
    } catch {
      if (onShowToast) onShowToast('Network error while updating status', 'error')
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <section className="panel panel--table" id="inventory" aria-labelledby="products-title">
      <div className="panel__title-row">
        <h2 id="products-title">All products</h2>
        <span>{visibleProducts.length} shown</span>
      </div>

      <div className="product-filters">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Filter by product name..."
        />
        <select value={category} onChange={(event) => handleCategoryChange(event.target.value)}>
          <option value="">All categories</option>
          {categories.map((item) => (
            <option key={item.id} value={item.name}>
              {item.name}
            </option>
          ))}
        </select>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Photo</th>
              <th>Product</th>
              <th>Category</th>
              <th>Price</th>
              <th>In stock</th>
              <th>Editable Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {visibleProducts.map((product) => {
              const currentStatus =
                product.stock <= 0 ? 'STOCK_OUT' : product.stock <= product.minimumStock ? 'RESTOCK' : 'STOCK'

              return (
                <tr key={product.id} className="product-row">
                  <td onClick={() => onSelect(product.id)} style={{ cursor: 'pointer' }}>
                    {product.images[0] ? (
                      <div className="product-photo-cell">
                        <img className="product-thumb" src={product.images[0]} alt={`${product.name} thumbnail`} />
                        <small>
                          {product.images.length} photo{product.images.length === 1 ? '' : 's'}
                        </small>
                      </div>
                    ) : (
                      <span className="product-thumb product-thumb--empty">✦</span>
                    )}
                  </td>
                  <td onClick={() => onSelect(product.id)} style={{ cursor: 'pointer' }}>
                    <strong>{product.name}</strong>
                    <br />
                    <small>{product.description || 'No description'}</small>
                  </td>
                  <td onClick={() => onSelect(product.id)} style={{ cursor: 'pointer' }}>
                    {product.categoryName ?? 'Uncategorized'}
                  </td>
                  <td onClick={() => onSelect(product.id)} style={{ cursor: 'pointer' }}>
                    ৳{Number(product.price).toFixed(2)}
                  </td>
                  <td onClick={() => onSelect(product.id)} style={{ cursor: 'pointer' }}>
                    <strong>{product.stock}</strong>
                  </td>
                  <td>
                    <select
                      value={currentStatus}
                      disabled={updatingId === product.id}
                      onChange={(e) =>
                        handleQuickStatusChange(product, e.target.value as 'STOCK' | 'STOCK_OUT' | 'RESTOCK')
                      }
                      style={{
                        padding: '4px 8px',
                        borderRadius: '8px',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        border: '1px solid rgba(129, 117, 110, 0.25)',
                        background:
                          currentStatus === 'RESTOCK'
                            ? '#fef2f2'
                            : currentStatus === 'STOCK_OUT'
                            ? '#fff1f2'
                            : '#f0fdf4',
                        color:
                          currentStatus === 'RESTOCK'
                            ? '#991b1b'
                            : currentStatus === 'STOCK_OUT'
                            ? '#9f1239'
                            : '#166534',
                        cursor: 'pointer',
                      }}
                    >
                      <option value="STOCK">🟢 In Stock</option>
                      <option value="RESTOCK">🟠 Restock Needed</option>
                      <option value="STOCK_OUT">🔴 Stock Out</option>
                    </select>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      type="button"
                      className="button-secondary"
                      onClick={() => setEditingProduct(product)}
                      style={{ padding: '6px 12px', fontSize: '0.8rem', borderRadius: '8px' }}
                    >
                      ✏️ Edit
                    </button>
                  </td>
                </tr>
              )
            })}
            {visibleProducts.length === 0 && (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: '24px', color: '#81756e' }}>
                  No products match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <EditProductModal
        product={editingProduct}
        categories={categories}
        isOpen={Boolean(editingProduct)}
        onClose={() => setEditingProduct(null)}
        onProductUpdated={() => {
          if (onInventoryUpdated) onInventoryUpdated()
        }}
        onShowToast={onShowToast}
      />
    </section>
  )
}
