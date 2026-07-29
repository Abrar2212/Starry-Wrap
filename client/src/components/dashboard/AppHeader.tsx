import { useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faUser } from '@fortawesome/free-solid-svg-icons'
import type { AuthUser, NavigationItem } from './types'

type AppHeaderProps = {
  navigation: NavigationItem[]
  user: AuthUser | null
  onOpenAuth: (mode?: 'login' | 'signup') => void
  onLogout: () => void
}

export function AppHeader({ navigation, user, onOpenAuth, onLogout }: AppHeaderProps) {
  const [activeHash, setActiveHash] = useState('#inventory')

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (href.startsWith('#')) {
      e.preventDefault()
      setActiveHash(href)
      const targetId = href.replace('#', '')
      const el = document.getElementById(targetId)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    }
  }

  return (
    <header className="app-header" id="dashboard">
      <div className="app-header__brand">
        <div>
          <p className="app-header__eyebrow">Starry Wrap</p>
        </div>
      </div>

      <div className="app-header__toolbar">
        <nav className="top-nav" aria-label="Primary">
          {navigation.map((item) => {
            const isActive = activeHash === item.href

            return (
              <a
                key={item.label}
                className={isActive ? 'top-nav__link top-nav__link--active' : 'top-nav__link'}
                href={item.href}
                onClick={(e) => handleNavClick(e, item.href)}
              >
                {item.label}
              </a>
            )
          })}
        </nav>

        <div className="top-nav-auth">
          {user ? (
            <div className="user-profile-badge">
              <span className="tag tag--user" title={user.email}>
                <FontAwesomeIcon icon={faUser} style={{ marginRight: '6px' }} /> {user.name}
              </span>
              <button
                type="button"
                className="button-ghost auth-btn"
                onClick={onLogout}
              >
                Log Out
              </button>
            </div>
          ) : (
            <div className="auth-btn-group">
              <button
                type="button"
                className="button-ghost auth-btn"
                onClick={() => onOpenAuth('login')}
              >
                Log In
              </button>
              <button
                type="button"
                className="button-primary auth-btn auth-btn--primary"
                onClick={() => onOpenAuth('signup')}
              >
                Sign Up
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
