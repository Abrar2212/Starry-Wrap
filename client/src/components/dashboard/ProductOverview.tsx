import { useRef, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faBoxOpen, faCamera } from '@fortawesome/free-solid-svg-icons'
import { authFetch } from './api-client'
import { compressImageFile } from './image-utils'
import { ConfirmDialog } from './ConfirmDialog'
import { apiUrl } from '../../config'
import type { InventoryProduct } from './types'

type Props = { product: InventoryProduct | null; onImagesUpdated: () => void }

export function ProductOverview({ product, onImagesUpdated }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const [pendingDeletePhoto, setPendingDeletePhoto] = useState<string | null>(null)
  const [selectedImgIndex, setSelectedImgIndex] = useState(0)
  const [imageList, setImageList] = useState<string[]>(product?.images ?? [])
  const syncKey = `${product?.id ?? ''}:${(product?.images ?? []).join('|')}`
  const [prevSyncKey, setPrevSyncKey] = useState(syncKey)

  if (syncKey !== prevSyncKey) {
    setPrevSyncKey(syncKey)
    setImageList(product?.images ?? [])
    setSelectedImgIndex(0)
  }

  if (!product) {
    return (
      <section className="panel">
        <p className="panel__eyebrow">Selected Item</p>
        <h2>No products in catalog</h2>
        <p className="panel__description">
          Add your first product below using the New Inventory Item form to manage stock and photos.
        </p>
      </section>
    )
  }

  const isOut = product.stock <= 0
  const isLow = product.stock <= product.minimumStock
  const productId = product.id
  const displayImages =
    imageList.length > 0
      ? imageList
      : product.images.length > 0
      ? product.images
      : product.image_url
      ? [product.image_url]
      : []
  const mainImage =
    selectedImgIndex === 0 && product.image_url
      ? product.image_url
      : displayImages[selectedImgIndex] || product.image_url || displayImages[0] || null

  async function uploadPhotos(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []).slice(0, 10)
    event.target.value = ''
    if (!files.length) return

    const previewUrls = files.map((file) => URL.createObjectURL(file))
    setImageList((prev) => [...prev, ...previewUrls])
    setMessage('Uploading…')

    try {
      const compressed = await Promise.all(files.map((file) => compressImageFile(file)))
      const form = new FormData()
      compressed.forEach((file) => form.append('images', file))

      const response = await authFetch(`/api/inventory/products/${productId}/images`, { method: 'POST', body: form })
      const body = await response.json().catch(() => ({}))

      if (response.ok) {
        const uploadedUrls: string[] = Array.isArray(body.images) ? body.images : []
        setImageList((prev) => {
          const withoutBlobs = prev.filter((u) => !previewUrls.includes(u))
          return Array.from(new Set([...withoutBlobs, ...uploadedUrls]))
        })
        setMessage(`${files.length} photo${files.length === 1 ? '' : 's'} uploaded.`)
        onImagesUpdated()
      } else {
        setImageList((prev) => prev.filter((u) => !previewUrls.includes(u)))
        setMessage(body.message ?? 'Upload failed.')
      }
    } catch {
      setImageList((prev) => prev.filter((u) => !previewUrls.includes(u)))
      setMessage('Upload failed.')
    } finally {
      previewUrls.forEach((u) => URL.revokeObjectURL(u))
    }
  }

  async function executeDeletePhoto(imageUrl: string) {
    setPendingDeletePhoto(null)
    setMessage('Deleting…')
    setImageList((prev) => prev.filter((img) => img !== imageUrl))
    if (selectedImgIndex > 0) setSelectedImgIndex(0)

    const response = await authFetch(`/api/inventory/products/${productId}/images`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageUrl }),
    })
    if (response.ok) {
      setMessage('Photo removed.')
      onImagesUpdated()
    } else {
      const body = await response.json().catch(() => ({}))
      setMessage(body.message || 'Failed to delete photo.')
      setImageList(product?.images ?? [])
    }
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
            <div className="product-image__placeholder">
              <FontAwesomeIcon icon={faBoxOpen} aria-hidden="true" />
              <small>No image uploaded</small>
            </div>
          )}
          <div className="product-image__badge">
            <span className={`status-badge ${isLow ? 'status-badge--crimson' : ''}`}>
              <span className={isOut ? 'status-dot-hollow' : 'status-dot-mono'} aria-hidden="true" />
              {isOut ? 'Out of stock' : isLow ? 'Restock soon' : 'In stock'}
            </span>
          </div>
        </div>
      </div>

      <div className="panel__content">
        <div>
          <p className="panel__eyebrow">{product.categoryName ?? 'Uncategorized'}</p>
          <h2 id="product-title">{product.name}</h2>
          <p className="panel__description">
            {product.description || 'No description provided for this item.'}
          </p>
        </div>

        <div className="panel__stats">
          <div>
            <span>On Hand</span>
            <strong>{product.stock} units</strong>
          </div>
          <div>
            <span>Unit Price</span>
            <strong>৳{(Number(product.price) || 0).toFixed(2)}</strong>
          </div>
          <div>
            <span>Availability</span>
            <strong className={isOut ? 'negative' : 'positive'}>
              {isOut ? 'Stock Out' : isLow ? 'Low Stock' : 'Available'}
            </strong>
          </div>
        </div>

        <div>
          <div className="product-photo-actions">
            <input
              ref={inputRef}
              type="file"
              accept="image/*,.heic,.heif,.avif,.webp,.png,.jpg,.jpeg,.gif,.svg,.bmp,.tiff"
              multiple
              hidden
              onChange={uploadPhotos}
            />
            <button type="button" className="button-secondary button-sm" onClick={() => inputRef.current?.click()}>
              <FontAwesomeIcon icon={faCamera} aria-hidden="true" />
              <span>Upload Photos</span>
            </button>
            <span>{displayImages.length} / 10 photos</span>
            {message && <span role="status">{message}</span>}
          </div>

          {displayImages.length > 0 && (
            <div className="product-gallery" style={{ marginTop: '12px' }}>
              {displayImages.map((image, idx) => (
                <div
                  key={image}
                  className={`gallery-thumb-item ${idx === selectedImgIndex ? 'gallery-thumb-item--selected' : ''}`}
                  onClick={() => setSelectedImgIndex(idx)}
                  title="Preview photo"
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
                    aria-label="Delete photo"
                    onClick={(e) => {
                      e.stopPropagation()
                      setPendingDeletePhoto(image)
                    }}
                  >
                    &times;
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(pendingDeletePhoto)}
        title="Remove Photo"
        description="Are you sure you want to remove this photo from the product gallery?"
        confirmLabel="Remove Photo"
        onCancel={() => setPendingDeletePhoto(null)}
        onConfirm={() => {
          if (pendingDeletePhoto) void executeDeletePhoto(pendingDeletePhoto)
        }}
      />
    </section>
  )
}
