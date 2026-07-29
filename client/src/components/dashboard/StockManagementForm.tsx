import { useEffect, useState } from 'react'
import { authFetch } from './api-client'
import { CustomSelect } from './CustomSelect'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faBoxOpen, faArrowDown, faArrowUp, faClipboardList } from '@fortawesome/free-solid-svg-icons'
import type { InventoryProduct } from './types'

type Props = { products: InventoryProduct[]; selectedId: string; onComplete: () => void }

export function StockManagementForm({ products, selectedId, onComplete }: Props) {
  const [productId, setProductId] = useState(selectedId)
  const [type, setType] = useState<'IN' | 'OUT' | 'ADJUSTMENT'>('IN')
  const [quantity, setQuantity] = useState(1)
  const [note, setNote] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => setProductId(selectedId), [selectedId])

  const productOptions = [
    { label: 'Select a product', value: '' },
    ...products.map((p) => ({
      label: `${p.name} (${p.stock} in stock)`,
      value: p.id,
      icon: <FontAwesomeIcon icon={faBoxOpen} />,
    })),
  ]

  const typeOptions = [
    { label: 'Stock received (+)', value: 'IN', icon: <FontAwesomeIcon icon={faArrowDown} style={{ color: '#10b981' }} /> },
    { label: 'Stock sold / removed (-)', value: 'OUT', icon: <FontAwesomeIcon icon={faArrowUp} style={{ color: '#ef4444' }} /> },
    { label: 'Inventory audit count (+)', value: 'ADJUSTMENT', icon: <FontAwesomeIcon icon={faClipboardList} style={{ color: '#3b82f6' }} /> },
  ]

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!productId) {
      setMessage('Please select a product.')
      return
    }
    setMessage('')
    const response = await authFetch(`/api/inventory/products/${productId}/stock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, quantity, note }),
    })
    const body = await response.json()
    setMessage(response.ok ? 'Stock updated.' : body.message ?? 'Unable to update stock.')
    if (response.ok) {
      setNote('')
      onComplete()
    }
  }

  return (
    <section className="panel panel--form" aria-labelledby="stock-title">
      <h2 id="stock-title">Quick stock management</h2>

      <form className="stock-form" onSubmit={submit}>
        <div className="stock-form__grid">
          <div>
            <span style={{ fontSize: '0.86rem', color: '#4f453f', fontWeight: 500, display: 'block', marginBottom: '8px' }}>
              Product
            </span>
            <CustomSelect
              options={productOptions}
              value={productId}
              onChange={setProductId}
              placeholder="Choose product..."
            />
          </div>

          <div>
            <span style={{ fontSize: '0.86rem', color: '#4f453f', fontWeight: 500, display: 'block', marginBottom: '8px' }}>
              Adjustment type
            </span>
            <CustomSelect
              options={typeOptions}
              value={type}
              onChange={(val) => setType(val as any)}
            />
          </div>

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
          {message && <span role="status" style={{ fontWeight: 600, alignSelf: 'center' }}>{message}</span>}
        </div>
      </form>
    </section>
  )
}
