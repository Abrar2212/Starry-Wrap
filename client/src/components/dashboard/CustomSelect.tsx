import { useEffect, useRef, useState } from 'react'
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
  const [isDropUp, setIsDropUp] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const selectedOption = options.find((opt) => opt.value === value)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    if (isOpen && containerRef.current) {
      if (direction === 'up') {
        setIsDropUp(true)
      } else if (direction === 'down') {
        setIsDropUp(false)
      } else {
        const rect = containerRef.current.getBoundingClientRect()
        const spaceBelow = window.innerHeight - rect.bottom
        const spaceAbove = rect.top
        if (spaceBelow < 210 && spaceAbove > 150) {
          setIsDropUp(true)
        } else {
          setIsDropUp(false)
        }
      }
    }
  }, [isOpen, direction])

  return (
    <div
      ref={containerRef}
      className={`custom-select-container ${isOpen ? 'is-open' : ''} ${isDropUp ? 'is-drop-up' : ''} ${disabled ? 'is-disabled' : ''}`}
      style={{ position: 'relative', width: '100%', ...style }}
    >
      {/* Hidden input for HTML form submissions */}
      {name && <input type="hidden" name={name} value={value} />}

      <button
        type="button"
        className="custom-select-trigger"
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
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

      {isOpen && (
        <div className="custom-select-dropdown">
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
        </div>
      )}
    </div>
  )
}
