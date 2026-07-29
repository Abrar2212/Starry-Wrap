import { useEffect, useRef, useState } from 'react'
import { authFetch } from './api-client'
import { apiUrl } from '../../config'
import type { InventoryProduct } from './types'

type Props = { product: InventoryProduct | null; onImagesUpdated: () => void }

export function ProductOverview({ product, onImagesUpdated }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const [selectedImgIndex, setSelectedImgIndex] = useState(0)
  const [imageList, setImageList] = useState<string[]>(product?.images ?? [])

  useEffect(() => {
    setImageList(product?.images ?? [])
  }, [product?.id, product?.images])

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
  const displayImages = imageList.length > 0 ? imageList : (product.images.length > 0 ? product.images : (product.image_url ? [product.image_url] : []))
  const mainImage = (selectedImgIndex === 0 && product.image_url)
    ? product.image_url
    : (displayImages[selectedImgIndex] || product.image_url || displayImages[0] || null)

  async function uploadPhotos(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    if (!files.length) return
    setMessage('Uploading photos…')
    const form = new FormData()
    files.slice(0, 10).forEach((file) => form.append('images', file))
    const response = await authFetch(`/api/inventory/products/${productId}/images`, { method: 'POST', body: form })
    const body = await response.json().catch(() => ({}))
    setMessage(response.ok ? `${files.length} photo${files.length === 1 ? '' : 's'} added.` : body.message ?? 'Photo upload failed.')
    event.target.value = ''
    if (response.ok) {
      if (Array.isArray(body.images) && body.images.length > 0) {
        setImageList((prev) => Array.from(new Set([...prev, ...body.images])))
      }
      onImagesUpdated()
    }
  }

  async function deletePhoto(imageUrl: string, event: React.MouseEvent) {
    event.stopPropagation()
    if (!window.confirm('Delete this photo?')) return
    setMessage('Deleting photo…')
    // Optimistic UI delete
    setImageList((prev) => prev.filter((img) => img !== imageUrl))
    if (selectedImgIndex > 0) setSelectedImgIndex(0)

    const response = await authFetch(`/api/inventory/products/${productId}/images`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageUrl }),
    })
    if (response.ok) {
      setMessage('Photo deleted.')
      onImagesUpdated()
    } else {
      const body = await response.json().catch(() => ({}))
      setMessage(body.message || 'Failed to delete photo.')
      // Rollback on failure
      setImageList(product?.images ?? [])
    }
  }

  return (
    <section className="panel panel--product" aria-labelledby="product-title">
      <div className="panel__media">
        <div className="product-image" style={{ background: '#fff8f5', border: '1px solid rgba(129, 117, 110, 0.18)' }}>
          {mainImage ? (
            <img
              className="product-image__photo"
              src={apiUrl(mainImage)}
              alt={product.name}
              style={{ objectFit: 'cover', padding: 0 }}
              onLoad={(e) => {
                e.currentTarget.style.display = 'block'
              }}
              onError={(e) => {
                e.currentTarget.style.display = 'none'
              }}
            />
          ) : (
            <div style={{ display: 'grid', placeItems: 'center', height: '100%', color: '#7b5455', fontSize: '2.5rem' }}>
              ✦
            </div>
          )}
          <div className="product-image__badge" style={{ zIndex: 10 }}>{isLow ? 'Restock soon' : 'In stock'}</div>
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
          <input ref={inputRef} type="file" accept="image/*,.heic,.heif,.avif,.webp,.png,.jpg,.jpeg,.gif,.svg,.bmp,.tiff" multiple hidden onChange={uploadPhotos} />
          <button type="button" className="button-ghost" onClick={() => inputRef.current?.click()}>
            📷 Add photos (up to 10)
          </button>
          <span>{displayImages.length}/10 photos saved</span>
          {message && <span role="status">{message}</span>}
        </div>

        {displayImages.length > 0 && (
          <div className="product-gallery">
            {displayImages.map((image, idx) => (
              <div
                key={image}
                className={`gallery-thumb-item ${idx === selectedImgIndex ? 'gallery-thumb-item--selected' : ''}`}
                onClick={() => setSelectedImgIndex(idx)}
                title="Click to view photo"
              >
                <img
                  src={apiUrl(image)}
                  alt={`${product.name} thumbnail ${idx + 1}`}
                  onLoad={(e) => {
                    e.currentTarget.style.display = 'block'
                  }}
                  onError={(e) => {
                    e.currentTarget.style.display = 'none'
                  }}
                />
                <button
                  type="button"
                  className="gallery-thumb-delete"
                  title="Delete photo"
                  onClick={(e) => deletePhoto(image, e)}
                >
                  &times;
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
