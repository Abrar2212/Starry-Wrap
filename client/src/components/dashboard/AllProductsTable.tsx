import { useEffect, useMemo, useState } from 'react'
import { authFetch } from './api-client'
import { apiUrl } from '../../config'
import { EditProductModal } from './EditProductModal'
import { CustomSelect } from './CustomSelect'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPen, faTrash, faTag, faCircle } from '@fortawesome/free-solid-svg-icons'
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
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 10

  useEffect(() => {
    setCategory(selectedCategory)
  }, [selectedCategory])

  const handleCategoryChange = (newCat: string) => {
    setCategory(newCat)
    setCurrentPage(1)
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

  useEffect(() => {
    setCurrentPage(1)
  }, [query, category])

  const totalPages = Math.max(1, Math.ceil(visibleProducts.length / itemsPerPage))

  const paginatedProducts = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage
    return visibleProducts.slice(start, start + itemsPerPage)
  }, [visibleProducts, currentPage, itemsPerPage])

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

  const handleDeleteProduct = async (product: InventoryProduct) => {
    if (!window.confirm(`Are you sure you want to delete "${product.name}"?`)) return
    
    setUpdatingId(product.id)
    try {
      const response = await authFetch(`/api/inventory/products/${product.id}`, { method: 'DELETE' })
      if (response.ok || response.status === 204) {
        if (onShowToast) onShowToast(`Product deleted successfully!`, 'success')
        if (onInventoryUpdated) onInventoryUpdated()
      } else {
        const data = await response.json().catch(() => ({}))
        if (onShowToast) onShowToast(data.message || 'Failed to delete product', 'error')
      }
    } catch {
      if (onShowToast) onShowToast('Error deleting product', 'error')
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <section className="panel panel--table" id="inventory" aria-labelledby="products-title">
      <div className="panel__title-row">
        <h2 id="products-title">All products</h2>
        <span>
          Page {currentPage} of {totalPages} ({visibleProducts.length} total)
        </span>
      </div>

      <div className="product-filters" style={{ display: 'grid', gridTemplateColumns: '1fr 220px', gap: '12px', alignItems: 'center' }}>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Filter by product name..."
        />
        <CustomSelect
          options={[
            { label: 'All categories', value: '' },
            ...categories.map((c) => ({ label: c.name, value: c.name, icon: <FontAwesomeIcon icon={faTag} /> }))
          ]}
          value={category}
          onChange={handleCategoryChange}
          placeholder="All categories"
          style={{ minWidth: '220px' }}
        />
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
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {paginatedProducts.map((product) => {
              const currentStatus =
                product.stock <= 0 ? 'STOCK_OUT' : product.stock <= product.minimumStock ? 'RESTOCK' : 'STOCK'
              const thumbUrl = product.image_url || product.images[0]

              return (
                <tr key={product.id} className="product-row">
                  <td onClick={() => onSelect(product.id)} style={{ cursor: 'pointer' }}>
                    {thumbUrl ? (
                      <div className="product-photo-cell">
                        <img
                          className="product-thumb"
                          src={apiUrl(thumbUrl)}
                          alt={`${product.name} thumbnail`}
                          onError={(e) => {
                            e.currentTarget.style.display = 'none'
                          }}
                        />
                        <small>
                          {product.images.length || 1} photo{product.images.length === 1 ? '' : 's'}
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
                    <CustomSelect
                      options={[
                        { label: 'In Stock', value: 'STOCK', icon: <FontAwesomeIcon icon={faCircle} style={{ color: '#10b981' }} /> },
                        { label: 'Restock Needed', value: 'RESTOCK', icon: <FontAwesomeIcon icon={faCircle} style={{ color: '#f59e0b' }} /> },
                        { label: 'Stock Out', value: 'STOCK_OUT', icon: <FontAwesomeIcon icon={faCircle} style={{ color: '#ef4444' }} /> },
                      ]}
                      value={currentStatus}
                      onChange={(val) => handleQuickStatusChange(product, val as 'STOCK' | 'STOCK_OUT' | 'RESTOCK')}
                      disabled={updatingId === product.id}
                      direction="up"
                      style={{ minWidth: '160px' }}
                    />
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="button-secondary"
                        onClick={() => setEditingProduct(product)}
                        style={{ padding: '6px 12px', fontSize: '0.8rem', borderRadius: '8px' }}
                      >
                        <FontAwesomeIcon icon={faPen} style={{ marginRight: '6px' }} /> Edit
                      </button>
                      <button
                        type="button"
                        disabled={updatingId === product.id}
                        onClick={() => handleDeleteProduct(product)}
                        style={{ 
                          padding: '6px 12px', 
                          fontSize: '0.8rem', 
                          borderRadius: '8px', 
                          color: '#fff', 
                          background: '#dc2626',
                          border: 'none',
                          cursor: updatingId === product.id ? 'not-allowed' : 'pointer',
                          fontWeight: 600,
                          opacity: updatingId === product.id ? 0.6 : 1
                        }}
                      >
                        <FontAwesomeIcon icon={faTrash} style={{ marginRight: '6px' }} /> Delete
                      </button>
                    </div>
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

      {visibleProducts.length > 0 && (
        <div
          className="pagination-bar"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: '16px',
            flexWrap: 'wrap',
            gap: '12px',
            paddingTop: '12px',
            borderTop: '1px solid rgba(129, 117, 110, 0.15)',
          }}
        >
          <small style={{ color: '#4f453f', fontWeight: 500 }}>
            Showing {Math.min((currentPage - 1) * itemsPerPage + 1, visibleProducts.length)}–
            {Math.min(currentPage * itemsPerPage, visibleProducts.length)} of {visibleProducts.length} items
          </small>
          <div className="pagination-controls" style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
            <button
              type="button"
              className="button-secondary"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              style={{ padding: '6px 12px', fontSize: '0.82rem', borderRadius: '8px', cursor: currentPage === 1 ? 'not-allowed' : 'pointer', opacity: currentPage === 1 ? 0.6 : 1 }}
            >
              ← Previous
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
              <button
                key={pageNum}
                type="button"
                className={pageNum === currentPage ? 'button-primary' : 'button-secondary'}
                onClick={() => setCurrentPage(pageNum)}
                style={{ padding: '6px 12px', fontSize: '0.82rem', borderRadius: '8px', cursor: 'pointer' }}
              >
                {pageNum}
              </button>
            ))}
            <button
              type="button"
              className="button-secondary"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              style={{ padding: '6px 12px', fontSize: '0.82rem', borderRadius: '8px', cursor: currentPage === totalPages ? 'not-allowed' : 'pointer', opacity: currentPage === totalPages ? 0.6 : 1 }}
            >
              Next →
            </button>
          </div>
        </div>
      )}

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
