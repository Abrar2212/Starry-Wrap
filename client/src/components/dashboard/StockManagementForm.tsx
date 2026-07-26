import { useEffect, useState } from 'react'
import type { InventoryProduct } from './types'

type Props = { products: InventoryProduct[]; selectedId: string; onComplete: () => void }
export function StockManagementForm({ products, selectedId, onComplete }: Props) {
  const [productId, setProductId] = useState(selectedId)
  const [type, setType] = useState<'IN' | 'OUT' | 'ADJUSTMENT'>('IN')
  const [quantity, setQuantity] = useState(1)
  const [note, setNote] = useState('')
  const [message, setMessage] = useState('')
  useEffect(() => setProductId(selectedId), [selectedId])
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setMessage('')
    const response = await fetch(`/api/inventory/products/${productId}/stock`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type, quantity, note }) })
    const body = await response.json()
    setMessage(response.ok ? 'Stock updated.' : body.message ?? 'Unable to update stock.')
    if (response.ok) { setNote(''); onComplete() }
  }
  return (
    <section className="panel panel--form" aria-labelledby="stock-title">
      <h2 id="stock-title">Quick stock management</h2>

      <form className="stock-form" onSubmit={submit}>
        <div className="stock-form__grid">
          <label>
            <span>Product</span>
            <select value={productId} onChange={(event) => setProductId(event.target.value)} required>
              <option value="">Select a product</option>
              {products.map((product) => <option key={product.id} value={product.id}>{product.name} ({product.stock})</option>)}
            </select>
          </label>
          <label>
            <span>Adjustment type</span>
            <select value={type} onChange={(event) => setType(event.target.value as typeof type)}>
              <option value="IN">Stock received (+)</option>
              <option value="OUT">Stock sold / removed (-)</option>
              <option value="ADJUSTMENT">Inventory count (+)</option>
            </select>
          </label>

          <label>
            <span>Quantity</span>
            <input type="number" value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} min={1} required />
          </label>
        </div>

        <label>
          <span>Internal notes</span>
          <textarea rows={4} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Reason for stock change..." />
        </label>

        <div className="stock-form__actions">
          <button type="submit" className="button-primary">
            Commit changes
          </button>
          {message && <span role="status">{message}</span>}
        </div>
      </form>
    </section>
  )
}
