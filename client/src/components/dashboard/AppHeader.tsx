import { useEffect, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faMoon, faSun, faUser } from '@fortawesome/free-solid-svg-icons'
import type { AuthUser, NavigationItem } from './types'

type AppHeaderProps = {
  navigation: NavigationItem[]
  user: AuthUser | null
  activeHash: string
  onNavigate: (href: string) => void
  onOpenAuth: (mode?: 'login' | 'signup') => void
  onLogout: () => void
}

export function AppHeader({ navigation, user, activeHash, onNavigate, onOpenAuth, onLogout }: AppHeaderProps) {
  const [dark, setDark] = useState(() => localStorage.getItem('starry_wrap_theme') === 'dark')

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light')
    localStorage.setItem('starry_wrap_theme', dark ? 'dark' : 'light')
  }, [dark])

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (href.startsWith('#')) {
      e.preventDefault()
      onNavigate(href)
    }
  }

  return (
    <header className="app-header" id="dashboard">
      <div className="app-header__inner">
        <a
          href="#dashboard"
          className="app-header__brand"
          onClick={(e) => handleNavClick(e, '#dashboard')}
        >
          <span className="brand-mark" aria-hidden="true">
            SW<span className="brand-mark__dot" />
          </span>
          <span className="app-header__eyebrow">Starry Wrap</span>
        </a>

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
            <button
              type="button"
              className="theme-icon-btn"
              onClick={() => setDark((prev) => !prev)}
              aria-label={dark ? 'Switch to white theme' : 'Switch to black theme'}
              title={dark ? 'Switch to white theme' : 'Switch to black theme'}
            >
              <FontAwesomeIcon icon={dark ? faSun : faMoon} />
            </button>

            {user ? (
              <div className="user-profile-badge">
                <span className="tag tag--user" title={user.email}>
                  <FontAwesomeIcon icon={faUser} /> {user.name}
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
                  className="button-primary auth-btn"
                  onClick={() => onOpenAuth('signup')}
                >
                  Sign Up
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
