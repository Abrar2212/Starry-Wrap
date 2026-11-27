import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faTrash } from '@fortawesome/free-solid-svg-icons'

type ConfirmDialogProps = {
  isOpen: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onCancel])

  if (!isOpen) return null

  return createPortal(
    <div
      className="confirm-alert-overlay"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-alert-title"
      aria-describedby="confirm-alert-desc"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel()
      }}
    >
      <div className="confirm-alert-card">
        <div className="confirm-alert-header">
          <span className="confirm-alert-icon" aria-hidden="true">
            <FontAwesomeIcon icon={faTrash} />
          </span>
          <div>
            <p className="confirm-alert-eyebrow">Confirm Action</p>
            <h3 id="confirm-alert-title" className="confirm-alert-title">
              {title}
            </h3>
          </div>
        </div>

        <p id="confirm-alert-desc" className="confirm-alert-desc">
          {description}
        </p>

        <div className="confirm-alert-actions">
          <button
            type="button"
            className="button-secondary"
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className="button-crimson"
            onClick={onConfirm}
            autoFocus
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
