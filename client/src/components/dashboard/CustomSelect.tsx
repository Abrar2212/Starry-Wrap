import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { ReactNode } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faChevronDown, faCheck } from '@fortawesome/free-solid-svg-icons'

export type Option = {
  label: string
  value: string
  icon?: ReactNode
}

type Props = {
  options: Option[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  name?: string
  disabled?: boolean
  direction?: 'auto' | 'down' | 'up'
  style?: React.CSSProperties
}

export function CustomSelect({
  options,
  value,
  onChange,
  placeholder = 'Select option...',
  name,
  disabled = false,
  direction = 'auto',
  style,
}: Props) {
  const [isOpen, setIsOpen] = useState(false)
  const [coords, setCoords] = useState<{ top?: number; bottom?: number; left: number; width: number; isDropUp: boolean }>({
    left: 0,
    width: 160,
    isDropUp: false,
  })
  const containerRef = useRef<HTMLDivElement>(null)

  const selectedOption = options.find((opt) => opt.value === value)

  const updatePosition = useCallback(() => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect()
      const spaceBelow = window.innerHeight - rect.bottom
      const spaceAbove = window.innerHeight - spaceBelow - rect.height
      const shouldDropUp = direction === 'up' || (direction === 'auto' && spaceBelow < 220 && spaceAbove > 120)

      if (shouldDropUp) {
        setCoords({
          bottom: Math.max(10, window.innerHeight - rect.top + 6),
          left: Math.max(10, rect.left),
          width: Math.max(rect.width, 160),
          isDropUp: true,
        })
      } else {
        setCoords({
          top: Math.max(10, rect.bottom + 6),
          left: Math.max(10, rect.left),
          width: Math.max(rect.width, 160),
          isDropUp: false,
        })
      }
    }
  }, [direction])

  useEffect(() => {
    if (isOpen) {
      updatePosition()
      window.addEventListener('resize', updatePosition)
      window.addEventListener('scroll', updatePosition, true)
    }
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [isOpen, updatePosition])

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        const portalEl = document.getElementById('custom-select-portal-root')
        if (portalEl && portalEl.contains(event.target as Node)) return
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <div
      ref={containerRef}
      className={`custom-select-container ${isOpen ? 'is-open' : ''} ${disabled ? 'is-disabled' : ''}`}
      style={{ position: 'relative', width: '100%', ...style }}
    >
      {/* Hidden input for HTML form submissions */}
      {name && <input type="hidden" name={name} value={value} />}

      <button
        type="button"
        className="custom-select-trigger"
        onClick={() => {
          if (!disabled) {
            updatePosition()
            setIsOpen((prev) => !prev)
          }
        }}
        disabled={disabled}
      >
        <span className="custom-select-label">
          {selectedOption ? (
            <>
              {selectedOption.icon && <span style={{ marginRight: '8px' }}>{selectedOption.icon}</span>}
              {selectedOption.label}
            </>
          ) : (
            <span style={{ opacity: 0.6 }}>{placeholder}</span>
          )}
        </span>
        <span className="custom-select-chevron">
          <FontAwesomeIcon icon={faChevronDown} />
        </span>
      </button>

      {isOpen &&
        createPortal(
          <div
            id="custom-select-portal-root"
            className={`custom-select-dropdown ${coords.isDropUp ? 'is-drop-up' : ''}`}
            style={{
              position: 'fixed',
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              top: coords.top !== undefined ? `${coords.top}px` : 'auto',
              bottom: coords.bottom !== undefined ? `${coords.bottom}px` : 'auto',
              zIndex: 99999,
            }}
          >
            <ul className="custom-select-menu">
              {options.map((option) => {
                const isSelected = option.value === value
                return (
                  <li
                    key={option.value}
                    className={`custom-select-item ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => {
                      onChange(option.value)
                      setIsOpen(false)
                    }}
                  >
                    {option.icon && <span style={{ marginRight: '8px', opacity: 0.8 }}>{option.icon}</span>}
                    <span>{option.label}</span>
                    {isSelected && (
                      <span style={{ marginLeft: 'auto', fontWeight: 700 }}>
                        <FontAwesomeIcon icon={faCheck} />
                      </span>
                    )}
                  </li>
                )
              })}
              {options.length === 0 && <li className="custom-select-empty">No options available</li>}
            </ul>
          </div>,
          document.body
        )}
    </div>
  )
}
