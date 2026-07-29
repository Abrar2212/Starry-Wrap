import { useRef, useState } from 'react'
import { authFetch } from './api-client'
import { apiUrl } from '../../config'
import type { InventoryProduct } from './types'

type Props = { product: InventoryProduct | null; onImagesUpdated: () => void }

export function ProductOverview({ product, onImagesUpdated }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const [selectedImgIndex, setSelectedImgIndex] = useState(0)

  if (!product) {
    return (
      <section className="panel panel--product">
        <div className="panel__content">
          <p className="panel__eyebrow">Inventory</p>
          <h2>No products yet</h2>
          <p className="panel__description">Add your first product using the category &amp; item management panels.</p>
        </div>
      </section>
    )
  }

  const isLow = product.stock <= product.minimumStock
  const productId = product.id
  const mainImage = (selectedImgIndex === 0 && product.image_url) ? product.image_url : (product.images[selectedImgIndex] || product.image_url || product.images[0] || null)

  async function uploadPhotos(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    if (!files.length) return
    setMessage('Uploading photos…')
    const form = new FormData()
    files.slice(0, 5).forEach((file) => form.append('images', file))
    const response = await authFetch(`/api/inventory/products/${productId}/images`, { method: 'POST', body: form })
    const body = await response.json().catch(() => ({}))
    setMessage(response.ok ? `${files.length} photo${files.length === 1 ? '' : 's'} added.` : body.message ?? 'Photo upload failed.')
    event.target.value = ''
    if (response.ok) onImagesUpdated()
  }

  return (
    <section className="panel panel--product" aria-labelledby="product-title">
      <div className="panel__media">
        <div className="product-image">
          {mainImage ? (
            <img
              className="product-image__photo"
              src={apiUrl(mainImage)}
              alt={product.name}
              onLoad={(e) => {
                e.currentTarget.style.display = 'block'
              }}
              onError={(e) => {
                e.currentTarget.style.display = 'none'
              }}
            />
          ) : (
            <div style={{ display: 'grid', placeItems: 'center', height: '100%', color: '#7b5455', fontSize: '2rem' }}>
              ✦
            </div>
          )}
          <div className="product-image__glow" />
          <div className="product-image__badge">{isLow ? 'Restock soon' : 'In stock'}</div>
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
            <span>Stock Status</span>
            <strong className={product.stock <= 0 ? 'negative' : 'positive'}>
              {product.stock <= 0 ? 'Out of Stock' : 'In Stock'}
            </strong>
          </div>
        </div>

        <div className="product-photo-actions">
          <input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={uploadPhotos} />
          <button type="button" className="button-ghost" onClick={() => inputRef.current?.click()}>
            📷 Add photos
          </button>
          <span>{product.images.length} photo{product.images.length === 1 ? '' : 's'} saved</span>
          {message && <span role="status">{message}</span>}
        </div>

        {product.images.length > 0 && (
          <div className="product-gallery">
            {product.images.map((image, idx) => (
              <img
                key={image}
                src={apiUrl(image)}
                alt={`${product.name} thumbnail ${idx + 1}`}
                onClick={() => setSelectedImgIndex(idx)}
                onLoad={(e) => {
                  e.currentTarget.style.display = 'inline-block'
                }}
                onError={(e) => {
                  e.currentTarget.style.display = 'none'
                }}
                style={{
                  cursor: 'pointer',
                  border: idx === selectedImgIndex ? '2px solid #7b5455' : '2px solid transparent',
                  opacity: idx === selectedImgIndex ? 1 : 0.7,
                  transition: 'all 0.15s ease',
                }}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
