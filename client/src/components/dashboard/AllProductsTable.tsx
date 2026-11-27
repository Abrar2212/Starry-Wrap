import { useMemo, useState } from 'react'
import { authFetch } from './api-client'
import { apiUrl } from '../../config'
import { EditProductModal } from './EditProductModal'
import { ConfirmDialog } from './ConfirmDialog'
import { CustomSelect } from './CustomSelect'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faBoxOpen, faCircle, faPen, faSearch, faTag, faTrash } from '@fortawesome/free-solid-svg-icons'
import type { Category, InventoryProduct } from './types'

type Props = {
  products: InventoryProduct[]
  categories: Category[]
  onSelect: (id: string) => void
  selectedCategory?: string
  onCategoryChange?: (category: string) => void
  onProductPatch: (productId: string, patch: Partial<InventoryProduct>) => void
  onProductRemoved: (productId: string) => () => void
  onInventoryUpdated?: () => void
  onShowToast?: (msg: string, type?: 'success' | 'error') => void
}

export function AllProductsTable({
  products,
  categories,
  onSelect,
  selectedCategory = '',
  onCategoryChange,
  onProductPatch,
  onProductRemoved,
  onInventoryUpdated,
  onShowToast,
}: Props) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState(selectedCategory)
  const [prevSelectedCategory, setPrevSelectedCategory] = useState(selectedCategory)
  const [editingProduct, setEditingProduct] = useState<InventoryProduct | null>(null)
  const [confirmDeleteProduct, setConfirmDeleteProduct] = useState<InventoryProduct | null>(null)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 10

  if (selectedCategory !== prevSelectedCategory) {
    setPrevSelectedCategory(selectedCategory)
    setCategory(selectedCategory)
    setCurrentPage(1)
  }

  const handleCategoryChange = (newCat: string) => {
    setCategory(newCat)
    setCurrentPage(1)
    if (onCategoryChange) onCategoryChange(newCat)
  }

  const visibleProducts = useMemo(
    () =>
      products.filter(
        (product) =>
          product.name.toLowerCase().includes(query.toLowerCase()) &&
          (!category || product.categoryName === category)
      ),
    [products, query, category]
  )

  const totalPages = Math.max(1, Math.ceil(visibleProducts.length / itemsPerPage))
  const safePage = Math.min(currentPage, totalPages)

  const paginatedProducts = useMemo(() => {
    const start = (safePage - 1) * itemsPerPage
    return visibleProducts.slice(start, start + itemsPerPage)
  }, [visibleProducts, safePage, itemsPerPage])

  const handleQuickStatusChange = async (product: InventoryProduct, newStatus: 'STOCK' | 'STOCK_OUT' | 'RESTOCK') => {
    const prevStock = product.stock
    const prevMin = product.minimumStock

    let nextStock = prevStock
    let nextMin: number
    if (newStatus === 'STOCK_OUT') {
      nextStock = 0
      nextMin = 5
    } else if (newStatus === 'RESTOCK') {
      nextMin = Math.max(prevStock, 5)
    } else {
      if (prevStock <= 0) nextStock = 10
      nextMin = Math.max(0, nextStock - 1)
    }

    // 0ms Optimistic Status Patch
    onProductPatch(product.id, { stock: nextStock, minimumStock: nextMin })
    const label = newStatus === 'STOCK' ? 'In stock' : newStatus === 'RESTOCK' ? 'Restock needed' : 'Stock out'
    if (onShowToast) onShowToast(`"${product.name}" set to ${label}.`, 'success')

    setUpdatingId(product.id)
    try {
      const response = await authFetch(`/api/inventory/products/${product.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stockStatus: newStatus }),
      })
      if (response.ok) {
        const body = await response.json().catch(() => ({}))
        if (typeof body.stock === 'number') {
          onProductPatch(product.id, { stock: body.stock, minimumStock: body.minimumStock ?? nextMin })
        }
      } else {
        onProductPatch(product.id, { stock: prevStock, minimumStock: prevMin })
        const body = await response.json().catch(() => ({}))
        if (onShowToast) onShowToast(body.message || 'Failed to update status', 'error')
      }
    } catch {
      onProductPatch(product.id, { stock: prevStock, minimumStock: prevMin })
      if (onShowToast) onShowToast('Network error — status reverted.', 'error')
    } finally {
      setUpdatingId(null)
    }
  }

  const executeDeleteProduct = async (product: InventoryProduct) => {
    setConfirmDeleteProduct(null)

    // 0ms Live Optimistic Row Removal!
    const rollback = onProductRemoved(product.id)
    if (onShowToast) onShowToast(`"${product.name}" deleted.`, 'success')

    try {
      const response = await authFetch(`/api/inventory/products/${product.id}`, { method: 'DELETE' })
      if (!response.ok && response.status !== 204) {
        rollback()
        const data = await response.json().catch(() => ({}))
        if (onShowToast) onShowToast(data.message || 'Failed to delete product', 'error')
      }
    } catch {
      rollback()
      if (onShowToast) onShowToast('Network error — delete reverted.', 'error')
    }
  }

  return (
    <section className="panel panel--table" id="inventory" aria-labelledby="products-title">
      <div className="panel__title-row" style={{ marginBottom: '4px' }}>
        <div>
          <p className="panel__eyebrow">Product Catalog</p>
          <h2 id="products-title">All Products</h2>
        </div>
        <span className="panel__meta-count">
          Page {safePage} / {totalPages} · {visibleProducts.length} items
        </span>
      </div>

      <div className="product-filters">
        <div className="search-input-wrap">
          <FontAwesomeIcon icon={faSearch} className="search-input-wrap__icon" aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setCurrentPage(1)
            }}
            placeholder="Search products by name…"
            aria-label="Search products by name"
          />
        </div>
        <CustomSelect
          options={[
            { label: 'All categories', value: '' },
            ...categories.map((c) => ({ label: c.name, value: c.name, icon: <FontAwesomeIcon icon={faTag} /> }))
          ]}
          value={category}
          onChange={handleCategoryChange}
          placeholder="All categories"
        />
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Media</th>
              <th>Item</th>
              <th>Category</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {paginatedProducts.map((product) => {
              const currentStatus =
                product.stock <= 0 ? 'STOCK_OUT' : product.stock <= product.minimumStock ? 'RESTOCK' : 'STOCK'
              const thumbUrl = product.image_url || product.images[0]
              const isTemp = product.id.startsWith('temp-')

              return (
                <tr key={product.id} className="product-row">
                  <td onClick={() => !isTemp && onSelect(product.id)} style={{ cursor: isTemp ? 'default' : 'pointer' }}>
                    {thumbUrl ? (
                      <div className="product-photo-cell">
                        <img
                          className="product-thumb"
                          src={apiUrl(thumbUrl)}
                          alt={product.name}
                          onError={(e) => {
                            e.currentTarget.style.display = 'none'
                          }}
                        />
                        <small>{product.images.length || 1}</small>
                      </div>
                    ) : (
                      <span className="product-thumb product-thumb--empty">
                        <FontAwesomeIcon icon={faBoxOpen} aria-hidden="true" />
                      </span>
                    )}
                  </td>
                  <td onClick={() => !isTemp && onSelect(product.id)} style={{ cursor: isTemp ? 'default' : 'pointer' }}>
                    <span className="table-product-name">{product.name}</span>
                    <span className="table-product-desc">{product.description || '—'}</span>
                  </td>
                  <td onClick={() => !isTemp && onSelect(product.id)} style={{ cursor: isTemp ? 'default' : 'pointer' }}>
                    <span className="tag">{product.categoryName ?? 'Uncategorized'}</span>
                  </td>
                  <td className="mono-cell" onClick={() => !isTemp && onSelect(product.id)} style={{ cursor: isTemp ? 'default' : 'pointer' }}>
                    ৳{Number(product.price).toFixed(2)}
                  </td>
                  <td className="mono-cell" onClick={() => !isTemp && onSelect(product.id)} style={{ cursor: isTemp ? 'default' : 'pointer' }}>
                    <strong>{product.stock}</strong>
                  </td>
                  <td>
                    <CustomSelect
                      options={[
                        { label: 'In Stock', value: 'STOCK', icon: <FontAwesomeIcon icon={faCircle} style={{ fontSize: '0.5rem' }} /> },
                        { label: 'Restock', value: 'RESTOCK', icon: <FontAwesomeIcon icon={faCircle} style={{ fontSize: '0.5rem', color: 'var(--crimson)', opacity: 0.7 }} /> },
                        { label: 'Stock Out', value: 'STOCK_OUT', icon: <FontAwesomeIcon icon={faCircle} style={{ fontSize: '0.5rem', color: 'var(--crimson)' }} /> },
                      ]}
                      value={currentStatus}
                      onChange={(val) => void handleQuickStatusChange(product, val as 'STOCK' | 'STOCK_OUT' | 'RESTOCK')}
                      disabled={isTemp || updatingId === product.id}
                      direction="up"
                      style={{ minWidth: '150px' }}
                    />
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div className="table-actions-cell">
                      <button
                        type="button"
                        className="button-secondary button-sm"
                        disabled={isTemp}
                        onClick={() => setEditingProduct(product)}
                      >
                        <FontAwesomeIcon icon={faPen} aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        className="button-danger button-sm"
                        disabled={isTemp || updatingId === product.id}
                        onClick={() => setConfirmDeleteProduct(product)}
                      >
                        <FontAwesomeIcon icon={faTrash} aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
            {visibleProducts.length === 0 && (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: '32px', color: 'var(--fg-muted)' }}>
                  No products match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {visibleProducts.length > 0 && (
        <div className="pagination-bar">
          <small>
            Showing {Math.min((safePage - 1) * itemsPerPage + 1, visibleProducts.length)}–
            {Math.min(safePage * itemsPerPage, visibleProducts.length)} of {visibleProducts.length}
          </small>
          <div className="pagination-controls">
            <button
              type="button"
              className="button-secondary button-sm"
              disabled={safePage === 1}
              onClick={() => setCurrentPage(Math.max(1, safePage - 1))}
            >
              Previous
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
              <button
                key={pageNum}
                type="button"
                className={`${pageNum === safePage ? 'button-primary' : 'button-secondary'} button-sm`}
                onClick={() => setCurrentPage(pageNum)}
              >
                {pageNum}
              </button>
            ))}
            <button
              type="button"
              className="button-secondary button-sm"
              disabled={safePage === totalPages}
              onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))}
            >
              Next
            </button>
          </div>
        </div>
      )}

      <EditProductModal
        product={editingProduct}
        categories={categories}
        isOpen={Boolean(editingProduct)}
        onClose={() => setEditingProduct(null)}
        onProductPatch={onProductPatch}
        onProductUpdated={() => {
          if (onInventoryUpdated) onInventoryUpdated()
        }}
        onShowToast={onShowToast}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmDeleteProduct)}
        title="Delete Product"
        description={`Are you sure you want to permanently delete "${confirmDeleteProduct?.name ?? ''}" from your catalog? This action cannot be undone.`}
        confirmLabel="Delete Product"
        onCancel={() => setConfirmDeleteProduct(null)}
        onConfirm={() => {
          if (confirmDeleteProduct) void executeDeleteProduct(confirmDeleteProduct)
        }}
      />
    </section>
  )
}
