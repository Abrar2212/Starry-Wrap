import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { authFetch } from './api-client'
import { compressImageFile } from './image-utils'
import { CustomSelect } from './CustomSelect'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCircle, faCloudArrowUp, faTag, faTimes, faWarning } from '@fortawesome/free-solid-svg-icons'
import type { Category, InventoryProduct } from './types'

type Props = {
  products: InventoryProduct[]
  categories: Category[]
  onOptimisticInsert: (product: InventoryProduct) => void
  onFinalizeInsert: (tempId: string, realProduct: InventoryProduct | null) => void
  onSelectCategory?: (categoryName: string) => void
  onShowToast?: (msg: string, type?: 'success' | 'error') => void
  sideSlot?: ReactNode
}

export function CategoryPanels({
  products,
  categories,
  onOptimisticInsert,
  onFinalizeInsert,
  onShowToast,
  sideSlot,
}: Props) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [stockStatus, setStockStatus] = useState('STOCK')
  const [categoryId, setCategoryId] = useState('')
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const statusOptions = [
    { label: 'In Stock', value: 'STOCK', icon: <FontAwesomeIcon icon={faCircle} style={{ fontSize: '0.5rem' }} /> },
    { label: 'Low Stock (Restock)', value: 'RESTOCK', icon: <FontAwesomeIcon icon={faCircle} style={{ fontSize: '0.5rem', color: 'var(--crimson)', opacity: 0.7 }} /> },
    { label: 'Stock Out', value: 'STOCK_OUT', icon: <FontAwesomeIcon icon={faCircle} style={{ fontSize: '0.5rem', color: 'var(--crimson)' }} /> },
  ]

  const categoryOptions = [
    { label: 'Uncategorized', value: '' },
    ...categories.map((cat) => ({ label: cat.name, value: cat.id, icon: <FontAwesomeIcon icon={faTag} /> })),
  ]

  function syncFilesToInput(files: File[]) {
    const limited = files.slice(0, 10)
    setSelectedFiles(limited)
    if (fileInputRef.current) {
      const dt = new DataTransfer()
      limited.forEach((file) => dt.items.add(file))
      fileInputRef.current.files = dt.files
    }
  }

  function handleRemoveSelectedFile(indexToRemove: number, e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    const next = selectedFiles.filter((_, idx) => idx !== indexToRemove)
    syncFilesToInput(next)
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formElement = event.currentTarget
    setErrorMessage(null)

    const rawForm = new FormData(formElement)
    const itemName = String(rawForm.get('name') || '').trim()
    const itemPrice = String(Number(rawForm.get('price') || 0).toFixed(2))
    const rawStock = Math.max(0, parseInt(String(rawForm.get('stock') || '0'), 10) || 0)
    const itemDesc = String(rawForm.get('description') || '').trim() || null
    const chosenStatus = stockStatus
    const chosenCategoryId = categoryId || null
    const chosenCategoryName = categories.find((c) => c.id === chosenCategoryId)?.name || null
    const filesToUpload = [...selectedFiles]

    const finalStock = chosenStatus === 'STOCK_OUT' ? 0 : rawStock
    const minStock =
      chosenStatus === 'STOCK_OUT'
        ? 5
        : chosenStatus === 'RESTOCK'
        ? Math.max(finalStock, 5)
        : Math.max(0, finalStock - 1)

    // Create instant local blob preview URLs & insert optimistically in 0ms!
    const previewUrls = filesToUpload.map((file) => URL.createObjectURL(file))
    const tempId = `temp-${Date.now()}`
    const optimisticProduct: InventoryProduct = {
      id: tempId,
      name: itemName,
      description: itemDesc,
      stock: finalStock,
      minimumStock: minStock,
      price: itemPrice,
      categoryId: chosenCategoryId,
      categoryName: chosenCategoryName,
      brandName: null,
      image_url: previewUrls[0] || null,
      images: previewUrls,
    }

    onOptimisticInsert(optimisticProduct)
    formElement.reset()
    setStockStatus('STOCK')
    setCategoryId('')
    setSelectedFiles([])
    if (onShowToast) onShowToast(`Adding "${itemName}"…`, 'success')

    try {
      // Compress large photos client-side before sending over network
      const compressedFiles = await Promise.all(filesToUpload.map((f) => compressImageFile(f)))

      const payload = new FormData()
      payload.set('name', itemName)
      payload.set('price', itemPrice)
      payload.set('stock', String(rawStock))
      payload.set('stockStatus', chosenStatus)
      payload.set('categoryId', chosenCategoryId ?? '')
      if (itemDesc) payload.set('description', itemDesc)
      compressedFiles.forEach((f) => payload.append('images', f))

      const response = await authFetch('/api/inventory/products', { method: 'POST', body: payload })
      const body = await response.json().catch(() => ({}))

      if (response.ok && body.id) {
        const serverImages: string[] = Array.isArray(body.images) ? body.images : []
        const confirmedProduct: InventoryProduct = {
          ...optimisticProduct,
          id: body.id,
          stock: typeof body.stock === 'number' ? body.stock : finalStock,
          minimumStock: typeof body.minimumStock === 'number' ? body.minimumStock : minStock,
          image_url: body.image_url || serverImages[0] || null,
          image_public_id: body.image_public_id || null,
          images: serverImages.length > 0 ? serverImages : body.image_url ? [body.image_url] : [],
        }
        onFinalizeInsert(tempId, confirmedProduct)
        if (onShowToast) onShowToast(`"${itemName}" saved to catalog.`, 'success')
      } else {
        onFinalizeInsert(tempId, null)
        const msg = body.message || 'Unable to add product.'
        setErrorMessage(msg)
        if (onShowToast) onShowToast(msg, 'error')
      }
    } catch (err: unknown) {
      onFinalizeInsert(tempId, null)
      const msg = err instanceof Error ? err.message : 'Network error while adding product.'
      setErrorMessage(msg)
      if (onShowToast) onShowToast(msg, 'error')
    } finally {
      previewUrls.forEach((u) => URL.revokeObjectURL(u))
    }
  }

  const lowStockProducts = products.filter((p) => p.stock <= p.minimumStock)
  const stockOutProducts = lowStockProducts.filter((p) => p.stock <= 0)
  const restockProducts = lowStockProducts.filter((p) => p.stock > 0)

  const totalProducts = products.length
  const healthyProducts = totalProducts - lowStockProducts.length
  const fillPercentage = totalProducts === 0 ? 0 : (healthyProducts / totalProducts) * 100
  const hasAlerts = lowStockProducts.length > 0

  return (
    <section className="operations-grid" aria-label="Inventory operations">
      <article className="panel" id="categories">
        <div className="panel__title-row">
          <div>
            <p className="panel__eyebrow">Catalog Entry</p>
            <h2>New Inventory Item</h2>
          </div>
        </div>

        <form className="stock-form" onSubmit={(e) => void submit(e)}>
          <label>
            <span>Item Name</span>
            <input name="name" minLength={2} placeholder="e.g. Minimal Matte Gift Box" required />
          </label>

          <div className="stock-form__grid">
            <label>
              <span>Selling Price (৳)</span>
              <input name="price" type="number" min="0" step="0.01" defaultValue="0" required />
            </label>
            <label>
              <span>Initial Stock</span>
              <input name="stock" type="number" min="0" defaultValue="0" required />
            </label>
          </div>

          <div className="stock-form__grid">
            <div>
              <span className="field-label">Stock Status</span>
              <CustomSelect
                options={statusOptions}
                value={stockStatus}
                onChange={setStockStatus}
                name="stockStatus"
              />
            </div>
            <div>
              <span className="field-label">Category</span>
              <CustomSelect
                options={categoryOptions}
                value={categoryId}
                onChange={setCategoryId}
                placeholder="Choose category…"
                name="categoryId"
              />
            </div>
          </div>

          <label>
            <span>Description</span>
            <textarea name="description" rows={3} placeholder="Dimensions, finish, collection notes…" />
          </label>

          <div className="photo-upload-field">
            <span className="field-label">Product Photos (up to 10)</span>
            <label
              className={`photo-dropzone ${isDragging ? 'is-dragging' : ''} ${selectedFiles.length > 0 ? 'has-files' : ''}`}
              onDragOver={(e) => {
                e.preventDefault()
                setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault()
                setIsDragging(false)
                if (e.dataTransfer.files?.length) {
                  syncFilesToInput(Array.from(e.dataTransfer.files))
                }
              }}
            >
              <input
                ref={fileInputRef}
                className="photo-dropzone__input"
                name="images"
                type="file"
                accept="image/*,.heic,.heif,.avif,.webp,.png,.jpg,.jpeg,.gif,.svg,.bmp,.tiff"
                multiple
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []).slice(0, 10)
                  setSelectedFiles(files)
                }}
              />
              <span className="photo-dropzone__icon" aria-hidden="true">
                <FontAwesomeIcon icon={faCloudArrowUp} />
              </span>
              <span className="photo-dropzone__copy">
                <strong>
                  {selectedFiles.length > 0
                    ? `${selectedFiles.length} photo${selectedFiles.length === 1 ? '' : 's'} ready to upload`
                    : 'Click to choose photos or drag & drop'}
                </strong>
                <small>PNG, JPG, WEBP, AVIF, HEIC · Maximum 10 images</small>
              </span>
              <span className="photo-dropzone__cta">Browse Files</span>
            </label>

            {selectedFiles.length > 0 && (
              <div className="selected-files-list" aria-label="Selected photos">
                {selectedFiles.map((file, idx) => (
                  <span key={`${file.name}-${idx}`} className="selected-file-chip">
                    <span className="selected-file-chip__name">{file.name}</span>
                    <button
                      type="button"
                      className="selected-file-chip__remove"
                      onClick={(e) => handleRemoveSelectedFile(idx, e)}
                      aria-label={`Remove ${file.name}`}
                    >
                      <FontAwesomeIcon icon={faTimes} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <button className="button-primary" type="submit" style={{ width: '100%', padding: '12px' }}>
            Add Product
          </button>

          {errorMessage && (
            <span role="status" className="inline-feedback inline-feedback--error">
              <FontAwesomeIcon icon={faWarning} style={{ marginRight: '6px' }} />
              {errorMessage}
            </span>
          )}
        </form>
      </article>

      <div className="operations-side-stack">
        <article className="panel panel--alert">
          <div className="panel__title-row" style={{ marginBottom: '6px' }}>
            <h2>Restock Alerts</h2>
            {hasAlerts && (
              <span className="status-badge status-badge--crimson">
                <span className="status-dot-mono" aria-hidden="true" />
                {lowStockProducts.length} Alert{lowStockProducts.length === 1 ? '' : 's'}
              </span>
            )}
          </div>
          {totalProducts === 0 ? (
            <p>No products in inventory yet.</p>
          ) : lowStockProducts.length === 0 ? (
            <p>All {totalProducts} products are above minimum stock levels.</p>
          ) : (
            <>
              <p>
                <strong>{lowStockProducts.length}</strong> item{lowStockProducts.length === 1 ? '' : 's'} below threshold:
              </p>
              <ul className="alert-list">
                {stockOutProducts.slice(0, 3).map((p) => (
                  <li key={p.id} className="alert-list__item alert-list__item--crimson">
                    <span className="alert-list__name">
                      <span className="status-dot-crimson" aria-hidden="true" />
                      {p.name}
                    </span>
                    <span className="alert-list__qty alert-list__qty--crimson">OUT (0)</span>
                  </li>
                ))}
                {restockProducts.slice(0, Math.max(0, 4 - stockOutProducts.length)).map((p) => (
                  <li key={p.id} className="alert-list__item">
                    <span className="alert-list__name">
                      <span className="status-dot-crimson" aria-hidden="true" />
                      {p.name}
                    </span>
                    <span className="alert-list__qty">{p.stock} left</span>
                  </li>
                ))}
                {lowStockProducts.length > 4 && (
                  <li style={{ fontSize: '0.76rem', opacity: 0.75, paddingTop: '2px' }}>
                    + {lowStockProducts.length - 4} additional item{lowStockProducts.length - 4 === 1 ? '' : 's'}
                  </li>
                )}
              </ul>
            </>
          )}

          <div className="alert-meter" aria-hidden="true">
            <div
              className={`alert-meter__fill ${hasAlerts && fillPercentage < 60 ? 'alert-meter__fill--crimson' : ''}`}
              style={{ width: `${fillPercentage}%` }}
            />
          </div>
          <div className="alert-meter__meta">
            <span>Healthy: {healthyProducts}</span>
            <span>Total: {totalProducts}</span>
          </div>
        </article>

        {sideSlot}
      </div>
    </section>
  )
}
