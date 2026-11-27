import { useEffect } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCheck, faTimes, faWarning } from '@fortawesome/free-solid-svg-icons'

type ToastProps = {
  message: string | null
  type?: 'success' | 'error'
  onClose: () => void
}

export function ToastNotification({ message, type = 'success', onClose }: ToastProps) {
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => {
      onClose()
    }, 3200)
    return () => clearTimeout(timer)
  }, [message, onClose])

  if (!message) return null

  const isSuccess = type === 'success'

  return (
    <div className={`toast-banner ${!isSuccess ? 'toast-banner--error' : ''}`} role="status" aria-live="polite">
      <span className="toast-banner__icon" aria-hidden="true">
        <FontAwesomeIcon icon={isSuccess ? faCheck : faWarning} />
      </span>
      <span className="toast-banner__message">{message}</span>
      <button
        type="button"
        className="toast-close"
        onClick={onClose}
        aria-label="Dismiss notification"
      >
        <FontAwesomeIcon icon={faTimes} />
      </button>
      <span className="toast-banner__progress" aria-hidden="true" />
    </div>
  )
}
