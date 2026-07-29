import { useEffect } from 'react'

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
    <div
      style={{
        position: 'fixed',
        top: '20px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        padding: '12px 20px',
        borderRadius: '999px',
        background: isSuccess ? '#26170c' : '#ba1a1a',
        color: '#fff8f5',
        boxShadow: '0 10px 30px rgba(38, 23, 12, 0.25)',
        fontSize: '0.9rem',
        fontWeight: 600,
        animation: 'slideDownFade 0.3s ease-out',
        maxWidth: '90vw',
      }}
      role="status"
    >
      <span>{isSuccess ? '✨' : '⚠️'}</span>
      <span>{message}</span>
      <button
        type="button"
        onClick={onClose}
        style={{
          background: 'transparent',
          border: 0,
          color: 'rgba(255, 248, 245, 0.7)',
          cursor: 'pointer',
          padding: '0 4px',
          marginLeft: '4px',
          fontSize: '0.9rem',
        }}
      >
        ✕
      </button>
    </div>
  )
}
