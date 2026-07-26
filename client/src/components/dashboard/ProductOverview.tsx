import { useRef, useState } from 'react'
import type { InventoryProduct } from './types'

type Props = { product: InventoryProduct | null; onImagesUpdated: () => void }
export function ProductOverview({ product, onImagesUpdated }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  if (!product) {
    return <section className="panel panel--product"><div className="panel__content"><p className="panel__eyebrow">Inventory</p><h2>No products yet</h2><p className="panel__description">Add your first toy keyring or ornament using the form alongside this panel.</p></div></section>
  }
  const isLow = product.stock <= product.minimumStock
  const productId = product.id
  async function uploadPhotos(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    if (!files.length) return
    setMessage('Uploading photos…')
    const form = new FormData()
    files.slice(0, 5).forEach((file) => form.append('images', file))
    const response = await fetch(`/api/inventory/products/${productId}/images`, { method: 'POST', body: form })
    const body = await response.json().catch(() => ({}))
    setMessage(response.ok ? `${files.length} photo${files.length === 1 ? '' : 's'} added.` : body.message ?? 'Photo upload failed.')
    event.target.value = ''
    if (response.ok) onImagesUpdated()
  }
  return (
    <section className="panel panel--product" aria-labelledby="product-title">
      <div className="panel__media">
        <div className="product-image" aria-hidden="true">
          {product.images[0] && <img className="product-image__photo" src={product.images[0]} alt="" />}
          <div className="product-image__glow" />
          <div className="product-image__badge">{isLow ? 'Restock soon' : 'In stock'}</div>
          <div className="product-image__chair" />
        </div>
      </div>

      <div className="panel__content">
        <div>
          <p className="panel__eyebrow">Inventory / {product.categoryName ?? 'Uncategorized'}</p>
          <h2 id="product-title">{product.name}</h2>
          <p className="panel__description">
            {product.description || 'No description yet.'}
          </p>
        </div>

        <div className="panel__stats">
          <div>
            <span>Current stock</span>
            <strong>{product.stock} units</strong>
          </div>
          <div>
            <span>Restock level</span>
            <strong>{product.minimumStock} units</strong>
          </div>
        </div>
        <div className="product-photo-actions">
          <input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={uploadPhotos} />
          <button type="button" className="button-ghost" onClick={() => inputRef.current?.click()}>Add photos</button>
          <span>{product.images.length} saved</span>
          {message && <span role="status">{message}</span>}
        </div>
        {product.images.length > 1 && <div className="product-gallery">{product.images.slice(1).map((image) => <img key={image} src={image} alt={`${product.name} product view`} />)}</div>}
      </div>
    </section>
  )
}
