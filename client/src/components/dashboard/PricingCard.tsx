import { useEffect, useRef, useState } from 'react'
import { authFetch } from './api-client'
import { CustomSelect } from './CustomSelect'
import { ConfirmDialog } from './ConfirmDialog'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faMinus, faPlus, faTrash } from '@fortawesome/free-solid-svg-icons'
import type { InventoryProduct } from './types'

type PricingCardProps = {
  product: InventoryProduct | null
  products: InventoryProduct[]
  onSelectProduct: (id: string) => void
  onProductPatch: (productId: string, patch: Partial<InventoryProduct>) => void
  onProductRemoved: (productId: string) => () => void
  onShowToast?: (msg: string, type?: 'success' | 'error') => void
}

export function PricingCard({
  product,
  products,
  onSelectProduct,
  onProductPatch,
  onProductRemoved,
  onShowToast,
}: PricingCardProps) {
  const [quantity, setQuantity] = useState(1)
  const [deleting, setDeleting] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null)
  const stockRef = useRef<number>(product?.stock ?? 0)
  useEffect(() => {
    stockRef.current = product?.stock ?? 0
  }, [product?.id, product?.stock])

  if (!product) {
    return (
      <section className="panel panel--pricing" aria-labelledby="pricing-title">
        <div className="panel__title-row" style={{ marginBottom: 0 }}>
          <h2 id="pricing-title">Quick Actions</h2>
        </div>
        <p className="panel__description">Select or create a product to adjust stock.</p>
      </section>
    )
  }

  const isTemp = product.id.startsWith('temp-')
  const priceNum = Number(product.price) || 0
  const stockVal = priceNum * product.stock
  const isLow = product.stock <= product.minimumStock

  async function handleStockChange(type: 'IN' | 'OUT') {
    if (!product || isTemp || quantity <= 0) return

    const productId = product.id
    const delta = type === 'OUT' ? -quantity : quantity
    const previousStock = stockRef.current
    if (previousStock + delta < 0) {
      setMessage({ text: 'Cannot deduct more than available stock.', isError: true })
      return
    }

    // 0ms Instant Optimistic Stock Update!
    const optimisticStock = previousStock + delta
    stockRef.current = optimisticStock
    onProductPatch(productId, { stock: optimisticStock })
    setMessage({ text: `Stock ${type === 'IN' ? '+' : '−'}${quantity} → ${optimisticStock} units.`, isError: false })

    try {
      const response = await authFetch(`/api/inventory/products/${productId}/stock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, quantity, note: `Quick ${type} adjustment` }),
      })
      const data = await response.json().catch(() => ({}))

      if (response.ok && typeof data.stock === 'number') {
        onProductPatch(productId, { stock: data.stock })
      } else if (!response.ok) {
        onProductPatch(productId, { stock: previousStock })
        setMessage({ text: data.message || 'Failed to update stock', isError: true })
      }
    } catch {
      onProductPatch(productId, { stock: previousStock })
      setMessage({ text: 'Network error — stock reverted.', isError: true })
    }
  }

  async function executeDeleteProduct() {
    if (!product || isTemp) return
    setConfirmOpen(false)

    const targetId = product.id
    const targetName = product.name
    setDeleting(true)

    // 0ms Optimistic Removal
    const rollback = onProductRemoved(targetId)
    if (onShowToast) onShowToast(`"${targetName}" deleted.`, 'success')

    try {
      const response = await authFetch(`/api/inventory/products/${targetId}`, { method: 'DELETE' })
      if (!response.ok && response.status !== 204) {
        rollback()
        const data = await response.json().catch(() => ({}))
        if (onShowToast) onShowToast(data.message || 'Failed to delete product', 'error')
      }
    } catch {
      rollback()
      if (onShowToast) onShowToast('Network error — delete reverted.', 'error')
    } finally {
      setDeleting(false)
    }
  }

  const productOptions = products.map((p) => ({
    label: `${p.name} (${p.stock})`,
    value: p.id,
  }))

  return (
    <section className="panel panel--pricing" aria-labelledby="pricing-title">
      <div className="panel__title-row" style={{ marginBottom: 0 }}>
        <h2 id="pricing-title">Quick Actions</h2>
        <span className={`status-badge ${isLow ? 'status-badge--crimson' : ''}`}>
          <span className="status-dot-mono" aria-hidden="true" />
          {isLow ? 'Restock' : 'Healthy'}
        </span>
      </div>

      <div>
        <span className="field-label">Active Item</span>
        <CustomSelect
          options={productOptions}
          value={product.id}
          onChange={onSelectProduct}
        />
      </div>

      <div className="pricing-summary">
        <div>
          <span>Retail Price</span>
          <strong>৳{priceNum.toFixed(2)}</strong>
        </div>
        <div>
          <span>Inventory Value</span>
          <strong>৳{stockVal.toFixed(2)}</strong>
        </div>
        <div>
          <span>Minimum Threshold</span>
          <strong>{product.minimumStock} units</strong>
        </div>
      </div>

      <div className="stock-form">
        <div>
          <span className="field-label">Adjust Stock Quantity</span>
          <div className="quick-adjust-row">
            <input
              type="number"
              min={1}
              className="quick-adjust-input"
              value={quantity}
              aria-label="Adjustment quantity"
              onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
            />
            <button
              type="button"
              className="button-primary"
              disabled={isTemp}
              onClick={() => void handleStockChange('IN')}
              style={{ flex: 1 }}
            >
              <FontAwesomeIcon icon={faPlus} aria-hidden="true" />
              <span>Add</span>
            </button>
            <button
              type="button"
              className="button-secondary"
              disabled={isTemp || product.stock <= 0}
              onClick={() => void handleStockChange('OUT')}
              style={{ flex: 1 }}
            >
              <FontAwesomeIcon icon={faMinus} aria-hidden="true" />
              <span>Deduct</span>
            </button>
          </div>
        </div>
      </div>

      {message && (
        <span
          role="status"
          className={`inline-feedback ${message.isError ? 'inline-feedback--error' : ''}`}
        >
          {message.text}
        </span>
      )}

      <div className="pricing-card-footer">
        <button
          type="button"
          className="button-danger button-sm"
          disabled={deleting || isTemp}
          onClick={() => setConfirmOpen(true)}
        >
          <FontAwesomeIcon icon={faTrash} aria-hidden="true" />
          <span>Delete Item</span>
        </button>
        <span className="sku-code">
          {isTemp ? 'SYNCING…' : `ID #${product.id.slice(0, 8)}`}
        </span>
      </div>

      <ConfirmDialog
        isOpen={confirmOpen}
        title="Delete Product"
        description={`Are you sure you want to permanently delete "${product.name}"? This action cannot be undone.`}
        confirmLabel="Delete Product"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void executeDeleteProduct()}
      />
    </section>
  )
}
